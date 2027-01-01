import {clamp} from './common.js'
import {nearestTile} from './structure.js'
import {COLD} from './blaze-fire.js'

// What sets a building on fire. A shell that bursts in a wall seldom does. A
// missile, a meteor and above all fuel often do.
const SHOTS={impulse:.045,meteor:.12,shell:.08,homing:.55,missile:.8,rocket:.35,bomb:.9}
const FIRST_ROCK=.65,WRECK=.45,CAR=.35,TANKER=1,AIRCRAFT=1
// Up to 1 a small flame may die again. More than that sets as many rooms on
// fire at once.
const HOT={impulse:.55,meteor:.9,shell:.8,homing:2,missile:3,rocket:.9,bomb:4}
const ROCK=2,FUEL=4,KEROSENE=5,PETROL=3
const FLUNG=1.65      // times the size of the fireball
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

// How likely an explosion leaves a fire, and how strong a one.
const guess={chance:0,heat:0}
function weigh(chance,heat){
  guess.chance=chance
  guess.heat=heat
  return guess
}
function likely(source,shot){
  if(shot?.kind==='meteor'&&shot.first)return weigh(FIRST_ROCK,ROCK)
  if(shot){
    // The missiles of the F-16s are the only shots without a kind.
    const kind=shot.kind??(shot.homing!==undefined?'homing':'')
    return weigh(SHOTS[kind]??0,HOT[kind]??.8)
  }
  if(source?.kind==='tanker'||source?.kind==='fueller')return weigh(TANKER,FUEL)
  if(source?.kind==='helicopter'||source?.kind==='fighter')return weigh(AIRCRAFT,KEROSENE)
  return weigh(source?.vehicle||source?.military?CAR:0,.8)
}
// Arena.blast reports here when it is done, so the hole is open already. The
// flames start at its edge.
export function blasted(blaze,p,radius,hit,source,shot){
  const {chance,heat}=likely(source,shot)
  if(!chance||blaze.rng()>=chance)return
  const b=hit?.obj?.kind==='tower'&&hit.obj.rows.length?hit.obj:buildingAt(blaze.arena,p,radius*.75)
  if(b)blaze.ignite(b,p,heat)
}

const heard={
  ignite(blaze,p,size=4,dir,obj){
    const b=obj?.kind==='tower'?obj:buildingAt(blaze.arena,p,2.5+size)
    if(b)blaze.ignite(b,p,clamp(size/6,.25,FUEL))
  },
  fire(blaze,p,size,dir,obj){
    if(!obj?.vehicle&&!obj?.military||blaze.rng()>=WRECK)return
    const b=buildingAt(blaze.arena,p,STREET+obj.s.x*.5)
    if(b)blaze.ignite(b,p,.7)
  },
  petrolBlast(blaze,p,size){
    // Burning petrol rains down across the street: the stations stand 32 m from
    // the nearest house. That one burns for certain, others now and then.
    const next=buildingAt(blaze.arena,p,size*FLUNG)
    if(next)blaze.ignite(next,p,PETROL)
    for(const b of blaze.arena.city.towers)
      if(b!==next&&b.rows.length&&outside(b,p)<size&&blaze.rng()<.5)blaze.ignite(b,p,1)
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
export const driedUp=(blaze,p)=>!!blaze.arena?.districts?.dry?.(p)||blaze.dry.some(h=>Math.hypot(h.x-p.x,h.z-p.z)<DRY)

// The bay that catches fire first: the nearest one that still stands.
export function firstBay(b,p){
  const near=nearestTile(b,p)
  return near?near.row.f*b.nx*b.nz+near.tile.i*b.nz+near.tile.j:-1
}
// The next one around it that is not on fire yet. What lit the first one was
// large enough for several.
const SPLASH=10 // metres
export function nextBay({b,N,stage},n){
  const from=b.rows[n/N|0].tiles[n%N].p
  let best=-1,least=SPLASH*SPLASH
  for(const row of b.rows){
    if(Math.abs(row.f-(n/N|0))>2||(row.f+1)*N>stage.length)continue
    for(const tile of row.tiles){
      const m=row.f*N+tile.i*b.nz+tile.j,d=tile.p.distanceToSquared(from)-(tile.wall?4:0)
      if(tile.alive&&stage[m]===COLD&&d<least){least=d;best=m}
    }
  }
  return best
}
