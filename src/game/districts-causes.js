import {PITCH,clamp,vec} from './common.js'
import {AREAS,EAST_DAM,FARM_ROAD,FORT_ROAD,MOOR_ROAD,NORTH_CAUSEWAY,NORTH_DAM,QUARRY_ROAD,SOUTH_CAUSEWAY,STATION_ROAD,WEST_DAM,
  WOOD_ROAD} from './world.js'
import {RUNWAYS} from './airfield-plan.js'

// The things on which the lines of the districts hang, and how many of them have to go. The
// list in words is at the head of districts-lines.js. A finder gets the arena and returns
// things, each {p,gone()}, and with `dig(p,radius)` if it is a stretch of road that a crater
// cuts. Where a city does not have them it returns none, and nothing watches.
const thing=(p,gone)=>({p,gone})

// --- structures ------------------------------------------------------------------
// By the name of the area and their own. One is lost with half of its weight on the
// ground, or with the first of its members that `id` names.
const steel=(area,name,id)=>({structures})=>{
  const own=(structures?.list??[]).filter(s=>s.area===area&&name.test(s.name))
  if(!id)return own.map(s=>thing(s.p,()=>s.down))
  return own.map(s=>[s,s.members.filter(m=>id.test(m.id))]).filter(([,members])=>members.length)
    .map(([s,members])=>thing(s.p,()=>members.some(m=>!m.standing)))
}
// Each of these members is a thing of its own.
const members=(area,name,id)=>({structures})=>(structures?.list??[]).filter(s=>s.area===area&&name.test(s.name))
  .flatMap(s=>s.members.filter(m=>id.test(m.id)).map(m=>thing(m.p,()=>!m.standing)))
// The high tower of Cargo City guides everything that flies.
const flightTower=({structures,city})=>{
  const cab=structures?.list.find(s=>s.def===city?.flightTower)?.ids.get('cab')
  return cab?[thing(vec(cab.p.x,0,cab.p.z),()=>!cab.standing)]:[]
}
const needle=steel('meridian',/^The Needle/,/^mast/),television=steel('hills',/^Television mast/,/^mast8$/)

// --- other things ------------------------------------------------------------------
const stations=id=>({petrol,districts})=>(petrol??[]).filter(s=>districts.at(s.p.x,s.p.z)?.id===id).map(s=>thing(s.p,()=>!s.alive))
// Loose machines come off their cable once, see activate() in arena.js.
const machines=(kind,id)=>({objects,districts})=>(objects??[]).filter(o=>o.kind===kind&&districts.at(o.p.x,o.p.z)?.id===id).map(o=>{
  let loose=false
  o.uprooted=()=>{loose=true}
  return thing(o.p.clone(),()=>loose)
})
// A tank farm with a fire of its own counts its losses itself.
const farm=({fuelfarm})=>(fuelfarm?.vessels??[]).map((v,i)=>thing(v.p,()=>fuelfarm.gone>i))
// Two ropes, a drive and two towers: any of them stops the cable car for good.
const cableCar=({cableway})=>cableway?.lost?[thing(vec(57,0,-1589),()=>cableway.halt==='broken'||cableway.lost.some(Boolean))]:[]

// --- ways into a district ----------------------------------------------------------
const MOUTH=26                   // metres that a road goes on at both of its ends
const LANES=7,STEP=1.4,ROOM=4.4  // metres from the middle of a road to its kerbs, and the gap that keeps it open
const SHALLOW=-.2,DEEP=-1.4      // metres that stop a wheel, and a crater that closes a runway
const ABROAD=490,ISLAND=228      // metres to both ends of a harbor bridge
const bridge=(k,end=ABROAD)=>({bridges})=>(bridges??[]).filter(b=>b.k===k)
  .map(b=>thing([vec(PITCH,0,-end),vec(-end,0,PITCH),vec(PITCH,0,end),vec(end,0,-PITCH)][k],()=>!b.roadOpen))
