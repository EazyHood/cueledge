import {assess} from './placement.js'

export const sizes=[100,125,150,175,200]
export const inset=.045

export function fontSize(width,scale) {
  return (Math.max(17,Math.min(44,width*.032))*scale/100)
}

// Measure off-screen with the same font, white-space, width and line-height
// as the visible caption. Batch DOM writes before reads. No estimated widths.
export function measure(rows,width,height,scale,lang,basis=width) {
  const font=fontSize(basis,scale)
  const run=document.createElement('div')
  run.className='measure-run'
  run.setAttribute('aria-hidden','true')
  run.lang=lang
  run.style.width=width+'px'
  run.style.setProperty('--type-size',font+'px')
  const labels=rows.map(row=>{
    const span=document.createElement('span')
    span.className='words'
    span.dir='auto'
    span.textContent=row.text
    run.append(span)
    return span
  })
  document.body.append(run)
  try{
    const measured=rows.map((row,i)=>{
      const rect=labels[i].getBoundingClientRect()
      // Two CSS pixels per side cover rounding and subpixel centering.
      const w=(rect.width+4)/width,h=(rect.height+4)/height
      const x=(1-w)/2,y=inset-2/height
      const boxes={top:{x,y,w,h},bottom:{x,y:1-y-h,w,h}}
      return {...row,boxes}
    })
    return {width,height,scale,font,measured,steps:assess(measured)}
  }finally{run.remove()}
}

export function report(layout){
  let prior=null,changes=0
  const {steps}=layout
  const count=fn=>steps.filter(fn).length
  for(const {place} of steps){
    if(prior&&prior!==place)changes++
    prior=place
  }
  return {scale:layout.scale,width:Math.round(layout.width),height:Math.round(layout.height),
    cues:steps.length,original:count(s=>!!s.bottom.reason),
    blocked:count(s=>s.place!=='below'&&s[s.place].reason),
    top:count(s=>s.place==='top'),bottom:count(s=>s.place==='bottom'),
    below:count(s=>s.place==='below'),changes,
    breakdown:Object.fromEntries(['fit','keep','ink','missing'].map(c=>[c,count(s=>s.bottom.reason===c)]))}
}

export function actualPlace(mode,step) {
  if(!step||mode==='off')return 'off'
  if(mode==='fixed')return 'below'
  if(mode==='original')return step.bottom.reason==='fit'?'below':'bottom'
  return step.place
}

// Reserve a stable space for at least the tallest outside cue, so captions
// cannot push themselves off the bottom in a short landscape viewport.
export function wideSize(lesson,width,available,scale,mode) {
  const ratio=lesson.width/lesson.height
  const basis=Math.max(1,Math.floor(Math.min(width,available*ratio)))
  const {rows,lang,trackLang=lang}=lesson
  if(mode==='off')return {basis,budget:basis,band:0}
  const full=measure(rows,basis,Math.floor(basis/ratio*64)/64,scale,trackLang,basis)
  if(!full.steps.some(step=>actualPlace(mode,step)==='below'))return {basis,budget:basis,band:0}
  // The measurement uses 90% of the player. Real external text has 97%.
  const probe=measure(rows,width,available,scale,trackLang,basis)
  const need=Math.max(...probe.measured.map(r=>r.boxes.top.h*available))+23
  const band=Math.min(Math.ceil(need),Math.floor(available*(available<245?.64:.56)))
  return {basis,budget:Math.min(width,(available-band)*ratio),band}
}
