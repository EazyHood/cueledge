import {frameSize,luma} from './inference.js'
import {mergeMasks} from './grid.js'
import {parseTrack} from './timing.js'

export const LIMITS={duration:600,rows:160,bytes:60*1024*1024,track:1024*1024}

export function sampleTimes({start,end}) {
  const length=end-start
  const count=length<300?1:length<1500?2:Math.min(7,Math.max(3,Math.ceil(length/2000)))
  return Array.from({length:count},(_,i)=>start+Math.min(length-1,Math.floor(
    length*(count===1?.5:.15+.7*i/(count-1)))))
}

export function mediaType(file) {
  if(!file||!file.size||file.size>LIMITS.bytes)throw Error('size')
  const ext=(file.name||'').split('.').at(-1).toLowerCase()
  if(ext==='mp4'||ext==='m4v'||file.type==='video/mp4')return 'video/mp4'
  if(ext==='webm'||file.type==='video/webm')return 'video/webm'
  throw Error('type')
}

export async function readTrack(file){
  if(!file||!file.size||file.size>LIMITS.track)throw Error('file')
  let decoded
  try{decoded=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}
  catch{throw Error('encoding')}
  const rows=parseTrack(decoded)
  if(rows.length>LIMITS.rows)throw Error('many')
  return rows
}

function waitFor(target,event,signal,ms,errorCode,action) {
  signal.throwIfAborted()
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(fail,ms)
    function finish(){
      clearTimeout(timer)
      target.removeEventListener(event,done)
      target.removeEventListener('error',fail)
      signal.removeEventListener('abort',abort)
    }
    function done(e){finish();resolve(e)}
    function fail(e){e?.preventDefault?.();finish();reject(Error(errorCode))}
    function abort(){finish();reject(signal.reason)}
    target.addEventListener(event,done)
    target.addEventListener('error',fail)
    signal.addEventListener('abort',abort,{once:true})
    try{action()}catch(e){finish();reject(e)}
  })
}

async function identify(worker,input,signal){
  const e=await waitFor(worker,'message',signal,input.setup?25000:12000,'detector',
    ()=>worker.postMessage(input,input.setup?[]:[input.input.buffer]))
  if(e.data.failure)throw Error('detector')
  return e.data
}

export function validateVideo(v,rows){
  const duration=Math.round(v.duration*1000), width=v.videoWidth,height=v.videoHeight
  if(!width||!height||!Number.isSafeInteger(duration)||duration<1)throw Error('codec')
  if(duration>LIMITS.duration*1000)throw Error('long')
  if(width/height>4||height/width>4||width*height>4096*2160)throw Error('dimensions')
  if(rows.at(-1).end>duration)throw Error('past')
  return {width,height,duration}
}

// Decode an isolated local media element. The request is sequential so a
// second lesson, a timeout or Cancel can never add frames to the old one.
export async function scanLesson({video,track,signal,progress,skip=false}) {
  const type=mediaType(video), rows=await readTrack(track)
  signal.throwIfAborted()
  const src=URL.createObjectURL(video)
  const v=document.createElement('video')
  v.preload='auto';v.muted=true;v.playsInline=true
  let worker,backend=null
  try{
    await waitFor(v,'loadeddata',signal,16000,'codec',()=>{v.src=src;v.load()})
    const meta=validateVideo(v,rows)
    const {w,h}=frameSize(meta.width,meta.height)
    const surface=document.createElement('canvas')
    surface.width=w;surface.height=h
    const ctx=surface.getContext('2d',{willReadFrequently:true})
    if(!skip){
      if(!ctx)throw Error('detector')
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
      try{worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})}
      catch{throw Error('detector')}
      backend=(await identify(worker,{setup:true},signal)).ready
    }
    const total=skip?0:rows.reduce((n,row)=>n+sampleTimes(row).length,0)
    let n=0
    const scans=[]
    for(const row of rows){
      const masks=[],times=skip?[]:sampleTimes(row)
      for(const ms of times){
        if(Math.abs(v.currentTime-ms/1000)>.0001){
          await waitFor(v,'seeked',signal,8000,'seek',()=>{v.currentTime=ms/1000})
        }
        if(v.readyState<2){
          await waitFor(v,'loadeddata',signal,8000,'seek',()=>{})
        }
        signal.throwIfAborted()
        if(v.videoWidth!==meta.width||v.videoHeight!==meta.height)throw Error('change')
        ctx.fillStyle='#000';ctx.fillRect(0,0,w,h)
        ctx.drawImage(v,0,0,w,h)
        const input=luma(ctx.getImageData(0,0,w,h).data)
        masks.push(await identify(worker,{w,h,input},signal))
        progress(++n,total,scans.length+1,rows.length)
      }
      scans.push({...row,times,map:mergeMasks(masks),keep:[],pin:'auto',checked:false})
    }
    return {...meta,video,type,rows:scans,backend,total}
  } finally {
    worker?.terminate()
    v.removeAttribute('src')
    v.load()
    URL.revokeObjectURL(src)
  }
}