// A stretch of road, along x or along z. It is cut as soon as the craters leave too little
// of it on both sides.
const road=({left,right,top,bottom},mouth=MOUTH)=>({craters})=>{
  const along=right-left>bottom-top,middle=along?(top+bottom)/2:(left+right)/2
  const from=(along?left:top)-mouth,to=(along?right:bottom)+mouth
  let cut=false
  const dig=(p,radius)=>{
    const at=along?p.x:p.z
    if(cut||Math.abs((along?p.z:p.x)-middle)>LANES+radius||at<from-radius||at>to+radius)return
    cut=severed(craters,along,clamp(at,from,to),middle)
    if(cut)way.p.set(along?at:middle,0,along?middle:at)
  }
  const way={...thing(vec((left+right)/2,0,(top+bottom)/2),()=>cut),dig,heal(){cut=false}}
  return [way]
}
function severed(craters,along,at,middle){
  let free=0
  for(let a=-LANES;a<=LANES;a+=STEP){
    const h=craters.heightAt(along?at:middle+a,along?middle+a:at)
    free=h===null||h>SHALLOW?free+STEP:0
    if(free>=ROOM)return false
  }
  return true
}
// A street from one line of the lattice to another, as in AREAS: along z for axis 0, along x
// for axis 1. Where two districts touch it is the stretch between them.
const street=(axis,line,from,to)=>{
  const at=line*PITCH,low=from*PITCH,high=to*PITCH
  return road(axis?{left:low,right:high,top:at-LANES,bottom:at+LANES}:{left:at-LANES,right:at+LANES,top:low,bottom:high},0)
}
// One deep crater anywhere on it ends a runway.
const strip=({z,x0,x1,wide})=>({craters})=>{
  let cut=false
  const way={...thing(vec(0,0,z),()=>cut),heal(){cut=false},dig(p){
    if(cut||p.x<x0||p.x>x1||Math.abs(p.z-z)>wide/2||(craters.heightAt(p.x,p.z)??0)>DEEP)return
    cut=true
    way.p.set(p.x,0,p.z)
  }}
  return [way]
}
// The wave of the dam takes the farm road with it.
const wave=({reservoir})=>reservoir?[thing(vec(484,0,-1008),()=>!!reservoir.broken)]:[]
// The old face of the quarry comes down on the road when the store goes up.
const store=steel('quarry',/^Explosives store/,/^store$/)

// [district, line, how many of these have to go, things]. Several rows for one line are
// several ways to cut it.
export const CAUSES=[
  ['central','fuel',2,stations('central')],
  ['central','roads',2,bridge(0,ISLAND),bridge(1,ISLAND),bridge(2,ISLAND),bridge(3,ISLAND)],
  ['central','command',2,needle,television],
  ['north','water',1,steel('hills',/^Water tower/,/^tank$/)],
  ['north','roads',1,bridge(0),road(NORTH_DAM)],
  ['fort','power',2,machines('generator','fort')],
  ['fort','fuel',2,members('fort',/^Fuel point/,/^tank/)],
  ['docks','power',2,steel('docks',/^CRANE/)],
  ['docks','fuel',2,steel('docks',/^PORTAL/,/^west$/)],
  ['docks','roads',1,bridge(1)],
  ['refinery','water',1,steel('refinery',/^Water tower/,/^tank$/)],
  ['power','water',2,members('power',/^Water tanks/,/^tank/)],
  ['oldtown','power',1,steel('oldtown',/^LANTERN TOWER/,/^(shaft|upper|clock|lantern)$/)],
  ['pier','power',2,steel('pier',/^(Wheel frames|Carousel|Swan Swings|The Plummet|Tea Cups|Helter Skelter|Coaster station)$/)],
  ['pier','roads',1,street(0,9,3,9),road(EAST_DAM)],
  ['airport','power',2,steel('airport',/^HANGAR/)],
  ['airport','fuel',2,steel('airport',/^Fuel tank/,/^shell$/)],
  ['airport','roads',2,bridge(2),road(WEST_DAM),road(EAST_DAM)],
  ['concourse','power',3,steel('concourse',/^Pier A/)],
  ['concourse','fuel',3,steel('concourse',/^Pier B/)],
  ['concourse','command',1,flightTower],
  ['cargo','fuel',3,farm],
  ['cargo','command',1,flightTower],
  ['cargo','roads',2,street(0,-14,9,11),street(1,11,-6,-5),street(0,-18,14,15)],
  ['airfield','roads',2,...RUNWAYS.map(strip)],
  ['airfield','command',1,flightTower],
  ['airfield','power',1,steel('airfield',/^Field power/,/^walls$/)],
  ['meridian','power',1,steel('meridian',/^Meridian Central/)],
  ['meridian','command',1,needle],
  ['meridian','roads',1,road(NORTH_CAUSEWAY),road(SOUTH_CAUSEWAY)],
  ['hills','power',2,steel('hills',/^Telegraph line/,/^pole/)],
  ['hills','water',1,steel('hills',/^Water tower/,/^tank$/)],
  ['hills','command',1,television],
  ['pinewood','power',1,steel('pinewood',/^Fire watch/,/^(deck|cabin)$/)],
  ['pinewood','power',2,steel('pinewood',/^Telephone line/,/^pole/)],
  ['pinewood','roads',1,road(WOOD_ROAD),road(FORT_ROAD),street(1,-18,-18,-13)],
  ['highmoor','power',1,cableCar],
  ['highmoor','roads',1,road(MOOR_ROAD)],
  ['goldfield','water',1,steel('goldfield',/^Water tower/,/^tank$/)],
  ['goldfield','fuel',2,steel('goldfield',/^Grain (silo|store)/)],
  ['goldfield','fuel',2,steel('goldfield',/^Biogas plant/,/gas$/)],
  ['goldfield','roads',1,road(FARM_ROAD),road(STATION_ROAD),wave],
  ['quarry','fuel',1,steel('quarry',/^Fuel tank/,/^tank$/)],
  ['quarry','roads',1,road(QUARRY_ROAD),store]
]

