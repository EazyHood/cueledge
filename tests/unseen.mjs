/**
 * A second, hand-authored classroom challenge set.
 * Usage: node tests/unseen.mjs <existing-directory>
 *
 * This script has no model or training dependencies. It renders a background
 * once per scene and theme, then adds three sets of labels to copies of it.
 * The reference is the exact bounding box of every changed RGB pixel for a
 * run or graphic. Coordinates start at the top left and use half-open edges.
 * Keep this set out of parameter selection and training.
 */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const folder = process.argv[2];
assert(folder && statSync(folder).isDirectory(), 'Expected an existing output directory');
const batch = 'unseen-v1';
const indexPath = join(folder, 'holdout.json');
if (existsSync(indexPath)) {
  assert.equal(JSON.parse(readFileSync(indexPath)).batch, batch, 'Keep the two sets in separate folders');
}
const rasterizer = createRequire(import.meta.url)('@napi-rs/canvas/package.json').version;
assert.equal(rasterizer, '1.1.1');

const width = 1280, height = 720, turn = 2 * Math.PI;
function installed(...choices) {
  const family = choices.find(f => GlobalFonts.has(f));
  assert(family, 'Please install a system font from ' + choices.join(', '));
  return family;
}
const faces = {
  humanist: installed('Trebuchet MS', 'Optima', 'DejaVu Sans', 'Liberation Sans', 'Noto Sans', 'Arial'),
  interface: installed('Tahoma', 'Geneva', 'Liberation Sans', 'DejaVu Sans', 'Noto Sans', 'Arial'),
  slab: installed('Cambria', 'Baskerville', 'Liberation Serif', 'DejaVu Serif', 'Noto Serif', 'Times'),
  fixed: installed('Courier New', 'Courier', 'Liberation Mono', 'DejaVu Sans Mono', 'Noto Sans Mono'),
  display: installed('Palatino Linotype', 'Palatino', 'DejaVu Serif', 'Liberation Serif', 'Noto Serif', 'Times')
};

const variants = {
  regular: { scale: 1, opacity: 1 },
  small: { scale: 0.69, opacity: 1 },
  muted: { scale: 1, opacity: 0.52 },
  blank: null
};

function block(c, x, y, w, h, fill) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}
function stroke(c, points, color, thickness = 1) {
  c.strokeStyle = color;
  c.lineWidth = thickness;
  c.beginPath();
  for (const point of points) c.lineTo(...point);
  c.stroke();
}
function shape(c, points, color) {
  c.fillStyle = color;
  c.beginPath();
  for (const point of points) c.lineTo(...point);
  c.closePath();
  c.fill();
}
function oval(c, x, y, rx, ry, fill, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, turn);
  c.fillStyle = fill;
  c.fill();
}
function arc(c, x, y, r, color, thickness, a = 0, b = turn) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.strokeStyle = color;
  c.lineWidth = thickness;
  c.stroke();
}
function circle(c, x, y, r, color) {
  oval(c, x, y, r, r, color);
}
function sequence(count, fn) {
  return Array.from({ length: count }, (_, i) => fn(i));
}
function separation(a, b) {
  return Math.max(b.x - a.x - a.w, a.x - b.x - b.w, b.y - a.y - a.h, a.y - b.y - b.h);
}
function snapshot(c, x = 0, y = 0, w = width, h = height) {
  const pixels = c.getImageData(x, y, w, h).data;
  return new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length / 4);
}

// Measure on the final opaque backdrop. Comparing pixel words avoids counting
// samples erased by 8-bit compositing. The scan window never pads a reference.
function changes(c, paint, region = [0, 0, width, height]) {
  const [x, y, w, h] = region;
  const a = snapshot(c, x, y, w, h);
  c.save();
  paint(c);
  c.restore();
  const b = snapshot(c, x, y, w, h);
  let x0 = w, x1 = -1, y0 = h, y1 = -1, changed = 0;
  for (let k = 0; k < a.length; k++) {
    if (a[k] === b[k]) continue;
    const i = k % w, j = Math.floor(k / w);
    x0 = Math.min(x0, i);
    x1 = Math.max(x1, i);
    y0 = Math.min(y0, j);
    y1 = Math.max(y1, j);
    changed++;
  }
  assert(changed > 0, 'Invisible annotation');
  assert(x0 > 0 && y0 > 0 && x1 < w - 1 && y1 < h - 1, 'Clipped annotation');
  return { x: x + x0, y: y + y0, w: x1 - x0 + 1, h: y1 - y0 + 1, changed };
}

