import test from 'node:test'
import assert from 'node:assert/strict'
import { parseTrack, toVTT, toSRT } from '../docs/core/timing.js'

function checkBothFormats(source, expected) {
  const cues = parseTrack(source)
  assert.deepEqual(cues, expected)
  const vtt = toVTT(cues)
  const srt = toSRT(cues)
  assert.match(vtt, /^\uFEFF?WEBVTT(?:\r?\n|[ \t])/)
  assert.deepEqual(parseTrack(vtt), expected)
  assert.deepEqual(parseTrack(srt), expected)
  return { vtt, srt }
}

test('SRT preserves a numeric payload line, Spanish punctuation and absolute time across a minute', () => {
  const source = [
    '\uFEFF7', '00:00:59,999 --> 00:01:01,001', '¿En qué año nació?', '1998', '',
    '8', '00:01:03,050 --> 00:01:05,500', '¡Sí, en Bogotá! 🚌',
  ].join('\r\n')
  const { vtt, srt } = checkBothFormats(source, [
    { start: 59999, end: 61001, text: '¿En qué año nació?\n1998' },
    { start: 63050, end: 65500, text: '¡Sí, en Bogotá! 🚌' },
  ])
  assert.match(vtt, /^(?:00:)?00:59\.999[ \t]+-->[ \t]+(?:00:)?01:01\.001\r?$/m)
  assert.match(srt, /^00:00:59,999[ \t]+-->[ \t]+00:01:01,001\r?$/m)
})

test('WebVTT accepts a NOTEbook ID, touching cues and both valid timestamp lengths', () => {
  const source = [
    '\uFEFFWEBVTT', '', 'NOTEbook', '00:00.000 --> 00:02.003', 'Uno, dos…', '',
    '00:00:02.003 --> 00:00:04.067', '—¿Otra vez?', '—Sí.', '',
  ].join('\r\n')
  checkBothFormats(source, [
    { start: 0, end: 2003, text: 'Uno, dos…' },
    { start: 2003, end: 4067, text: '—¿Otra vez?\n—Sí.' },
  ])
})

test('Repeated words at different times survive both exports as distinct cues', () => {
  checkBothFormats('WEBVTT\n\n00:01.005 --> 00:02.001\n¡Ya!\n\n00:02.002 --> 00:03.000\n¡Ya!', [
    { start: 1005, end: 2001, text: '¡Ya!' },
    { start: 2002, end: 3000, text: '¡Ya!' },
  ])
})

test('Rejects a one-millisecond overlap', () => {
  assert.throws(() => parseTrack('WEBVTT\n\n00:00.000 --> 00:01.001\nA\n\n00:01.000 --> 00:02.000\nB'))
})

test('Rejects exactly coincident SRT cues even if their words match', () => {
  assert.throws(() => parseTrack('1\n00:00:01,000 --> 00:00:02,000\nA\n\n2\n00:00:01,000 --> 00:00:02,000\nA'))
})

test('Rejects disjoint cues presented in reverse order', () => {
  assert.throws(() => parseTrack('WEBVTT\n\n00:03.000 --> 00:04.000\nB\n\n00:01.000 --> 00:02.000\nA'))
})

test('Rejects a zero-duration cue', () => {
  assert.throws(() => parseTrack('1\n00:00:00,700 --> 00:00:00,700\n¡Alto!'))
})

test('Rejects a fourth fractional digit even between two valid cues', () => {
  const source = [
    '1', '00:00:01,000 --> 00:00:02,000', 'Primera', '',
    '2', '00:00:03,000 --> 00:00:04,0009', 'Segunda', '',
    '3', '00:00:05,000 --> 00:00:06,000', 'Tercera',
  ].join('\n')
  assert.throws(() => parseTrack(source))
})

test('Rejects seconds outside the clock range even when normalization would give a valid interval', () => {
  assert.throws(() => parseTrack('WEBVTT\n\n00:60.010 --> 01:01.500\nLluvia'))
})

test('Rejects a second timestamp line embedded in the payload after a missing separator', () => {
  assert.throws(() => parseTrack('WEBVTT\n\n00:00.000 --> 00:01.000\nHola\n00:02.000 --> 00:03.000\nAdiós'))
})

test('Rejects positioning on a later cue instead of silently dropping it', () => {
  assert.throws(() => parseTrack('WEBVTT\n\n00:01.000 --> 00:02.000\nAbajo\n\n00:03.000 --> 00:04.000 line:10%\nArriba'))
})

test('Rejects a voice annotation whose speaker would otherwise be lost', () => {
  assert.throws(() => parseTrack('WEBVTT\n\n00:01.000 --> 00:02.500\n<v Luz>¿Vienes?</v>'))
})
