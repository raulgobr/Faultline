import {PITCH,vec,rot} from './common.js'
import {buildUnit,updateUnit} from './fleet.js'
import {armyPosts} from './army-post.js'
import {UNIFORM} from './wardrobe.js'
import {inView} from './spawn-sight.js'
import {survey} from './corridor.js'
import {edges,gates,lookAtStreets,nodes,reachedAt,resetSearch,spread,startFrom} from './street-graph.js'

// Vehicles that stand empty for the player to take: the tanks, carriers, trucks
// and police cars that the builders of the districts have
// parked (`city.parked`, see kit.vehicle). Aircraft are in hangar.js. They are ordinary
// parked vehicles: they never shoot, and anybody can destroy them.
// `arena.garage` lists what can be entered now, {kind,name,p,obj} each, for the
// map and for the prompt. Other handlers may add their own entries to it.
export const NAMES={tank:'Battle tank',apc:'Armored carrier',truck:'Army truck',patrol:'Police car',dumper:'Haul truck',dozer:'Bulldozer',tractor:'Tractor',combine:'Harvester',groomer:'Snow groomer'}
export const HEALTH={tank:240,apc:160,truck:130,patrol:75,dumper:900,dozer:620,tractor:120,combine:170,groomer:260}
const AWAY=70             // metres to the player before anything is replaced
const PAUSE=45            // seconds until a lost tank is replaced
const ASK=5               // seconds between two looks at the roads that lead there
const MOVED=24            // a tank further than this from its place is gone
const LEFT=3              // vehicles that the player left standing around
const FULL=65             // metres up to which one shows all its parts
const ABOVE=7             // height from which the ground is looked for, less under a net

const from=vec(),down=vec(0,-1),spots=[[0,0],[-1.5,-3],[1.5,-3],[-1.5,3],[1.5,3]]
// Where the ground is, or null while something lies in the way.
function floorAt(arena,{x,z,yaw,under=ABOVE}){
  let height=null
  for(const [side,along] of spots){
    from.set(side,0,along).applyQuaternion(rot(0,yaw))
    from.set(from.x+x,under,from.z+z)
    const hit=arena.physics.ray(from,down,9,null,true)
    if(hit?.obj.kind!=='ground'||height!==null&&Math.abs(hit.p.y-height)>.12)return null
    height=hit.p.y
  }
  return height
}
function fill(arena,stand,floor=floorAt(arena,stand)){
  const {kind,x,z,yaw}=stand
  if(floor===null)return
  const u=buildUnit(kind),hp=HEALTH[kind]
  Object.assign(u,{military:true,offDuty:true,dislodged:true,stopped:true,hp,maxHp:hp,order:stand.order,
    p:vec(x,floor+u.s.y*.5+.01,z),q:rot(0,yaw),v:vec(),speed:0,age:0,fired:0,settle:0,settleAt:0,route:null,crew:null})
  arena.objects.push(u)
  arena.physics.attach(u,true)
  // From here on it lies on the ground like anything else, and sleeps.
  arena.activate(u)
  updateUnit(u,0,arena.time,down)
  stand.lost=undefined
  stand.entry={kind,name:NAMES[kind],p:u.p,obj:u}
  arena.garage.push(stand.entry)
}
const parked=city=>(city?.parked??[]).filter(a=>NAMES[a.kind])
// Once, before the first picture of a run.
export function stockGarage(arena){
  for(const o of armyPosts()){
    arena.objects.push(o)
    arena.physics.mount(o)
  }
  arena.garage??=[]
  arena.depot={at:0,stands:parked(arena.city).map((s,i)=>({...s,order:-1-i,asked:0,p:vec(s.x,0,s.z)}))}
  // First every look at the ground, then the vehicles: a ray after each new one would
  // make the physics sort the whole world again every time.
  const list=arena.depot.stands,floors=list.map(s=>floorAt(arena,s))
  list.forEach((s,i)=>fill(arena,s,floors[i]))
}
const whole=u=>!!u.body&&u.hp>0&&!u.wrecked&&!u.submerged
const strike=(arena,entry)=>{
  const i=arena.garage.indexOf(entry)
  if(i>=0)arena.garage.splice(i,1)
}
// The new one comes from outside, like everything else in this city, only that nobody
// watches it. So a post that no road reaches any more stays empty.
const convoy={s:vec(3.7,2.7,7.7)}
function onRoad(arena,{p,area}){
  if(!arena.bridges?.length)return true
  lookAtStreets(arena,survey(arena).list,convoy)
  resetSearch()
  for(const {edge} of gates)startFrom(edge,0)
  spread(1)
  // The yards of the districts are larger than a block of the city.
  const reach=area?PITCH*2:PITCH
  return edges.some(({to},i)=>reachedAt(i)<Infinity&&Math.abs(nodes[to].x-p.x)<=reach&&Math.abs(nodes[to].z-p.z)<=reach)
}
const unseen=(arena,eye,p,u=null)=>p.distanceToSquared(eye)>AWAY*AWAY&&!inView(arena,p,p.y+1.5,u)