function typeset(c, entry, variant) {
  const { label, x, y, size, color, face = 'humanist', align = 'left',
    style = 'normal', degrees = 0, fit = width } = entry;
  let px = Math.max(9, Math.round(size * variant.scale));
  let length;
  for (;;) {
    c.font = style + ' ' + px + 'px "' + faces[face] + '"';
    length = c.measureText(label).width;
    if (length <= fit) break;
    assert(px > 9, 'Unable to fit ' + label);
    px--;
  }
  const direction = degrees * turn / 360;
  const shift = ({ left: 1, center: 0, right: -1 })[align] * length / 2;
  const cx = x + shift * Math.cos(direction), cy = y + shift * Math.sin(direction);
  const reachX = Math.abs(Math.cos(direction) * length) * 0.5 + 2 * px;
  const reachY = Math.abs(Math.sin(direction) * length) * 0.5 + 2 * px;
  const x0 = Math.max(0, Math.floor(cx - reachX)), x1 = Math.min(width, Math.ceil(cx + reachX));
  const y0 = Math.max(0, Math.floor(cy - reachY)), y1 = Math.min(height, Math.ceil(cy + reachY));
  const bounds = changes(c, pen => {
    pen.globalAlpha = variant.opacity;
    pen.translate(cx, cy);
    pen.rotate(direction);
    pen.textAlign = 'center';
    pen.fillStyle = color;
    pen.fillText(label, 0, px * 0.35);
  }, [x0, y0, x1 - x0, y1 - y0]);
  return { ...bounds, label, px, face, degrees };
}

const mid = { align: 'center' }, end = { align: 'right' };
const bold = { style: 'bold' }, italic = { style: 'italic' };
const fixed = { face: 'fixed' }, ui = { face: 'interface' };
const display = { face: 'display' }, slab = { face: 'slab' };

// A fictional room allocation sheet with a live subtraction in the formula bar.
function worksheet({ c, ink, bg, color, night, text, graphic }) {
  const bar = color('#e8efec', '#20383c'), grid = color('#c5d3cd', '#41555b');
  const teal = color('#126647', '#8be3bc'), selection = color('#d4eddf', '#193e37');
  const rows = night
    ? [['Studio', 'Ink drawing', 24, 19], ['Forum', 'City walks', 110, 96], ['West', 'Print lab', 38, 33],
      ['Loft', 'Bookbinding', 16, 11], ['Stage', 'Storytelling', 92, 54], ['Deck', 'Shadow play', 48, 27]]
    : [['Gallery', 'Zine making', 28, 13], ['Courtyard', 'Woodcuts', 66, 47], ['Atelier', 'Linocut', 26, 15],
      ['Workshop', 'Typesetting', 34, 25], ['Lobby', 'Lettering', 52, 34], ['Annex', 'Charcoal', 44, 32]];
  const columns = [56, 283, 606, 815, 1025, 1279];
  const capacity = rows.reduce((sum, r) => sum + r[2], 0);
  const booked = rows.reduce((sum, r) => sum + r[3], 0);
  block(c, 0, 0, width, 67, bar);
  block(c, 0, 123, width, 43, bar);
  block(c, 0, 164, 56, 431, bar);
  block(c, 56, 166, 1224, 51, selection);
  block(c, 1025, 490, 253, 54, selection);
  block(c, 0, 655, width, 65, bar);
  text(night ? 'Evening workshops' : 'Open studio day', 23, 32, 25, ink, { ...bold, ...ui });
  text('Saved locally', 392, 33, 15, teal, ui);
  text('E7', 39, 96, 18, ink, fixed);
  block(c, 120, 78, 1, 35, grid);
  text('fx', 141, 95, 20, teal, { ...display, ...italic });
  text('= C7 - D7', 197, 95, 21, ink, fixed);
  for (let i = 0; i < columns.length; i++) {
    block(c, columns[i], 123, 1, 473, grid);
    if (i === columns.length - 1) continue;
    text('ABCDE'[i], (columns[i] + columns[i + 1]) / 2, 144, 17, ink, { ...mid, ...ui });
    text(['Room', 'Class', 'Capacity', 'Booked', 'Seats left'][i], columns[i] + 16, 191, 19, teal,
      { ...bold, ...ui });
  }
  for (let i = 0; i < 9; i++) {
    block(c, 0, 166 + i * 54, width, 1, grid);
    if (i < 8) text(String(i + 1), 27, 193 + i * 54, 16, ink, { ...mid, ...ui });
  }
  for (const [i, row] of rows.entries()) {
    const [room, title, seats, filled] = row, y = 247 + i * 54;
    text(room, 72, y, 19, ink, ui);
    text(title, 299, y, 19, ink, ui);
    for (const [j, value] of [seats, filled, seats - filled].entries()) {
      text(String(value), columns[j + 3] - 20, y, 20, j === 2 ? teal : ink, { ...end, ...fixed });
    }
  }
  stroke(c, [[1026, 491], [1277, 491], [1277, 543], [1026, 543], [1026, 491]], teal, 2);
  block(c, 1271, 537, 8, 8, teal);
  text('Total', 72, 571, 20, ink, bold);
  for (const [j, value] of [capacity, booked, capacity - booked].entries()) {
    text(String(value), columns[j + 3] - 20, 571, 21, ink, { ...fixed, ...bold, ...end });
  }
  text('Attendance', 81, 687, 17, teal, { ...ui, ...bold });
  text('Supplies', 250, 687, 17, ink, ui);
  text('Booked seats', 759, 687, 16, ink, ui);
  text(Math.round(100 * booked / capacity) + '%', 1195, 687, 17, ink, end);
  graphic('format swatches', p => {
    const swatches = ['#9fa8db', '#74b3d3', '#58a897', '#b6b965', '#e9ad66', '#d46f64'];
    swatches.forEach((tone, i) => block(p, 720 + 34 * i, 22, 26, 24, tone));
  });
  graphic('horizontal alignment icons', p => {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 4; j++) {
        const w = [23, 16, 23, 12][j];
        block(p, 1107 + 48 * i + (23 - w) * i / 2, 23 + j * 6, w, 2, ink);
      }
    }
  });
  graphic('occupancy segments', p => {
    for (let i = 0; i < 25; i++) {
      block(p, 932 + 7 * i, 676, 5, 22, i < Math.round(booked / capacity * 25) ? teal : grid);
    }
  });
  graphic('worksheet arrows', p => {
    for (let i = 0; i < 4; i++) {
      const x = 455 + i * 29;
      const d = i < 2 ? -7 : 7;
      shape(p, [[x - d, 681], [x + d, 688], [x - d, 695]], ink);
      if (i === 0 || i === 3) block(p, x + d * 1.4, 681, 2, 14, ink);
    }
  });
}

