// Standalone, synthetic diagnostic. No imports from the editor or its detector.
// node tests/drill.mjs <existing directory>    (optional FFMPEG executable path)
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { spawn } from 'node:child_process'
import { stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { once } from 'node:events'

const out = process.argv[2]
if (!out || !(await stat(out)).isDirectory()) throw Error('Expected an existing output directory.')
const width = 1280, height = 720, fps = 24, seconds = 4
const ink = '#1b3033', muted = '#4e6567', paper = '#faf9f3'
const green = '#006551', mint = '#c7e7d6', orange = '#fe7939'
const font = '"Segoe UI", "Arial", "DejaVu Sans", sans-serif'
const startX = 256, endX = 1024, cx = 640, cy = 360
const cues = [
  'Choose Curve to draw a leaf with two arcs.',
  'Connect the two squares, starting on the left.',
  'Set the handle offset to minus 288 pixels.',
  'Make a copy of the curve.',
  'Flip the copy across the center line.',
  'Drag the orange dot up to the dashed guide.',
  'Join both tips to close the shape.',
  'Pick Forest for the fill.',
  'Choose No stroke to remove the dark outline around the leaf.',
  'Export the leaf as an SVG so its edges stay sharp when you resize it.',
]
const rows = cues.map((text, i) => ({
  start: i * seconds * 1000, end: (i + 1) * seconds * 1000, text, targets: [],
}))
const stamp = ms => new Date(ms).toISOString().slice(11, 23)
const vtt = 'WEBVTT\n\n' + rows.map(r => stamp(r.start) + ' --> ' + stamp(r.end) + '\n' + r.text + '\n').join('\n')

function layer() {
  const c = createCanvas(width, height).getContext('2d')
  c.lineCap = c.lineJoin = 'round'
  return c
}
function rect(c, x, y, w, h, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function dot(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
function line(c, path, color, weight, dash = []) {
  c.save()
  c.setLineDash(dash)
  c.lineWidth = weight
  c.strokeStyle = color
  c.stroke(typeof path === 'string' ? new Path2D(path) : path)
  c.restore()
}
function type(c, value, x, y, size, color = ink, weight = 600, family = font) {
  c.font = weight + ' ' + size + 'px ' + family
  c.fillStyle = color
  c.textAlign = 'center'
  const metrics = c.measureText(value)
  c.fillText(value, x, Math.round(y + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2))
}

// Each lesson target is a separate transparent paint layer. Take the tight
// pixel bounds of exactly what is composited, including the button surface,
// excluding the grouped toolbar, instructions outside the target, and halos.
function mark(c, row, kind, paint) {
  const target = layer()
  paint(target)
  const pixels = target.getImageData(0, 0, width, height).data
  let x = width, y = height, right = -1, bottom = -1
  for (let i = 3; i < pixels.length; i += 4) {
    if (!pixels[i]) continue
    const u = (i >> 2) % width, v = Math.floor((i >> 2) / width)
    x = Math.min(x, u)
    right = Math.max(right, u)
    y = Math.min(y, v)
    bottom = Math.max(bottom, v)
  }
  if (right < x) throw Error('Empty target')
  row.targets.push({ x, y, w: right - x + 1, h: bottom - y + 1, kind })
  c.drawImage(target.canvas, 0, 0)
}

function interfaceLayer(i) {
  const c = layer(), row = rows[i]
  type(c, 'Leaf study', 126, 59, 34, ink, 700, 'Georgia, serif')
  type(c, 'Vector drawing', 126, 100, 21, muted, 500)
  type(c, 'Step ' + (i + 1) + ' of ' + rows.length, 1158, 62, 22, muted)
  rect(c, 1086, 94, 144, 5, 2, '#d2dfda')
  rect(c, 1086, 94, 144 * (i + 1) / rows.length, 5, 2, green)

  const tools = [
    'M-9 -13 L11 1 L1 3 L6 13 L0 16 L-4 5 L-11 11 Z',
    'M-14 11 Q-10 -15 13 -10 M-16 8 h5 v5 h-5 Z M10 -13 h6 v6 h-6 Z',
    'M-4 -12 h17 v17 h-17 Z M-9 -6 h-4 v19 h17 v-4',
    'M-14 1 L-2 -11 L10 1 L-2 13 Z M-6 -14 L-1 -9 M12 6 Q6 15 12 15 Q18 15 12 6',
    'M0 4 V-14 M-8 -6 L0 -14 L8 -6 M-13 3 V13 H13 V3',
  ]
  const selected = [1, 1, 1, 2, 2, 0, 1, 3, 3, 4][i]
  rect(c, 38, 212, 66, 296, 18, '#e4ebe5')
  tools.forEach((icon, j) => {
    c.save()
    c.translate(71, 248 + j * 56)
    if (j === selected) rect(c, -24, -24, 48, 48, 12, ink)
    line(c, icon, j === selected ? '#fff' : muted, 2.5)
    c.restore()
  })

  function label(value, y = 71) {
    mark(c, row, 'label', t => type(t, value, cx, y, 34, ink, 700))
  }
  function button(value, y, x = cx, swatch = false) {
    mark(c, row, 'control', t => {
      t.font = '600 29px ' + font
      const w = Math.ceil(t.measureText(value).width / 2) * 2 + (swatch ? 90 : 48)
      rect(t, x - w / 2, y - 30, w, 60, 11, swatch ? ink : green)
      if (swatch) {
        dot(t, x - w / 2 + 32, y, 16, '#fff')
        dot(t, x - w / 2 + 32, y, 13, green)
      }
      type(t, value, x + (swatch ? 21 : 0), y - 1, 29, '#fff')
    })
  }
  switch (i) {
    case 0:
      rect(c, 403, 608, 474, 80, 18, '#e1ebe6')
      type(c, 'Line', 483, 648, 26, muted)
      type(c, 'Pencil', 797, 648, 26, muted)
      button('Curve', 648)
      break
    case 1:
      label('Draw from left to right', 83)
      for (const x of [startX, endX]) mark(c, row, 'control', t => {
        rect(t, x - 14, cy - 14, 28, 28, 3, ink)
        rect(t, x - 9, cy - 9, 18, 18, 1, paper)
      })
      break
    case 2:
      label('Handle offset', 34)
      type(c, '−', 493, 637, 36, muted)
      type(c, '+', 787, 637, 36, muted)
      button('−288 px', 637)
      break
    case 3: button('Duplicate path', 657); break
    case 4: button('Flip vertically', 69); break
    case 5:
      // A visually small, wordless handle. It stays fixed until the next cut.
      line(c, 'M464 552 H816', muted, 3, [10, 9])
      line(c, 'M640 617 V567 M628 580 L640 567 L652 580', ink, 4)
      mark(c, row, 'manual', t => {
        dot(t, cx, 648, 15, ink)
        dot(t, cx, 648, 12, orange)
      })
      break
    case 6: label('2 open paths', 75); button('Join tips', 642); break
    case 7: button('Forest', 511, 938, true); break
    case 8: button('No stroke', 81); break
    case 9: label('leaf.svg', 531); button('Export SVG', 651); break
  }
  return c.canvas
}

const board = layer()
rect(board, 0, 0, width, height, 0, paper)
for (let x = 160; x <= 1120; x += 32) {
  for (let y = 136; y <= 584; y += 32) dot(board, x, y, 1.6, '#c8d4cd')
}
const arc = offset => 'M256 360 Q640 ' + (cy + offset) + ' 1024 360'
const leaf = lower => new Path2D(arc(-288) + ' Q640 ' + (cy + lower) + ' 256 360 Z')
const ease = x => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2

function draw(c, i, time) {
  const progress = ease((time - 0.7) / 1.9)
  if (i === 0) {
    c.fillStyle = mint
    c.fill(leaf(192))
    line(c, leaf(192), green, 4, [12, 9])
    return
  }
  if (i < 7) line(c, 'M170 360 H1110', '#9cafa7', 2, [9, 8])
  if (i === 1) {
    line(c, 'M256 360 H' + (startX + progress * (endX - startX)), green, 6)
    dot(c, startX + progress * (endX - startX), cy, 9, orange)
    return
  }
  if (i === 2 || i === 5) {
    const y = i === 2 ? cy - 288 * progress : 648
    line(c, 'M256 360 L640 ' + y + ' L1024 360', '#748c85', 2.5)
    if (i === 2) dot(c, cx, y, 10, green)
    else dot(c, cx, y, 23 + 4 * Math.sin(time * Math.PI), '#fee0c7')
  }
  if (i < 7) {
    line(c, arc(i === 2 ? -288 * progress : -288), green, 6)
    if (i === 3) line(c, arc(-288 + 56 * Math.sin(Math.PI * ease((time - 0.4) / 3.6))), ink, 4, [10, 8])
    if (i > 3) line(c, arc(i === 4 ? -288 + 576 * progress : i === 5 ? 288 : 192), ink, 6)
    for (const x of [startX, endX]) {
      dot(c, x, cy, 10, ink)
      dot(c, x, cy, 6, i === 6 ? orange : paper)
    }
    return
  }
  const shape = leaf(192)
  c.save()
  c.globalAlpha = i === 7 ? progress : 1
  c.fillStyle = green
  c.fill(shape)
  c.restore()
  if (i === 7 || (i === 8 && progress < 1)) line(c, shape, ink, i === 7 ? 7 : 7 * (1 - progress))
}

async function* frames() {
  const c = layer()
  for (let i = 0; i < rows.length; i++) {
    const controls = interfaceLayer(i)
    for (let n = 0; n < fps * seconds; n++) {
      c.drawImage(board.canvas, 0, 0)
      draw(c, i, n / fps)
      c.drawImage(controls, 0, 0)
      yield Buffer.from(c.canvas.data())
    }
  }
}

const encoder = spawn(process.env.FFMPEG || 'ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba',
  '-video_size', width + 'x' + height, '-framerate', String(fps), '-i', 'pipe:0',
  '-an', '-c:v', 'libx264', '-threads', '3', '-preset', 'veryfast', '-crf', '15',
  '-pix_fmt', 'yuv420p', '-g', String(fps * seconds), '-movflags', '+faststart',
  '-metadata', 'title=Synthetic vector drawing exercise', join(out, 'drill.mp4'),
], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true })
const [[code]] = await Promise.all([once(encoder, 'close'), pipeline(frames(), encoder.stdin)])
if (code !== 0) throw Error('ffmpeg failed with code ' + code)
await writeFile(join(out, 'drill.vtt'), vtt)
await writeFile(join(out, 'drill.json'), JSON.stringify({ width, height, rows }, null, 2) + '\n')
