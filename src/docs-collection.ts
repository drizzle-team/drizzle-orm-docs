import { getCollection, type CollectionEntry } from "astro:content";

export type DocsEntry = CollectionEntry<"docs">;

// Astro 4 returned docs sorted by file path; the glob loader sorts by id,
// which differs where a file name has a space ("dynamic-query-building copy").
// Several callers keep the first match or the original order for equal dates,
// so keep the file path order.
export const getDocs = async (
  filter?: (entry: DocsEntry) => boolean,
): Promise<DocsEntry[]> => {
  const entries = await getCollection("docs", filter);
  return entries.sort((a, b) =>
    a.filePath! < b.filePath! ? -1 : a.filePath! > b.filePath! ? 1 : 0,
  );
};
