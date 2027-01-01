import {seeded,vec} from './common.js'
import {underWay} from './crowd-motion.js'
import {armsFor} from './crowd-haul.js'
import {vacancy} from './crowd-spots.js'

// Who lives and works in the districts on the shores: how many people walk
// there, what they do (see crowd-trades.js) and where they start. The rest of
// them are dressed like anybody on the island. `pairs` is the share of those who
// are out with somebody else. Closer than 120 m to the plaza of the island there
// are about 180 people, 150 in the middle of the pier, 80 in the old town and at
// the docks, and 40 at the fort.
const FOLK={
  fort:{people:230,trades:{soldier:.8,worker:.1},pairs:.2},
  docks:{people:290,trades:{worker:.78},pairs:.1},
  refinery:{people:240,trades:{worker:.88},pairs:.1},
  power:{people:300,trades:{worker:.84},pairs:.1},
  oldtown:{people:560,trades:{visitor:.3},pairs:.25},
  pier:{people:380,trades:{visitor:.78},pairs:.5},
  airport:{people:300,trades:{traveller:.8,worker:.1},pairs:.35},
  hills:{people:380,trades:{},pairs:.35},
  // The large airport, the new town and the places in the open country.
  concourse:{people:760,trades:{traveller:.82,aircrew:.08,worker:.06},pairs:.45},
  cargo:{people:170,trades:{worker:.9},pairs:.1},
  airfield:{people:90,trades:{worker:.45,visitor:.4},pairs:.4},
  meridian:{people:1000,trades:{city:.86,shopper:.1},pairs:.22},
  highmoor:{people:360,trades:{skier:.4,guest:.36,villager:.24},pairs:.5},
  pinewood:{people:250,trades:{timber:.36,camper:.44,ranger:.04,villager:.16},pairs:.35},
  goldfield:{people:240,trades:{farmer:.55,shopper:.3},pairs:.3},
  quarry:{people:170,trades:{worker:.96},pairs:.1}
}
const OTHERS={people:250,trades:{},pairs:.2}
const TRIES=10,BESIDE=.78
function tradeOf({trades},at){
  for(const trade in trades)if((at-=trades[trade])<0)return trade
  return null
}

const boundsOf=(nodes,margin)=>{
  const xs=nodes.map(n=>n.p.x),zs=nodes.map(n=>n.p.z)
  return {left:Math.min(...xs)-margin,right:Math.max(...xs)+margin,top:Math.min(...zs)-margin,bottom:Math.max(...zs)+margin}
}
// The sidewalk graph in parts that lie far apart. A ruin only concerns its own.
export function quartersOf(nodes,districts){
  const shores=new Set(districts.flatMap(d=>d.nodes))
  const parts=[nodes.filter(n=>!shores.has(n)),...districts.map(d=>d.nodes)]
  return parts.filter(list=>list.length).map(list=>({nodes:list,...boundsOf(list,60)}))
}

function seedOf(id){
  let seed=5381
  for(const c of id)seed=Math.imul(seed,33)+c.charCodeAt(0)|0
  return seed>>>0
}
// The people that a district is going to have. Each has a random stream of its
// own, which keeps them the same whenever the player gets there.
export function register(district){
  const {runs,area,nodes}=district
  Object.assign(district,boundsOf(nodes,0),{rng:seeded(seedOf(area.id)),sum:runs.reduce((s,r)=>s+r.weight,0),
    folk:district.folk??FOLK[area.id]??OTHERS,settled:!runs.length})
  district.missing=runs.length?district.folk.people:0
}
function pick(runs,at){
  for(const run of runs)if((at-=run.weight)<0)return run
  return runs.at(-1)
}
// The clothes of those who live or work in the houses of a district. The island
// has its own, and gets null.
const closets=new WeakMap(),KINDS=48
export function localStyles(wardrobe,id){
  if(!FOLK[id])return null
  if(!closets.has(wardrobe))closets.set(wardrobe,new Map())
  const known=closets.get(wardrobe)
  if(!known.has(id)){
    const rng=seeded(seedOf(id)+17)
    known.set(id,Array.from({length:KINDS},()=>wardrobe('civilian',rng,tradeOf(FOLK[id],rng()))))
  }
  return known.get(id)
}

const p=vec()
function walker(crowd,{rng,wild},trade,from,dest){
  const a=crowd.add(p.clone(),'civilian',null,rng,null,trade)
  a.from=from
  a.dest=dest
  a.face.subVectors(dest.p,p).setY(0).normalize()
  a.tow=armsFor(a.style)
  a.wild=!!wild
  underWay(a)
  return a
}
// Somebody who comes out of a plane.
export function arrival(crowd,d,at,node){
  p.copy(at)
  return walker(crowd,d,tradeOf(d.folk,d.rng()),node,node)
}
// Returns how many people have come: two, one or nobody if there is no room.
function place(crowd,d){
  const {runs,rng,sum,folk}=d,run=pick(runs,rng()*sum),back=rng()<.5,from=back?run.b:run.a,dest=back?run.a:run.b
  const trade=tradeOf(folk,rng()),pair=rng()<folk.pairs*.5
  for(let k=0;k<TRIES;k++){
    p.lerpVectors(run.a.p,run.b.p,.04+rng()*.92)
    if(crowd.occupied(p,1.1))continue
    const a=walker(crowd,d,trade,from,dest)
    if(!pair)return 1
    p.x+=a.face.z*BESIDE
    p.z-=a.face.x*BESIDE
    if(crowd.occupied(p,.3,a))return 1
    const b=walker(crowd,d,trade,from,dest)
    a.mate=b
    b.mate=a
    a.pace=b.pace=Math.min(a.pace,b.pace)
    return 2
  }
  return 0
}
// In the terminals nobody waits in a hard hat among the passengers.
const TERMINALS=new Set(['airport','concourse'])
export const onDuty=(trade,id)=>trade==='worker'&&TERMINALS.has(id)
function guest({folk,rng,area}){
  const trade=tradeOf(folk,rng())
  return onDuty(trade,area.id)?'traveller':trade
}
// Somebody who stands in a line or sits there already.
function station(crowd,d){
  const spot=vacancy(d)
  if(!spot)return 0
  const {node,trade}=spot.group
  p.copy(spot.p)
  crowd.spots.station(walker(crowd,d,trade??guest(d),node,node),spot)
  return 1
}
// Spreads about `count` more people over the pavements, squares and seats.
export function settle(crowd,d,count){
  while(count>0&&d.missing>0){
    const came=station(crowd,d)||place(crowd,d)
    d.missing-=came||1
    count-=came||1
  }
  d.settled=d.missing<=0
}
