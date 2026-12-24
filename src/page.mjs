// HTML templates for the landing page and the 404 page. Every string from a locale file goes through esc().
import { seatMark, tablePlan } from './brand.mjs';

export const ICON_OPEN = '<svg class="i-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
export const ICON_CLOSE = '<svg class="i-close" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
// Simplified flags for the language switch, drawn inline so they look the same on every system (emoji flags do not render on Windows).
const FLAGS = {
  us: '<rect width="24" height="16" fill="#B22234"/><rect y="1.23" width="24" height="1.23" fill="#fff"/><rect y="3.69" width="24" height="1.23" fill="#fff"/><rect y="6.15" width="24" height="1.23" fill="#fff"/><rect y="8.61" width="24" height="1.23" fill="#fff"/><rect y="11.07" width="24" height="1.23" fill="#fff"/><rect y="13.53" width="24" height="1.23" fill="#fff"/><rect width="9.6" height="8.6" fill="#3C3B6E"/><circle cx="1.6" cy="1.5" r=".5" fill="#fff"/><circle cx="3.7" cy="1.5" r=".5" fill="#fff"/><circle cx="5.8" cy="1.5" r=".5" fill="#fff"/><circle cx="7.9" cy="1.5" r=".5" fill="#fff"/><circle cx="1.6" cy="3.4" r=".5" fill="#fff"/><circle cx="3.7" cy="3.4" r=".5" fill="#fff"/><circle cx="5.8" cy="3.4" r=".5" fill="#fff"/><circle cx="7.9" cy="3.4" r=".5" fill="#fff"/><circle cx="1.6" cy="5.3" r=".5" fill="#fff"/><circle cx="3.7" cy="5.3" r=".5" fill="#fff"/><circle cx="5.8" cy="5.3" r=".5" fill="#fff"/><circle cx="7.9" cy="5.3" r=".5" fill="#fff"/><circle cx="1.6" cy="7.2" r=".5" fill="#fff"/><circle cx="3.7" cy="7.2" r=".5" fill="#fff"/><circle cx="5.8" cy="7.2" r=".5" fill="#fff"/><circle cx="7.9" cy="7.2" r=".5" fill="#fff"/>',
  br: '<rect width="24" height="16" fill="#009C3B"/><path d="M12 2 22 8 12 14 2 8Z" fill="#FFDF00"/><circle cx="12" cy="8" r="3.4" fill="#002776"/>',
};
const WORDMARK = '<span class="wordmark"><b>Forge</b> Innovation</span>';
export const SECTIONS = ['role', 'group', 'problems', 'method', 'how'];

/** Escapes text for HTML element content and double-quoted attributes. */
export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Link from page `ctx` to the home page of language `lang`. */
export function homeHref(ctx, lang) {
  return (ctx.root + (lang.dir ? lang.dir + '/' : '')) || './';
}

function absoluteUrl(ctx, lang) {
  return ctx.siteUrl + '/' + (lang.dir ? lang.dir + '/' : '');
}

export function bootScript(ctx) {
  const base = "(function(d){var h=d.documentElement;h.className=h.className.replace('no-js','js');";
  if (ctx.lang.dir) return base + '})(document);';
  const targets = Object.fromEntries(ctx.languages.filter((l) => l.dir).map((l) => [l.code.split('-')[0], l.dir + '/']));
  return base + 'var t=' + JSON.stringify(targets) + ";try{var p=localStorage.getItem('forge-lang'),"
    + "n=((navigator.languages&&navigator.languages[0])||navigator.language||'').split('-')[0].toLowerCase(),"
    + "k=p||n;if(t[k])location.replace(t[k]+location.search+location.hash)}catch(e){}})(document);";
}

/** The company, identical on every page: one @id must not carry a different description per language. */
function organizationNode(ctx, home) {
  const { languages, locales, siteUrl, config } = ctx;
  return { '@type': 'Organization', '@id': home + '#organization', name: config.siteName, url: home,
    description: locales[languages[0].code].meta.description,
    logo: { '@type': 'ImageObject', url: `${siteUrl}/assets/apple-touch-icon.png`, width: 180, height: 180 },
    knowsAbout: config.knowsAbout,
    contactPoint: { '@type': 'ContactPoint', contactType: 'sales', url: home + '#contact', availableLanguage: languages.map((l) => l.code) } };
}

