import {groundAt,inWorld,lakeAt,landAt,WATER} from './world.js'

// Where the animals of the water live, and how high its surface lies.
const NONE=-Infinity
const SHALLOW=.35                     // metres of water that a duck needs
const LAKE_SHORE=-1180                // north of this row the water is fresh
const CITY=-840                       // and from here on there are streets on both sides
const wet=(x,z)=>{
  const lake=lakeAt(x,z)
  return lake>NONE?lake-groundAt(x,z)>SHALLOW:!landAt(x,z)
}
// Water with so many metres of it to every side.
export const openWater=(x,z,room)=>inWorld(x,z,6)&&wet(x,z)&&wet(x+room,z)&&wet(x-room,z)&&wet(x,z+room)&&wet(x,z-room)
export const isSalty=z=>z>LAKE_SHORE
// The bay itself, without the narrow river around Fernhill.
export const inBay=z=>z>CITY
// The surface at a place on the water: of Stillwater, which may run out, or of the sea,
// which a flood lifts. -Infinity where a lake has gone.
export function surfaceAt(arena,x,z){
  const lake=lakeAt(x,z)
  if(lake>NONE)return lake
  if(z<LAKE_SHORE&&landAt(x,z))return NONE
  return arena.flood?.active?arena.flood.levelAt(x,z):WATER
}

// Who lives where: a place on the water, how many metres they stray from it, and who
// they are. `fresh` names a lake that lies behind a dam. In the city they are tame.
const place=(x,z,stray,crew,fresh=null)=>({x,z,stray,crew,fresh,tame:inBay(z),quiet:0,shut:false,raft:null,kept:null})
const ducks=(pairs,hens=0,young=0)=>({kind:'duck',pairs,hens,young}),swans=(pairs,young=0)=>({kind:'swan',pairs,hens:0,young})
export const places=()=>[
  // The lake below the mountains.
  place(-470,-1300,18,ducks(3,2)),place(-380,-1440,18,ducks(2,1,6)),place(-430,-1372,20,swans(2)),
  place(-338,-1335,16,ducks(3,1)),place(-398,-1262,14,swans(1)),
  // Stillwater.
  place(470,-1500,16,ducks(3,1),'reservoir'),place(520,-1452,18,swans(2),'reservoir'),place(535,-1522,14,ducks(2,1,5),'reservoir'),
  // The river on both sides of Fernhill, and the strait behind Northbank.
  place(438,-1086,8,ducks(2,1)),place(438,-934,8,ducks(2,0,5)),place(-320,-946,7,ducks(2,1)),
  place(-30,-800,16,ducks(3,2)),place(150,-806,14,swans(1)),
  // Breakwater's own shores, where people throw them bread.
  place(-251,-92,8,ducks(3,1)),place(251,-148,8,ducks(2,2)),place(-200,252,9,ducks(3,2)),place(122,-251,8,ducks(2,1,6)),
  place(150,-447,8,ducks(2,1)),place(447,62,7,ducks(2,1)),place(446,382,7,swans(1)),place(914,104,9,ducks(3,1))
]
