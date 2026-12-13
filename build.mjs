// Builds the static site into dist/: one page per language, shared assets, a 404 page, sitemap and robots.
//
//   node build.mjs                                   local build (relative links, no canonical URLs)
//   SITE_URL=https://user.github.io/repo node build.mjs   adds canonical, hreflang and social preview URLs
//
// The GitHub Pages workflow passes SITE_URL from actions/configure-pages, so custom domains work unchanged.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render404, renderPage } from './src/page.mjs';
import { renderDaylightPage } from './src/daylight.mjs';
import { renderBPage } from './src/b.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
// OUT_DIR lets the tests build somewhere else, so running them never leaves test URLs in dist/.
const OUT = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.join(ROOT, 'dist');
// Concatenated in this order into one deferred script: signal.js registers itself for site.js.
const JS_PARTS = ['signal.js', 'site.js'];
// Unindexed previews built beside production. Daylight is /a; the hybrid paper-and-dark design is /b.
const PREVIEW_DIR = 'a';
const PREVIEW_DESIGNS = [
  { dir: 'a', cssFile: 'daylight.css', render: renderDaylightPage },
  { dir: 'b', cssFile: 'b.css', render: renderBPage },
];

/** Lists every leaf key path in a locale object, e.g. flattenKeys({a: {b: 1}}) gives ["a.b"]. */
export function flattenKeys(value, prefix = '') {
  if (value === null || typeof value !== 'object') return [prefix];
  return Object.entries(value).flatMap(([k, v]) => flattenKeys(v, prefix ? `${prefix}.${k}` : k));
}

/** Throws when the locales do not define exactly the same keys, naming what is missing where. */
export function checkParity(locales) {
  const [[baseCode, baseData], ...rest] = Object.entries(locales);
  const baseKeys = new Set(flattenKeys(baseData));
  for (const [code, data] of rest) {
    const keys = new Set(flattenKeys(data));
    const missing = [...baseKeys].filter((k) => !keys.has(k));
    const extra = [...keys].filter((k) => !baseKeys.has(k));
    if (missing.length || extra.length) {
      throw new Error(`Locale "${code}" does not match "${baseCode}". Missing: [${missing.join(', ')}]. Extra: [${extra.join(', ')}].`);
    }
  }
}

/** Removes comments and collapses whitespace. Enough for this hand-written stylesheet, which avoids `a :b` selectors. */
export function minifyCss(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/:\s+/g, ':').replace(/;}/g, '}').trim();
}

/** Relative prefix from a language folder back to the site root: "" for the root page, "../" for "pt". */
export function rootFor(lang) {
  return lang.dir ? '../'.repeat(lang.dir.split('/').length) : '';
}

/** Folder of a language's preview page. Defaults to Daylight: "a", or "a/pt". Pass "b" for the hybrid preview. */
export function previewDir(lang, folder = PREVIEW_DIR) {
  return lang.dir ? `${folder}/${lang.dir}` : folder;
}

function warn(message) {
  console.warn(process.env.GITHUB_ACTIONS ? `::warning::${message}` : `warning: ${message}`);
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

async function loadInputs() {
  const config = await readJson(path.join(SRC, 'config.json'));
  const locales = {};
  for (const lang of config.languages) locales[lang.code] = await readJson(path.join(SRC, 'i18n', lang.file));
  checkParity(locales);
  const css = minifyCss(await readFile(path.join(SRC, 'styles.css'), 'utf8'));
  const previews = [];
  for (const design of PREVIEW_DESIGNS) {
    previews.push({ ...design, css: minifyCss(await readFile(path.join(SRC, design.cssFile), 'utf8')) });
  }
  const js = (await Promise.all(JS_PARTS.map((f) => readFile(path.join(SRC, f), 'utf8')))).join('\n');
  return { config, locales, css, previews, js };
}

function sitemap(languages, siteUrl, lastmod) {
  const href = (l) => `${siteUrl}/${l.dir ? l.dir + '/' : ''}`;
  const alternates = languages.map((a) => `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${href(a)}"/>`).join('');
  const urls = languages.map((l) => `<url><loc>${href(l)}</loc><lastmod>${lastmod}</lastmod>${alternates}</url>`).join('');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
    + `xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>\n`;
}

// Preview pages link to each other through `root` (the preview's own home) and to shared assets through `siteRoot`.
async function writePreviewPages({ config, locales, previews }, shared) {
  const written = [];
  for (const preview of previews) {
    for (const lang of config.languages) {
      const dir = previewDir(lang, preview.dir);
      const siteRoot = rootFor({ dir });
      const css = preview.css.replaceAll('url("assets/', `url("${siteRoot}assets/`);
      const ctx = { t: locales[lang.code], lang, languages: config.languages, locales, config, root: rootFor(lang), siteRoot, pagePath: `${dir}/`, css, ...shared };
      const file = path.join(OUT, dir, 'index.html');
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, preview.render(ctx));
      written.push(file);
    }
  }
  return written;
}

async function writePages(inputs, siteUrl) {
  const { config, locales, css, js } = inputs;
  const jsHash = createHash('sha256').update(js).digest('hex').slice(0, 10);
  const year = String(new Date().getFullYear());
  const written = [];
  for (const lang of config.languages) {
    const root = rootFor(lang);
    const pageCss = css.replaceAll('url("assets/', `url("${root}assets/`);
    const ctx = { t: locales[lang.code], lang, languages: config.languages, locales, config, root, siteUrl, year, css: pageCss, jsHash };
    const file = path.join(OUT, lang.dir, 'index.html');
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, renderPage(ctx));
    written.push(file);
  }
  written.push(...await writePreviewPages(inputs, { siteUrl, year, jsHash }));
  await writeFile(path.join(OUT, 'assets', 'site.js'), js);
  return written;
}

async function report(files) {
  for (const file of files) {
    const data = await readFile(file);
    console.log(`${path.relative(ROOT, file).padEnd(28)} ${String(data.length).padStart(7)} B  ${String(gzipSync(data).length).padStart(6)} B gzip`);
  }
}

async function build() {
  const inputs = await loadInputs();
  const siteUrl = String(process.env.SITE_URL || inputs.config.siteUrl || '').replace(/\/+$/, '');
  await rm(OUT, { recursive: true, force: true });
  await cp(path.join(SRC, 'assets'), path.join(OUT, 'assets'), { recursive: true });
  const pages = await writePages(inputs, siteUrl);
  const basePath = siteUrl ? new URL(siteUrl + '/').pathname : '/';
  await writeFile(path.join(OUT, '404.html'), render404({ basePath, ...inputs, languages: inputs.config.languages }));
  await writeFile(path.join(OUT, '.nojekyll'), '');
  if (siteUrl) {
    await writeFile(path.join(OUT, 'sitemap.xml'), sitemap(inputs.config.languages, siteUrl, new Date().toISOString().slice(0, 10)));
    await writeFile(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`);
  } else {
    warn('No SITE_URL or siteUrl set: canonical, hreflang, sitemap and social preview tags are left out.');
  }
  await report([...pages, path.join(OUT, 'assets', 'site.js')]);
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  build().catch((err) => {
    console.error(`build failed: ${err.message}`);
    process.exit(1);
  });
}
