// Forge Consulting landing page: menu, language preference, motion control and the signal figure.
// Loaded with `defer`; the page is complete without it.
(function () {
  'use strict';

  var root = document.documentElement;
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

  // Remember the chosen language so the English home page does not redirect a visitor back, and keep the section.
  function initLanguage() {
    document.querySelectorAll('[data-lang]').forEach(function (a) {
      a.addEventListener('click', function () {
        store('forge-lang', a.dataset.lang);
        if (location.hash) a.href = a.href.split('#')[0] + location.hash;
      });
    });
  }

  function isPaused() { return root.getAttribute('data-motion') === 'paused'; }

  function initMotionToggle(onChange) {
    var button = document.querySelector('[data-motion-toggle]');
    function render() {
      if (!button) return;
      button.setAttribute('aria-pressed', String(isPaused()));
      button.textContent = isPaused() ? button.dataset.play : button.dataset.pause;
    }
    if (button) {
      button.addEventListener('click', function () {
        if (isPaused()) root.removeAttribute('data-motion'); else root.setAttribute('data-motion', 'paused');
        store('forge-motion', isPaused() ? 'paused' : 'running');
        render();
        onChange();
      });
    }
    render();
  }

  // Pause each logo strip while it is off screen, so nothing animates out of sight.
  function initMarquees() {
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-offscreen', !e.isIntersecting); });
    });
    document.querySelectorAll('[data-marquee]').forEach(function (el) { io.observe(el); });
  }

  var signal = null;
  var onMotionChange = function () { if (signal) signal.update(); };
  initMenu();
  initLanguage();
  initMotionToggle(onMotionChange);
  initMarquees();
  signal = window.ForgeSignal ? window.ForgeSignal(document.querySelector('[data-signal]'), {
    paused: function () { return isPaused() || reducedMotion.matches; }
  }) : null;
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', onMotionChange);
}());
