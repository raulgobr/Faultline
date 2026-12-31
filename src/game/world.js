import {EDGE,PITCH,clamp} from './common.js'

export const WATER=-3.6
// All land is flat and made of rectangles. Every street of the world lies on
// one lattice: line i runs at i*PITCH, along z (axis 0) or along x (axis 1).
// West, East and South are the shores around the island, each at the far end
// of a bridge. Northbank has one more shore behind it, across the dam.
export const CENTRAL={id:'central',left:-EDGE,right:EDGE,top:-EDGE,bottom:EDGE}
export const NORTH={id:'north',left:-124,right:236,top:-740,bottom:-462}
export const WEST={id:'west',left:-806,right:-462,top:-540,bottom:540}
export const EAST={id:'east',left:462,right:806,top:-540,bottom:540}
export const SOUTH={id:'south',left:-300,right:300,top:462,bottom:806}
export const HILLS={id:'hills',left:-300,right:412,top:-1140,bottom:-852}
// Dams carry one street each: Northbank to the hills, the airport to both shores.
export const NORTH_DAM={id:'northDam',left:45.5,right:66.5,top:HILLS.bottom,bottom:NORTH.top}
export const WEST_DAM={id:'westDam',left:WEST.right,right:SOUTH.left,top:493.5,bottom:514.5}
export const EAST_DAM={id:'eastDam',left:SOUTH.right,right:EAST.left,top:493.5,bottom:514.5}
export const DAMS=[NORTH_DAM,WEST_DAM,EAST_DAM]
export const LANDS=[CENTRAL,NORTH,WEST,EAST,SOUTH,HILLS,...DAMS]

// The roads from the lattice of a shore to a bridge, a dam or a tunnel, in
// metres along axis 0 or 1. `wide` is the gap that they leave in the quay. A
// slip is no street: a bare lane where a landing craft can put its ramp down.
export const LINKS=[
  {area:'docks',axis:1,line:1,low:-9*PITCH,high:WEST.right,wide:15,to:'bridge'},
  {area:'docks',axis:1,line:1,low:WEST.left,high:-14*PITCH,wide:15,to:'tunnel'},
  {area:'refinery',axis:1,line:9,low:-9*PITCH,high:WEST.right,wide:15,to:'dam'},
  {area:'oldtown',axis:1,line:-1,low:EAST.left,high:9*PITCH,wide:15,to:'bridge'},
  {area:'oldtown',axis:1,line:-1,low:14*PITCH,high:EAST.right,wide:15,to:'tunnel'},
  {area:'pier',axis:1,line:9,low:EAST.left,high:9*PITCH,wide:15,to:'dam'},
  {area:'airport',axis:0,line:1,low:SOUTH.top,high:9*PITCH,wide:15,to:'bridge'},
  {area:'airport',axis:1,line:9,low:SOUTH.left,high:-5*PITCH,wide:15,to:'dam'},
  {area:'airport',axis:1,line:9,low:5*PITCH,high:SOUTH.right,wide:15,to:'dam'},
  {area:'hills',axis:0,line:1,low:-16*PITCH,high:HILLS.bottom,wide:15,to:'dam'},
  {area:'hills',axis:0,line:1,low:HILLS.top,high:-20*PITCH,wide:15,to:'tunnel'},
  {area:'fort',axis:1,line:-6,low:-9*PITCH,high:WEST.right,wide:9,to:'slip'},
  {area:'refinery',axis:1,line:6,low:-9*PITCH,high:WEST.right,wide:9,to:'slip'},
  {area:'power',axis:1,line:-6,low:EAST.left,high:9*PITCH,wide:9,to:'slip'},
  {area:'pier',axis:1,line:6,low:EAST.left,high:9*PITCH,wide:9,to:'slip'}
]

// Where the side bridges come ashore.
export const WEST_PAD={left:-476,right:-462,top:34,bottom:78}
export const EAST_PAD={left:462,right:476,top:-78,bottom:-34}
// Outside of the land only the roads out of the city can be driven on.
export const OUTER_ROADS=[{left:-880,right:WEST.left,top:34,bottom:78},{left:EAST.right,right:880,top:-78,bottom:-34},
  {left:34,right:78,top:-1214,bottom:HILLS.top}]
export const WORLD={left:WEST.left,right:EAST.right,top:HILLS.top,bottom:SOUTH.bottom}
// The player and the boats may go anywhere between the outer shores.
export const HARBOR={...WORLD}
export const northGrid={left:-2,right:4,top:-13,bottom:-9}
export const mainGrid={left:-4,right:4,top:-4,bottom:4}

