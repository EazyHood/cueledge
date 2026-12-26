import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,sep,extname} from 'node:path'

const docs=fileURLToPath(new URL('../docs/',import.meta.url))
const tests=fileURLToPath(new URL('../tests/',import.meta.url))
const drill=fileURLToPath(new URL('../scratch/drill/',import.meta.url))
const port=Number(process.env.PORT||7143)
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8','.vtt':'text/vtt; charset=utf-8',
  '.css':'text/css; charset=utf-8','.txt':'text/plain; charset=utf-8','.json':'application/json',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.srt':'text/plain; charset=utf-8',
  '.mp4':'video/mp4','.wasm':'application/wasm','.jpg':'image/jpeg','.png':'image/png'}
const check=process.argv.includes('--checks')
const server=createServer(async(req,res)=>{
  try{
    if(req.headers.host!=='127.0.0.1:'+port&&req.headers.host!=='localhost:'+port)throw Error()
    if(!['HEAD','GET'].includes(req.method))throw Error()
    const raw=new URL(req.url,'http://127.0.0.1').pathname
    const isTest=check&&/^\/(?:browser\.html|cases\.js|ice\.(?:vtt|json))$/u.test(raw)
    const isDrill=check&&/^\/drill\.(?:mp4|vtt|json)$/u.test(raw)
    const root=resolve(isDrill?drill:isTest?tests:docs)
    const file=resolve(root,raw==='/'?'index.html':decodeURIComponent(raw.slice(1)))
    const kind=types[extname(file)]
    if(!file.startsWith(root+sep)||!kind)throw Error()
    const bytes=await readFile(file)
    res.writeHead(200,{'Content-Type':kind,'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Content-Length':bytes.length})
    res.end(req.method==='HEAD'?undefined:bytes)
  }catch{
    res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found')
  }
})
server.listen(port,'127.0.0.1',()=>{
  console.log('CueLedge · http://127.0.0.1:'+port+'/')
  if(check)console.log('Browser tests · http://127.0.0.1:'+port+'/browser.html')
})
