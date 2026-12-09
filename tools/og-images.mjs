// Regenerates the 1200x630 link-preview images (WhatsApp, LinkedIn, X, Slack) from the hero copy in src/i18n.
// Run it after changing the headline or the eyebrow, then commit the PNGs it writes to src/assets/:
//
//   npm install --no-save playwright && npx playwright install chromium
//   node tools/og-images.mjs              both designs
//   node tools/og-images.mjs paper        only the Working Paper preview's images (production, paper)
//
// Playwright is not a dependency of the site: the build and the tests never need it.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { esc } from '../src/page.mjs';
import { hallmarkStamps, paperImageName } from '../src/paper.mjs';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const GEM = '<path d="M10 44 L38 20 L35 44 Z" fill="#E0911A"/><path d="M38 20 L60 44 L35 44 Z" fill="#F7A427"/>'
  + '<path d="M38 20 L60 20 L60 44 Z" fill="#FFD48A"/><path d="M60 20 L82 20 L60 44 Z" fill="#FFE6B3"/>'
  + '<path d="M82 20 L85 44 L60 44 Z" fill="#F7A427"/><path d="M82 20 L110 44 L85 44 Z" fill="#E0911A"/>'
  + '<path d="M10 49 L35 49 L60 110 Z" fill="#8B939C"/><path d="M35 49 L60 49 L60 110 Z" fill="#6B737B"/>'
  + '<path d="M60 49 L85 49 L60 110 Z" fill="#565D64"/><path d="M85 49 L110 49 L60 110 Z" fill="#3F454B"/>';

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
body{width:1200px;height:630px;background:#0B0C0D;color:#F1F0ED;font-family:"Space Grotesk";position:relative;overflow:hidden}
.top{position:absolute;left:72px;top:58px;display:flex;align-items:center;gap:16px}
.top svg{width:46px;height:46px}
.wm{font-weight:700;font-size:28px;letter-spacing:.02em}
.wm em{font-style:normal;color:#F7A427}
.ey{position:absolute;left:72px;top:170px;font:400 20px "JetBrains Mono";letter-spacing:.14em;text-transform:uppercase;color:#F7A427}
h1{position:absolute;left:68px;top:216px;font-size:98px;line-height:1.02;font-weight:700;letter-spacing:-.035em;white-space:nowrap}
h1 span{display:block}.l{color:#9BA3AC}.g{display:inline;color:#F7A427}
.bar{position:absolute;inset:auto 0 0;height:12px;background:linear-gradient(92deg,#5B6269 0%,#8A7447 45%,#F7A427 78%,#FFD48A 100%)}
</style></head><body>
<div class="top"><svg viewBox="0 0 120 120">${GEM}</svg><span class="wm">FORGE <em>CONSULTING</em></span></div>
<p class="ey">${esc(h.eyebrow)}</p>
<h1><span>${esc(h.line1)}</span><span class="l">${esc(h.line2)}</span><span>${esc(h.line3)} <span class="g">${esc(h.line3Gold)}</span></span></h1>
<div class="bar"></div></body></html>`;
}

// The Working Paper preview's card: masthead over an ink rule, the title block, and the gold hallmark stamps.
function paperCard(t, lang, fonts) {
  const h = t.hero;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
${fonts}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#FDFDFC;color:#17191B;font-family:"Newsreader";position:relative;overflow:hidden}
.top{position:absolute;left:72px;right:72px;top:52px;display:flex;align-items:baseline;gap:16px;padding-bottom:22px;border-bottom:2px solid #17191B}
.wm{font-weight:600;font-size:34px;letter-spacing:.16em;line-height:1}
.sub{font:500 17px "Forge Sans";letter-spacing:.1em;text-transform:uppercase;color:#565C62}
.ey{position:absolute;left:72px;top:160px;font:500 19px "Forge Sans";letter-spacing:.1em;text-transform:uppercase;color:#565C62}
h1{position:absolute;left:68px;top:202px;font-size:92px;line-height:1.04;font-weight:500;letter-spacing:-.022em;white-space:nowrap}
h1 span{display:block}
.foot{position:absolute;left:72px;right:72px;bottom:44px;display:flex;justify-content:flex-end;padding-top:20px;border-top:1px solid #DAD9D3}
.stamps{display:flex;gap:10px}
.stamps svg{width:38px;height:38px}
.stamps text{font-family:"Forge Sans";font-weight:600;fill:#17191B}
</style></head><body>
<div class="top"><span class="wm">FORGE</span><span class="sub">Consulting</span></div>
<p class="ey">${esc(h.eyebrow)}</p>
<h1><span>${esc(h.line1)}</span><span>${esc(h.line2)}</span><span>${esc(h.line3)} ${esc(h.line3Gold)}</span></h1>
<div class="foot">${hallmarkStamps()}</div></body></html>`;
}

const DESIGNS = {
  production: { card, file: (t) => t.meta.ogImage, faces: [['Space Grotesk', 'space-grotesk.woff2', '400 700'], ['JetBrains Mono', 'jetbrains-mono.woff2', '400']],
    checks: ['700 98px "Space Grotesk"', '20px "JetBrains Mono"'] },
  paper: { card: paperCard, file: paperImageName, faces: [['Newsreader', 'newsreader.woff2', '400 600'], ['Forge Sans', 'forge-sans.woff2', '400 600']],
    checks: ['500 92px "Newsreader"', '500 19px "Forge Sans"'] },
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
    if (state.right > 1140) throw new Error(`Headline for ${lang.code} is ${state.right}px wide; it must end before 1140px. Shorten it or lower the h1 size.`);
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
