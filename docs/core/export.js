import {packMask} from './grid.js'

export function serializeLesson(lesson) {
  const {lang,width,height,title,duration,sample,type}=lesson
  if(!['en','es'].includes(lang)||!['video/mp4','video/webm'].includes(type))throw Error('Invalid file')
  const trackLang=lesson.trackLang
  if(trackLang&&!['es','en','und'].includes(trackLang))throw Error('Unknown caption language')
  return {lang,...(lesson.startBelow===true&&{startBelow:true}),...(trackLang&&{trackLang}),width,height,title,duration,sample,type,rows:lesson.rows.map(row=>({
    start:row.start,end:row.end,text:row.text,keep:row.keep,pin:row.pin,map:packMask(row.map)
  }))}
}

function base64(input) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result.slice(reader.result.indexOf(',')+1))
    reader.onerror=()=>reject(Error('file'))
    reader.readAsDataURL(input)
  })
}

// The only dynamic portions are a validated language, a nonce, and two
// base64 data blocks. No user-provided field becomes code or markup.
export async function portable(lesson,assets) {
  const {css,js,notices}=assets
  const data=serializeLesson(lesson)
  const nonce=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))))
  const payload=await base64(new Blob([JSON.stringify(data)]))
  const bytes=await base64(lesson.video)
  return new Blob([`<!doctype html>
<html lang="${data.lang}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; font-src data:; media-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>CueLedge</title><style>${css}</style></head>
<body><main><noscript>Enable JavaScript in a browser to open this local lesson. Activa JavaScript para abrir la lección en tu navegador.</noscript></main>
<script type="application/octet-stream" id="lesson-data">`,payload,`</script>
<script type="application/octet-stream" id="lesson-film">`,bytes,`</script>
<script type="text/plain" id="notices">`,notices,`</script>
<script nonce="${nonce}">`,js,`</script></body></html>`],{type:'text/html;charset=utf-8'})
}