// An interlacing diagram and an actual over-under draft generated from it.
function weave({ c, ink, bg, color, night, text, graphic }) {
  const blue = color('#1b4984', '#7da9ec'), red = color('#bd4d31', '#ffa07f');
  const warp = color('#efbe76', '#f0b26c'), cool = color('#254269', '#245589');
  const field = color('#f0e6d6', '#302c35');
  const repeat = night ? 3 : 4;
  block(c, 0, 0, 695, height, field);
  text('Ligamentos', 52, 71, 48, ink, { ...display, ...bold });
  text(night ? 'Sarga de tres' : 'Sarga de cuatro', 746, 73, 40, ink, display);
  text('El hilo vertical pasa por encima', 749, 158, 24, ink, slab);
  text('una vez cada ' + repeat + ' cruces.', 749, 195, 24, ink, slab);
  text('Urdimbre', 770, 292, 18, blue, { ...ui, ...bold });
  text('Trama', 1030, 292, 18, red, { ...ui, ...bold });
  text('Pasada', 754, 442, 21, ink, bold);
  for (let i = 0; i < repeat; i++) text(String(i + 1), 935 + i * 75, 442, 19, ink, { ...fixed, ...mid });
  text('Cambia el punto de cruce', 746, 552, 25, ink, { ...slab, ...italic });
  text('una columna en cada pasada.', 746, 590, 25, ink, { ...slab, ...italic });
  text('Muestra ampliada', 54, 666, 19, ink);
  text('40 hilos', 625, 666, 18, ink, end);
  text('Curso de tejido', 1227, 673, 17, ink, { ...end, ...display });
  graphic('woven twill', p => {
    for (let i = 0; i < 40; i++) {
      for (let j = 0; j < 28; j++) {
        const x = 53 + i * 14.4, y = 149 + j * 13;
        const up = (j + i) % repeat === 0;
        block(p, x, y, 14.6, 13.3, cool);
        block(p, x + 1, y, 11.7, 13.2, warp);
        if (!up) block(p, x - 0.3, y + 1, 14.7, 11.3, cool);
        block(p, x + (up ? 3 : 0), y + (up ? 0 : 3), up ? 2 : 14.4, up ? 13 : 2, '#ffffff49');
        block(p, x + (up ? 11 : 0), y + (up ? 0 : 10), up ? 2 : 14.4, up ? 13 : 2, '#14193154');
      }
    }
  });
  graphic('knotted fringe', p => {
    for (let i = 0; i < 40; i++) {
      const x = 60 + 14.4 * i, knot = x + (i % 2 ? -7 : 7);
      stroke(p, [[x, 517], [knot, 540], [x + Math.sin(i) * 6, 594 + 15 * Math.sin(i * 2)]], warp, 6);
      stroke(p, [[x - 2, 516], [knot - 2, 543], [x - 2, 590]], '#41352f50', 1);
      oval(p, knot, 539, 6, 9, cool);
    }
  });
  graphic('parallel warp threads', p => {
    for (let i = 0; i < 9; i++) {
      const x = 771 + i * 17;
      stroke(p, [[x, 338], [x + 2, 368], [x, 396]], blue, 5);
    }
  });
  graphic('weft crossings', p => {
    for (let i = 0; i < 4; i++) {
      const y = 343 + i * 16;
      stroke(p, sequence(128, k => [1029 + 1.36 * k, y + 4 * Math.sin(k / 6 + i * 1.4)]), red, 4);
    }
  });
}

