// Runs after `astro build`. Turns every docs page into markdown for LLMs and agents:
//   /docs/<page>.md              one file per page, next to its HTML
//   /llms-full.txt               every docs page once, release notes left out
//   /llms-full/<database>.txt    one database's docs in sidebar order
// Pages are converted from the built HTML, not the MDX source, so code that
// components generate (install commands, connection setup) is included.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Element, ElementContent, Root, RootContent } from "hast";
import { toText } from "hast-util-to-text";
import rehypeParse from "rehype-parse";
import rehypeRemark from "rehype-remark";
import remarkGfm from "remark-gfm";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { description, llmsDialectFiles, title as siteTitle } from "../src/data/llms.ts";
import type { LlmsRoute } from "../src/pages/llms-routes.json.ts";

const dist = process.argv[2] ?? "dist";
const origin = process.env.SITE_ORIGIN ?? "https://orm.drizzle.team";

type Node = Root | RootContent | ElementContent;

const classes = (node: Element) => (node.properties?.className as string[] | undefined) ?? [];
const hasClass = (node: Element, name: string) => classes(node).includes(name);
const isElement = (node: Node): node is Element => node.type === "element";
const el = (tagName: string, children: ElementContent[], properties: Element["properties"] = {}): Element => ({
  type: "element",
  tagName,
  properties,
  children,
});
const text = (value: string) => ({ type: "text" as const, value });

function find(node: Node, test: (node: Element) => boolean): Element | undefined {
  if (isElement(node) && test(node)) return node;
  if ("children" in node) {
    for (const child of node.children) {
      const found = find(child, test);
      if (found) return found;
    }
  }
  return undefined;
}

function findAll(node: Node, test: (node: Element) => boolean, found: Element[] = []): Element[] {
  if (isElement(node) && test(node)) found.push(node);
  else if ("children" in node) node.children.forEach((child) => findAll(child, test, found));
  return found;
}

const dropTags = new Set(["script", "style", "button", "svg", "select", "noscript", "template", "figcaption"]);
const dropClasses = [
  "breadcrumbs-container",
  "btn-container",
  "autolink-header",
  "npm__tabs",
  "codetabs_tabs",
  "collapse-icon",
  "expand-icon",
];

/** A code figure as a fenced code block, with its file name above it when it has one. */
function codeBlock(figure: Element): ElementContent[] {
  const pre = find(figure, (node) => node.tagName === "pre");
  if (!pre) return [];
  const fromFigure = classes(figure).find((name) => name.startsWith("lang-"))?.slice(5);
  let language = (pre.properties?.dataLanguage as string | undefined) ?? fromFigure;
  if (language === "plaintext" || language === "plain") language = undefined;

  const code = toText(pre, { whitespace: "pre" }).replace(/\n$/, "");
  const block = el("pre", [el("code", [text(code)], language ? { className: [`language-${language}`] } : {})]);

  const title = find(figure, (node) => hasClass(node, "title"));
  return title ? [el("p", [el("code", [text(toText(title).trim())])]), block] : [block];
}

function rewrite(node: ElementContent, page: URL, label?: string): ElementContent[] {
  if (node.type === "comment") return [];
  if (!isElement(node)) return [node];
  if (dropTags.has(node.tagName) || dropClasses.some((name) => hasClass(node, name))) return [];
  if (node.properties?.ariaHidden === "true") return [];

  if (hasClass(node, "code-snippet")) return codeBlock(node);

  // <Npm>: show the npm command only.
  if (hasClass(node, "npm__wrapper")) {
    const first = find(node, (child) => hasClass(child, "code-snippet"));
    return first ? codeBlock(first) : [];
  }

  // <CodeTabs>: every tab, each under its label.
  if (hasClass(node, "codetabs_wrapper")) {
    const tabs = find(node, (child) => hasClass(child, "codetabs_tabs"));
    const labels = tabs ? tabs.children.filter(isElement).map((tab) => toText(tab).trim()) : [];
    const figures = findAll(node, (child) => hasClass(child, "code-snippet"));
    return figures.flatMap((figure, i): ElementContent[] => [
      ...(labels[i] ? [el("p", [el("strong", [text(labels[i])])])] : []),
      ...codeBlock(figure),
    ]);
  }

  // <Callout>: a blockquote that starts with its label ("Tips") or collapsed title in bold.
  if (hasClass(node, "callout-wrap")) {
    const collapsed = find(node, (child) => hasClass(child, "collapsed-label"));
    const heading = collapsed ? toText(collapsed).trim() : label;
    const content = find(node, (child) => hasClass(child, "content")) ?? node;
    return [
      el("blockquote", [
        ...(heading ? [el("p", [el("strong", [text(heading)])])] : []),
        ...rewriteChildren(content.children, page),
      ]),
    ];
  }

  if (node.tagName === "a" && typeof node.properties?.href === "string") {
    node.properties.href = absolute(node.properties.href, page);
  }
  if (node.tagName === "img" && typeof node.properties?.src === "string") {
    node.properties.src = absolute(node.properties.src, page);
  }

  return [{ ...node, children: rewriteChildren(node.children, page) }];
}

