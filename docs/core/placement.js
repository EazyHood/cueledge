import {markedArea} from './grid.js'

// Never trade away a manual exclusion to reduce movement.
// Fractions refer to the video image alone, separate from the controls.
export function overlaps(a,b) {
  return Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x) &&
    Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y)
}
export const LIMIT=3
export const MAX_HEIGHT=.40
// Absolute slack about 10 million times smaller than a thousandth of a cell.
const EPS=1e-10
export function risk({map,keep=[]},box) {
  if(!box || !(box.w>0&&box.h>0 && box.x>=0&&box.y>=0&&
    box.x+box.w<=1&&box.y+box.h<=1&&box.h<=MAX_HEIGHT))
    return {reason:'fit',cells:0}
  if(keep.some(r=>overlaps(box,r)))return {reason:'keep',cells:0}
  if(!map)return {reason:'missing',cells:0}
  const cells=markedArea(map,box)
  return {reason:cells>=LIMIT-EPS?'ink':null,cells}
}

const places=['bottom','top','below']
function options(row) {
  const lower=risk(row,row.boxes.bottom), upper=risk(row,row.boxes.top)
  // An explicit preference is binding only while safe at this viewport.
  const pref=row.pin==='bottom'&&!lower.reason?'bottom':
    row.pin==='top'&&!upper.reason?'top':row.pin==='below'?'below':null
  return places.map(place=>{
    if(pref && pref!==place)return Infinity
    if(place==='below')return 5
    const state=place==='top'?upper:lower
    if(state.reason)return Infinity
    return (place==='bottom'?0:.32)+state.cells*.80
  })
}
export function plan(rows) {
  if(!rows.length)return []
  let scores=[0,0,0], shifts=[0,0,0]
  const better=(cost,moves,best,count)=>cost<best-EPS||(Math.abs(cost-best)<=EPS&&moves<count)
  const steps=[]
  for(let i=0;i<rows.length;i++){
    const local=options(rows[i])
    const pause=i?Math.max(0,rows[i].start-rows[i-1].end):0
    const links=[]
    // A gap lets the eye reorient. Avoid short back-and-forth shifts.
    const penalty=1.55*Math.max(0,1-pause/1800)
    const next=[], turns=[]
    for(let p=0;p<places.length;p++){
      let best=Infinity,via=-1,moves=Infinity
      for(let q=0;q<places.length;q++){
        const total=scores[q]+(p===q?0:penalty)
        const count=shifts[q]+(p===q?0:1)
        if(better(total,count,best,moves)){best=total;via=q;moves=count}
      }
      links.push(via);turns.push(moves)
      next.push(best+local[p])
    }
    steps.push(links)
    scores=next;shifts=turns
  }
  let p=0
  for(let k=1;k<places.length;k++)if(better(scores[k],shifts[k],scores[p],shifts[p]))p=k
  const path=Array(rows.length)
  for(let i=rows.length-1;i>=0;i--){
    path[i]=places[p]
    p=steps[i][p]
  }
  return path
}

// Display a short explanation next to every cue in the editor.
export function assess(rows) {
  const path=plan(rows)
  return rows.map((row,i)=>{
    const bottom=risk(row,row.boxes.bottom),top=risk(row,row.boxes.top)
    const place=path[i]
    const forced=row.pin && row.pin!=='auto'
    const reason=forced&&row.pin===place?'pin':
      forced?'fallback':bottom.reason||(place==='bottom'?'clear':place==='top'&&top.cells<bottom.cells?'fewer':'stable')
    return {bottom,top,place,reason}
  })
}