// An invented sky atlas. Place names and paths are schematic.
function sky({ c, ink, bg, color, night, text, graphic }) {
  const field = color('#e5e7f5', '#171630'), thread = color('#5467a4', '#8186d2');
  const gold = color('#905014', '#f6cb8c');
  block(c, 0, 0, width, height, field);
  const cx = 451, cy = 359, radius = 318;
  circle(c, cx, cy, radius, bg);
  for (let i = 1; i <= 5; i++) arc(c, cx, cy, i * radius / 5, thread + '48', 1);
  for (let i = 0; i < 12; i++) {
    const a = turn * i / 12;
    const polar = r => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    stroke(c, [polar(0), polar(radius)], thread + '4d');
    const [x, y] = polar(radius + 24);
    text(((i + 3) % 12 * 2) + 'h', x, y, 17, ink, { ...fixed, ...mid });
  }
  for (let i = 1; i < 245; i++) {
    const a = i * 2.392 + (night ? 0.6 : 0);
    const r = Math.sqrt(i / 245) * 310;
    circle(c, cx + r * Math.cos(a), cy + r * Math.sin(a), 0.55 + i % 4 * 0.38, thread + 'af');
  }
  const nodes = night
    ? [[253, 290], [381, 325], [481, 243], [601, 273], [532, 436], [339, 478]]
    : [[246, 302], [352, 353], [431, 203], [576, 241], [551, 412], [389, 502]];
  stroke(c, [...nodes, nodes[0]], thread, 2);
  const names = night ? ['Kelu', 'Bira', 'Sarin', 'Nemi', 'Ilio', 'Orun'] : ['Taro', 'Isla', 'Rela', 'Aven', 'Mare', 'Lume'];
  nodes.forEach(([x, y], i) => {
    circle(c, x, y, 7, gold);
    arc(c, x, y, 11, gold, 1);
    text(names[i], x, y + (i < 4 && i !== 1 ? -29 : 32), 20, ink, { ...mid, ...italic, ...display });
  });
  text('Time along the arc', 245, 177, 18, thread, { ...mid, degrees: -31 });
  text(night ? 'The Lantern' : 'The Anvil', 861, 96, 45, ink, { ...display, fit: 373 });
  text('Practice chart', 864, 149, 21, gold, { ...slab, ...italic });
  text('Start at ' + names[0] + '.', 861, 308, 24, ink, slab);
  text('Follow the six points', 861, 350, 24, ink, slab);
  text('back to the first star.', 861, 388, 24, ink, slab);
  text('Apparent brightness', 864, 473, 18, ink);
  text('Bright', 864, 582, 16, ink);
  text('Faint', 1196, 582, 16, ink, end);
  text(night ? 'Plate 8B' : 'Plate 8A', 1214, 678, 17, ink, { ...fixed, ...end });
  graphic('phases of a moon', p => {
    for (let i = 0; i < 8; i++) {
      const x = 884 + i * 44, a = i * turn / 8;
      circle(p, x, 228, 15, thread);
      const lens = sequence(31, j => {
        const b = j * Math.PI / 30;
        return [x + 15 * Math.sin(b) * (i < 4 ? 1 : -1), 228 + 15 * Math.cos(b)];
      });
      const edge = lens.map(([u, v]) => [x + (u - x) * Math.cos(a), v]);
      shape(p, [...lens, ...edge.reverse()], gold);
    }
  });
  graphic('brightness keys', p => {
    for (let i = 0; i < 9; i++) {
      circle(p, 876 + 39 * i, 530, 10.6 - i, gold);
      arc(p, 876 + 39 * i, 530, 14 - i, gold, 1);
    }
  });
  graphic('star cluster', p => {
    for (let i = 0; i < 70; i++) {
      const a = 2.39 * i, r = Math.sqrt(i) * 4.5;
      circle(p, 657 + r * Math.cos(a), 488 + r * Math.sin(a), 1.2 + i % 4 * 0.5, ink);
    }
  });
}

