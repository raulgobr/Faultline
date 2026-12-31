import {vec,H,ID} from './common.js'
import {bodyOf,intact} from './indoor-damage.js'
import {piece} from './debris.js'

// The rooms of an open tower, see indoors.js, in the way of a tank. Partitions are
// plasterboard and desks are chipboard: fifty tonnes go through both and lose a
// little speed at each. The stairwell is concrete. It stops the hull, like the
// columns do. A storey is furnished in small portions, one a step. Until that is
// done only the partitions count, and the tank leaves a trail for what follows.
const NEAR=.35            // metres ahead of the hull that must be clear in the next step
const SWEEP=1.3           // and how far is cleared at once, so that it is not done every step
const FAR=9.5             // between the middle of the hull and that of the longest wall it can touch
const ASIDE=.1            // beside the hull, for when it turns
const WALL_COST=.45,THING_COST=.12  // metres per second that each of them takes
const WARNED=7            // residents this close to the bow run
const CARPET=.3,CEILING=2.6         // what lies lower or hangs higher stays
const CHUNKS=3,THROWN=5   // pieces of a partition, and loose furniture that flies at a time
const STAMP=.8            // metres between two marks of the trail

// The hull in the plane: middle, direction, half length and half width.
const hull={x:0,z:0,ux:0,uz:-1,reach:0,half:0}
// Whether a box with a turn about the vertical reaches the way of the hull. Exact:
// neither the axes of the hull nor those of the box keep them apart.
function meets(p,s,q,ahead){
  if(Math.abs(p.x-hull.x)>FAR||Math.abs(p.z-hull.z)>FAR)return false
  const {ux,uz}=hull,dx=p.x-hull.x-ux*ahead*.5,dz=p.z-hull.z-uz*ahead*.5
  const length=hull.reach+ahead*.5,width=hull.half+ASIDE,a=s.x*.5,b=s.z*.5
  const cos=1-2*q.y*q.y,sin=2*q.y*q.w
  const xu=Math.abs(cos*ux-sin*uz),zu=Math.abs(sin*ux+cos*uz)
  return Math.abs(dx*ux+dz*uz)<length+xu*a+zu*b&&Math.abs(dz*ux-dx*uz)<width+zu*a+xu*b
    &&Math.abs(dx*cos-dz*sin)<a+xu*length+zu*width&&Math.abs(dx*sin+dz*cos)<b+zu*length+xu*width
}
const within=(p,box,out,up=0)=>Math.abs(p.x-box.p.x)<box.s.x*.5+out&&Math.abs(p.z-box.p.z)<box.s.z*.5+out&&p.y<box.p.y+box.s.y*.5+up
const touching=(a,b)=>Math.abs(a.p.x-b.p.x)<(a.s.x+b.s.x)*.5+.1&&Math.abs(a.p.z-b.p.z)<(a.s.z+b.s.z)*.5+.1

// The walls of the stairwell, whichever bay they are listed under, and everything
// inside it.
export function inWell({x,z,w,d},p){
  return Math.abs(p.x-x)<w*.5+.2&&Math.abs(p.z-z)<d*.5+.2
}
const partition=({drawn,solid})=>!!solid&&!drawn&&solid.color!==undefined
const stays=(plan,p)=>inWell(plan.core,p)||plan.pillars.some(a=>Math.abs(a.x-p.x)<.1&&Math.abs(a.z-p.z)<.1)

function storeyOf(arena,b,u){
  const f=Math.max(0,Math.floor((u.p.y-b.base)/H))
  if(arena.indoors)for(const s of arena.indoors.storeys)if(s.b===b&&s.f===f)return s
  return null
}
const blocked=(s,list)=>!!list&&list.some(a=>a.solid&&intact(s,a)&&meets(a.solid.p,a.solid.s,a.solid.q??ID,NEAR)&&!stays(s.plan,a.solid.p))

