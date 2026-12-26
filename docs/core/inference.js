// Model runner shared by the editor, worker and offline benchmarks.
// Each frame enters as luma bytes and leaves as a fourth-resolution grid.
const ORIGINAL=[[1,8,5,2],[8,12,3,2],[12,16,3,1],[16,16,3,1],
  [16,16,3,1],[16,12,3,1],[12,1,1,1]]
const EXTENDED=[...ORIGINAL.slice(0,5),[16,16,3,1],[16,16,3,1],...ORIGINAL.slice(5)]
const MAX=640

export function frameSize(width,height,side=MAX) {
  if(!(width>0 && height>0 && Number.isFinite(width+height))) throw Error('Dimensions')
  const unit=side/Math.max(width,height)
  const round=n=>Math.max(4,Math.round(unit*n/4)*4)
  return {w:round(width),h:round(height)}
}

export function luma(rgba) {
  const bytes=new Uint8Array(rgba.length/4)
  for(let i=0,j=0;i<rgba.length;i+=4,j++)
    bytes[j]=Math.round(.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2])
  return bytes
}

function unpack(model) {
  const {version,layers,weights,scale,parameters,threshold}=model
  const original=parameters===9221
  if(version!==1 || JSON.stringify(layers)!==JSON.stringify(original?ORIGINAL:EXTENDED) || !(threshold>0&&threshold<1)
    || (!original && parameters!==13861) || scale!==127.5) throw Error('Unknown detector')
  const data=Uint8Array.from(atob(weights),c=>c.charCodeAt(0))
  if(data.length!==parameters*4) throw Error('Invalid parameters')
  const view=new DataView(data.buffer)
  const values=Float32Array.from({length:parameters},(_,i)=>view.getFloat32(i*4,true))
  if(!values.every(Number.isFinite))throw Error('Invalid weight')
  return values
}

// Reference implementation for browsers without WebAssembly SIMD.
function scalar(heap,src,dst,wt,w,h,ni,no,k,stride) {
  const bias=wt+ni*no*k*k, dh=h/stride, dw=w/stride, pad=k>>1
  const accum=new Float32Array(no)
  for(let y=0;y<dh;y++) for(let x=0;x<dw;x++){
    let top=y*stride-pad, left=x*stride-pad
    for(let b=0;b<no;b++) accum[b]=heap[bias+b]
    for(let i=Math.max(0,-top);i<Math.min(k,h-top);i++){
      const j=Math.max(0,-left), count=(Math.min(k,w-left)-j)*ni
      const ix=src+((top+i)*w+left+j)*ni
      let index=wt+(i*k+j)*ni*no
      for(let a=ix;a<ix+count;a++){
        const val=heap[a]
        for(let b=0;b<no;b++) accum[b]+=Math.fround(val*heap[index++])
      }
    }
    for(let b=0;b<no;b++)heap[dst++]=no===1?accum[b]:Math.max(0,accum[b])
  }
}

export async function detector(model,bytes) {
  const weights=unpack(model)
  let wasm
  try {
    if(bytes) wasm=(await WebAssembly.instantiate(bytes,{})).instance.exports
  } catch { /* No SIMD available. Use the same network without it. */ }
  const base=wasm?Math.ceil(Number(wasm.__heap_base)/16)*4:0
  const start=base+Math.ceil(weights.length/4)*4
  const other=start+MAX*MAX, length=other+MAX*MAX*2
  if(wasm) {
    const pages=Math.ceil((length*4-wasm.memory.buffer.byteLength)/65536)
    if(pages>0) wasm.memory.grow(pages)
  }
  const heap=wasm?new Float32Array(wasm.memory.buffer):new Float32Array(length)
  heap.set(weights,base)
  function logits(input,w,h) {
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<=0||h<=0||w>MAX||h>MAX||w%4||h%4
      ||!(input instanceof Uint8Array)||input.length!==w*h) throw Error('Unexpected frame dimensions')
    let src=start,dst=other,at=base
    for(let i=0;i<input.length;i++)heap[start+i]=input[i]/127.5-1
    for(const [ni,no,k,s] of model.layers){
      if(wasm)wasm.conv(src*4,dst*4,at*4,w,h,ni,no,k,s)
      else scalar(heap,src,dst,at,w,h,ni,no,k,s)
      w/=s; h/=s
      at+=no*(k*k*ni+1)
      const tmp=src;src=dst;dst=tmp
    }
    return heap.slice(src,src+w*h)
  }
  const cutoff=Math.log(model.threshold/(1-model.threshold))
  function mask(input,w,h){
    const raw=logits(input,w,h)
    const data=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++) data[i]=raw[i]>cutoff?1:0
    return {w:w/4,h:h/4,data}
  }
  return {logits,mask,backend:wasm?'WASM SIMD':'JavaScript',threshold:model.threshold}
}
