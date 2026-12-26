// Independently recount the captured browser measurements with raw
// rectangle edges in source pixels. No detector or planner is imported.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

const root=fileURLToPath(new URL('..',import.meta.url))
const json=name=>JSON.parse(readFileSync(resolve(root,name),'utf8'))
const sides=['forced','original','adaptive']
const groups=['label','control','manual']
function hit(box,t,W,H){
  if(!box)return 0
  const x=Math.min((box.x+box.w)*W,t.x+t.w)-Math.max(box.x*W,t.x)
  const y=Math.min((box.y+box.h)*H,t.y+t.h)-Math.max(box.y*H,t.y)
  return Math.max(0,x)*Math.max(0,y)/t.w/t.h
}
function changes(path){return path.filter((p,i)=>i>0&&p!==path[i-1]).length}

export function recount(source,ref) {
  const data=json(source),truth=json(ref),seen=new Set()
  const {width:W,height:H,rows}=truth
  assert([W,H].every(i=>Number.isSafeInteger(i)&&i>0))
  const targets=rows.flatMap(r=>r.targets)
  assert(targets.length>0&&rows.every(r=>r.targets.length))
  for(const r of targets){
    assert(groups.includes(r.kind)&&[r.x,r.y,r.w,r.h].every(Number.isFinite))
    assert(r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=W&&r.y+r.h<=H)
  }
  let fractions=0
  const marks=data.fixture==='drill'?[false,true]:[false]
  const lines=[]
  for(const c of data.comparisons){
    const {auto:a,details}=c
    const key=[a.width,a.scale,c.marked].join('-')
    assert(!seen.has(key));seen.add(key)
    assert.equal(a.cues,rows.length);assert.equal(details.length,rows.length)
    assert.equal(c.targets,targets.length)
    assert.equal(c.fixedOutside,rows.length)
    const flat=details.flatMap(d=>d.contacts)
    for(const [i,d] of details.entries()){
      const refRow=rows[i]
      assert.equal(d.i,i)
      assert.equal(d.contacts.length,refRow.targets.length)
      assert(['bottom','top','below'].includes(d.place))
      assert.equal(!d.adaptive,d.place==='below')
      for(const [j,r]of refRow.targets.entries()){
        const contact=d.contacts[j]
        assert.equal(contact.kind,r.kind)
        for(const key of sides){
          const measured=hit(d[key],r,W,H)
          assert(Math.abs(measured-contact[key])<1e-9,'Box '+i+' · '+r.kind+' · '+key)
          fractions++
        }
        if(c.marked&&r.kind==='manual')assert.equal(contact.adaptive,0)
      }
    }
    for(const key of sides){
      const reached=flat.filter(d=>d[key]>=.10)
      const stats={touched:flat.filter(d=>d[key]>0).length,blocked:reached.length,
        cues:details.filter(d=>d.contacts.some(o=>o[key]>=.10)).length,
        byKind:Object.fromEntries(groups.map(g=>[g,reached.filter(d=>d.kind===g).length]))}
      assert.deepEqual(c[key],stats,'Counts '+key)
    }
    const picked=details.map(d=>d.place)
    const old=details.map(d=>d.original?'bottom':'below')
    for(const p of ['bottom','top','below'])assert.equal(picked.filter(q=>q===p).length,a[p])
    assert.equal(changes(picked),a.changes)
    const clear=details.filter(d=>!d.contacts.some(o=>o.original>=.10))
    assert.equal(c.clearInOriginal,clear.length)
    assert.equal(c.changedOnClear,clear.filter(d=>d.place!==old[d.i]).length)
    lines.push({px:a.width,size:a.scale,marks:c.marked,
      targets:c.targets,forced:c.forced.blocked,original:c.original.blocked,after:c.adaptive.blocked,
      cues:rows.length,beforeCues:c.original.cues,afterCues:c.adaptive.cues,
      beforeTouches:c.original.touched,afterTouches:c.adaptive.touched,
      outside:a.below,oldMoves:changes(old),moves:a.changes,
      movedClear:c.changedOnClear,oldClear:c.clearInOriginal})
  }
  for(const w of [320,640,880])for(const s of [100,150,200])for(const m of marks)assert(seen.delete([w,s,m].join('-')))
  assert.equal(seen.size,0)
  return {lines,fractions}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const items=process.argv.length>2?[process.argv.slice(2)]:[
    ['guide/drawing-edge.json','tests/drill-reference.json'],
    ['guide/ice-edge.json','tests/ice.json']]
  for(const [file,ref] of items){
    const {lines,fractions}=recount(file,ref)
    console.log(file,'·',fractions,'intersections verified')
    console.table(lines)
  }
}