// A timeline from a fictional lesson on motion paths.
function motion({ c, ink, bg, color, night, text, graphic }) {
  const panel = color('#e9edf0', '#2b2a39'), rule = color('#a5adb4', '#56566d');
  const blue = color('#325fbd', '#84aee9'), orange = color('#b53d1a', '#ffc37d');
  const scene = c.createLinearGradient(192, 70, 970, 448);
  scene.addColorStop(0, color('#d4e8f2', '#212c49'));
  scene.addColorStop(1, color('#f5dbb9', '#544267'));
  block(c, 0, 0, width, 52, panel);
  block(c, 184, 52, 778, 407, scene);
  block(c, 0, 459, width, 46, panel);
  block(c, 0, 505, 184, 215, panel);
  text(night ? 'Kite at dusk' : 'Kite in flight', 24, 25, 22, ink, bold);
  text('Motion paths', 255, 25, 16, ink, ui);
  text('Auto key', 1207, 25, 16, blue, { ...end, ...ui });
  text('Layers', 19, 90, 18, ink, bold);
  text('Kite', 43, 144, 17, blue, ui);
  text('Tail', 43, 186, 17, ink, ui);
  text('Sky', 43, 228, 17, ink, ui);
  text('Path controls', 997, 91, 22, ink, bold);
  text('Timing', 998, 143, 17, ink, ui);
  text(night ? 'Ease in' : 'Ease out', 1239, 143, 17, blue, { ...ui, ...end });
  text('Duration', 998, 345, 17, ink, ui);
  text('05:00', 1239, 345, 17, ink, { ...fixed, ...end });
  text('Rate', 998, 389, 17, ink, ui);
  text('24 fps', 1239, 389, 17, ink, { ...fixed, ...end });
  const t = night ? 0.42 : 0.62;
  const path = u => [243 + 654 * u, 356 - 166 * Math.sin(u * 4.2) - 144 * u];
  const [x, y] = path(t);
  for (let j = 0; j <= 64; j++) circle(c, ...path(j / 64), 2, blue);
  for (const u of [0, 1]) {
    const [a, b] = path(u);
    circle(c, a, b, 7, orange);
    arc(c, a, b, 10, bg, 2);
  }
  text('Start', 242, 392, 17, ink, mid);
  text('End', 897, 400, 17, ink, mid);
  text('Playhead', 21, 480, 16, ink, ui);
  text('00:0' + Math.floor(5 * t) + ':' + String(Math.round(120 * t) % 24).padStart(2, '0'), 198, 481, 16, blue, fixed);
  for (let i = 0; i < 6; i++) {
    const u = 211 + 201 * i;
    block(c, u, 505, 1, 210, rule);
    text(i + 's', u + 8, 525, 16, ink, fixed);
    for (let j = 1; i !== 5 && j < 12; j++) block(c, u + j * 201 / 12, 539, 1, 8, rule);
  }
  for (const [i, property] of ['Position', 'Rotation', 'Scale'].entries()) {
    const y = 573 + i * 54;
    block(c, 0, y - 25, width, 1, rule);
    text(property, 31, y, 17, ink, ui);
    block(c, 211, y - 13, 1005, 26, i % 2 ? orange + '2e' : blue + '2a');
  }
  const head = 211 + t * 1005;
  block(c, head, 543, 2, 172, orange);
  shape(c, [[head - 6, 539], [head + 8, 539], [head + 1, 551]], orange);
  graphic('folded kite', p => {
    const a = [x, y - 53], b = [x + 55, y - 9], d = [x - 55, y - 9], bottom = [x - 14, y + 88];
    const m = [x - 4, y - 9];
    shape(p, [a, b, bottom, d], '#ae443a');
    shape(p, [d, a, m], '#ffc355');
    shape(p, [m, b, bottom], '#f8b149');
    shape(p, [a, b, m], '#ee7559');
    stroke(p, [a, bottom], '#5a392f', 2);
    stroke(p, [d, b], '#5a392f', 2);
    stroke(p, sequence(30, i => [bottom[0] - i * 3, bottom[1] + 1.8 * i + 9 * Math.sin(i * 0.4)]), '#94493f', 2);
  });
  graphic('easing curve', p => {
    stroke(p, [[1000, 187], [1000, 295], [1237, 295]], rule, 2);
    stroke(p, sequence(121, i => {
      const f = i / 120;
      return [1001 + 234 * f, 295 - 107 * (night ? f ** 3 : 1 - (1 - f) ** 3)];
    }), blue, 3);
    circle(p, 1001, 295, 5, orange);
    circle(p, 1235, 188, 5, orange);
  });
  graphic('transport controls', p => {
    for (const [x, dir] of [[505, -1], [549, -1], [599, 1], [648, 1], [691, 1]]) {
      shape(p, [[x - dir * 7, 473], [x - dir * 7, 489], [x + dir * 7, 481]], x === 599 ? blue : ink);
      if (x !== 599) block(p, x + (x === 505 || x === 691 ? dir : -dir) * 10, 473, 3, 16, ink);
    }
  });
  graphic('diamond keyframes', p => {
    for (let i = 0; i < 7; i++) {
      const x = 381 + 106 * i;
      shape(p, [[x, 674], [x + 8, 682], [x, 690], [x - 8, 682]], blue);
    }
  });
}

