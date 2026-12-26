// Black-box checks of placement decisions on synthetic lesson geometry.
// The text detector and the browser's measurement of a caption are upstream.
import assert from 'node:assert/strict'
import test from 'node:test'
import { plan } from '../docs/core/placement.js'

const rect = (x, y, w, h) => ({ x, y, w, h })
const sides = ['top', 'bottom']
const pins = ['auto', 'top', 'bottom', 'below']
const grid = (w = 16, h = 8) => ({ w, h, data: new Uint8Array(w * h) })
const cue = (i, overrides = {}) => ({
  start: i * 1500, end: (i + 1) * 1500, pin: 'auto', keep: [], map: grid(),
  boxes: { top: rect(1 / 8, 1 / 8, 3 / 4, 1 / 8), bottom: rect(1 / 8, 3 / 4, 3 / 4, 1 / 8) },
  ...overrides,
})

test('empty input and a clear lesson with no pins', () => {
  assert.deepEqual(plan([]), [])
  const rows = Array.from({ length: 64 }, (_, i) => cue(i))
  assert.deepEqual(plan(rows), rows.map(() => 'bottom'))
})

test('missing analysis and explicit below override neighboring decisions', () => {
  const rows = pins.map((pin, i) => cue(i, { pin, map: null }))
  rows.push(cue(4, { pin: 'top' }), cue(5, { pin: 'below' }), cue(6, { pin: 'bottom' }))
  assert.deepEqual(plan(rows), ['below', 'below', 'below', 'below', 'top', 'below', 'bottom'])
})

test('a short clear gap between equal pins does not cause a round trip', () => {
  const pattern = ['top', 'auto', 'top', 'bottom', 'auto', 'bottom']
  const rows = pattern.map((pin, i) => cue(i, { pin }))
  assert.deepEqual(plan(rows), ['top', 'top', 'top', 'bottom', 'bottom', 'bottom'])
})

test('a control touching only a sliver of the caption still wins over a pin', () => {
  const keep = [
    rect(0, 3 / 8, 1, 1 / 16), // irrelevant annotation
    rect(7 / 8 - 1 / 1024, 1 / 8, 1 / 16, 1 / 16),
    rect(1 / 16, 7 / 8 - 1 / 1024, 1 / 8, 1 / 16),
  ]
  for (const pin of pins) {
    assert.deepEqual(plan([cue(0, { pin, keep })]), ['below'])
    assert.deepEqual(plan([cue(0, { pin, keep: keep.slice().reverse() })]), ['below'])
  }
})

test('resizing can invalidate one pin, then both lanes, then restore the pin', () => {
  const controls = [rect(0.43, 0.61, 0.14, 0.07)]
  const row = cue(0, { pin: 'bottom', keep: controls })
  const original = structuredClone(row.boxes)
  assert.deepEqual(plan([row]), ['bottom'])
  row.boxes.bottom = rect(0.08, 0.60, 0.84, 0.36)
  assert.ok(['top', 'below'].includes(plan([row])[0]))
  row.boxes.top = rect(0.08, 0.04, 0.84, 0.41)
  assert.deepEqual(plan([row]), ['below'])
  row.boxes = original
  assert.deepEqual(plan([row]), ['bottom'])
})

test('frame bounds and the 40% height limit apply to each candidate separately', () => {
  const fits = { top: rect(0, 0, 1, 0.40), bottom: rect(0, 0.60, 1, 0.40) }
  for (const pin of sides) {
    assert.deepEqual(plan([cue(0, { boxes: fits, pin })]), [pin])
    const taller = rect(0, pin === 'top' ? 0 : 0.58, 1, 0.40001)
    const clipped = rect(0, pin === 'top' ? -1 / 1024 : 0.875 + 1 / 1024, 1, 0.125)
    for (const invalid of [taller, clipped]) {
      const boxes = { ...fits, [pin]: invalid }
      for (const preference of ['auto', pin]) {
        const [choice] = plan([cue(0, { boxes, pin: preference })])
        assert.ok(['below', ...sides.filter(s => s !== pin)].includes(choice))
      }
    }
  }
})

test('three full cells veto each side, including nonadjacent marks', () => {
  const map = grid()
  for (const y of [1, 6]) {
    for (const x of [2, 7, 13]) map.data[y * map.w + x] = 1
  }
  for (const pin of pins) assert.deepEqual(plan([cue(0, { map, pin })]), ['below'])
})

