// Training examples only. This generator never reads a video or a holdout.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'

const target = process.argv[2]
if (!target) throw Error('node training/sheets.mjs path/to/training.raw [count] [seed]')
const count = Number(process.argv[3] || 24576)
const seed = Number(process.argv[4] || 591817)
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
// Repeated symbols can look like letters at low resolution. Mix procedural
// non-text decoration with line drawings, gradients, fields and graph paper.
function patterns(bg,ink){
 for(let j=0,n=pick([0,1,1,1,2,2,3]);j<n;j++){
   const step=mix(4,34),size=mix(.8,step*.78)
   const shade=gray(mix(0,255))
   const cols=Math.ceil(mix(46,390)/step),rows=pick([1,1,1,2,Math.ceil(mix(14,144)/step)])
   const style=pick(['disc','ring','bar','bar','line','triangle','diamond','jitter','cross'])
   const height=mix(5,67),varies=rand()<.55, tilt=mix(-.72,.72)
   g.save();g.translate(mix(-40,S-85),mix(-12,T-8))
   if(rand()<.42)g.rotate(pick([Math.PI/2,mix(-.85,.85)]))
   g.lineWidth=mix(.9,4.7)
   for(let v=0;v<rows;v++)for(let u=0;u<cols;u++){
     let x=u*step,y=v*step
     if(style==='jitter'){x+=mix(-9,9);y+=mix(-9,9)}
     const r=varies?size*mix(.58,1.12):size, len=varies?height*mix(.14,1):height
     const s=varies&&rand()<.18?gray(bg):shade
     g.beginPath()
     if(style==='bar')rect(g,x,y,r,len,s)
     if(style==='ring'||style==='disc'||style==='jitter'){
       g.arc(x,y,r*.5,0,Math.PI*2)
       g.strokeStyle=s;g.fillStyle=s
       if(style==='ring')g.stroke();else g.fill()
     }
     if(style==='line')line([x,y,x+len*tilt,y+len],s,r*.6)
     if(style==='triangle'||style==='diamond')line([x,y-r,x+r*.7,y,x,y+r,style==='diamond'?x-r*.7:x,y,x,y-r],s,1.65)
     if(style==='cross'){line([x-r,y,x+r,y],s,1.65);line([x,y-r,x,y+r],s,1.65)}
   }
   g.restore()
 }
 if(rand()<.21){
   g.save();g.translate(mix(-20,S),mix(-20,T))
   const radius=mix(14,193),n=Math.round(mix(6,131)),col=gray(mix(0,255)),width=mix(.5,5)
   for(let i=0;i<n;i++){
     g.rotate(Math.PI*2/n)
     line([radius*mix(.35,.96),0,radius,0],col,width)
   }
   g.restore()
 }
 if(rand()<.33){
   const x=mix(-20,S),y=mix(-20,T),n=Math.floor(mix(2,14))
   const c=gray(mix(0,255)),width=mix(.8,7.5),ax=mix(16,170),ay=mix(8,98)
   for(let i=0;i<n;i++){
     const rise=mix(-2,6)*i
     g.beginPath();g.moveTo(x-ax,y+rise)
     g.bezierCurveTo(x-ax*.4,y+ay+rise,x+ax*.4,y-ay+rise,x+ax,y+rise)
     g.strokeStyle=c;g.lineWidth=width;g.stroke()
   }
 }
 // Areas resembling shadows, terrain and paper grain, with no text.
 if(rand()<.22){
   g.save()
   g.translate(mix(0,S),mix(0,T));g.beginPath()
   const R=mix(48,190);g.arc(0,0,R,0,Math.PI*2);g.clip()
   const c=gray(mix(0,255)),d=gray(mix(0,255))
   const field=g.createLinearGradient(-R,-R,R,R)
   field.addColorStop(0,c);field.addColorStop(1,d);g.fillStyle=field;g.fill()
   g.globalAlpha=mix(.08,.37)
   for(let i=0;i<410;i++){
     const size=Math.pow(rand(),4)*R*.25+1
     g.beginPath();g.arc(mix(-R,R),mix(-R,R),size,0,Math.PI*2)
     g.fillStyle=rand()>.5?'black':'white';g.fill()
   }
   g.restore()
 }
}
const chars='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefgjkmnrszπΔλΣβθφΩμσ∅±%'
const symbol=()=>pick(chars)
const digits=()=>String(Math.floor(mix(0,100)))
const tiny=()=>pick([digits(),digits(),symbol(),symbol(),symbol(),symbol()+symbol(),'-'+digits(),digits()+'.'+digits(),symbol()+'²',digits()+'°',symbol()+'₁'])
function lettering(bg,ink){
 const rows=mix(3,16), base=pick(families)
 if(rand()<.105)return
 let previous=-10
 const boxes=[]
 const axes=rand()<.35, step=mix(24,60), start=mix(8,128),level=pick([mix(16,84),mix(240,316)])
 for(let n=0;n<rows;n++){
   const size=axes?step*mix(.36,.69):pick([mix(11.5,23),mix(12,30),mix(18,51),mix(13,23),mix(22,78)])
   const x=axes?start+n*step:mix(-6,S-28),y=axes?level:(rand()<.56?mix(12,T):previous+size*1.35)
   if(y-size>T-4||x>S-4) {previous=0;continue}
   const brief=axes||rand()<.46
   const str=brief?tiny():Array.from({length:pick([1,1,2,2,3,4,7,10])},()=>pick(tokens)).join(pick([' ',' ','  ',' / ',' · ']))
   a.font=(rand()<.18?'italic ':'')+(rand()<.34?'bold ':'')+size+'px "'+(rand()<.45?pick(families):base)+'"'
   const m=a.measureText(str),w=m.actualBoundingBoxRight+m.actualBoundingBoxLeft
   const h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
   const left=-m.actualBoundingBoxLeft,top=-m.actualBoundingBoxAscent
   const angle=axes||rand()<.74?0:pick([-.5*Math.PI,.5*Math.PI,mix(-.87,.87),mix(-.45,.45)])
   const co=Math.cos(angle),si=Math.sin(angle)
   const corners=[[left,top],[left+w,top],[left,top+h],[left+w,top+h]]
   const xs=corners.map(([u,v])=>x+u*co-v*si), ys=corners.map(([u,v])=>y+u*si+v*co)
   const l=Math.min(...xs),r=Math.max(...xs),t0=Math.min(...ys),b=Math.max(...ys)
   if(h<4||w<2||b<2||r<2||l>S-2||t0>T-2||boxes.some(([ll,tt,rr,bb])=>ll<r+1&&rr>l-1&&tt<b+2&&bb>t0-2))continue
   const button=!axes&&rand()<.29
   const reverse=button&&rand()<.5
   const baseColor=reverse?bg:ink
   const padX=size*.48,padY=size*.36
   if(button){
     g.save();g.translate(x,y);g.rotate(angle)
     const fill=reverse?ink:bg
     rect(g,left-padX,top-padY,w+2*padX,h+2*padY,gray(fill),mix(0,10))
     if(rand()<.57){g.lineWidth=mix(.85,2.4);rect(g,left-padX,top-padY,w+2*padX,h+2*padY,gray(baseColor),3,true)}
     g.restore()
   }
   a.save();a.translate(x,y);a.rotate(angle)
   a.fillStyle=gray(baseColor)
   if(rand()<.27)a.globalAlpha=mix(.32,.81)
   a.fillText(str,0,0)
   a.restore()
   // A small margin improves supervision for narrow glyphs and single digits.
   const guard=brief?2.8:1.25
   t.save();t.translate(x/C,y/C);t.rotate(angle)
   rect(t,(left-guard)/C,(top-guard)/C,(w+2*guard)/C,(h+2*guard)/C,'white')
   t.restore()
   boxes.push([l,t0,r,b]);previous=b
 }
}
const hash=createHash('sha256')
for(let i=0;i<count;i++){
 const dark=rand()<.5,bg=dark?mix(0,97):mix(161,255),ink=dark?mix(170,255):mix(0,96)
 t.fillStyle='black';t.fillRect(0,0,W,H);a.clearRect(0,0,S,T)
 background(bg,ink);patterns(bg,ink);lettering(bg,ink)
 g.drawImage(layers,0,0)
 k.imageSmoothingQuality=pick(['medium','high','high','low'])
 k.drawImage(studio,0,0,W,H)
 const luma=field.data(),label=tag.data()
 const noise=pick([0,0,0,1,2,4,7,12])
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
