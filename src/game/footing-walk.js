import {vec,clamp} from './common.js'
import {NATURE,WATER} from './world.js'
import {gradient,groundUnder,inCountry,normalUnder} from './terrain-contact.js'
import {onTrail} from './country-cover-trails.js'

// Somebody on foot in the open country: slower uphill, no step up a cliff and a
// slide down from one, feet on the ground all the way downhill, and a swim where
// the lake is too deep to stand.
const EYE=1.67              // metres from the ground to the eyes
const CLIFF=Math.tan(48*Math.PI/180)
const AHEAD=.45             // metres before his feet where a cliff already stops him
const HIKE=Math.tan(43*Math.PI/180),LOOK=1.6 // where others turn aside, and how far they look
const FALL=26               // m/s², the same as in player.js
const RUB=.5                // friction of whoever slides
const STEER=.45             // share of his pace that he keeps across the slope
const TOP=24,FAST=38        // m/s of a slide at most, seen from above and along the slope
const DEEP=1.25             // metres of water in which he can stand
const AFLOAT=.42            // metres from the water to the eyes of a swimmer
const SWIM=.42,CALM=.3      // share of his pace in the water, and how soon he gets to it
const PUFF=.13,STROKE=.62   // seconds between two puffs of dust and two strokes
// Steps are cut into the steep parts of a footpath, with chains beside them: whoever
// keeps to it, this many metres to each side of its middle, gets up to the summit,
// and never slower than at this share of his pace.
const STEPS=1.9,STEADY=.5
const secured=(x,z)=>onTrail(x,z,STEPS)

const under={x:0,z:0},ahead={x:0,z:0},normal=vec(),spot=vec()

// Changes `desired` and `v` to what the slope makes of them. Returns how well his
// feet hold: 1 where one can stand, less in a slide or in the water.
export function stride(player,desired,v,dt,arena){
  const {eye}=player
  player.sliding=0
  if(eye.z>=NATURE.bottom||!player.grounded||!inCountry(eye.x,eye.z))return 1
  if(player.swimming){
    desired.x*=SWIM
    desired.z*=SWIM
    return CALM
  }
  gradient(eye.x,eye.z,under,undefined,arena)
  const steep=Math.hypot(under.x,under.z)
  if(steep>CLIFF&&!secured(eye.x,eye.z))return slide(player,desired,v,steep,dt,arena)
  const speed=Math.hypot(desired.x,desired.z)
  if(speed<.01)return 1
  const ux=desired.x/speed,uz=desired.z/speed
  gradient(eye.x+ux*AHEAD,eye.z+uz*AHEAD,ahead,undefined,arena)
  const wall=Math.hypot(ahead.x,ahead.z)
  let rise=ahead.x*ux+ahead.z*uz
  if(wall>CLIFF&&rise>0&&!secured(eye.x+ux*AHEAD,eye.z+uz*AHEAD)){
    // Along the foot of the cliff, not up.
    const nx=ahead.x/wall,nz=ahead.z/wall,into=desired.x*nx+desired.z*nz
    desired.x-=nx*into
    desired.z-=nz*into
    rise=0
  }
  // On steps he keeps half of his pace, however steep they are.
  const pace=rise>.6&&secured(eye.x,eye.z)?Math.max(STEADY,paceOn(rise)):paceOn(rise)
  desired.x*=pace
  desired.z*=pace
  return 1
}
// Share of his pace on a slope that rises by `rise` metres per metre.
const paceOn=rise=>rise>0?1/(1+rise*(1.1+.9*rise)):1+Math.min(.12,-rise*.3)-Math.max(0,-rise-.55)*.5

