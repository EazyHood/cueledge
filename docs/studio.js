import {Viewer} from './core/view.js'
import {markers} from './core/protect.js'
import {site} from './core/language.js'
import {shell} from './core/shell.js'
import {edits,saveProgress,loadProgress} from './core/review.js'
import {icon,cueTime,detail,download} from './core/common.js'
import {scanLesson} from './core/scan.js'
import {toSRT,toVTT} from './core/timing.js'
import {report} from './core/layout.js'
import {portable} from './core/export.js'

const app=document.getElementById('app')
const q=s=>app.querySelector(s)
const userLang=new URL(location.href).searchParams.get('lang')
const defaultLang=['es','en'].includes(userLang)?userLang:'en'
let lang=defaultLang,i18n,es,b,lesson,viewer,pins,selected=-1,filter='all',jobs,timer,dirty=false
let layout,undo=[],items=[],visible=[],loading=false,writing=false,loadFrom,sourceFile
let reader,unsaved=false
function warnWhileEditing(e){e.preventDefault();e.returnValue=true}
function modified(yes){
  if(unsaved===yes)return
  unsaved=yes
  if(yes)window.addEventListener('beforeunload',warnWhileEditing)
  else window.removeEventListener('beforeunload',warnWhileEditing)
}
const getReader=()=>reader??=fetch('./reader.json').then(r=>{
  if(!r.ok)throw Error('share')
  return r.json()
}).catch(e=>{reader=null;throw e})

const note=txt=>{
  clearTimeout(timer)
  const target=q('#notice')
  target.textContent=txt;target.classList.add('visible')
  timer=setTimeout(()=>target.classList.remove('visible'),3800)
}
const show=(selector,yes=true)=>{q(selector).hidden=!yes}
const act=(selector,fn)=>q(selector).addEventListener('click',fn)
const text=(selector,value)=>{q(selector).textContent=value}
const busy=()=>loading||writing
const activeRow=()=>lesson?.rows[selected]
const pause=()=>{viewer?.media.pause();pins?.close()}
const stepIcon=pos=>({top:'up',bottom:'down',below:'outside'})[pos]
function dialog(heading,content){
  pause()
  text('#general-title',heading)
  q('#general').scrollTop=0
  q('#general-content').innerHTML=content
  const general=q('#general')
  if(!general.open)general.showModal()
  else q('#general [data-close]').focus({preventScroll:true})
}
function only(value){
  filter=value
  for(const key of ['all','risks','pending'])
    q('#'+key).setAttribute('aria-pressed',String(value===key))
  updateList()
}
function select(i,seek=true){
  if(!viewer||!lesson.rows[i])return
  pins.close()
  selected=i
  if(seek)viewer.cue(i)
  refreshSelection(true)
}
function revealPreview(){
  const r=viewer.root.getBoundingClientRect()
  if(innerWidth<=960||r.bottom<80||r.top>innerHeight*.75)viewer.reveal()
}
function sync(i){
  if(!viewer||!pins)return
  if(i!==selected&&pins.active)pins.close()
  selected=i
  pins.redraw()
  refreshSelection(false)
}

function createList(){
  const target=q('#list')
  target.replaceChildren()
  items=lesson.rows.map((row,i)=>{
    const li=document.createElement('li')
    const button=document.createElement('button')
    const code=document.createElement('span'),copy=document.createElement('span'),status=document.createElement('span')
    code.className='time'
    code.textContent=cueTime(row.start)
    copy.className='line-copy';copy.textContent=row.text;copy.dir='auto'
    copy.lang=lesson.trackLang||lang
    status.className='state'
    button.type='button'
    button.append(code,copy,status)
    li.append(button)
    target.append(li)
    button.addEventListener('click',()=>{select(i);revealPreview()})
    return {li,button,copy,status}
  })
}

