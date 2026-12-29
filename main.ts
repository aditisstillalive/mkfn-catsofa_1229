// make.fun bounty: "One Image: The Cat Who Definitely Didn't Touch the Sofa"
// Entry program: draws a single 1024x1024 PNG to /output/entry.png
// No text captions, no collage, no panels - one pure illustration.
// All drawing is hand-written canvas-free pixel code; nothing is loaded from the network.

import * as fs from "node:fs";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;
const OUT = "/output/entry.png";

// ---------------------------------------------------------------------------
// Tiny framebuffer (RGBA8888) with alpha-blended pixel writes
// ---------------------------------------------------------------------------
const img = new Uint8ClampedArray(W * H * 4);
const at = (x: number, y: number) => (y * W + x) * 4;

function setPixel(x: number, y: number, r: number, g: number, b: number, a: number = 255): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = at(x, y);
  const da = a / 255;
  const sa = 1 - da;
  img[i] = (r * da + img[i] * sa) | 0;
  img[i + 1] = (g * da + img[i + 1] * sa) | 0;
  img[i + 2] = (b * da + img[i + 2] * sa) | 0;
  img[i + 3] = 255;
}

function rect(x: number, y: number, w: number, h: number, r: number, g: number, b: number, a = 255): void {
  for (let cy = y; cy < y + h; cy++) {
    for (let cx = x; cx < x + w; cx++) setPixel(cx, cy, r, g, b, a);
  }
}

function circle(cx: number, cy: number, radius: number, r: number, g: number, b: number, a = 255): void {
  const r2 = radius * radius;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r2) setPixel(x, y, r, g, b, a);
    }
  }
}

// Antialiased soft circle: alpha falls off toward the edge.
function softCircle(cx: number, cy: number, radius: number, r: number, g: number, b: number, a: number = 255, edge = 4): void {
  const r2 = radius * radius;
  const y0 = Math.ceil(cy - radius - edge), y1 = Math.floor(cy + radius + edge);
  const x0 = Math.ceil(cx - radius - edge), x1 = Math.floor(cx + radius + edge);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx, dy = y - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > radius + edge) continue;
      let alpha = a;
      if (d > radius) alpha = a * (1 - (d - radius) / edge);
      if (alpha > 0) setPixel(x, y, r, g, b, alpha | 0);
    }
  }
}

