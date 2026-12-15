// Draws Ember's icon (a glowing power symbol) into build/icon.png with no image libraries.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const S = 512;
const px = Buffer.alloc(S * S * 4);
const clamp = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;

function sdRoundRect(x, y, half, r) {
  const qx = Math.abs(x) - half + r, qy = Math.abs(y) - half + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function sdSegment(x, y, ax, ay, bx, by) {
  const pax = x - ax, pay = y - ay, bax = bx - ax, bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay));
  return Math.hypot(pax - bax * h, pay - bay * h);
}
function sdPowerSymbol(x, y) {
  const R = 118, w = 17;
  let ring = Math.abs(Math.hypot(x, y) - R) - w;
  const ang = Math.atan2(x, -y); // 0 = straight up
  const gap = 0.62;
  if (Math.abs(ang) < gap) {
    const ex = Math.sin(gap) * R * Math.sign(x || 1), ey = -Math.cos(gap) * R;
    ring = Math.hypot(x - ex, y - ey) - w;
  }
  const bar = sdSegment(x, y, 0, -150, 0, -20) - w;
  return Math.min(ring, bar);
}

for (let j = 0; j < S; j++) {
  for (let i = 0; i < S; i++) {
    const x = i - S / 2 + 0.5, y = j - S / 2 + 0.5;
    const box = sdRoundRect(x, y, 240, 110);
    const inBox = clamp(0.5 - box);
    // background: deep plum-black with a warm glow from below
    const g = clamp(1 - Math.hypot(x, y - 60) / 330);
    let r = mix(14, 70, g * g), gr = mix(10, 22, g * g), b = mix(18, 20, g);
    const d = sdPowerSymbol(x, y + 8);
    const glow = Math.exp(-Math.max(d, 0) / 22) * 0.85;
    r += 255 * glow * 0.9; gr += 110 * glow * 0.9; b += 40 * glow * 0.6;
    const core = clamp(0.5 - d);
    const t = clamp((y + 150) / 300); // gold at the top, red-orange at the bottom
    r = mix(r, mix(255, 255, t), core); gr = mix(gr, mix(214, 98, t), core); b = mix(b, mix(150, 60, t), core);
    const o = (j * S + i) * 4;
    px[o] = Math.min(255, r); px[o + 1] = Math.min(255, gr); px[o + 2] = Math.min(255, b); px[o + 3] = Math.round(255 * inBox);
  }
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const raw = Buffer.alloc((S * 4 + 1) * S);
for (let j = 0; j < S; j++) { raw[j * (S * 4 + 1)] = 0; px.copy(raw, j * (S * 4 + 1) + 1, j * S * 4, (j + 1) * S * 4); }
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
]);
const outs = [path.join(__dirname, '..', 'build', 'icon.png'), path.join(__dirname, '..', '..', 'website', 'icon.png')];
for (const out of outs) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, png); }
console.log('icon written:', outs.join(', '));
