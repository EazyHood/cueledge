import {Viewer} from './core/view.js'
import {parseTrack,toSRT,toVTT} from './core/timing.js'
import {report} from './core/layout.js'
import {scanLesson} from './core/scan.js'
import {portable} from './core/export.js'
import {download} from './core/common.js'
const get=id=>document.getElementById(id)
const display=get('result'),host=get('host'),log=get('log'),panel=get('readback')
const assert=(ok,reason)=>{if(!ok)throw Error(reason)}
const say=t=>{log.textContent+=t+'\n';log.scrollTop=log.scrollHeight}
let readerURL,player,result,payload
async function asset(url){
  const r=await fetch(url)
  if(!r.ok)throw Error('Missing '+url+' · generate the drill in scratch/drill first.')
  return r
}
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
function loaded(el,name){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error(name+' timed out')),16000)
    el.addEventListener(name,()=>{clearTimeout(timer);resolve()},{once:true})
  })
}
async function verifyRejections(video,track){
  const req=new AbortController()
  req.abort()
  const simple=s=>new File([s],'check.srt')
  for(const [expected,fields] of [
    ['AbortError',{signal:req.signal}],
    ['overlap',{track:simple('1\n00:00:00,000 --> 00:00:01,250\nA\n\n2\n00:00:01,000 --> 00:00:02,750\nB')}],
    ['past',{track:simple('1\n00:00:05,000 --> 00:09:59,550\nLater')}],
    ['codec',{video:new File(['not a video'],'invalid.mp4',{type:'video/mp4'})}]
  ]){
    let failure
    try{await scanLesson({video,track,signal:new AbortController().signal,progress(){},...fields})}
    catch(e){failure=e.name==='AbortError'?e.name:e.code||e.message}
    assert(failure===expected,'Expected '+expected+', observed '+failure)
    say('PASS · '+expected)
  }
}

function norm(record,width,height){
  return {x:record.x/width,y:record.y/height,w:record.w/width,h:record.h/height}
}
function fraction(a,r) {
  if(!a)return 0
  const w=Math.max(0,Math.min(a.x+a.w,r.x+r.w)-Math.max(a.x,r.x))
  const h=Math.max(0,Math.min(a.y+a.h,r.y+r.h)-Math.max(a.y,r.y))
  return w*h/(r.w*r.h)
}
function painted(view) {
  if(view.overlay.hidden)return null
  const a=view.area.getBoundingClientRect(),p=view.overlay.getBoundingClientRect()
  return {x:(p.left-a.left)/a.width,y:(p.top-a.top)/a.height,w:p.width/a.width,h:p.height/a.height}
}

