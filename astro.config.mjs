import { defineConfig } from 'astro/config';

// Served by GitHub Pages at the root of its custom domain, https://opencolibri.org/.
const site = process.env.SITE_URL ?? 'https://opencolibri.org';
const base = process.env.ASTRO_BASE ?? '/';

export default defineConfig({
  site,
  base,
  outDir: 'dist',
  // The storefront theme thumbnails are downloaded from opencolibri/starter at build time (see Themes.astro).
  image: {
    domains: ['raw.githubusercontent.com'],
  },
});
