import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import reader from '../docs/reader.json' with {type:'json'}
import {portable,serializeLesson} from '../docs/core/export.js'
import {parseTrack} from '../docs/core/timing.js'
import {unpackMask} from '../docs/core/grid.js'
import {plan} from '../docs/core/placement.js'

// Synthetic bytes exercise a chunk boundary and base64 padding, not a codec.
const film=Buffer.from(Uint8Array.from({length:98305},(_,i)=>i%251))
const title='Luz & sombra · 3 < 5 🌙'
const track='WEBVTT private-header\n\nNOTE private-note\n\nprivate-id\n00:00.125 --> 00:01.875\nSol &amp; Luna\nمرحبا\n'
function fixture(lang='es',scanned=true) {
  const type=lang==='es'?'video/mp4':'video/webm'
  const video=new File([film],'private-source.'+type.split('/')[1],{type})
  const map=scanned?{w:5,h:3,data:Uint8Array.of(1,0,0,0,0,0,0,1,1,0,0,0,0,0,1)}:null
  const row={...parseTrack(track)[0],map,pin:scanned?'bottom':'auto',keep:scanned?[{x:.25,y:.75,w:.5,h:.15}]:[],
    checked:true,times:scanned?[400,1600]:[],note:'private-review'}
  return {title,lang,video,type,width:1280,height:720,duration:2000,sample:false,
    total:row.times.length,backend:scanned?'scalar':null,rows:[row],sourceTrack:'private-track.vtt'}
}

// Node 24 supplies File and Blob but no FileReader. Keep this shim test-local.
async function render(lesson) {
  const shim=typeof globalThis.FileReader==='undefined'
  if(shim)globalThis.FileReader=class {
    async readAsDataURL(blob) {
      this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64')
      this.onload()
    }
  }
  try{
    const file=await portable(lesson,reader)
    assert.equal(file.type,'text/html;charset=utf-8')
    const html=await file.text()
    const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gu)]
    const blocks=new Map(scripts.map(([,attrs,body])=>[attrs.match(/\bid="([^"]+)"/u)?.[1],body]))
    const code=scripts.find(([,attrs])=>/\bnonce=/u.test(attrs))
    assert.ok(code,'The exported page needs a reader script')
    const data=JSON.parse(Buffer.from(blocks.get('lesson-data'),'base64').toString('utf8'))
    return {html,blocks,code:code[2],data}
  }finally{if(shim)delete globalThis.FileReader}
}

test('The student receives the chosen lesson, without filenames, track comments or reviewer state',async()=>{
  const lesson=fixture()
  const {html,blocks,data}=await render(lesson)
  assert.doesNotMatch(html,/private-|Luz & sombra|Sol & Luna/u)
  assert.doesNotMatch(JSON.stringify(data),/private-/u)
  assert.deepEqual(Buffer.from(blocks.get('lesson-film'),'base64'),film)
  assert.deepEqual(data,{title,lang:'es',type:'video/mp4',width:1280,height:720,duration:2000,
    sample:false,rows:[{start:125,end:1875,text:'Sol & Luna\nمرحبا',pin:'bottom',
      keep:[{x:.25,y:.75,w:.5,h:.15}],map:[5,3,'gUE=']}]})
  const row=data.rows[0],map=unpackMask(row.map)
  assert.deepEqual(map,lesson.rows[0].map)
  // A taller bottom caption reaches the saved keep-out area and overrides the pin.
  const box=(y,h)=>({x:.3,y,w:.4,h})
  const at=height=>plan([{...row,map,boxes:{top:box(.045,height),bottom:box(.955-height,height)}}])[0]
  assert.equal(at(.04),'bottom')
  assert.equal(at(.15),'top')
})

test('A local HTML lesson carries the reader, fonts, notices and its own execution policy',async()=>{
  const {html,blocks,code}=await render(fixture('en'))
  assert.match(html,/<html lang="en">/u)
  const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/u)?.[1]
  const nonce=html.match(/<script nonce="([^"]+)">/u)?.[1]
  assert.ok(nonce&&policy?.includes("script-src 'nonce-"+nonce+"'"))
  for(const rule of ["default-src 'none'","connect-src 'none'",'media-src blob:','font-src data:'])
    assert.ok(policy.includes(rule),rule)
  assert.equal(code,reader.js)
  assert.doesNotMatch(code,/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|importScripts)\s*\(/u)
  assert.doesNotMatch(html,/<(?:script|link|img|video|source)\b[^>]*\b(?:src|href)\s*=/iu)
  assert.ok(html.includes('<style>'+reader.css+'</style>'))
  assert.doesNotMatch(reader.css,/@import/iu)
  const fonts=[...reader.css.matchAll(/url\(([^)]+)\)/gu)]
  assert.ok(fonts.length>0)
  for(const [,url] of fonts){
    assert.match(url,/^data:font\/woff2;base64,/u)
    assert.equal(Buffer.from(url.split(',')[1],'base64').toString('ascii',0,4),'wOF2')
  }
  assert.equal(blocks.get('notices'),reader.notices)
  for(const credit of ['EazyHood','Atkinson Hyperlegible Next','Space Grotesk','IBM Corp.'])
    assert.ok(reader.notices.includes(credit),credit)
})

