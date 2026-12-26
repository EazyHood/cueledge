import {Viewer} from './view.js'
import {unpackMask} from './grid.js'
import {icon,signature,cueTime,localize,download} from './common.js'
import {toVTT,toSRT,neighbors} from './timing.js'

function decode(code){
  return Uint8Array.from(atob(code),c=>c.charCodeAt(0))
}

async function start(){
  const data=JSON.parse(new TextDecoder().decode(decode(document.getElementById('lesson-data').textContent)))
  const {lang,title,rows,type,sample}=data
  const b=localize(lang)
  const scanned=rows.some(r=>r.map)
  const source=document.getElementById('lesson-film')
  const encoded=source.textContent
  const chunks=[]
  for(let i=0;i<encoded.length;i+=131072)chunks.push(decode(encoded.slice(i,i+131072)))
  source.remove()
  const video=new Blob(chunks,{type})
  for(const row of rows)row.map=unpackMask(row.map)
  document.title=title+' · CueLedge'
  const page=document.querySelector('main')
  page.innerHTML=`
  <header>${signature()}<span class="standalone">${icon('lock',16)}${b('Offline lesson','Lección sin conexión')}</span></header>
  <h1 dir="auto"></h1>
  <p class="intro">${scanned?b('Change the text size at any time. Choose Below video to keep the whole picture clear.','Ajusta la letra en cualquier momento. Elige Fuera del vídeo para ver toda la imagen.'):b('Change the text size at any time. Captions stay below the picture.','Puedes ajustar la letra cuando quieras. Los subtítulos se mantienen fuera de la imagen.')}</p>
  <section id="lesson" class="viewer" aria-label="${b('Lesson player','Reproductor')}"></section>
  <div class="transport">
    <button type="button" class="text-btn" id="previous">${icon('prev',16)}${b('Previous caption','Anterior')}</button>
    <span id="position"></span>
    <button type="button" class="text-btn" id="next">${b('Next caption','Siguiente')}${icon('next',16)}</button>
  </div>
  <details open>
    <summary>${b('Transcript','Transcripción')}</summary>
    <ol aria-label="${b('Jump to a caption','Saltar a un subtítulo')}"></ol>
    <div class="files"><button class="btn" id="vtt">${icon('export',16)}WebVTT</button>
      <button class="btn" id="srt">${icon('export',16)}SRT</button></div>
    <p>${b('These plain tracks contain the words and timing. Layout choices stay in the HTML file.','Estas pistas conservan el texto y los tiempos. La posición se guarda en el archivo HTML.')}</p>
  </details>
  <details>
    <summary>${b('About this file','Acerca del archivo')}</summary>
    <p>${scanned?b('The video, text and layout maps are inside this file. A detector sampled frames when the lesson was prepared. Some details may still be hidden. Below video puts all captions outside the picture.','El archivo contiene el vídeo, el texto y los mapas de posición. Un detector analizó una muestra de imágenes al preparar la lección. Puede quedar algún detalle oculto. Fuera del vídeo deja los subtítulos debajo de la imagen.'):b('No frames were scanned. The video and captions are inside this file. Captions stay below the picture.','No se analizaron fotogramas. El vídeo y los subtítulos están dentro de este archivo. El texto se mantiene debajo de la imagen.')}</p>
    <p>${b('With focus in the player use K to play or pause, and left and right arrows to seek. The time slider advances one second per arrow press.','Con el foco en el reproductor, K inicia o pausa. Usa las flechas para avanzar o retroceder. La barra de tiempo se mueve un segundo con cada pulsación.')}</p>
    ${sample?`<p>${b('Silent visual lesson. The sequence shows an idealized lunar cycle, with north up. Timings are approximate.','Lección visual sin audio. El diagrama muestra un ciclo lunar idealizado con el norte arriba. La duración de cada fase es aproximada.')} CGI Moon Kit · NASA Scientific Visualization Studio, Ernie Wright, NASA/GSFC, Lunar Reconnaissance Orbiter, LROC &amp; LOLA. science.nasa.gov/svs/cgi-moon-kit/ · science.nasa.gov/moon/moon-phases/</p>`:''}
    <details><summary>${b('Player and font licenses','Licencias y tipografías')}</summary><pre></pre></details>
  </details>
  <footer>CueLedge · 1.0</footer>`
  const q=s=>page.querySelector(s)
  q('h1').textContent=title
  q('pre').textContent=document.getElementById('notices').textContent
  const list=q('ol')
  const back=q('#previous'),next=q('#next')
  const items=rows.map((row,i)=>{
    const li=document.createElement('li'),button=document.createElement('button')
    const label=document.createElement('span'),text=document.createElement('span')
    label.textContent=cueTime(row.start)
    label.className='time'
    text.textContent=row.text
    text.dir='auto'
    text.lang=data.trackLang||lang
    button.type='button'
    button.append(label,text)
    button.addEventListener('click',()=>{player.jump(row.start);player.reveal()})
    li.append(button);list.append(li)
    return button
  })
  let selected=-1,destinations={prev:-1,next:0}
  function onCue(i,t){
    if(selected>=0)items[selected].removeAttribute('aria-current')
    selected=i
    if(i>=0)items[i].setAttribute('aria-current','true')
    q('#position').textContent=i<0?'—':(i+1)+' / '+rows.length
    destinations=neighbors(rows,i,t)
    back.disabled=destinations.prev<0
    next.disabled=destinations.next<0
  }
  await document.fonts.ready
  const player=new Viewer(q('#lesson'),{...data,video},{onCue})
  function move(delta){
    const i=delta<0?destinations.prev:destinations.next
    if(i>=0)player.jump(rows[i].start)
  }
  back.addEventListener('click',()=>move(-1))
  next.addEventListener('click',()=>move(1))
  q('#vtt').addEventListener('click',()=>download(toVTT(rows),'cueledge.vtt','text/vtt;charset=utf-8'))
  q('#srt').addEventListener('click',()=>download(toSRT(rows),'cueledge.srt','text/plain;charset=utf-8'))
}
start().catch(()=>{
  document.querySelector('main').textContent=document.documentElement.lang==='es'?
    'El archivo está incompleto o el navegador no admite este formato. Abre la descarga original en un navegador moderno.':
    'The file is incomplete or unsupported. Open the original download in a current browser.'
})
