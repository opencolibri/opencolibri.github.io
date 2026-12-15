import { defineCollection } from 'astro:content';
import type { Loader } from 'astro/loaders';

// The manifesto lives in opencolibri/.github: it is fetched at build time, never copied into this repository.
const repo = 'https://github.com/opencolibri/.github';
const source = 'https://raw.githubusercontent.com/opencolibri/.github/main/MANIFESTO.md';

const manifestoLoader: Loader = {
  name: 'opencolibri-manifesto',
  async load({ store, renderMarkdown, generateDigest, logger }) {
    const response = await fetch(source);
    if (!response.ok) {
      throw new Error(`Cannot fetch the manifesto from ${source}: HTTP ${response.status}`);
    }
    const markdown = await response.text();

    // The first heading becomes the page title; links relative to the repository point to GitHub.
    const title = markdown.match(/^# (.+)$/m)?.[1]?.trim() ?? 'The OpenColibri manifesto';
    const body = markdown
      .replace(/^# .+\n+/m, '')
      .replace(/<!--[\s\S]*?-->\n?/g, '')
      .replace(/\]\((?!https?:|#|mailto:)([^)]+)\)/g, (_, path: string) => `](${repo}/blob/main/${path.replace(/^\.\//, '')})`);

    store.clear();
    store.set({
      id: 'manifesto',
      data: { title, url: `${repo}/blob/main/MANIFESTO.md` },
      body,
      rendered: await renderMarkdown(body),
      digest: generateDigest(markdown),
    });
    logger.info(`Loaded the manifesto from ${source}`);
  },
};

export const collections = {
  manifesto: defineCollection({ loader: manifestoLoader }),
};
