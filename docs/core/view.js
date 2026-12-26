import {activeCue} from './timing.js'
import {measure,sizes,actualPlace,wideSize} from './layout.js'
import {localize,icon,stamp,buttonIcon,setButton,clamp} from './common.js'

// Shared renderer. Exactly the same measurement and placement code runs
// after export, even with file: URLs, a changed font size or no internet.
export class Viewer {
  constructor(root,lesson,{editor=false,onCue=()=>{},onLayout=()=>{},onMode=()=>{},onPlay=()=>{}}={}){
    this.root=root
    this.lesson=lesson
    this.editor=editor
    const scanned=lesson.rows.some(row=>row.map)
    this.mode=scanned&&(editor||lesson.startBelow!==true)?'auto':'fixed'
    this.scale=100
    this.index=-1
    this.measures=new Map()
    this.onCue=onCue
    this.onLayout=onLayout
    this.onMode=onMode
    this.onPlay=onPlay
    this.life=new AbortController()
    const signal=this.life.signal
    const b=this.b=localize(lesson.lang)
    const modes=editor?[['original',b('Original','Original')],['auto',b('Adaptive','Adaptado')],['fixed',b('Below video','Fuera del vídeo')]]:
      [['auto',b('Adaptive','Adaptado')],['fixed',b('Below video','Fuera del vídeo')],['off',b('Off','Sin texto')]]
    if(!scanned)modes.splice(modes.findIndex(([key])=>key==='auto'),1)
    root.innerHTML=`
      <div class="mode-bar">
        <div class="seg" role="group" aria-label="${b('Caption position','Posición del subtítulo')}">
        ${modes.map(([key,label])=>`<button type="button" data-mode="${key}" aria-pressed="${key===this.mode}">${label}</button>`).join('')}
        </div>
        <label class="size-menu"><span class="type-icon" aria-hidden="true">Aa</span>
          <span class="sr">${b('Text size','Tamaño del texto')}</span>
          <select class="size-control">${sizes.map(n=>`<option value="${n}">${n}%</option>`).join('')}</select>
          ${icon('angle',15)}
        </label>
      </div>
      <div class="player-well">
        <div class="image">
          <video preload="auto" playsinline disablepictureinpicture aria-label="${b('Lesson video','Vídeo de la lección')}"></video>
          <div class="on-frame"><span dir="auto" class="words" hidden></span></div>
        </div>
        <div class="control-bar">
          ${buttonIcon('play',b('Play','Reproducir'),'data-control="play"')}
          <output class="elapsed" aria-live="off"></output>
          <input type="range" step="0.01" value="0" min="0" class="seek" aria-label="${b('Video position','Posición en el vídeo')}">
          <span class="runtime"></span>
          ${lesson.sample?'':buttonIcon('volume',b('Mute','Silenciar'),'data-control="mute"')}
          ${buttonIcon('full',b('Full screen','Pantalla completa'),'data-control="full"')}
        </div>
        <div class="off-frame" hidden><span dir="auto" class="words"></span></div>
        <div class="view-err" role="alert" hidden></div>
      </div>`
    const q=s=>root.querySelector(s)
    this.well=q('.player-well')
    this.area=q('.image')
    this.overlay=q('.on-frame .words')
    this.outside=q('.off-frame')
    this.outsideWords=q('.off-frame .words')
    this.outside.tabIndex=0
    this.outside.setAttribute('aria-label',b('Caption below video','Subtítulo fuera del vídeo'))
    this.outsideWords.lang=this.overlay.lang=lesson.trackLang||lesson.lang
    this.playButton=q('[data-control="play"]')
    this.fullButton=q('[data-control="full"]')
    this.volumeButton=q('[data-control="mute"]')
    this.elapsed=q('.elapsed')
    this.elapsed.textContent='00:00'
    q('.runtime').textContent=stamp(lesson.duration)
    const seek=this.seek=q('.seek')
    seek.max=String(lesson.duration/1000)
    const v=this.media=q('video')
    v.muted=!!lesson.sample
    this.area.style.setProperty('--ratio',lesson.width/lesson.height)
    v.src=this.url=URL.createObjectURL(lesson.video)
    v.addEventListener('error',()=>this.error(b('Your browser cannot play this video. Try a browser that supports the original file.','Este navegador no puede reproducir el archivo original. Prueba otro compatible.')),{signal})
    v.addEventListener('loadeddata',()=>{this.reflow();this.sync(true)},{signal})
    this.area.addEventListener('click',e=>{
      if(e.target===v||e.target===this.area)this.toggle()
    },{signal})
    this.playButton.addEventListener('click',()=>this.toggle(),{signal})
    this.volumeButton?.addEventListener('click',()=>{
      v.muted=!v.muted
      setButton(this.volumeButton,v.muted?'muted':'volume',v.muted?b('Unmute','Activar sonido'):b('Mute','Silenciar'))
    },{signal})
    const fs=()=>this.root===document.fullscreenElement||root.classList.contains('wide-view')
    this.isWide=fs
    this.savedInert=[]
    const updateFull=()=>{
      this.isolate(fs())
      setButton(this.fullButton,fs()?'shrink':'full',fs()?b('Exit full screen','Salir de pantalla completa'):b('Full screen','Pantalla completa'))
      this.reflow(true)
      this.fullButton.focus({preventScroll:true})
      if(!this.expanded)this.fitReadingArea()
    }
    this.fullButton.addEventListener('click',async()=>{
      if(document.fullscreenElement){
        try{await document.exitFullscreen()}catch{}
      }else if(root.classList.contains('wide-view')){
        root.classList.remove('wide-view')
      }else {
        try{await root.requestFullscreen()}catch{root.classList.add('wide-view')}
      }
      updateFull()
    },{signal})
    document.addEventListener('fullscreenchange',updateFull,{signal})
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&root.classList.contains('wide-view')){
        root.classList.remove('wide-view');updateFull()
      }
    },{signal})
    root.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.target.matches('select,input:not([type=range]),textarea,[data-drawing]'))return
      if(e.key===' '&&!e.target.closest('button,a')){e.preventDefault();this.toggle()}
      if(e.key==='k'||e.key==='K'){e.preventDefault();this.toggle()}
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();this.jump(this.clock()+(e.key==='ArrowLeft'?-5000:5000),false)
      }
    },{signal})
    seek.addEventListener('input',()=>this.jump(Math.round(+seek.value*1000),false),{signal})
    seek.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
      e.preventDefault()
      this.jump(this.clock()+(['ArrowLeft','ArrowDown'].includes(e.key)?-1000:1000),false)
    },{signal})
    root.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
      this.setMode(button.dataset.mode)
      this.fitReadingArea()
    },{signal}))
    q('.size-control').addEventListener('change',e=>{
      this.setScale(+e.target.value)
      this.fitReadingArea()
    },{signal})
    v.addEventListener('play',()=>{
      this.clearError()
      this.onPlay()
      this.fitReadingArea()
      this.follow()
    },{signal})
    v.addEventListener('pause',()=>{
      this.unfollow();this.sync()
    },{signal})
    v.addEventListener('ended',()=>{
      this.unfollow();this.sync(true)
    },{signal})
    for(const name of ['timeupdate','seeked','seeking'])v.addEventListener(name,()=>this.sync(),{signal})
    this.ro=new ResizeObserver(()=>this.reflow())
    this.ro.observe(this.area)
    this.ro.observe(root)
    globalThis.addEventListener?.('resize',()=>{
      if(this.compact||this.expanded||this.shortView())this.reflow()
    },{signal})
    this.reflow(true)
    this.sync(true)
    document.fonts?.addEventListener('loadingdone',()=>this.reflow(true),{signal})
  }
  clock(){
    return clamp(Math.floor(this.media.currentTime*1000+.0001),0,this.lesson.duration)
  }
  error(message){
    const el=this.root.querySelector('.view-err')
    el.textContent=message;el.hidden=false
  }
  clearError(){this.root.querySelector('.view-err').hidden=true}
  endsHere(t){
    return this.media.ended||(t>0&&t>=this.lesson.duration-1)
  }
  async toggle(){
    const v=this.media
    if(!v.paused){v.pause();return}
    if(this.endsHere(this.clock()))this.jump(0,false)
    try{await v.play()}catch(e){
      if(e.name!=='AbortError'&&!this.life.signal.aborted)
        this.error(this.b('Playback did not start. Check browser video support.','No se inició la reproducción. Comprueba el formato de vídeo.'))
    }
  }
  jump(ms,pause=true){
    if(pause)this.media.pause()
    if(this.media.readyState>=1)this.media.currentTime=clamp(ms,0,this.lesson.duration)/1000
    else this.media.addEventListener('loadedmetadata',()=>this.jump(ms,pause),{once:true,signal:this.life.signal})
    this.sync(true)
  }
  cue(i,pause=true){
    const row=this.lesson.rows[i]
    if(row)this.jump(row.start+Math.floor((row.end-row.start)*.5),pause)
  }
  // Only nudge the viewport after an explicit action, never on a cue change.
  // Keep the control the reader just used in view when the text grows.
  fitReadingArea(){
    if(this.expanded)return
    const check=()=>{
      if(this.expanded||this.life.signal.aborted)return
      const box=this.root.getBoundingClientRect()
      if(box.top<0&&box.height<innerHeight-8){
        window.scrollBy({top:box.top-6,behavior:'instant'})
      }else if(box.bottom>innerHeight-8&&box.top>10){
        // Leave space for an extra line when the scrollbar changes the
        // available width. A second read accounts for font and resize events.
        const delta=Math.min(box.bottom-innerHeight+12+Math.min(64,(this.layout?.font||17)*1.4),box.top-10)
        window.scrollBy({top:delta,behavior:'instant'})
      }
    }
    check()
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(check)
  }
  // A transcript entry can be several screens below the video on a phone.
  reveal() {
    const box=this.root.getBoundingClientRect()
    if(box.top>=-1&&box.bottom<=innerHeight+1)return
    this.playButton.focus({preventScroll:true})
    this.root.scrollIntoView({block:'start'})
  }
  follow(){
    this.unfollow()
    const tick=()=>{
      this.sync()
      if(!this.media.paused&&!this.life.signal.aborted)this.raf=requestAnimationFrame(tick)
    }
    tick()
  }
  unfollow(){cancelAnimationFrame(this.raf)}
  sync(force=false){
    const t=this.clock(),v=this.media
    // A paused seek away from the end fires neither play nor pause.
    // Keep the accessible name, icon and tooltip aligned with toggle().
    const action=!v.paused?'pause':this.endsHere(t)?'repeat':'play'
    if(this.lastAction!==action){
      this.lastAction=action
      setButton(this.playButton,action,action==='pause'?this.b('Pause','Pausar'):
        action==='repeat'?this.b('Replay','Repetir'):this.b('Play','Reproducir'))
    }
    const index=activeCue(this.lesson.rows,t)
    if(force||index!==this.index){
      this.index=index;this.paint()
      this.onCue(index,t)
    }
    if(this.lastTick!==Math.floor(t/50)||force||v.paused){
      this.lastTick=Math.floor(t/50)
      this.seek.value=String(t/1000)
      this.seek.style.setProperty('--played',100*t/this.lesson.duration+'%')
      const label=stamp(t)
      this.elapsed.textContent=label
      this.seek.setAttribute('aria-valuetext',label+' / '+stamp(this.lesson.duration))
    }
  }
  setMode(mode){
    this.mode=mode
    this.root.querySelectorAll('[data-mode]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode)))
    if(this.expanded||this.compact)this.reflow(true)
    this.paint();this.onMode(mode)
  }
  setScale(n){
    if(!sizes.includes(n))return
    this.scale=n
    this.root.querySelector('.size-control').value=String(n)
    this.reflow()
  }
  layoutFor(scale){
    if(!this.measures.has(scale)){
      const r=this.area.getBoundingClientRect()
      if(!r.width||!r.height)return null
      this.measures.set(scale,measure(this.lesson.rows,r.width,r.height,scale,this.lesson.trackLang||this.lesson.lang,this.basis))
    }
    return this.measures.get(scale)
  }
  isolate(on) {
    this.expanded=on
    if(on&&!this.savedInert.length){
      let node=this.root
      while(node!==document.body&&node.parentElement){
        for(const sibling of node.parentElement.children){
          if(sibling!==node&&!sibling.inert){
            sibling.inert=true
            this.savedInert.push(sibling)
          }
        }
        node=node.parentElement
      }
      document.documentElement.classList.add('viewing-wide')
    }else if(!on){
      for(const el of this.savedInert)el.inert=false
      this.savedInert.length=0
      document.documentElement.classList.remove('viewing-wide')
    }
  }
  shortView(){
    return !!(globalThis.innerHeight>0&&globalThis.innerHeight<=520&&globalThis.innerWidth>globalThis.innerHeight)
  }
  fitWide(force) {
    const root=this.root
    const style=getComputedStyle(root),bar=root.querySelector('.mode-bar')
    const available=this.compact?innerHeight-20:root.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)
    const free=Math.max(50,available
       -bar.offsetHeight-parseFloat(getComputedStyle(bar).marginBottom)
       -root.querySelector('.control-bar').offsetHeight-3)
    const width=this.well.clientWidth
    const key=[free,width,this.scale,this.mode].join('.')
    if(!width||(!force&&this.roomKey===key))return
    this.roomKey=key
    const {basis,budget,band}=wideSize(this.lesson,width,free,this.scale,this.mode)
    this.basis=basis
    root.style.setProperty('--wide-width',Math.floor(budget)+'px')
    root.style.setProperty('--wide-band',band+'px')
    this.measures.clear()
  }
  reflow(force=false){
    if(this.life.signal.aborted)return
    const compact=!this.expanded&&this.shortView()
    if(compact!==!!this.compact){
      this.compact=compact
      this.root.classList.toggle('fit-short',compact)
      force=true
    }
    if(this.expanded||compact)this.fitWide(force)
    else if(this.basis){this.basis=undefined;this.roomKey=null;force=true}
    const rect=this.area.getBoundingClientRect()
    if(!rect.width||!rect.height)return
    if(force||!this.layout||this.layout.width!==rect.width||this.layout.height!==rect.height){
      this.measures.clear()
    }
    const layout=this.layoutFor(this.scale)
    if(this.layout===layout)return
    this.layout=layout
    this.root.style.setProperty('--type-size',layout.font+'px')
    this.paint()
    this.onLayout(this.layout)
  }
  paint(){
    if(!this.layout)return
    const row=this.lesson.rows[this.index]
    const step=this.layout.steps[this.index]
    const place=this.place=actualPlace(this.mode,step)
    this.overlay.hidden=place==='off'||place==='below'
    this.outside.hidden=place!=='below'
    this.overlay.dataset.place=place
    this.overlay.textContent=this.overlay.hidden?'':row.text
    this.outsideWords.textContent=this.outside.hidden?'':row.text
    if(place==='below')this.outside.scrollTop=0
    this.root.dataset.position=place
  }
  destroy(){
    if(this.expanded)this.isolate(false)
    this.life.abort();this.ro.disconnect();this.unfollow()
    this.media.pause()
    this.media.removeAttribute('src')
    this.media.load()
    URL.revokeObjectURL(this.url)
    this.root.classList.remove('wide-view','fit-short')
    this.root.replaceChildren()
  }
}