function updateList(){
  if(!viewer||!layout)return
  const steps=layout.steps
  const num=lesson.rows.length
  const found=steps.filter(s=>s.bottom.reason).length
  const done=lesson.rows.filter(r=>r.checked).length
  text('#count',num)
  text('#risk-line',!lesson.backend?
    b('The fixed layout keeps all captions outside.','La posición fija mantiene el texto fuera del vídeo.'):
    found===0?b('No bottom conflicts found at this size.','No se detectaron conflictos abajo a este tamaño.'):
      b(`${found} of ${num} could cover details or need more space at the bottom.`,
        `En ${found} de ${num}, el texto podría tapar detalles o no caber abajo.`))
  text('#all',b('All','Todos')+' '+num)
  text('#risks',b('At risk','Riesgo')+' '+found)
  text('#pending',b('Unchecked','Pendientes')+' '+(num-done))
  text('#review-count',done+' / '+num+' '+b('reviewed','revisados'))
  q('.track span').style.width=(100*done/num)+'%'
  q('#next-review').disabled=done===num
  visible=[]
  for(const [i,item] of items.entries()){
    const row=lesson.rows[i],s=steps[i]
    const flag=!!lesson.backend&&!!s.bottom.reason
    const place=i18n.position[s.place]
    const status=row.checked?b('Reviewed','Revisado'):flag?b('Check bottom layout','Revisar abajo'):b('Check position','Revisar posición')
    const visibleNow=filter==='all'||filter==='pending'&&!row.checked||filter==='risks'&&flag
    if(visibleNow)visible.push(i)
    item.li.hidden=!visibleNow
    item.button.classList.toggle('flagged',flag&&!row.checked)
    item.button.classList.toggle('checked',row.checked)
    item.status.innerHTML=icon(row.checked?'check':stepIcon(s.place),17)
    item.status.title=status+' · '+place
    item.button.setAttribute('aria-label',detail(row.start)+' · '+row.text+' · '+status+' · '+(lesson.backend?b('Adaptive','Adaptado'):b('Fixed','Fijo'))+' · '+place)
  }
  show('#no-matches',!visible.length)
  text('#no-matches',filter==='pending'?b('All captions reviewed.','Revisaste todos los subtítulos.'):b('No captions match this filter.','Ningún subtítulo coincide con el filtro.'))
  refreshSelection(false)
}
function refreshSelection(clicked){
  if(!layout||!viewer)return
  for(const [i,item] of items.entries()){
    if(selected===i)item.button.setAttribute('aria-current','true')
    else item.button.removeAttribute('aria-current')
  }
  q('#to-list').disabled=!visible.length
  suggest()
  const item=items[selected]
  if(item&&!item.li.hidden&&(clicked||!viewer.media.paused)){
    const list=q('#list'),rect=item.li.getBoundingClientRect(),box=list.getBoundingClientRect()
    if(rect.top<box.top||rect.bottom>box.bottom)
      list.scrollTop+=rect.top-box.top-(box.height-rect.height)*.35
  }
  const row=activeRow()
  for(const key of ['#protect','#preference','#review'])q(key).disabled=!row
  q('#undo').disabled=!undo.length
  q('#map').disabled=!lesson.backend
  show('#areas',!!row?.keep.length)
  q('.preferences').hidden=!row
  if(!row){
    q('#decision').classList.remove('warning')
    q('#decision').innerHTML=icon('cc')
    text('#cue-heading',b('No caption at this point','Sin subtítulo en este instante'))
    text('#explanation',b('Select a caption to inspect it.','Selecciona un subtítulo para revisarlo.'))
    return
  }
  const choice=layout.steps[selected]
  const {position,reason}=i18n
  const original=viewer.mode==='original',fixed=viewer.mode==='fixed'
  let description=reason[choice.reason]
  if(original&&choice.bottom.reason&&lesson.backend){
    description=choice.bottom.reason==='fit'?b('This cue is too tall for an overlay. Showing it outside.','El texto es demasiado alto. Se muestra fuera del vídeo.'):
      b('The bottom position may hide a detail. Try Adaptive.','El texto inferior puede ocultar un detalle. Prueba Adaptado.')
  }else if(original)description=lesson.backend?reason.clear:reason.missing
  else if(fixed)description=b('All captions stay outside the picture.','El texto se mantiene fuera de la imagen.')
  else if(choice.bottom.reason==='ink'&&choice.reason!=='fallback'&&choice.reason!=='pin'){
    description=b('The bottom position overlaps a possible label.','El texto inferior se cruza con un posible rótulo.')
  }
  q('#decision').classList.toggle('warning',original&&!!choice.bottom.reason)
  q('#decision').innerHTML=icon(original&&choice.bottom.reason?'alert':stepIcon(viewer.place)||'cc')
  text('#cue-heading',b('Caption ','Subtítulo ')+(selected+1)+' · '+position[viewer.place])
  text('#explanation',description)
  q('#preference').value=row.pin
  const review=q('#review')
  review.setAttribute('aria-pressed',String(row.checked))
  review.innerHTML=icon('check',17)+(row.checked?b('Reviewed','Revisado'):b('Mark reviewed','Marcar revisado'))
  q('#protect').disabled=!lesson.backend||row.keep.length>=12
  const areas=q('#areas')
  areas.replaceChildren()
  row.keep.forEach((_,j)=>{
    const remove=document.createElement('button')
    remove.className='keep-token'
    remove.type='button'
    remove.innerHTML=icon('shield',15)+b('Area ','Zona ')+(j+1)+icon('x',14)
    remove.setAttribute('aria-label',b('Remove protected area ','Eliminar zona protegida ')+(j+1))
    remove.addEventListener('click',()=>{
      edit(selected,r=>{r.keep.splice(j,1)})
      q('#protect').focus({preventScroll:true})
    })
    areas.append(remove)
  })
}
function edit(index,change,check=false){
  viewer.media.pause()
  const row=lesson.rows[index]
  undo.push({index,keep:row.keep.slice(),pin:row.pin,checked:row.checked})
  if(undo.length>100)undo.shift()
  change(row)
  if(!check)row.checked=false
  dirty=true
  if(!lesson.sample)modified(true)
  if(!check&&lesson.backend&&viewer.mode!=='auto')viewer.setMode('auto')
  viewer.reflow(true)
  pins.redraw()
}
function undoEdit(){
  if(pins.active||!undo.length)return
  let {index,batch,...before}=undo.pop()
  if(batch){
    batch.forEach((state,i)=>Object.assign(lesson.rows[i],state))
    if(index<0)index=0
  }else Object.assign(lesson.rows[index],before)
  if(!lesson.sample)modified(true)
  dirty=true
  viewer.reflow(true);only('all')
  select(index)
  note(b('Last edit undone.','Se deshizo el último cambio.'))
}
function toggleDrawing(flag){
  show('#drawing',flag)
  q('.scan-bar').hidden=flag
  q('.cue-work').hidden=flag
  for(const selector of ['.mode-bar','.control-bar','.review'])q(selector).inert=flag
  if(!flag)q('#protect').focus({preventScroll:true})
}
function toggleMap(){
  const flag=!pins.preview
  pins.setPreview(flag)
  const btn=q('#map')
  btn.setAttribute('aria-pressed',String(flag))
  btn.innerHTML=icon(flag?'hidden':'eye',18)+(flag?b('Hide detections','Ocultar detecciones'):b('Show detections','Ver detecciones'))
  if(flag)note(b('Orange marks show possible writing across the sampled frames.','El naranja indica posible texto en los fotogramas analizados.'))
}