// Tactical tokens on a coaching board. All positions belong to a fictional drill.
function tactics({ c, ink, bg, color, night, text, graphic }) {
  const pitch = color('#bfe0c1', '#155344'), line = color('#437453', '#98c9ac');
  const team = color('#143c6e', '#ffe08a'), other = color('#a32f30', '#f68772');
  const token = color('#fefefe', '#1d2933');
  block(c, 0, 0, 909, height, pitch);
  for (let i = 0; i < 10; i += 2) block(c, 44 + 82 * i, 95, 82, 514, '#ffffff15');
  stroke(c, [[44, 95], [864, 95], [864, 609], [44, 609], [44, 95]], line, 3);
  stroke(c, [[454, 95], [454, 609]], line, 2);
  arc(c, 454, 352, 85, line, 3);
  circle(c, 454, 352, 4, line);
  for (const side of [-1, 1]) {
    const x = 454 + side * 410;
    for (const [d, reach] of [[128, 146], [53, 81]]) {
      stroke(c, [[x, 352 - reach], [x - side * d, 352 - reach], [x - side * d, 352 + reach], [x, 352 + reach]], line, 2);
    }
  }
  const shift = night ? -35 : 32;
  const points = [[105, 352], [253, 169], [259, 357 + shift], [262, 538],
    [399, 240 + shift], [407, 486], [548, 345 + shift], [642, 174], [653, 530], [733, 351]];
  const route = [points[1], points[4], points[6], points[7]];
  stroke(c, route, team, 3);
  for (const [i, [x, y]] of points.entries()) {
    circle(c, x, y, 24, team);
    text(String(i + (night ? 3 : 1)), x, y, 20, token, { ...bold, ...mid, ...ui });
  }
  const rivals = [[326, 313], [369, 132], [538, 176], [526, 472], [629, 267], [703, 420]];
  for (const [x, y] of rivals) {
    circle(c, x, y, 14, other);
    arc(c, x, y, 17, token, 2);
  }
  text(night ? 'Wide passing lane' : 'Find the overlap', 44, 47, 32, ink, bold);
  text('Half speed', 862, 48, 18, ink, end);
  text('Start on the left', 45, 670, 21, ink);
  text('Attack', 821, 668, 18, ink, end);
  text('Passing drill', 951, 70, 36, ink, { ...bold, fit: 285 });
  text('Sequence', 953, 151, 21, ink, bold);
  text(night ? '4 to 7 to 9 to 10' : '2 to 5 to 7 to 8', 952, 198, 22, ink, fixed);
  text('The last pass goes', 951, 350, 22, ink, slab);
  text('to the wide player.', 951, 385, 22, ink, slab);
  text('Equipment', 951, 487, 20, ink, bold);
  text('6 cones', 952, 644, 17, ink);
  text('1 ball', 1227, 644, 17, ink, end);
  graphic('goal net', p => {
    for (let i = 0; i < 7; i++) block(p, 865 + 6 * i, 299, 2, 106, line);
    for (let i = 0; i < 14; i++) block(p, 865, 299 + i * 8, 37, 2, line);
  });
  graphic('chalk chevrons', p => {
    for (let i = 0; i < 6; i++) {
      const u = 445 + 35 * i;
      stroke(p, [[u - 13, 653], [u, 668], [u - 13, 683]], team, 4);
    }
  });
  graphic('training cones', p => {
    for (let i = 0; i < 6; i++) {
      const x = 963 + i * 32;
      shape(p, [[x - 12, 593], [x - 2, 547], [x + 2, 547], [x + 12, 593]], other);
      block(p, x - 14, 592, 28, 5, other);
      block(p, x - 5, 564, 10, 5, bg);
    }
  });
  graphic('ball panels', p => {
    const cx = 1207, cy = 572;
    arc(p, cx, cy, 26, ink, 2);
    const pentagon = sequence(5, i => [cx + Math.sin(turn * i / 5) * 12, cy - Math.cos(turn * i / 5) * 12]);
    shape(p, pentagon, ink);
    for (const [x, y] of pentagon) stroke(p, [[x, y], [2.1 * x - 1.1 * cx, 2.1 * y - 1.1 * cy]], ink, 2);
  });
  graphic('route pegs', p => {
    stroke(p, [[967, 267], [1217, 267]], team, 2);
    for (let i = 0; i < 4; i++) {
      const x = 967 + i * 83;
      circle(p, x, 267, 13, team);
      circle(p, x, 267, 5, bg);
    }
  });
}

