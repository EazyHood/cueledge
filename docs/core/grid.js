// Rectangles are in fractions of the visible image. Return the exact
// intersection with activated grid cells, in cell-area units.
export function markedArea({w,h,data},rect) {
  const x0=Math.max(0,rect.x*w), y0=Math.max(0,rect.y*h)
  const x1=Math.min(w,(rect.x+rect.w)*w), y1=Math.min(h,(rect.y+rect.h)*h)
  if(x1<=x0||y1<=y0)return 0
  let area=0
  for(let y=Math.floor(y0);y<y1;y++) {
    const height=Math.min(y1,y+1)-Math.max(y0,y)
    for(let x=Math.floor(x0);x<x1;x++){
      if(data[y*w+x]) area+=height*(Math.min(x1,x+1)-Math.max(x0,x))
    }
  }
  return area
}

export function mergeMasks(masks) {
  if(!masks.length)return null
  const {w,h}=masks[0]
  const data=new Uint8Array(w*h)
  for(const m of masks){
    if(m.w!==w||m.h!==h||m.data.length!==w*h)throw Error('Mismatched frame')
    for(let i=0;i<data.length;i++)data[i]|=m.data[i]
  }
  return {w,h,data}
}

export function packMask(map) {
  if(!map)return null
  const {w,h,data}=map
  const bits=new Uint8Array(Math.ceil(w*h/8))
  for(let i=0;i<data.length;i++)if(data[i])bits[i>>3]|=1<<(i&7)
  return [w,h,btoa(String.fromCharCode(...bits))]
}

export function unpackMask(packed) {
  if(!packed)return null
  const [w,h,code]=packed
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<=0||h<=0||w>160||h>160)
    throw Error('Map dimensions')
  const bits=atob(code)
  if(bits.length!==Math.ceil(w*h/8))throw Error('Map size')
  const data=new Uint8Array(w*h)
  for(let i=0;i<data.length;i++)data[i]=(bits.charCodeAt(i>>3)>>(i&7))&1
  return {w,h,data}
}
