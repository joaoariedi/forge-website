// Builds the site once with a known SITE_URL, then checks the output a visitor and a crawler would receive.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { checkParity, flattenKeys, minifyCss, previewDir, rootFor } from '../build.mjs';
import { esc } from '../src/page.mjs';
import { DAYLIGHT_SIGNAL_STOPS, daylightImageName } from '../src/daylight.mjs';
import { bImageName } from '../src/b.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = mkdtempSync(path.join(os.tmpdir(), 'forge-site-test-'));
const SITE_URL = 'https://example.github.io/forge';
const PAGES = { en: 'index.html', 'pt-BR': 'pt/index.html' };
// The Daylight design, built beside production as an unindexed preview.
const PREVIEW = { en: 'a/index.html', 'pt-BR': 'a/pt/index.html' };
// The hybrid paper-and-dark design, built the same way under /b.
const BAND = { en: 'b/index.html', 'pt-BR': 'b/pt/index.html' };
const LOCALE_FILES = { en: 'src/i18n/en.json', 'pt-BR': 'src/i18n/pt-BR.json' };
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
  for (const file of [...Object.values(PAGES), ...Object.values(PREVIEW), ...Object.values(BAND), '404.html']) {
    const html = read(file);
    for (const leak of ['undefined', '[object Object]', '{year}', 'NaN']) assert.ok(!html.includes(leak), `${file} contains ${leak}`);
  }
});

