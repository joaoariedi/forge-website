// "Daylight": production's layout and bold headline moved onto paper, with gold only as solid blocks behind ink.
// It is served as an unindexed preview beside the production design. Every string from a locale file goes through esc().
//
// ctx.root leads to the preview's own home (so the brand and language links stay inside the preview);
// ctx.siteRoot leads to the site root, where the shared assets live.
import { GEM, ICON_CLOSE, ICON_OPEN, SECTIONS, bootScript, ctaAttrs, esc, homeHref, langSwitch } from './page.mjs';

// The figure on paper: grey noise darkens to ink as it settles into lanes, then turns a darker gold where the lanes meet
// (the brand gold is too light to read as a line on paper). Format: [position 0..1, [r, g, b], alpha], read by signal.js.
export const DAYLIGHT_SIGNAL_STOPS = [[0.12, [150, 155, 160], 0.5], [0.55, [23, 25, 27], 0.95], [0.66, [23, 25, 27], 0.95], [0.92, [224, 145, 26], 0.95]];
// Hallmark stamps in the footer: shape, mark, mark size.
const STAMPS = [
  ['<rect x="3" y="3" width="42" height="42"/>', 'F', 21],
  ['<circle cx="24" cy="24" r="21"/>', 'Au', 18],
  ['<polygon points="15,3 33,3 45,15 45,33 33,45 15,45 3,33 3,15"/>', '26', 18],
];
const wordmark = (attrs = '') => `<span class="wordmark"${attrs}>FORGE <span class="wordmark__sub">Consulting</span></span>`;

/** The preview image named after the production one, e.g. "daylight-og-en.png". */
export function daylightImageName(t) {
  return `daylight-${t.meta.ogImage}`;
}

function socialTags(ctx) {
  const { t, siteUrl } = ctx;
  if (!siteUrl) return '';
  const img = `${siteUrl}/assets/${daylightImageName(t)}`;
  return `<meta property="og:url" content="${siteUrl}/${ctx.pagePath}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/png">
<meta property="og:image:alt" content="${esc(t.meta.ogImageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${img}">
<meta name="twitter:image:alt" content="${esc(t.meta.ogImageAlt)}">`;
}

// A preview: kept out of search (noindex, no canonical, no hreflang, no structured data), but it previews well when shared.
// All three fonts are preloaded. The italic only shows further down, but the browser fetches it at first layout anyway
// (the umbrella card and footer use it); arriving late it forced a second full relayout, measured as up to 120 ms of
// blocking time on throttled phones, and preloaded it measured 0-10 ms.
function head(ctx) {
  const { t, siteRoot } = ctx;
  return `<!doctype html>
<html lang="${ctx.lang.code}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.meta.title)}</title>
<meta name="description" content="${esc(t.meta.description)}">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#FDFDFC">
<meta name="color-scheme" content="light">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(ctx.config.siteName)}">
<meta property="og:title" content="${esc(t.meta.title)}">
<meta property="og:description" content="${esc(t.meta.description)}">
<meta property="og:locale" content="${esc(t.meta.ogLocale)}">
<meta name="twitter:title" content="${esc(t.meta.title)}">
<meta name="twitter:description" content="${esc(t.meta.description)}">
${socialTags(ctx)}
<link rel="icon" href="${siteRoot}assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${siteRoot}assets/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${siteRoot}assets/apple-touch-icon.png">
<link rel="preload" href="${siteRoot}assets/fonts/schibsted-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${siteRoot}assets/fonts/newsreader.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${siteRoot}assets/fonts/newsreader-italic.woff2" as="font" type="font/woff2" crossorigin>
<script>${bootScript(ctx)}</script>
<style>${ctx.css}</style>
<script src="${siteRoot}assets/site.js?v=${ctx.jsHash}" defer></script>
</head>`;
}

// Same hooks as the production header (data-header, .menu-toggle, .site-nav), so site.js drives both.
function header(ctx) {
  const { t } = ctx;
  const links = SECTIONS.map((id) => `<a href="#${id}">${esc(t.nav[id])}</a>`).join('\n');
  return `<a class="skip" id="top" href="#main">${esc(t.ui.skip)}</a>
<header class="site-header" data-header>
<div class="wrap">
<div class="header-bar">
<a class="brand" href="${homeHref(ctx, ctx.lang)}" aria-label="${esc(t.ui.home)}"><svg viewBox="0 0 120 120" aria-hidden="true">${GEM}</svg>${wordmark(' aria-hidden="true"')}</a>
<div class="header-actions">
${langSwitch(ctx)}
<a class="btn btn--sm header-cta" ${ctaAttrs(ctx)}>${esc(t.nav.cta)}</a>
<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="${esc(t.ui.openMenu)}" data-open-label="${esc(t.ui.openMenu)}" data-close-label="${esc(t.ui.closeMenu)}">${ICON_OPEN}${ICON_CLOSE}</button>
</div>
<nav class="site-nav" id="site-nav" aria-label="${esc(t.ui.sections)}">
${links}
<a class="btn nav-cta" ${ctaAttrs(ctx)}>${esc(t.nav.cta)}</a>
</nav>
</div>
</div>
</header>`;
}