function suggest(){
  const start=lesson.sample&&selected===0&&layout.steps[selected]?.bottom.reason==='ink'
  const guide=!lesson.backend?b('Fixed layout. Captions stay outside the picture.','Posición fija. Los subtítulos se mantienen fuera del vídeo.'):
    viewer.mode==='fixed'?b('Below video keeps all captions in one place.','Fuera del vídeo mantiene los subtítulos en el mismo lugar.'):
    viewer.mode==='original'?b('Try Adaptive and check the same frame.','Prueba Adaptado y compara el mismo fotograma.'):
    start&&viewer.place!=='below'?b('Switch to Original. Can you still read the fraction?', 'Cambia a Original. ¿Sigues viendo la fracción?'):
    b('Check unflagged captions too. The model may miss a cursor.','Revisa también los textos sin alerta. El modelo puede omitir un cursor.')
  if(q('#guide-line').textContent!==guide)text('#guide-line',guide)
}

function install(data,at=0,prior={}){
  // Do not let a replaced video fire a late seek or playback event.
  viewer?.destroy()
  lesson=data;viewer=null;pins=null;layout=null;selected=-1
  show('#load',false);show('#workspace')
  text('#name',lesson.title)
  show('#sample',lesson.sample)
  show('#map',!!lesson.backend);show('#protect',!!lesson.backend)
  show('.preference',!!lesson.backend);show('#report',!!lesson.backend);show('#risks',!!lesson.backend)
  text('#coverage',lesson.backend?
    b(`${lesson.total} frames sampled locally. The detector can miss details or flag patterns. Protect important areas by hand.`,
      `Se analizaron ${lesson.total} fotogramas en tu dispositivo. El detector puede omitir texto o confundir patrones. Protege a mano las zonas clave.`):
    b('Fixed layout selected. No frames were scanned.', 'Elegiste una posición fija. No se analizaron fotogramas.'))
  viewer=new Viewer(q('#preview'),lesson,{
    editor:true,onCue:sync,onLayout:l=>{layout=l;updateList()},
    onMode:()=>refreshSelection(false),
    onPlay:()=>{pins?.close();pins?.redraw()}
  })
  pins=markers(viewer,b,(i,r)=>{
    edit(i,row=>row.keep.push(r))
    note(b('Area protected for this caption at all text sizes.','Zona protegida para este subtítulo en todos los tamaños.'))
  },()=>toggleDrawing(false))
  createList()
  viewer.media.addEventListener('pause',pins.redraw,{signal:viewer.life.signal})
  selected=viewer.index
  q('#map').setAttribute('aria-pressed','false')
  q('#map').innerHTML=icon('eye',18)+b('Show detections','Ver detecciones')
  if(!lesson.backend)viewer.setMode('fixed')
  if(prior.mode)viewer.setMode(prior.mode)
  if(prior.scale)viewer.setScale(prior.scale)
  if(at)viewer.jump(at)
  only('all')
  viewer.sync(true)
  q('#export').disabled=false
  q('#language').disabled=false
  getReader().catch(()=>{})
}

