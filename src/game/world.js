import {EDGE,PITCH,clamp} from './common.js'
import {heightAt} from './terrain.js'

export const WATER=-3.6
// The open country, see terrain.js. It holds the flat pieces of the north.
export const NATURE={id:'northland',name:'Northland',natural:true,left:-1500,right:1500,top:-2400,bottom:-570}
// The land that people have built on is flat and made of rectangles. Every
// street of the world lies on one lattice: line i runs at i*PITCH, along z
// (axis 0) or along x (axis 1). West, East and South are the shores around the
// island, each at the far end of a bridge. Northbank has one more shore behind
// it, across the dam. In the north the flat pieces lie in open country with
// mountains, woods and a lake, see terrain.js: that is NATURE, no rectangle.
export const CENTRAL={id:'central',left:-EDGE,right:EDGE,top:-EDGE,bottom:EDGE}
export const NORTH={id:'north',left:-124,right:236,top:-740,bottom:-462}
export const WEST={id:'west',left:-806,right:-462,top:-540,bottom:540}
export const EAST={id:'east',left:462,right:806,top:-540,bottom:540}
export const SOUTH={id:'south',left:-300,right:300,top:462,bottom:806}
export const HILLS={id:'hills',left:-300,right:412,top:-1140,bottom:-852}
// The airport goes on to the south, on both sides of its old field and behind it.
// These pieces and SOUTH touch each other and the two shores: no water between.
export const FIELD_WEST={id:'fieldWest',left:-1022,right:SOUTH.left,top:WEST.bottom,bottom:SOUTH.bottom}
export const FIELD_EAST={id:'fieldEast',left:SOUTH.right,right:1022,top:EAST.bottom,bottom:SOUTH.bottom}
export const FIELD={id:'field',left:-1022,right:1022,top:SOUTH.bottom,bottom:1490}
// The new town in the east, across a channel.
export const MERIDIAN={id:'meridian',left:932,right:1420,top:-300,bottom:300}
// Four flat places in the open country of the north.
export const PINEWOOD={id:'pinewood',left:-1028,right:-708,top:-1196,bottom:-932}
export const HIGHMOOR={id:'highmoor',left:-132,right:300,top:-1588,bottom:-1324}
export const GOLDFIELD={id:'goldfield',left:596,right:972,top:-1196,bottom:-876}
export const QUARRY={id:'quarry',left:708,right:1028,top:-1644,bottom:-1380}
// Dams carry one street each: Northbank to the hills, the airport to both shores,
// and the roads through the open country and over the channel.
export const NORTH_DAM={id:'northDam',left:45.5,right:66.5,top:HILLS.bottom,bottom:NORTH.top}
export const WEST_DAM={id:'westDam',left:WEST.right,right:SOUTH.left,top:493.5,bottom:514.5}
export const EAST_DAM={id:'eastDam',left:SOUTH.right,right:EAST.left,top:493.5,bottom:514.5}
const HALF_ROAD=10.5
const alongX=(id,line,left,right)=>({id,left,right,top:line*PITCH-HALF_ROAD,bottom:line*PITCH+HALF_ROAD})
const alongZ=(id,line,top,bottom)=>({id,left:line*PITCH-HALF_ROAD,right:line*PITCH+HALF_ROAD,top,bottom})
export const MOOR_ROAD=alongZ('moorRoad',3,HIGHMOOR.bottom,HILLS.top)
export const WOOD_ROAD=alongX('woodRoad',-18,PINEWOOD.right,HILLS.left)
export const FARM_ROAD=alongX('farmRoad',-18,HILLS.right,GOLDFIELD.left)
export const FORT_ROAD=alongZ('fortRoad',-14,PINEWOOD.bottom,WEST.top)
export const STATION_ROAD=alongZ('stationRoad',14,GOLDFIELD.bottom,EAST.top)
export const QUARRY_ROAD=alongZ('quarryRoad',15,QUARRY.bottom,GOLDFIELD.top)
export const NORTH_CAUSEWAY=alongX('northCauseway',-3,EAST.right,MERIDIAN.left)
export const SOUTH_CAUSEWAY=alongX('southCauseway',3,EAST.right,MERIDIAN.left)
export const DAMS=[NORTH_DAM,WEST_DAM,EAST_DAM,MOOR_ROAD,WOOD_ROAD,FARM_ROAD,FORT_ROAD,STATION_ROAD,QUARRY_ROAD,
  NORTH_CAUSEWAY,SOUTH_CAUSEWAY]