/** The offer, described with the page's own visible words, so it gets one node per language. */
function serviceNode(ctx, home, pageUrl) {
  const { t } = ctx;
  return { '@type': 'Service', '@id': pageUrl + '#service', name: t.hero.eyebrow, serviceType: 'Virtual Chief AI Officer', description: t.hero.note,
    url: pageUrl, provider: { '@id': home + '#organization' }, areaServed: 'Worldwide', audience: { '@type': 'BusinessAudience', audienceType: t.meta.audience } };
}

/** schema.org graph: who publishes the site, the site itself, this language's page and the offer. */
function structuredData(ctx, image) {
  const { t, lang, languages, siteUrl, config } = ctx;
  const home = siteUrl + '/';
  const pageUrl = absoluteUrl(ctx, lang);
  const graph = [
    organizationNode(ctx, home),
    { '@type': 'WebSite', '@id': home + '#website', name: config.siteName, url: home, inLanguage: languages.map((l) => l.code),
      publisher: { '@id': home + '#organization' } },
    { '@type': 'WebPage', '@id': pageUrl + '#webpage', url: pageUrl, name: t.meta.title, description: t.meta.description, inLanguage: lang.code,
      isPartOf: { '@id': home + '#website' }, about: { '@id': home + '#organization' }, mainEntity: { '@id': pageUrl + '#service' },
      primaryImageOfPage: { '@type': 'ImageObject', url: image, width: 1200, height: 630 } },
    serviceNode(ctx, home, pageUrl),
  ];
  // "<" is escaped so no string can close the script element early.
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

function seoTags(ctx) {
  const { t, lang, languages, siteUrl } = ctx;
  if (!siteUrl) return '';
  const alt = languages.map((l) => `<link rel="alternate" hreflang="${l.hreflang}" href="${absoluteUrl(ctx, l)}">`).join('\n');
  const others = languages.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${esc(ctx.locales[l.code].meta.ogLocale)}">`).join('\n');
  const img = `${siteUrl}/assets/${t.meta.ogImage}`;
  return `<link rel="canonical" href="${absoluteUrl(ctx, lang)}">
${alt}
<link rel="alternate" hreflang="x-default" href="${siteUrl}/">
<meta property="og:url" content="${absoluteUrl(ctx, lang)}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/png">
<meta property="og:image:alt" content="${esc(t.meta.ogImageAlt)}">
${others}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${img}">
<meta name="twitter:image:alt" content="${esc(t.meta.ogImageAlt)}">
<script type="application/ld+json">${structuredData(ctx, img)}</script>`;
}

function head(ctx) {
  const { t, root } = ctx;
  return `<!doctype html>
<html lang="${ctx.lang.code}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.meta.title)}</title>
<meta name="description" content="${esc(t.meta.description)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="theme-color" content="${ctx.config.themeColor}">
<meta name="color-scheme" content="light">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(ctx.config.siteName)}">
<meta property="og:title" content="${esc(t.meta.title)}">
<meta property="og:description" content="${esc(t.meta.description)}">
<meta property="og:locale" content="${esc(t.meta.ogLocale)}">
<meta name="twitter:title" content="${esc(t.meta.title)}">
<meta name="twitter:description" content="${esc(t.meta.description)}">
${seoTags(ctx)}
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${root}assets/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${root}assets/apple-touch-icon.png">
<link rel="preload" href="${root}assets/fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<script>${bootScript(ctx)}</script>
<style>${ctx.css}</style>
<script src="${root}assets/site.js?v=${ctx.jsHash}" defer></script>
</head>`;
}

/** Every call to action opens a WhatsApp chat; `message` tells client and partner leads apart.
 *  `place` becomes data-cta, a stable name for measuring clicks once ads run. Nothing reads it today. */
export function ctaAttrs(ctx, place, message = ctx.t.contact.whatsappText) {
  const url = `https://wa.me/${ctx.config.whatsapp}?text=${encodeURIComponent(message)}`;
  return `href="${esc(url)}" target="_blank" rel="noopener" data-cta="${place}"`;
}

export function langSwitch(ctx) {
  const links = ctx.languages.map((l) => {
    const current = l === ctx.lang ? ' aria-current="page"' : '';
    const flag = `<svg viewBox="0 0 24 16" aria-hidden="true">${FLAGS[l.flag]}</svg>`;
    return `<a href="${homeHref(ctx, l)}" hreflang="${l.hreflang}" lang="${l.code}" data-lang="${l.code.split('-')[0]}" aria-label="${esc(l.name)}" title="${esc(l.name)}"${current}>${flag}</a>`;
  });
  return `<nav class="lang" aria-label="${esc(ctx.t.ui.language)}">${links.join('')}</nav>`;
}

function header(ctx) {
  const { t } = ctx;
  const links = SECTIONS.map((id) => `<a href="#${id}">${esc(t.nav[id])}</a>`).join('\n');
  return `<a class="skip" id="top" href="#main">${esc(t.ui.skip)}</a>
<header class="site-header plate" data-header>
<div class="wrap header-bar">
<a class="brand" href="${homeHref(ctx, ctx.lang)}" aria-label="${esc(t.ui.home)}">${seatMark()}${WORDMARK}</a>
<div class="header-actions">
${langSwitch(ctx)}
<a class="btn btn--sm header-cta" ${ctaAttrs(ctx, 'header')}>${esc(t.nav.cta)}</a>
<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="${esc(t.ui.openMenu)}" data-open-label="${esc(t.ui.openMenu)}" data-close-label="${esc(t.ui.closeMenu)}">${ICON_OPEN}${ICON_CLOSE}</button>
</div>
<nav class="site-nav" id="site-nav" aria-label="${esc(t.ui.sections)}">
${links}
<a class="btn nav-cta" ${ctaAttrs(ctx, 'menu')}>${esc(t.nav.cta)}</a>
</nav>
</div>
</header>`;
}

function hero(ctx) {
  const h = ctx.t.hero;
  return `<section class="plate" aria-labelledby="hero-title">
<div class="wrap hero">
<div class="hero__copy">
<p class="eyebrow">${esc(h.eyebrow)}</p>
<h1 class="hero__title" id="hero-title"><span>${esc(h.line1)}</span> <span>${esc(h.line2)}</span> <span>${esc(h.line3)}</span></h1>
<p class="hero__sub">${esc(h.sub)}</p>
<div class="hero__ctas" data-hero-cta>
<a class="btn" ${ctaAttrs(ctx, 'hero')}>${esc(h.ctaPrimary)}</a>
</div>
<p class="hero__note">${esc(h.note)}</p>
</div>
${tablePlan(esc(h.tableAlt))}
</div>
</section>
${offer(ctx)}`;
}

/** The offer in three steps, right under the hero: neutral seats, then the gold one for where the work leads. */
function offer(ctx) {
  const o = ctx.t.offer;
  const steps = o.items.map((s) => `<li class="offer__step"><span class="offer__seat" aria-hidden="true"></span><p class="offer__title">${esc(s.title)}</p><p class="offer__text">${esc(s.text)}</p></li>`).join('\n');
  return `<div class="plate offer">
<ol class="wrap offer__steps" aria-label="${esc(o.label)}">
${steps}
</ol>
</div>`;
}

/** The market argument: a statement on the left, what it takes to compete on the right. */
function why(ctx) {
  const w = ctx.t.why;
  const items = w.items.map((p) => `<li><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join('\n');
  return `<section id="why" aria-labelledby="why-title">
<div class="wrap section split">
<div class="split__head">
<p class="eyebrow">${esc(w.eyebrow)}</p>
<h2 id="why-title">${esc(w.title)}</h2>
<p class="lede">${esc(w.body)}</p>
</div>
<ul class="ticks">
${items}
</ul>
</div>
</section>`;
}

/** What the virtual Chief AI Officer is responsible for. */
function role(ctx) {
  const r = ctx.t.role;
  const cards = r.items.map((p) => `<article class="duty reveal"><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></article>`).join('\n');
  return `<section class="band" id="role" aria-labelledby="role-title">
<div class="wrap section">
<div class="section-head">
<p class="eyebrow">${esc(r.eyebrow)}</p>
<h2 id="role-title">${esc(r.title)}</h2>
<p class="lede">${esc(r.body)}</p>
</div>
<div class="duties">
${cards}
</div>
</div>
</section>`;
}

function logoSet(ctx, entities, labelId, hidden) {
  const items = entities.map((e) => {
    const alt = hidden ? '' : esc(e.name);
    // An emblem that does not spell its name legibly at this size gets it in text; the alt already says it to screen readers.
    const name = e.wordmark ? `<span class="marquee__name" aria-hidden="true">${esc(e.wordmark)}</span>` : '';
    // Lazy, then site.js switches the strip to eager as it approaches: natively lazy logos slide into view blank.
    return `<li><img src="${ctx.root}assets/logos/${e.logo}" alt="${alt}" width="${e.w}" height="${e.h}" loading="lazy" decoding="async">${name}</li>`;
  }).join('');
  const attrs = hidden ? ' aria-hidden="true"' : ` aria-labelledby="${labelId}"`;
  return `<ul class="marquee__set"${attrs}>${items}</ul>`;
}

/** One marquee row: the accessible list plus one hidden copy. The CSS keeps a set wider than the strip, so the loop is seamless at -50%. */
function wallRow(ctx, { id, label, entities, reverse, duration }) {
  return `<div class="wall__row">
<h3 class="wall__label" id="${id}">${esc(label)}</h3>
<div class="marquee${reverse ? ' marquee--rev' : ''}" style="--dur:${duration}s" data-marquee>
<div class="marquee__track">${logoSet(ctx, entities, id, false)}${logoSet(ctx, entities, id, true)}</div>
</div>
</div>`;
}

function group(ctx) {
  const g = ctx.t.group;
  return `<section class="plate" id="group" aria-labelledby="group-title">
<div class="wrap section">
<div class="section-head">
<p class="eyebrow">${esc(g.eyebrow)}</p>
<h2 id="group-title">${esc(g.title)}</h2>
<p class="lede">${esc(g.body)}</p>
</div>
<div class="wall">
${wallRow(ctx, { id: 'wall-schools', label: g.schools, entities: ctx.config.schools, reverse: false, duration: 48 })}
${wallRow(ctx, { id: 'wall-companies', label: g.companies, entities: ctx.config.companies, reverse: true, duration: 60 })}
</div>
<p class="note wall__note">${esc(g.note)}</p>
</div>
</section>`;
}

function gaps(ctx) {
  const g = ctx.t.gaps;
  const cards = g.items.map((item, i) => `<article class="gap">
<p class="gap__label">${i + 1} · ${esc(item.label)}</p>
<div class="gap__line gap__now"><span class="gap__open" aria-hidden="true"></span><h3>${esc(item.text)}</h3></div>
<p class="gap__line gap__outcome"><span class="gap__seat" aria-hidden="true">→</span><span>${esc(item.outcome)}</span></p>
</article>`).join('\n');
  return `<section id="problems" aria-labelledby="gaps-title">
<div class="wrap section">
<div class="section-head">
<p class="eyebrow">${esc(g.eyebrow)}</p>
<h2 id="gaps-title">${esc(g.title)}</h2>
<p class="lede">${esc(g.body)}</p>
</div>
<div class="gaps">
${cards}
<article class="gap gap--whole">
<p class="gap__label">${esc(g.umbrella.label)}</p>
<h3>${esc(g.umbrella.text)}</h3>
<p class="gap__outcome">${esc(g.umbrella.note)}</p>
</article>
</div>
</div>
</section>`;
}

function method(ctx) {
  const m = ctx.t.method;
  const rows = m.items.map((p) => `<div class="principle reveal"><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></div>`).join('\n');
  return `<section class="band" id="method" aria-labelledby="method-title">
<div class="wrap section">
<div class="section-head">
<p class="eyebrow">${esc(m.eyebrow)}</p>
<h2 id="method-title">${esc(m.title)}</h2>
<p class="lede">${esc(m.body)}</p>
</div>
<div class="principles">
${rows}
</div>
</div>
</section>`;
}

function how(ctx) {
  const h = ctx.t.how;
  const items = h.items.map((p, i) => `<li class="phase reveal"><span class="phase__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join('\n');
  return `<section class="wrap section" id="how" aria-labelledby="how-title">
<div class="section-head">
<p class="eyebrow">${esc(h.eyebrow)}</p>
<h2 id="how-title">${esc(h.title)}</h2>
<p class="lede">${esc(h.body)}</p>
</div>
<div class="phases-wrap">
<div class="phases-bar" aria-hidden="true"></div>
<ol class="phases">
${items}
</ol>
</div>
<p class="section-cta"><a class="btn" ${ctaAttrs(ctx, 'how')}>${esc(h.cta)}</a></p>
</section>`;
}

function network(ctx) {
  const n = ctx.t.network;
  const items = n.items.map((p) => `<li><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join('\n');
  return `<section class="rule-top" id="network" aria-labelledby="network-title">
<div class="wrap section split">
<div class="split__head">
<p class="eyebrow">${esc(n.eyebrow)}</p>
<h2 id="network-title">${esc(n.title)}</h2>
<p class="lede">${esc(n.body)}</p>
<div class="partner">
<p>${esc(n.partner.text)}</p>
<a class="btn btn--line" ${ctaAttrs(ctx, 'partner', n.partner.whatsappText)}>${esc(n.partner.cta)}</a>
</div>
</div>
<ul class="ticks">
${items}
</ul>
</div>
</section>`;
}

function contact(ctx) {
  const c = ctx.t.contact;
  return `<section class="plate" id="contact" aria-labelledby="contact-title">
<div class="wrap section contact">
<div class="split__head">
<p class="eyebrow">${esc(c.eyebrow)}</p>
<h2 class="contact-title" id="contact-title">${esc(c.title)}</h2>
<p class="lede">${esc(c.body)}</p>
<p><a class="btn" ${ctaAttrs(ctx, 'contact')}>${esc(c.cta)}</a></p>
<p class="note">${esc(c.note)}</p>
</div>
${seatMark('mark--large')}
</div>
</section>`;
}

function footer(ctx) {
  const f = ctx.t.footer;
  const sections = SECTIONS.map((id) => `<li><a href="#${id}">${esc(ctx.t.nav[id])}</a></li>`).join('');
  const langs = ctx.languages.map((l) => {
    const current = l === ctx.lang ? ' aria-current="page"' : '';
    return `<li><a href="${homeHref(ctx, l)}" hreflang="${l.hreflang}" lang="${l.code}" data-lang="${l.code.split('-')[0]}"${current}>${esc(l.name)}</a></li>`;
  }).join('');
  return `<footer class="site-footer plate plate--ink">
<div class="wrap footer-grid">
<div class="footer-brand">
<p class="footer-lock">${seatMark()}${WORDMARK}</p>
<p class="footer-tagline">${esc(f.tagline)}</p>
<p>${esc(f.about)}</p>
</div>
<nav aria-label="${esc(f.sections)}"><h2 class="footer-title">${esc(f.sections)}</h2><ul>${sections}</ul></nav>
<div><h2 class="footer-title">${esc(f.contact)}</h2><ul><li><a ${ctaAttrs(ctx, 'footer')}>${esc(f.contactLink)}</a></li></ul></div>
<nav aria-label="${esc(f.language)}"><h2 class="footer-title">${esc(f.language)}</h2><ul>${langs}</ul></nav>
</div>
<div class="footer-rule">
<div class="wrap footer-bar">
<p>${esc(f.rights.replace('{year}', ctx.year))}</p>
<p>${esc(f.privacy)} ${esc(f.marks)}</p>
<a href="#top">${esc(f.top)} <span aria-hidden="true">↑</span></a>
</div>
</div>
</footer>`;
}

/** Renders one language version of the landing page. */
export function renderPage(ctx) {
  const main = [hero, why, role, group, gaps, method, how, network, contact].map((fn) => fn(ctx)).join('\n');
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

/** Renders the shared 404 page. Paths are absolute from the site's base path, since GitHub Pages serves it at any depth. */
export function render404({ basePath, languages, locales, config }) {
  const blocks = languages.map((l) => {
    const n = locales[l.code].notFound;
    return `<section lang="${l.code}"><h1>${esc(n.title)}</h1><p>${esc(n.body)}</p><p><a href="${basePath}${l.dir ? l.dir + '/' : ''}">${esc(n.home)}</a></p></section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="${languages[0].code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>404 · ${esc(config.siteName)}</title>
<link rel="icon" href="${basePath}assets/favicon.svg" type="image/svg+xml">
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:40px;padding:24px;background:#26292D;color:#FDFDFC;font:17px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}h1{margin:0 0 8px;font-size:28px}p{margin:0;color:#C3C8CD}a{color:#F7A427}a:focus-visible{outline:2px solid #F7A427;outline-offset:3px}</style>
</head>
<body>
${blocks}
</body>
</html>
`;
}
