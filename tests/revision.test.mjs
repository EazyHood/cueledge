import {test} from 'node:test'
import assert from 'node:assert/strict'
import {edits,loadProgress,saveProgress} from '../docs/core/review.js'
import {parseTrack,toSRT} from '../docs/core/timing.js'
import {cueTime} from '../docs/core/common.js'
import {assess} from '../docs/core/placement.js'
function pair(){
  return {backend:'WASM SIMD',title:'Private title',
    video:new File(['teacher footage'],'my-filename.mp4',{type:'video/mp4'}),
    rows:[
      {start:0,end:505,text:'One or two?',checked:true,keep:[],pin:'auto'},
      {start:505,end:3200,text:'α < 6 & 9 > 7',checked:false,keep:[{x:.5,y:.6,w:.12,h:.03}],pin:'bottom'}
    ]
  }
}
const file=v=>new Blob([JSON.stringify(v)])
test('No caption, title, filename, detector pixels or footage in progress',async()=>{
  const a=pair()
  a.rows[1].map={w:20,h:42,data:[1,0,1,1]}
  const side=await saveProgress(a)
  const readable=await side.text()
  for(const term of ['Private title','my-filename','teacher footage','One or two','α','map','text'])assert(!readable.includes(term))
  const b=pair()
  b.rows=parseTrack(toSRT(a.rows))
  const restored=await loadProgress(side,b)
  assert.deepEqual(restored,edits(a.rows))
  restored[1].keep[0].x=.21
  assert.equal(a.rows[1].keep[0].x,.5)
  assert.equal(b.rows[1].pin,undefined)
})
test('Same file name and durations cannot attach a review to different footage or text',async()=>{
  const a=pair()
  const side=await saveProgress(a)
  for(const mutate of [b=>{b.video=new File(['other footage'],a.video.name)},b=>b.rows[0].end--,b=>b.rows[1].text+='?',b=>b.rows.pop()]){
    const b=pair()
    mutate(b)
    await assert.rejects(loadProgress(side,b),/^Error: pair$/)
  }
  a.backend=null
  await assert.rejects(loadProgress(side,a),/^Error: mode$/)
})
test('Malformed progress files never change the current lesson',async()=>{
  const a=pair(),original=JSON.stringify(a)
  const plan=JSON.parse(await (await saveProgress(a)).text())
  for(const mutate of [d=>d.v=2,d=>d.rows[0].pin='unknown',d=>d.extra=1,
    d=>d.rows[1].keep[0].y=-.1,d=>d.rows[1].keep[0].w='0.2',
    d=>d.rows[1].keep[0].w=.6,d=>d.rows[1].keep=Array(13).fill(d.rows[1].keep[0]),
    d=>d.rows[1].checked=1,d=>d.rows[0].start=0,d=>d.rows[0]={},d=>d.rows[0]=null,
    d=>d.rows[1].keep[0].h=.0001,d=>d.rows[1].keep[0].x=null,d=>d.rows[1].keep[0].y=3]){
    const data=structuredClone(plan)
    mutate(data)
    await assert.rejects(loadProgress(file(data),a),/^Error: plan$/)
    assert.equal(original,JSON.stringify(a))
  }
  for(const bad of [file(null),null,file([]),new Blob(['{']),new Blob(),new Blob(['x'.repeat(524289)])]){
    await assert.rejects(loadProgress(bad,a),/^Error: plan$/)
  }
})
test('Fixed reviews support progress only',async()=>{
  const a=pair()
  a.backend=null
  a.rows[1].keep=[];a.rows[1].pin='auto'
  const f=await saveProgress(a)
  assert.deepEqual(await loadProgress(f,a),edits(a.rows))
  const data=JSON.parse(await f.text())
  data.rows[0].pin='top'
  await assert.rejects(loadProgress(file(data),a),/^Error: plan$/)
})
test('Caption starts retain subsecond precision in the list and player',()=>{
  assert.deepEqual([0,100,1005,4510,55000,60712].map(cueTime),
    ['00:00','00:00.1','00:01.005','00:04.51','00:55','01:00.712'])
})
test('An unblocked cue between two outside captions explains its placement',()=>{
  const top={x:.1,y:.05,w:.8,h:.1},bottom={...top,y:.85}
  const map={w:8,h:8,data:new Uint8Array(64)}
  map.data.set([1,1,1,0,0,0,0,0],7*8)
  const rows=[0,1,2].map(i=>({pin:i===1?'auto':'below',start:2*i,end:2*i+2,map,boxes:{top,bottom}}))
  const step=assess(rows)[1]
  assert.notEqual(step.place,'below')
  assert.equal(step.reason,'fewer')
  map.data.set([1,1,1,1,1,1,1,1],0)
  map.data.set([1,1,1,1,1,0,0,0],7*8)
  const steadier=assess(rows)[1]
  assert.equal(steadier.bottom.reason,null)
  assert.equal(steadier.place,'below')
  assert.equal(steadier.reason,'stable')
})