// Everybody else on foot: slower uphill as well. They know better than to run up a
// cliff and go along its foot, each to the side that `side` tells, until the way is
// open. Whoever was set down on a cliff climbs down first.
export function hike(p,wish,side){
  if(p.z>=NATURE.bottom||!inCountry(p.x,p.z))return
  const speed=Math.hypot(wish.x,wish.z)
  if(speed<.05)return
  const ux=wish.x/speed,uz=wish.z/speed
  gradient(p.x,p.z,under,LOOK)
  const steep=Math.hypot(under.x,under.z)
  if(steep>CLIFF&&!secured(p.x,p.z)){
    wish.x=-under.x/steep*speed*.5
    wish.z=-under.z/steep*speed*.5
    return
  }
  gradient(p.x+ux*LOOK,p.z+uz*LOOK,ahead,LOOK)
  const wall=Math.hypot(ahead.x,ahead.z),rise=ahead.x*ux+ahead.z*uz
  if(wall<HIKE||Math.abs(rise)<.35*wall||secured(p.x+ux*LOOK,p.z+uz*LOOK)){
    const pace=paceOn(rise)
    wish.x*=pace
    wish.z*=pace
    return
  }
  const nx=ahead.x/wall,nz=ahead.z/wall,along=uz*nx-ux*nz,turn=(Math.abs(along)>.25?along>0:side)?1:-1
  // A little away from the rock, or the next stride is as steep as this one.
  const off=rise>0?-.3:.3
  wish.x=(-nz*turn+nx*off)*speed*.8
  wish.z=(nx*turn+nz*off)*speed*.8
}
function slide(player,desired,v,steep,dt,arena){
  const ux=under.x/steep,uz=under.z/steep
  // The part of his weight that pulls him down the slope, seen from above.
  const pull=FALL*(steep-RUB)/(1+steep*steep)*dt
  v.x-=ux*pull
  v.z-=uz*pull
  const down=clamp(-(v.x*ux+v.z*uz),0,Math.min(TOP,FAST/Math.hypot(1,steep))),up=desired.x*ux+desired.z*uz
  desired.x=(desired.x-ux*up)*STEER-ux*down
  desired.z=(desired.z-uz*up)*STEER-uz*down
  player.sliding=clamp(down/7,0,1)
  if(player.sliding>.25&&arena&&arena.time>=(player.puffAt??0)){
    player.puffAt=arena.time+PUFF
    arena.emit('trackDust',spot.set(player.eye.x,player.eye.y-EYE+.15,player.eye.z).clone(),.7+player.sliding,v)
  }
  return .25
}

// The ground of the country under his feet, after the walker has moved him. `eye`
// may be put up, or down again on a slope that falls away. `hug` tells that he was
// on foot on the ground a moment ago. Returns whether something carries him.
export function settle(arena,eye,delta,hug,standing){
  const {x,z}=eye,bed=groundUnder(arena,x,z)
  if(bed<WATER-DEEP){
    const level=Math.max(bed+EYE,WATER+AFLOAT)
    if(eye.y>level+.02)return standing
    eye.y=Math.max(eye.y,level)
    return true
  }
  const floor=bed+EYE,gap=eye.y-floor
  if(gap<0){
    // Whoever flies glides along the slope. Lifted straight up, he would shoot up
    // a cliff faster than he can climb.
    if(!hug){
      normalUnder(x,z,normal,undefined,arena)
      eye.x-=normal.x*gap*normal.y
      eye.z-=normal.z*gap*normal.y
      eye.y=Math.max(eye.y-normal.y*gap*normal.y,groundUnder(arena,eye.x,eye.z)+EYE)
    }else eye.y=floor
    return true
  }
  if(hug&&!standing&&gap<Math.hypot(delta.x,delta.z)*2.2+.03){
    eye.y=floor
    return true
  }
  return standing||gap<=.01
}
// Is he in water in which he cannot stand?
export const inDeepWater=(arena,eye)=>eye.z<NATURE.bottom&&eye.y<WATER+AFLOAT+.25&&inCountry(eye.x,eye.z)&&
  groundUnder(arena,eye.x,eye.z)<WATER-DEEP
// Into the water with a splash, and a ripple at every stroke.
export function swim(player,arena,speed){
  const was=player.swimming,now=player.swimming=!player.flying&&inDeepWater(arena,player.eye)
  if(!now)return
  const {eye}=player
  if(!was)arena.emit('splash',spot.set(eye.x,WATER,eye.z).clone(),clamp(1+Math.max(0,speed)*.09,1,4.5))
  else if(arena.time>=(player.strokeAt??0)&&Math.hypot(player.velocity.x,player.velocity.z)>1){
    player.strokeAt=arena.time+STROKE
    arena.emit('splash',spot.set(eye.x,WATER,eye.z).clone(),.7)
  }
}
