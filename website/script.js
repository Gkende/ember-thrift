// Drifting embers behind the page, plus the try-it button. No trackers, no requests.
(() => {
  const canvas = document.getElementById('sparks');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const colors = ['255,122,24', '255,61,84', '255,208,138'];
  let W = 0, H = 0, boost = 0;

  const sprites = colors.map((c) => {
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const g = s.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${c},1)`); grad.addColorStop(0.2, `rgba(${c},0.6)`);
    grad.addColorStop(0.5, `rgba(${c},0.12)`); grad.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    return s;
  });

  function resize() {
    W = canvas.width = innerWidth * 0.75;
    H = canvas.height = innerHeight * 0.75;
  }
  addEventListener('resize', resize);
  resize();

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 33) return; // ~30 fps is plenty
    last = now;
    const t = now / 1000;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const n = Math.min(160, Math.round((W * H) / 6000));
    for (let i = 0; i < n; i++) {
      const v = (14 + hash(i + 1) * 36) * (1 + boost * 2.5);
      const travel = H + 60;
      const y = H + 30 - ((hash(i + 2) * travel + t * v) % travel);
      const x = hash(i) * W + Math.sin(t * (0.3 + hash(i + 3) * 0.6) + i) * 24;
      const life = 1 - (H + 30 - y) / travel;
      const size = (8 + hash(i + 6) * 22) * (0.4 + life * 0.6);
      ctx.globalAlpha = Math.max(0, life * (0.6 + 0.4 * Math.sin(t * 3 + i * 3))) * 0.8;
      ctx.drawImage(sprites[i % 3], x - size / 2, y - size / 2, size, size);
    }
    boost *= 0.97;
  }
  if (!reduce) requestAnimationFrame(frame);

  const orb = document.getElementById('orb');
  orb.addEventListener('click', () => {
    const on = orb.classList.toggle('on');
    orb.setAttribute('aria-pressed', String(on));
    document.getElementById('orbState').textContent = on ? 'On' : 'Off';
    orb.nextElementSibling.querySelector('span').textContent = on ? 'That’s the whole app. Nice, right?' : 'Go on, press it.';
    boost = 1;
  });

  const shot = document.querySelector('.shot-wrap .shot');
  new IntersectionObserver(([e]) => shot.classList.toggle('flat', e.intersectionRatio > 0.35), { threshold: [0, 0.35, 1] }).observe(shot);
})();
