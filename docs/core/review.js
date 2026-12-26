// A teacher's progress is a small sidecar. No video, caption text, file
// name or title is copied. Reading never executes the sidecar as code.
import {toVTT} from './timing.js'

const kind='cueledge/review'
const cache=new WeakMap()
const mismatch=()=>{throw Error('pair')}
const invalid=()=>{throw Error('plan')}
const validate=(ok)=>{if(!ok)invalid()}
const ownKeys=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&
  Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
const secure=()=>{
  if(!globalThis.crypto?.subtle)throw Error('context')
}

async function digest(bytes){
  const bits=await globalThis.crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(bits),n=>n.toString(16).padStart(2,'0')).join('')
}

async function fingerprint(lesson) {
  secure()
  const {video,rows}=lesson
  if(!cache.has(video))cache.set(video,await digest(await video.arrayBuffer()))
  // Normalized text and millisecond times allow a plain SRT ↔ VTT round trip.
  const track=await digest(new TextEncoder().encode(toVTT(rows)))
  return [cache.get(video),track]
}

function keepRect(r){
  validate(ownKeys(r,['x','y','w','h']))
  const {x,y,w,h}=r
  validate([x,y,w,h].every(Number.isFinite)&&x>=0&&y>=0&&x<1&&y<1&&
    w>=.015-1e-12&&h>=.015-1e-12&&w+x<=1+1e-12&&h+y<=1+1e-12)
  return {x,y,w:Math.min(1-x,w),h:Math.min(1-y,h)}
}

function copy(state,scanned){
  validate(ownKeys(state,['pin','keep','checked']))
  const {pin,checked,keep}=state
  validate(typeof checked==='boolean'&&Array.isArray(keep)&&keep.length<=12&&
    ['top','bottom','below','auto'].includes(pin))
  validate(scanned||!keep.length&&pin==='auto')
  return {pin,checked,keep:keep.map(keepRect)}
}

export function edits(rows){
  return rows.map(({keep,checked,pin})=>({keep:keep.map(({x,y,w,h})=>({x,y,w,h})),checked,pin}))
}

export async function saveProgress(lesson){
  const scanned=!!lesson.backend
  const [video,track]=await fingerprint(lesson)
  const rows=edits(lesson.rows).map(r=>copy(r,scanned))
  return new Blob([JSON.stringify({kind,v:1,video,track,scanned,rows})+'\n'],{type:'application/json'})
}

export async function loadProgress(file,lesson){
  if(!file||!file.size||file.size>512*1024)invalid()
  let data
  try{data=JSON.parse(await file.text())}catch{invalid()}
  validate(ownKeys(data,['kind','v','video','track','scanned','rows'])&&data.kind===kind&&data.v===1&&
    typeof data.scanned==='boolean'&&Array.isArray(data.rows)&&data.rows.length<=160)
  if(data.scanned!==!!lesson.backend)throw Error('mode')
  if(data.rows.length!==lesson.rows.length)mismatch()
  const result=data.rows.map(r=>copy(r,data.scanned))
  const [video,track]=await fingerprint(lesson)
  if(data.video!==video||data.track!==track)mismatch()
  // Return only the editable fields, after validating the whole file.
  return result
}