// The named districts on the shores, each with the lines of the lattice that
// bound it. `streets` are runs [axis,line,from,to] along the lattice: axis 0
// goes along z at x=line*PITCH, axis 1 along x at z=line*PITCH. Neighbours share
// the street between them, which belongs to the one named first. What stands in
// a district is built by its file in areas/.
export const AREAS=[
  // West shore, north to south.
  {id:'fort',name:'Fort Calder',land:WEST,left:-14,right:-9,top:-9,bottom:-3,
    streets:[[0,-14,-9,-3],[0,-9,-9,-3],[1,-9,-14,-9],[1,-6,-14,-9]]},
  {id:'docks',name:'Ironside Docks',land:WEST,left:-14,right:-9,top:-3,bottom:3,
    streets:[[0,-14,-3,3],[0,-9,-3,3],[1,-3,-14,-9],[1,1,-14,-9],[1,3,-14,-9],[0,-12,-3,3]]},
  {id:'refinery',name:'Cinder Point',land:WEST,left:-14,right:-9,top:3,bottom:9,
    streets:[[0,-14,3,9],[0,-9,3,9],[1,6,-14,-9],[1,9,-14,-9],[0,-12,3,9]]},
  // East shore, north to south.
  {id:'power',name:'Dynamo Flats',land:EAST,left:9,right:14,top:-9,bottom:-3,
    streets:[[0,9,-9,-3],[0,14,-9,-3],[1,-9,9,14],[1,-6,9,12],[0,12,-9,-3]]},
  {id:'oldtown',name:'Lantern Quarter',land:EAST,left:9,right:14,top:-3,bottom:3,
    // The lanes inside are cobbled and closed to cars.
    streets:[[0,9,-3,3],[0,12,-3,3],[0,14,-3,3],[1,-3,9,14],[1,-1,9,14],[1,1,9,14],[1,3,9,14]]},
  {id:'pier',name:'Brightwater Pier',land:EAST,left:9,right:14,top:3,bottom:9,
    streets:[[0,9,3,9],[0,14,3,9],[1,6,9,14],[1,9,9,14],[0,10,3,6]]},
  // Across the new south bridge.
  // Everything south of the terminal road belongs to the aircraft.
  {id:'airport',name:'Breakwater Field',land:SOUTH,left:-5,right:5,top:9,bottom:14,
    streets:[[1,9,-5,5],[0,-5,9,10],[0,-1,9,10],[0,1,9,10],[0,3,9,10],[0,5,9,10],[1,10,-5,5]]},
  // Behind Northbank, across the dam.
  {id:'hills',name:'Fernhill',land:HILLS,left:-5,right:7,top:-20,bottom:-16,
    streets:[[1,-16,-5,7],[1,-18,-5,7],[1,-20,-5,7],[1,-17,-5,1],[1,-19,1,7],
      [0,-5,-20,-16],[0,1,-20,-16],[0,7,-20,-16],[0,-1,-18,-16],[0,3,-20,-18]]}
]
export const areaAt=(x,z)=>{
  for(const a of AREAS){
    if(x>=a.left*PITCH-PITCH*.5&&x<=a.right*PITCH+PITCH*.5&&z>=a.top*PITCH-PITCH*.5&&z<=a.bottom*PITCH+PITCH*.5&&
      landAt(x,z)===a.land)return a
  }
  return null
}

const within=(b,x,z,m)=>x>=b.left+m&&x<=b.right-m&&z>=b.top+m&&z<=b.bottom-m
export const onNorthbank=(x,z,margin=0)=>within(NORTH,x,z,margin)
export const inWorld=(x,z,margin=0)=>within(HARBOR,x,z,margin)
// The land under a point, or null over water. With a margin the point has to be
// that far from the water. Where a dam meets its shore there is none in between.
export function landAt(x,z,margin=0){
  for(let i=0;i<LANDS.length;i++)if(within(LANDS[i],x,z,margin))return LANDS[i]
  if(margin<=0)return null
  const land=landAt(x,z)
  return land&&landAt(x-margin,z)&&landAt(x+margin,z)&&landAt(x,z-margin)&&landAt(x,z+margin)?land:null
}
export const onLand=(x,z,margin=0)=>!!landAt(x,z,margin)
// The land nearest to a point on the water, or null if none is within reach.
export function landNear(x,z,reach){
  let best=null,least=reach*reach
  for(const land of LANDS){
    const dx=x-clamp(x,land.left,land.right),dz=z-clamp(z,land.top,land.bottom),d=dx*dx+dz*dz
    if(d<=least){least=d;best=land}
  }
  return best
}
export function limitToLand(p,land,margin=0){
  p.x=clamp(p.x,land.left+margin,land.right-margin)
  p.z=clamp(p.z,land.top+margin,land.bottom-margin)
  return p
}
export function localGrid(z){
  return z<-6.5*PITCH?northGrid:mainGrid
}

// Intersect the actual stepped segment before discarding a fast projectile.
// The harbour surface exerts drag on bodies but is never a solid floor.
export function waterPoint(origin,dir,reach){
  if(dir.y>=0||origin.y<WATER)return null
  const t=(WATER-origin.y)/dir.y
  if(t>reach)return null
  const x=origin.x+t*dir.x,z=origin.z+t*dir.z
  return onLand(x,z)?null:origin.clone().set(x,WATER,z)
}
