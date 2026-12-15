// One full-screen window per monitor. In "One scene" mode each window draws its own
// slice of a shared world the size of all monitors together, so the picture lines up.
const config = JSON.parse(new URLSearchParams(location.search).get('c') || '{}');
const r = window.EmberAnim.createRenderer(document.getElementById('c'), {
  animation: config.animation, speed: config.speed, fps: config.fps, accent: config.accent,
  view: config.view, world: config.world,
  scale: 0.6, // render below native resolution: soft glow scenes look the same and cost far less
});
r.start();
document.getElementById('tag').textContent = `EMBER · SCREEN ${config.label || ''}`;
setTimeout(() => document.getElementById('hint').classList.add('gone'), 3500);

const close = () => window.ember.stopAmbient();
let armed = false;
setTimeout(() => { armed = true; }, 800); // ignore the click that opened us
window.addEventListener('mousedown', () => armed && close());
window.addEventListener('keydown', () => armed && close());