test('every local file a page references exists', () => {
  for (const file of [...Object.values(PAGES), ...Object.values(PREVIEW), ...Object.values(BAND), '404.html']) {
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

// ---- the Daylight preview ----

const leafStrings = (value) => (value !== null && typeof value === 'object' ? Object.values(value).flatMap(leafStrings) : [String(value)]);

test('previewDir nests each language under the preview folder', () => {
  assert.equal(previewDir({ dir: '' }), 'a');
  assert.equal(previewDir({ dir: 'pt' }), 'a/pt');
  assert.equal(rootFor({ dir: previewDir({ dir: 'pt' }) }), '../../');
  assert.equal(previewDir({ dir: '' }, 'b'), 'b');
  assert.equal(previewDir({ dir: 'pt' }, 'b'), 'b/pt');
  assert.equal(rootFor({ dir: previewDir({ dir: 'pt' }, 'b') }), '../../');
});

test('daylightImageName derives the preview image from the production one', () => {
  assert.equal(daylightImageName({ meta: { ogImage: 'og-en.png' } }), 'daylight-og-en.png');
});

test('the preview exists in both languages and declares each', () => {
  for (const [code, file] of Object.entries(PREVIEW)) assert.match(read(file), new RegExp(`<html lang="${code}"`));
});

test('the preview stays out of search: noindex, no canonical, hreflang or structured data', () => {
  for (const file of Object.values(PREVIEW)) {
    const html = read(file);
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    for (const banned of ['rel="canonical"', 'rel="alternate"', 'hreflang="x-default"', 'application/ld+json']) {
      assert.ok(!html.includes(banned), `${file} contains ${banned}`);
    }
  }
  assert.ok(!read('sitemap.xml').includes('/a/'), 'the sitemap lists a preview page');
});

test('the preview carries every locale string that production renders', () => {
  for (const [code, file] of Object.entries(PAGES)) {
    const production = read(file);
    const preview = read(PREVIEW[code]);
    const rendered = leafStrings(readJson(LOCALE_FILES[code])).map(esc).filter((s) => production.includes(s));
    assert.ok(rendered.length > 80, `only ${rendered.length} strings found in ${file}`);
    const missing = rendered.filter((s) => !preview.includes(s));
    assert.deepEqual(missing, [], `${PREVIEW[code]} lacks production strings`);
  }
});

test('the preview sets the final headline word on its gold block, in each language', () => {
  for (const [code, file] of Object.entries(PREVIEW)) {
    const word = esc(readJson(LOCALE_FILES[code]).hero.line3Gold);
    assert.ok(read(file).includes(`<span class="highlight">${word}</span>`), `${file} lacks the highlighted ${word}`);
  }
});

test('the preview preloads exactly the fonts its stylesheet declares', () => {
  for (const file of Object.values(PREVIEW)) {
    const html = read(file);
    const preloads = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)].map((m) => path.basename(m[1]));
    const declared = [...html.matchAll(/@font-face\{[^}]*?url\("([^"]+\.woff2)"\)/g)].map((m) => path.basename(m[1]));
    assert.deepEqual(preloads, ['schibsted-grotesk.woff2', 'newsreader.woff2', 'newsreader-italic.woff2'], file);
    assert.deepEqual([...preloads].sort(), [...declared].sort(), `${file} preloads differ from its @font-face sources`);
  }
});

test('the preview keeps its brand and language links inside the preview', () => {
  for (const file of Object.values(PREVIEW)) {
    const html = read(file);
    const pageUrl = new URL(file.replace(/index\.html$/, ''), `${SITE_URL}/`);
    const links = [...html.matchAll(/<a [^>]*?href="([^"#][^"]*)"/g)].map((m) => m[1]).filter((href) => !/^https?:/.test(href));
    assert.ok(links.length >= 4, `${file} has ${links.length} internal links`);
    for (const href of links) assert.match(new URL(href, pageUrl).href, new RegExp(`^${SITE_URL}/a/`), `${file} links out of the preview: ${href}`);
  }
});

test('the preview redirects like production, to its own Portuguese page', () => {
  const en = read(PREVIEW.en);
  assert.ok(en.includes('var t={"pt":"pt/"}') && en.includes('location.replace(t[k]+location.search+location.hash)'));
  assert.ok(!read(PREVIEW['pt-BR']).includes('location.replace('), 'only the default-language preview may redirect');
});

test('the preview opens WhatsApp from every call to action, as production does', () => {
  for (const [code, file] of Object.entries(PREVIEW)) {
    const count = (html) => (html.match(/href="https:\/\/wa\.me\//g) || []).length;
    assert.equal(count(read(file)), count(read(PAGES[code])), file);
  }
});

test('the preview link-preview tags point at its own images', () => {
  for (const [code, file] of Object.entries(PREVIEW)) {
    const html = read(file);
    const image = `${SITE_URL}/assets/daylight-og-${code === 'en' ? 'en' : 'pt'}.png`;
    assert.ok(html.includes(`property="og:image" content="${image}"`), `${file} og:image`);
    assert.ok(html.includes(`name="twitter:image" content="${image}"`), `${file} twitter:image`);
    assert.ok(html.includes(`property="og:url" content="${SITE_URL}/${file.replace(/index\.html$/, '')}"`), `${file} og:url`);
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
  }
  for (const name of ['daylight-og-en.png', 'daylight-og-pt.png']) {
    const png = readFileSync(path.join(DIST, 'assets', name));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], name);
    assert.ok(png.length < 300 * 1024, `${name} is ${png.length} bytes`);
  }
});

test('the preview logo strips expose each name once to assistive technology', () => {
  const visibleAlts = [...read(PREVIEW.en).matchAll(/<img [^>]*alt="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(visibleAlts, ['MIT', 'ITA', 'USP', 'UNESP', 'UNICAMP', 'Biohub', 'Marco', 'DigitalOcean', 'Batuta', 'Lecom', 'Ikatec']);
});

// ---- the /b preview (Daylight on paper, Main's dark particle strip) ----

function relLum(hex) {
  const channels = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a, b) {
  const [hi, lo] = [relLum(a), relLum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('bImageName derives the preview image from the production one', () => {
  assert.equal(bImageName({ meta: { ogImage: 'og-en.png' } }), 'b-og-en.png');
});

test('the b preview exists in both languages and declares each', () => {
  for (const [code, file] of Object.entries(BAND)) assert.match(read(file), new RegExp(`<html lang="${code}"`));
});

test('the b preview stays out of search: noindex, no canonical, hreflang or structured data', () => {
  for (const file of Object.values(BAND)) {
    const html = read(file);
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    for (const banned of ['rel="canonical"', 'rel="alternate"', 'hreflang="x-default"', 'application/ld+json']) {
      assert.ok(!html.includes(banned), `${file} contains ${banned}`);
    }
  }
  assert.ok(!read('sitemap.xml').includes('/b/'), 'the sitemap lists the b preview');
});

test('the b preview carries every locale string that production renders', () => {
  for (const [code, file] of Object.entries(PAGES)) {
    const production = read(file);
    const preview = read(BAND[code]);
    const rendered = leafStrings(readJson(LOCALE_FILES[code])).map(esc).filter((s) => production.includes(s));
    assert.ok(rendered.length > 80, `only ${rendered.length} strings found in ${file}`);
    const missing = rendered.filter((s) => !preview.includes(s));
    assert.deepEqual(missing, [], `${BAND[code]} lacks production strings`);
  }
});

test('the b preview sets the final headline word on its gold block, in each language', () => {
  for (const [code, file] of Object.entries(BAND)) {
    const word = esc(readJson(LOCALE_FILES[code]).hero.line3Gold);
    assert.ok(read(file).includes(`<span class="highlight">${word}</span>`), `${file} lacks the highlighted ${word}`);
  }
});

test('the b preview preloads exactly the fonts its stylesheet declares', () => {
  for (const file of Object.values(BAND)) {
    const html = read(file);
    const preloads = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)].map((m) => path.basename(m[1]));
    const declared = [...html.matchAll(/@font-face\{[^}]*?url\("([^"]+\.woff2)"\)/g)].map((m) => path.basename(m[1]));
    assert.deepEqual(preloads, ['schibsted-grotesk.woff2', 'newsreader.woff2', 'newsreader-italic.woff2'], file);
    assert.deepEqual([...preloads].sort(), [...declared].sort(), `${file} preloads differ from its @font-face sources`);
  }
});

test('the b preview keeps its brand and language links inside /b', () => {
  for (const file of Object.values(BAND)) {
    const html = read(file);
    const pageUrl = new URL(file.replace(/index\.html$/, ''), `${SITE_URL}/`);
    const links = [...html.matchAll(/<a [^>]*?href="([^"#][^"]*)"/g)].map((m) => m[1]).filter((href) => !/^https?:/.test(href));
    assert.ok(links.length >= 4, `${file} has ${links.length} internal links`);
    for (const href of links) assert.ok(new URL(href, pageUrl).href.startsWith(`${SITE_URL}/b/`), `${file} links out of /b: ${href}`);
  }
});

test('the b preview redirects like production, to its own Portuguese page', () => {
  const en = read(BAND.en);
  assert.ok(en.includes('var t={"pt":"pt/"}') && en.includes('location.replace(t[k]+location.search+location.hash)'));
  assert.ok(!read(BAND['pt-BR']).includes('location.replace('), 'only the default-language preview may redirect');
});

test('the b preview opens WhatsApp from every call to action, as production does', () => {
  for (const [code, file] of Object.entries(BAND)) {
    const count = (html) => (html.match(/href="https:\/\/wa\.me\//g) || []).length;
    assert.equal(count(read(file)), count(read(PAGES[code])), file);
  }
});

test('the b preview link-preview tags point at its own images', () => {
  for (const [code, file] of Object.entries(BAND)) {
    const html = read(file);
    const image = `${SITE_URL}/assets/b-og-${code === 'en' ? 'en' : 'pt'}.png`;
    assert.ok(html.includes(`property="og:image" content="${image}"`), `${file} og:image`);
    assert.ok(html.includes(`name="twitter:image" content="${image}"`), `${file} twitter:image`);
    assert.ok(html.includes(`property="og:url" content="${SITE_URL}/${file.replace(/index\.html$/, '')}"`), `${file} og:url`);
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
  }
  for (const name of ['b-og-en.png', 'b-og-pt.png']) {
    const png = readFileSync(path.join(DIST, 'assets', name));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], name);
    assert.ok(png.length < 300 * 1024, `${name} is ${png.length} bytes`);
  }
});

test('the b preview logo strips expose each name once to assistive technology', () => {
  const visibleAlts = [...read(BAND.en).matchAll(/<img [^>]*alt="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(visibleAlts, ['MIT', 'ITA', 'USP', 'UNESP', 'UNICAMP', 'Biohub', 'Marco', 'DigitalOcean', 'Batuta', 'Lecom', 'Ikatec']);
});

test('the b preview keeps the full wordmark, Main\'s particle colours, and the charcoal method band', () => {
  for (const file of Object.values(BAND)) {
    const html = read(file);
    assert.match(html, /class="wordmark[^"]*"[^>]*>FORGE <span class="wordmark__sub">Consulting<\/span>/);
    assert.ok(!html.includes('.wordmark__sub{display:none}'), `${file} hides Consulting the way /a does`);
    assert.match(html, /<canvas data-signal><\/canvas><div class="signal__bar">/);
    assert.ok(!html.includes('data-signal-stops'), `${file} overrides Main's particle colours`);
    assert.match(html, /<section class="band-method"/);
    assert.ok(html.includes('.signal{background:#0B0C0D'), `${file} signal band`);
    assert.ok(html.includes('.band-method{--ink:#F4F3EF'), `${file} method band`);
    assert.ok(html.includes('.site-footer{--ink:#F1F0ED'), `${file} dark footer`);
    assert.ok(html.includes('background:#0B0C0D'), `${file} dark ground`);
    assert.ok(html.includes('background:#121417'), `${file} charcoal band`);
  }
  assert.ok(!read(PREVIEW.en).includes('band-method'), 'daylight picked up the b layout');
  assert.ok(!read(PAGES.en).includes('band-method'), 'production picked up the b layout');
});

test('the b preview text colors clear WCAG AA on their grounds', () => {
  assert.ok(contrast('#17191B', '#FDFDFC') >= 7);
  assert.ok(contrast('#565C62', '#FDFDFC') >= 4.5);
  assert.ok(contrast('#F4F3EF', '#121417') >= 7);
  assert.ok(contrast('#C8CCD1', '#121417') >= 4.5);
  assert.ok(contrast('#E4E2DC', '#121417') >= 4.5);
  assert.ok(contrast('#F1F0ED', '#0B0C0D') >= 7);
  assert.ok(contrast('#B7BCC3', '#0B0C0D') >= 4.5);
  assert.ok(contrast('#F7A427', '#0B0C0D') >= 4.5);
  assert.ok(contrast('#FFD48A', '#121417') >= 4.5);
  assert.ok(contrast('#FFD48A', '#0B0C0D') >= 4.5);
  assert.ok(contrast('#17191B', '#F7A427') >= 4.5);
  // Gold type on the paper ground fails, which is why the headline uses a gold block behind ink.
  assert.ok(contrast('#F7A427', '#FDFDFC') < 3);
});

// ---- the signal figure's colours (signal.js runs in a sandbox with fake canvas and window) ----

class FakeContext2D {
  constructor() { this.fills = []; this.fillStyle = ''; }
  setTransform() {}
  clearRect() {}
  fillRect() { this.fills.push(this.fillStyle); }
}

class FakeCanvas {
  constructor(stopsAttribute) { this.clientWidth = 600; this.clientHeight = 100; this.context = new FakeContext2D(); this.stopsAttribute = stopsAttribute; }
  getContext() { return this.context; }
  getAttribute(name) { return name === 'data-signal-stops' ? this.stopsAttribute ?? null : null; }
}

/** Draws the figure's still frame (motion paused) and returns each particle's fill colour, in particle order. */
function drawStillFrame(stopsAttribute) {
  const frames = [];
  const window = { devicePixelRatio: 1, addEventListener() {} };
  vm.runInNewContext(readFileSync(path.join(ROOT, 'src', 'signal.js'), 'utf8'), { window, requestAnimationFrame: (fn) => frames.push(fn) });
  const canvas = new FakeCanvas(stopsAttribute);
  window.ForgeSignal(canvas, { paused: () => true });
  frames.shift()(0);
  return canvas.context.fills;
}

/** The particles' starting positions, from the same seeded generator signal.js uses (five draws per particle, x first). */
function particleStarts(count) {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return Array.from({ length: count }, () => { const x = rnd(); for (let i = 0; i < 4; i++) rnd(); return x; });
}

test('the figure keeps the dark design\'s colours when a page sets none', () => {
  const smoothstep = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // The formula signal.js used before its colours became configurable.
  const original = (x) => { const k = smoothstep(0.45, 0.9, x); return `rgba(${Math.round(120 + 127 * k)},${Math.round(128 + 36 * k)},${Math.round(137 - 98 * k)},${(0.45 + 0.5 * k).toFixed(2)})`; };
  const fills = drawStillFrame();
  assert.equal(fills.length, 150);
  assert.deepEqual(fills, particleStarts(150).map(original));
  assert.deepEqual(drawStillFrame('not json'), fills, 'an unreadable attribute falls back to the defaults');
});

test('the figure on paper runs grey, then ink in the lanes, then gold where they meet', () => {
  const fills = drawStillFrame(JSON.stringify(DAYLIGHT_SIGNAL_STOPS));
  const starts = particleStarts(150);
  const at = (test) => [...new Set(starts.map((x, i) => (test(x) ? fills[i] : null)).filter(Boolean))];
  assert.deepEqual(at((x) => x < 0.12), ['rgba(150,155,160,0.50)']);
  assert.deepEqual(at((x) => x > 0.55 && x < 0.66), ['rgba(23,25,27,0.95)']);
  assert.deepEqual(at((x) => x > 0.92), ['rgba(224,145,26,0.95)']);
});