function progressLine(box,value,n=0,total=0){
  box.querySelector('.progress-copy').textContent=value
  const progress=box.querySelector('progress')
  progress.hidden=false
  if(total){progress.max=total;progress.value=n}
  else progress.removeAttribute('value')
}

async function loadLesson(sample,initial=false){
  if(writing)return
  jobs?.abort()
  const request=jobs=new AbortController()
  const signal=request.signal
  const pane=q(initial?'#load':'#scanning')
  const form=q('#import-box')
  loading=true
  q('#language').disabled=true
  q('#export').disabled=true
  show('#retry',false);show('#import-error',false)
  if(initial){
    text('#load-title',b('Opening the sample…','Abriendo el ejemplo…'))
    show('#load')
  }else{
    show('#load-form',false);show('#scanning')
  }
  progressLine(pane,b('Preparing video and captions…','Preparando el vídeo y los subtítulos…'))
  const skip=!sample&&q('#skip-scan').checked
  try{
    let video,track,title
    if(sample){
      const fetchSample=async(ext,type)=>{
        const name='quarter-'+lang+'.'+ext
        const resp=await fetch('./lesson/'+name,{signal})
        if(!resp.ok)throw Error('connection')
        return new File([await resp.blob()],name,{type})
      }
      ;[video,track]=await Promise.all([fetchSample('mp4','video/mp4'),fetchSample('vtt','text/vtt')])
      title=i18n.sampleTitle
    }else{
      video=q('#video-file').files[0]
      track=q('#track-file').files[0]
      title=q('#title-in').value.trim()||b('My lesson','Mi lección')
    }
    signal.throwIfAborted()
    const data=await scanLesson({video,track,signal,skip,progress(n,total,i,count){
      progressLine(pane,b(`Checking caption ${i} of ${count} · ${n} / ${total} frames`,`Revisando subtítulo ${i} de ${count} · ${n} / ${total} imágenes`),n,total)
    }})
    await document.fonts.ready
    signal.throwIfAborted()
    loadFrom=sample?'sample':'custom'
    sourceFile=video
    undo=[];dirty=false;modified(false)
    const trackLang=sample?lang:q('#track-lang').value
    install({...data,sample,lang,title,trackLang})
    if(form.open)form.close()
    q('#load-form').reset()
    if(!initial)q('#name').scrollIntoView({block:'nearest'})
  }catch(e){
    if(signal.aborted)return
    const message=i18n.message(e)
    if(initial){
      text('#load-title',b('The sample did not open','El ejemplo no se abrió'))
      text('#load .progress-copy',message)
      show('#load .progress',false);show('#retry')
    }else{
      text('#import-error',message)
      show('#import-error')
    }
  }finally{
    if(jobs===request){
      jobs=null;loading=false
      q('#language').disabled=false
      q('#export').disabled=!lesson
      show('#load-form');show('#scanning',false)
    }
  }
}

function openFiles(){
  if(writing)return
  pause()
  if(loading&&!lesson){
    jobs?.abort()
    text('#load-title',b('Choose a video and its captions','Elige un vídeo y sus subtítulos'))
    text('#load .progress-copy','')
    show('#load .progress',false);show('#retry')
    show('#load-form');show('#scanning',false)
  }
  show('#replace-note',dirty||loadFrom==='custom')
  show('#replace-check',unsaved)
  const confirm=q('#replace-confirm')
  confirm.checked=false
  confirm.required=unsaved
  q('#sample-open').disabled=unsaved
  show('#import-error',false)
  q('#import-box').showModal()
}

function evidence(){
  return [100,150,200].map(n=>{
    const l=viewer.layoutFor(n)
    return {...report(l),choices:l.steps.map((s,i)=>({n:i+1,place:s.place,bottomConflict:s.bottom.reason}))}
  })
}
function compare(){
  const list=evidence()
  const body=list.map(row=>`<tr><th scope="row">${row.scale}%</th><td>${row.original} / ${row.cues}</td><td>${row.top}</td><td>${row.bottom}</td><td>${row.below}</td><td>${row.changes}</td></tr>`).join('')
  dialog(b('Check three text sizes','Compara tres tamaños'),`
    <p>${b(`The original bottom caption may hide a label, cross a protected area or run out of space. This is a prediction at ${list[0].width} × ${list[0].height} CSS pixels.`,
    `El subtítulo original puede ocultar un rótulo, invadir una zona protegida o no caber. Es una estimación a ${list[0].width} × ${list[0].height} píxeles CSS.`)}</p>
    <div class="scrollable" role="region" aria-label="${b('Comparison by text size','Comparativa por tamaño')}" tabindex="0"><table>
      <caption>${b('Original conflicts and adaptive positions','Riesgos en el original y posiciones adaptadas')}</caption>
      <thead><tr><th>${b('Size','Letra')}</th><th>${b('At risk','Riesgo')}</th><th>${b('Top','Arriba')}</th><th>${b('Bottom','Abajo')}</th><th>${b('Outside','Fuera')}</th><th>${b('Moves','Cambios')}</th></tr></thead>
      <tbody>${body}</tbody></table></div>
    <p>${b('A move is a change in position between consecutive captions. If tracking the text gets tiring, choose Below video when exporting. Students can switch back to Adaptive.', 'Los cambios indican cuántas veces se mueve el texto entre subtítulos consecutivos. Si cuesta seguirlo, elige una posición fija al exportar. El estudiante podrá volver a Adaptado.')}</p>
    <p class="fine">${b('The report includes positions and counts, without your video, words or file names.','El informe incluye posiciones y recuentos. Omite el vídeo, el texto y los nombres de archivo.')}</p>
    <div class="actions"><button id="save-report" class="btn">${icon('export',17)}${b('Save report','Guardar informe')} · JSON</button></div>`)
  act('#save-report',()=>download(JSON.stringify({version:1,frames:lesson.total,
    method:lesson.backend?'CueLedge Text 2':'fixed',layouts:list},null,2)+'\n','cueledge-layouts.json','application/json'))
}

