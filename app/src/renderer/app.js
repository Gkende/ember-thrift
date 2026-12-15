const { SCENES, ACCENTS, createRenderer } = window.EmberAnim;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

let settings = null;
let displays = [];
let isOn = false;
const bg = createRenderer($('#bg'), { scale: 0.75 });

// ---------- helpers ----------
let toastTimer;
function toast(msg, error = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('error', error);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}
async function save(patch) { settings = await window.ember.setSettings(patch); applyLook(); }
function sceneOptions(includeNone = true, extra = []) {
  return [...extra, ...Object.entries(SCENES).filter(([k]) => includeNone || k !== 'none')]
    .map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
}

// ---------- look ----------
function applyLook() {
  document.body.dataset.accent = settings.accent;
  bg.set({ animation: settings.animation, speed: settings.speed, fps: settings.fps, accent: settings.accent, calm: isOn && settings.calmWhenOn });
  $('#chipScene span').textContent = SCENES[settings.animation]?.name || 'Still';
  $('#ambientBtn').hidden = settings.monitors.mode === 'app';
}

function renderSceneGrid() {
  const grid = $('#sceneGrid');
  grid.innerHTML = '';
  for (const [key, scene] of Object.entries(SCENES)) {
    const b = document.createElement('button');
    b.className = 'scene' + (settings.animation === key ? ' active' : '');
    b.innerHTML = `<canvas></canvas><span>${scene.name}</span>`;
    b.title = scene.blurb;
    b.onclick = async () => { await save({ animation: key }); renderSceneGrid(); renderLayout(); };
    grid.appendChild(b);
    requestAnimationFrame(() => createRenderer(b.querySelector('canvas'), { animation: key, accent: settings.accent }).still(42));
  }
}

function renderSwatches() {
  const wrap = $('#swatches');
  wrap.innerHTML = '';
  for (const [key, p] of Object.entries(ACCENTS)) {
    const s = document.createElement('button');
    s.className = 'swatch' + (settings.accent === key ? ' active' : '');
    s.style.background = `linear-gradient(135deg, ${p.a}, ${p.b})`;
    s.title = key[0].toUpperCase() + key.slice(1);
    s.onclick = async () => { await save({ accent: key }); renderSwatches(); renderSceneGrid(); renderLayout(); };
    wrap.appendChild(s);
  }
}

function bindLook() {
  const speed = $('#speed');
  speed.value = settings.speed;
  $('#speedOut').textContent = `${settings.speed}×`;
  speed.oninput = () => { $('#speedOut').textContent = `${speed.value}×`; bg.set({ speed: +speed.value }); };
  speed.onchange = () => save({ speed: +speed.value });
  setSeg('#fpsSeg', String(settings.fps), (v) => save({ fps: +v }));
  const calm = $('#calm');
  calm.checked = settings.calmWhenOn;
  calm.onchange = () => save({ calmWhenOn: calm.checked });
}

function setSeg(sel, value, onPick) {
  $$(`${sel} button`).forEach((b) => {
    b.classList.toggle('active', b.dataset.v === value);
    b.onclick = () => { $$(`${sel} button`).forEach((x) => x.classList.toggle('active', x === b)); onPick(b.dataset.v); };
  });
}

// ---------- monitors ----------
const MODE_HINTS = {
  app: 'Animation stays inside the Ember window only. Lightest option.',
  each: 'Every screen gets its own scene. Pick one per monitor below.',
  span: 'One continuous scene stretched across all your screens, lined up like a single canvas.',
};

function renderMonitors() {
  const m = settings.monitors;
  $('#monHint').textContent = displays.length > 1
    ? `${displays.length} screens found. Choose how the animation uses them.`
    : 'One screen found. Plug in another to spread the scene across both.';
  setSeg('#monMode', m.mode, async (v) => { await save({ monitors: { mode: v } }); renderMonitors(); });
  $('#modeHint').textContent = MODE_HINTS[m.mode];

  const per = $('#perDisplay');
  per.innerHTML = '';
  per.hidden = m.mode !== 'each';
  for (const d of displays) {
    const row = document.createElement('label');
    row.className = 'row';
    row.innerHTML = `<span>Screen ${d.index}${d.primary ? ' · main' : ''}<small>${d.bounds.width}×${d.bounds.height}${d.label && !/^Display/.test(d.label) ? ' · ' + d.label : ''}</small></span><select>${sceneOptions(true)}</select>`;
    const sel = row.querySelector('select');
    sel.querySelector('option[value="none"]').textContent = 'Off';
    sel.value = m.perDisplay[d.id] || settings.animation;
    sel.onchange = async () => { await save({ monitors: { perDisplay: { ...settings.monitors.perDisplay, [d.id]: sel.value } } }); renderLayout(); };
    per.appendChild(row);
  }

  $('#spanPick').hidden = m.mode !== 'span';
  const span = $('#spanSelect');
  span.innerHTML = sceneOptions(false);
  span.value = m.spanAnimation;
  span.onchange = async () => { await save({ monitors: { spanAnimation: span.value } }); renderLayout(); };

  $('#autoRow').hidden = m.mode === 'app';
  $('#previewAmbient').hidden = m.mode === 'app';
  const auto = $('#autoAmbient');
  auto.checked = m.autoAmbient;
  auto.onchange = () => save({ monitors: { autoAmbient: auto.checked } });
  renderLayout();
}

