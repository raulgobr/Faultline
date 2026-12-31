// Holds the camera of a running game in one place and measures what its pictures
// cost, for places.mjs and strain.mjs.
import {mainThreadMs} from './cpu.mjs'
import {percentile} from './report.mjs'
import {pause} from './wait.mjs'

// In the page: holds the player at a place and times the simulation apart.
export function hold({eye,target,turn=0,fly=null,seconds}){
  const {arena,player,fx}=window.__tour.run(),timer=window.__places??={step:0}
  if(timer.arena!==arena){
    timer.arena=arena
    for(const [owner,name] of [[arena,'step'],[arena.crowd,'step'],[fx,'step']]){
      const inner=owner[name]
      owner[name]=function(...args){
        const from=performance.now()
        try{return inner.apply(this,args)}finally{timer.step+=performance.now()-from}
      }
    }
    // The hook keeps the camera in place, whatever pushes the player.
    const {look}=player
    player.look=function(...args){
      const result=look.apply(this,args)
      timer.pose?.()
      return result
    }
  }
  const start=performance.now(),aim=(from,to)=>{
    const d=to.map((v,i)=>v-from[i]),length=Math.hypot(...d)
    return [Math.atan2(-d[0],-d[2]),Math.asin(d[1]/length)]
  }
  const [yaw,pitch]=aim(eye,target)
  player.flying=true
  timer.pose=()=>{
    const t=(performance.now()-start)/1000,part=fly?Math.min(1,t/seconds):0
    player.eye.set(...eye.map((v,i)=>v+(fly?(fly[i]-v)*part:0)))
    player.velocity.set(0,0,0)
    player.yaw=yaw+2*Math.PI*turn*t
    player.pitch=pitch
    player.arrival=9
    player.orient()
  }
  timer.pose()
}
export const near=eye=>{
  const {eye:p}=window.__tour.run().player
  return Math.hypot(p.x-eye[0],p.z-eye[2])<60
}
// Goes to a place and measures there, or returns null where the player cannot stand.
export async function measure(driver,page,place,seconds){
  await driver.evaluate(hold,{...place,seconds:seconds+1})
  await pause(place.fly?400:1500)
  if(!place.fly&&!await driver.evaluate(near,place.eye))return null
  return cost(driver,page,seconds)
}
// What the pictures of the next seconds cost, wherever the camera is.
export async function cost(driver,page,seconds){
  const read=()=>driver.evaluate(()=>({at:performance.now(),step:window.__places.step,frames:window.__e2e.frames.length}))
  const before=await read(),cpu=mainThreadMs(page)
  await pause(seconds*1000)
  const after=await read(),spent=mainThreadMs(page)-cpu
  const rows=await driver.evaluate(([from,to])=>window.__e2e.frames.slice(from,to),[before.frames,after.frames])
  const work=rows.map(r=>r[2]).sort((a,b)=>a-b),shown=rows.map(r=>r[1]).sort((a,b)=>a-b),n=rows.length
  return {fps:Math.round(1000*n/shown.reduce((a,b)=>a+b,0)),script:percentile(work,.5),p95:percentile(work,.95),p99:percentile(work,.99),
    worst:work.at(-1),step:(after.step-before.step)/n,cpu:spent/n}
}