function files(){
  dialog(b('Lesson files','Archivos de la lección'),`
    <p>${b('Plain caption tracks keep the timing and words. To include responsive placement, export the HTML lesson instead.','Las pistas conservan tiempos y palabras. La colocación adaptativa se incluye al exportar la lección HTML.')}</p>
    <div class="downloads">
    ${lesson.sample?`<button class="btn" id="source-video">${icon('film',18)}${b('Sample video','Vídeo de ejemplo')} · MP4</button>`:''}
    <button class="btn" id="source-vtt">${icon('export',18)}WebVTT</button>
    <button class="btn" id="source-srt">${icon('export',18)}SRT</button>
    </div>`)
  const root=lesson.sample?'quarter-'+lesson.lang:'captions'
  if(lesson.sample)act('#source-video',()=>download(sourceFile,root+'.mp4'))
  act('#source-vtt',()=>download(toVTT(lesson.rows),root+'.vtt','text/vtt;charset=utf-8'))
  act('#source-srt',()=>download(toSRT(lesson.rows),root+'.srt','text/plain;charset=utf-8'))
}

function progressFiles(){
  dialog(b('Review file','Archivo de revisión'),`
    <p>${b('Keep your marks, position preferences and review progress. For the next session, open the same video and captions first.','Guarda las zonas, posiciones preferidas y el avance de la revisión. En otra sesión, abre primero el mismo vídeo y los mismos subtítulos.')}</p>
    <p class="fine">${b('This file contains layout choices and two fingerprints for matching your files. It leaves out the video, text, title and file names. Keep the originals.','El archivo contiene los ajustes y dos huellas para identificar el material. Omite el vídeo, los textos, el título y los nombres de archivo. Conserva los originales.')}</p>
    <div class="downloads"><button id="save-progress" class="btn">${icon('export',17)}${b('Save review','Guardar revisión')} · JSON</button></div>
    <label class="field">${b('Resume a previous review','Retomar una revisión anterior')}
      <input type="file" accept=".json" id="progress-file">
      <small>${b('Restoring replaces these marks and positions. Undo will recover the current ones. Check the layout again if the screen has changed.','Se sustituirán las marcas y posiciones actuales. Puedes recuperarlas con Deshacer. Comprueba el resultado si la pantalla cambió.')}</small>
    </label>
    <p role="status" id="progress-status"></p>
    <div class="actions"><button class="btn primary" disabled id="resume">${b('Restore review','Recuperar revisión')}</button></div>`)
  const save=q('#save-progress'),resume=q('#resume'),file=q('#progress-file'),status=q('#progress-status')
  const update=()=>{status.textContent='';resume.disabled=!file.files.length}
  file.addEventListener('change',update)
  const messages={
    context:b('Open the editor over HTTPS or localhost to compare files on your device.','Abre el editor por HTTPS o localhost para comparar los archivos en tu dispositivo.'),
    pair:b('This review belongs to a different video or subtitle track. No edits changed.','Esta revisión corresponde a otro vídeo o a otra pista. Se mantuvieron tus ajustes.'),
    mode:b('The scan setting differs. Reopen with the same scan setting as before.','El modo de análisis es diferente. Vuelve a abrir la lección con el mismo ajuste.'),
    plan:b('Choose a valid CueLedge review file. No changes made.','Elige un archivo de revisión de CueLedge válido. No se hicieron cambios.')
  }
  async function run(recover){
    if(busy())return
    const close=q('#general [data-close]')
    writing=true
    close.disabled=save.disabled=file.disabled=resume.disabled=true
    status.className='fine'
    status.textContent=b('Checking the files locally…','Comprobando los archivos en tu dispositivo…')
    try{
      if(!recover){
        download(await saveProgress(lesson),'cueledge-review.json')
        status.textContent=b('Review prepared. Keep it with your originals.','Revisión preparada. Guárdala junto con los originales.')
      }else{
        const incoming=await loadProgress(file.files[0],lesson)
        undo.push({index:selected,batch:edits(lesson.rows)})
        if(undo.length>100)undo.shift()
        incoming.forEach((state,i)=>Object.assign(lesson.rows[i],state))
        dirty=true
        if(lesson.backend)viewer.setMode('auto')
        viewer.reflow(true);pins.redraw();only('all')
        const first=incoming.findIndex(r=>!r.checked)
        select(Math.max(first,0))
        q('#general').close()
        note(b('Review restored. Undo to return to your last edits.','Revisión recuperada. Deshacer restaura los ajustes anteriores.'))
      }
      modified(false)
    }catch(error){
      status.className='problem'
      status.textContent=messages[error.message]||b('Could not open these files. Retry from your originals.','No se pudieron abrir los archivos. Vuelve a probar con los originales.')
    }finally{
      close.disabled=save.disabled=file.disabled=writing=false
      resume.disabled=!file.files.length
    }
  }
  act('#save-progress',()=>run(false))
  act('#resume',()=>run(true))
}

