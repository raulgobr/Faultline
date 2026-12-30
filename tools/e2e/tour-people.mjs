// Hits people in the street from close by, as the owner does.
import {bloody,share} from './tour-image.mjs'

// Living people on foot in the open, the nearest first, with a free line from
// the eye to the chest.
const around=reach=>{
  const run=__tour.run(),{eye}=run.player,from=[eye.x,eye.y,eye.z],list=[]
  for(const a of run.arena.crowd.people){
    if(a.dead||a.indoor||a.airborne||a.role!=='civilian')continue
    const d=Math.hypot(a.p.x-eye.x,a.p.y+1-eye.y,a.p.z-eye.z)
    if(d<reach&&__tour.clear(from,[a.p.x,a.p.y+1.1,a.p.z]))list.push({...__tour.person(a),d})
  }
  return list.sort((a,b)=>a.d-b.d).slice(0,12)
}
const chest=id=>{
  const a=__tour.run().arena.crowd.people.find(a=>a.id===id)
  return a&&!a.dead?[a.p.x,a.p.y+1.15*(a.style?.size??1),a.p.z]:null
}
const bodies=ids=>__tour.run().arena.crowd.people.filter(a=>a.dead&&(!ids||ids.includes(a.id))).map(__tour.person)
// A busy pavement near the plaza.
const crowdSpot=()=>{
  const {people}=__tour.run().arena.crowd
  let best=null,most=0
  for(const a of people){
    if(a.dead||a.indoor||a.role!=='civilian'||a.p.y>1||Math.abs(a.p.x)>150||Math.abs(a.p.z)>150)continue
    const near=people.filter(b=>!b.dead&&!b.indoor&&b.p.y<1&&Math.hypot(b.p.x-a.p.x,b.p.z-a.p.z)<16).length
    if(near>most){most=near;best=[a.p.x,a.p.z]}
  }
  return {spot:best,most}
}

export async function people(stage){
  const {hands}=stage
  const {spot,most}=await stage.ask(crowdSpot)
  const state=await hands.jumpTo(spot[0],spot[1])
  stage.note(most+' people around '+spot.map(Math.round).join(', '))
  const near=await stage.ask(around,30)
  stage.note(near.map(a=>a.d.toFixed(0)).join(' ')+' m')
  await stage.shoot('street')
  await hands.equip(5)
  const target=near[0]
  await hands.follow(chest,target.id)
  await hands.fire(250)
  await stage.wait(1)
  stage.note('bodies '+(await stage.ask(bodies)).length)
  await stage.shoot('after')
}
