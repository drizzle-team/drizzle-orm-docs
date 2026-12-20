// Build-time input for scripts/llms.ts: every docs page in sidebar order with
// its dialect. The script reads it after `astro build` and deletes it from dist.
import type { APIRoute } from "astro";
import { getDocsRoutes } from "@/docs-routes";

export type LlmsRoute = {
  path: string;
  entryId: string;
  title?: string;
  dialect?: string;
};

export const GET: APIRoute = async () => {
  const routes: LlmsRoute[] = (await getDocsRoutes()).map(({ slug, entry, dialect }) => ({
    path: `/${slug}`,
    entryId: entry.id,
    title: entry.data.title,
    dialect,
  }));
  routes.push({ path: "/drizzle-studio/overview", entryId: "drizzle-studio/overview" });
  return new Response(JSON.stringify(routes));
};
