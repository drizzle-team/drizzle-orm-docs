// Checks src/content/docs/_kit-docs: the manifests of the docs pages that ship inside
// drizzle-kit as its offline docs (`drizzle-kit docs search`).
// Every database has one manifest, <database>.json: the list of the pages that ship for it.
// A path is relative to src/content/docs and has no .mdx. A path that ends with / is a folder
// and covers every page below it. omit.json lists the pages that ship for no database, under
// the reason.
// Runs at the start of `pnpm build`. drizzle-kit reads the same files when it builds its docs
// index and stops on the same problems, so they are fixed here, in the pull request that
// adds, moves or removes a page.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const docsDir = "src/content/docs";
const manifestDir = join(docsDir, "_kit-docs");
// The names drizzle-kit knows: the database folders of the docs, and gel.
const dialects = ["pg", "mysql", "sqlite", "mssql", "cockroach", "singlestore", "gel"];
const omitFile = "omit.json";
const manifests = [...dialects.map((dialect) => `${dialect}.json`), omitFile];

/** Every page as its path below the docs folder, without `.mdx`. */
const pagesIn = (dir: string, prefix = ""): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return pagesIn(join(dir, entry.name), `${prefix}${entry.name}/`);
    return entry.name.endsWith(".mdx") ? [`${prefix}${entry.name.slice(0, -".mdx".length)}`] : [];
  });

const pages = pagesIn(docsDir);
const problems: string[] = [];
// The manifests that list each page.
const listedIn = new Map<string, string[]>();

/** Adds the pages of one manifest. A path is one page, or a folder with every page below it. */
const addPaths = (file: string, paths: unknown) => {
  if (!Array.isArray(paths) || paths.some((path) => typeof path !== "string")) {
    problems.push(`${file} needs ${file === omitFile ? "reasons with a list of paths each" : "a list of paths"}.`);
    return;
  }
  const seen = new Set<string>();
  for (const path of paths as string[]) {
    if (seen.has(path)) problems.push(`The entry '${path}' is twice in ${file}.`);
    seen.add(path);
    const covered = pages.filter((page) => (path.endsWith("/") ? page.startsWith(path) : page === path));
    if (!covered.length) {
      problems.push(
        `The entry '${path}' of ${file} matches no page. A page is 'folder/name' without .mdx, and a folder ends with /.`,
      );
    }
    for (const page of covered) {
      const files = listedIn.get(page) ?? [];
      if (!files.includes(file)) listedIn.set(page, [...files, file]);
    }
  }
};

const found = existsSync(manifestDir) ? readdirSync(manifestDir) : [];
for (const file of manifests) {
  if (!found.includes(file)) {
    problems.push(`The manifest ${file} does not exist.`);
    continue;
  }
  let content: unknown;
  try {
    content = JSON.parse(readFileSync(join(manifestDir, file), "utf8"));
  } catch (error) {
    problems.push(`${file} is not valid JSON: ${(error as Error).message}`);
    continue;
  }
  const isReasons = file === omitFile && content !== null && typeof content === "object" && !Array.isArray(content);
  addPaths(file, isReasons ? Object.values(content as object).flat() : file === omitFile ? undefined : content);
}
for (const file of found) {
  if (!manifests.includes(file)) problems.push(`${file} is not a manifest. The manifests are ${manifests.join(", ")}.`);
}

for (const page of pages) {
  const files = listedIn.get(page);
  if (!files) {
    problems.push(
      `The page '${page}' is in no manifest. Add it to the manifest of each database it is for, or to ${omitFile} under a reason.`,
    );
  } else if (files.includes(omitFile) && files.length > 1) {
    problems.push(`The page '${page}' is in ${files.join(" and ")}. A page in ${omitFile} ships for no database.`);
  }
}

if (problems.length) {
  console.error(`[kit-docs] ${manifestDir} does not match the docs pages:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
const count = (file: string) => pages.filter((page) => listedIn.get(page)!.includes(file)).length;
const omitted = count(omitFile);
console.log(`[kit-docs] ${pages.length - omitted} pages ship inside drizzle-kit, ${omitted} stay out`);
console.log(`[kit-docs] pages for each database: ${dialects.map((dialect) => `${dialect} ${count(`${dialect}.json`)}`).join(", ")}`);
