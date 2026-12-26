// Score a *frozen* network. The holdout never drives a parameter search.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {frameSize,luma,detector} from '../docs/core/inference.js'
import {markedArea} from '../docs/core/grid.js'
const dir=process.argv[2], dest=process.argv[3]
if(!dir)throw Error('node tools/holdout-score.mjs directory [result.json]')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const json=readFileSync(join(dir,'holdout.json'))
const {frames,width,height}=JSON.parse(json)
const model=readFileSync('docs/model/text.json'), wasm=readFileSync('docs/model/conv.wasm')
const net=await detector(JSON.parse(model),wasm)
const {w,h}=frameSize(width,height)
const canvas=createCanvas(w,h)
const g=canvas.getContext('2d')
g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
const slices={}, blanks=[]
const summary={manifest:hash(json),model:hash(model),wasm:hash(wasm),backend:net.backend,
  input:[w,h],threshold:net.threshold,overlap:.30,slices,blanks,scenes:[]}
function score(groups,ok,field='boxes',success='hits'){
  for(const group of groups) {
    const tally=slices[group]??={boxes:0,hits:0,decoys:0,falseAlarms:0}
    tally[field]++;if(ok)tally[success]++
  }
}
for(const frame of frames){
  const png=readFileSync(join(dir,frame.file))
  assert.equal(hash(png),frame.sha256)
  const img=await loadImage(png)
  assert.equal(img.width,width); assert.equal(img.height,height)
  g.drawImage(img,0,0,w,h)
  const grid=net.mask(luma(canvas.data()),w,h)
  function fraction({x,y,w:bw,h:bh}){
    const r={x:x/width,y:y/height,w:bw/width,h:bh/height}
    return markedArea(grid,r)/(r.w*r.h*grid.w*grid.h)
  }
  const keys=['all',frame.scene,frame.theme,frame.variant]
  const right=frame.text.map(box=>{
    const yes=fraction(box)>=summary.overlap
    const bucket=box.px<14?'9–13':box.px<20?'14–19':box.px<30?'20–29':'30+'
    score([...keys,bucket,box.degrees?'angled':'straight'],yes)
    return +yes
  })
  const falseAlarms=frame.decoys.map(box=>{
    const yes=fraction(box)>=summary.overlap
    score(keys,yes,'decoys','falseAlarms')
    return +yes
  })
  if(frame.variant==='blank'){
    const active=grid.data.reduce((a,b)=>a+b,0)
    blanks.push({id:frame.id,active,total:grid.data.length})
  }
  summary.scenes.push({id:frame.id,labelHits:right.join(''),decoyHits:falseAlarms.join('')})
}
summary.blankArea={active:blanks.reduce((sum,b)=>sum+b.active,0),total:blanks.reduce((sum,b)=>sum+b.total,0)}
console.table(slices)
console.log('Activated area in text-free frames:',summary.blankArea)
if(dest)writeFileSync(dest,JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
