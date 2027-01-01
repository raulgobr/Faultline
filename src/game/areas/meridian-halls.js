import {opera} from './meridian-halls-opera.js'
import {arena} from './meridian-halls-arena.js'
import {galleria} from './meridian-halls-galleria.js'
import {museum} from './meridian-halls-museum.js'
import {market} from './meridian-halls-market.js'
import {station} from './meridian-halls-station.js'
import {operaSquare,park,steps} from './meridian-halls-squares.js'

// The public buildings of Meridian and the squares between them. `lots` holds the lots
// that belong to them by name, see PLAN in meridian.js: station, opera, galleria, steps,
// park, arena, museum, market.
export function halls(kit,lots){
  opera(kit)
  operaSquare(kit,lots.opera)
  arena(kit)
  galleria(kit)
  museum(kit)
  steps(kit,lots.steps)
  station(kit,lots.station)
  market(kit,lots.market)
  park(kit,lots.park)
  // People gather at the doors. The names are on the map as well.
  for(const [name,lot,dx,dz] of [['Meridian Arena',lots.arena,-46,0],['Galleria',lots.galleria,-46.5,0],['Museum',lots.museum,0,-28]])kit.place(name,lot.x+dx,lot.z+dz,'crowd')
}
