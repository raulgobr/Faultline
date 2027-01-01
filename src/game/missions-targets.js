import {clamp,vec} from './common.js'
import {landAt} from './world.js'
import {GONE as BLOWN} from './areas/refinery-fire.js'

// What the operations are about. A target is a record around something in the
// city, so that the goals need not know what it is:
//   name       for the texts
//   at         where the marker goes, or null once there is nothing to mark
//   left()     how much of it still stands, 1 to 0
//   hurt()     whether it has taken damage that one to be spared must not have
//   near(p,r)  whether a blow of this radius reaches it. The medals count those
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
// Several finds at once. One that is absent keeps the whole operation from starting.
export function all(found){
  for(const a of Object.values(found))if(a===MISSING)return a
  for(const a of Object.values(found))if(a===GONE)return a
  return found
}

// A blow reaches something round if it goes off this close to it, and not high above.
const within=(p,r,o,radius,top=Infinity)=>Math.hypot(p.x-o.x,p.z-o.z)<r+radius&&p.y<top+r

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
    near:(p,r)=>Math.max(Math.abs(p.x-b.x)-b.w*.5,Math.abs(p.z-b.z)-b.d*.5)<r&&p.y<b.top+r,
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
const gap=(a,b)=>Math.max(Math.abs(a.x-b.x)-(a.w+b.w)*.5,Math.abs(a.z-b.z)-(a.d+b.d)*.5)
// The buildings that something this far around another one could reach.
export const around=(arena,b,reach)=>arena.city.towers.filter(o=>o!==b&&o.rows.length>0&&gap(o,b)<reach)

// A building of about this height with a whole one close by.
export function crowded(arena,[low,high],reach,land=null){
  const fits=arena.city.towers.filter(b=>height(b)>=low&&height(b)<=high&&(!land||landAt(b.x,b.z)===land))
  return pick(fits,b=>whole(b)&&around(arena,b,reach).some(whole))
}

// --- structures: cranes, chimneys, tanks ------------------------------------------------
// One is down when half of its weight has lost its hold, see tell() in steelwork-damage.js.
const RUIN=.5
export const standing=s=>s.down?0:s.members.reduce((sum,m)=>sum+(m.standing?m.mass:0),0)/s.mass
export function structureTarget(s,name=s.name){
  const full=standing(s)
  return {
    name,obj:s,at:vec(s.p.x,s.p.y+s.height+4,s.p.z),
    left:()=>s.down?0:clamp((standing(s)-RUIN)/(1-RUIN),.01,1),
    hurt:()=>standing(s)<full-1e-6,
    near:(p,r)=>within(p,r,s.p,s.radius??0,s.p.y+s.height)
  }
}
// All that fit, by area, category (a row of the statistics) and a pattern for the name.
export function structures(arena,{area,category,name},label){
  const fit=s=>(!area||s.area===area)&&(!category||s.category===category)&&(!name||name.test(s.name))
  const list=(arena.structures?.list??[]).filter(fit),whole=list.filter(s=>standing(s)>.9)
  return whole.length?whole.map(s=>structureTarget(s,label)):list.length?GONE:MISSING
}
export function structure(arena,what,label){
  const found=structures(arena,what,label)
  return absent(found)?found:found[0]
}
// The tanks of the refinery burn first and count once they have gone up. The large
// ones come first.
export function tanks(arena,n){
  const {vessels}=arena.refinery??{}
  if(!vessels?.length)return MISSING
  const full=vessels.filter(v=>v.state<BLOWN).sort((a,b)=>b.r-a.r)
  return full.length<n?GONE:full.map(v=>({name:'Tank',obj:v,at:vec(v.p.x,v.p.y+v.top+4,v.p.z),
    left:()=>1-v.state/BLOWN,hurt:()=>v.state>0,near:(p,r)=>within(p,r,v.p,v.r,v.p.y+v.top)}))
}

// The Ferris wheel counts as soon as it has left its axle, see areas/pier-wheel.js.
export function ferrisWheel(arena){
  const {wheel}=arena.rides??{}
  if(!wheel)return MISSING
  const loose=()=>wheel.loose
  return loose()?GONE:{name:'Ferris wheel',obj:wheel,at:wheel.p,left:()=>loose()?0:1,hurt:loose,
    near:(p,r)=>within(p,r,wheel.p,(wheel.s?.y??0)*.5)}
}

const GROUNDS=130           // metres from the switchyard to the fence of the power station
// What feeds the whole city: the halls, see power.js, and the switchyard, see
// areas/power-plant.js. With one of them all of it goes dark.
export function station(arena){
  const found=pick((arena.power?.sources??[]).filter(s=>s.kind==='station'),s=>s.alive)
  return absent(found)?found:{name:'Nuclear power station',obj:found,at:found.p,near:(p,r)=>within(p,r,found.p,GROUNDS)}
}

// --- boats, bridges, vehicles ----------------------------------------------------------
export function boatTarget(boat,name){
  const from=boat.hp,at=vec()
  return {
    name,obj:boat,
    get at(){return boat.gone||boat.under?null:at.set(boat.p.x,(boat.make?.tall??10)-1,boat.p.z)},
    left:()=>!boat.afloat||boat.broken||boat.gone?0:clamp(boat.hp/from,.02,1),
    hurt:()=>boat.hp<from*.98,
    near:(p,r)=>within(p,r,boat.p,(boat.s?.x??0)*.5)
  }
}
export function boat(arena,craft,name){
  const found=pick((arena.boats??[]).filter(b=>b.craft===craft),b=>b.afloat&&b.hp>=b.maxHp*.8)
  return absent(found)?found:boatTarget(found,name)
}
const closed=b=>!b.roadOpen
// A point of the bridge, so many metres from the middle of the island.
const onBridge=({road,k},out,y=14)=>{
  const turn=-k*Math.PI/2
  return vec(road*Math.cos(turn)+out*Math.sin(turn),y,road*Math.sin(turn)-out*Math.cos(turn))
}
const ROADWAY=9             // metres from the middle of a bridge to its railing
const PARKED=30             // metres to its place, further away somebody has taken it
const spans={0:'Northbank Bridge',1:'West Harbor Bridge',2:'South Bridge',3:'East Harbor Bridge'}
// `shore` and `far` are its two ends, on the island and across the water.
export function bridgeTarget(b){
  const from=b.deck[0].start,to=b.deck.at(-1).end,half=(to-from)*.5,[long,wide]=b.k%2?[half,ROADWAY]:[ROADWAY,half]
  const at=onBridge(b,(from+to)*.5)
  return {name:spans[b.k]??'the bridge',obj:b,at,shore:onBridge(b,from),far:onBridge(b,to),left:()=>closed(b)?0:1,hurt:()=>closed(b),
    near:(p,r)=>Math.abs(p.x-at.x)<long+r&&Math.abs(p.z-at.z)<wide+r}
}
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
// Something that waits for the player: `kinds` as in arena.garage. The marker goes to
// the next one when this one is gone. `places` are those of all that wait.
export function parked(arena,kinds,area=null){
  const plan=(arena.city.parked??[]).filter(a=>kinds.includes(a.kind)&&(!area||a.area===area))
  if(!plan.length)return MISSING
  const fits=a=>kinds.includes(a.kind)&&a.obj?.body&&plan.some(b=>Math.hypot(b.x-a.p.x,b.z-a.p.z)<PARKED)
  const first=()=>(arena.garage??[]).find(fits),now=first()
  if(!now)return arena.hangar?GONE:MISSING
  return {name:now.name,obj:now.obj,get at(){return first()?.p??null},get places(){return arena.garage.filter(fits).map(a=>a.p)}}
}
