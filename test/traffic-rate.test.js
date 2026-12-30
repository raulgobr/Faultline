import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {PITCH,vec} from '../src/game/common.js'
import {TrafficGrid,light} from '../src/game/traffic.js'
import {nextJunction} from '../src/game/road-course.js'

const dt=1/60,up=vec(0,1,0)
const bumperRoom=c=>{
  const pos=(c.axis?c.p.x:c.p.z)*c.sign,crossing=nextJunction(c,pos)
  const line=crossing*c.sign
  return {crossing,room:crossing-pos-11.35-c.s.z*.5,
    state:t=>c.axis?light(t,1,line,c.p.z):light(t,0,c.p.x,line)}
}

// Drive the whole city for a while and watch every car on every tick.
function run(seconds,origin){
  const a=new Arena('free',()=>{})
  const cars=a.cars.filter(c=>c.speed),at=cars.map(c=>c.p.clone()),lines=cars.map(()=>null)
  const seen={way:0,late:0,stalled:0,red:0,crashed:0,close:0}
  for(let i=0;i<seconds*60;i++){
    a.step(dt,{origin,dir:up})
    for(let k=0;k<cars.length;k++){
      const c=cars[k],d=Math.hypot(c.p.x-at[k].x,c.p.z-at[k].z)
      at[k].copy(c.p)
      seen.way+=d
      if(c.active){seen.crashed++;continue}
      // Smooth on screen: each tick moves the car by its speed, no more.
      if(!c.quay&&!c.span&&i>1&&Math.abs(d-c.velocity*dt)>.02)seen.late++
      if(c.velocity>1&&d===0)seen.stalled++
      if(c.quay||c.turn?.committed||c.bridge&&Math.abs(c.p.x-PITCH)<3){lines[k]=null;continue}
      const now=bumperRoom(c),before=lines[k]
      if(before&&before.crossing===now.crossing&&before.room>-.12&&now.room<=-.12&&now.state(a.time)===0)seen.red++
      lines[k]=now
    }
    if(i%15===0)for(const lane of a.trafficGrid.lanes)for(let n=1;n<lane.length;n++){
      const back=lane[n-1],front=lane[n]
      if(back.along>front.along+1e-9||front.slot!==n)seen.close++
      const side=back.axis?front.p.z-back.p.z:front.p.x-back.p.x
      if(Math.abs(side)<2&&front.along-back.along<(front.s.z+back.s.z)*.5)seen.close++
    }
  }
  a.physics.dispose()
  return seen
}

test('Distant traffic decides less often but keeps its lights, spacing, speed and flow',async()=>{
  await Physics.ready()
  const far=run(16,vec(0,2,1500))
  for(const key of ['late','stalled','crashed','close'])assert.equal(far[key],0,key)
  // The same drivers with a decision on every tick cover the same ground.
  // A few of them are caught by the end of a yellow phase in both cases.
  const quiet=TrafficGrid.prototype.quiet
  TrafficGrid.prototype.quiet=()=>false
  try{
    const full=run(16,vec(0,2,1500))
    assert.equal(full.late+full.crashed+full.close,0)
    assert.ok(far.red<=full.red+3,`${far.red} late crossings against ${full.red}`)
    assert.ok(Math.abs(far.way/full.way-1)<.035,`${far.way} m against ${full.way} m`)
  }finally{TrafficGrid.prototype.quiet=quiet}
})
