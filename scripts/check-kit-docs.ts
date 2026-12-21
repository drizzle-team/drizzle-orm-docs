// Checks src/content/docs/_kit-docs.json: the record of the docs pages that ship inside
// drizzle-kit as its offline docs, and of the databases each page is for.
// Runs at the start of `pnpm build`. drizzle-kit reads the record when it builds its docs
// index and stops on the same problems, so they are fixed here, in the pull request that
// adds, moves or removes a page.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const docsDir = "src/content/docs";
const recordFile = join(docsDir, "_kit-docs.json");
// The names drizzle-kit knows: the database folders of the docs, and gel.
const dialects = ["pg", "mysql", "sqlite", "mssql", "cockroach", "singlestore", "gel"];

type KitDocsRecord = {
  ship?: Record<string, unknown>;
  omit?: Record<string, string[]>;
};

/** Every page as its path below the docs folder, without `.mdx`. */
const pagesIn = (dir: string, prefix = ""): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return pagesIn(join(dir, entry.name), `${prefix}${entry.name}/`);
    return entry.name.endsWith(".mdx") ? [`${prefix}${entry.name.slice(0, -".mdx".length)}`] : [];
  });

const record = JSON.parse(readFileSync(recordFile, "utf8")) as KitDocsRecord;
const problems: string[] = [];
const entries = new Set<string>();
const add = (path: string) => {
  if (entries.has(path)) problems.push(`The entry '${path}' is listed twice.`);
  entries.add(path);
};

for (const [path, value] of Object.entries(record.ship ?? {})) {
  add(path);
  const isList =
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((dialect) => dialects.includes(dialect)) &&
    new Set(value).size === value.length;
  if (value !== "all" && !isList) {
    problems.push(
      `The entry '${path}' needs "all" or a list of ${dialects.join(", ")}. It has ${JSON.stringify(value)}.`,
    );
  }
}
for (const paths of Object.values(record.omit ?? {})) paths.forEach(add);

/** The entry that decides a page: its own path, or else the longest folder path above it. */
const entryOf = (page: string) => {
  if (entries.has(page)) return page;
  const parts = page.split("/");
  for (let depth = parts.length - 1; depth > 0; depth--) {
    const folder = `${parts.slice(0, depth).join("/")}/`;
    if (entries.has(folder)) return folder;
  }
  return undefined;
};

const pages = pagesIn(docsDir);
const used = new Set<string>();
for (const page of pages) {
  const entry = entryOf(page);
  if (entry) used.add(entry);
  else {
    problems.push(
      `The page '${page}' has no entry. Add it to "ship" with its databases, or to "omit" under a reason.`,
    );
  }
}
for (const path of entries) {
  if (!used.has(path)) {
    problems.push(
      `The entry '${path}' matches no page. A page is 'folder/name' without .mdx, and a folder ends with /.`,
    );
  }
}

if (problems.length) {
  console.error(`[kit-docs] ${recordFile} does not match the docs pages:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
const omitted = pages.filter((page) => !(entryOf(page)! in (record.ship ?? {}))).length;
console.log(`[kit-docs] ${pages.length - omitted} pages ship inside drizzle-kit, ${omitted} stay out`);
