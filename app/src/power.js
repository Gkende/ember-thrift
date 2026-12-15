// Talks to Windows' own power manager (powercfg). Nothing here keeps running:
// every call starts a short command, reads its answer and exits.
const { execFile } = require('child_process');

const POWER_SAVER = 'a1841308-3541-4fab-bc81-f71556f20b4a';
const BALANCED = '381b4222-f694-41f0-9685-ff5bb260df2e';
const GUID_RE = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\s*\(([^)]*)\)?/i;

function run(cmd, args, timeout = 15000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { windowsHide: true, timeout }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || err.message || '').toString().trim()));
      resolve(stdout.toString());
    });
  });
}

const isWindows = process.platform === 'win32';

// Windows names its plans in the PC's own language. Ember shows English names
// for the built-in plans (identified by their fixed IDs), whatever the language.
const ENGLISH_NAMES = {
  [POWER_SAVER]: 'Power saver',
  [BALANCED]: 'Balanced',
  '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c': 'High performance',
  'e9a42b02-d5df-448d-aa00-03f14749eb61': 'Ultimate performance',
};
function englishName(guid, thriftGuid) {
  if (!guid) return 'Unknown plan';
  if (guid === thriftGuid) return 'Power saver';
  return ENGLISH_NAMES[guid] || 'Custom plan';
}

// powercfg prints in the console code page, which mangles accented plan names
// (e.g. Hungarian or German), so ask cmd for UTF-8 output first.
const powercfg = (...args) => run('cmd.exe', ['/d', '/s', '/c', `chcp 65001 >nul & powercfg ${args.join(' ')}`]);

async function listSchemes() {
  const out = await powercfg('/list');
  return out.split(/\r?\n/).map((l) => l.match(GUID_RE)).filter(Boolean)
    .map((m) => ({ guid: m[1].toLowerCase(), name: (m[2] || '').trim() }));
}

async function getActiveScheme() {
  if (!isWindows) return { guid: null, name: 'Unsupported OS' };
  const out = await powercfg('/getactivescheme');
  const m = out.match(GUID_RE);
  return m ? { guid: m[1].toLowerCase(), name: (m[2] || '').trim() } : { guid: null, name: 'Unknown' };
}

// Finds a power-saver plan; some PCs hide it, so we restore a copy from Windows' template.
async function ensurePowerSaverScheme() {
  const schemes = await listSchemes();
  const existing = schemes.find((s) => s.guid === POWER_SAVER);
  if (existing) return existing.guid;
  const out = await powercfg('-duplicatescheme', POWER_SAVER);
  const m = out.match(GUID_RE);
  if (!m) throw new Error('Windows could not create a power saver plan on this PC.');
  return m[1].toLowerCase();
}

async function setActive(guid) {
  if (!/^[0-9a-f-]{36}$/i.test(guid)) throw new Error('Bad power plan id');
  await powercfg('/setactive', guid);
}

function ps(script) {
  return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], 10000);
}

// Laptop panels only; desktop monitors don't expose brightness to Windows, so failures are expected.
async function getBrightness() {
  try {
    const out = await ps('(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1).CurrentBrightness');
    const v = parseInt(out.trim(), 10);
    return Number.isFinite(v) ? v : null;
  } catch { return null; }
}

async function setBrightness(level) {
  const v = Math.max(5, Math.min(100, Math.round(level)));
  try {
    await ps(`Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop | Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{Timeout=1;Brightness=${v}} | Out-Null`);
    return true;
  } catch { return false; }
}

module.exports = {
  POWER_SAVER, BALANCED, isWindows, englishName,
  listSchemes, getActiveScheme, ensurePowerSaverScheme, setActive, getBrightness, setBrightness,
};