// Exercise the packaged code, not the editor imports. This in-memory DOM has
// no geometry, decoder, browser, network or persistent storage.
async function openLesson({code,blocks,data}) {
  const blobs=new Map(),downloads=new Map()
  const urls={createObjectURL(blob){
    const id='blob:local-'+blobs.size
    blobs.set(id,blob)
    return id
  }}
  function node(){
    const fields=new Map(),attrs=new Map()
    return {children:[],currentTime:0,paused:true,readyState:4,style:{setProperty(){}},
      pause(){this.paused=true},
      append(...children){this.children.push(...children)},remove(){},
      setAttribute(k,v){attrs.set(k,v)},getAttribute(k){return attrs.get(k)},removeAttribute(k){attrs.delete(k)},
      addEventListener(name,fn){this['on'+name]=fn},click(){downloads.set(this.download,blobs.get(this.href))},
      querySelector(key){if(!fields.has(key))fields.set(key,node());return fields.get(key)},
      querySelectorAll(){return []},getBoundingClientRect(){return {width:0,height:0}}}
  }
  const document={...node(),createElement:node,documentElement:{lang:data.lang},body:node(),
    getElementById:id=>({textContent:blocks.get(id),remove(){}}),fonts:{...node(),ready:Promise.resolve()}}
  runInNewContext(code,{document,TextDecoder,atob,Blob,URL:urls,AbortController,
    ResizeObserver:class {observe(){}},setTimeout(){},cancelAnimationFrame(){}},{timeout:3000})
  await new Promise(resolve=>setImmediate(resolve))
  const main=document.querySelector('main')
  const q=selector=>main.querySelector(selector)
  assert.ok(!main.textContent,main.textContent)
  assert.equal(q('h1').textContent,title)
  assert.equal(q('pre').textContent,reader.notices)
  assert.equal(q('ol').children[0].children[0].children[1].textContent,'Sol & Luna\nمرحبا')
  const player=q('#lesson')
  q('#vtt').onclick()
  q('#srt').onclick()
  return {player,q,markup:main.innerHTML,controls:player.innerHTML,media:blobs.get(player.querySelector('video').src),downloads}
}

for(const lang of ['en','es'])test('Offline reader distinguishes scanned and fixed lessons · '+lang,async()=>{
  const scanned=await openLesson(await render(fixture(lang)))
  const fixed=await openLesson(await render(fixture(lang,false)))
  for(const {media,markup,downloads} of [scanned,fixed]){
    assert.equal(media.type,lang==='en'?'video/webm':'video/mp4')
    assert.deepEqual(Buffer.from(await media.arrayBuffer()),film)
    assert.doesNotMatch(markup,/NASA|private-/u)
    assert.equal(await downloads.get('cueledge.vtt').text(),
      'WEBVTT\n\n00:00:00.125 --> 00:00:01.875\nSol &amp; Luna\nمرحبا\n')
    assert.equal(await downloads.get('cueledge.srt').text(),
      '1\n00:00:00,125 --> 00:00:01,875\nSol & Luna\nمرحبا\n')
  }
  assert.match(scanned.controls,/data-mode="auto" aria-pressed="true"/u)
  assert.match(fixed.controls,/data-mode="fixed" aria-pressed="true"/u)
  assert.doesNotMatch(fixed.controls,/data-mode="auto"/u)
  assert.match(fixed.markup,lang==='en'?/No frames were scanned/iu:/No se analizaron fotogramas/iu)
  assert.doesNotMatch(fixed.markup,/A detector sampled frames|Un detector analizó|Adaptive placement|posición adaptativa/iu)
})

test('Unsupported interface languages and video types stop before packaging',()=>{
  for(const invalid of [{lang:'fr'},{type:'audio/ogg'}])
    assert.throws(()=>serializeLesson({...fixture(),...invalid}))
})

test('A teacher can start below without discarding the adaptive map',async()=>{
  const source=fixture('en')
  const lesson=await render({...source,startBelow:true})
  assert.equal(lesson.data.startBelow,true)
  assert.ok(lesson.data.rows[0].map)
  const {controls}=await openLesson(lesson)
  assert.match(controls,/data-mode="fixed" aria-pressed="true"/u)
  assert.match(controls,/data-mode="auto" aria-pressed="false"/u)
  assert.equal(serializeLesson({...source,startBelow:'yes'}).startBelow,undefined)
})

for(const lang of ['en','es'])test('Replay returns to Play when seeking away from the end · '+lang,async()=>{
  const {player,q}=await openLesson(await render(fixture(lang)))
  const video=player.querySelector('video')
  const control=player.querySelector('[data-control="play"]')
  const play=lang==='es'?'Reproducir':'Play',again=lang==='es'?'Repetir':'Replay'
  const finish=()=>{
    video.currentTime=2
    video.onended()
    assert.equal(control.getAttribute('aria-label'),again)
    assert.equal(control.title,again)
  }
  finish()
  q('#previous').onclick()
  assert.equal(video.currentTime,.125)
  assert.equal(control.getAttribute('aria-label'),play)
  assert.equal(control.title,play)
  finish()
  video.currentTime=.7
  video.onseeking()
  assert.equal(control.getAttribute('aria-label'),play)
  video.currentTime=2
  video.onseeked()
  assert.equal(control.getAttribute('aria-label'),again)
  video.paused=false
  video.currentTime=.6
  video.ontimeupdate()
  assert.equal(control.getAttribute('aria-label'),lang==='es'?'Pausar':'Pause')
  video.pause()
  video.onpause()
  assert.equal(control.getAttribute('aria-label'),play)
})
