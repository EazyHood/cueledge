import {createCanvas} from '@napi-rs/canvas'
import {openSync,readSync,writeFileSync,closeSync} from 'node:fs'
const W=160,H=112,N=W*H
const data=Buffer.alloc(N*2*24),fd=openSync(process.argv[2],'r')
readSync(fd,data)
closeSync(fd)
const board=createCanvas(W*6,H*4),g=board.getContext('2d')
for(let n=0;n<24;n++){
 const layer=g.createImageData(W,H)
 for(let j=0;j<N;j++){
   const v=data[N*2*n+j],a=data[N*(2*n+1)+j]/255*.4
   layer.data[4*j]=v*(1-a)+255*a
   layer.data[4*j+1]=v*(1-a)+92*a
   layer.data[4*j+2]=v*(1-a)+68*a
   layer.data[4*j+3]=255
 }
 g.putImageData(layer,n%6*W,Math.floor(n/6)*H)
}
writeFileSync(process.argv[3],board.toBuffer('image/png'))