/** Small uppercase label led by a solid square, the mark that opens every section. */
function label(text, cls = 'label') {
  return `<p class="${cls}"><span class="label__mark" aria-hidden="true"></span>${esc(text)}</p>`;
}

function hero(ctx) {
  const h = ctx.t.hero;
  return `<section class="wrap hero" aria-labelledby="hero-title">
${label(h.eyebrow)}
<h1 class="hero__title" id="hero-title"><span>${esc(h.line1)}</span> <span class="tone-muted">${esc(h.line2)}</span> <span>${esc(h.line3)} <span class="highlight">${esc(h.line3Gold)}</span></span></h1>
<div class="hero__foot">
<p class="hero__sub">${esc(h.sub)}</p>
<div class="hero__ctas">
<a class="btn" ${ctaAttrs(ctx)}>${esc(h.ctaPrimary)}</a>
<a class="link-arrow" href="#how"><span class="link-arrow__text">${esc(h.ctaSecondary)}</span> <span aria-hidden="true">→</span></a>
</div>
</div>
</section>
<figure class="signal" aria-hidden="true">
<div class="signal__stage"><canvas data-signal data-signal-stops="${esc(JSON.stringify(DAYLIGHT_SIGNAL_STOPS))}"></canvas></div>
<div class="wrap signal__labels"><span>${esc(ctx.t.signal.problems)}</span><span>${esc(ctx.t.signal.intelligence)}</span><span>${esc(ctx.t.signal.opportunities)}</span></div>
</figure>`;
}

/** Section opening over a heavy ink rule: label, then the title with its optional lede beside it on wide screens. */
function sectionHead({ eyebrow, id, title, body }) {
  const lede = body ? `\n<p class="lede">${esc(body)}</p>` : '';
  return `<div class="section-head">
${label(eyebrow)}
<div class="section-head__row">
<h2 id="${id}">${esc(title)}</h2>${lede}
</div>
</div>`;
}

function logoList(ctx, entities, labelId, hidden) {
  const items = entities.map((e) => {
    const alt = hidden ? '' : esc(e.name);
    return `<li><img src="${ctx.siteRoot}assets/logos/${e.logo}" alt="${alt}" width="${e.w}" height="${e.h}" loading="lazy" decoding="async"></li>`;
  }).join('');
  const attrs = hidden ? ' aria-hidden="true"' : ` aria-labelledby="${labelId}"`;
  return `<ul class="marquee__set"${attrs}>${items}</ul>`;
}

/** One logo row: the first list is the accessible one; three hidden copies make the loop seamless at -50%. */
function logoRow(ctx, { id, label: text, entities, reverse, duration }) {
  const copies = [1, 2, 3].map(() => logoList(ctx, entities, id, true)).join('');
  return `<div class="logo-row">
<h3 class="logo-row__label" id="${id}">${esc(text)}</h3>
<div class="marquee${reverse ? ' marquee--rev' : ''}" style="--dur:${duration}s" data-marquee>
<div class="marquee__track">${logoList(ctx, entities, id, false)}${copies}</div>
</div>
</div>`;
}

function group(ctx) {
  const g = ctx.t.group;
  return `<section class="wrap section" id="group" aria-labelledby="group-title">
${sectionHead({ eyebrow: g.eyebrow, id: 'group-title', title: g.title, body: g.body })}
<div class="logo-rows">
${logoRow(ctx, { id: 'logos-schools', label: g.schools, entities: ctx.config.schools, reverse: false, duration: 48 })}
${logoRow(ctx, { id: 'logos-companies', label: g.companies, entities: ctx.config.companies, reverse: true, duration: 60 })}
</div>
<p class="note">${esc(g.note)}</p>
</section>`;
}

// The cards keep still and their content slides in, so the shared ink borders never break apart mid-entrance.
function gaps(ctx) {
  const g = ctx.t.gaps;
  const cards = g.items.map((item, i) => `<article class="gap"><div class="gap__body reveal">
<p class="gap__label"><span class="gap__num">${i + 1}</span><span>${esc(item.label)}</span></p>
<h3>${esc(item.text)}</h3>
<p class="gap__outcome"><span aria-hidden="true">→</span><span>${esc(item.outcome)}</span></p>
</div></article>`).join('\n');
  return `<section class="wrap section" id="problems" aria-labelledby="gaps-title">
${sectionHead({ eyebrow: g.eyebrow, id: 'gaps-title', title: g.title, body: g.body })}
<div class="gaps">
${cards}
<article class="gap gap--gold"><div class="gap__body reveal">
<p class="gap__label">${esc(g.umbrella.label)}</p>
<h3>${esc(g.umbrella.text)}</h3>
<p class="gap__outcome">${esc(g.umbrella.note)}</p>
</div></article>
</div>
</section>`;
}