/** A callout's label is rendered just before it, so it's carried over to the callout. */
function rewriteChildren(children: ElementContent[], page: URL): ElementContent[] {
  let label: string | undefined;
  return children.flatMap((child) => {
    if (isElement(child) && hasClass(child, "callout-label")) {
      const value = toText(child).trim();
      label = value && value[0].toUpperCase() + value.slice(1);
      return [];
    }
    const rewritten = rewrite(child, page, isElement(child) && hasClass(child, "callout-wrap") ? label : undefined);
    if (isElement(child)) label = undefined;
    return rewritten;
  });
}

function absolute(href: string, page: URL) {
  try {
    return new URL(href, page).href;
  } catch {
    return href;
  }
}

const toMarkdown = unified()
  .use(rehypeRemark)
  .use(remarkGfm, { tablePipeAlign: false })
  .use(remarkStringify, { bullet: "-", fences: true, rule: "-" });

const parseHtml = unified().use(rehypeParse);

async function pageMarkdown(route: LlmsRoute) {
  const html = await readFile(join(dist, `${route.path}.html`), "utf8").catch(() => undefined);
  if (html === undefined) return undefined;

  const page = new URL(route.path, origin);
  const tree = parseHtml.parse(html);
  const content =
    find(tree, (node) => hasClass(node, "documentation-content")) ??
    find(tree, (node) => node.tagName === "main") ??
    find(tree, (node) => node.tagName === "body");
  if (!content) return undefined;

  const root: Root = { type: "root", children: rewriteChildren(content.children, page) };
  const mdast = await toMarkdown.run(root);
  return toMarkdown.stringify(mdast).replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

async function main() {
  const routesFile = join(dist, "llms-routes.json");
  const routes = JSON.parse(await readFile(routesFile, "utf8")) as LlmsRoute[];
  await rm(routesFile);

  const pages = new Map<string, string>();
  for (const route of routes) {
    const markdown = await pageMarkdown(route);
    if (!markdown) {
      console.warn(`[llms] no HTML for ${route.path}`);
      continue;
    }
    pages.set(route.path, markdown);
    await writeFile(join(dist, `${route.path}.md`), markdown);
  }

  const section = (route: LlmsRoute) => `Source: ${origin}${route.path}\n\n${pages.get(route.path)}`;
  const header = (heading: string) => `# ${heading}\n\n> ${description}\n\n`;

  // Every page once: a page shared by several databases is listed under its first URL.
  const seen = new Set<string>();
  const all = routes.filter((route) => {
    if (!pages.has(route.path) || route.entryId.startsWith("latest-releases/") || seen.has(route.entryId)) return false;
    seen.add(route.entryId);
    return true;
  });
  await writeFile(join(dist, "llms-full.txt"), header(siteTitle) + all.map(section).join("\n"));

  await mkdir(join(dist, "llms-full"), { recursive: true });
  const sizes: string[] = [];
  for (const [dialect, { file, name }] of Object.entries(llmsDialectFiles)) {
    const list = routes.filter((route) => route.dialect === dialect && pages.has(route.path));
    const body = header(`${siteTitle} with ${name}`) + list.map(section).join("\n");
    await writeFile(join(dist, "llms-full", `${file}.txt`), body);
    sizes.push(`${file} ${list.length} pages ${(body.length / 1024).toFixed(0)} KB`);
  }

  const fullSize = (all.map(section).join("\n").length / 1024).toFixed(0);
  console.log(`[llms] ${pages.size} pages as markdown; llms-full.txt ${all.length} pages ${fullSize} KB; ${sizes.join("; ")}`);
}

await main();
