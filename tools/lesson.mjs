// Rebuild the localized sample from NASA map files and original geometry.
// node tools/lesson.mjs nasa-directory existing-output-directory en|es [film]
// Set FFMPEG for a nonstandard ffmpeg path. No network access is required.
import {lunar} from './lunar.mjs'
import {toVTT, toSRT} from '../docs/core/timing.js'
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import fs from 'node:fs'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const [dir,out,lang,mode='checks']=process.argv.slice(2)
assert.ok(dir&&out&&['es','en'].includes(lang))
const es=lang==='es'
const say=(en,spanish)=>es?spanish:en
const tracks=[
 say('Why call a half-lit Moon a quarter?', '¿Por qué media Luna se llama cuarto creciente?'),
 say('The Sun lights half of the Moon’s surface.', 'El Sol ilumina la mitad de la superficie lunar.'),
 say('At first quarter we see half the disc lit up.', 'En cuarto creciente vemos medio disco iluminado.'),
 say('The lunar cycle begins at new Moon.', 'El ciclo lunar empieza en luna nueva.'),
 say('Count the days until the next new Moon.', 'Cuenta los días hasta la próxima luna nueva.'),
 say('A quarter of the cycle takes about a week.', 'Un cuarto del ciclo dura unos siete días.'),
 say('How far through the cycle is a full Moon?', '¿Qué parte del ciclo ha pasado en luna llena?'),
 say('Half a cycle. Now the whole disc looks bright.', 'Medio ciclo. Ahora vemos todo el disco iluminado.')
].map((text,i)=>({start:i*4500,end:(i+1)*4500,text}))
const file=suffix=>join(out,'quarter-'+lang+'.'+suffix)
fs.writeFileSync(file('vtt'),toVTT(tracks))
fs.writeFileSync(file('srt'),toSRT(tracks))
for(const [name,alias] of [['atkinson','Reader'],['space','Title'],['mono','Fixed']])
  assert.ok(GlobalFonts.registerFromPath('docs/art/'+name+'.woff2',alias))