function method(ctx) {
  const m = ctx.t.method;
  const items = m.items.map((item) => `<li class="principle reveal"><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></li>`).join('\n');
  return `<section class="wrap section" id="method" aria-labelledby="method-title">
${sectionHead({ eyebrow: m.eyebrow, id: 'method-title', title: m.title })}
<ul class="principles">
${items}
</ul>
</section>`;
}

function how(ctx) {
  const h = ctx.t.how;
  const items = h.items.map((item, i) => `<li class="phase reveal"><span class="phase__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></li>`).join('\n');
  return `<section class="wrap section" id="how" aria-labelledby="how-title">
${sectionHead({ eyebrow: h.eyebrow, id: 'how-title', title: h.title, body: h.body })}
<div class="phases-wrap">
<div class="phases-bar" aria-hidden="true"></div>
<ol class="phases">
${items}
</ol>
</div>
</section>`;
}

function network(ctx) {
  const n = ctx.t.network;
  const items = n.items.map((item) => `<li class="reveal"><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></li>`).join('\n');
  return `<section class="wrap section section--last" id="network" aria-labelledby="network-title">
<div class="split">
<div class="split__head">
${label(n.eyebrow)}
<h2 id="network-title">${esc(n.title)}</h2>
<p class="lede">${esc(n.body)}</p>
</div>
<ul class="ticks">
${items}
</ul>
</div>
</section>`;
}

function contact(ctx) {
  const c = ctx.t.contact;
  return `<section class="closing" id="contact" aria-labelledby="contact-title">
<div class="wrap closing__inner">
${label(c.eyebrow)}
<div class="closing__row">
<h2 class="closing__title" id="contact-title">${esc(c.title)}</h2>
<div class="closing__body">
<p class="lede">${esc(c.body)}</p>
<a class="btn btn--ink" ${ctaAttrs(ctx)}>${esc(c.cta)} <span aria-hidden="true">→</span></a>
</div>
</div>
</div>
</section>`;
}

/** The three gold hallmark stamps (square F, round Au, octagonal 26), decorative and hidden from assistive technology. */
export function hallmarkStamps() {
  const marks = STAMPS.map(([shape, mark, size]) => `<svg viewBox="0 0 48 48" width="32" height="32"><g fill="#F7A427">${shape}</g>`
    + `<text x="24" y="25" text-anchor="middle" dominant-baseline="central" font-size="${size}">${mark}</text></svg>`);
  return `<div class="stamps" aria-hidden="true">${marks.join('')}</div>`;
}

function footer(ctx) {
  const f = ctx.t.footer;
  const sections = SECTIONS.map((id) => `<li><a href="#${id}">${esc(ctx.t.nav[id])}</a></li>`).join('');
  const langs = ctx.languages.map((l) => {
    const current = l === ctx.lang ? ' aria-current="page"' : '';
    return `<li><a href="${homeHref(ctx, l)}" hreflang="${l.hreflang}" lang="${l.code}" data-lang="${l.code.split('-')[0]}"${current}><span class="lang-mark" aria-hidden="true"></span>${esc(l.name)}</a></li>`;
  }).join('');
  return `<footer class="site-footer">
<div class="wrap">
<div class="footer-grid">
<div class="footer-brand">
${wordmark()}
<p class="footer-tagline">${esc(f.tagline)}</p>
<p>${esc(f.about)}</p>
</div>
<nav aria-label="${esc(f.sections)}"><h2 class="footer-title">${esc(f.sections)}</h2><ul>${sections}</ul></nav>
<div><h2 class="footer-title">${esc(f.contact)}</h2><ul><li><a class="footer-contact" ${ctaAttrs(ctx)}>${esc(f.contactLink)}</a></li></ul></div>
<nav aria-label="${esc(f.language)}"><h2 class="footer-title">${esc(f.language)}</h2><ul>${langs}</ul></nav>
</div>
<div class="footer-bar">
<div class="footer-bar__mark">${hallmarkStamps()}<p>${esc(f.rights.replace('{year}', ctx.year))}</p></div>
<a href="#top">${esc(f.top)} <span aria-hidden="true">↑</span></a>
</div>
<p class="footer-fine">${esc(f.privacy)} ${esc(f.marks)}</p>
</div>
</footer>`;
}

/** Renders one language version of the Daylight preview. */
export function renderDaylightPage(ctx) {
  const main = [hero, group, gaps, method, how, network, contact].map((fn) => fn(ctx)).join('\n');
  return `${head(ctx)}
<body>
${header(ctx)}
<main id="main">
${main}
</main>
${footer(ctx)}
</body>
</html>
`;
}
