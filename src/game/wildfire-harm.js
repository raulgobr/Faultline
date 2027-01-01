import {vec} from './common.js'
import {blame} from './score.js'
import {CELL} from './terrain.js'

// Whom the flames reach. The armor of the player holds them off for a long time,
// cars that stand in them blow up after a while, and whoever has legs or wings
// keeps away.
const HURT=.55,EVERY=1        // armor that half a second in full flames takes, seconds between two calls
const TOUCH=3                 // metres above the flames that are still hot
const CAR=.06                 // chance per second that a car in flames goes up
const SCARE=5,LOOKOUT=7       // seconds between two alarms to animals, to people
const FAR=150                 // metres that they keep from a plume
const KEEP=95,PUSH=5          // what helicopters keep, and m/s they steer per second
const away=vec(),place=vec()

export function harm(fire,seconds){
  if(!fire.burning)return
  const {arena,player}=fire
  if(player?.eye)burnPlayer(fire,arena,player,seconds)
  burnCars(fire,arena,seconds)
  warn(fire,arena,seconds)
  for(const u of arena.response?.units??[])if(u.kind==='helicopter'&&u.hp>0&&u.v)steer(fire,u,seconds)
}
function burnPlayer(fire,arena,player,seconds){
  const {eye}=player,heat=fire.heat(eye.x,eye.z)
  fire.scorch=0
  if(heat<.3)return
  const k=fire.land.at(eye.x,eye.z),n=fire.front.slot[k],high=n<0?4:fire.front.high[n]
  if(eye.y-fire.land.heights[k]>high+TOUCH)return
  fire.scorch=heat
  // Seen from the flames: the screen shows where the harm comes from.
  away.set(fire.land.x(k)-eye.x,0,fire.land.z(k)-eye.z)
  if(away.lengthSq()<1)away.set(1,0,0)
  arena.response?.hurt?.({v:away.clone().negate(),power:HURT*heat*seconds*2,p:eye.clone()})
}
function burnCars(fire,arena,seconds){
  const {cars}=arena,turn=Math.ceil((cars?.length??0)/4)
  for(let i=0;i<turn;i++){
    const car=cars[fire.car=((fire.car??0)+1)%cars.length]
    if(!car||car.wrecked||!car.body||!(fire.heat(car.p.x,car.p.z)>.5))continue
    if(fire.random()>=CAR*seconds*4)continue
    const own=fire.guilt(car.p.x,car.p.z)
    if(own)car.unpaid??=false
    blame(arena,!own,()=>arena.ignite(car,.4+fire.random()))
  }
}
function warn(fire,arena,seconds){
  if((fire.scareAt=(fire.scareAt??0)-seconds)<=0){
    fire.scareAt=SCARE/Math.max(1,Math.min(5,fire.plumes.list.length))
    const b=fire.plumes.list[fire.scared=((fire.scared??-1)+1)%Math.max(1,fire.plumes.list.length)]
    if(b){
      place.copy(b.p)
      for(const name of ['wildlife','livestock','birds'])arena[name]?.scare?.(place,FAR+b.wide)
    }
  }
  if((fire.shout=(fire.shout??0)-seconds)>0)return
  fire.shout=LOOKOUT
  const b=fire.plumes.list[0]
  if(!b)return
  arena.emit('forestFire',b.p.clone(),Math.min(60,b.strength),null,b)
  arena.crowd?.event?.('fire',b.p,8)
}
// Hot air throws a helicopter about. Its pilot stays beside the column.
function steer(fire,u,seconds){
  const b=fire.plumes.nearest(u.p,KEEP+60)
  if(!b||u.p.y>b.p.y+140)return
  away.set(u.p.x-b.p.x,0,u.p.z-b.p.z)
  const d=away.length(),keep=KEEP*.5+b.wide
  if(d>keep||d<.1)return
  const push=PUSH*seconds*(1-d/keep)*2/d
  u.v.x+=away.x*push
  u.v.z+=away.z*push
  u.v.y+=PUSH*.4*seconds
}
