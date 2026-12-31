import {clamp,vec} from './common.js'
import {landAt} from './world.js'

// What the missions are about. A target is a record around something in the
// city, so that the goals need not know what it is:
//   name     for the texts
//   at       where the marker goes, or null once there is nothing to mark
//   left()   how much of it still stands, 1 to 0
//   hurt()   whether the player has done damage to it that a spared one must not have
// A finder returns a target, a list of them, or one of these two words.
export const MISSING='missing'      // this city never had one
export const GONE='gone'            // destroyed earlier in this run
export const absent=a=>a===MISSING||a===GONE

// A building is down when no more than this share of its storeys stands.
const STUMP=.25
const title=name=>name.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase())

// The first of a list that can still be used.
export function pick(list,usable=()=>true){
  if(!list.length)return MISSING
  return list.find(usable)??GONE
}
// Several finds at once. One that is absent keeps the whole mission from starting.
export function all(found){
  for(const a of Object.values(found))if(a===MISSING)return a
  for(const a of Object.values(found))if(a===GONE)return a
  return found
}

// --- buildings ------------------------------------------------------------------------
const height=b=>b.floorsAtStart??b.rows.length
// Nothing of it has come down and nothing is about to.
const whole=b=>b.rows.length>0&&b.rows.length===height(b)&&!b.failure&&!b.front
export function towerTarget(b,name){
  const from=b.rows.length,low=Math.min(from-1,Math.max(1,Math.floor(from*STUMP)))
  let floors=from
  return {
    name:name??(b.name?title(b.name):'the building'),obj:b,at:vec(b.x,b.top+5,b.z),
    left:()=>clamp((b.rows.length-low)/(from-low),0,1),
    // What a missile of the F-16s or a wreck of the city's own forces has started
    // is not held against the player.
    hurt(){
      const lost=floors-b.rows.length,foreign=!!b.front?.chain?.unpaid
      floors=b.rows.length
      return lost>0&&!foreign
    }
  }
}
// A building by the words on its sign.
export function building(arena,name,label){
  const b=pick(arena.city.towers.filter(b=>b.name===name),whole)
  return absent(b)?b:towerTarget(b,label)
}
export const towersIn=(arena,area,levels=1)=>arena.city.towers.filter(b=>b.area===area&&height(b)>=levels)
const gap=(a,b)=>Math.max(Math.abs(a.x-b.x)-(a.w+b.w)*.5,Math.abs(a.z-b.z)-(a.d+b.d)*.5)
// The buildings that something this far around another one could reach.
export const around=(arena,b,reach)=>arena.city.towers.filter(o=>o!==b&&o.rows.length>0&&gap(o,b)<reach)

// A building of about this height with a whole one close by.
export function crowded(arena,[low,high],reach,land=null){
  const fits=arena.city.towers.filter(b=>height(b)>=low&&height(b)<=high&&(!land||landAt(b.x,b.z)===land))
  return pick(fits,b=>whole(b)&&around(arena,b,reach).some(whole))
}
export {whole as intact}

// --- structures: cranes, tanks, towers of steel -------------------------------------
const membersOf=s=>s.members??[]
const stands=m=>!(m.standing===false||m.broken||m.fallen||m.loose||m.gone||m.alive===false||m.hp<=0)
export const standing=s=>{
  const list=membersOf(s)
  if(s.fallen||s.gone||s.alive===false)return 0
  return list.length?list.reduce((n,m)=>n+stands(m),0)/list.length:1
}
// Of a structure of several members it is enough to break this share.
const RUIN=.5
export function structureTarget(arena,s,name){
  const from=Math.max(.01,standing(s)),x=s.x??s.p?.x??0,z=s.z??s.p?.z??0
  let members=standing(s)
  const live=()=>arena.structures?.list?.includes(s)?standing(s):0
  return {
    name:name??s.title??title(s.name??'the structure'),obj:s,at:vec(x,(s.top??s.height??12)+4,z),
    left:()=>clamp((live()/from-RUIN)/(1-RUIN),0,1),
    hurt(){
      const now=live(),lost=now<members-1e-6
      members=now
      return lost&&!s.unpaid
    }
  }
}
const listed=arena=>arena.structures?.list??[]
const wanted=(arena,s,{area,category,name})=>(!area||s.area===area)&&(!category||s.category===category)&&
  (!name||name.test(s.name??'')||name.test(s.category??''))
// All structures that fit, as targets. What stood here at the start of the run is
// known from the plan of the city, so that a destroyed one is not a missing one.
export function structures(arena,what,label){
  if(!arena.structures)return MISSING
  const plan=(arena.city.structures??[]).filter(s=>wanted(arena,s,what))
  const live=listed(arena).filter(s=>wanted(arena,s,what)&&standing(s)>.9)
  if(live.length)return live.map(s=>structureTarget(arena,s,label))
  return plan.length?GONE:MISSING
}
export function structure(arena,what,label){
  const found=structures(arena,what,label)
  return absent(found)?found:found[0]
}

// --- boats, bridges, vehicles ----------------------------------------------------------
export function boatTarget(boat,name){
  const from=boat.hp,at=vec()
  return {
    name,obj:boat,
    get at(){return boat.gone||boat.under?null:at.set(boat.p.x,(boat.make?.tall??10)-1,boat.p.z)},
    left:()=>!boat.afloat||boat.broken||boat.gone?0:clamp(boat.hp/from,.02,1),
    hurt:()=>boat.hp<from*.98
  }
}
export function boat(arena,craft,name){
  const found=pick((arena.boats??[]).filter(b=>b.craft===craft),b=>b.afloat&&b.hp>=b.maxHp*.8)
  return absent(found)?found:boatTarget(found,name)
}
const closed=b=>!b.roadOpen
const middle=b=>{
  const u=b.deck[b.deck.length>>1],turn=-b.k*Math.PI/2,along=-(u.start+u.end)*.5
  return vec(b.road*Math.cos(turn)-along*Math.sin(turn),14,b.road*Math.sin(turn)+along*Math.cos(turn))
}
const spans={0:'Northbank Bridge',1:'West Harbor Bridge',2:'South Bridge',3:'East Harbor Bridge'}
export const bridgeTarget=b=>({name:spans[b.k]??'the bridge',obj:b,at:middle(b),left:()=>closed(b)?0:1,hurt:()=>closed(b)})
// The bridges that still carry a road. `most` says how many may be down already.
export function bridges(arena,most=0){
  const list=arena.bridges??[]
  if(!list.length)return MISSING
  const open=list.filter(b=>b.roadOpen)
  return list.length-open.length>most?GONE:open.map(bridgeTarget)
}
export function openBridge(arena,order=[1,3,0,2]){
  const list=order.map(k=>(arena.bridges??[]).find(b=>b.k===k)).filter(Boolean)
  const found=pick(list,b=>b.roadOpen)
  return absent(found)?found:bridgeTarget(found)
}
// Something that waits for the player: `kinds` as in arena.garage.
export function parked(arena,kinds,area=null){
  const plan=(arena.city.parked??[]).filter(a=>kinds.includes(a.kind)&&(!area||a.area===area))
  const near=o=>!area||plan.some(a=>Math.hypot(a.x-o.p.x,a.z-o.p.z)<60)
  const live=(arena.garage??[]).filter(a=>kinds.includes(a.kind)&&a.obj?.body&&near(a.obj))
  if(live.length)return {name:live[0].name??'the vehicle',obj:live[0].obj,at:live[0].obj.p}
  return plan.length&&arena.garage?.length&&arena.hangar?GONE:MISSING
}
