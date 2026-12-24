// Forge Innovation landing page: menu, language preference, logo strips and the signal figure.
// Loaded with `defer`; the page is complete without it.
(function () {
  'use strict';

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* storage can be disabled; the preference just won't persist */ }
  }

  function initMenu() {
    var header = document.querySelector('[data-header]');
    var button = header && header.querySelector('.menu-toggle');
    if (!button) return;
    function setOpen(open) {
      header.classList.toggle('is-open', open);
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? button.dataset.closeLabel : button.dataset.openLabel);
    }
    button.addEventListener('click', function () { setOpen(button.getAttribute('aria-expanded') !== 'true'); });
    header.querySelectorAll('.site-nav a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('is-open')) { setOpen(false); button.focus(); }
    });
  }

  // Remember the chosen language so the English home page does not redirect a visitor back, and keep the section
  // and any campaign parameters.
  function initLanguage() {
    document.querySelectorAll('[data-lang]').forEach(function (a) {
      a.addEventListener('click', function () {
        store('forge-lang', a.dataset.lang);
        a.href = a.href.split(/[?#]/)[0] + location.search + location.hash;
      });
    });
  }

  // On phones the header offers the call to action once the hero's own button has scrolled out of sight (see styles.css).
  function initHeaderCta() {
    var header = document.querySelector('[data-header]');
    var cta = document.querySelector('[data-hero-cta]');
    if (!header || !cta || !('IntersectionObserver' in window)) return;
    // The margin reaches far below the screen, so only leaving through the top counts. Without it, a jump from
    // "below the screen" to "above it" (short phones, reduced motion) never crosses the edge and fires nothing.
    new IntersectionObserver(function (entries) {
      header.classList.toggle('is-past-hero', !entries[entries.length - 1].isIntersecting);
    }, { rootMargin: '0px 0px 100000px 0px' }).observe(cta);
  }

  // Fetch a strip's logos while it is still two screens away: they are lazy, and lazy images inside a moving
  // strip only start loading as they slide into view, which showed them blank for a moment.
  function initLogoLoading(strips) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        e.target.querySelectorAll('img').forEach(function (img) { img.loading = 'eager'; });
      });
    }, { rootMargin: '200% 0px' });
    strips.forEach(function (el) { io.observe(el); });
  }

  // Pause each logo strip while it is off screen, so nothing animates out of sight.
  function initMarquees() {
    if (!('IntersectionObserver' in window)) return;
    var strips = document.querySelectorAll('[data-marquee]');
    initLogoLoading(strips);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-offscreen', !e.isIntersecting); });
    });
    strips.forEach(function (el) { io.observe(el); });
  }

  var signal = null;
  var onMotionChange = function () { if (signal) signal.update(); };
  initMenu();
  initLanguage();
  initHeaderCta();
  initMarquees();
  signal = window.ForgeSignal ? window.ForgeSignal(document.querySelector('[data-signal]'), {
    paused: function () { return reducedMotion.matches; }
  }) : null;
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', onMotionChange);
}());