// The four transformers of the switchyard in the order of its tanks, and whom each feeds.
export const QUARTERS=[
  {names:['the east'],ids:['oldtown','pier','meridian']},
  {names:['the south'],ids:['airport','concourse','airfield']},
  {names:['the island','the west'],ids:['central','fort','docks']},
  {names:['the north'],ids:['north','hills','pinewood','highmoor','quarry']}
]
// The five hearts of the city. Three of them are watched by lifelines.js.
const fed=id=>({response})=>!!response?.lines?.dead?.(id)
export const HEARTS=[
  {id:'power',dead:arena=>fed('power')(arena)||arena.plant?.live===false},
  {id:'water',dead:({reservoir})=>!!reservoir?.broken},
  {id:'fuel',dead:fed('fuel')},
  {id:'roads',dead:({bridges})=>bridges?.length===4&&bridges.every(b=>!b.roadOpen)},
  {id:'command',dead:fed('command')}
]
// The main under the market hall lies so shallow that one blast on the ground breaks it.
export const OLD_MAIN={id:'oldtown',p:vec(603,0,-27),reach:12}

// --- buildings ------------------------------------------------------------------------
// What counts as floors of a district: those of its towers, and one for every four metres
// of the houses and halls that are built as structures. The Runways have none to speak of.
const STOREY=4,BARE='airfield',HOUSE=/roof|loft/i,NO_HOUSE=/tower|gate|rack|pavilion/i
export function housesOf({structures,city,districts}){
  const all=new Map(districts.list.map(d=>[d,{towers:[],halls:[]}])),own=p=>all.get(districts.at(p.x,p.z))
  for(const b of city?.towers??[])own(b)?.towers.push(b)
  for(const s of structures?.list??[]){
    if(s.category!=='structure'||NO_HOUSE.test(s.name)&&s.def.role!=='tower'||!s.members.some(m=>HOUSE.test(m.id)))continue
    own(s.p)?.halls.push({s,floors:Math.max(1,Math.round(s.height/STOREY))})
  }
  all.delete(districts.of(BARE))
  return all
}
export const floorsIn=({towers,halls})=>towers.reduce((n,b)=>n+b.rows.length,0)+halls.reduce((n,{s,floors})=>n+(s.down?0:floors),0)

// --- blocks ---------------------------------------------------------------------------
// The lines of the lattice around a district, see AREAS. The island and Northbank have
// grids of their own.
const GRIDS={central:{left:-4,right:4,top:-4,bottom:4},north:{left:-2,right:4,top:-13,bottom:-9}}
export const gridOf=id=>GRIDS[id]??AREAS.find(a=>a.id===id)