function measurements(view,truth){
  const rows=view.lesson.rows,details=[]
  const auto=report(view.layout)
  let changes=0,previous=null
  for(let i=0;i<rows.length;i++){
    const row=rows[i]
    // Use the actual player clock, not a copy of the planning function.
    view.cue(i)
    assert(view.index===i,'Cue mismatch at '+i)
    const targets=(truth?.rows[i].targets||[]).map(r=>({kind:r.kind,...norm(r,truth.width,truth.height)}))
    view.setMode('original')
    const shown=painted(view)
    let bottom=shown
    if(!bottom){
      // Counterfactual only. The original preview falls back outside for very tall text.
      const raw=view.layout.measured[i].boxes.bottom
      bottom={x:raw.x+2/view.layout.width,y:raw.y+2/view.layout.height,
        w:raw.w-4/view.layout.width,h:raw.h-4/view.layout.height}
    }
    view.setMode('fixed')
    assert(painted(view)===null&&view.place==='below'&&!view.outside.hidden&&view.outsideWords.textContent===row.text,'Fixed placement at '+i)
    view.setMode('auto')
    const adaptive=painted(view)
    const match=adaptive?view.overlay:view.outsideWords
    assert(match.textContent===row.text,'Changed words')
    assert(match.scrollWidth<=match.clientWidth+1,'Caption clipped at '+i)
    if(adaptive){
      assert(adaptive.x>=0&&adaptive.x+adaptive.w<=1.001&&adaptive.y>=0&&adaptive.y+adaptive.h<=1.001,'Outside bounds')
      assert(!row.keep.some(r=>fraction(adaptive,r)>0),'Marked region covered at '+i)
    }
    if(previous&&previous!==view.place)changes++
    previous=view.place
    details.push({i,place:view.place,forced:bottom,original:shown,adaptive,
      contacts:targets.map(r=>({kind:r.kind,forced:fraction(bottom,r),original:fraction(shown,r),adaptive:fraction(adaptive,r)}))})
  }
  assert(changes===auto.changes,'Transition count')
  const targets=details.flatMap(d=>d.contacts)
  const stats=key=>({
    touched:targets.filter(o=>o[key]>0).length,
    blocked:targets.filter(o=>o[key]>=.10).length,
    cues:details.filter(d=>d.contacts.some(o=>o[key]>=.10)).length,
    byKind:Object.fromEntries(['label','control','manual'].map(kind=>[kind,targets.filter(o=>o.kind===kind&&o[key]>=.10).length]))
  })
  return {auto,targets:targets.length,forced:stats('forced'),original:stats('original'),adaptive:stats('adaptive'),
    fixedOutside:details.length,
    // Keep the hypothetical always-bottom baseline separate from what a
    // student can actually see, including an oversized-caption fallback.
    movedOnClearForced:details.filter(d=>d.contacts.length&&d.contacts.every(o=>o.forced<.10)&&d.place!=='bottom').length,
    clearInOriginal:details.filter(d=>d.contacts.length&&d.contacts.every(o=>o.original<.10)).length,
    changedOnClear:details.filter(d=>d.contacts.length&&d.contacts.every(o=>o.original<.10)&&d.place!==(d.original?'bottom':'below')).length,
    details}
}

