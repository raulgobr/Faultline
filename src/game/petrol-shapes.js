import {vec,part,ID,MAT as M} from './common.js'

// The baked models of a petrol station, each with the box it fills: middle and
// size in metres, seen from the foot of its piece. tools/models/petrol.mjs
// builds into the same boxes, so a mesh and its place cannot drift apart. The
// colour of a part is the main colour of the brand, all else is in the model.
export const PETROL={
  petrolPump:[[0,.92,0],[.98,1.84,.56]],
  petrolColumn:[[0,2.22,0],[.4,4.44,.4]],
  petrolGuard:[[0,.475,0],[.1,.95,.94]],
  petrolBin:[[0,.51,0],[.5,1.02,.42]],
  petrolTray:[[0,.04,0],[4.1,.05,6.6]],
  petrolFascia:[[0,.46,0],[4.1,.92,.2]],
  petrolFasciaEnd:[[0,.46,0],[6.6,.92,.2]],
  petrolWindow:[[0,1.55,0],[3.3,3.1,.16]],
  petrolSide:[[0,1.55,0],[3,3.1,.16]],
  petrolDoor:[[0,1.55,0],[3.3,3.1,.16]],
  petrolCooler:[[0,1.2,.26],[3.2,2.4,.4]],
  petrolBack:[[0,1.55,0],[3.3,3.1,.17]],
  petrolSignWall:[[0,1.55,0],[3,3.1,.17]],
  petrolShelf:[[0,.71,0],[2.7,1.42,.62]],
  petrolCounter:[[0,.675,0],[.72,1.35,2.2]],
  petrolShopRoof:[[0,.31,.3],[3.3,.62,7.3]],
  petrolBoard:[[0,3.2,0],[.34,6.4,2.06]],
  petrolPrices:[[0,3.12,0],[.32,2.6,1.8]],
  petrolAir:[[0,.75,0],[.52,1.5,.4]],
  petrolVents:[[0,2.15,0],[1.3,4.3,.14]],
  petrolCage:[[0,.76,0],[1.94,1.52,.68]],
  petrolCrates:[[0,.5,0],[1.7,1,.8]],
  petrolIceBox:[[0,.95,0],[1.3,1.9,.78]],
  petrolIsland:[[0,.09,0],[10.7,.18,1.14]],
  petrolLid:[[0,.03,0],[1.12,.06,1.12]],
  petrolDrain:[[0,.03,0],[8.8,.05,.3]],
  // The names of the three brands and their size on the edge of the canopy.
  petrolNameTide:[[0,0,.02],[2.72,.31,.05]],
  petrolNameKitti:[[0,0,.02],[3.06,.31,.05]],
  petrolNameRed:[[0,0,.02],[2.72,.31,.05]]
}
export function model(name,color,mat=M.PLAIN,q=ID){
  const [[x,y,z],[w,h,d]]=PETROL[name]
  return part(x,y,z,w,h,d,color,mat,q,name)
}
// A name in raised letters, `size` metres wide and high, in front of a panel.
export function lettered(name,x,y,z,w,h,color,q=ID){
  return {...part(x,y,z,w,h,.05,color,M.GLOW,q,name),p:vec(0,0,.02).applyQuaternion(q).add(vec(x,y,z))}
}