function tryPlayer(bytes){
  const dialog=q('#tryout'),well=q('.preview-wrap')
  const spot=document.createElement('iframe')
  const url=URL.createObjectURL(bytes)
  spot.title=b('Exported lesson','Lección exportada')
  spot.sandbox='allow-scripts allow-downloads'
  spot.allowFullscreen=true
  const resize=phone=>{
    well.classList.toggle('narrow',phone)
    q('#preview-fluid').setAttribute('aria-pressed',String(!phone))
    q('#preview-phone').setAttribute('aria-pressed',String(phone))
  }
  resize(false)
  q('#preview-fluid').onclick=()=>resize(false)
  q('#preview-phone').onclick=()=>resize(true)
  spot.src=url
  well.replaceChildren(spot)
  dialog.addEventListener('close',()=>{
    spot.remove()
    URL.revokeObjectURL(url)
  },{once:true})
  dialog.showModal()
}

function share(){
  if(!lesson||busy())return
  const remaining=lesson.rows.filter(row=>!row.checked).length
  dialog(b('Export lesson','Exportar lección'),`
   <p>${b('One HTML file with video and transcript. Students can open it offline in a browser.','Un HTML con vídeo y transcripción. El alumnado puede abrirlo sin conexión en el navegador.')}</p>
   <label class="field">${b('Title in the player','Título en el reproductor')}
     <input id="final-title" type="text" maxlength="96">
   </label>
   <div class="export-info">${icon('lock',22)}<p>${b('The download includes the entire original video with its audio and metadata, captions and saved layout choices. Share it only where you have permission.','La descarga incluye el vídeo original con su audio y metadatos, los subtítulos y tus preferencias. Compártela solo donde tengas permiso.')}</p></div>
   <label class="field" ${lesson.backend?'':'hidden'}>${b('Starting position','Posición inicial')}
     <select id="initial-layout">
       <option value="auto">${b('Adaptive','Adaptado')}</option>
       <option value="fixed">${b('Below video · no changes in position','Fuera del vídeo · sin cambios de posición')}</option>
     </select>
     <small>${b('Starts at 100%. Students can change the position and size.','Comienza al 100 %. Cada estudiante puede cambiar la posición y el tamaño.')}</small>
   </label>
   ${lesson.backend?'':'<p>'+b('The captions will stay below the picture.','Los subtítulos quedarán fuera de la imagen.')+'</p>'}
   <p class="fine">${remaining?b(`${remaining} captions still unchecked. The file is for viewing. Keep your originals to create a new version.`,`Quedan ${remaining} subtítulos por revisar. Es un archivo para ver la lección. Guarda los originales por si quieres crear otra versión.`):
   b('All cues marked as reviewed. Keep the original files for future edits.','Marcaste toda la pista como revisada. Conserva los originales para futuras ediciones.')}</p>
   <button class="foot-link" id="keep-review">${b('Want to continue editing later? Save your review.','¿Quieres seguir editando más tarde? Guarda tu revisión.')}</button>
   <p id="save-status" role="status"></p>
   <div class="actions export-actions"><button class="btn" id="preview-html">${icon('eye',18)}${b('Student view','Vista del estudiante')}</button><button class="btn primary" id="download-html">${icon('export',18)}
   ${b('Download HTML','Descargar HTML')} · ≈ ${(lesson.video.size*4/3/1048576+.15).toFixed(1)} MiB</button></div>`)
  const title=q('#final-title')
  title.value=lesson.title
  act('#keep-review',progressFiles)
  const save=q('#download-html'),preview=q('#preview-html'),status=q('#save-status')
  const initial=q('#initial-layout')
  initial.value=viewer.mode==='fixed'?'fixed':'auto'
  let ready,pastTitle,pastLayout
  async function pack(tryout){
    if(writing)return
    save.disabled=title.disabled=initial.disabled=preview.disabled=writing=true
    status.textContent=b('Packing your player…','Preparando el reproductor…')
    q('#general [data-close]').disabled=true
    try{
      const name=title.value.trim()||lesson.title
      const startBelow=initial.value==='fixed'
      if(!ready||pastTitle!==name||pastLayout!==startBelow)ready=await portable({...lesson,title:name,startBelow},await getReader())
      pastTitle=name;pastLayout=startBelow
      if(tryout){
        status.textContent=''
        tryPlayer(ready)
      }else{
        download(ready,'cueledge-'+(lesson.sample?'quarter-':'lesson-')+lang+'.html')
        lesson.title=name;text('#name',name)
        status.textContent=unsaved?
          b('Student file prepared. To resume editing later, also save the review as JSON.','Archivo para estudiantes preparado. Para retomar la edición, guarda también la revisión en JSON.'):
          b('File prepared. Open the HTML in your browser to check it.','Archivo preparado. Abre el HTML en tu navegador para revisarlo.')
      }
    }catch{
      status.textContent=i18n.errors.share
    }finally{
      q('#general [data-close]').disabled=false
      save.disabled=title.disabled=initial.disabled=preview.disabled=writing=false
    }
  }
  save.addEventListener('click',()=>pack(false))
  preview.addEventListener('click',()=>pack(true))
}

