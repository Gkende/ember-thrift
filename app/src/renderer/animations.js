// Ember's animation engine.
// Every scene is a pure function of time: frame t looks the same on every screen,
// so a scene can be split across several monitors and still line up as one picture.
(function () {
  const ACCENTS = {
    ember:  { a: '#ff7a18', b: '#ff3d54', c: '#ffd08a', bg1: '#0b0608', bg2: '#1a0b0a' },
    ocean:  { a: '#22d3ee', b: '#3b82f6', c: '#b6f4ff', bg1: '#04080d', bg2: '#071a26' },
    violet: { a: '#a855f7', b: '#ec4899', c: '#f0d9ff', bg1: '#08050d', bg2: '#170a22' },
    moss:   { a: '#84cc16', b: '#10b981', c: '#e3ffb0', bg1: '#050a06', bg2: '#0b1a0f' },
  };

  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const mod = (a, b) => ((a % b) + b) % b;

  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  const spriteCache = new Map();
  function glowSprite(color) {
    if (spriteCache.has(color)) return spriteCache.get(color);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, rgba(color, 1));
    grad.addColorStop(0.18, rgba(color, 0.65));
    grad.addColorStop(0.45, rgba(color, 0.15));
    grad.addColorStop(1, rgba(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    spriteCache.set(color, c);
    return c;
  }

  function backdrop(ctx, W, H, p) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, p.bg1);
    g.addColorStop(1, p.bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  const SCENES = {
    none: {
      name: 'Still', blurb: 'No motion, lowest power',
      draw(ctx, t, W, H, p) {
        backdrop(ctx, W, H, p);
        const g = ctx.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, Math.max(W, H) * 0.6);
        g.addColorStop(0, rgba(p.a, 0.12));
        g.addColorStop(1, rgba(p.a, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      },
    },

    embers: {
      name: 'Embers', blurb: 'Warm sparks drifting up',
      draw(ctx, t, W, H, p) {
        backdrop(ctx, W, H, p);
        const floor = ctx.createLinearGradient(0, H, 0, H * 0.55);
        floor.addColorStop(0, rgba(p.b, 0.28));
        floor.addColorStop(1, rgba(p.b, 0));
        ctx.fillStyle = floor;
        ctx.fillRect(0, H * 0.55, W, H * 0.45);
        ctx.globalCompositeOperation = 'lighter';
        const n = Math.min(520, Math.round((W * H) / 6500));
        const colors = [glowSprite(p.a), glowSprite(p.b), glowSprite(p.c)];
        for (let i = 0; i < n; i++) {
          const v = 18 + hash(i + 1) * 46;
          const travel = H + 80;
          const y = H + 40 - mod(hash(i + 2) * travel + t * v, travel);
          const x = hash(i) * W + Math.sin(t * (0.3 + hash(i + 3) * 0.6) + i) * (10 + hash(i + 4) * 30);
          const life = 1 - (H + 40 - y) / travel;
          const flick = 0.6 + 0.4 * Math.sin(t * (2 + hash(i + 5) * 4) + i * 3);
          const size = (9 + hash(i + 6) * 30) * (0.4 + life * 0.6);
          ctx.globalAlpha = Math.max(0, life * flick);
          ctx.drawImage(colors[i % 3], x - size / 2, y - size / 2, size, size);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      },
    },

    aurora: {
      name: 'Aurora', blurb: 'Slow ribbons of light',
      draw(ctx, t, W, H, p) {
        backdrop(ctx, W, H, p);
        ctx.globalCompositeOperation = 'lighter';
        const bands = [p.a, p.b, p.c, p.a];
        const step = Math.max(16, W / 140);
        bands.forEach((col, k) => {
          const base = H * (0.28 + k * 0.1);
          const amp = H * (0.06 + 0.03 * k);
          const height = H * (0.22 - k * 0.03);
          ctx.beginPath();
          ctx.moveTo(0, H);
          for (let x = 0; x <= W + step; x += step) {
            const y = base
              + Math.sin(x / W * (3 + k) * Math.PI + t * (0.15 + k * 0.05)) * amp
              + Math.sin(x / W * (7 - k) * Math.PI - t * (0.22 + k * 0.03)) * amp * 0.35;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(W + step, H);
          ctx.closePath();
          const g = ctx.createLinearGradient(0, base - amp, 0, base + height + amp);
          g.addColorStop(0, rgba(col, 0));
          g.addColorStop(0.25, rgba(col, 0.22));
          g.addColorStop(0.6, rgba(col, 0.05));
          g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g;
          ctx.fill();
        });
        ctx.globalCompositeOperation = 'source-over';
        // a few faint stars above the light
        const n = Math.round((W * H) / 14000);
        ctx.fillStyle = '#fff';
        for (let i = 0; i < n; i++) {
          ctx.globalAlpha = 0.15 + 0.35 * (0.5 + 0.5 * Math.sin(t * (0.5 + hash(i + 9)) + i));
          ctx.fillRect(hash(i + 7) * W, hash(i + 8) * H * 0.6, 1.5, 1.5);
        }
        ctx.globalAlpha = 1;
      },
    },

    stars: {
      name: 'Starfield', blurb: 'Quiet night sky',
      draw(ctx, t, W, H, p) {
        ctx.fillStyle = '#03040a';
        ctx.fillRect(0, 0, W, H);
        const neb = ctx.createRadialGradient(W * 0.7, H * 0.3, 0, W * 0.7, H * 0.3, Math.max(W, H) * 0.5);
        neb.addColorStop(0, rgba(p.b, 0.12));
        neb.addColorStop(1, rgba(p.b, 0));
        ctx.fillStyle = neb;
        ctx.fillRect(0, 0, W, H);
        const n = Math.min(900, Math.round((W * H) / 3500));
        for (let i = 0; i < n; i++) {
          const depth = hash(i + 3);
          const x = mod(hash(i) * W + t * (2 + depth * 10), W);
          const y = hash(i + 1) * H;
          const tw = 0.5 + 0.5 * Math.sin(t * (1 + hash(i + 2) * 3) + i);
          ctx.globalAlpha = (0.25 + depth * 0.75) * (0.5 + tw * 0.5);
          ctx.fillStyle = i % 9 === 0 ? p.c : '#ffffff';
          const s = 0.6 + depth * 1.8;
          ctx.fillRect(x, y, s, s);
        }
        // one shooting star every few seconds
        const period = 6;
        const k = Math.floor(t / period);
        const f = (t % period) / 1.2;
        if (f < 1) {
          const sx = hash(k * 3.1) * W, sy = hash(k * 5.7) * H * 0.5;
          const len = Math.min(W, H) * 0.35;
          const x = sx + f * len, y = sy + f * len * 0.45;
          const g = ctx.createLinearGradient(x, y, x - 160, y - 72);
          g.addColorStop(0, rgba(p.c, 0.9 * (1 - f)));
          g.addColorStop(1, rgba(p.c, 0));
          ctx.globalAlpha = 1;
          ctx.strokeStyle = g;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 160, y - 72); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      },
    },

    rings: {
      name: 'Pulse', blurb: 'Rings breathing outward',
      draw(ctx, t, W, H, p) {
        backdrop(ctx, W, H, p);
        const cx = W / 2, cy = H / 2;
        const maxR = Math.hypot(W, H) / 2;
        const spacing = Math.max(60, maxR / 9);
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < Math.ceil(maxR / spacing) + 1; k++) {
          const r = mod(t * 40 + k * spacing, maxR + spacing);
          const fade = 1 - r / (maxR + spacing);
          ctx.strokeStyle = rgba(k % 2 ? p.a : p.b, 0.35 * fade);
          ctx.lineWidth = 1.5 + 6 * fade;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        }
        const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, spacing * 2.2);
        core.addColorStop(0, rgba(p.a, 0.25 + 0.1 * Math.sin(t * 1.4)));
        core.addColorStop(1, rgba(p.a, 0));
        ctx.fillStyle = core;
        ctx.fillRect(cx - spacing * 3, cy - spacing * 3, spacing * 6, spacing * 6);
        ctx.globalCompositeOperation = 'source-over';
      },
    },

    horizon: {
      name: 'Horizon', blurb: 'Retro sunset grid',
      draw(ctx, t, W, H, p) {
        const hz = H * 0.58;
        const sky = ctx.createLinearGradient(0, 0, 0, hz);
        sky.addColorStop(0, p.bg1);
        sky.addColorStop(1, rgba(p.b, 0.35));
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, hz);
        ctx.fillStyle = p.bg1;
        ctx.fillRect(0, hz, W, H - hz);
        // sun with slats
        const r = Math.min(W, H) * 0.2;
        const sg = ctx.createLinearGradient(0, hz - r * 2, 0, hz);
        sg.addColorStop(0, p.c);
        sg.addColorStop(1, p.b);
        ctx.save();
        ctx.beginPath(); ctx.arc(W / 2, hz, r * 1.3, Math.PI, 0); ctx.clip();
        ctx.fillStyle = sg;
        ctx.fillRect(W / 2 - r * 1.3, hz - r * 1.3, r * 2.6, r * 1.3);
        ctx.fillStyle = p.bg1;
        for (let i = 0; i < 7; i++) {
          const y = hz - r * 0.08 - i * r * 0.16 - mod(t * 6, r * 0.16);
          ctx.fillRect(W / 2 - r * 1.3, y, r * 2.6, Math.max(1, r * 0.06 * (1 - i / 7)));
        }
        ctx.restore();
        // perspective grid
        ctx.strokeStyle = rgba(p.a, 0.55);
        ctx.lineWidth = 1.2;
        const depth = H - hz;
        for (let i = 0; i < 18; i++) {
          const z = mod(i + t * 0.6, 18) / 18;
          const y = hz + depth * z * z;
          ctx.globalAlpha = z;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }
        ctx.globalAlpha = 0.7;
        const lines = Math.round(W / 70);
        for (let i = -lines; i <= lines; i++) {
          ctx.beginPath();
          ctx.moveTo(W / 2 + i * 6, hz);
          ctx.lineTo(W / 2 + i * (W / lines) * 1.6, H);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      },
    },
  };

  // A running scene on one canvas. `view` is the slice of the shared world this canvas shows.
  function createRenderer(canvas, initial) {
    const ctx = canvas.getContext('2d', { alpha: false });
    let opts = Object.assign({ animation: 'embers', speed: 1, fps: 30, accent: 'ember', calm: false, scale: 1, view: null, world: null }, initial);
    let timer = null;
    let running = false;
    const epoch = 1700000000000; // shared clock origin, so every window agrees on t

    function size() {
      const s = opts.scale;
      const w = Math.max(1, Math.round(canvas.clientWidth * s));
      const h = Math.max(1, Math.round(canvas.clientHeight * s));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }

    function frame(now) {
      size();
      const scene = SCENES[opts.animation] || SCENES.none;
      const p = ACCENTS[opts.accent] || ACCENTS.ember;
      const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
      const view = opts.view || { x: 0, y: 0, width: cssW, height: cssH };
      const world = opts.world || { width: cssW, height: cssH };
      const k = canvas.width / view.width;
      const speed = opts.speed * (opts.calm ? 0.5 : 1);
      const t = ((now - epoch) / 1000) * speed % 100000;
      ctx.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
      scene.draw(ctx, t, world.width, world.height, p);
      if (opts.calm) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }

    function tick() {
      if (!running) return;
      requestAnimationFrame(() => {
        if (!running) return;
        frame(Date.now());
        if (opts.animation === 'none') return; // a still scene is drawn once and then nothing runs
        const fps = opts.calm ? Math.max(10, opts.fps / 2) : opts.fps;
        timer = setTimeout(tick, 1000 / fps);
      });
    }

    let wanted = false; // only canvases that were started resume when the window comes back
    function onVisibility() { if (document.hidden) pause(); else if (wanted && !running) resume(); }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', () => { if (running && opts.animation === 'none') frame(Date.now()); });

    function resume() { if (running) return; running = true; tick(); }
    function pause() { running = false; clearTimeout(timer); }
    function start() { wanted = true; if (!document.hidden) resume(); }
    function stop() { wanted = false; pause(); }
    function set(next) {
      opts = Object.assign(opts, next);
      if (wanted) { pause(); if (!document.hidden) resume(); }
    }
    function still(t) { size(); frame(epoch + t * 1000); }
    return { start, stop, set, still };
  }

  window.EmberAnim = { SCENES, ACCENTS, createRenderer };
})();