test('six half-covered cells reach the same veto as three full cells', () => {
  const boxes = { top: rect(1 / 8, 1 / 16, 3 / 4, 1 / 8), bottom: rect(1 / 8, 13 / 16, 3 / 4, 1 / 8) }
  const map = grid()
  for (const y of [1, 6]) map.data.fill(1, y * map.w + 5, y * map.w + 11)
  for (const pin of pins) assert.deepEqual(plan([cue(0, { boxes, map, pin })]), ['below'])

  // Each box still touches six marks, but now covers only 2.25 cell areas.
  boxes.top.y -= 1 / 64
  boxes.bottom.y += 1 / 64
  for (const pin of sides) assert.deepEqual(plan([cue(0, { boxes, map, pin })]), [pin])
})

// Use integer areas for the random cases. One image unit is 1024 ticks,
// and we scale each axis by its cell count so even odd grids have exact edges.
const unit = 1024
function permitted({ boxes, map, keep }, side) {
  if (!map) return false
  const { x, y, w, h } = boxes[side]
  if (h > 0.4 || x < 0 || y < 0 || x + w > 1 || y + h > 1) return false
  for (const k of keep) {
    if (x < k.x + k.w && k.x < x + w && y < k.y + k.h && k.y < y + h) return false
  }
  const left = x * unit * map.w
  const right = (x + w) * unit * map.w
  const up = y * unit * map.h
  const down = (y + h) * unit * map.h
  let covered = 0
  for (let i = 0; i < map.data.length; i++) {
    if (!map.data[i]) continue
    const u = (i % map.w) * unit
    const v = Math.floor(i / map.w) * unit
    const dx = Math.min(right, u + unit) - Math.max(left, u)
    const dy = Math.min(down, v + unit) - Math.max(up, v)
    if (dx > 0 && dy > 0) covered += dx * dy
  }
  return covered < 3 * unit * unit
}

function lesson(seed) {
  const draw = n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor(seed * n / 2 ** 32)
  }
  const ticks = (x, y, w, h) => rect(x / unit, y / unit, w / unit, h / unit)
  const candidate = bottom => {
    const w = 160 + draw(865)
    const h = 42 + draw(415)
    const inset = draw(122) - 12
    return ticks(draw(unit - w + 1), bottom ? unit - inset - h : inset, w, h)
  }
  return Array.from({ length: 32 }, (_, i) => {
    const boxes = { top: candidate(false), bottom: candidate(true) }
    const map = draw(16) ? grid(5 + draw(42), 5 + draw(25)) : null
    if (map) {
      const density = [0, 2, 6, 20, 50][draw(5)]
      for (let j = 0; j < map.data.length; j++) map.data[j] = Number(draw(100) < density)
    }
    const keep = Array.from({ length: draw(4) }, () => {
      const w = 1 + draw(256)
      const h = 1 + draw(168)
      return ticks(draw(unit - w + 1), draw(unit - h + 1), w, h)
    })
    return cue(i, { boxes, map, keep, pin: pins[draw(4)] })
  })
}

function reflect(row, vertical) {
  const flip = b => vertical ? { ...b, y: 1 - b.y - b.h } : { ...b, x: 1 - b.x - b.w }
  const { map, boxes } = row
  const copy = map && grid(map.w, map.h)
  if (map) {
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const dest = vertical ? (map.h - y - 1) * map.w + x : y * map.w + map.w - x - 1
        copy.data[dest] = map.data[y * map.w + x]
      }
    }
  }
  return {
    ...row, map: copy, keep: row.keep.map(flip),
    boxes: { top: flip(vertical ? boxes.bottom : boxes.top), bottom: flip(vertical ? boxes.top : boxes.bottom) },
    pin: vertical ? swap(row.pin) : row.pin,
  }
}

const swap = side => ({ top: 'bottom', bottom: 'top' })[side] ?? side

test('seeded lessons and their reflections respect safety and safe explicit pins', () => {
  for (let seed = 1; seed <= 64; seed++) {
    const rows = lesson(seed)
    const allowed = rows.map(row => sides.filter(side => permitted(row, side)))
    for (const mirror of ['none', 'horizontal', 'vertical']) {
      const vertical = mirror === 'vertical'
      const batch = mirror === 'none' ? rows : rows.map(row => reflect(row, vertical))
      const decisions = plan(structuredClone(batch))
      assert.ok(Array.isArray(decisions))
      assert.equal(decisions.length, batch.length)
      for (const [i, { pin }] of batch.entries()) {
        // A reflection swaps legality along the vertical axis. It need not
        // swap the planner's preference when multiple positions are legal.
        const safe = vertical ? allowed[i].map(swap) : allowed[i]
        const label = `seed ${seed}, row ${i}, ${mirror}, pin ${pin}, choice ${decisions[i]}`
        assert.ok([...safe, 'below'].includes(decisions[i]), label)
        if (pin === 'below' || (safe.length === 2 && pin !== 'auto')) {
          assert.equal(decisions[i], pin, label)
        }
      }
    }
  }
})
