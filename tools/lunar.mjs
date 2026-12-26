// Orthographic rendering of the near side of a ball, north at the top.
// Texture coordinates follow NASA's CGI Moon Kit, centered at longitude 0.
// A finite-difference terrain normal modulates the sunlit side. The faint
// cool fill, color grading and exaggerated relief are illustrative.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {createCanvas,loadImage} from '@napi-rs/canvas'

function source(dir,name,hash){
  const bytes=readFileSync(join(dir,name))
  if(createHash('sha256').update(bytes).digest('hex')!==hash)
    throw Error('Expected the NASA CGI Moon Kit release documented in guide/lesson.md, file '+name)
  return bytes
}

export async function lunar(dir,size=640){
  const raw=source(dir,'ldem_16.tif','1ea42bf44f7e9d694f79c3afa7145f97fbf06cc67372067d9fe73dce43bad796')
  const image=await loadImage(source(dir,'lroc_color_2k.jpg','f7130a1822681fa7512d7dcfd40db8c10b9ba4f06777910348698260ed7a2170'))
  // Offsets for the uncompressed little-endian float raster, verified by hash.
  const field=new Float32Array(raw.buffer,raw.byteOffset+8,5760*2880)
  const tex=createCanvas(image.width,image.height)
  tex.getContext('2d').drawImage(image,0,0)
  const rgba=tex.data()
  const clamp=(v,low,high)=>Math.min(high,Math.max(low,v))
  const tau=2*Math.PI, radius=1737.4
  const info=new Float32Array(size*size*9)
  for(let v=0;v<size;v++)for(let u=0;u<size;u++){
    const x=(u+.5)*2/size-1,y=1-(v+.5)*2/size
    const zz=1-x*x-y*y
    if(zz<=0)continue
    const z=Math.sqrt(zz), lon=Math.atan2(x,z), lat=Math.asin(y)
    const s=.5+lon/tau, t=.5-2*lat/tau
    const mx=Math.floor(s*5760),my=clamp(Math.floor(t*2880),3,2876)
    const i=my*5760+mx, dx=2*radius*tau/5760
    // East = (cos lon,0,-sin lon), north = (-sin lat sin lon,cos lat,-sin lat cos lon).
    const slopeE=(field[i+1]-field[i-1])/(dx*Math.max(.16,Math.cos(lat)))
    const slopeN=(field[i-5760]-field[i+5760])/dx
    // Fade the height perturbation close to the limb, where a backwards
    // normal would otherwise leave isolated dark specks at full phase.
    const edge=clamp(z/.42,0,1)
    const boost=1.28*edge*edge*(3-2*edge)
    const nx=x-boost*(slopeE*Math.cos(lon)-slopeN*y*Math.sin(lon))
    const ny=y-boost*slopeN*Math.cos(lat)
    const nz=z+boost*(slopeE*Math.sin(lon)+slopeN*y*Math.cos(lon))
    const norm=Math.hypot(nx,ny,nz)
    const ix=s*image.width-.5,iy=t*image.height-.5, a=Math.floor(ix), b=clamp(Math.floor(iy),0,image.height-2)
    const tx=ix-a,ty=clamp(iy-b,0,1)
    const j=(v*size+u)*9
    info[j]=x;info[j+1]=z;info[j+2]=nx/norm;info[j+3]=nz/norm;info[j+4]=ny/norm
    for(let c=0;c<3;c++){
      const k=(b*image.width+a)*4+c,k2=k+image.width*4
      const alb=(1-ty)*((1-tx)*rgba[k]+tx*rgba[k+4])+ty*((1-tx)*rgba[k2]+tx*rgba[k2+4])
      info[j+5+c]=alb
    }
    info[j+8]=clamp(zz*size/4,0,1)
  }
  const cache=new Map()
  return (phase)=>{
    if(cache.has(phase))return cache.get(phase)
    const lightX=Math.sin(tau*phase),lightZ=-Math.cos(tau*phase)
    const moon=createCanvas(size,size),g=moon.getContext('2d')
    const frame=g.createImageData(size,size),p=frame.data
    for(let i=0,j=0;i<info.length;i+=9,j+=4){
      if(info[i+8]===0)continue
      const z=info[i+1], view=Math.max(.08,info[i+3])
      const ball=lightX*info[i]+lightZ*z
      const dot=lightX*info[i+2]+lightZ*info[i+3]
      const horizon=clamp((ball+.034)*16,0,1)
      const incidence=Math.max(0,dot)
      const lambert=.36*incidence+.64*1.55*incidence/(view+incidence)
      const key=clamp((.034+Math.pow(lambert,.63))*horizon,0,1.18)
      const ambient=.082+.042*z
      const colors=[1.11,1.055,.978], cool=[.71,.99,1.48]
      for(let c=0;c<3;c++){
        const albedo=info[i+5+c]
        const tone=(albedo*.83+34)*Math.pow(clamp(albedo/145,.5,1.5),.45)
        const fill=(1-key)*cool[c]*ambient*albedo
        const value=key*colors[c]*tone+fill
        p[j+c]=value>220?220+35*(1-Math.exp((220-value)/55)):value
      }
      p[j+3]=255*info[i+8]
    }
    g.putImageData(frame,0,0)
    if([0,.125,.25,.375,.5,.625,.75,.875,1].includes(phase))cache.set(phase,moon)
    return moon
  }
}
