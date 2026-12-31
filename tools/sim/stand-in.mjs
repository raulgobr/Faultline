// Fills the districts on the shores to their budget, whatever is built there:
//   node --import ./tools/sim/stand-in.mjs tools/sim/draw.mjs --areas
// `standIn` does the same for Vite, see build.mjs and tools/gpu/run.mjs.
import {registerHooks} from 'node:module'
import {fileURLToPath} from 'node:url'

const own=new URL('stand-in-areas.js',import.meta.url).href
const real=url=>url.split('?')[0].endsWith('/src/game/areas/index.js')
registerHooks({
  resolve(specifier,context,next){
    const found=next(specifier,context)
    return real(found.url)?{...found,url:own}:found
  }
})
export const standIn={
  name:'stand-in-districts',enforce:'pre',
  resolveId(id,importer){return importer&&/areas\/index\.js$/.test(id)?fileURLToPath(own):null}
}
