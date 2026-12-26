const icons={
 folder:'M3 17V6a2 2 0 012-2h5l2 3h7a2 2 0 012 2v1M3 18l2-7h17l-2.1 7.6a2 2 0 01-1.9 1.4H5a2 2 0 01-2-2Z',
 export:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 002 2h12a2 2 0 002-2v-4',
 up:'M12 20V4M5 11l7-7 7 7',
 down:'M12 4v16M5 13l7 7 7-7',
 forward:'M4 12h16M13 5l7 7-7 7',
 angle:'m6 9 6 6 6-6',
 check:'m4 13 5 5L20 6',
 x:'M6 6l12 12M18 6 6 18',
 shield:'M12 2 4 5v6c0 5.7 3 8.4 8 11 5-2.6 8-5.3 8-11V5l-8-3Zm-4 10 3 3 5-6',
 region:'M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5M7 8h10v8H7Z',
 outside:'M3 4h18v11H3zM6 20h12',
 map:'M3 3h7v7H3zM14 4h7v5h-7zM3 14h7v7H3zM14 13h7v8h-7z',
 play:'M6 4 20 12 6 20Z',
 pause:'M7 5h3v14H7zM14 5h3v14h-3z',
 repeat:'M4 4v6h6M4 10a8.5 8.5 0 11.5 6',
 volume:'M4 9h4l5-4v14l-5-4H4ZM16 9q3 3 0 6M19 6q6 6 0 12',
 muted:'M4 9h4l5-4v14l-5-4H4ZM17 10l5 5M22 10l-5 5',
 full:'M4 9V4h5M15 4h5v5M4 15v5h5M20 15v5h-5',
 shrink:'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
 info:'M12 11v5M12 7.5v.1M21 12a9 9 0 11-18 0 9 9 0 0118 0Z',
 help:'M9 9a3 3 0 115 2c-1.2.8-2 1-2 3M12 17v.05M21 12a9 9 0 11-18 0 9 9 0 0118 0Z',
 lock:'M6 10h12a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2v-7a2 2 0 012-2ZM8 10V7a4 4 0 118 0v3M12 14v3',
 plus:'M12 4v16M4 12h16',
 minus:'M4 12h16',
 undo:'M4 10h11a6 6 0 010 12H8M4 10l5-5M4 10l5 5',
 eye:'M2 12C6 3 18 3 22 12 18 21 6 21 2 12ZM15 12a3 3 0 11-6 0 3 3 0 016 0Z',
 hidden:'M3 3l18 18M9 6Q17 3 22 12l-3 4M6 7l-4 5q5 8 14 5',
 book:'M12 6q-5-3-10-1v14q6-1 10 1 4-2 10-1V5q-5-2-10 1Zm0 0v14',
 list:'M8 6h13M8 12h10M8 18h12M3 6h.5M3 12h.5M3 18h.5',
 film:'M4 4h16v16H4zM4 9h16M7 9l4-5m1 5 4-5',
 alert:'M12 3 2 21h20L12 3ZM12 10v4m0 3v.2',
 stats:'M4 20V4m0 16h17M9 16v-4m5 4V6m5 10v-6',
 cc:'M3 5h18v14H3zM10 10a2.5 2.5 0 100 4m8-4a2.5 2.5 0 100 4',
 edit:'m15 5 4 4M4 20l1-5L17 3l4 4L9 19Z',
 original:'M3 4h18v16H3zM7 16h10',
 adaptive:'M3 4h18v16H3zM7 8h10M9 15h6',
 prev:'M5 5v14M19 5 8 12l11 7Z',
 next:'M19 5v14M5 5l11 7-11 7Z',
 earth:'M22 12A10 10 0 112 12a10 10 0 0120 0ZM2 12h20M12 2c6 5 6 15 0 20C6 17 6 7 12 2Z',
 gear:'M3 8h9m4 0h5M3 16h5m4 0h9M16 8a2 2 0 11-4 0 2 2 0 014 0Zm-4 8a2 2 0 11-4 0 2 2 0 014 0Z'
}

export function icon(key,size=20){
  const fill=['play','pause','prev','next'].includes(key)?'currentColor':'none'
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`
}

export function signature(){
  return `<span class="signature" dir="ltr"><svg width="39" height="39" viewBox="0 0 42 42" aria-hidden="true" fill="none">
  <path d="M25 5H12a7 7 0 0 0-7 7v13a7 7 0 0 0 7 7h24" stroke="#234be3" stroke-width="6.5" stroke-linecap="round"/>
  <path d="M15 15h21M15 23h13" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
  <circle cx="35.5" cy="23" r="3.2" fill="#ed7c39"/></svg>CueLedge</span>`
}
export const localize=lang=>(en,es)=>lang==='es'?es:en
export const stamp=ms=>String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')
export const detail=ms=>stamp(ms)+'.'+String(ms%1000).padStart(3,'0').replace(/0{1,2}$/u,'')

export const cueTime=ms=>ms%1000?detail(ms):stamp(ms)

export function buttonIcon(key,text,extra='') {
  return `<button type="button" class="glyph" title="${text}" aria-label="${text}" ${extra}>${icon(key)}</button>`
}
export function setButton(el,key,text) {
  el.setAttribute('aria-label',text)
  el.title=text
  el.innerHTML=icon(key)
}
export function download(data,name,type){
  const file=data instanceof Blob?data:new Blob([data],{type})
  const url=URL.createObjectURL(file)
  const a=document.createElement('a')
  a.href=url;a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export const percent=val=>(val*100)+'%'
export const clamp=(a,min,max)=>Math.max(min,Math.min(max,a))