// Which partitions give way. A lintel goes with the wall that carried it.
function brokenWalls(s){
  const walls=s.shell.filter(a=>partition(a)&&!inWell(s.plan.core,a.solid.p)).map(a=>a.solid)
  const hit=walls.filter(w=>meets(w.p,w.s,ID,SWEEP))
  const hanging=walls.filter(w=>!hit.includes(w)&&w.p.y-w.s.y*.5>s.b.base+s.f*H+1.8&&hit.some(a=>touching(a,w)))
  return hit.concat(hanging)
}
const crushed=s=>s.goods.filter(a=>a.solid&&!a.thing&&!a.gone&&!stays(s.plan,a.solid.p)&&meets(a.solid.p,a.solid.s,a.solid.q,SWEEP)).map(a=>a.solid)
// Chairs, plants and screens fly ahead as bodies of their own, up to `left` of them.
function throwLoose(arena,s,boxes,left,dir,speed){
  const {made}=s,flown=new Set()
  s.gone??=new Set()
  for(const thing of made.loose){
    if(s.gone.has(thing)||!meets(thing.p,thing.s,thing.q,SWEEP)&&!boxes.some(box=>within(thing.p,box,.15,1.3)))continue
    s.gone.add(thing)
    for(let i=thing.first;i<thing.first+thing.count;i++)flown.add(made.parts[i])
    if(left-->0)arena.addRubble(bodyOf(thing,made.parts.slice(thing.first,thing.first+thing.count)),dir.clone().multiplyScalar(speed*.9+1).setY(1.4+arena.random()*1.6))
  }
  return flown
}
// Everything drawn that hung on a broken wall, stood on a crushed desk or stands
// in the way itself. Floors, ceilings, lamps and columns stay.
function swept(s,a,walls,things){
  const floor=s.b.base+s.f*H
  if(a.p.y+a.s.y*.5<floor+CARPET||stays(s.plan,a.p))return false
  if(walls.some(w=>within(a.p,w,.14)))return true
  if(a.p.y-a.s.y*.5>floor+CEILING)return false
  return things.some(box=>within(a.p,box,.12,1.3))||a.s.x<2&&a.s.z<2&&meets(a.p,a.s,a.q,SWEEP*.5)
}
function takeOut(s,walls,things,flown){
  s.goods=s.goods.filter(a=>a.solid?!things.includes(a.solid):!flown.has(a.drawn)&&!swept(s,a.drawn,walls,things))
}
// The furniture has come after the tank. What would stand where the hull has been,
// or hang on a wall that is down already, is not put there at all.
function keepTrail(arena,s){
  const {marks,walls}=s.trail,now={...hull}
  for(const mark of marks){
    Object.assign(hull,mark)
    const things=crushed(s)
    takeOut(s,walls,things,throwLoose(arena,s,things,0))
  }
  Object.assign(hull,now)
  s.trail=null
}
function leaveTrail(s){
  const {marks}=s.trail??={marks:[],walls:[]},last=marks.at(-1)
  if(!last||Math.abs(last.x-hull.x)+Math.abs(last.z-hull.z)>STAMP)marks.push({...hull})
}
// They have heard it coming. Their chairs are empty before it is there.
function vacate(arena,s,dir){
  const x=hull.x+dir.x*hull.reach,z=hull.z+dir.z*hull.reach
  for(const t of s.tenants??[])if(Math.hypot(t.seat.p.x-x,t.seat.p.z-z)<WARNED)arena.crowd?.occupants?.status(t.resident,'displaced')
}
function chunks(arena,wall,dir,speed){
  const long=wall.s.x>wall.s.z,length=Math.min(3.6,long?wall.s.x:wall.s.z)
  for(let i=0;i<CHUNKS;i++){
    const p=wall.p.clone()
    p[long?'x':'z']+=(i/(CHUNKS-1)-.5)*length*.8
    p.y+=arena.range(-.9,.5)
    piece(arena,{...wall,p,q:ID,s:vec(1.5,1.7,.2)},dir.clone().multiplyScalar(speed*arena.range(.7,1.2)+1).setY(arena.range(.2,1.8)))
  }
}

// Clears the way of the hull through the storey it is in. Returns the speed that
// it costs, 0 when nothing stood there.
export function clearRooms(arena,u,b,dir,speed){
  const s=storeyOf(arena,b,u)
  if(!s)return 0
  hull.x=u.p.x;hull.z=u.p.z
  hull.ux=dir.x;hull.uz=dir.z
  hull.reach=u.s.z*.5;hull.half=u.s.x*.5
  const late=!!s.goods&&!!s.trail
  if(!s.goods)leaveTrail(s)
  if(!late&&!blocked(s,s.shell)&&!blocked(s,s.goods))return 0
  const {indoors}=arena
  if(late)keepTrail(arena,s)
  const walls=brokenWalls(s),things=s.goods?crushed(s):[]
  if(walls.length){
    s.shell=s.shell.filter(a=>!walls.includes(a.solid))
    indoors.mesh(s,0,s.shell)
  }
  if(s.goods){
    vacate(arena,s,dir)
    takeOut(s,walls,things,throwLoose(arena,s,things,THROWN,dir,speed))
    indoors.mesh(s,1,s.goods)
    indoors.mesh(s,2,s.goods)
    indoors.show(s)
  }else s.trail.walls.push(...walls)
  for(const w of walls)if(w.s.y>2)chunks(arena,w,dir,speed)
  const struck=walls[0]??things[0]
  if(struck)arena.emit('impact',struck.p.clone(),walls.length?2.6:1.5,dir.clone().negate(),b)
  return walls.length*WALL_COST+things.length*THING_COST
}
