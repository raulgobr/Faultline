import {vec} from './common.js'
import {release} from './dispatch.js'

// What a gravity well does to the police and the army. Cars and trucks lose the road
// and fly around it with everything else, a helicopter is drawn towards it, and what is
// too heavy for that stands still until the well bursts, with all of them around it.
const GRASP=20                // metres
const LIGHT={patrol:true,truck:true,engine:true,ambulance:true}
const HOLD=.5                 // seconds that a heavy one stands on after the last pull
const DRAW=64                 // m/s² on a helicopter, whose pilot flies against it
const way=vec()

// Whether the well carries this one along like any loose car.
export const adrift=(arena,u)=>!!u.dislodged&&!!LIGHT[u.kind]&&u!==arena.physics.driven

export function graspUnits(arena,p,strong,dt){
  const reach=(GRASP*strong)**2
  for(const u of arena.response?.units??[]){
    if(!(u.hp>0)||!u.body||u.aboard||u.failing||u.kind==='fighter'||u.p.distanceToSquared(p)>reach)continue
    if(u.kind==='helicopter'){
      way.subVectors(p,u.p).setY(0)
      if(way.lengthSq()>1)u.v.addScaledVector(way.normalize(),DRAW*dt)
    }else if(!LIGHT[u.kind])u.holdUntil=Math.max(u.holdUntil??0,arena.time+HOLD)
    else if(!u.dislodged)release(arena,u)
  }
}
