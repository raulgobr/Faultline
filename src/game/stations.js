import {CENTRAL,NORTH,landAt} from './world.js'
import {directions} from './corridor.js'
import {inView} from './spawn-sight.js'
import {edgeAt,edges,nodes} from './street-graph.js'

// Help from around the corner. The new districts lie far from the three tunnels, so
// some of them have a police post, a fire brigade or a rescue service of their own.
// A station knows a few places in the streets around it, and a crew sets off from the
// one with the shortest way that the player does not see. If they are all in the
// picture, or if the crew is out already, somebody comes from the tunnels as before.
//
// `home` is where its building stands: the fire station of the old airport, the middle
// of the new terminal, the western house of Green Court in Meridian, the police post of
// Cargo City, the rangers of Pinewood, the mountain rescue of Highmoor. Whoever tears
// that down has shut the station. In Goldfield the volunteers come from the farms.
// A place is x, z and the direction of the drive, as in corridor.js: 0 +z, 1 +x,
// 2 -z, 3 -x. Two places never share a block in the same direction.
export const stations=[
  {id:'airfield',home:[-100,594],crews:{engine:2,ambulance:1},
    places:[[-84,560,1],[-116,560,3],[-56,530,2],[56,530,2]]},
  {id:'terminal',home:[610,660],crews:{patrol:2,ambulance:1},
    places:[[700,616,1],[536,616,3],[980,616,3],[1008,700,0],[1008,660,2]]},
  {id:'meridian',home:[984,227],crews:{patrol:3,engine:2,ambulance:2},
    places:[[952,262,2],[1026,280,1],[980,168,3],[1064,200,2],[1400,-262,0],[1370,-280,3],[952,-250,0]]},
  {id:'cargo',home:[-374,586],crews:{patrol:2},
    places:[[-404,616,3],[-420,616,1]]},
  {id:'pinewood',home:[-757,-985],crews:{patrol:1,engine:1},
    places:[[-762,-1008,1],[-752,-1008,3],[-784,-986,0],[-784,-974,2],[-900,-1176,3],[-1008,-1160,0]]},
  {id:'highmoor',home:[201,-1485],crews:{patrol:1,engine:1,ambulance:1},
    places:[[168,-1490,0],[168,-1478,2],[190,-1456,1],[200,-1456,3],[280,-1550,0],[-112,-1500,0]]},
  {id:'goldfield',home:null,crews:{patrol:1,engine:1,ambulance:1},
    places:[[952,-1160,0],[940,-1176,3],[616,-1160,0],[632,-1176,1]]}
]
// Metres from the player to a place where somebody may set off unseen, and in plain
// sight, as in traffic-around.js. The seconds that a crew needs to get into its boots,
// and those until the next one is ready.
const NEAR=75,FAR=500,BOOTS=5,REST=100
// How much of a building may be gone, and how far from `home` it may stand.
const RUIN=.5,PLOT=40

for(const station of stations)station.places=station.places.map(([x,z,dir])=>{
  const edge=edgeAt(x,z,dir),f=directions[dir],{to,length}=edges[edge]
  // Seconds are counted from the beginning of a block, as in street-graph.js.
  return {station,x,z,dir,edge,driven:length-(nodes[to].x-x)*f.x-(nodes[to].z-z)*f.z}
})

// The building of every station, found once per city: the nearest tower or structure.
function buildings(arena){
  return stations.map(({home})=>{
    if(!home)return null
    const [x,z]=home
    let best=null,least=PLOT*PLOT
    const look=(object,p)=>{
      const d=(p.x-x)**2+(p.z-z)**2
      if(d<least){least=d;best=object}
    }
    for(const b of arena.city?.towers??[])if(b.rows?.length)look(b,b)
    for(const s of arena.structures?.list??[])look(s,s.p)
    return best&&{object:best,size:best.rows?.length??best.mass}
  })
}
function stands(building){
  if(!building)return true
  const {object:a,size}=building
  if(a.rows)return a.rows.length>size*RUIN&&!a.front
  return !a.down&&a.members.reduce((sum,m)=>sum+(m.standing?m.mass:0),0)>size*RUIN
}

// What the stations of a city know: their buildings, and when each crew is back.
const duty=new WeakMap()
function rosterOf(arena){
  let roster=duty.get(arena)
  if(!roster)duty.set(arena,roster={buildings:buildings(arena),
    crews:stations.map(({crews})=>Object.fromEntries(Object.entries(crews).map(([kind,n])=>[kind,new Float64Array(n)])))})
  return roster
}
// Drawn up while the game loads. A station that the player levels before anybody has
// called it has to be known as it was.
export const openStations=arena=>{rosterOf(arena)}
// Is there a crew of this kind, in a building that still stands?
const ready=(arena,roster,i,kind)=>{
  const back=roster.crews[i][kind]
  return !!back&&back.some(t=>t<=arena.time)&&stands(roster.buildings[i])
}

// Calls `start(place, seconds)` for every place from which somebody could set off to
// this target now. The island and Northbank have the tunnels at their door.
export function turnOut(arena,u,target,start){
  const land=landAt(target.x,target.z),eye=arena.response?.player?.eye
  if(land===CENTRAL||land===NORTH||!eye)return
  const roster=rosterOf(arena)
  stations.forEach((station,i)=>{
    if(!ready(arena,roster,i,u.kind))return
    for(const place of station.places){
      const away=Math.hypot(place.x-eye.x,place.z-eye.z)
      if(away>=NEAR&&(away>=FAR||!inView(arena,place,1.6)))start(place,BOOTS)
    }
  })
}
// This crew is out now.
export function goneOut(arena,station,kind){
  const back=rosterOf(arena).crews[stations.indexOf(station)][kind]
  back[back.findIndex(t=>t<=arena.time)]=arena.time+REST
}
