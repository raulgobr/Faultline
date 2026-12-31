import {clamp} from './common.js'
import {nearestTile} from './structure.js'

// What sets a building on fire. A shell that bursts in a wall seldom does. A
// missile, a meteor and above all fuel often do.
const SHOTS={impulse:.045,meteor:.12,shell:.08,missile:.4,rocket:.3,bomb:.6}
const FIRST_ROCK=.4,WRECK=.45,CAR=.3,TANKER=.95,AIRCRAFT=.6
const HOT={impulse:.55,meteor:.85}
const STREET=3.4      // a burning wreck this close to a wall sets it on fire
const BOLT=40         // metres and
const BOLT_TIME=1.5   // seconds in which a fire is the work of a stroke of lightning
const DRY=45          // a broken hydrant this close is missed
const MANY=8          // of them are remembered

const outside=(b,p)=>Math.hypot(Math.max(0,Math.abs(p.x-b.x)-b.w*.5),Math.max(0,Math.abs(p.z-b.z)-b.d*.5),
  Math.max(0,b.base-p.y,p.y-b.top))
// The closest building that still stands, if any is within reach.
export function buildingAt(arena,p,reach){
  let best=null,least=reach
  for(const b of arena.city.towers){
    if(!b.rows.length||Math.abs(p.x-b.x)-b.w*.5>reach||Math.abs(p.z-b.z)-b.d*.5>reach)continue
    const d=outside(b,p)
    if(d<least){least=d;best=b}
  }
  return best
}

// How likely an explosion leaves a fire, and how strong.
function likely(source,shot){
  if(shot?.kind==='meteor'&&shot.first)return FIRST_ROCK
  // The missiles of the F-16s are the only shots without a kind.
  if(shot?.homing!==undefined&&!shot.kind)return SHOTS.missile
  if(shot)return SHOTS[shot.kind]??0
  if(source?.kind==='tanker')return TANKER
  if(source?.kind==='helicopter'||source?.kind==='fighter')return AIRCRAFT
  return source?.vehicle||source?.military?CAR:0
}
// Arena.blast reports here when it is done, so the hole is open already. The
// flames start at its edge.
export function blasted(blaze,p,radius,hit,source,shot){
  const chance=likely(source,shot)
  if(!chance||blaze.rng()>=chance)return
  const b=hit?.obj?.kind==='tower'&&hit.obj.rows.length?hit.obj:buildingAt(blaze.arena,p,radius*.75)
  if(b)blaze.ignite(b,p,HOT[shot?.kind]??.8)
}

const heard={
  ignite(blaze,p,size=4,dir,obj){
    const b=obj?.kind==='tower'?obj:buildingAt(blaze.arena,p,2.5+size)
    if(b)blaze.ignite(b,p,clamp(size/6,.25,1.2))
  },
  fire(blaze,p,size,dir,obj){
    if(!obj?.vehicle&&!obj?.military||blaze.rng()>=WRECK)return
    const b=buildingAt(blaze.arena,p,STREET+obj.s.x*.5)
    if(b)blaze.ignite(b,p,.7)
  },
  petrolBlast(blaze,p,size){
    for(const b of blaze.arena.city.towers)
      if(b.rows.length&&outside(b,p)<size*.75&&blaze.rng()<.8)blaze.ignite(b,p,1)
  },
  petrolBurn(blaze,p,size){
    const b=blaze.rng()<WRECK&&buildingAt(blaze.arena,p,size)
    if(b)blaze.ignite(b,p,.8)
  },
  lightning(blaze,p){blaze.bolt={x:p.x,z:p.z,until:blaze.arena.time+BOLT_TIME}},
  hydrantBurst(blaze,p){
    blaze.dry.push({x:p.x,z:p.z})
    if(blaze.dry.length>MANY)blaze.dry.shift()
  }
}
export function hear(blaze,kind,p,size,dir,obj){
  if(p&&Object.hasOwn(heard,kind))heard[kind](blaze,p,size,dir,obj)
}

// Nobody is paid for what the forces of the city or a thunderstorm have lit.
export function blameless({arena,bolt},p){
  return !!arena.unpaid||!!bolt&&arena.time<bolt.until&&Math.hypot(p.x-bolt.x,p.z-bolt.z)<BOLT
}
export const driedUp=(blaze,p)=>blaze.dry.some(h=>Math.hypot(h.x-p.x,h.z-p.z)<DRY)

// The bay that catches fire first: the nearest one that still stands.
export function firstBay(b,p){
  const near=nearestTile(b,p)
  return near?near.row.f*b.nx*b.nz+near.tile.i*b.nz+near.tile.j:-1
}
