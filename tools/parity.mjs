// Compare the two shipped inference paths against PyTorch's pre-fusion logits.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {detector} from '../docs/core/inference.js'
const ref=process.argv[2]
const model=JSON.parse(readFileSync('docs/model/text.json'))
const wasm=readFileSync('docs/model/conv.wasm')
const pixels=readFileSync(join(ref,'ref-input.bin'))
const raw=readFileSync(join(ref,process.argv.includes('--training-device')?'ref-output.bin':'ref-fp32.bin'))
const expected=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4)
const W=160,H=112,N=W*H
assert.equal(pixels.length,N*4)
assert.equal(expected.length,N/4)
for(const fast of [true,false]){
  const net=await detector(model,fast?wasm:null)
  if(fast)assert.equal(net.backend,'WASM SIMD')
  const cut=Math.log(net.threshold/(1-net.threshold))
  let max=0,abs=0,count=0,changes=0
  for(let n=0;n<4;n++){
    const pred=net.logits(pixels.subarray(n*N,(n+1)*N),W,H)
    assert.equal(pred.length,N/16)
    for(const x of pred){
      const val=expected[count++],err=Math.abs(x-val)
      abs+=err;max=Math.max(max,err)
      if((x>cut)!==(val>cut))changes++
    }
  }
  console.log(JSON.stringify({backend:net.backend,count,maxLogitError:max,meanError:abs/count,changedCells:changes}))
  if(!process.argv.includes('--training-device'))assert.ok(max<.001)
  assert.equal(changes,0)
}
