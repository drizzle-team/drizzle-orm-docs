// Checks the build's links and compares it with the URLs the live site serves.
// Runs at the end of `pnpm build`.
import { spawnSync } from "node:child_process";

const site = "https://orm.drizzle.team";

// Builds of main always count as production, even without PROD_BUILD: without it
// every page is noindex, and the check has to catch that before it's deployed.
const isProduction =
  process.env.PROD_BUILD === "true" ||
  process.env.CF_PAGES_BRANCH === "main" ||
  process.env.GITHUB_REF === "refs/heads/main";

const args = [
  "dist",
  ...["--site", site],
  ...["--baseline", site],
  "--write-manifest",
  ...["--text", "llms.txt"],
  ...["--text", "llms-full*.txt"],
  ...["--text", "llms-full/*.txt"],
  // Previews are noindex on purpose.
  ...(isProduction ? [] : ["--preview"]),
];

const { status, error } = spawnSync("links-checker", args, { stdio: "inherit" });
if (error) throw error;
process.exit(status ?? 1);