// Flat land, y=0. The open country is not in this list.
export const LANDS=[CENTRAL,NORTH,WEST,EAST,SOUTH,HILLS,FIELD_WEST,FIELD_EAST,FIELD,MERIDIAN,PINEWOOD,HIGHMOOR,GOLDFIELD,QUARRY,...DAMS]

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
  {area:'pier',axis:1,line:6,low:EAST.left,high:9*PITCH,wide:9,to:'slip'},
  // Beside the causeways, for the day on which both of them are gone.
  {area:'meridian',axis:1,line:-5,low:MERIDIAN.left,high:17*PITCH,wide:9,to:'slip'},
  {area:'meridian',axis:1,line:5,low:MERIDIAN.left,high:17*PITCH,wide:9,to:'slip'},
  // Roads that go straight on where two flat pieces touch: `seam`.
  {area:'refinery',axis:0,line:-14,low:9*PITCH,high:WEST.bottom,wide:15,to:'seam'},
  {area:'cargo',axis:0,line:-14,low:WEST.bottom,high:11*PITCH,wide:15,to:'seam'},
  {area:'pier',axis:0,line:14,low:9*PITCH,high:EAST.bottom,wide:15,to:'seam'},
  {area:'concourse',axis:0,line:14,low:EAST.bottom,high:11*PITCH,wide:15,to:'seam'},
  {area:'cargo',axis:1,line:11,low:-6*PITCH,high:SOUTH.left,wide:15,to:'seam'},
  {area:'airport',axis:1,line:11,low:SOUTH.left,high:-5*PITCH,wide:15,to:'seam'},
  {area:'airport',axis:1,line:11,low:5*PITCH,high:SOUTH.right,wide:15,to:'seam'},
  {area:'concourse',axis:1,line:11,low:SOUTH.right,high:6*PITCH,wide:15,to:'seam'},
  {area:'cargo',axis:0,line:-18,low:14*PITCH,high:FIELD.top,wide:15,to:'seam'},
  {area:'airfield',axis:0,line:-18,low:FIELD.top,high:15*PITCH,wide:15,to:'seam'},
  {area:'concourse',axis:0,line:18,low:14*PITCH,high:FIELD.top,wide:15,to:'seam'},
  {area:'airfield',axis:0,line:18,low:FIELD.top,high:15*PITCH,wide:15,to:'seam'},
  // The roads into the open country and to the new town.
  {area:'fort',axis:0,line:-14,low:WEST.top,high:-9*PITCH,wide:15,to:'dam'},
  {area:'pinewood',axis:0,line:-14,low:-17*PITCH,high:PINEWOOD.bottom,wide:15,to:'dam'},
  {area:'pinewood',axis:1,line:-18,low:-13*PITCH,high:PINEWOOD.right,wide:15,to:'dam'},
  {area:'hills',axis:1,line:-18,low:HILLS.left,high:-5*PITCH,wide:15,to:'dam'},
  {area:'hills',axis:1,line:-18,low:7*PITCH,high:HILLS.right,wide:15,to:'dam'},
  {area:'goldfield',axis:1,line:-18,low:GOLDFIELD.left,high:11*PITCH,wide:15,to:'dam'},
  {area:'goldfield',axis:0,line:14,low:-16*PITCH,high:GOLDFIELD.bottom,wide:15,to:'dam'},
  {area:'power',axis:0,line:14,low:EAST.top,high:-9*PITCH,wide:15,to:'dam'},
  {area:'goldfield',axis:0,line:15,low:GOLDFIELD.top,high:-21*PITCH,wide:15,to:'dam'},
  {area:'quarry',axis:0,line:15,low:-25*PITCH,high:QUARRY.bottom,wide:15,to:'dam'},
  {area:'hills',axis:0,line:3,low:HILLS.top,high:-20*PITCH,wide:15,to:'dam'},
  {area:'highmoor',axis:0,line:3,low:-24*PITCH,high:HIGHMOOR.bottom,wide:15,to:'dam'},
  {area:'oldtown',axis:1,line:-3,low:14*PITCH,high:EAST.right,wide:15,to:'dam'},
  {area:'meridian',axis:1,line:-3,low:MERIDIAN.left,high:17*PITCH,wide:15,to:'dam'},
  {area:'oldtown',axis:1,line:3,low:14*PITCH,high:EAST.right,wide:15,to:'dam'},
  {area:'meridian',axis:1,line:3,low:MERIDIAN.left,high:17*PITCH,wide:15,to:'dam'}
]

