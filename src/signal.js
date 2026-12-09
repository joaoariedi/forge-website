// The figure under the hero: scattered points (problems) settle into lanes (intelligence), then converge on one gold line (opportunities).
// Draws only while on screen and while motion is allowed; otherwise it shows one still frame.
(function () {
  'use strict';

  var COUNT = 150;
  // The drift is slow, so about 30 frames a second looks the same as 60 and halves the work on phones.
  var FRAME_GAP = 1 / 32;
  var LANES = 7;
  // Colour stops along the run, left to right: [position 0..1, [r, g, b], alpha]. These are the dark design's;
  // a page on another ground passes its own as JSON in the canvas's data-signal-stops attribute.
  var DEFAULT_STOPS = [[0.45, [120, 128, 137], 0.45], [0.9, [247, 164, 39], 0.95]];

  function smoothstep(e0, e1, x) {
    var t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  function readStops(canvas) {
    try { return JSON.parse(canvas.getAttribute('data-signal-stops')) || DEFAULT_STOPS; } catch (e) { return DEFAULT_STOPS; }
  }

  // Eases between the two stops around x; flat before the first stop and after the last.
  function colorAt(stops, x) {
    var i = 1;
    while (i < stops.length - 1 && x > stops[i][0]) i++;
    var from = stops[i - 1];
    var to = stops[i];
    var k = smoothstep(from[0], to[0], x);
    function mix(c) { return Math.round(from[1][c] + (to[1][c] - from[1][c]) * k); }
    return 'rgba(' + mix(0) + ',' + mix(1) + ',' + mix(2) + ',' + (from[2] + (to[2] - from[2]) * k).toFixed(2) + ')';
  }

  // Seeded, so every visitor sees the same composition.
  function makeParticles() {
    var seed = 7;
    var list = [];
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < COUNT; i++) {
      list.push({ x: rnd(), lane: i % LANES, a: rnd() * 6.28, b: rnd() * 6.28, f: 0.6 + rnd() * 1.4, v: 0.035 + rnd() * 0.03 });
    }
    return list;
  }

  function drawParticle(ctx, p, t, w, h, stops) {
    var noise = 1 - smoothstep(0.12, 0.55, p.x);
    var merge = smoothstep(0.62, 0.94, p.x);
    var laneY = h * 0.5 - 2 + ((p.lane / (LANES - 1)) - 0.5) * h * 0.5 * (1 - merge);
    var jitter = (Math.sin(t * p.f + p.a) * 0.6 + Math.sin(t * p.f * 2.3 + p.b) * 0.4) * h * 0.3 * noise;
    ctx.fillStyle = colorAt(stops, p.x);
    ctx.fillRect(p.x * w, laneY + jitter - 1, 2 + 6 * (1 - noise), 2);
  }

  /** Starts the figure on `canvas`. `opts.paused()` says whether motion is currently allowed. */
  window.ForgeSignal = function (canvas, opts) {
    var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return null;
    var particles = makeParticles();
    var stops = readStops(canvas);
    var size = { w: 0, h: 0 };
    var last = 0;
    var raf = 0;
    var visible = true;

    function fit() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = canvas.clientWidth;
      var h = canvas.clientHeight;
      if (w === size.w && h === size.h) return;
      size = { w: w, h: h };
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function frame(now) {
      raf = 0;
      var t = now / 1000;
      var moving = !opts.paused();
      if (moving && last && t - last < FRAME_GAP) {
        if (visible) raf = requestAnimationFrame(frame);
        return;
      }
      var dt = last ? Math.min(0.05, t - last) : 0;
      last = t;
      fit();
      ctx.clearRect(0, 0, size.w, size.h);
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (moving) { p.x += p.v * dt; if (p.x > 1) p.x -= 1; }
        drawParticle(ctx, p, moving ? t : 0, size.w, size.h, stops);
      }
      if (moving && visible) raf = requestAnimationFrame(frame);
    }

    function update() {
      last = 0;
      if (!raf) raf = requestAnimationFrame(frame);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) update();
      }).observe(canvas);
    }
    window.addEventListener('resize', update);
    update();
    return { update: update };
  };
}());