// Twice a second. Nobody sees a tank come or go.
export function tendGarage(arena,player){
  const {depot,garage}=arena
  if(!depot||arena.time<depot.at)return
  depot.at=arena.time+.5
  const {eye}=player,mine=player.craft?.obj
  for(let i=garage.length-1;i>=0;i--){
    const {kind,obj:u}=garage[i]
    // Ships and the like look after themselves.
    if(!u||!NAMES[kind])continue
    if(!whole(u))garage.splice(i,1)
    else if(u!==mine)u.parts=u.p.distanceToSquared(eye)<FULL*FULL?u.full:u.distant
  }
  for(const stand of depot.stands){
    const {entry}=stand,u=entry?.obj,ok=!!u&&whole(u)
    if(u&&u===mine||ok&&Math.abs(u.p.x-stand.x)+Math.abs(u.p.z-stand.z)<MOVED){stand.lost=undefined;continue}
    stand.lost??=arena.time
    if(arena.time-stand.lost<PAUSE||arena.time<stand.asked||!unseen(arena,eye,stand.p))continue
    if(ok&&!unseen(arena,eye,u.p,u))continue
    if(!onRoad(arena,stand)){
      stand.asked=arena.time+ASK
      continue
    }
    if(ok){
      arena.remove(u)
      strike(arena,entry)
    }
    fill(arena,stand)
  }
}

// A vehicle that was taken from its crew stays where the player gets out. Only
// the last few of them do.
export function leaveStanding(arena,player,u){
  const garage=arena.garage??=[]
  if(garage.some(a=>a.obj===u))return
  garage.push({kind:u.kind,name:NAMES[u.kind],p:u.p,obj:u,taken:true})
  const taken=garage.filter(a=>a.taken&&a.obj!==u)
  if(taken.length<LEFT)return
  const old=taken.find(a=>unseen(arena,player.eye,a.p,a.obj))
  if(!old)return
  arena.remove(old.obj)
  strike(arena,old)
}

const beside=vec()
// Whoever sat in it climbs out on both sides and runs.
export function throwOut(arena,u){
  const {crowd}=arena
  if(!crowd?.add||crowd.people.length>=crowd.maxPeople)return
  for(const side of [-1,1]){
    beside.set(side*(u.s.x*.5+.8),0,.6).applyQuaternion(u.q).add(u.p)
    const spot=beside.clone()
    spot.y=arena.streetHeight(spot)
    if(crowd.exitBlocked(spot,.45,u))continue
    const person=crowd.add(spot,'civilian',null)
    person.style.coat=person.style.pants=UNIFORM.apc
    person.transient=crowd.time+40
    crowd.alarm(person,u.p)
  }
}