// Where the side bridges come ashore.
export const WEST_PAD={left:-476,right:-462,top:34,bottom:78}
export const EAST_PAD={left:462,right:476,top:-78,bottom:-34}
// Outside of the land only the roads out of the city can be driven on.
export const OUTER_ROADS=[{left:-880,right:WEST.left,top:34,bottom:78},{left:EAST.right,right:880,top:-78,bottom:-34},
  {left:34,right:78,top:-1214,bottom:HILLS.top}]
// The box around everything that can be reached.
export const WORLD={left:NATURE.left,right:NATURE.right,top:NATURE.top,bottom:FIELD.bottom}
// The old bay: the bridges, the shores of 0.11 and the tunnels. The wall in the
// west (WEST.left) is still the end of the world there.
export const BAY={left:WEST.left,right:EAST.right,top:HILLS.top,bottom:SOUTH.bottom}
// The player and the boats may go anywhere in these. Behind the west shore and
// around the new town stand the skylines, which are only scenery.
// They overlap, so that nobody meets a wall where two of them touch.
export const ROOMS=[NATURE,{left:WEST.left,right:MERIDIAN.right+40,top:NATURE.bottom-60,bottom:FIELD_WEST.top+60},
  {left:FIELD.left-180,right:FIELD.right+180,top:FIELD_WEST.top-60,bottom:FIELD.bottom+160}]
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
    streets:[[1,9,-5,5],[0,-5,9,11],[0,-1,9,10],[0,1,9,10],[0,3,9,10],[0,5,9,11],[1,10,-5,5]]},
  // The large airport around it: the new terminal in the east, freight and
  // hangars in the west, and the runways inside a ring road.
  {id:'concourse',name:'Breakwater International',land:FIELD_EAST,left:6,right:18,top:10,bottom:14,streets:[[1,11,6,18],[0,18,11,14]]},
  {id:'cargo',name:'Cargo City',land:FIELD_WEST,left:-18,right:-6,top:10,bottom:14,streets:[[1,11,-18,-6],[0,-18,11,14]]},
  {id:'airfield',name:'The Runways',land:FIELD,left:-18,right:18,top:15,bottom:26,streets:[[0,-18,15,26],[1,26,-18,18],[0,18,15,26]]},
  // The new town, east of the Lantern Quarter.
  {id:'meridian',name:'Meridian',land:MERIDIAN,left:17,right:25,top:-5,bottom:5,
    streets:[[0,17,-5,5],[0,19,-5,5],[0,21,-5,5],[0,23,-5,5],[0,25,-5,5],
      [1,-5,17,25],[1,-3,17,25],[1,-1,17,25],[1,1,17,25],[1,3,17,25],[1,5,17,25]]},
  // Behind Northbank, across the dam.
  {id:'hills',name:'Fernhill',land:HILLS,left:-5,right:7,top:-20,bottom:-16,
    streets:[[1,-16,-5,7],[1,-18,-5,7],[1,-20,-5,7],[1,-17,-5,1],[1,-19,1,7],
      [0,-5,-20,-16],[0,1,-20,-16],[0,7,-20,-16],[0,-1,-18,-16],[0,3,-20,-18]]},
  // In the open country.
  {id:'pinewood',name:'Pinewood',land:PINEWOOD,left:-18,right:-13,top:-21,bottom:-17,
    streets:[[1,-18,-18,-13],[0,-14,-21,-17],[0,-18,-21,-17],[0,-13,-21,-17],[1,-21,-18,-13],[1,-17,-18,-13]]},
  {id:'highmoor',name:'Highmoor',land:HIGHMOOR,left:-2,right:5,top:-28,bottom:-24,
    streets:[[0,3,-28,-24],[0,-2,-28,-24],[0,1,-28,-24],[0,5,-28,-24],[1,-28,-2,5],[1,-26,-2,5],[1,-24,-2,5]]},
  {id:'goldfield',name:'Goldfield',land:GOLDFIELD,left:11,right:17,top:-21,bottom:-16,
    streets:[[0,11,-21,-16],[0,14,-21,-16],[0,17,-21,-16],[1,-21,11,17],[1,-18,11,17],[1,-16,11,17]]},
  {id:'quarry',name:'Greyrock Quarry',land:QUARRY,left:13,right:18,top:-29,bottom:-25,
    streets:[[0,15,-29,-25],[0,13,-29,-25],[0,18,-29,-25],[1,-29,13,18],[1,-25,13,18]]}
]
export const areaAt=(x,z)=>{
  for(const a of AREAS){
    if(x>=a.left*PITCH-PITCH*.5&&x<=a.right*PITCH+PITCH*.5&&z>=a.top*PITCH-PITCH*.5&&z<=a.bottom*PITCH+PITCH*.5&&
      landAt(x,z)===a.land)return a
  }
  return null
}

