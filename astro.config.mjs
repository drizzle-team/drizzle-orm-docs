import { defineConfig } from "astro/config";
import { loadEnv } from "vite";
import mdx from "@astrojs/mdx";
import { unified } from "@astrojs/markdown-remark";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import yaml from "@rollup/plugin-yaml";
import { codeSnippetTransformer } from "./src/transformers";
import { redirectsPlugin } from "./src/redirects-plugin.mjs";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
  transformerNotationFocus,
  transformerNotationErrorLevel,
  transformerMetaHighlight,
  transformerMetaWordHighlight,
} from "@shikijs/transformers";

const env = loadEnv(process.env.NODE_ENV, process.cwd(), "");
const isProd = env.PROD_BUILD === "true";

// Astro 7 strips one trailing newline from a code block before highlighting;
// Astro 4 rendered it as an empty last line, and ~290 blocks rely on that
// spacing. Flag fenced blocks that end with a newline so the transformer
// below can put it back. Drop both to let those blocks lose the empty line.
const TRAILING_NEWLINE_FLAG = "__keepTrailingNewline";
const remarkFlagTrailingNewline = () => (tree) => {
  const walk = (node) => {
    if (node.type === "code" && node.value.endsWith("\n")) {
      node.meta = node.meta ? `${node.meta} ${TRAILING_NEWLINE_FLAG}` : TRAILING_NEWLINE_FLAG;
    }
    node.children?.forEach(walk);
  };
  walk(tree);
};
const transformerKeepTrailingNewline = () => ({
  name: "keep-trailing-newline",
  preprocess(code, options) {
    return options.meta?.__raw?.includes(TRAILING_NEWLINE_FLAG) ? `${code}\n` : code;
  },
});

// https://astro.build/config
export default defineConfig({
  site: isProd ? "https://orm.drizzle.team" : "http://localhost:4321",
  build: {
    format: "file", // mandatory due to CloudFlare Pages trailing slash problem
  },
  // Astro 7 defaults to "jsx", which drops whitespace between inline elements.
  compressHTML: true,
  vite: {
    plugins: [yaml(), redirectsPlugin()],
    build: {
      // Vite 8 minifies CSS with Lightning CSS by default, which rewrites
      // values (for example it reverses gradients, which changes how stops
      // with a midpoint hint blend). Keep esbuild, the minifier Vite 5 used,
      // with Vite 5's default browser targets.
      cssMinify: "esbuild",
      cssTarget: ["chrome87", "edge88", "firefox78", "safari14"],
    },
    css: {
      preprocessorOptions: {
        scss: {
          api: "modern-compiler",
        },
      },
    },
  },
  image: {
    domains: ["img.youtube.com"],
  },
  prefetch: isProd
    ? {
        prefetchAll: true,
        defaultStrategy: "viewport",
      }
    : undefined,
  integrations: [
    mdx(),
    react({
      experimentalReactChildren: true,
    }),
    ...(isProd
      ? [sitemap({ filter: (page) => !/\/docs\/[^/]+\/get-started\/?$/.test(page) })]
      : []),
  ],
  markdown: {
    // Astro 7 defaults to Sätteri, which doesn't run rehype plugins
    // (rehype-slug, rehype-autolink-headings).
    processor: unified({
      remarkPlugins: [remarkFlagTrailingNewline],
      rehypePlugins: [
        rehypeSlug,
        [
          rehypeAutolinkHeadings,
          {
            behavior: "append",
            properties: {
              class: "autolink-header",
              ariaHidden: true,
              tabIndex: -1,
            },
            test: ["h2", "h3", "h4", "h5"],
          },
        ],
      ],
    }),
    shikiConfig: {
      theme: "css-variables",
      transformers: [
        transformerKeepTrailingNewline(),
        codeSnippetTransformer(),
        transformerNotationDiff(),
        transformerNotationHighlight(),
        transformerNotationWordHighlight(),
        transformerNotationFocus(),
        transformerNotationErrorLevel(),
        transformerMetaHighlight(),
        transformerMetaWordHighlight(),
      ],
    },
  },
  redirects: {
    "/docs": "/docs/overview"
  },
  shikiConfig: {
    wrap: true,
    skipInline: false,
  },
});