function line(x0: number, y0: number, x1: number, y1: number, r: number, g: number, b: number, thick = 1): void {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (;;) {
    for (let oy = -Math.floor(thick / 2); oy <= Math.floor(thick / 2); oy++)
      for (let ox = -Math.floor(thick / 2); ox <= Math.floor(thick / 2); ox++) setPixel(x + ox, y + oy, r, g, b, 255);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}

// Filled ellipse (axis-aligned). Loop bounds are integers so the framebuffer
// is indexed by real array slots, not float property keys.
function ellipse(cx: number, cy: number, rx: number, ry: number, r: number, g: number, b: number, a = 255): void {
  const rx2 = rx * rx, ry2 = ry * ry;
  for (let y = cy - ry; y <= cy + ry; y++) {
    const dy = y - cy;
    const xspan = rx * Math.sqrt(1 - (dy * dy) / ry2);
    for (let x = Math.ceil(cx - xspan); x <= Math.floor(cx + xspan); x++) setPixel(x, y, r, g, b, a);
  }
}

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------
const C = {
  wall:   [237, 227, 212],   // warm off-white wall
  floor:  [185, 168, 142],   // warm floor
  skirting: [150, 135, 110],
  sofa:   [141, 153, 174],   // dusty blue sofa (cool contrast to warm cat)
  sofaDark: [105, 114, 132],
  cushion: [242, 233, 216],  // cream cushion
  cushionShadow: [210, 200, 180],
  cat:    [244, 162, 97],    // warm orange cat
  catDark: [231, 111, 81],   // deeper orange stripes
  catMuzzle: [248, 214, 186],
  stuffing: [255, 255, 255], // white stuffing tufts
  stuffingShadow: [230, 230, 230],
  claw: [120, 90, 70],       // claw-mark lines
  nose: [219, 135, 135],     // pink nose
};

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------
function drawBackground(): void {
  rect(0, 0, W, 700, ...C.wall, 255);
  rect(0, 700, W, H - 700, ...C.floor, 255);
  rect(0, 692, W, 8, ...C.skirting, 255);
  // a soft wall/floor separation line
  line(0, 698, W, 698, 160, 145, 120, 1);
}

function drawSofa(): void {
  // left armrest
  rect(540, 520, 60, 200, ...C.sofaDark, 255);
  rect(540, 560, 60, 140, ...C.sofa, 255);
  // backrest
  rect(600, 300, 380, 260, ...C.sofa, 255);
  rect(600, 300, 380, 22, ...C.sofaDark, 255); // top rail
  // seat
  rect(600, 560, 380, 140, ...C.sofaDark, 255);
  // right armrest
  rect(960, 520, 60, 200, ...C.sofaDark, 255);
  rect(960, 560, 60, 140, ...C.sofa, 255);
  // sofa legs
  rect(610, 680, 22, 24, ...C.sofaDark, 255);
  rect(928, 680, 22, 24, ...C.sofaDark, 255);
}

function drawShreddedCushion(): void {
  // cushion body on the seat
  ellipse(770, 480, 160, 100, ...C.cushion, 255);
  ellipse(770, 480, 160, 100, ...C.cushionShadow, 60); // subtle tone

  // cat-shaped dent (depression) in the cushion
  ellipse(700, 470, 52, 30, 198, 188, 168, 255);
  ellipse(700, 470, 52, 30, 160, 150, 132, 90);

  // claw marks: individual diagonal tear lines across the cushion
  const clawMarks = [
    [620, 415, 690, 465], [640, 430, 700, 470], [660, 450, 725, 495], [740, 440, 805, 485],
    [780, 465, 850, 510], [820, 490, 885, 535], [685, 505, 760, 545], [800, 505, 870, 545],
    [860, 430, 925, 480],
  ];
  for (const [x0, y0, x1, y1] of clawMarks) {
    line(x0, y0, x1, y1, ...C.claw, 3);
    // tiny tear fibre at end of each claw mark
    line(x1, y1, x1 + 6, y1 + 4, ...C.claw, 2);
  }

  // top edge torn open - jagged tear where stuffing bursts out
  const tearY = 395;
  for (let x = 620; x <= 900; x += 14) {
    const depth = 14 + (x % 11);
    rect(x, tearY, 10, depth, ...C.cushionShadow, 255);
  }
}

function drawStuffingTuft(cx: number, cy: number, size: number, angle: number): void {
  // a drifting puff of white stuffing with soft edges
  const sa = Math.sin(angle), ca = Math.cos(angle);
  softCircle(cx, cy, size * 0.9, ...C.stuffing, 255);
  softCircle(cx + sa * size * 0.5, cy - ca * size * 0.5, size * 0.7, ...C.stuffingShadow, 200);
  softCircle(cx - sa * size * 0.4, cy + ca * size * 0.4, size * 0.6, ...C.stuffing, 220);
}

function drawStuffing(): void {
  // stuffing bursting from the torn cushion top, drifting up and toward the cat
  const puffs = [
    [660, 395, 18, 0.2], [690, 388, 22, -0.1], [720, 380, 26, -0.3],
    [750, 378, 20, -0.4], [785, 385, 24, -0.2], [815, 395, 19, 0.1],
    [640, 430, 15, 0.5], [580, 490, 17, 0.9], [520, 540, 14, 1.1],
    [460, 590, 16, 1.2], [500, 460, 13, 0.7], [860, 430, 15, 0.4],
    // a drifting trail of stuffing from the torn cushion toward the cat
    [620, 450, 16, 0.7], [560, 500, 18, 0.9], [510, 550, 16, 1.0], [470, 600, 14, 1.1],
    [890, 410, 17, 0.3],
  ];
  for (const [cx, cy, s, a] of puffs) drawStuffingTuft(cx, cy, s, a);
}

function drawCat(): void {
  const cx = 300, cy = 700; // sitting cat, floor, left of sofa

  // tail curled around right side of body
  ellipse(cx + 135, cy - 10, 30, 80, ...C.catDark, 255);
  ellipse(cx + 155, cy - 35, 22, 50, ...C.cat, 255);

  // body (sitting)
  ellipse(cx, cy - 15, 110, 125, ...C.cat, 255);
  ellipse(cx - 30, cy - 40, 46, 58, ...C.catDark, 120); // stripe on back

  // head
  circle(cx, cy - 155, 84, ...C.cat, 255);
  // ears
  ellipse(cx - 52, cy - 215, 28, 50, ...C.cat, 255);
  ellipse(cx + 52, cy - 215, 28, 50, ...C.cat, 255);
  ellipse(cx - 52, cy - 210, 14, 30, ...C.catDark, 200); // ear inner
  ellipse(cx + 52, cy - 210, 14, 30, ...C.catDark, 200);
  // head shading/stripe
  ellipse(cx - 25, cy - 175, 36, 52, ...C.catDark, 110);

  // muzzle
  ellipse(cx, cy - 125, 40, 28, ...C.catMuzzle, 255);
  // nose
  rect(cx - 6, cy - 136, 12, 9, ...C.nose, 255);
  // mouth: small innocent smile
  line(cx - 8, cy - 128, cx, cy - 124, 90, 70, 55, 2);
  line(cx, cy - 124, cx + 8, cy - 128, 90, 70, 55, 2);

  // EYES - innocent: big round eyes, pupils looking UP (not at the sofa)
  // left eye
  ellipse(cx - 34, cy - 168, 24, 18, 255, 255, 255, 255);
  circle(cx - 38, cy - 174, 6, 40, 40, 40, 255); // pupil looking up-left
  circle(cx - 38, cy - 174, 2, 255, 255, 255, 255); // catchlight
  // right eye
  ellipse(cx + 34, cy - 168, 24, 18, 255, 255, 255, 255);
  circle(cx + 30, cy - 174, 6, 40, 40, 40, 255); // pupil looking up-left
  circle(cx + 30, cy - 174, 2, 255, 255, 255, 255); // catchlight
  // eye outlines
  ellipse(cx - 34, cy - 168, 24, 18, 60, 45, 35, 0); // no-op placeholder kept for structure

  // whiskers
  const whiskerY = [cy - 132, cy - 128, cy - 124];
  for (const yy of whiskerY) {
    line(cx - 40, yy, cx - 75, yy - 2, 60, 45, 35, 1);
    line(cx + 40, yy, cx + 75, yy - 2, 60, 45, 35, 1);
  }

  // front paws neatly tucked (innocent posture)
  ellipse(cx - 34, cy + 90, 26, 20, ...C.cat, 255);
  ellipse(cx + 32, cy + 90, 26, 20, ...C.cat, 255);
  ellipse(cx - 34, cy + 90, 26, 20, ...C.catDark, 70);
  ellipse(cx + 32, cy + 90, 26, 20, ...C.catDark, 70);

  // a few tabby stripes on the body/head
  ellipse(cx - 45, cy - 35, 16, 46, ...C.catDark, 100);
  ellipse(cx + 40, cy - 30, 16, 44, ...C.catDark, 100);
}

function drawFurTufts(): void {
  // drifting cat fur tufts between cat and sofa (evidence the cat was there)
  const tufts = [
    [420, 640, 13], [450, 600, 15], [480, 560, 12], [510, 520, 14],
    [490, 620, 14], [510, 580, 13], [500, 660, 15], [525, 620, 12],
    [390, 690, 12], [420, 650, 14], [470, 690, 13], [505, 730, 14],
    [260, 720, 11], [340, 740, 12],
  ];
  for (const [cx, cy, s] of tufts) drawStuffingTuft(cx, cy, s, 0.3);
}

function drawScene(): void {
  drawBackground();
  drawSofa();
  drawShreddedCushion();
  drawStuffing();
  drawFurTufts();
  drawCat();
}

// ---------------------------------------------------------------------------
// PNG encoder (hand-written, dependency-free besides node:zlib)
// ---------------------------------------------------------------------------
function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcv = crc32(crcInput);
  const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crcv >>> 0, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function crc32(buf: Buffer): number {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) {
      crc = (crc >>> 1) ^ (-(crc & 1) & 0xEDB88320);
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function encodePNG(rgba: Uint8ClampedArray, w: number, h: number): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // bit depth 8, RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0; // compression, filter, interlace

  // build scanlines: filter byte 0 (none) + RGBA bytes
  const rowBytes = 1 + w * 4;
  const raw = Buffer.allocUnsafe(h * rowBytes);
  let off = 0;
  for (let y = 0; y < h; y++) {
    raw[off++] = 0; // filter: none
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4;
      raw[off++] = rgba[s]; raw[off++] = rgba[s + 1]; raw[off++] = rgba[s + 2]; raw[off++] = rgba[s + 3];
    }
  }
  const idat = zlib.deflateSync(raw);

  const parts = [
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ];
  return Buffer.concat([sig, ...parts]);
}

function main(): void {
  drawScene();
  const png = encodePNG(img, W, H);
  fs.mkdirSync("/output", { recursive: true });
  fs.writeFileSync(OUT, png);
  const sizeKb = (png.length / 1024).toFixed(1);
  console.error(`wrote ${OUT} (${png.length} bytes, ~${sizeKb} KB), ${W}x${H}`);
}

main();
