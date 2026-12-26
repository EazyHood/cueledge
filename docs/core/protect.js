import {clamp,percent} from './common.js'

function bounds(element,r){
  Object.assign(element.style,{left:percent(r.x),top:percent(r.y),width:percent(r.w),height:percent(r.h)})
}
export function markers(viewer,b,commit,finish) {
  const area=viewer.area
  const surface=document.createElement('canvas')
  surface.className='ink-canvas'
  surface.setAttribute('aria-hidden','true')
  const bars=document.createElement('div')
  bars.className='markings'
  bars.setAttribute('aria-hidden','true')
  const pane=document.createElement('div')
  pane.hidden=true
  pane.className='draw-pane'
  pane.dataset.drawing=''
  pane.tabIndex=0
  pane.setAttribute('role','group')
  pane.setAttribute('aria-label',b('Draw a protected area','Dibuja una zona protegida'))
  pane.setAttribute('aria-describedby','draw-instructions')
  const handle=document.createElement('div')
  handle.className='box adjusting'
  pane.append(handle)
  const announce=document.createElement('span')
  announce.className='sr';announce.setAttribute('aria-live','polite')
  pane.append(announce)
  area.append(surface,bars,pane)
  let preview=false,rectangle=null,origin=null,index=-1
  const shrink=val=>Math.round(val*100)
  function show(){
    if(!rectangle)return
    bounds(handle,rectangle)
    const {x,y,w,h}=rectangle
    announce.textContent=b('From left ','Desde la izquierda ')+shrink(x)+'%, '+b('top ','arriba ')+shrink(y)+'%, '+
      b('width ','ancho ')+shrink(w)+'%, '+b('height ','alto ')+shrink(h)+'%'
  }
  function redraw(){
    const row=viewer.lesson.rows[viewer.index]
    bars.replaceChildren()
    surface.hidden=!(preview&&row?.map)
    if(!surface.hidden){
      const {w,h,data}=row.map
      surface.width=w;surface.height=h
      const g=surface.getContext('2d')
      g.fillStyle='#ffa947'
      for(let i=0;i<data.length;i++)if(data[i])g.fillRect(i%w,Math.floor(i/w),1,1)
    }
    if(row&&(viewer.media.paused||preview))row.keep.forEach((r,i)=>{
      const rect=document.createElement('span')
      rect.className='box protected'
      // A number inside a small marker could cover the very target it protects.
      rect.dataset.number=String(i+1)
      rect.dataset.edge=r.x+r.w<.78?'right':r.x>.22?'left':r.y>.28?'top':r.y+r.h<.72?'bottom':'none'
      bounds(rect,r);bars.append(rect)
    })
  }
  function point(e){
    const r=area.getBoundingClientRect()
    return {x:clamp((e.clientX-r.x)/r.width,0,1),y:clamp((e.clientY-r.y)/r.height,0,1)}
  }
  function update(e){
    if(!origin||e.pointerId!==origin.id)return
    const {x,y}=point(e),w=Math.abs(x-origin.x),h=Math.abs(y-origin.y)
    if(w<.009&&h<.009)return
    const ww=Math.max(.015,w),hh=Math.max(.015,h)
    rectangle={x:Math.min(x,origin.x,1-ww),y:Math.min(y,origin.y,1-hh),w:ww,h:hh}
    show()
  }
  pane.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||origin)return
    pane.setPointerCapture(e.pointerId)
    origin={...point(e),id:e.pointerId,before:rectangle}
    pane.focus({preventScroll:true})
  })
  pane.addEventListener('pointermove',update)
  pane.addEventListener('pointerup',e=>{
    if(!origin||e.pointerId!==origin.id)return
    update(e)
    if(rectangle===origin.before){
      rectangle={...rectangle,x:clamp(origin.x-rectangle.w*.5,0,1-rectangle.w),
        y:clamp(origin.y-rectangle.h*.5,0,1-rectangle.h)}
      show()
    }
    origin=null
  })
  pane.addEventListener('pointercancel',()=>{
    if(origin){rectangle=origin.before;origin=null;show()}
  })
  pane.addEventListener('keydown',e=>{
    if(e.key==='Escape'||e.key==='Enter'){
      e.preventDefault();e.stopPropagation()
      close(e.key==='Enter')
      return
    }
    const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
    if(!d)return
    e.preventDefault();e.stopPropagation()
    const r={...rectangle}
    if(e.shiftKey) {
      r.w=clamp(r.w+d[0]*.025,.015,1-r.x)
      r.h=clamp(r.h+d[1]*.025,.015,1-r.y)
    } else{
      r.x=clamp(r.x+d[0]*.025,0,1-r.w)
      r.y=clamp(r.y+d[1]*.025,0,1-r.h)
    }
    rectangle=r;show()
  })
  function begin(){
    if(viewer.index<0||rectangle)return
    viewer.media.pause()
    index=viewer.index
    pane.hidden=false
    rectangle={x:.34,y:.72,w:.32,h:.18}
    area.classList.add('drawing')
    show()
    pane.focus({preventScroll:true})
    const spot=pane.getBoundingClientRect()
    if(spot.top<12||spot.bottom>innerHeight-12)pane.scrollIntoView({block:'center'})
  }
  function close(save=false){
    if(!rectangle)return
    const final=rectangle
    rectangle=null;origin=null
    area.classList.remove('drawing')
    pane.hidden=true
    if(save&&index===viewer.index)commit(index,final)
    finish()
    redraw()
  }
  return {begin,close,redraw,setPreview(flag){preview=flag;redraw()},get preview(){return preview},get active(){return !!rectangle}}
}
