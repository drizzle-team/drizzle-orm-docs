import { getDocs, type DocsEntry } from "@/docs-collection";
import { dialectSwitcherItems } from "@mdx/dialect-switcher/data";
import {
  commonFolders,
  defaultDocsDialect,
  dialectRelatedFolder,
  isDocsDialectId,
  resolveDocsDialectFromSlug,
  type DocsDialectId,
} from "@/dialect-docs";
import pgMeta from "./content/docs/pg/_meta.json";
import mysqlMeta from "./content/docs/mysql/_meta.json";
import sqliteMeta from "./content/docs/sqlite/_meta.json";
import singlestoreMeta from "./content/docs/singlestore/_meta.json";
import mssqlMeta from "./content/docs/mssql/_meta.json";
import cockroachMeta from "./content/docs/cockroach/_meta.json";

export type DocsRoute = {
  /** The URL path without the leading slash, e.g. `docs/batch` or `docs/mysql/batch`. */
  slug: string;
  entry: DocsEntry;
  /**
   * The dialect whose docs the page belongs to. Undefined for pages that
   * belong to no dialect, such as release notes.
   */
  dialect?: DocsDialectId;
};

const metaByDialect: Record<DocsDialectId, Array<string | string[]>> = {
  pg: pgMeta,
  mysql: mysqlMeta,
  sqlite: sqliteMeta,
  singlestore: singlestoreMeta,
  mssql: mssqlMeta,
  cockroach: cockroachMeta,
};

const metaSlugs = (items: Array<string | string[]>): string[] =>
  items.flatMap((item) => (Array.isArray(item) ? [`${item[0]}`] : []));

const routePrefix = (dialect: DocsDialectId) =>
  dialect === defaultDocsDialect ? "docs" : `docs/${dialect}`;

/** Every docs page and the entry it renders, in sidebar order per dialect. */
export const getDocsRoutes = async (): Promise<DocsRoute[]> => {
  const allDocsEntries = await getDocs();
  const entriesBySlug = new Map(allDocsEntries.map((entry) => [entry.id, entry]));
  const routes: DocsRoute[] = [];
  const routeSlugs = new Set<string>();

  const addRoute = (slug: string, entry: DocsEntry, dialect?: DocsDialectId) => {
    if (routeSlugs.has(slug)) return;
    routeSlugs.add(slug);
    routes.push({ slug, entry, dialect });
  };

  const dialects: DocsDialectId[] = [
    defaultDocsDialect,
    ...dialectSwitcherItems
      .map((dialect) => dialect.id)
      .filter((id): id is DocsDialectId => !!id && id !== defaultDocsDialect && isDocsDialectId(id)),
  ];

  // 1. Pages each dialect's _meta.json lists, from the dialect's folder or the root.
  for (const dialect of dialects) {
    for (const slug of metaSlugs(metaByDialect[dialect])) {
      const entry = entriesBySlug.get(`${dialect}/${slug}`) ?? entriesBySlug.get(slug);
      if (!entry) {
        throw new Error(
          `[docs] ${dialect}/_meta.json references "${slug}", but neither src/content/docs/${dialect}/${slug}.mdx nor src/content/docs/${slug}.mdx exists.`,
        );
      }
      addRoute(`${routePrefix(dialect)}/${slug}`, entry, dialect);
    }
  }

  // Keep direct root docs URLs available even when they are not in PG's meta.
  for (const entry of allDocsEntries) {
    if (!entry.id.includes("/")) addRoute(`docs/${entry.id}`, entry);
  }

  // 2. Tutorials and guides for every dialect that lists the folder in its meta.
  for (const folder of dialectRelatedFolder) {
    const folderEntries = allDocsEntries.filter((entry) => entry.id.startsWith(`${folder}/`));
    for (const dialect of dialects) {
      if (!metaSlugs(metaByDialect[dialect]).includes(folder)) continue;
      for (const entry of folderEntries) {
        addRoute(`${routePrefix(dialect)}/${entry.id}`, entriesBySlug.get(`${dialect}/${entry.id}`) ?? entry, dialect);
      }
    }
  }

  // 3. Single shared folders (e.g. get-started) keep their direct root URLs.
  for (const folder of commonFolders) {
    for (const entry of allDocsEntries.filter((entry) => entry.id.startsWith(`${folder}/`))) {
      const slug = `docs/${entry.id}`;
      addRoute(slug, entry, folder === "get-started" ? resolveDocsDialectFromSlug(`/${slug}`) : undefined);
    }
  }

  return routes;
};
