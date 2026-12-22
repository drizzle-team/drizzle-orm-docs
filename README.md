## 🚀 Project Structure

MDX files are located in this folder:

```text
├── src/
│   ├── content/
│   │   └── docs
```

Every page also needs an entry in `src/content/docs/_kit-docs`. This folder has one manifest for each database:
the list of the pages that ship inside drizzle-kit as its offline docs (`drizzle-kit docs search`) for that
database. A page that ships for no database goes into `omit.json`, under the reason:

```text
├── src/content/docs/_kit-docs/
│   ├── pg.json           ["pg/select", "guides/upsert", "latest-releases/"]
│   ├── mysql.json        ["mysql/select", "guides/upsert", "latest-releases/"]
│   ├── ...               sqlite, mssql, cockroach, singlestore, gel
│   └── omit.json         { "Placeholder without content": ["gotchas"] }
```

A path is relative to `src/content/docs` and has no `.mdx`. A path that ends with `/` covers every page below it.
`pnpm build` fails when a page is in no manifest or an entry matches no page.

Announcements markdown files:

```text
├── src/
│   ├──data/
│   │   └── announcements
```

Roadmap markdown file:

```text
├── src/
│   ├──data/
│   │   └── roadmap.md
```

Shipping section yaml file:

```text
├── src/
│   ├──data/
│   │   └── shipping.yaml
```

```
progress: number
weeks:
  - date:
      start: "YYYY-MM-DD"
    details:
      - string
```


## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `pnpm install`             | Installs dependencies                            |
| `pnpm run dev`             | Starts local dev server at `localhost:4321`      |
| `pnpm run build`           | Build your production site to `./dist/`          |
| `pnpm run preview`         | Preview your build locally, before deploying     |
| `pnpm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `pnpm run astro -- --help` | Get help using the Astro CLI                     |

## 📄 License

The documentation in this repository is licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](./LICENSE). You are free to copy, redistribute and adapt it in any medium or format, including commercially, as long as you give appropriate credit.

Copyright © Drizzle Team.

### Attribution and canonical links

When you redistribute or adapt the docs (mirrors, offline documentation browsers, translations, etc.), you must give attribution in the following manner:

1. Credit **Drizzle Team** as the author and state that the content is licensed under CC BY 4.0, with a link to the [license](https://creativecommons.org/licenses/by/4.0/).
2. Link every redistributed page to its original page on `https://orm.drizzle.team`, e.g. a copy of `src/content/docs/select.mdx` links to `https://orm.drizzle.team/docs/select`.
3. Indicate if you changed the content.
4. If you republish the docs as web pages, every such page must declare the original page as its canonical URL, so search engines treat `orm.drizzle.team` as the source. A visible link alone is not sufficient:

```html
<link rel="canonical" href="https://orm.drizzle.team/docs/select" />
```

The Drizzle name and logos are not covered by this license.