function help(){
  dialog(b('How CueLedge works','Cómo funciona CueLedge'),`
    <ol class="how-list">
      <li><strong>${b('Check the bottom edge.','Revisa el borde inferior.')}</strong>
        ${b('Switch between Original and Adaptive. Increase the text size. A caption that fits on your screen can hide a label on another.','Alterna entre Original y Adaptado. Aumenta la letra. Un subtítulo que cabe en tu pantalla puede tapar un rótulo en otra.')}</li>
      <li><strong>${b('Inspect a caption.','Inspecciona un subtítulo.')}</strong>
        ${b('Orange highlights show likely writing in up to seven sampled frames. The model can miss a cursor, symbol or moving object. Play the full clip to check.','El naranja indica posible texto en un máximo de siete fotogramas por subtítulo. El modelo puede omitir un puntero, un símbolo o un objeto en movimiento. Reproduce el vídeo completo.')}</li>
      <li><strong>${b('Protect what matters.','Protege lo importante.')}</strong>
        ${b('Select Protect area, then drag or use the arrow keys. Saved areas apply to that caption. They override your preferred position in Adaptive. Original still shows the comparison.','Elige Proteger zona y arrastra o usa las flechas. Cada zona se guarda para ese subtítulo. En Adaptado tiene prioridad sobre tu posición preferida. Original conserva la comparación.')}</li>
      <li><strong>${b('Give readers control.','Dale el control al lector.')}</strong>
        ${b('Export a single HTML file. It recalculates the layout on the student’s screen. Below video always leaves the image free. For very tall captions the preview also uses that position.','Exporta un solo HTML. Las posiciones se recalculan en la pantalla de cada estudiante. Fuera del vídeo deja libre la imagen. La vista previa también usa esa posición si el texto es demasiado alto.')}</li>
    </ol>
    <p>${b('Use K to play or pause when the player has focus. Arrow keys seek by five seconds, or one second on the slider.','Con el foco en el reproductor, K inicia o pausa. Las flechas avanzan o retroceden cinco segundos, o uno en la barra de tiempo.')}</p>
    <p class="fine">${b('Clips up to 10 minutes, 60 MiB, 160 plain captions. Reviews and changes live in this tab until you leave or replace the lesson.','Vídeos de hasta 10 minutos, 60 MiB y 160 subtítulos de texto plano. Las revisiones y los cambios duran hasta cerrar esta pestaña o reemplazar la lección.')}</p>`)
}
function credits(){
  dialog(b('Sources & licenses','Fuentes y licencias'),`
   <p>${b('CueLedge is an independent project by EazyHood. The example is a silent, illustrated lesson. The orbit timing is approximate, the view has north up, and the sizes and distances in the light diagram are illustrative.','CueLedge es un proyecto independiente de EazyHood. La lección de muestra es visual y sin audio. Los tiempos son aproximados, el norte aparece arriba y el diagrama muestra la dirección de la luz sin distancias a escala.')}</p>
   <p>${b('Color and terrain data','Datos de color y relieve')} · <a target="_blank" rel="noopener noreferrer" href="https://science.nasa.gov/svs/cgi-moon-kit/">CGI Moon Kit</a>, NASA’s Scientific Visualization Studio, Ernie Wright, NASA/GSFC, Lunar Reconnaissance Orbiter, LROC &amp; LOLA. <a target="_blank" rel="noopener noreferrer" href="https://science.nasa.gov/moon/moon-phases/">NASA · Moon phases</a>.</p>
   <p>${b('On-device model trained on synthetic graphics with PyTorch. Its predictions locate possible text. The detector does not transcribe audio or read words.','Modelo local entrenado en gráficos sintéticos con PyTorch. Señala posibles zonas de texto. No transcribe audio ni lee palabras.')}</p>
   <p><a href="https://github.com/EazyHood/cueledge/blob/main/guide/model-card.md" rel="noopener noreferrer" target="_blank">${b('Read the independent test results','Ver las pruebas independientes')}</a></p>
   <p>MIT · <a href="https://github.com/EazyHood/cueledge" target="_blank" rel="noopener noreferrer">CueLedge</a>. OFL · <a href="./art/atkinson-license.txt">Atkinson Hyperlegible Next</a>, <a href="./art/space-license.txt">Space Grotesk</a>, <a href="./art/mono-license.txt">IBM Plex Mono</a>.</p>`)
}

