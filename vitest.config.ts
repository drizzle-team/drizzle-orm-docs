/// <reference types="vitest" />
import { getViteConfig } from 'astro/config';

// getViteConfig lets tests import modules that use astro:* virtual modules.
export default getViteConfig({
  test: {
    environment: 'happy-dom',
  },
});
