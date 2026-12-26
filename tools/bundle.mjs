// Compile just the small reader for the single-file export.
// Only product code, license text and local typefaces go into this bundle.
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n')
const app=await build({entryPoints:['docs/core/portable.js'],format:'iife',bundle:true,
  write:false,platform:'browser',target:'es2022',minify:true,legalComments:'none',charset:'ascii'})
const js=app.outputFiles[0].text
const fonts=read('docs/art/fonts.css').replace(/url\(([^()]+\.woff2)\)/gu,(_,file)=>
  'url(data:font/woff2;base64,'+readFileSync('docs/art/'+file).toString('base64')+')')
const css=fonts+read('docs/core/view.css')+read('docs/core/portable.css')
const notices=['LICENSE','docs/art/atkinson-license.txt','docs/art/space-license.txt','docs/art/mono-license.txt'].map(read).join('\n\n')
assert.doesNotMatch(js+notices,/<\/script/iu)
assert.doesNotMatch(css,/<\/style/iu)
assert.doesNotMatch(js,/\beval\(|new Function\(|fetch\(/u)
const bundle=JSON.stringify({js,css,notices})+'\n'
if(process.argv.includes('--check'))assert.equal(bundle,read('docs/reader.json'),'Run npm run bundle to refresh reader.json')
else writeFileSync('docs/reader.json',bundle)
console.log('Portable player',Buffer.byteLength(bundle),'bytes, including fonts and licenses.')
