import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const clang=process.env.CLANG||'clang'
const flags=['--target=wasm32','-std=c11','-O3','-Wall','-Wextra','-nostdlib','-msimd128',
  '-Wl,--no-entry','-Wl,--strip-all','-Wl,--export-memory','-Wl,--export=conv','-Wl,--export=__heap_base']
execFileSync(clang,[...flags,'training/conv.c','-o','docs/model/conv.wasm'],{stdio:'inherit'})
