// Regressions from the independent timing and placement reviewers.
import test from 'node:test'
import assert from 'node:assert/strict'
import {plan} from '../docs/core/placement.js'
import {parseTrack,toVTT,toSRT,activeCue} from '../docs/core/timing.js'

test('A two-pixel intersection with twelve cells stays a veto after normalization',()=>{
  const map={w:160,h:90,data:new Uint8Array(160*90)}
  for(const y of [12,77])map.data.fill(1,y*160+40,y*160+52)
  const box=y=>({x:.125,y:y/720,w:.75,h:76/720})
  const row={start:0,end:1600,boxes:{top:box(22),bottom:box(622)},map,keep:[],pin:'auto'}
  assert.deepEqual(plan([row]),['below'])
})

test('Stable reading breaks a tie even across gaps or at the end of a lesson',()=>{
  for(const [length,interval] of [[3,2940],[2,2580]]){
    const rows=Array.from({length},(_,i)=>{
      const box=y=>({x:21/128,y,w:.75,h:.125})
      const map={w:16,h:8,data:new Uint8Array(128)}
      if(i===1)map.data[18]=1
      return {start:i*interval,end:i*interval+1500,map,keep:[],pin:i===1?'auto':'top',
        boxes:{top:box(.125),bottom:box(.75)}}
    })
    assert.deepEqual(plan(rows),Array(length).fill('top'))
  }
})

test('Speaker markers, comparisons, reserved prefixes and ampersands round-trip',()=>{
  const track='WEBVTT\n\nREGION Sur\n00:00.000 --> 00:02.000\n>> Luz &amp; Sol\n\nSTYLE guide\n00:02.000 --> 00:04.000\n5 > 3 &amp; 3 &lt; 5\n'
  const rows=parseTrack(track)
  assert.equal(rows[0].text,'>> Luz & Sol')
  assert.equal(rows[1].text,'5 > 3 & 3 < 5')
  assert.deepEqual(parseTrack(toSRT(rows)),rows)
  assert.deepEqual(parseTrack(toVTT(rows)),rows)
  assert.match(toVTT(rows),/3 &lt; 5/u)
  assert.deepEqual([-1,0,1999,2000,3999,4000].map(t=>activeCue(rows,t)),[-1,0,0,1,1,-1])
})

test('Unsupported constructs do not sneak through as plain text',()=>{
  for(const body of ['<b>text</b>','&lt;v Cal&gt;hello','<00:00:02.000>','{\\a1}No','&x;','a\u0000b','x --> y']){
    assert.throws(()=>parseTrack('WEBVTT\n\n00:00.000 --> 00:04.000\n'+body))
  }
})

import {neighbors} from '../docs/core/timing.js'

test('Compact numeric comparisons survive both plain formats',()=>{
  const rows=parseTrack('WEBVTT\n\n00:00.000 --> 00:02.000\n3&lt;5 or &lt;10%')
  assert.equal(rows[0].text,'3<5 or <10%')
  assert.deepEqual(parseTrack(toVTT(rows)),rows)
  assert.deepEqual(parseTrack(toSRT(rows)),rows)
})

test('Jump buttons never send a learner in the opposite direction',()=>{
  const rows=[{start:1500,end:3500},{start:7000,end:8500}]
  for(const [t,prev,next] of [[0,-1,0],[1500,-1,1],[3499,-1,1],[3500,0,1],[6999,0,1],[7000,0,-1],[8500,1,-1],[10000,1,-1]]){
    assert.deepEqual(neighbors(rows,activeCue(rows,t),t),{prev,next})
  }
})

test('Compact variable comparisons round-trip as text',()=>{
  for(const text of ['2<x<3','x<y','x<θ','x<π and k<2','-4≤x<n','x<y\nb<a','x<y\nb>a']){
    const rows=[{start:0,end:4200,text}]
    const srt='1\n00:00:00,000 --> 00:00:04,200\n'+text+'\n'
    const vtt='WEBVTT\n\n00:00:00.000 --> 00:00:04.200\n'+text.replaceAll('<','&lt;')+'\n'
    assert.deepEqual(parseTrack(srt),rows)
    assert.deepEqual(parseTrack(vtt),rows)
    assert.equal(toSRT(parseTrack(vtt)),srt)
    assert.equal(toVTT(parseTrack(srt)),vtt)
  }
})
test('A compact inequality does not allow annotations in either track',()=>{
  for(const bad of ['<b>2<x<3</b>','<i>math','<v Cal>q','<ruby>xx</ruby>','<00:00:02.000>','<c.low>x</c>','<img src=x>']){
    assert.throws(()=>parseTrack('1\n00:00:00,000 --> 00:00:03,000\n'+bad),e=>e.code==='markup')
    assert.throws(()=>parseTrack('WEBVTT\n\n00:00.000 --> 00:03.000\n'+bad.replaceAll('<','&lt;')),e=>e.code==='markup')
  }
  assert.throws(()=>parseTrack('WEBVTT\n\n00:00.000 --> 00:03.000\n2<x<3'),e=>e.code==='markup')
})
