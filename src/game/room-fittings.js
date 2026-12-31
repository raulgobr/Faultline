import {MAT as M,TAU,rot} from './common.js'
import {ROOM,finish} from './room-kinds.js'

// Things that belong to the walls and ceilings of rooms. They are baked, see
// tools/models/rooms.mjs. Middle and size in metres, x, y, z, width, height,
// depth: against a wall at z=0, under a ceiling at y=0.
export const WALL_PIECE=[1,3.736,.126]
export const FITTINGS={
  liftDoor:[0,1.12,.04,1.18,2.24,.08],liftPanel:[0,0,.01,.12,.3,.02],
  cornice:[0,-.048,.041,1,.096,.082],radiator:[0,.3,.07,1.2,.6,.14],socket:[0,0,.005,.153,.082,.01],
  curtains:[0,1.45,.085,1.9,2.9,.13],blind:[0,-.85,.035,1.2,1.7,.05],
  airOutlet:[0,-.005,0,.6,.01,.6],smokeDetector:[0,-.022,0,.104,.044,.104],sprinkler:[0,-.028,0,.072,.056,.072],
  panelLamp:[0,0,0,1.2,.014,.3],downlight:[0,0,0,.17,.016,.17],stripLamp:[0,.02,0,1.5,.07,.09],
  airDuct:[0,0,0,2.4,.42,.42],cableTray:[0,.025,0,2.4,.05,.3],hoseCabinet:[0,0,.09,.66,.72,.18]
}
// Puts one down in the frame of the kit, stretched if need be.
export function fit(kit,name,x,y,z,color,{param=finish(ROOM.MODEL),wide=1,high=1,deep=1,turn=0}={}){
  const [px,py,pz,w,h,d]=FITTINGS[name],c=Math.cos(turn),s=Math.sin(turn),ax=px*wide,az=pz*deep
  return kit.put(name,x+ax*c+az*s,y+py*high,z-ax*s+az*c,w*wide,h*high,d*deep,color,M.ROOM,param,turn?rot(0,turn):undefined)
}
// What `draw` puts down belongs to the part `host`, a wall or a ceiling. It is
// drawn in close views only, on it or `instead` of it, and goes when it breaks.
export function adorn(kit,host,draw,instead=false){
  const from=kit.parts.length
  draw()
  const parts=kit.parts.splice(from)
  if(host.more)host.more.parts.push(...parts)
  else host.more={at:host.p,parts,instead}
}
// The part of a list that lies over or under this point, or beside it.
export const partAt=(parts,x,z,m=.12)=>parts.find(({p,s})=>Math.abs(p.x-x)<s.x/2+m&&Math.abs(p.z-z)<s.z/2+m)
// Quarter turns that let +z look into the room, for the sides 0 to 3.
export const INWARD=[TAU/2,-TAU/4,0,TAU/4]
// The frame of a side of a room at the coordinate `at` along it.
export function onSide(kit,r,side,at){
  return kit.at(side===1?r.x1:side===3?r.x0:at,side===0?r.z1:side===2?r.z0:at,INWARD[side])
}
