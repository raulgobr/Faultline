import {ram} from '../tank-ram.js'

// Sixty tonnes on tyres as tall as a car. The haul truck and the bulldozer push nothing
// ahead of them the way a car does with a dustbin: they roll over it like a tank.
const way={speed:0}
export const rollsOver=({kind})=>kind==='dumper'||kind==='dozer'
export function rollOver(arena,o,dt){
  const {tyres}=o
  way.speed=tyres.speed
  ram(arena,o,way,tyres.throttle,0,dt,tyres.press??={})
}
