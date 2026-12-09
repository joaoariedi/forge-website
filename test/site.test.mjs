// Builds the site once with a known SITE_URL, then checks the output a visitor and a crawler would receive.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkParity, flattenKeys, minifyCss, rootFor } from '../build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = mkdtempSync(path.join(os.tmpdir(), 'forge-site-test-'));
const SITE_URL = 'https://example.github.io/forge';
const PAGES = { en: 'index.html', 'pt-BR': 'pt/index.html' };
const read = (rel) => readFileSync(path.join(DIST, rel), 'utf8');
const readJson = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));

before(() => {
  execFileSync(process.execPath, ['build.mjs'], { cwd: ROOT, env: { ...process.env, SITE_URL, OUT_DIR: DIST }, stdio: 'pipe' });
});

after(() => rmSync(DIST, { recursive: true, force: true }));

test('flattenKeys lists leaf paths, array indices included', () => {
  assert.deepEqual(flattenKeys({ a: { b: 1 }, c: [{ d: 2 }] }), ['a.b', 'c.0.d']);
});

test('checkParity names the keys one locale lacks', () => {
  assert.throws(() => checkParity({ en: { a: 1, b: 2 }, pt: { a: 1 } }), /Missing: \[b\]/);
  assert.doesNotThrow(() => checkParity({ en: { a: 1 }, pt: { a: 'x' } }));
});

test('the English and Portuguese files define the same keys', () => {
  assert.doesNotThrow(() => checkParity({ en: readJson('src/i18n/en.json'), pt: readJson('src/i18n/pt-BR.json') }));
});

test('minifyCss keeps spaces that carry meaning', () => {
  assert.equal(minifyCss('a { padding: calc(1px + 2px) 0 }  /* x */ b > c { x: 1; }'), 'a{padding:calc(1px + 2px) 0}b>c{x:1}');
});

test('rootFor walks back from nested language folders', () => {
  assert.equal(rootFor({ dir: '' }), '');
  assert.equal(rootFor({ dir: 'pt' }), '../');
});

test('each page declares its own language', () => {
  for (const [code, file] of Object.entries(PAGES)) assert.match(read(file), new RegExp(`<html lang="${code}"`));
});

test('each page links every language version and a default', () => {
  for (const file of Object.values(PAGES)) {
    const html = read(file);
    assert.match(html, new RegExp(`hreflang="en" href="${SITE_URL}/"`));
    assert.match(html, new RegExp(`hreflang="pt-BR" href="${SITE_URL}/pt/"`));
    assert.match(html, /hreflang="x-default"/);
  }
});

test('no template value leaks into the output', () => {
  for (const file of [...Object.values(PAGES), '404.html']) {
    const html = read(file);
    for (const leak of ['undefined', '[object Object]', '{year}', 'NaN']) assert.ok(!html.includes(leak), `${file} contains ${leak}`);
  }
});

test('every local file a page references exists', () => {
  for (const file of [...Object.values(PAGES), '404.html']) {
    const html = read(file);
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"|url\("([^"]+)"\)|content="(https:[^"]+)"/g)].map((m) => m[1] || m[2] || m[3]);
    for (const ref of refs) {
      if (/^(mailto:|#|data:)/.test(ref) || (/^https?:/.test(ref) && !ref.startsWith(SITE_URL))) continue;
      const clean = ref.split(/[?#]/)[0];
      let target = clean.startsWith(SITE_URL) ? path.join(DIST, clean.slice(SITE_URL.length))
        : clean.startsWith('/') ? path.join(DIST, clean.replace(/^\/forge\//, '/'))
          : path.join(DIST, path.dirname(file), clean);
      if (clean === '' || clean.endsWith('/')) target = path.join(target, 'index.html');
      assert.ok(existsSync(target), `${file} references missing ${ref}`);
    }
  }
});

test('the logo strips expose each name once to assistive technology', () => {
  const html = read(PAGES.en);
  const visibleAlts = [...html.matchAll(/<img [^>]*alt="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(visibleAlts, ['MIT', 'ITA', 'USP', 'UNESP', 'UNICAMP', 'Biohub', 'Marco', 'DigitalOcean', 'Batuta', 'Lecom', 'Ikatec']);
});

test('the sitemap lists both languages', () => {
  const xml = read('sitemap.xml');
  assert.match(xml, new RegExp(`<loc>${SITE_URL}/</loc>`));
  assert.match(xml, new RegExp(`<loc>${SITE_URL}/pt/</loc>`));
});

test('link-preview tags are complete for chat and social crawlers', () => {
  for (const [code, file] of Object.entries(PAGES)) {
    const html = read(file);
    const image = `${SITE_URL}/assets/og-${code === 'en' ? 'en' : 'pt'}.png`;
    for (const tag of [`property="og:image" content="${image}"`, 'property="og:image:type" content="image/png"',
      'property="og:image:width" content="1200"', 'property="og:image:height" content="630"', 'property="og:title"',
      'property="og:description"', 'property="og:url"', 'name="twitter:card" content="summary_large_image"',
      `name="twitter:image" content="${image}"`, 'name="twitter:title"', 'name="twitter:description"']) {
      assert.ok(html.includes(tag), `${file} lacks ${tag}`);
    }
  }
});

test('the preview images are 1200x630 PNGs under 300 KB', () => {
  for (const name of ['og-en.png', 'og-pt.png']) {
    const png = readFileSync(path.join(DIST, 'assets', name));
    assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], name);
    assert.ok(png.length < 300 * 1024, `${name} is ${png.length} bytes`);
  }
});

test('structured data describes the organization, the site and each page', () => {
  for (const [code, file] of Object.entries(PAGES)) {
    const json = read(file).match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1];
    const graph = JSON.parse(json)['@graph'];
    assert.deepEqual(graph.map((n) => n['@type']), ['Organization', 'WebSite', 'WebPage']);
    assert.equal(graph[2].inLanguage, code);
    assert.equal(graph[2].isPartOf['@id'], graph[1]['@id']);
  }
});

test('the language redirect keeps campaign parameters', () => {
  assert.ok(read(PAGES.en).includes('location.replace(t[k]+location.search+location.hash)'));
  assert.ok(!read(PAGES['pt-BR']).includes('location.replace('), 'only the default-language page may redirect');
});

test('pages are indexable and the sitemap is dated', () => {
  for (const file of Object.values(PAGES)) assert.match(read(file), /<meta name="robots" content="index, follow/);
  assert.match(read('sitemap.xml'), /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});
