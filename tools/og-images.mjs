// Regenerates the 1200x630 link-preview images (WhatsApp, LinkedIn, X, Slack) from the hero copy in src/i18n.
// Run it after changing the headline or the eyebrow, then commit the PNGs it writes to src/assets/:
//
//   npm install --no-save playwright && npx playwright install chromium
//   node tools/og-images.mjs
//
// Playwright is not a dependency of the site: the build and the tests never need it.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { seatMark, tablePlan } from '../src/brand.mjs';
import { esc } from '../src/page.mjs';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

// Fonts are inlined as data URIs: a page set with setContent() may not read file:// URLs, and a missing
// font silently falls back to a system face (the first version of these images shipped in a monospace).
async function fontFace(family, file, weight) {
  const data = (await readFile(path.join(SRC, 'assets', 'fonts', file))).toString('base64');
  return `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${data}) format("woff2");font-weight:${weight}}`;
}

function card(t, lang, fonts) {
  const h = t.hero;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
${fonts}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#26292D;color:#FDFDFC;font-family:"Hanken Grotesk";position:relative;overflow:hidden}
.top{position:absolute;left:64px;top:56px;display:flex;align-items:center;gap:16px;font-size:36px;letter-spacing:-.02em}
.top b{font-weight:800}
.top .mark{width:48px;height:48px}
.mark__table{fill:#FDFDFC}.mark__seat{fill:#F7A427}
.ey{position:absolute;left:64px;top:206px;font-size:26px;font-weight:600;color:#C3C8CD}
h1{position:absolute;left:62px;top:256px;font-size:71px;line-height:1.06;font-weight:700;letter-spacing:-.03em;white-space:nowrap}
h1 span{display:block}
.plan{position:absolute;right:36px;top:142px;width:430px;height:auto}
.plan__table{fill:#8E969E;opacity:.42}.plan__seat{fill:#474C52}.plan__open{fill:none}
.plan__label{font:600 15px "Hanken Grotesk";fill:#FDFDFC}
.plan__forge .plan__seat,.plan__forge .plan__label{fill:#F7A427}
</style></head><body>
<div class="top">${seatMark()}<span><b>Forge</b> Innovation</span></div>
<p class="ey">${esc(h.eyebrow)}</p>
<h1><span>${esc(h.line1)}</span><span>${esc(h.line2)}</span><span>${esc(h.line3)}</span></h1>
${tablePlan('')}</body></html>`;
}

// Where the headline must end so it never runs into the table drawing on its right.
const HEADLINE_LIMIT = 740;

const DESIGNS = {
  production: { card, file: (t) => t.meta.ogImage, faces: [['Hanken Grotesk', 'hanken-grotesk.woff2', '400 800']], checks: ['700 71px "Hanken Grotesk"'] },
};

async function renderDesign(page, config, design) {
  const fonts = (await Promise.all(design.faces.map((f) => fontFace(...f)))).join('\n');
  for (const lang of config.languages) {
    const t = JSON.parse(await readFile(path.join(SRC, 'i18n', lang.file), 'utf8'));
    await page.setContent(design.card(t, lang.code, fonts), { waitUntil: 'load' });
    const state = await page.evaluate(async (checks) => {
      await document.fonts.ready;
      const h1 = document.querySelector('h1').getBoundingClientRect();
      return { fonts: checks.every((c) => document.fonts.check(c)), right: Math.round(h1.right) };
    }, design.checks);
    if (!state.fonts) throw new Error(`Fonts did not load for ${lang.code}; the image would use a fallback face.`);
    if (state.right > HEADLINE_LIMIT) throw new Error(`Headline for ${lang.code} ends at ${state.right}px; it must end before ${HEADLINE_LIMIT}px. Shorten it or lower the h1 size.`);
    const out = path.join(SRC, 'assets', design.file(t));
    await page.screenshot({ path: out });
    console.log(`wrote ${path.relative(process.cwd(), out)} (headline ends at ${state.right}px)`);
  }
}

const config = JSON.parse(await readFile(path.join(SRC, 'config.json'), 'utf8'));
const wanted = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(DESIGNS);
const unknown = wanted.filter((name) => !DESIGNS[name]);
if (unknown.length) throw new Error(`Unknown design "${unknown.join('", "')}"; expected one of: ${Object.keys(DESIGNS).join(', ')}.`);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const name of wanted) await renderDesign(page, config, DESIGNS[name]);
await browser.close();