async function run(key){
  display.textContent='Preparing '+key
  const drill=key==='drill',ice=key==='ice',lang=key==='es'?'es':'en'
  const prefix=ice?'./ice':drill?'./drill':'./lesson/quarter-'+lang
  const truth=drill||ice?await (await asset(prefix+'.json')).json():null
  let video
  if(ice){
    video=get('ice-video').files[0]
    const message='Choose sea_min_w_graph_2021_1080p30.webm from NASA SVS 5002.'
    assert(video?.size===5718212,message)
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await video.arrayBuffer()))
    const hash=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
    assert(hash==='0a0d464a121c5792d4fe4b6cc79fca2a112fb92e80b33e1d6787573f45121d22',message)
    say('PASS · original NASA WebM')
  }else{
    const mp4=await asset(prefix+'.mp4')
    video=new File([await mp4.blob()],'test.mp4',{type:'video/mp4'})
  }
  const vtt=await asset(prefix+'.vtt')
  const track=new File([await vtt.blob()],'test.vtt',{type:'text/vtt'})
  const control=new AbortController()
  const t0=performance.now()
  const data=await scanLesson({video,track,signal:control.signal,progress(n,total){
    display.textContent='Frame '+n+' of '+total
  }})
  const elapsed=Math.round(performance.now()-t0)
  const {rows,width,height,total,backend}=data
  say('PASS · '+rows.length+' cues / '+total+' sampled frames / '+backend+' / '+elapsed+' ms here')
  const plain=rows.map(({start,end,text})=>({start,end,text}))
  for(const format of [toVTT,toSRT])
    assert(JSON.stringify(parseTrack(format(rows)))===JSON.stringify(plain),'Round trip')
  say('PASS · original words and millisecond times in both text formats')
  if(truth){
    assert(truth.width===width&&truth.height===height,'Reference size')
    assert(truth.rows.length===rows.length,'Reference length')
    rows.forEach((row,i)=>{
      const expected=truth.rows[i]
      for(const field of ['start','end','text'])assert(expected[field]===row[field],'Reference '+field+' '+i)
    })
  }
  if(player)player.destroy()
  const lesson={...data,lang,sample:!truth,title:ice?'Arctic sea ice · NASA SVS 5002':drill?'Reference drill':lang==='es'?'Cuarto creciente':'First quarter'}
  await document.fonts.load('660 22px Reader')
  await document.fonts.ready
  player=new Viewer(host,lesson,{editor:true})
  if(player.media.readyState<2)await loaded(player.media,'loadeddata')
  result={fixture:key,total,backend,elapsed,comparisons:[]}
  const grid=get('grid')
  grid.innerHTML='<table><thead><tr><th>Width</th><th>Scale</th><th>Marks</th><th>At risk</th><th>Auto path</th><th>Hit before</th><th>Hit after</th></tr></thead><tbody></tbody></table>'
  for(const marked of drill?[false,true]:[false]){
    if(marked){
      rows.forEach((row,i)=>{row.keep=truth.rows[i].targets.filter(t=>t.kind==='manual').map(t=>norm(t,width,height))})
      player.reflow(true)
    }
    for(const width of [320,640,880]){
      host.style.width=width+'px';await frame()
      for(const scale of [100,150,200]){
        player.setScale(scale)
        const m=measurements(player,truth)
        assert(m.auto.width===width,'Wrong image width')
        result.comparisons.push({marked,...m})
        const tr=document.createElement('tr')
        const path=m.details.map(d=>({below:'X',top:'T',bottom:'B'})[d.place]).join('')
        for(const value of [width,scale,marked?'yes':'no',m.auto.original,path,truth?m.original.blocked:'—',truth?m.adaptive.blocked:'—']){
          const cell=document.createElement('td')
          cell.textContent=value
          tr.append(cell)
        }
        grid.querySelector('tbody').append(tr)
      }
    }
  }
  player.setScale(100)
  player.jump(0)
  say('PASS · measured '+result.comparisons.length*rows.length+' actual caption positions')
  if(drill){
    const primary=result.comparisons.filter(t=>t.auto.width===880&&t.auto.scale===100)
    assert(primary.length===2&&primary.every(t=>t.targets===15),'Primary condition missing')
    assert(primary.every(t=>t.original.blocked>t.adaptive.blocked),'Expected the adaptive player to uncover targets')
    assert(primary[1].adaptive.byKind.manual===0,'Protected dot covered')
  }
  await verifyRejections(video,track)
  if(ice){
    panel.removeAttribute('src')
    if(readerURL)URL.revokeObjectURL(readerURL)
    readerURL=null;payload=null
    display.textContent='PASS · ice · '+result.comparisons.length+' layouts'
    get('save').disabled=false
    return
  }
  const assets=await (await asset('./reader.json')).json()
  payload=await portable(lesson,assets)
  if(readerURL)URL.revokeObjectURL(readerURL)
  readerURL=URL.createObjectURL(payload)
  const done=loaded(panel,'load')
  panel.src=readerURL
  await done
  say('HTML · '+payload.size+' bytes. Inspect its controls and transcript below.')
  display.textContent='PASS · '+key+' · '+result.comparisons.length+' layouts'
  get('save').disabled=get('html').disabled=false
}
for(const key of ['en','es','drill','ice'])get(key).onclick=async()=>{
  log.textContent=''
  const buttons=['en','es','drill','ice']
  for(const id of [...buttons,'html','save'])get(id).disabled=true
  try{await run(key)}catch(e){
    display.textContent='FAILED · '+e.message
    say(String(e.stack))
  }finally{for(const id of buttons)get(id).disabled=false}
}
get('save').onclick=()=>download(JSON.stringify(result,null,2)+'\n','cueledge-tests-'+result.fixture+'.json','application/json')
get('html').onclick=()=>download(payload,'cueledge-check-'+result.fixture+'.html','text/html')