// A class on package hierarchy, with type set directly on the tilted pouch.
function packaging({ c, ink, bg, color, night, text, graphic }) {
  const clay = color('#a03e28', '#fb9565'), paper = color('#ffe4ba', '#f1daae');
  const pouch = night ? '#4e4833' : '#9d5336';
  const print = '#493025';
  const field = color('#ead5c1', '#2c2526');
  const angle = night ? -12 : 9, a = angle * turn / 360;
  const position = (x, y) => [343 + x * Math.cos(a) - y * Math.sin(a), 365 + x * Math.sin(a) + y * Math.cos(a)];
  const face = (v, x, y, size, options = {}) => {
    text(v, ...position(x, y), size, print, { ...mid, ...display, degrees: angle, ...options });
  };
  block(c, 0, 0, 681, height, field);
  oval(c, 355, 642, 245, 19, '#26171032');
  c.save();
  c.translate(343, 365);
  c.rotate(a);
  const tones = c.createLinearGradient(-178, 0, 183, 0);
  tones.addColorStop(0, '#423020');
  tones.addColorStop(0.1, pouch);
  tones.addColorStop(0.32, night ? '#66624b' : '#ba7254');
  tones.addColorStop(0.85, pouch);
  tones.addColorStop(1, '#423020');
  shape(c, [[-167, -266], [167, -266], [157, -146], [187, 202], [163, 264],
    [-163, 264], [-187, 202], [-157, -146]], tones);
  shape(c, [[-177, 227], [-155, 201], [160, 201], [177, 227], [163, 264], [-163, 264]], '#241c1266');
  block(c, -143, -174, 286, 345, paper);
  block(c, -103, -4, 206, 1.5, print);
  c.restore();
  face(night ? 'BOSQUE' : 'NARANJO', 0, -96, 38, { ...bold, fit: 232 });
  face('Café tostado', 0, -43, 21, italic);
  face(night ? 'Cacao y ciruela' : 'Miel y mandarina', 0, 48, 20, { ...bold, fit: 232 });
  face('Grano entero', 0, 88, 17, ui);
  face(night ? '340 g' : '250 g', 0, 135, 19, fixed);
  text('Jerarquía visual', 732, 83, 49, ink, { ...display, fit: 520 });
  text('¿Qué se lee primero?', 734, 148, 25, clay, { ...slab, ...italic });
  const steps = [
    ['Marca', night ? 'Bosque' : 'Naranjo'],
    ['Producto', 'Café tostado'],
    ['Peso neto', night ? '340 g' : '250 g']
  ];
  for (const [i, [title, value]] of steps.entries()) {
    const y = 255 + i * 65;
    block(c, 735, y - 32, 477, 1, ink + '40');
    text(title, 735, y, 21, ink, bold);
    text(value, 1212, y, 21, ink, { ...end, ...slab });
  }
  text('Prueba de color', 735, 478, 20, ink, ui);
  text('Compara las dos tintas sobre papel.', 735, 649, 21, ink, { ...slab, fit: 492 });
  graphic('heat seal', p => {
    p.translate(343, 365);
    p.rotate(a);
    for (let i = 0; i < 5; i++) block(p, -157, -256 + 5 * i, 314, 2, paper + '99');
  });
  graphic('coffee beans', p => {
    for (const [x, y, a] of [[62, 601, -0.65], [85, 642, 0.8], [121, 606, 0.2], [63, 665, 1.65]]) {
      p.save();
      p.translate(x, y);
      p.rotate(a);
      oval(p, 0, 0, 18, 11, print);
      stroke(p, [[-16, 2], [-4, 0], [3, -3], [17, 0]], paper, 1.8);
      p.restore();
    }
  });
  graphic('ink tint ladder', p => {
    for (let i = 0; i < 11; i++) {
      p.globalAlpha = 1 - i * 0.08;
      block(p, 736 + 43 * i, 537, 39, 28, clay);
      block(p, 736 + 43 * i, 565, 39, 28, ink);
    }
  });
}

// A proof of an invented museum bulletin. The thumbnail is a halftone drawing.
function bulletin({ c, ink, bg, color, night, text, graphic }) {
  const red = color('#9a233a', '#ff8d92'), paper = color('#fffdf3', '#22211e');
  block(c, 57, 24, 1166, 669, paper);
  block(c, 99, 125, 1084, 4, ink);
  block(c, 99, 131, 1084, 1, ink);
  text('The Paper Room', 97, 78, 54, ink, { ...display, ...bold });
  text(night ? 'Night edition' : 'Weekend edition', 1182, 65, 20, red, { ...end, ...slab, ...italic });
  text(night ? 'No. 24' : 'No. 23', 1182, 99, 16, ink, { ...end, ...fixed });
  text(night ? 'Lanterns after dark' : 'A second life for scraps', 99, 191, 44, ink,
    { ...bold, ...slab, fit: 641 });
  text('Inside the print workshop', 99, 246, 24, red, { ...display, ...italic });
  const article = night ? [
    ['When the doors close,', 'the courtyard begins', 'to glow. Paper lanterns', 'hang from thin wires', 'above the tables.'],
    ['Each lantern contains', 'a small lamp. Its folded', 'sides turn the light', 'into a pattern of wide', 'and narrow bands.']
  ] : [
    ['A shallow tray sits', 'beside the old press.', 'At the end of the day,', 'the printer fills it', 'with leftover paper.'],
    ['The smallest strips', 'become bookmarks.', 'Wider sheets return', 'to the press as covers', 'for pocket notebooks.']
  ];
  for (const [column, lines] of article.entries()) {
    for (const [i, line] of lines.entries()) text(line, 101 + column * 333, 318 + i * 35, 24, ink,
      { ...slab, fit: 293 });
  }
  block(c, 100, 514, 633, 1, red);
  text('Visit the studio', 100, 555, 26, ink, { ...slab, ...bold });
  text(night ? 'Friday evenings' : 'Saturday mornings', 101, 604, 20, ink, slab);
  text(night ? '18:00 to 21:00' : '09:00 to 12:00', 718, 604, 20, ink, { ...fixed, ...end });
  text('Admission is free.', 100, 651, 18, red, { ...slab, ...italic });
  text('The workshop entrance', 787, 554, 18, ink, { ...display, ...italic });
  text(night ? '8' : '7', 1180, 655, 18, ink, { ...end, ...fixed });
  graphic('facade halftone', p => {
    for (let i = 0; i < 60; i++) {
      for (let j = 0; j < 50; j++) {
        const roof = j >= 4 + Math.abs(i - 30) / 2 && j < 21;
        const wall = i > 4 && i < 56 && j >= 21 && j < 46;
        const door = i >= 25 && i <= 34 && j > 26 && j <= 46;
        const window = (i >= 9 && i < 18 || i > 41 && i <= 50) && j > 24 && j < 34;
        const radius = roof || door ? 3 : window ? 0.2 : wall ? 1.9 : j >= 46 ? 2.6 : 0.72;
        circle(p, 791 + 6.5 * i + 1.1 * (j % 2), 179 + 6.6 * j, radius, ink);
      }
    }
  });
  graphic('printer registration marks', p => {
    arc(p, 32, 352, 13, red, 1);
    arc(p, 32, 352, 8, ink, 1);
    stroke(p, [[12, 352], [52, 352]], ink);
    stroke(p, [[32, 332], [32, 372]], ink);
  });
  graphic('trim marks', p => {
    for (const y of [638, 658, 678]) {
      stroke(p, [[1234, y], [1257, y], [1257, y - 14]], ink, 1.5);
    }
  });
  graphic('printer targets', p => {
    for (let i = 0; i < 6; i++) {
      const x = 795 + i * 39;
      arc(p, x, 643, 11, red, 2);
      shape(p, [[x - 8, 643], [x, 635], [x + 8, 643], [x, 651]], i % 2 ? ink : red);
    }
  });
}

