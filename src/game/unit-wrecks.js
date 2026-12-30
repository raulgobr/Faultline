import {vec,clamp,FORWARD,UP} from './common.js'
import {shedRotor,strikeRotor,updateUnit} from './fleet.js'
import {blame} from './score.js'

// Whoever destroyed a unit answers for what its wreck does later.
function burst(arena,{u,unpaid},size,crashed=u.crashed){
  blame(arena,unpaid,()=>arena.blast(u.p.clone(),size,null,null,u))
  if(crashed)arena.emit('impact',u.p.clone(),8,UP)
}

// Burnt out units explode, lose their rotor, and are collected once nobody
// looks at them or there are too many.
export function advanceWrecks({arena,player,wrecks},t,dt){
  for(let i=wrecks.length-1;i>=0;i--){
    const w=wrecks[i],u=w.u
    if(!u.body){wrecks.splice(i,1);continue}
    if(u.submerged){w.burst=w.airborne=false;continue}
    if(w.burst){
      w.burst=false
      burst(arena,w,u.kind==='fighter'?11:u.crashed?7.4:u.kind==='tank'?7:5)
    }
    if(u.rotor&&w.at-t>19)updateUnit(u,dt,t,FORWARD)
    if(w.airborne){
      const velocity=u.body.linvel()
      const falling=velocity.y
      if(!u.rotorShed)strikeRotor(arena,u)
      if(t-u.lostLift>.25&&!u.rotorShed){
        shedRotor(arena,u)
        arena.emit('shatter',u.p.clone(),3,UP)
      }
      if(!u.crashed&&w.down<-7 && falling>w.down+3.5 && u!==arena.held){
        w.airborne=false
        burst(arena,w,7.4,true)
      }
      w.down=falling
    }
  }
  // Keep nearby wreckage continuous across its nominal lifetime. Only
  // spend an occlusion ray when a body is actually due for collection.
  const excess=wrecks.length>12
  let candidates
  for(const w of wrecks){
    const {u}=w
    if(u===arena.held||w.burst||(!excess&&(w.at>t||w.review>t)))continue
    const eye=player.eye, delta=u.p.clone().sub(eye)
    const d=delta.length()
    let visible=true
    if(player.q){
      const view=delta.clone().applyQuaternion(player.q.clone().invert())
      visible=view.z<6&&Math.abs(view.x)<6-1.68*view.z&&Math.abs(view.y)<6-.83*view.z
    }else if(player.dir)visible=delta.dot(player.dir)>-.15*d
    if(visible&&d>18&&arena.physics?.ray){
      const hit=arena.physics.ray(eye,delta.normalize(),d-4,u)
      if(hit)visible=false
    }
    const settled=u.resting||u.body.isSleeping()
    const protectedView=d<20||visible||!settled&&d<54
    if(!excess&&protectedView){w.review=t+.8;continue}
    const rank=(settled?130:0)+(visible?0:210)+Math.min(d,275)+(d<20?-380:0)
      +(u.thrown?-330:0)+clamp(t-w.at,-24,24)
    ;(candidates??=[]).push({w,rank,protectedView})
  }
  if(candidates)for(const {w,protectedView} of candidates.sort((a,b)=>b.rank-a.rank)){
    if(wrecks.length<=12&&(w.at>t||protectedView))continue
    arena.remove(w.u)
    wrecks.splice(wrecks.indexOf(w),1)
  }
}
