// Ironside Docks, the container port at the end of the west bridge. The plan with
// all places is docks-plan.js. Quay and cranes lie along the water, the yard and
// the railway behind them, warehouses and the customs house south of the road.
import {layGround} from './docks-ground.js'
import {layYard} from './docks-yard.js'
import {raiseCranes} from './docks-cranes.js'
import {buildSheds} from './docks-sheds.js'
import {buildWorks} from './docks-works.js'
import {fillDocks} from './docks-life.js'
import {layShip} from './docks-ship.js'
import {yard} from './docks-plan.js'

export function docks(kit){
  layGround(kit)
  raiseCranes(kit)
  buildSheds(kit)
  buildWorks(kit)
  layYard(kit)
  fillDocks(kit)
  layShip(kit)
  kit.place('IRONSIDE DOCKS',-566,-38,'district')
  kit.place('CONTAINER YARD',(yard.blocks[0]+yard.blocks.at(-1))*.5,-80,'yard')
}
