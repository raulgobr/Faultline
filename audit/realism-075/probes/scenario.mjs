// One actor on a clear street. Use the actual reticle and weapon paths.
// The camera for simulation can move far away without changing the shot.
import {Arena} from '../../../src/game/arena.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Score} from '../../../src/game/score.js'
import {vec,TOOLS,seeded} from '../../../src/game/common.js'

export const dt=1/60
export function fixture(far=false){
  const events=[]
  const arena=Object.assign(Object.create(Arena.prototype),{
    physics:{ray:()=>null},score:new Score(),city:{towers:[],props:[]},cars:[],ruins:[],fx:{fires:[]},
    time:0,random:seeded(835),projectiles:[],strikes:[],meteors:[],cooldowns:TOOLS.map(()=>0),
    cutDelay:0,heat:0,overheat:0,emit(kind){events.push(kind)}
  })
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  const a=crowd.add(vec(0,.02,20)),eye=vec(0,1.67,far?224:24)
  crowd.eye.copy(eye)
  const score=arena.score
  const ticks=n=>{
    for(let i=0;i<n;i++){
      arena.time+=dt
      arena.cutDelay-=dt
      crowd.step(dt,eye)
    }
  }
  const fire=(weapon,x,y,dist=4)=>{
    const origin=vec(0,1.67,20+dist)
    const dir=vec(x,y,20).sub(origin).normalize()
    const hit=crowd.personRay(origin,dir,8)
    for(let i=0;i<(weapon<5?1:40);i++){
      arena.time+=dt
      arena.trigger(origin,dir,weapon,i===0,dt)
      if(weapon===4)arena.advanceShots(dt)
    }
    return hit?.bodyPart
  }
  const snapshot=()=>({
    state:a.dead?'fatal':a.injury?.pause>0?a.injury.down?'incapacitated':'staggered':
      a.injury?'guarded':a.panic?'escaping':a.speed>.1?'walking':'standing',
    injured:score.injured,deaths:score.fatalities.civilian,points:score.total,
    contacts:events.filter(k=>k==='contact').length,bodyPart:a.injury?.bodyPart,
    speed:+a.speed.toFixed(3),moved:+Math.hypot(a.p.x,a.p.z-20).toFixed(3)
  })
  return {a,arena,crowd,events,score,ticks,fire,snapshot}
}