const moon=await lunar(dir)
const W=1280,H=720,fps=60,duration=36
const tau=2*Math.PI
const board=createCanvas(W,H),g=board.getContext('2d')
const mix=(a,b,t)=>a+(b-a)*t
const step=(a,b,t)=>{let f=Math.min(1,Math.max(0,(t-a)/(b-a)));return f*f*f*(10+f*(-15+6*f))}
const ivory='#fff7e8',honey='#ffbd6c',aqua='#83e0dd',dust='#bccde0'
function layer(alpha,fn){if(alpha<=.001)return;g.save();g.globalAlpha*=alpha;fn();g.restore()}
function circle(x,y,r,color,stroke=0){
 g.beginPath();g.arc(x,y,r,0,tau)
 if(stroke){g.strokeStyle=color;g.lineWidth=stroke;g.stroke()}
 else{g.fillStyle=color;g.fill()}
}
function path(points,c,w=2){
 g.beginPath()
 for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
 g.strokeStyle=c;g.lineWidth=w;g.stroke()
}
function label(txt,x,y,px,color=ivory,face='Reader',align='center',weight=400){
 g.fillStyle=color;g.font=weight+' '+px+'px "'+face+'"'
 g.textAlign=align;g.textBaseline='alphabetic';g.fillText(txt,x,y)
}
function glow(ctx,x,y,rgb,r,alpha){
 const grad=ctx.createRadialGradient(x,y,0,x,y,r)
 for(const [t,k] of [[0,1],[.3,.46],[.6,.115],[1,0]])grad.addColorStop(t,'rgba('+rgb+','+alpha*k+')')
 ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,2*r,2*r)
}
const base=createCanvas(W,H),b=base.getContext('2d')
const bg=b.createLinearGradient(0,0,W,H)
bg.addColorStop(0,'#112340');bg.addColorStop(.58,'#0a1227');bg.addColorStop(1,'#100f22')
b.fillStyle=bg;b.fillRect(0,0,W,H)
glow(b,188,490,'25,93,154',640,.38)
glow(b,1068,123,'101,80,164',530,.26)
let seed=99439
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<960;i++){
 const x=random()*W,y=random()*H,r=.28+Math.pow(random(),6)*1.3
 b.fillStyle='rgba(190,225,255,'+(.09+random()*.51)+')'
 b.beginPath();b.arc(x,y,r,0,tau);b.fill()
 if(r>1.4)glow(b,x,y,'170,222,255',10,.22)
}
function lunarDisc(phase,x,y,r){
 g.drawImage(moon(phase),x-r,y-r,2*r,2*r)
 circle(x,y,r+.1,'#c4deff4f',.94)
}
function focusMark(x,y,r,color){
 const L=r*.21
 for(const i of [-1,1])for(const j of [-1,1]){
   path([x+i*(r-L),y+j*r,x+i*r,y+j*r,x+i*r,y+j*(r-L)],color,2.4)
 }
}
function arrow(x,y,end,c){
 path([x,y,end,y],c,2.6)
 const d=Math.sign(end-x)
 path([end-11*d,y-7,end,y,end-11*d,y+7],c,2.6)
}
function dotted(x,y,end,ey){
 g.setLineDash([4,8]);path([x,y,end,ey],aqua,2);g.setLineDash([])
}
function draw(t) {
 g.resetTransform();g.globalAlpha=1;g.lineCap='round';g.lineJoin='round'
 g.drawImage(base,0,0)
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
 const fade=(start,end,r=.32)=>step(start,start+r,t)*(1-step(end-r,end,t))
 const light=step(4.44,5.25,t), center=step(8.91,9.72,t), cycle=step(13.27,14.49,t), end=step(31.84,32.97,t)
 const stripOut=step(31.42,31.99,t)
 const x=mix(mix(364+14*step(0,4.4,t),460,light),640,center)
 const y=mix(333,360,center)
 const rad=mix(213+6*step(0,4.4,t),203,center)
 const lanes=[146,393,640,887,1134]
 const cy=349, cr=90
 layer(1-cycle,()=>{
   glow(g,x-45,y,'64,147,220',rad*1.86,.55)
   layer(1-light,()=>{
     // The outer instrument ring stays clear of the instructional captions.
     circle(x,y,rad+26,'#98cbe24d',1.15)
     for(let i=0;i<60;i++){
       const a=t*.026+i*tau/60, p=rad+23, q=rad+(i%5===0?34:28)
       path([x+p*Math.cos(a),y+p*Math.sin(a),x+q*Math.cos(a),y+q*Math.sin(a)],i%5?'#90bfd481':'#f2c17c',i%5?1:2)
     }
   })
 })
 layer(1-step(4.02,4.44,t),()=>{
   const u=711,dy=-8*step(0,4,t)
   label(say('LUNAR PHASES','FASES LUNARES'),u,194+dy,26,honey,'Fixed','left')
   label(say('First','Cuarto'),u-3,301+dy,100,ivory,'Title','left',700)
   label(say('quarter','creciente'),u-3,398+dy,100,ivory,'Title','left',700)
   path([u,458+dy,u+385,458+dy],'#d7f1ff3b',2)
   for(let n=0;n<5;n++){
     const cx=u+25+n*81
     lunarDisc(n/8,cx,458+dy,n===2?23:16)
     if(n===2)circle(cx,458+dy,31,honey,2.4)
   }
   const tx=say('½ of the disc is bright','½ del disco iluminado')
   label(tx,640,658,50,aqua,'Reader','center',700)
 })
 layer(fade(4.49,8.89,.54),()=>{
    glow(g,1348,310,'255,136,44',508,.82)
    circle(1692,310,486,honey)
    for(let i=-3;i<=3;i++){
      const dy=i*57,xx=x+Math.sqrt(rad*rad-dy*dy)+23
      const yy=y+dy
      arrow(1190,yy,xx,'#f0be78cc')
      const q=((t*.62+4)%1)
      layer(step(0,.12,q)*(1-step(.88,1,q)),()=>circle(mix(1190,xx,q),yy,3.6,ivory))
    }
    path([1062,y+171,1003,598,757,598,736,618],honey,1.75)
    circle(1062,y+171,5,honey)
    label(say('Sunlight','Luz solar'),640,658,53,honey,'Reader','center',700)
 })
 // Follow the same first-quarter disc from the close-up to the phase strip.
 layer(1-stripOut,()=>{
   const xx=mix(x,lanes[1],cycle),yy=mix(y,cy,cycle),rr=mix(rad,cr,cycle)
   lunarDisc(.25,xx,yy,rr)
 })
 layer(1-step(4.02,4.44,t),()=>{
   path([x+129,y+rad*.57,585,597,632,597],aqua,2.3)
   circle(x+129,y+rad*.57,6,'#173450')
   circle(x+129,y+rad*.57,4,aqua)
 })
 layer(fade(9,13.22,.46),()=>{
    const p=step(9.22,12.12,t)
    dotted(x,y-rad,x,y-rad+2*rad*p)
    label(say('View from Earth','Vista desde la Tierra'),640,102,49,aqua,'Reader','center',700)
    layer(step(9.62,10.46,t),()=>{
      path([x-126,y,327,y],aqua);path([x+126,y,953,y],honey)
      circle(x-126,y,5,aqua);circle(x+126,y,5,honey)
      label(say('Night','Noche'),300,y+15,51,aqua,'Reader','right')
      label(say('Day','Día'),980,y+15,51,honey,'Reader','left')
    })
 })
 layer(step(14.16,14.87,t)*(1-stripOut),()=>{
    const progress=step(18.32,21.20,t)
    path([146,cy+144,1134,cy+144],'#7ba9c1a8',2)
    const ix=step(22.51,23.25,t), hx=step(29.27,31.08,t)
    const stop=t<22.28?progress:(ix+hx)*.25
    const alpha=1-step(21.74,22.23,t)+step(22.34,22.74,t)
    layer(alpha,()=>{
      path([146,cy+144,146+stop*988,cy+144],honey,5)
      circle(146+stop*988,cy+144,8,honey)
    })
    for(const [i,cx] of lanes.entries()){
      if(i!==1&&i!==2)lunarDisc(i/4,cx,cy,cr)
      path([cx,cy+126,cx,cy+161],dust,2)
      const signs=['0','¼','½','¾','1']
      const active=(t<18&&i===0)||(t>=22.5&&t<27&&i===1)||(t>=31.04&&i===2)
      label(signs[i],cx,cy+221,64,active?honey:dust,'Title','center',700)
      const focus=i===0?fade(13.8,18,.32):i===1?fade(22.48,27,.32):
       i===2?step(27,27.42,t):0
      layer(focus,()=>focusMark(cx,cy,cr+16,honey))
    }
    layer(fade(13.62,18.08),()=>{
      label(say('New Moon','Luna nueva'),640,100,49,aqua,'Reader','center',700)
      const run=458*step(14.22,16.10,t)
      const dx=Math.max(146,476-run),dy=85+Math.max(0,run-330)
      path([476,85,dx,85,dx,dy],aqua)
      circle(dx,dy,5,aqua)
    })
    layer(fade(18.08,22.40),()=>{
      label(say('New Moon','Luna nueva'),161,210,50,ivory,'Reader','center',700)
      label(say('New Moon','Luna nueva'),1119,210,50,ivory,'Reader','center',700)
      label(say('≈ 29.5 days','≈ 29,5 días'),640,657,53,honey,'Reader','center',700)
    })
    layer(ix*(1-step(26.65,27.12,t)),()=>{
      label(say('First quarter','Cuarto creciente'),393,207,50,ivory,'Reader','center',700)
      layer(step(23.33,24.29,t),()=>label(say('¼ cycle ≈ 7.4 days','¼ de ciclo ≈ 7,4 días'),640,657,51,honey,'Reader','center',700))
    })
    layer(step(27.01,27.37,t),()=>{
      label(say('Full Moon','Luna llena'),640,103,51,aqua,'Reader','center',700)
      dotted(640,131,640,131+90*step(27.23,28.45,t))
    })
 })
 layer(step(14.16,14.87,t),()=>{
    const cy0=mix(cy,358,end), r=mix(cr,205,end)
    layer(end,()=>glow(g,640,cy0,'105,159,230',454,.72))
    lunarDisc(.5,640,cy0,r)
 })
 layer(step(32.04,32.68,t),()=>{
   label(say('½ cycle ≈ 14.8 days','½ ciclo ≈ 14,8 días'),640,106,50,aqua,'Reader','center',700)
 })
 return board
}

