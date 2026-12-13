// Regenerates the 1200x630 link-preview images (WhatsApp, LinkedIn, X, Slack) from the hero copy in src/i18n.
// Run it after changing the headline or the eyebrow, then commit the PNGs it writes to src/assets/:
//
//   npm install --no-save playwright && npx playwright install chromium
//   node tools/og-images.mjs              every design (production, daylight, b)
//   node tools/og-images.mjs b            only the /b preview's images
//
// Playwright is not a dependency of the site: the build and the tests never need it.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { GEM, esc } from '../src/page.mjs';
import { daylightImageName, hallmarkStamps } from '../src/daylight.mjs';
import { bImageName } from '../src/b.mjs';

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

// The Daylight preview's card: gem and wordmark over an ink rule, the headline with its gold block, the hallmark stamps.
function daylightCard(t, lang, fonts) {
  const h = t.hero;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
${fonts}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#FDFDFC;color:#17191B;font-family:"Schibsted Grotesk";position:relative;overflow:hidden}
.top{position:absolute;left:72px;right:72px;top:48px;display:flex;align-items:center;gap:16px;padding-bottom:22px;border-bottom:2px solid #17191B}
.top svg{width:44px;height:44px}
.wm{font-weight:800;font-size:32px;letter-spacing:.06em;line-height:1}
.sub{font-weight:600;font-size:18px;letter-spacing:.14em;text-transform:uppercase;color:#565C62;line-height:1}
.ey{position:absolute;left:72px;top:156px;display:flex;align-items:center;gap:14px;font-weight:650;font-size:19px;letter-spacing:.08em;text-transform:uppercase;color:#565C62}
.ey i{width:14px;height:14px;background:#F7A427}
h1{position:absolute;left:68px;top:200px;font-size:88px;line-height:.98;font-weight:760;letter-spacing:-.042em;white-space:nowrap}
h1 span{display:block}.m{color:#565C62}.g{display:inline-block;margin-top:.06em;padding:.02em .1em .05em;background:#F7A427}
.stamps{position:absolute;right:72px;bottom:48px;display:flex;gap:8px}
.stamps svg{width:40px;height:40px}
.stamps text{font-family:"Schibsted Grotesk";font-weight:800;fill:#17191B}
</style></head><body>
<div class="top"><svg viewBox="0 0 120 120">${GEM}</svg><span class="wm">FORGE</span><span class="sub">Consulting</span></div>
<p class="ey"><i></i>${esc(h.eyebrow)}</p>
<h1><span>${esc(h.line1)}</span><span class="m">${esc(h.line2)}</span><span>${esc(h.line3)} <span class="g">${esc(h.line3Gold)}</span></span></h1>
${hallmarkStamps()}</body></html>`;
}

// The /b card: Daylight's paper headline, then the dark particle band along the bottom.
function bCard(t, lang, fonts) {
  const h = t.hero;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
${fonts}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#FDFDFC;color:#17191B;font-family:"Schibsted Grotesk";position:relative;overflow:hidden}
.top{position:absolute;left:72px;right:72px;top:40px;display:flex;align-items:center;gap:16px;padding-bottom:18px;border-bottom:2px solid #17191B}
.top svg{width:44px;height:44px}
.wm{font-weight:800;font-size:30px;letter-spacing:.06em;line-height:1}
.sub{font-weight:650;font-size:16px;letter-spacing:.14em;text-transform:uppercase;color:#565C62;line-height:1}
.ey{position:absolute;left:72px;top:132px;display:flex;align-items:center;gap:14px;font-weight:650;font-size:18px;letter-spacing:.08em;text-transform:uppercase;color:#565C62}
.ey i{width:12px;height:12px;background:#F7A427}
h1{position:absolute;left:68px;top:172px;font-size:72px;line-height:.98;font-weight:760;letter-spacing:-.042em;white-space:nowrap}
h1 span{display:block}.m{color:#565C62}.g{display:inline-block;margin-top:.06em;padding:.02em .1em .05em;background:#F7A427}
.band{position:absolute;left:0;right:0;bottom:0;height:148px;background:#0B0C0D;color:#B7BCC3}
.band span{position:absolute;top:28px;font-weight:650;font-size:18px;letter-spacing:.12em;text-transform:uppercase}
.band .p{left:72px}.band .i{left:0;right:0;text-align:center}.band .o{right:72px;color:#F7A427}
.bar{position:absolute;left:0;right:0;bottom:0;height:8px;background:linear-gradient(92deg,#5B6269 0%,#8A7447 45%,#F7A427 78%,#FFD48A 100%)}
</style></head><body>
<div class="top"><svg viewBox="0 0 120 120">${GEM}</svg><span class="wm">FORGE</span><span class="sub">Consulting</span></div>
<p class="ey"><i></i>${esc(h.eyebrow)}</p>
<h1><span>${esc(h.line1)}</span><span class="m">${esc(h.line2)}</span><span>${esc(h.line3)} <span class="g">${esc(h.line3Gold)}</span></span></h1>
<div class="band"><span class="p">${esc(t.signal.problems)}</span><span class="i">${esc(t.signal.intelligence)}</span><span class="o">${esc(t.signal.opportunities)}</span><div class="bar"></div></div>
</body></html>`;
}

const DESIGNS = {
  production: { card, file: (t) => t.meta.ogImage, faces: [['Space Grotesk', 'space-grotesk.woff2', '400 700'], ['JetBrains Mono', 'jetbrains-mono.woff2', '400']],
    checks: ['700 98px "Space Grotesk"', '20px "JetBrains Mono"'] },
  daylight: { card: daylightCard, file: daylightImageName, faces: [['Schibsted Grotesk', 'schibsted-grotesk.woff2', '500 800']],
    checks: ['760 88px "Schibsted Grotesk"', '650 19px "Schibsted Grotesk"'] },
  b: { card: bCard, file: bImageName, faces: [['Schibsted Grotesk', 'schibsted-grotesk.woff2', '500 800']],
    checks: ['760 72px "Schibsted Grotesk"', '650 18px "Schibsted Grotesk"'] },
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
