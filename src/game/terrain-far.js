import {FAR_HEIGHTS,FAR_BIOMES} from './terrain-far-data.js'
import {unpack} from './terrain-file.js'

// The land behind the open country, for the eye alone: nobody gets there. The
// same mountains go on in a coarser grid, along a coast that draws back to the
// north, until the haze takes them. tools/terrain/bake.mjs has made it to run
// into the ground of terrain.js, a little before that ends.
export const FAR_GRAIN=1/4           // metres
export const FAR_GRID={left:-9600,top:-10800,wide:481,deep:261,cell:40}
export function farGrid(){
  const {wide,deep}=FAR_GRID,heights=Float32Array.from(unpack(FAR_HEIGHTS,wide*deep,wide),v=>v*FAR_GRAIN)
  return {heights,...FAR_GRID}
}
export const farBiomes=()=>Uint8Array.from(unpack(FAR_BIOMES,FAR_GRID.wide*FAR_GRID.deep,FAR_GRID.wide))