function changeLanguage(){
  if(busy())return
  pause()
  const change=()=>{
    const prior={mode:viewer?.mode,scale:viewer?.scale}
    const at=viewer?.clock()||0
    viewer?.destroy()
    viewer=null;pins=null
    lang=es?'en':'es'
    const url=new URL(location.href)
    url.searchParams.set('lang',lang)
    history.replaceState(null,'',url)
    mount()
    if(lesson&&!lesson.sample)install({...lesson,lang},at,prior)
    else{
      lesson=null
      loadLesson(true,true)
    }
  }
  if(dirty&&lesson?.sample){
    dialog(b('Switch sample language?','¿Cambiar el idioma del ejemplo?'),`
      <p>${b('The translated sample uses a different video. Switching clears edits to this sample.','El ejemplo traducido utiliza otro vídeo. Si cambias de idioma perderás los ajustes de la muestra.')}</p>
      <div class="actions"><button class="btn primary" id="switch">${b('Open Spanish sample','Abrir ejemplo en inglés')}</button></div>`)
    act('#switch',()=>{q('#general').close();change()})
  }else change()
}

function mount(){
  i18n=site(lang);({es,b}=i18n)
  document.documentElement.lang=lang
  document.title='CueLedge · '+b('Caption check','Revisión de subtítulos')
  app.innerHTML=shell(i18n)
  act('#open',openFiles)
  act('#language',changeLanguage)
  act('#how',help);act('#credits',credits)
  act('#source-files',files)
  act('#progress-files',progressFiles)
  act('#to-list',()=>{
    const i=visible.includes(selected)?selected:visible[0]
    const item=items[i]
    if(!item)return
    item.button.focus({preventScroll:true})
    item.button.scrollIntoView({block:'center'})
  })
  act('#report',compare);act('#export',share)
  for(const key of ['all','risks','pending'])act('#'+key,()=>only(key))
  act('#map',toggleMap)
  act('#undo',undoEdit)
  act('#protect',()=>{
    if(!activeRow())return
    toggleDrawing(true)
    pins.begin()
  })
  act('#cancel-draw',()=>pins.close())
  act('#save-draw',()=>pins.close(true))
  act('#review',()=>{
    if(!activeRow())return
    edit(selected,row=>row.checked=!row.checked,true)
    if(filter==='pending'&&activeRow().checked&&visible.length){
      select(visible.find(i=>i>selected)??visible[0])
    }
  })
  act('#next-review',()=>{
    const pending=lesson.rows.map((r,i)=>r.checked?-1:i).filter(i=>i!==-1)
    const next=pending.find(i=>i>selected)??pending[0]
    if(!visible.includes(next))only('all')
    select(next);revealPreview()
  })
  q('#preference').addEventListener('change',e=>activeRow()&&edit(selected,row=>row.pin=e.target.value))
  const form=q('#import-box')
  form.addEventListener('cancel',e=>{
    if(loading){e.preventDefault();jobs.abort()}
  })
  form.addEventListener('close',()=>{if(loading)jobs?.abort()})
  q('#general').addEventListener('cancel',e=>{if(writing)e.preventDefault()})
  app.querySelectorAll('[data-close]').forEach(btn=>btn.addEventListener('click',()=>btn.closest('dialog').close()))
  q('#load-form').addEventListener('submit',e=>{e.preventDefault();loadLesson(false)})
  act('#sample-open',()=>loadLesson(true))
  q('#replace-confirm').addEventListener('change',e=>{q('#sample-open').disabled=unsaved&&!e.target.checked})
  act('#before-replace',()=>{form.close();progressFiles()})
  act('#retry',()=>loadLesson(true,true))
  act('#cancel-load',()=>jobs?.abort())
}

mount()
loadLesson(true,true)
