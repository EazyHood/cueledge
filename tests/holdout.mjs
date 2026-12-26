/**
 * Synthetic classroom frames for independent spatial checks.
 *
 * Run with node tests/holdout.mjs <existing-directory>. Each scene and theme
 * has one text-free background plus three matched overlays. A label is one
 * rendered run such as a tick value, a code line or a complete sentence.
 * Bounds enclose every nonzero alpha pixel in the isolated rendered run.
 * Decoys are measured the same way. They sample distracting non-text detail.
 *
 * This is a controlled localization test. It cannot establish OCR accuracy,
 * performance on real lectures, video stability or accessibility outcomes.
 * Keep these frames out of training. Report tuning on them as development.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

const out = process.argv[2];
assert(out && statSync(out).isDirectory(), 'Usage: node tests/holdout.mjs <existing-directory>');
const canvasVersion = createRequire(import.meta.url)('@napi-rs/canvas/package.json').version;
assert.equal(canvasVersion, '1.1.1', 'Use the locked rasterizer to reproduce this test');
const W = 1280;
const H = 720;
const TAU = Math.PI * 2;
const variants = ['regular', 'small', 'muted', 'blank'];
const minClearance = 24;

function choose(...names) {
  const face = names.find(name => GlobalFonts.has(name));
  assert(face, 'Install one of these local fonts: ' + names.join(', '));
  return face;
}

const fonts = {
  sans: choose('Arial', 'Liberation Sans', 'DejaVu Sans', 'Noto Sans', 'Helvetica'),
  ui: choose('Segoe UI', 'Helvetica Neue', 'DejaVu Sans', 'Liberation Sans', 'Noto Sans', 'Arial'),
  book: choose('Georgia', 'Times New Roman', 'Liberation Serif', 'DejaVu Serif', 'Noto Serif', 'Times'),
  mono: choose('Consolas', 'Menlo', 'Liberation Mono', 'DejaVu Sans Mono', 'Noto Sans Mono', 'Courier New')
};

function rect(g, color, x, y, w, h) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

function line(g, color, width, ...points) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke();
}

function poly(g, color, ...points) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

function dot(g, color, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = color;
  g.fill();
}

function ring(g, color, x, y, r, width, start = 0, end = TAU) {
  g.beginPath();
  g.arc(x, y, r, start, end);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

function fade(color, opacity) {
  return color + Math.round(255 * opacity).toString(16).padStart(2, '0');
}

// All elements are composited once, at integer offsets and at native scale.
// The temporary border is checked for clipping and excluded from the boxes.
function composite(g, layer, dx, dy) {
  const { width, height } = layer;
  const pixels = layer.getContext('2d').getImageData(0, 0, width, height).data;
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  assert(right >= left && bottom >= top, 'Empty annotation');
  assert(left > 0 && top > 0 && right < width - 1 && bottom < height - 1, 'Layer clipped');
  assert(dx + left >= 0 && dy + top >= 0 && dx + right < W && dy + bottom < H, 'Frame clipped');
  g.drawImage(layer, dx, dy);
  return { x: dx + left, y: dy + top, w: right - left + 1, h: bottom - top + 1 };
}

// Largest gap along either image axis. A negative value means overlap.
function gap(a, b) {
  return Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
}

function paintFrame(draw, theme, variant) {
  const canvas = createCanvas(W, H);
  const g = canvas.getContext('2d');
  const decoys = [], text = [], labels = [];
  const dark = theme === 'dark';
  const colors = (light, night) => dark ? night : light;

  function decoy(kind, x, y, w, h, paint) {
    const layer = createCanvas(w + 16, h + 16);
    const ctx = layer.getContext('2d');
    ctx.translate(8, 8);
    paint(ctx);
    const box = composite(g, layer, x - 8, y - 8);
    assert(decoys.every(d => gap(d, box) >= 0), 'Overlapping decoy: ' + kind);
    decoys.push({ ...box, kind });
  }

  function label(value, x, y, size, color, options = {}) {
    if (variant !== 'blank') labels.push({ value, x, y, size, color, ...options });
  }

  draw({ g, dark, colors, decoy, label });
  for (const entry of labels) {
    const { value, x, y, size, color, face = 'sans', style = 'normal',
      align = 'left', degrees = 0, maxWidth = W } = entry;
    const scale = variant === 'small' ? 0.58 : 1;
    let px = Math.max(9, Math.round(size * scale));
    let advance;
    do {
      g.font = style + ' ' + px + 'px "' + fonts[face] + '"';
      advance = Math.ceil(g.measureText(value).width);
      if (advance <= maxWidth) break;
      px--;
    } while (px >= 8);
    assert(px >= 8, 'Font too wide for label: ' + value);
    const angle = degrees * TAU / 360;
    const cx = Math.ceil(Math.abs(Math.cos(angle)) * advance / 2 + 2 * px);
    const cy = Math.ceil(Math.abs(Math.sin(angle)) * advance / 2 + 2 * px);
    const layer = createCanvas(2 * cx, 2 * cy);
    const ctx = layer.getContext('2d');
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.font = g.font;
    ctx.fillStyle = color;
    ctx.globalAlpha = variant === 'muted' ? 0.43 : 1;
    ctx.textAlign = 'center';
    ctx.fillText(value, 0, Math.round(px * 0.34));
    const offset = { left: 0.5, center: 0, right: -0.5 }[align] * advance;
    const dx = Math.round(x + offset * Math.cos(angle) - cx);
    const dy = Math.round(y + offset * Math.sin(angle) - cy);
    const box = composite(g, layer, dx, dy);
    for (const d of decoys) {
      assert(gap(d, box) >= minClearance, 'Decoy too close: ' + d.kind + ' / ' + value);
    }
    for (const t of text) {
      assert(gap(t, box) >= 0, 'Text collision: ' + t.label + ' / ' + value);
    }
    text.push({ ...box, label: value, px, face, degrees });
  }
  assert(decoys.length && (variant === 'blank' ? !text.length : text.length));
  return { canvas, text, decoys };
}

const center = { align: 'center' };
const mono = { face: 'mono' };
const book = { face: 'book' };
const ui = { face: 'ui' };

// A simulated recorder with an onset, a second arrival and a dense time ruler.
function waveform({ g, dark, colors, label, decoy }) {
  const bg = colors('#f7f8fa', '#101c25'), fg = colors('#253949', '#ebf6fa');
  const trace = colors('#046a78', '#66e6d4'), mark = colors('#b53720', '#ff936e');
  rect(g, bg, 0, 0, W, H);
  const left = 132, top = 149, w = 1080, h = 384;
  const a = dark ? 362 : 426, b = dark ? 751 : 702;
  rect(g, fade(trace, 0.07), a, top, b - a, h);
  for (let i = 0; i <= 60; i++) {
    rect(g, fade(fg, i % 5 ? 0.055 : 0.15), left + i * 18, top, 1, h);
  }
  for (let i = 0; i <= 8; i++) {
    rect(g, fade(fg, i === 4 ? 0.44 : 0.14), left, top + i * 48, w, 1);
    if (i % 2 === 0) label((1 - i / 4).toFixed(1), left - 16, top + i * 48, 17, fg,
      { ...mono, align: 'right' });
  }
  const points = [];
  for (let j = 0; j <= w * 2; j++) {
    const x = left + j / 2;
    const wave = (start, level, period) => {
      const t = x - start;
      if (t < 0) return 0;
      return level * Math.exp(-t / 98) * (Math.sin(t / period) + 0.3 * Math.sin(t / 0.91));
    };
    const y = 341 + 3 * Math.cos(x * 2.6) + 4 * Math.sin(x / 5)
      + wave(a, 68, 3.5) + wave(b, 148, 5.6);
    points.push([x, y]);
  }
  line(g, trace, 1.75, ...points);
  for (const [x, arrival] of [[a, 'First arrival'], [b, 'Second arrival']]) {
    line(g, mark, 1.4, [x, top], [x, top + h]);
    poly(g, mark, [x - 6, top], [x + 6, top], [x, top + 9]);
    label(arrival, x, 124, 19, mark, center);
  }
  for (let i = 0; i <= 12; i++) {
    label(String(i * 2), left + i * 90, 563, 17, fg, { ...center, ...mono });
  }
  label('Vertical motion', 42, 341, 20, fg, { ...center, degrees: -90 });
  label('Time after trigger (s)', 670, 603, 19, fg, center);
  label('Reading a seismogram', 60, 57, 38, fg, { style: 'bold' });
  label(dark ? 'Channel B' : 'Channel A', 1030, 56, 18, fg, { ...ui, align: 'right' });
  decoy('signal meter', 1074, 39, 136, 32, s => {
    for (let i = 0; i < 23; i++) {
      const height = 10 + (i * 23 % 21);
      rect(s, i < 17 ? trace : fade(fg, 0.26), 6 * i, 31 - height, 3, height);
    }
  });
  rect(g, fade(fg, 0.13), 54, 632, 1172, 1);
  label('Measure the gap between both picks.', 60, 674, 21, fg, ui);
  decoy('ruler', 592, 662, 402, 23, s => {
    for (let i = 0; i <= 80; i++) {
      const len = i % 10 === 0 ? 23 : i % 5 === 0 ? 15 : 8;
      rect(s, fg, i * 5, 0, 1.5, len);
    }
  });
  label(((b - a) / 45).toFixed(2) + ' seconds', 1212, 674, 22, trace,
    { ...mono, style: 'bold', align: 'right' });
}

// A fictional inlet with sloping place names, bathymetry and chart symbols.
function coast({ g, dark, colors, label, decoy }) {
  const water = colors('#c9e8ef', '#173b50'), land = colors('#f5efd8', '#233931');
  const ink = colors('#193941', '#eff5db'), chart = colors('#236582', '#a6dfed');
  const rust = colors('#b94d26', '#ffb477'), hill = colors('#719660', '#92ac72');
  rect(g, water, 0, 0, W, H);
  const profile = y => 641 + 135 * Math.sin(y / 63) + 86 * Math.cos(y / 40)
    + 32 * Math.cos(y / 15) + (dark ? 49 * Math.sin(y / 23) : 25 * Math.cos(y / 19));
  const ys = Array.from({ length: 185 }, (_, i) => i * 4 - 8);
  const shore = ys.map(y => [profile(y), y]);
  for (let i = 1; i <= 11; i++) {
    const path = ys.map(y => [profile(y) * (1 - i * 0.055) + 84 * i, y]);
    line(g, fade(chart, 0.26), 1, ...path);
  }
  poly(g, land, [-5, -8], ...shore, [-5, 730]);
  line(g, chart, 2.5, ...shore);
  for (let i = 1; i <= 27; i++) {
    const path = ys.map(y => [profile(y) * Math.exp(-i / 6) + 440 * (1 - Math.exp(-i / 5))
      - 25 * i + 46 * Math.sin(y / 62 + i / 5), y]);
    line(g, fade(hill, i % 5 === 0 ? 0.56 : 0.28), i % 5 === 0 ? 1.6 : 1, ...path);
  }
  for (let i = 0; i < 10; i++) {
    rect(g, fade(ink, 0.12), 80 + i * 128, 0, 1, H);
    rect(g, fade(ink, 0.12), 0, 78 + i * 128, W, 1);
  }
  const route = [[164, 225], [266, 256], [278, 348], [456, 435], [559, 419], [666, 449]];
  line(g, land, 8, ...route);
  g.setLineDash([10, 6]);
  line(g, rust, 3.5, ...route);
  g.setLineDash([]);
  for (const [x, y] of [route[0], route[2], route[3], route[5]]) {
    dot(g, land, x, y, 7);
    ring(g, rust, x, y, 6, 3);
  }
  label('Bahía Serena', 97, 78, 46, ink, { ...book, style: 'bold' });
  label('Sendero del faro', 99, 125, 22, ink, book);
  label('El Roble', 163, 198, 21, ink, center);
  label('Paso del Río', 253, 322, 18, ink, { align: 'right' });
  label('Loma Seca', 448, 466, 19, ink, center);
  label('Faro', 681, 470, 18, ink, { style: 'bold' });
  label('Cordón de Arena', 400, 181, 21, ink, { ...center, ...book, style: 'italic', degrees: -18 });
  label('Estrecho Azul', 960, 347, 38, chart, { ...center, ...book, style: 'italic', degrees: -29 });
  label('18 m', 797, 246, 15, chart, { ...mono, degrees: -12 });
  label('42 m', 1114, 423, 15, chart, { ...mono, degrees: -16 });
  label('36° 12′', 1256, 590, 15, ink, { ...mono, ...center, degrees: -90 });
  decoy('compass rose', 1096, 47, 122, 122, s => {
    ring(s, ink, 61, 61, 51, 1);
    for (let i = 0; i < 32; i++) {
      const a = i * TAU / 32;
      const p = r => [61 + r * Math.cos(a), 61 + r * Math.sin(a)];
      line(s, ink, 1.5, p(45), p(50));
      if (i % 4 !== 0) continue;
      const end = p(i % 8 === 0 ? 60 : 35);
      const off = a + TAU / 4;
      const edge = k => [61 + k * Math.cos(off), 61 + k * Math.sin(off)];
      poly(s, ink, [61, 61], edge(-7), end);
      poly(s, chart, [61, 61], edge(7), end);
    }
  });
  decoy('shoal symbols', 856, 531, 188, 70, s => {
    for (let i = 0; i < 12; i++) {
      const x = i * 16 + 5, y = 38 + 14 * Math.cos(i * 0.63) + i * 17 % 11;
      line(s, chart, 2, [x - 5, y + 4], [x, y - 4], [x + 5, y + 4]);
      dot(s, chart, x, y - 13, 2);
    }
  });
  decoy('distance scale', 96, 600, 224, 16, s => {
    rect(s, ink, 0, 0, 224, 16);
    for (let i = 0; i < 8; i += 2) rect(s, land, 28 * i + 1, 2, 26, 12);
  });
  label('0', 96, 656, 16, ink, center);
  label('500 m', 320, 656, 16, ink, center);
}

// A short graphics lesson. The preview follows the displayed polar curve.
function notebook({ g, dark, colors, label, decoy }) {
  const bg = colors('#fffdf8', '#181821'), bar = colors('#ecebe6', '#262735');
  const fg = colors('#252532', '#edebfb'), subdued = colors('#625d71', '#b8b3cb');
  const accent = colors('#6e369c', '#cfa7f9'), trace = colors('#006768', '#63e2cf');
  const petals = dark ? 5 : 7;
  rect(g, bg, 0, 0, W, H);
  rect(g, bar, 0, 0, W, 60);
  rect(g, bar, 0, 660, W, 60);
  rect(g, fade(fg, 0.14), 701, 60, 1, 600);
  rect(g, fade(fg, 0.11), 71, 60, 1, 600);
  rect(g, fade(trace, 0.11), 72, 304, 629, 35);
  rect(g, bg, 74, 9, 242, 51);
  rect(g, trace, 74, 9, 242, 3);
  label('rose.py', 103, 34, 19, fg, mono);
  label('Preview', 736, 31, 18, fg, { ...ui, style: 'bold' });
  label('Run', 1228, 31, 18, fg, { ...ui, align: 'right' });
  poly(g, trace, [1144, 20], [1161, 31], [1144, 42]);
  const code = [
    [0, 'from math import sin, cos, pi', accent],
    [0, '', fg],
    [0, 'def rose(k, steps):', accent],
    [1, 'points = []', fg],
    [1, 'for i in range(steps + 1):', accent],
    [2, 't = pi * i / steps', fg],
    [2, 'r = cos(k * t)', trace],
    [2, 'x = r * cos(t)', fg],
    [2, 'y = r * sin(t)', fg],
    [2, 'points.append((x, y))', fg],
    [1, 'return points', accent],
    [0, '', fg],
    [0, '# An odd k closes in half a turn', subdued],
    [0, 'curve = rose(' + petals + ', 720)', fg],
    [0, 'plot(curve, equal_axes=True)', fg]
  ];
  for (const [i, [indent, content, color]] of code.entries()) {
    const y = 111 + 35 * i;
    label(String(i + 1), 50, y, 16, subdued, { ...mono, align: 'right' });
    if (content) label(content, 98 + 45 * indent, y, 22, color, { ...mono, maxWidth: 572 - 45 * indent });
  }
  const cx = 993, cy = 354, radius = 202;
  for (let i = -4; i <= 4; i++) {
    const color = fade(subdued, i === 0 ? 0.5 : 0.17);
    line(g, color, 1, [cx + i * 50.5, cy - radius], [cx + i * 50.5, cy + radius]);
    line(g, color, 1, [cx - radius, cy + i * 50.5], [cx + radius, cy + i * 50.5]);
  }
  const curve = Array.from({ length: 721 }, (_, i) => {
    const t = Math.PI * i / 720, r = radius * Math.cos(petals * t);
    return [cx + r * Math.cos(t), cy - r * Math.sin(t)];
  });
  poly(g, fade(trace, 0.10), ...curve);
  line(g, trace, 3, ...curve);
  label('x', 1224, 354, 19, subdued, { ...book, style: 'italic' });
  label('y', 993, 125, 19, subdued, { ...center, ...book, style: 'italic' });
  label('k = ' + petals, 991, 610, 19, fg, { ...mono, ...center });
  label('Line 7, column 9', 36, 690, 17, fg, ui);
  label('Python', 415, 690, 17, fg, ui);
  label('721 points', 1228, 690, 17, fg, { ...mono, align: 'right' });
  decoy('file minimap', 582, 98, 88, 188, s => {
    for (let i = 0; i < 31; i++) {
      if ((i + 2) % 8 === 0) continue;
      const left = i % 4 * 6, width = 25 + i * 23 % 38;
      rect(s, i % 3 === 0 ? accent : subdued, left, i * 6, width, 2.5);
      if (i % 2 === 0) rect(s, trace, left + width + 4, i * 6, 5, 2.5);
    }
  });
  decoy('selection handles', 807, 679, 114, 20, s => {
    for (let i = 0; i < 5; i++) {
      const x = 9 + 24 * i;
      if (i === 2) dot(s, trace, x, 10, 8);
      else ring(s, subdued, x, 10, 7, 2);
    }
  });
}

// A drawing board with a dimensioned stair section and a compact inspector.
function drafting({ g, dark, colors, label, decoy }) {
  const bg = colors('#edf2f6', '#18212c'), pane = colors('#ffffff', '#222f3e');
  const fg = colors('#182d4c', '#f1f4ff'), guide = colors('#2359cc', '#7dbbff');
  const side = colors('#b4cce4', '#344f69'), top = colors('#fbfcfe', '#6f91b2');
  const step = dark ? 7 : 6, rise = dark ? 42 : 48;
  rect(g, bg, 0, 0, W, H);
  for (let i = 0; i < 50; i++) {
    for (let j = 0; j < 34; j++) {
      dot(g, fade(fg, 0.20), 20 * i, 20 * j, i % 5 || j % 5 ? 0.8 : 1.4);
    }
  }
  rect(g, pane, 0, 0, W, 64);
  rect(g, pane, 958, 64, 322, 656);
  rect(g, fade(fg, 0.2), 958, 64, 1, 656);
  rect(g, fade(fg, 0.2), 0, 63, W, 1);
  label('Stair study', 31, 32, 23, fg, { ...ui, style: 'bold' });
  label('Section  /  East', 239, 33, 17, fg, ui);
  label('Orthographic', 904, 32, 17, fg, { ...ui, align: 'right' });
  label('Print drawing', 1246, 32, 17, guide, { ...ui, align: 'right', style: 'bold' });

  const x = 226, y = 551, run = 70, width = step * run;
  const profile = [[x, y]];
  for (let i = 0; i < step; i++) {
    profile.push([x + run * i, y - rise * (i + 1)], [x + run * (i + 1), y - rise * (i + 1)]);
  }
  const shifted = ([u, v]) => [u - 86, v - 58];
  for (let i = profile.length - 1; i > 0; i--) {
    const a = profile[i - 1], b = profile[i];
    const face = [a, b, shifted(b), shifted(a), a];
    poly(g, i % 2 ? side : top, ...face);
    line(g, fg, 1.7, ...face);
  }
  const outline = [...profile, [x + width, y], [x, y]];
  poly(g, pane, ...outline);
  line(g, fg, 2, ...outline);
  for (let i = 0; i < step; i++) {
    const u = x + i * run, v = y - rise * (i + 1);
    line(g, fade(fg, 0.38), 1, [u, v], [u, y]);
    dot(g, guide, u, v, 4);
  }
  const end = x + width, peak = y - step * rise;
  for (const u of [x, end]) {
    line(g, guide, 1.2, [u, y + 10], [u, y + 67]);
    line(g, guide, 2, [u - 6, y + 59], [u + 6, y + 47]);
  }
  for (const v of [peak, y]) {
    line(g, guide, 1.2, [end + 10, v], [end + 72, v]);
    line(g, guide, 2, [end + 50, v + 6], [end + 62, v - 6]);
  }
  line(g, guide, 1.4, [x, y + 53], [end, y + 53]);
  line(g, guide, 1.4, [end + 56, peak], [end + 56, y]);
  const heightMm = 4 * rise * step, widthMm = 4 * width;
  label(widthMm + ' mm', x + width / 2, y + 79, 19, guide, { ...center, ...mono });
  label(heightMm + ' mm', end + 83, (y + peak) / 2, 19, guide,
    { ...center, ...mono, degrees: -90 });
  label('Dimensions', 989, 112, 22, fg, { ...ui, style: 'bold' });
  const fields = [
    ['Risers', String(step)], ['Tread', '280 mm'], ['Rise', 4 * rise + ' mm'],
    ['Total run', widthMm + ' mm'], ['Total rise', heightMm + ' mm']
  ];
  for (const [i, [name, value]] of fields.entries()) {
    const row = 175 + 55 * i;
    rect(g, bg, 1115, row - 18, 132, 36);
    label(name, 990, row, 17, fg, { ...ui, maxWidth: 112 });
    label(value, 1237, row, 17, fg, { ...mono, align: 'right', maxWidth: 113 });
  }
  rect(g, fade(fg, 0.16), 990, 447, 258, 1);
  label('Cut pattern', 990, 492, 17, fg, ui);
  label('Show dimensions', 990, 655, 17, fg, { ...ui, maxWidth: 180 });
  rect(g, guide, 1206, 645, 42, 21);
  dot(g, pane, 1237, 655, 8);
  decoy('section hatching', 990, 542, 256, 51, s => {
    for (let i = 0; i < 6; i++) {
      s.save();
      s.beginPath();
      s.rect(i * 44, 0, 35, 48);
      s.clip();
      rect(s, side, i * 44, 0, 35, 48);
      for (let j = -12; j < 12; j++) {
        const u = i * 44 + j * 7;
        line(s, fg, 1.5, [u, 0], [u + 9 * i, 48]);
      }
      s.restore();
    }
  });
  decoy('orientation cube', 72, 101, 80, 89, s => {
    const a = [40, 1], b = [79, 22], c = [79, 66], d = [40, 87], e = [1, 66], f = [1, 22], m = [40, 43];
    poly(s, side, a, b, c, d, e, f);
    poly(s, top, a, b, m, f);
    line(s, guide, 2, a, b, c, d, e, f, a);
    line(s, guide, 2, f, m, b);
    line(s, guide, 2, m, d);
  });
  label('Scale  1 : 20', 24, 692, 15, fg, mono);
}

// A natural history plate with a serif reading passage and fine leaflets.
function fern({ g, dark, colors, label, decoy }) {
  const paper = colors('#fcf6eb', '#1d2120'), ink = colors('#282c21', '#faf2df');
  const plate = colors('#e0e4ca', '#192f27'), fernInk = colors('#25503b', '#98c682');
  const copper = colors('#92452c', '#f6ad81'), stem = colors('#6b6434', '#ddd98c');
  rect(g, paper, 0, 0, W, H);
  rect(g, plate, 0, 0, 604, H);
  const spine = t => [168 + 157 * t + 117 * t * t, 658 - 602 * t + 13 * Math.sin(t * TAU)];
  const stemPath = Array.from({ length: 101 }, (_, i) => spine(i / 100));
  const count = dark ? 20 : 17;
  for (let j = 0; j < count; j++) {
    const t = 0.12 + j * 0.86 / count;
    const [u, v] = spine(t);
    for (const side of [-1, 1]) {
      const len = (side === 1 ? 246 : 181) * Math.pow(Math.sin((0.15 + t * 0.82) * Math.PI), 0.75);
      g.save();
      g.translate(u, v + side * 4);
      g.rotate(side === 1 ? 0.05 - t * 0.6 : -2.58 + t * 0.72);
      const pinna = q => [q * len, -side * 0.11 * len * Math.sin(q * Math.PI)];
      for (let i = 0; i < 16; i++) {
        const q = i / 16;
        const [a, b] = pinna(q);
        const size = 0.1 * len * (1 - 0.6 * q) + 4;
        for (const dir of [-1, 1]) {
          g.beginPath();
          g.moveTo(a, b);
          g.quadraticCurveTo(a + 0.18 * size, b + dir * 0.62 * size, a + size, b + dir * size * 0.80);
          g.quadraticCurveTo(a + size * 0.69, b + dir * size * 0.13, a, b);
          g.fillStyle = fade(fernInk, 0.73 + (i + j) % 3 * 0.11);
          g.fill();
        }
      }
      line(g, fernInk, 1.45, ...Array.from({ length: 21 }, (_, i) => pinna(i / 20)));
      g.restore();
    }
  }
  line(g, stem, 3.5, ...stemPath);
  decoy('calibration strip', 350, 665, 202, 19, s => {
    for (let i = 0; i < 10; i++) {
      rect(s, fade(fernInk, (10 - i) / 10), i * 20, 0, 19, 18);
    }
  });
  label('Botánica de campo', 669, 74, 20, copper, { ...book, style: 'italic' });
  label('El helecho', 664, 161, 68, ink, { ...book, maxWidth: 540 });
  label('Una hoja dividida', 668, 232, 31, ink, { ...book, style: 'italic' });
  rect(g, copper, 668, 285, 529, 2);
  const passage = [
    'Sigue el eje central desde la base.',
    'Cada rama lateral es una pinna.',
    'Las divisiones más pequeñas se',
    'llaman pínnulas.'
  ];
  for (const [i, value] of passage.entries()) {
    label(value, 668, 340 + i * 41, 27, ink, { ...book, maxWidth: 531 });
  }
  label('Busca las esporas en el envés.', 667, 566, 25, copper,
    { ...book, style: 'italic', maxWidth: 531 });
  label('Cuaderno de observación', 669, 669, 17, ink, ui);
  label(dark ? '37' : '36', 1200, 668, 21, ink, { ...book, align: 'right' });
  decoy('seed print', 1004, 647, 96, 48, s => {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 4; j++) {
        const u = 4 + 12 * i + (j % 2) * 4, v = 5 + 12 * j;
        ring(s, copper, u, v, 3, 1.6);
        dot(s, copper, u, v, 1.3);
      }
    }
  });
}

// A geometry slide. The two ray directions use the printed angle to the normal.
function optics({ g, dark, colors, label, decoy }) {
  const bg = colors('#fffaf4', '#151523'), fg = colors('#27233b', '#fbf7f7');
  const incoming = colors('#be392c', '#ff9482'), outgoing = colors('#4d42aa', '#b6b2ff');
  const mirror = colors('#d4dbe7', '#363b54');
  rect(g, bg, 0, 0, W, H);
  const theta = dark ? 41 : 52;
  const angle = theta * TAU / 360, cx = 640, cy = 473;
  const point = (side, distance) => [cx + side * Math.sin(angle) * distance, cy - Math.cos(angle) * distance];
  label('Why does a ray bounce at the same angle?', 640, 58, 39, fg,
    { ...center, ...ui, style: 'bold', maxWidth: 1140 });
  rect(g, mirror, 96, cy, 1088, 55);
  rect(g, fg, 96, cy, 1088, 3);
  g.setLineDash([8, 8]);
  line(g, fade(fg, 0.68), 2, [cx, 153], [cx, cy]);
  g.setLineDash([]);
  label('Normal', cx, 125, 20, fg, center);
  for (const side of [-1, 1]) {
    const color = side < 0 ? incoming : outgoing;
    const [x, y] = point(side, 385);
    const [a, b] = point(side, 255);
    const [u, v] = point(side, 255 - side * 19);
    line(g, color, 4, [cx, cy], [x, y]);
    const du = 8 * Math.cos(angle), dv = 8 * Math.sin(angle) * side;
    poly(g, color, [a, b], [u + du, v + dv], [u - du, v - dv]);
    label(side < 0 ? 'Incident ray' : 'Reflected ray', x + side * 15, y - 22, 20, color, center);
    const q = -Math.PI / 2;
    ring(g, color, cx, cy, 92, 2.4, q + Math.min(0, side * angle), q + Math.max(0, side * angle));
    label(theta + '°', cx + side * Math.sin(angle / 2) * 143, cy - Math.cos(angle / 2) * 143,
      25, color, { ...center, ...book, style: 'bold' });
  }
  dot(g, fg, cx, cy, 6);
  label('Plane mirror', 640, 502, 20, fg, center);
  label('θᵢ = θᵣ', 640, 588, 42, fg, { ...center, ...book, style: 'italic' });
  label('Both angles are measured from the normal.', 640, 668, 26, fg, { ...center, ...ui });
  decoy('mirror backing', 113, 484, 213, 36, s => {
    for (let i = 0; i < 16; i++) line(s, fg, 2, [12 * i, 34], [12 * i + 29, 2]);
  });
  decoy('diffraction stripes', 1000, 565, 199, 48, s => {
    for (let i = 0; i < 33; i++) {
      const r = (1 + Math.cos(i * 0.97)) / 2;
      rect(s, fade(outgoing, 0.2 + r * 0.8), 6 * i, 2, 2 + 3 * r, 42);
    }
  });
}

const scenes = { waveform, coast, notebook, drafting, fern, optics };
const manifest = {
  version: 1, width: W, height: H,
  scope: 'Synthetic classroom stills for text localization and false alarms on sampled graphics.',
  limits: 'Related variants share artwork. No camera footage, motion, compression, OCR or human testing.',
  coordinates: 'Top-left origin. Pixel boxes [x,x+w) by [y,y+h) enclose nonzero alpha before compositing.',
  labels: 'Each label is one text run. Angled labels have axis-aligned boxes. px is the em size.',
  decoys: 'Sampled graphics only. Each box is separated from every label by at least ' + minClearance + ' pixels on one axis.',
  variants: 'Each blank has identical artwork without text. Small scales type to about 58%. Muted uses regular type at 43% opacity.',
  renderer: {
    canvas: canvasVersion, node: process.version, platform: process.platform, arch: process.arch, fonts,
    note: 'System fonts may substitute. Regenerate boxes with the images. Compare PNG hashes for exact replication.'
  },
  frames: []
};

function frameId(index) {
  return 'holdout-' + String(index).padStart(2, '0');
}

for (const [scene, draw] of Object.entries(scenes)) {
  for (const theme of ['light', 'dark']) {
    const pairedBlank = frameId(manifest.frames.length + variants.length);
    for (const variant of variants) {
      const id = frameId(manifest.frames.length + 1), file = id + '.png';
      const { canvas, text, decoys } = paintFrame(draw, theme, variant);
      const png = canvas.toBuffer('image/png');
      const sha256 = createHash('sha256').update(png).digest('hex');
      writeFileSync(join(out, file), png);
      manifest.frames.push({ id, file, scene, theme, variant, pairedBlank, text, decoys, sha256 });
    }
  }
}
assert.equal(new Set(manifest.frames.map(f => f.sha256)).size, 48, 'Duplicate images');
writeFileSync(join(out, 'holdout.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Wrote ' + manifest.frames.length + ' synthetic frames and holdout.json.');
