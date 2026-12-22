#!/usr/bin/env node

// Runs axe-core on the built website (dist/): every page, at desktop and mobile widths, in the light and dark color
// schemes. Same rules as the theme check of opencolibri/starter (scripts/check-theme-accessibility.mjs).
//
// Usage: npm run build && npm run a11y
// Requires Google Chrome or Chromium: set CHROME_BIN when it is not detected.
// Exits with code 1 when a violation is found. The elements axe-core cannot decide (text over a gradient, for
// example) do not fail the check: they are counted "to review".

import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { preview } from 'astro';
import puppeteer from 'puppeteer-core';

const root = fileURLToPath(new URL('..', import.meta.url));
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const colorSchemes = ['light', 'dark'];
const viewports = {
  desktop: { width: 1440, height: 1000 },
  mobile: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
// WCAG 2.1 A and AA, plus the best-practice rules about landmarks and headings.
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const extraRules = [
  'region',
  'landmark-one-main',
  'landmark-unique',
  'landmark-no-duplicate-banner',
  'landmark-no-duplicate-contentinfo',
  'landmark-no-duplicate-main',
  'landmark-banner-is-top-level',
  'landmark-contentinfo-is-top-level',
  'landmark-main-is-top-level',
  'page-has-heading-one',
  'heading-order',
];

if (!existsSync(`${root}dist/index.html`)) throw new Error('dist/ is missing: run "npm run build" first');

// The root page only redirects to a language: every other page is checked.
const pages = readdirSync(`${root}dist`, { recursive: true })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => file.endsWith('/index.html'))
  .map((file) => file.slice(0, -'index.html'.length))
  .sort();

const server = await preview({ root, server: { port: 4399 }, logLevel: 'error' });
const base = (process.env.ASTRO_BASE ?? '/').replace(/\/*$/, '/');
const count = (rules) => rules.reduce((total, rule) => total + rule.nodes.length, 0);

async function audit(browser, path, viewportName, colorScheme) {
  const page = await browser.newPage();
  await page.setViewport(viewports[viewportName]);
  await page.setCacheEnabled(false);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: colorScheme }]);
  const response = await page.goto(`http://localhost:${server.port}${base}${path}`, { waitUntil: 'load' });
  if (!response.ok()) throw new Error(`/${path} returned HTTP ${response.status()}`);
  // Without animations, axe-core measures the final colors rather than a frame in the middle of a fade. It cannot decide
  // on any text of the themes section over its decorative glow: hide it, to check that text on the plain background.
  await page.addStyleTag({ content: `
    *, ::before, ::after { transition: none !important; animation: none !important; }
    .themes-sec::before { display: none !important; }
  ` });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.addScriptTag({ path: axePath });
  const { violations, incomplete } = await page.evaluate(
    (values, rules) => axe.run({
      runOnly: { type: 'tag', values },
      rules: Object.fromEntries(rules.map((rule) => [rule, { enabled: true }])),
      resultTypes: ['violations', 'incomplete'],
    }),
    tags,
    extraRules,
  );
  await page.close();

  const lines = [`${violations.length ? '✗' : '✓'} /${path} ${viewportName} ${colorScheme}: ${count(violations)} violation(s), ${count(incomplete)} to review`];
  for (const rule of violations) {
    lines.push(`  ${rule.id}: ${rule.help} (${rule.helpUrl})`);
    for (const node of rule.nodes) {
      const data = node.any.find((check) => check.data?.contrastRatio)?.data;
      const contrast = data ? ` ${data.contrastRatio}:1, ${data.expectedContrastRatio} expected (${data.fgColor} on ${data.bgColor})` : '';
      lines.push(`    ${node.target.flat().join(' ')}${contrast}`);
    }
  }

  return { count: count(violations), report: lines.join('\n') };
}

let browser;
let violationCount = 0;
try {
  browser = await puppeteer.launch({
    ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
    args: ['--no-sandbox'],
  });
  const combinations = pages.flatMap((path) => Object.keys(viewports).flatMap((viewport) => colorSchemes.map((scheme) => [path, viewport, scheme])));
  // A few tabs at once, reported in order.
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < combinations.length) {
      const index = next++;
      results[index] = await audit(browser, ...combinations[index]);
    }
  }));
  for (const result of results) {
    violationCount += result.count;
    console.log(result.report);
  }
} finally {
  await browser?.close();
  await server.stop();
}

if (violationCount > 0) {
  console.error(`\n${violationCount} accessibility violation(s) found.`);
  process.exitCode = 1;
}