const times=[0,6.55,11.25,15.75,20.25,24.75,29.25,34.25]
if(mode==='tracks')process.exit(0)
if(mode==='film'){
 const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
  '-nostdin','-nostats','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgba',
  '-video_size',W+'x'+H,'-framerate',String(fps),'-i','pipe:0','-an',
  '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
  '-c:v','libx264','-crf','17','-preset','medium','-threads','6','-g','60','-bf','3',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-movflags','+faststart','-metadata','title='+say('First quarter','Cuarto creciente'),file('mp4')
 ],{stdio:['pipe','ignore','inherit']})
 const done=once(encoder,'close')
 for(let n=0;n<duration*fps;n++){
   const bytes=draw(n/fps).data()
   // A dedicated copy avoids mutation while the pipe is still flushing.
   if(!encoder.stdin.write(Buffer.from(bytes)))await once(encoder.stdin,'drain')
   if(n%270===0)console.log(lang,n,'/',duration*fps)
 }
 encoder.stdin.end()
 const [code]=await done
 if(code)throw Error('ffmpeg exited '+code)
} else{
 const sheet=createCanvas(W,H*2),k=sheet.getContext('2d')
 k.imageSmoothingQuality='high'
 for(let i=0;i<times.length;i++){
    const img=draw(times[i])
    k.drawImage(img,(i%2)*640,Math.floor(i/2)*360,640,360)
    fs.writeFileSync(file('still-'+i+'.png'),img.toBuffer('image/png'))
 }
 fs.writeFileSync(file('sheet.jpg'),sheet.toBuffer('image/jpeg',95))
}
