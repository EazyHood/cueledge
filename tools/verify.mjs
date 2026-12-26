// Clean-checkout validation. Does not require Python, a GPU, a browser or network.
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {detector} from '../docs/core/inference.js'
import {parseTrack,toVTT,toSRT} from '../docs/core/timing.js'
import {recount} from './audit-layout.mjs'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const str=name=>readFileSync(name,'utf8').replaceAll('\r\n','\n')
const json=name=>JSON.parse(str(name))
const hash=name=>createHash('sha256').update(readFileSync(name)).digest('hex')
const run=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'})
run('--test',...readdirSync('tests').filter(n=>n.endsWith('.test.mjs')).map(n=>join('tests',n)))
run('tools/bundle.mjs','--check')

const metrics=json('guide/prospective.json')
assert.equal(hash('docs/model/text.json'),metrics.model)
assert.equal(hash('docs/model/conv.wasm'),metrics.wasm)
const model=json('docs/model/text.json')
assert.equal(model.parameters,13861)
assert.equal(model.threshold,metrics.threshold)
const a=await detector(model,readFileSync('docs/model/conv.wasm'))
const b=await detector(model)
assert.equal(a.backend,'WASM SIMD')
assert.equal(b.backend,'JavaScript')
for(const [w,h] of [[80,48],[32,108],[160,96]]){
  const image=Uint8Array.from({length:w*h},(_,i)=>(31*(i%w)^Math.floor(i/w)*19)&255)
  const first=a.logits(image,w,h),ref=b.logits(image,w,h)
  assert.equal(first.length,w*h/16)
  assert.ok(first.every((v,i)=>Number.isFinite(v)&&Math.abs(v-ref[i])<.0001))
  assert.deepEqual(a.mask(image,w,h),b.mask(image,w,h))
}
console.log('PASS · distributed model and three additional runtime comparisons')
for(const [lang,sha] of [
  ['en','530e4745d5d02c76fdea28bc18505c4a71aa1dfd73ae68100deef472b72bf4b7'],
  ['es','c8863824698ed760efa55eae1c20a1050fd3ff7a8aa13e787964012668c92171']
]){
  const stem='docs/lesson/quarter-'+lang
  const first=str(stem+'.vtt'),second=str(stem+'.srt')
  const rows=parseTrack(first)
  assert.equal(rows.length,8)
  assert.equal(rows[0].start,0)
  assert.equal(rows.at(-1).end,36000)
  assert.equal(first,toVTT(parseTrack(second)))
  assert.equal(second,toSRT(rows))
  assert.equal(hash(stem+'.mp4'),sha)
}
console.log('PASS · two sample films and four timed tracks')
for(const [file,ref] of [
  ['guide/drawing-edge.json','tests/drill-reference.json'],
  ['guide/ice-edge.json','tests/ice.json']]){
  const {fractions,lines}=recount(file,ref)
  if(ref.includes('ice')){
    const track=parseTrack(str('tests/ice.vtt'))
    assert.deepEqual(track,json(ref).rows.map(({start,end,text})=>({start,end,text})))
    assert.equal(hash('tests/ice.vtt'),'c34e37b1350e817018268c5440695be94a6e71c4a3ce7171d6b00de9874c8239')
    assert.equal(hash(ref),'67dd7d4f8a6401928dfd34c001a416d204daff2fc164995f0d8691a8c74e8f55')
    assert.equal(fractions,702)
  }else assert.equal(fractions,810)
  console.log('PASS ·',file,lines.length,'browser layouts recounted,',fractions,'intersections')
}

function walk(path){
  return readdirSync(path,{withFileTypes:true}).flatMap(d=>d.isDirectory()?walk(join(path,d.name)):[join(path,d.name)])
}
for(const path of walk('docs').filter(p=>/\.(?:js|html|css)$/.test(p))){
  const source=str(path)
  if(path.endsWith('.js'))run('--check',path)
  const references=[...source.matchAll(/(?:\bfrom\s*|new URL\(|src=|href=|fetch\(|url\()['"]?(\.\.?\/[^"'`)\s<>$]+|[a-z0-9-]+\.woff2)/gu)]
  for(const [,link] of references){
    if(link.endsWith('/'))continue
    const dest=resolve(dirname(path),link.split(/[?#]/u)[0])
    assert(existsSync(dest),path+' links to '+dest)
  }
}
for(const path of ['README.md',...walk('guide').filter(n=>n.endsWith('.md')&&!n.endsWith('LEEME.md'))]){
  for(const [,target] of str(path).matchAll(/\]\(([^()\s]+)\)/gu)){
    if(target.startsWith('https://')||target.startsWith('http://')||target.startsWith('#'))continue
    const relative=decodeURIComponent(target.split('#')[0])
    assert.ok(existsSync(resolve(dirname(path),relative)),path+' links to '+target)
  }
}
console.log('PASS · internal documentation and application links')