const wild=(x,z)=>z<NATURE.bottom&&within(NATURE,x,z,0)&&heightAt(x,z)>WATER
// The shore of the open country is no rectangle: look for it all around.
function beachNear(x,z,reach){
  if(z-reach>=NATURE.bottom)return false
  for(let i=0;i<8;i++)if(wild(x+Math.cos(i*Math.PI/4)*reach,z+Math.sin(i*Math.PI/4)*reach))return true
  return false
}
const within=(b,x,z,m)=>x>=b.left+m&&x<=b.right-m&&z>=b.top+m&&z<=b.bottom-m
export const onNorthbank=(x,z,margin=0)=>within(NORTH,x,z,margin)
export const inWorld=(x,z,margin=0)=>ROOMS.some(room=>within(room,x,z,margin))
// The land under a point, or null over water. With a margin the point has to be
// that far from the water. Where a dam meets its shore there is none in between.
export function landAt(x,z,margin=0){
  for(let i=0;i<LANDS.length;i++)if(within(LANDS[i],x,z,margin))return LANDS[i]
  if(margin<=0)return wild(x,z)||margin<0&&beachNear(x,z,-margin)?NATURE:null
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
// Height of the ground without craters: 0 on everything flat, hills and the bed
// of the lake in the open country.
export const groundAt=(x,z)=>z<NATURE.bottom&&!flatAt(x,z)?heightAt(x,z):0
export function flatAt(x,z){
  for(let i=0;i<LANDS.length;i++)if(within(LANDS[i],x,z,0))return LANDS[i]
  return null
}
// Keeps a point inside of what can be reached: it returns to the nearest room.
export function limitToWorld(p,margin=0){
  if(inWorld(p.x,p.z,margin))return p
  let best=null,least=Infinity
  for(const r of ROOMS){
    const dx=p.x-clamp(p.x,r.left+margin,r.right-margin),dz=p.z-clamp(p.z,r.top+margin,r.bottom-margin),d=dx*dx+dz*dz
    if(d<least){least=d;best=r}
  }
  return limitToLand(p,best,margin)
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
// A lake that lies higher than the sea: a function that gives the height of its surface
// at a place, or -Infinity where there is none. See reservoir.js.
let lake=null
export const setLake=surface=>{lake=surface}
// The next run is built while the last one still lives, so an old lake that goes may
// not take the new one with it.
export const dropLake=surface=>{if(lake===surface)lake=null}
export const lakeAt=(x,z)=>lake?lake(x,z):-Infinity
function lakePoint(origin,dir,reach){
  if(!lake||dir.y>=0||origin.z>-900)return null
  // The surface is level or nearly so. The second guess starts from the first.
  let t=0,level=lake(origin.x,origin.z)
  if(level===-Infinity)level=lake(origin.x+dir.x*reach*.5,origin.z+dir.z*reach*.5)
  if(level===-Infinity)level=LAKE_LEVEL
  for(let i=0;i<3;i++){
    t=(level-origin.y)/dir.y
    if(t<0||t>reach)return null
    level=lake(origin.x+t*dir.x,origin.z+t*dir.z)
    if(level===-Infinity)return null
  }
  return origin.clone().set(origin.x+t*dir.x,level,origin.z+t*dir.z)
}
const LAKE_LEVEL=26
export function waterPoint(origin,dir,reach){
  const above=lakePoint(origin,dir,reach)
  if(above)return above
  if(dir.y>=0||origin.y<WATER)return null
  const t=(WATER-origin.y)/dir.y
  if(t>reach)return null
  const x=origin.x+t*dir.x,z=origin.z+t*dir.z
  return onLand(x,z)?null:origin.clone().set(x,WATER,z)
}
