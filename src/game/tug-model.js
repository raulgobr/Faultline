import {clamp,rot,vec} from './common.js'
import {plainCraft} from './plain-craft.js'
import {bargeParts} from './barge-model.js'

// A harbour tug, 20 m long, with a stone barge on a short line. What is seen are
// the baked models of tools/models/boats-tug*.mjs.
const WHITE=0xe4e0d4,DARK=0x23282b,DECK=0x5c4a40
// Middle of the barge that the tug pulls.
export const BARGE=-37
// Half the length and half the beam of the oval hull.
const LONG=10,WIDE=3.55,wide=x=>WIDE*Math.sqrt(1-(x/LONG)**2)
export function tugParts(){
  const {out,add,keel}=plainCraft()
  // The plain hull stays inside the plating: it floats, stops shots and throws the
  // shadow of a distant tug. `amid` is how far a piece of it is from amidships.
  keel(0,.8,0,LONG*2,2.9,WIDE*2,DARK,'drum');keel(0,2.1,0,20.3,.5,7.4,0x3a3633,'drum')
  for(const a of out)a.amid=0
  // Plating and deck come in a forward and an after half, and each of them goes
  // with its end of a broken hull.
  const model=(...a)=>{const made=add(...a);made.box=made.s;return made}
  const shell=(...a)=>Object.assign(model(...a),{solid:false,shell:true})
  shell(4,1.2,0,8,.3,4.2,DARK,'tugBow');shell(-4,1.2,0,8,.3,4.2,DARK,'tugStern')
  shell(4,2.2,0,8,.3,4.2,DECK,'tugForedeck');shell(-4,2.2,0,8,.3,4.2,DECK,'tugAftdeck')
  // Everything else tears off whole, the house only with the second blast. The
  // funnel stands on the house and goes with the bow when the hull breaks.
  model(2.4,3.6,0,8.6,2.5,4.6,0xb9512c,'tugHouse').tough=1;model(3.4,6.0,0,3.9,2.3,3.7,WHITE,'tugWheelhouse')
  model(-1.2,5.9,0,1.5,3.2,1.5,DARK,'tugFunnel').end=1;model(3.2,9.2,0,.16,4.2,.16,WHITE,'tugMast');model(-6,3,0,1.6,1.4,2.2,0x5b5f5e,'tugWinch')
  out.push(...bargeParts(BARGE))
  return out
}

// Bring a point at the plain hull `a` out to the round plating and find the normal
// there. The belt under the rail stands out by the width of a hand.
export function tugPlate(a,at,normal){
  const middle=a.p.x-a.amid,angle=Math.atan2(at.z/WIDE,clamp((at.x-middle)/LONG,-1,1)),c=Math.cos(angle),s=Math.sin(angle)
  const out=at.y>1.8&&at.y<2.36?.16:.03
  normal.set(c/LONG,0,s/WIDE).normalize()
  at.x=middle+LONG*c+normal.x*out
  at.z=WIDE*s+normal.z*out
  return normal
}
// What is left of a plain hull on one side of the seam amidships, where the plating
// and the deck part: steps that stay inside the plating, and a belt around them.
const STEPS=[0,3.4,5.6,7.3,8.5,9.4],BELT=7
export function tugHalf(a,side){
  if(a.solid)return STEPS.slice(1).map((to,i)=>{
    const from=STEPS[i],x=side*(from+to)*.5
    return {...a,shape:'box',amid:x,p:a.p.clone().setX(x),s:vec(to-from,a.s.y*(1-.004*i),wide(to)*1.97)}
  })
  const at=(k,s)=>{const angle=k/BELT*Math.PI*.5;return vec(side*Math.cos(angle)*LONG,0,s*Math.sin(angle)*WIDE)}
  return [1,-1].flatMap(s=>Array.from({length:BELT},(_,k)=>{
    const from=at(k,s),to=at(k+1,s),run=to.clone().sub(from)
    return {...a,shape:'box',p:from.add(to).multiplyScalar(.5).setY(a.p.y),q:rot(0,Math.atan2(-run.z,run.x)),s:vec(run.length()+.1,a.s.y,.3)}
  }))
}
