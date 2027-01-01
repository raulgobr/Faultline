import {packs} from '../../src/game/audio-textures.js'

// All recordings that the game paints during play. A buffer belongs to no device, so
// one file of tests paints them once, and every further test takes them as they are.
let shelf=null
export function unpack({audio,ctx}){
  const {bank,later}=audio
  if(shelf){
    Object.assign(bank,shelf)
    later.left.length=0
    return
  }
  later.complete(ctx,bank)
  shelf=Object.fromEntries(Object.values(packs).flatMap(pack=>Object.keys(pack)).map(name=>[name,bank[name]]))
}
