import {detector} from './inference.js'

async function asset(name){
  const res=await fetch(new URL('../model/'+name,import.meta.url))
  if(!res.ok)throw Error('model')
  return res
}
let net
self.onmessage=async({data})=>{
  try{
    if(data.setup){
      const weights=await (await asset('text.json')).json()
      let wasm
      try{wasm=await (await asset('conv.wasm')).arrayBuffer()}catch{}
      net=await detector(weights,wasm)
      self.postMessage({ready:net.backend})
    } else {
      const output=net.mask(data.input,data.w,data.h)
      self.postMessage(output,[output.data.buffer])
    }
  }catch{
    self.postMessage({failure:true})
  }
}
