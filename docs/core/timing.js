// Deliberately narrow plain-text interchange. Reject features that an
// adaptive player would otherwise have to discard or interpret differently.
export class TrackError extends Error {
  constructor(code,line=1) {
    super(code+' · '+line)
    this.code=code
    this.line=line
  }
}

const VTT_TIME=/^(?:(\d{2,}):)?([0-5]\d):([0-5]\d)\.(\d{3})$/u
const SRT_TIME=/^(\d{2,}):([0-5]\d):([0-5]\d),(\d{3})$/u

function readTime(value,format,line) {
  const m=(format==='vtt'?VTT_TIME:SRT_TIME).exec(value)
  if(!m)throw new TrackError('time',line)
  const t=(Number(m[1]||0)*3600+Number(m[2])*60+Number(m[3]))*1000+Number(m[4])
  if(!Number.isSafeInteger(t))throw new TrackError('time',line)
  return t
}

function check(row,prior,line) {
  if(!Number.isSafeInteger(row.start)||!Number.isSafeInteger(row.end)
    ||row.start<0||row.end<=row.start)throw new TrackError('duration',line)
  if(row.start<prior)throw new TrackError('overlap',line)
  if(typeof row.text!=='string'||!row.text.trim()||row.text.split('\n').some(s=>!s.trim()))
    throw new TrackError('empty',line)
  if(row.text.length>1500)throw new TrackError('length',line)
  // Keep literal comparisons such as 2<x<3. A delimited tag-like
  // construct (including an escaped WebVTT annotation) is ambiguous
  // when re-exported to SRT. Reject it along with timed spans.
  if(/<(?=[^\s=\d.,+−-])[^<>\n]*>|<\d+:\d+|-->|\{\\[^}]*\}|&(?:#(?:\d+|x[0-9a-f]+)|\w+);/iu.test(row.text))
    throw new TrackError('markup',line)
  // Leave directionality of Arabic/Hebrew and emoji shaping to the browser.
  if(/[\x00-\x08\x0b-\x1f\x7f\ufeff\ufffd]/u.test(row.text))
    throw new TrackError('encoding',line)
}

export function parseTrack(source) {
  if(typeof source!=='string'||source.length>2_000_000)throw new TrackError('file')
  const raw=source.replace(/^\uFEFF/u,'').replace(/\r\n?/gu,'\n')
  if(!raw.trim())throw new TrackError('empty')
  const lines=raw.split('\n')
  let i=0
  const blanks=()=>{while(i<lines.length&&!lines[i].trim())i++}
  blanks()
  const isVTT=/^WEBVTT(?:[ \t]|$)/u.test(lines[i])
  const format=isVTT?'vtt':'srt'
  if(isVTT) {
    if(lines[i].includes('-->'))throw new TrackError('header',i+1)
    i++
    if(i<lines.length&&lines[i].trim())throw new TrackError('header',i+1)
    blanks()
  }
  const rows=[]
  while(i<lines.length){
    if(isVTT&&/^NOTE(?:[ \t]|$)/u.test(lines[i])){
      while(i<lines.length&&lines[i].trim()){
        if(lines[i].includes('-->'))throw new TrackError('header',i+1)
        i++
      }
      blanks()
      continue
    }
    // Optional plain SRT index or WebVTT identifier.
    if(!lines[i].includes('-->')){
      if(!isVTT&&!/^\d+$/u.test(lines[i].trim()))throw new TrackError('format',i+1)
      if(isVTT&&/^(?:REGION|STYLE)[ \t]*$/u.test(lines[i]))throw new TrackError('settings',i+1)
      i++
    }
    const line=i+1
    const parts=/^(\S+)[ \t]+-->[ \t]+(\S+)(?:[ \t]+(.+))?$/u.exec((lines[i++]||'').trim())
    if(!parts)throw new TrackError('time',line)
    if(parts[3])throw new TrackError('settings',line)
    const start=readTime(parts[1],format,line),end=readTime(parts[2],format,line)
    const first=i
    while(i<lines.length&&lines[i].trim())i++
    const rawText=lines.slice(first,i).join('\n')
    if(isVTT&&rawText.includes('<'))throw new TrackError('markup',line)
    const text=isVTT?rawText.replace(/&(lt|gt|amp|nbsp|lrm|rlm);/gu,
      (_,name)=>({lt:'<',gt:'>',amp:'&',nbsp:'\u00a0',lrm:'\u200e',rlm:'\u200f'})[name]):rawText
    const row={start,end,text}
    check(row,rows.at(-1)?.end||0,line)
    rows.push(row)
    blanks()
  }
  if(!rows.length)throw new TrackError('empty')
  return rows
}

const two=n=>String(n).padStart(2,'0')
export function timeCode(ms,sep='.') {
  return [two(Math.floor(ms/3600000)),two(Math.floor(ms/60000)%60),two(Math.floor(ms/1000)%60)].join(':')+
    sep+String(ms%1000).padStart(3,'0')
}

function serialize(rows,vtt) {
  if(!Array.isArray(rows)||!rows.length)throw new TrackError('empty')
  let prev=0
  const stamp=t=>timeCode(t,vtt?'.':',')
  const blocks=rows.map((row,i)=>{
    check(row,prev,i+1)
    prev=row.end
    const text=vtt?row.text.replaceAll('&','&amp;').replaceAll('<','&lt;'):row.text
    return (vtt?'':(i+1)+'\n')+stamp(row.start)+' --> '+stamp(row.end)+'\n'+text
  })
  return (vtt?'WEBVTT\n\n':'')+blocks.join('\n\n')+'\n'
}
export const toVTT=rows=>serialize(rows,true)
export const toSRT=rows=>serialize(rows,false)

export function activeCue(rows,ms) {
  let lo=0,hi=rows.length
  while(lo<hi){
    const mid=(lo+hi)>>1
    if(rows[mid].start<=ms)lo=mid+1
    else hi=mid
  }
  return lo&&rows[lo-1].end>ms?lo-1:-1
}

export function neighbors(rows,index,ms) {
  if(index>=0)return {prev:index-1,next:index+1<rows.length?index+1:-1}
  const next=rows.findIndex(row=>row.start>ms)
  return {prev:(next<0?rows.length:next)-1,next}
}
