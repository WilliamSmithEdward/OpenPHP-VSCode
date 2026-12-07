// Renders the activity-bar mark (assets/openphp-activity.svg) as the marketplace icon, 256 x 256: the mark in
// white, lit from above, with a soft shadow, on a rounded square that runs from violet to deep indigo, with a
// faint glow behind the mark and a fine highlight along the square's top edge. The shapes below copy the svg's;
// change both together.
// Usage: node scripts/icon.js assets/openphp.png
const fs = require('fs');
const zlib = require('zlib');

const SIZE = 256;
const SCALE = 9.6; // svg units to pixels
const C = SIZE / 2;

// The svg's shapes, in svg units.
const ellipse = { cx: 12, cy: 12, rx: 10.25, ry: 6.25, w: 1.6 };
const segments = [
  [[9.25, 9.5], [6.5, 12], 1.7], [[6.5, 12], [9.25, 14.5], 1.7],
  [[14.75, 9.5], [17.5, 12], 1.7], [[17.5, 12], [14.75, 14.5], 1.7],
  [[13, 8.75], [11, 15.25], 1.6],
];

// The square, in pixels.
const INSET = 8;
const RADIUS = 56;

// Colours, as 0 to 1.
const hex = (value) => [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16) / 255);
const TOP_LEFT = hex('#a294ff');
const MIDDLE = hex('#5f4fe6');
const BOTTOM_RIGHT = hex('#2b2490');
const MARK_TOP = hex('#ffffff');
const MARK_BOTTOM = hex('#ddd8ff');
const SHADOW = hex('#0d0a33');

function segmentDistance(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Whether a point, in svg units, is on the mark. */
function ink(x, y) {
  const u = (x - ellipse.cx) / ellipse.rx, v = (y - ellipse.cy) / ellipse.ry;
  const f = u * u + v * v - 1;
  const grad = Math.hypot(2 * u / ellipse.rx, 2 * v / ellipse.ry);
  if (Math.abs(f) / grad <= ellipse.w / 2) return true;
  return segments.some(([a, b, w]) => segmentDistance(x, y, a, b) <= w / 2);
}

/** How far a point is outside the rounded square, in pixels: negative inside. */
function squareDistance(x, y) {
  const half = C - INSET;
  const qx = Math.abs(x - C) - half + RADIUS, qy = Math.abs(y - C) - half + RADIUS;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - RADIUS;
}

const clamp = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a.map((value, n) => value + (b[n] - value) * t);
const smooth = (t) => t * t * (3 - 2 * t);

// The mark's coverage of each pixel, 4 x 4 supersampled.
const mark = new Float32Array(SIZE * SIZE);
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    let hits = 0;
    for (let sy = 0; sy < 4; sy++) {
      for (let sx = 0; sx < 4; sx++) {
        const px = x + (sx + 0.5) / 4, py = y + (sy + 0.5) / 4;
        if (ink(12 + (px - C) / SCALE, 12 + (py - C) / SCALE)) hits++;
      }
    }
    mark[y * SIZE + x] = hits / 16;
  }
}

// Its shadow: the coverage moved down a little and blurred, a Gaussian in two passes.
const SIGMA = 5, DROP = 4;
const kernel = [];
for (let k = -3 * SIGMA; k <= 3 * SIGMA; k++) kernel.push(Math.exp(-(k * k) / (2 * SIGMA * SIGMA)));
const total = kernel.reduce((a, b) => a + b, 0);
const blur = (from, dx, dy) => {
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      kernel.forEach((weight, n) => {
        const k = n - 3 * SIGMA;
        const sx = x + k * dx, sy = y + k * dy;
        if (sx >= 0 && sx < SIZE && sy >= 0 && sy < SIZE) sum += from[sy * SIZE + sx] * weight;
      });
      out[y * SIZE + x] = sum / total;
    }
  }
  return out;
};
const moved = new Float32Array(SIZE * SIZE);
for (let y = DROP; y < SIZE; y++) moved.set(mark.subarray((y - DROP) * SIZE, (y - DROP + 1) * SIZE), y * SIZE);
const shadow = blur(blur(moved, 1, 0), 0, 1);

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0;
  for (let x = 0; x < SIZE; x++) {
    const px = x + 0.5, py = y + 0.5;
    const d = squareDistance(px, py);
    const cover = clamp(0.5 - d);
    // The square: soft violet at the top left, through violet, to deep indigo at the bottom right.
    const along = clamp((px + py - 2 * INSET) / (2 * (SIZE - 2 * INSET)));
    let colour = along < 0.5 ? mix(TOP_LEFT, MIDDLE, smooth(along * 2)) : mix(MIDDLE, BOTTOM_RIGHT, smooth(along * 2 - 1));
    // A faint glow behind the mark, a little above the middle.
    const glow = 1 - smooth(clamp(Math.hypot(px - C, py - C * 0.9) / (SIZE * 0.46)));
    colour = mix(colour, [1, 1, 1], 0.13 * glow);
    // A fine highlight inside the edge, strongest along the top, gone by the bottom.
    const rim = clamp(1 - Math.abs(d + 1.5) / 1.5) * clamp(1 - (py - INSET) / (SIZE * 0.55));
    colour = mix(colour, [1, 1, 1], 0.35 * rim);
    // The shadow, then the mark, lit from above.
    colour = mix(colour, SHADOW, 0.5 * shadow[y * SIZE + x]);
    const top = C - ellipse.ry * SCALE, bottom = C + ellipse.ry * SCALE;
    colour = mix(colour, mix(MARK_TOP, MARK_BOTTOM, clamp((py - top) / (bottom - top))), mark[y * SIZE + x]);
    const at = y * (SIZE * 4 + 1) + 1 + x * 4;
    for (let c = 0; c < 3; c++) raw[at + c] = Math.round(clamp(colour[c]) * 255);
    raw[at + 3] = Math.round(cover * 255);
  }
}

const table = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = table[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0); header.writeUInt32BE(SIZE, 4);
header[8] = 8; header[9] = 6; header[10] = 0; header[11] = 0; header[12] = 0;
fs.writeFileSync(process.argv[2], Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
]));
