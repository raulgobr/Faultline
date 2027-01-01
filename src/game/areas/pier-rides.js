import {blame} from '../score.js'
import {Wheel} from './pier-wheel.js'
import {Train} from './pier-train.js'
import {Spinner} from './pier-spinners.js'
import {Riders,Rescue} from './pier-riders.js'
import {drawPlanks} from './pier-planks.js'

// Everything of the amusement park that moves by itself. The builder of the
// district leaves a plan at `city.rides`; without one there is nothing to do.
// Far from the player only the wheel goes on, and only while it is loose.
const WHEEL_NEAR=420,RIDE_NEAR=300,WAKE=.5

const away=(eye,p)=>eye?(eye.x-p.x)**2+(eye.z-p.z)**2:Infinity

const built=(arena,def)=>arena.structures?.list.find(s=>s.def===def)
// Whether a member of a structure still stands where it was built.
export function holds(arena,def,id){
  if(!arena.structures||!def)return true
  return built(arena,def)?.ids.get(id)?.standing??false
}
// Whether the last blow to a structure was that of an earthquake or a storm. The
// ride that it carried comes down later, and is nobody's doing either.
const foreign=(arena,def)=>!!built(arena,def)?.unpaid

export function createRides(arena,player){
  const plan=arena.city?.rides
  if(!plan)return null
  const wheel=plan.wheel?new Wheel(arena,plan.wheel):null
  const train=plan.coaster?new Train(arena,{...plan.coaster,holds,foreign}):null
  const spinners=(plan.spinners??[]).map(o=>new Spinner(arena,{...o,holds,foreign}))
  const all=[wheel,train,...spinners].filter(Boolean)
  const riders=new Riders(arena,{wheel,spinners}),rescue=new Rescue(arena,{wheel,train,spinners})
  let look=0
  const lit=p=>arena.power?.lit(p.x,p.z)??true

  // The bearings lie on two frames. With one of them gone it tips to that side.
  function bearings(){
    const {frame}=plan.wheel,right=holds(arena,frame,'headB'),left=holds(arena,frame,'headA')
    if(!left||!right)blame(arena,foreign(arena,frame),()=>wheel.release(left?1:right?-1:0))
  }
  return {
    name:'rides',wheel,train,spinners,riders,rescue,
    step(dt){
      const eye=arena.viewer
      look-=dt
      const check=look<=0
      if(check){
        look=WAKE
        for(const o of all)o.lit=lit(o.home??o.middle??o.p)
      }
      if(wheel&&!wheel.gone){
        if(check&&!wheel.loose)bearings()
        wheel.step(dt,away(eye,wheel.p)<WHEEL_NEAR**2,player?.craft??null)
      }
      train?.step(dt,away(eye,train.middle)<RIDE_NEAR**2,check)
      for(let i=0;i<spinners.length;i++)spinners[i].step(dt,away(eye,spinners[i].p)<RIDE_NEAR**2,check)
      if(!check)return
      riders.call(WAKE)
      rescue.look(WAKE)
    },
    people(view,forward,dt){return riders.people(view,forward,dt)},
    // A blast tears off gondolas. The structures see to their own members.
    event(kind,p,size){
      if(kind!=='blast'||!p)return
      wheel?.blast(p,size)
      train?.blast(p,size)
      if(wheel&&!wheel.loose)look=Math.min(look,.05)
    },
    draw(scene,view,cast){
      wheel?.draw(scene,view,cast,wheel.lit)
      train?.draw(scene,view,cast)
      for(const s of spinners)s.draw(scene,view,cast)
      drawPlanks(scene)
    },
    marks(add){
      if(wheel?.loose&&!wheel.gone)add(wheel.p,'THE WHEEL','warn')
    },
    dispose(){wheel?.disembody()}
  }
}