// A miniature of the real monitor arrangement, each screen showing what it will play.
function renderLayout() {
  const box = $('#layout');
  box.innerHTML = '';
  if (!displays.length) return;
  const m = settings.monitors;
  box.classList.toggle('span', m.mode === 'span');
  const minX = Math.min(...displays.map((d) => d.bounds.x));
  const minY = Math.min(...displays.map((d) => d.bounds.y));
  const W = Math.max(...displays.map((d) => d.bounds.x + d.bounds.width)) - minX;
  const H = Math.max(...displays.map((d) => d.bounds.y + d.bounds.height)) - minY;
  const pad = 16;
  const k = Math.min((box.clientWidth - pad * 2) / W, (box.clientHeight - pad * 2) / H);
  const offX = (box.clientWidth - W * k) / 2, offY = (box.clientHeight - H * k) / 2;
  for (const d of displays) {
    const el = document.createElement('div');
    el.className = 'mon' + (d.primary ? ' primary' : '');
    Object.assign(el.style, {
      left: `${offX + (d.bounds.x - minX) * k + 2}px`, top: `${offY + (d.bounds.y - minY) * k + 2}px`,
      width: `${d.bounds.width * k - 4}px`, height: `${d.bounds.height * k - 4}px`,
    });
    el.innerHTML = `<canvas></canvas><b>${d.index}</b>`;
    box.appendChild(el);
    const anim = m.mode === 'span' ? m.spanAnimation : m.mode === 'each' ? (m.perDisplay[d.id] || settings.animation) : settings.animation;
    const opts = { animation: anim, accent: settings.accent };
    if (m.mode === 'span') {
      opts.view = { x: d.bounds.x - minX, y: d.bounds.y - minY, width: d.bounds.width, height: d.bounds.height };
      opts.world = { width: W, height: H };
    } else {
      opts.view = { x: 0, y: 0, width: d.bounds.width, height: d.bounds.height };
      opts.world = { width: d.bounds.width, height: d.bounds.height };
    }
    if (m.mode === 'app' && !d.primary) opts.animation = 'none';
    requestAnimationFrame(() => createRenderer(el.querySelector('canvas'), opts).still(42));
  }
}

// ---------- power ----------
function showState(status) {
  isOn = status.on;
  const btn = $('#power');
  btn.classList.toggle('on', isOn);
  btn.setAttribute('aria-pressed', String(isOn));
  document.body.classList.toggle('on-state', isOn);
  $('#statusState').textContent = isOn ? 'On' : 'Off';
  $('#statusSub').textContent = !status.supported
    ? 'Ember controls power on Windows only.'
    : isOn ? 'Your PC is sipping power. Tap to go back.' : 'Tap the button to save power.';
  $('#chipPlan span').textContent = status.scheme || '—';
  applyLook();
}

async function refreshPower() {
  try { showState(await window.ember.powerStatus()); }
  catch (e) { $('#statusSub').textContent = 'Could not read your power plan.'; }
}

$('#power').onclick = async () => {
  const btn = $('#power');
  btn.classList.add('busy');
  try {
    const status = await window.ember.setPower(!isOn);
    showState(status);
    btn.classList.remove('pulse'); void btn.offsetWidth; btn.classList.add('pulse');
    toast(status.on ? `Thrift mode on · ${status.scheme}` : `Back to ${status.scheme}`);
  } catch (e) {
    toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true);
  } finally { btn.classList.remove('busy'); }
};

// ---------- battery (read locally from Windows, never sent anywhere) ----------
async function watchBattery() {
  if (!navigator.getBattery) return;
  const b = await navigator.getBattery();
  const draw = () => {
    const chip = $('#chipBattery');
    // Desktops report a full battery that is always charging with no time estimate.
    chip.hidden = b.charging && b.level === 1 && b.chargingTime === 0;
    chip.querySelector('span').textContent = `${Math.round(b.level * 100)}%${b.charging ? ' · charging' : ''}`;
  };
  b.onlevelchange = b.onchargingchange = draw;
  draw();
}

// ---------- settings drawer ----------
function openSettings(open) {
  document.body.classList.toggle('settings-open', open);
  $('#drawer').setAttribute('aria-hidden', String(!open));
  if (open) { renderSceneGrid(); renderSwatches(); renderMonitors(); }
}
$('#openSettings').onclick = () => openSettings(true);
$('#closeSettings').onclick = () => openSettings(false);
$('#scrim').onclick = () => openSettings(false);
$$('#tabs button').forEach((b) => b.onclick = () => {
  $$('#tabs button').forEach((x) => x.classList.toggle('active', x === b));
  $$('.panel').forEach((p) => p.classList.toggle('active', p.dataset.panel === b.dataset.tab));
  if (b.dataset.tab === 'monitors') renderLayout();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('#confirm').hidden) $('#confirm').hidden = true; else openSettings(false); }
});

