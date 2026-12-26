// Training examples only. This generator never reads a video or a holdout.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'

const target = process.argv[2]
if (!target) throw Error('node training/sheets.mjs path/to/training.raw [count] [seed]')
const count = Number(process.argv[3] || 6144)
const seed = Number(process.argv[4] || 864287)
const out = fs.openSync(target, 'wx')
let state = seed
function rand() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0
  return state / 4294967296
}
const mix = (a,b)=>a+rand()*(b-a)
const pick = a=>a[Math.floor(rand()*a.length)]
const clamp = a=>Math.min(255,Math.max(0,a))
const gray = x=>{const i=Math.round(clamp(x));return 'rgb('+i+','+i+','+i+')'}
const root = fileURLToPath(new URL('../docs/art/',import.meta.url))
const families = []
for (const [file,alias] of [['atkinson','Readable'],['space','Broad'],['mono','Fixed']]) {
  if(GlobalFonts.registerFromPath(resolve(root,file+'.woff2'),alias))families.push(alias)
}
for (const f of ['Arial','Helvetica','Verdana','Georgia','Calibri','Cambria','Consolas','DejaVu Sans','Times New Roman','Tahoma','Arial Black','Courier New','Segoe UI','Noto Sans','Liberation Sans','Trebuchet MS']) {
  if(GlobalFonts.has(f)) families.push(f)
}
if(!families.length)throw Error('Install a system font or enable webfont support.')
console.log(families.join(', '))
const tokens = ('Mix Add Export August File Demo Shift Apply Close Forward Print Undo Redo Note My files Title Layers Angle Latch Bend Fill Review Caption Page Alpha Save Light Year X + 2 3 19 08:30 12.75 99% (B) 42.8 04:18 180° 0.12 m/s 9 kg ✓ B1 Part 2 a² 26°C 0.064 $99 F1 Level 32-bit Data Nueva Clase Idea Agua Línea Área Altura Color Inicio Atrás Ejemplo Salir Diseño Menú Cambiar Opción Título Pantalla Probar Guardar Volver Elegir Práctica Pasar Mañana Cerca'.split(' '))
const W=160,H=112,C=3,S=W*C,T=H*C
const studio=createCanvas(S,T),g=studio.getContext('2d')
const field=createCanvas(W,H),k=field.getContext('2d')
const tag=createCanvas(W,H),t=tag.getContext('2d')
const layers=createCanvas(S,T),a=layers.getContext('2d')
const row=Buffer.alloc(W*H*2)
function rect(ctx,x,y,w,h,c,r=0,stroke=false){
 ctx.beginPath()
 if(r)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h)
 if(stroke){ctx.strokeStyle=c;ctx.stroke()}else{ctx.fillStyle=c;ctx.fill()}
}
function line(points,color,width=1){
 g.lineWidth=width;g.strokeStyle=color;g.beginPath()
 for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
 g.stroke()
}
function background(bg,ink) {
 const shade=g.createLinearGradient(0,0,mix(0,S),T)
 shade.addColorStop(0,gray(bg));shade.addColorStop(1,gray(bg+mix(-62,62)))
 g.fillStyle=shade;g.fillRect(0,0,S,T)
 // Edges without writing: panel edges, graph lines, legends, grids, disks.
 for(let i=0,n=mix(0,6);i<n;i++){
   const x=mix(-100,S),y=mix(-60,T),w=mix(32,420),h=mix(14,320)
   const c=gray(rand()<.28?mix(20,235):bg+mix(-42,42))
   g.lineWidth=mix(.5,4)
   rect(g,x,y,w,h,c,pick([0,0,5,11,18]),rand()<.34)
 }
 if(rand()<.44){
   const q=mix(9,72), col=gray(bg+mix(-65,65))
   for(let x=mix(0,q);x<S;x+=q)line([x,0,x,T],col,1.2)
   for(let y=mix(0,q);y<T;y+=q)line([0,y,S,y],col,1.2)
 }
 if(rand()<.45){
   for(let b=0,n=mix(0,4);b<n;b++){
     const pts=[],y=mix(0,T),jump=mix(3,42),amp=mix(16,96)
     for(let x=0;x<S;x+=jump)pts.push(x,y+mix(-amp,amp))
     line(pts,gray(mix(0,255)),mix(1.2,5))
   }
 }
 if(rand()<.43){
   const step=mix(10,80), off=mix(10,130), y=mix(8,T-8), sz=mix(6,24)
   for(let x=off;x<S;x+=step)line([x,y,x,y+sz*(rand()>.3?1:1.7)],gray(ink),mix(.5,3))
 }
 if(rand()<.45){
   const reps=Math.floor(mix(1,14)),r=mix(3,50)
   for(let j=0;j<reps;j++){
     const x=mix(0,S),y=mix(0,T),size=mix(.4,1.6)*r
     g.beginPath();g.arc(x,y,size,0,Math.PI*2)
     g.strokeStyle=gray(mix(0,255));g.lineWidth=mix(1,4)
     if(rand()<.5)g.stroke()
     else {let p=g.createRadialGradient(x,y,1,x,y,size)
       p.addColorStop(0,gray(mix(0,255)));p.addColorStop(1,gray(mix(0,255)))
       g.fillStyle=p;g.fill()}
   }
 }
 if(rand()<.5){
   const col=gray(mix(20,235)),h=mix(8,68)
   for(let x=mix(1,170);x<S;x+=h)rect(g,x,T,h*.65,-mix(8,250),col,2)
 }
 if(rand()<.22){
   for(let i=0,n=mix(18,497);i<n;i++)rect(g,mix(0,S),mix(0,T),mix(.8,6),mix(.8,6),gray(mix(0,255)))
 }
}
function lettering(bg,ink){
 const rows=mix(1,8), base=pick(families)
 if(rand()<.12)return
 let previous=-10
 const boxes=[]
 for(let n=0;n<rows;n++){
   const size=pick([mix(9.5,18),mix(12,32),mix(20,52),mix(10,22),mix(18,66)])
   const x=mix(-9,S-47),y=rand()<.45?mix(13,T):previous+size*1.28
   if(y-size>T-4) {previous=0;continue}
   const str=Array.from({length:pick([1,2,2,3,4,7,10])},()=>pick(tokens)).join(pick([' ',' ','  ',' / ',' · ']))
   a.font=(rand()<.42?'bold ':'')+size+'px "'+(rand()<.38?pick(families):base)+'"'
   const m=a.measureText(str),w=Math.min(S-x,m.width), top=y-m.actualBoundingBoxAscent,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
   if(h<4||w<6||boxes.some(([l,tt,r,bb])=>l<x+w+1&&r>x-1&&tt<top+h+3&&bb>top-3))continue
   const button=rand()<.39
   const reverse=button&&rand()<.57
   const baseColor=reverse?bg:ink
   let value=baseColor+(128-baseColor)*mix(-.4,.64)
   const padX=size*.48,padY=size*.36
   if(button){
     const fill=reverse?ink:bg
     rect(g,x-padX,top-padY,w+2*padX,h+2*padY,gray(fill),mix(0,10))
     if(rand()<.57){g.lineWidth=mix(.85,2.4);rect(g,x-padX,top-padY,w+2*padX,h+2*padY,gray(baseColor),3,true)}
   }
   if(rand()<.14)value=baseColor
   a.fillStyle=gray(value)
   a.fillText(str,x,y)
   rect(t,x/C,top/C,w/C,h/C,'white')
   boxes.push([x,top,x+w,top+h]);previous=top+h
 }
}
const hash=createHash('sha256')
for(let i=0;i<count;i++){
 const dark=rand()<.5,bg=dark?mix(0,97):mix(161,255),ink=dark?mix(170,255):mix(0,96)
 t.fillStyle='black';t.fillRect(0,0,W,H);a.clearRect(0,0,S,T)
 background(bg,ink);lettering(bg,ink)
 g.drawImage(layers,0,0)
 k.imageSmoothingQuality=pick(['medium','high','high','low'])
 k.drawImage(studio,0,0,W,H)
 const luma=field.data(),label=tag.data()
 const noise=pick([0,0,1,3,6,11])
 const quant=pick([1,1,1,2,4])
 for(let j=0;j<W*H;j++){
   row[j]=clamp(Math.round((luma[j*4]+noise*(rand()+rand()-1))/quant)*quant)
   row[W*H+j]=label[j*4]
 }
 fs.writeSync(out,row);hash.update(row)
 if(i===0||i%1024===1023)console.log(i+1,'/',count)
}
fs.closeSync(out)
fs.writeFileSync(target+'.json',JSON.stringify({version:1,seed,count,families,width:W,height:H,sha256:hash.digest('hex')},null,2)+'\n')
