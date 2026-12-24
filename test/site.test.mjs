// Builds the site once with a known SITE_URL, then checks the output a visitor and a crawler would receive.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { checkParity, flattenKeys, minifyCss, rootFor, stripJs } from '../build.mjs';
import { seatMark } from '../src/brand.mjs';
import { esc } from '../src/page.mjs';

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

const graphOf = (file) => JSON.parse(read(file).match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];

test('structured data describes the organization, the site, each page and the offer', () => {
  for (const [code, file] of Object.entries(PAGES)) {
    const graph = graphOf(file);
    assert.deepEqual(graph.map((n) => n['@type']), ['Organization', 'WebSite', 'WebPage', 'Service']);
    const [organization, site, page, service] = graph;
    assert.equal(page.inLanguage, code);
    assert.equal(page.isPartOf['@id'], site['@id']);
    assert.equal(page.mainEntity['@id'], service['@id']);
    assert.equal(service.provider['@id'], organization['@id']);
    assert.ok(read(file).includes(`<p class="hero__note">${esc(service.description)}</p>`), `${file}: the service description must be visible text`);
  }
});

test('the organization is described identically on every page', () => {
  assert.deepEqual(graphOf(PAGES.en)[0], graphOf(PAGES['pt-BR'])[0]);
});

test('titles and descriptions fit a search result', () => {
  for (const name of ['en', 'pt-BR']) {
    const { meta } = readJson(`src/i18n/${name}.json`);
    assert.ok(meta.title.length <= 60, `${name} title: ${meta.title.length}`);
    assert.ok(meta.description.length <= 155, `${name} description: ${meta.description.length}`);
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

test('the build serves only the default site', () => {
  assert.equal(existsSync(path.join(DIST, 'a')), false);
  assert.equal(existsSync(path.join(DIST, 'b')), false);
  const xml = read('sitemap.xml');
  assert.ok(!xml.includes('/a/'));
  assert.ok(!xml.includes('/b/'));
});

test('the hero keeps a single primary call to action', () => {
  for (const file of Object.values(PAGES)) {
    const html = read(file);
    const hero = html.slice(html.indexOf('class="wrap hero"'), html.indexOf('<figure class="signal'));
    assert.equal((hero.match(/<a /g) || []).length, 1, file);
    assert.ok(hero.includes('class="btn"'), file);
    assert.ok(!hero.includes('link-arrow'), file);
    assert.ok(!html.includes('See how we work') && !html.includes('Veja como trabalhamos'), file);
  }
});

test('the logo carousel has no frame around the logos', () => {
  const css = read(PAGES.en);
  const rule = (selector) => {
    const at = css.indexOf(selector + '{');
    assert.ok(at >= 0, selector);
    return css.slice(at, css.indexOf('}', at));
  };
  for (const selector of ['.marquee', '.marquee__set li']) assert.ok(!rule(selector).includes('border'), selector);
});

test('carousel logos wait for the visitor, then load before they slide into view', () => {
  for (const page of Object.values(PAGES)) {
    const logos = read(page).match(/<img [^>]*assets\/logos\/[^>]*>/g) ?? [];
    assert.equal(logos.length, 22, `${page}: eleven logos, each with one hidden copy`);
    for (const img of logos) assert.ok(img.includes('loading="lazy"'), `${page}: ${img}`);
  }
  // Without this switch a lazy logo inside the moving strip shows blank as it enters.
  assert.match(read('assets/site.js'), /img\.loading = 'eager'/);
});

test('the ITA emblem is named in visible text', () => {
  for (const page of Object.values(PAGES)) assert.match(read(page), /alt="ITA"[^>]*><span class="marquee__name" aria-hidden="true">ITA<\/span>/);
});

test('partner leads arrive with their own message', () => {
  for (const [code, file] of Object.entries(PAGES)) {
    const { network, contact } = readJson(`src/i18n/${code === 'en' ? 'en' : 'pt-BR'}.json`);
    const html = read(file);
    assert.notEqual(network.partner.whatsappText, contact.whatsappText);
    assert.equal(html.split(esc(encodeURIComponent(network.partner.whatsappText))).length - 1, 1, file);
  }
});

test('Portuguese copy always says which "conselho" it means', () => {
  const texts = (v) => (typeof v === 'string' ? [v] : Object.values(v).flatMap(texts));
  const { hero, ...rest } = readJson('src/i18n/pt-BR.json');
  const { line1, line2, line3, ...heroRest } = hero;
  for (const text of [`${line1} ${line2} ${line3}`, ...texts(heroRest), ...texts(rest)]) assert.doesNotMatch(text, /conselho(?! de (especialistas|administração))/i, text);
});

test('the shipped script parses', () => {
  assert.doesNotThrow(() => new vm.Script(read('assets/site.js')));
});

test('the call to action is repeated mid-page and handed to the phone header', () => {
  const css = read(PAGES.en);
  assert.match(css, /\.is-past-hero:not\(\.is-open\) \.header-cta\{display:inline-flex\}/);
  assert.match(read('assets/site.js'), /classList\.toggle\('is-past-hero'/);
  for (const file of Object.values(PAGES)) {
    const html = read(file);
    assert.ok(html.includes('data-hero-cta'), file);
    assert.match(html.slice(html.indexOf('id="how"'), html.indexOf('id="network"')), /class="section-cta"><a class="btn"/, file);
  }
});

test('a logo set is wider than its strip and language links are 44px wide', () => {
  const css = read(PAGES.en);
  assert.match(css, /\.marquee__set\{[^}]*min-width:100vw;min-width:calc\(100cqw \+ 160px\)/);
  assert.match(css, /\.lang a\{[^}]*min-width:44px;min-height:44px/);
});

test('every WhatsApp link carries a unique, stable name for measuring clicks', () => {
  for (const file of Object.values(PAGES)) {
    const links = read(file).match(/<a [^>]*wa\.me[^>]*>/g);
    assert.deepEqual(links.map((a) => a.match(/data-cta="([^"]+)"/)?.[1]).sort(), ['contact', 'footer', 'header', 'hero', 'how', 'menu', 'partner'], file);
  }
});

test('stripJs drops comments and indentation but keeps code lines whole', () => {
  assert.equal(stripJs("// note\n  var a = 'https://x.y'; // kept\n\n  /** doc */\n  b();\n"), "var a = 'https://x.y'; // kept\nb();\n");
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

test('the vCAIO offer appears in reading order, in both languages', () => {
  for (const file of Object.values(PAGES)) {
    const html = read(file);
    const order = ['why', 'role', 'group', 'problems', 'method', 'how', 'network', 'contact'].map((id) => html.indexOf(`id="${id}"`));
    assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), `${file}: ${order}`);
  }
});

test('the former company name is gone from every page', () => {
  for (const file of [...Object.values(PAGES), '404.html']) assert.doesNotMatch(read(file), /forge\s*(<em>)?\s*consulting(?!\.tech)/i);
});

test('the hero shows the vCAIO taking the one open seat, described in the page language', () => {
  for (const [code, file] of Object.entries(PAGES)) {
    const html = read(file);
    const { hero } = readJson(`src/i18n/${code === 'en' ? 'en' : 'pt-BR'}.json`);
    assert.ok(html.includes(`role="img" aria-label="${esc(hero.tableAlt)}"`), file);
    assert.equal(html.split('class="plan__open"').length - 1, 1, file);
    assert.equal(html.split('class="plan__forge"').length - 1, 1, file);
  }
});

test('every gap is paired with what replaces it', () => {
  for (const file of Object.values(PAGES)) {
    const html = read(file);
    for (const part of ['class="gap__open"', 'class="gap__seat"']) assert.equal(html.split(part).length - 1, 5, `${file} ${part}`);
  }
});

test('the workflow keeps its five phases, from mapping to measurement', () => {
  const titles = (name) => readJson(`src/i18n/${name}.json`).how.items.map((p) => p.title);
  assert.deepEqual(titles('en'), ['Mapping', 'Assessment', 'Design and budget', 'Delivery', 'Measurement']);
  assert.deepEqual(titles('pt-BR'), ['Mapeamento', 'Diagnóstico', 'Desenho e orçamento', 'Entrega', 'Medição']);
});

test('seatMark adds an optional modifier class', () => {
  assert.match(seatMark(), /^<svg class="mark" /);
  assert.match(seatMark('mark--large'), /^<svg class="mark mark--large" /);
});