const layouts = { worksheet, weave, sky, motion, tactics, packaging, bulletin };
const frames = [];
const report = {
  version: 1, batch, width, height,
  scope: 'Synthetic paired stills for testing the spatial response to text and to distracting artwork.',
  limits: 'Related variants are dependent. This cannot measure OCR, human outcomes, real footage or temporal stability.',
  coordinates: 'Integer pixels, top-left origin, [x,x+w) by [y,y+h). Each box encloses all changed pixels from one drawing operation group.',
  labels: 'One run per label. px is the em size. Angled labels have axis-aligned boxes. changed counts changed pixels.',
  decoys: 'Selected graphics separated from text by at least 24 px on one axis. The same graphics recur in all variants.',
  variants,
  renderer: {
    canvas: rasterizer, node: process.version, platform: process.platform, arch: process.arch, fonts: faces,
    note: 'Local font substitutions can change rasterization. Use the paired manifest and check image hashes.'
  },
  frames
};
const idFor = n => 'holdout-' + String(n).padStart(2, '0');

function render(scene, layout, theme) {
  const night = theme === 'dark';
  const color = (light, dark) => night ? dark : light;
  const ink = color('#242738', '#f7f4f1'), bg = color('#fafaf7', '#181923');
  const base = createCanvas(width, height), c = base.getContext('2d');
  block(c, 0, 0, width, height, bg);
  const labels = [], art = [], decoys = [];
  layout({
    c, night, ink, bg, color,
    text: (label, x, y, size, color, options = {}) => labels.push({ label, x, y, size, color, ...options }),
    graphic: (kind, paint) => art.push({ kind, paint })
  });
  for (const { kind, paint } of art) {
    const box = changes(c, paint);
    assert(decoys.every(d => separation(d, box) >= 0), 'Overlapping controls: ' + kind);
    decoys.push({ ...box, kind });
  }

  const pairedBlank = idFor(frames.length + Object.keys(variants).length);
  const original = snapshot(c);
  for (const [variant, settings] of Object.entries(variants)) {
    const id = idFor(frames.length + 1), file = id + '.png';
    const image = createCanvas(width, height), ctx = image.getContext('2d');
    ctx.drawImage(base, 0, 0);
    const text = [];
    if (settings) {
      for (const entry of labels) {
        const box = typeset(ctx, entry, settings);
        for (const d of decoys) assert(separation(d, box) >= 24, 'Insufficient clearance: ' + d.kind + ' / ' + entry.label);
        for (const t of text) assert(separation(t, box) >= 0, 'Text collision: ' + t.label + ' / ' + entry.label);
        text.push(box);
      }
    }
    const rendered = snapshot(ctx);
    let difference = 0;
    for (let i = 0; i < original.length; i++) difference += Number(original[i] !== rendered[i]);
    assert.equal(difference, text.reduce((n, box) => n + box.changed, 0), 'Unexpected pixel changes');
    const png = image.toBuffer('image/png');
    const sha256 = createHash('sha256').update(png).digest('hex');
    writeFileSync(join(folder, file), png);
    frames.push({ id, file, scene, theme, variant, pairedBlank, text, decoys, sha256 });
  }
}

for (const [scene, layout] of Object.entries(layouts)) {
  for (const theme of ['light', 'dark']) render(scene, layout, theme);
}
assert.equal(new Set(frames.map(f => f.sha256)).size, frames.length);
assert(new Set(frames.map(f => f.scene)).size >= 6);
assert(new Set(frames.flatMap(f => f.decoys.map(d => d.kind))).size >= 20);
assert(new Set(frames.filter(f => f.variant === 'regular').flatMap(f => f.text.map(t => t.label))).size >= 200);
writeFileSync(indexPath, JSON.stringify(report, null, 2) + '\n');
console.log('Finished paired classroom challenge set.');