function bindPowerPanel() {
  const dim = $('#dim'), lvl = $('#dimLevel');
  dim.checked = settings.dimEnabled;
  lvl.value = settings.dimLevel;
  $('#dimOut').textContent = `${settings.dimLevel}%`;
  dim.onchange = () => save({ dimEnabled: dim.checked });
  lvl.oninput = () => { $('#dimOut').textContent = `${lvl.value}%`; };
  lvl.onchange = () => save({ dimLevel: +lvl.value });
}

// ---------- ambient screens ----------
async function launchAmbient() {
  const n = await window.ember.startAmbient();
  if (!n) toast('Every screen is set to Off. Pick a scene first.', true);
}
$('#previewAmbient').onclick = launchAmbient;
$('#ambientBtn').onclick = launchAmbient;
window.ember.onAmbientChanged((on) => { $('#ambientBtn span').textContent = on ? 'Showing on monitors' : 'Show on monitors'; });

// ---------- delete my data ----------
$('#deleteData').onclick = () => { $('#confirm').hidden = false; $('#cancelDelete').focus(); };
$('#cancelDelete').onclick = () => { $('#confirm').hidden = true; };
$('#confirmDelete').onclick = async () => {
  $('#confirmDelete').disabled = true;
  $('#confirmDelete').textContent = 'Deleting…';
  localStorage.clear();
  sessionStorage.clear();
  await window.ember.deleteData({ restorePower: $('#restorePower').checked });
};

// ---------- updates ----------
let manualCheck = false;
let updateStage = 'idle'; // idle | available | downloading | ready
function showUpdate(title, sub, goLabel) {
  $('#update').hidden = false;
  $('#updateTitle').textContent = title;
  $('#updateSub').textContent = sub;
  $('#updateGo').hidden = !goLabel;
  if (goLabel) $('#updateGo').textContent = goLabel;
}
window.ember.onUpdate((ev) => {
  if (ev.type === 'available') {
    updateStage = 'available';
    $('#updateStatus').textContent = `Version ${ev.version} is available.`;
    showUpdate(`Ember ${ev.version} is available`, 'Download it now? It only takes a moment.', 'Update');
  } else if (ev.type === 'progress') {
    $('#updateBar').hidden = false;
    $('#updateFill').style.width = `${ev.percent}%`;
    $('#updateSub').textContent = `Downloading… ${ev.percent}%`;
  } else if (ev.type === 'ready') {
    updateStage = 'ready';
    $('#updateBar').hidden = true;
    showUpdate(`Ember ${ev.version} is ready`, 'Restart to finish updating. Your settings stay as they are.', 'Restart now');
    $('#updateLater').hidden = false;
  } else if (ev.type === 'none') {
    $('#updateStatus').textContent = "You're up to date.";
    if (manualCheck) toast("You're on the latest version.");
  } else if (ev.type === 'error') {
    if (updateStage === 'downloading') {
      updateStage = 'available';
      $('#updateBar').hidden = true;
      showUpdate('Update failed', 'Check your connection and try again.', 'Try again');
      $('#updateLater').hidden = false;
    }
    $('#updateStatus').textContent = 'Could not check for updates.';
    if (manualCheck) toast(ev.message || 'Could not check for updates.', true);
  }
  manualCheck = false;
});
$('#updateGo').onclick = () => {
  if (updateStage === 'ready') return window.ember.installUpdate();
  updateStage = 'downloading';
  showUpdate($('#updateTitle').textContent, 'Starting download…', null);
  $('#updateLater').hidden = true;
  window.ember.downloadUpdate();
};
$('#updateLater').onclick = () => { $('#update').hidden = true; };
$('#checkNow').onclick = () => {
  manualCheck = true;
  $('#updateStatus').textContent = 'Checking…';
  window.ember.checkUpdates();
};
function bindUpdatePanel() {
  const t = $('#autoUpdate');
  t.checked = settings.checkUpdates;
  t.onchange = () => save({ checkUpdates: t.checked });
}

// ---------- window ----------
$('#winMin').onclick = () => window.ember.minimize();
$('#winClose').onclick = () => window.ember.close();
document.querySelector('.titlebar').ondblclick = (e) => { if (!e.target.closest('button')) window.ember.maximize(); };
window.addEventListener('focus', refreshPower); // catches plan changes made in Windows settings

// ---------- start ----------
(async () => {
  settings = await window.ember.getSettings();
  displays = await window.ember.getDisplays();
  $('#dataPath').textContent = await window.ember.dataPath();
  $('#version').textContent = 'v' + await window.ember.version();
  window.ember.onDisplaysChanged((d) => { displays = d; if (document.body.classList.contains('settings-open')) renderMonitors(); });
  bindLook();
  bindPowerPanel();
  bindUpdatePanel();
  applyLook();
  bg.start();
  await refreshPower();
  watchBattery();
})();
