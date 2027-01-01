import {MAT as M,rot,vec} from '../common.js'
import {CLIMBS,DECK,GALLERY} from './concourse-plan.js'
import {FLIGHT} from './concourse-ways.js'
import {stand} from './concourse-shapes.js'
import {CHALK,SIDES,WHITE,hull} from './airport-parts.js'

// From the open hall up to the gallery: two escalators with a stair between them. A
// walker climbs one slanted plate, which carries him better than many small steps. The
// steps that move are drawn by concourse-life.js. The crowd knows a stair by its name,
// flight…, and by the first of its hulls.
const {run,flat}=FLIGHT,ASIDE=2.6
export const FOOT=GALLERY-run-.02
const pitch=-Math.atan2(DECK,run),long=Math.hypot(run,DECK),slope=rot(pitch)
// Up on one side, down on the other.
export const RIDES=[[-ASIDE,1],[ASIDE,-1]]
function plate(x,wide,lift=0){
  const under=vec(0,-.13,0).applyQuaternion(slope)
  return hull(x,DECK/2+under.y+lift,FOOT+run/2+under.z,wide,.26,long+.1,slope)
}
const guard=(x,h=1)=>{
  const up=vec(0,h/2,0).applyQuaternion(slope)
  return hull(x,DECK/2+up.y,FOOT+run/2+up.z,.12,h,long,slope)
}
export function flights(add,i){
  if(!CLIMBS.includes(i))return
  for(const [n,[x]] of RIDES.entries())add('flight'+n*2,2.6,130,[stand('cncEscalator',x,0,FOOT,WHITE,{mat:M.PLAIN})],['deck2'],
    {whole:true,hulls:[plate(x,FLIGHT.belt+.1,.02),...SIDES.map(s=>guard(x+s*(FLIGHT.belt/2+.17))),hull(x,-.02,FOOT-flat/2,FLIGHT.belt+.6,.06,flat)]})
  add('flight1',5,150,[stand('cncStairs',0,0,FOOT,CHALK,{mat:M.PLAIN})],['deck2'],{whole:true,brittle:true,hulls:[plate(0,FLIGHT.stair,.03),...SIDES.map(s=>guard(s*(FLIGHT.stair/2+.03)))]})
}
