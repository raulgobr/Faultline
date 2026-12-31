import {Arena} from '../../src/game/arena.js'
import {Player} from '../../src/game/player.js'
import {Response} from '../../src/game/response.js'
import {Physics,stepSize as dt} from '../../src/game/physics.js'
import {createBoss} from '../../src/game/boss.js'
import {hearSystems} from '../../src/game/systems.js'
import {standAt} from '../../src/game/boss-walk.js'
import {vec} from '../../src/game/common.js'

await Physics.ready()

// The city with the machine of the seventh star as its only system. `safe`: nothing
// that it fires does any harm, for tests that look at something else. `areas`: the
// districts beside the island, which most of the tests do not need.
export function bossRun(t,{x=0,z=0,y=1.68,safe=true,traffic=false,level=7,areas=false}={}){
  const events=[],player=new Player()
  let arena=null
  arena=new Arena('free',(name,p,size,dir,obj)=>{
    events.push({name,p,size,dir,obj,at:arena?.time??0})
    if(arena?.listeners)hearSystems(arena,name,p,size,dir,obj)
  },false,{areas})
  t.after(()=>arena.dispose())
  const response=arena.response=new Response(arena,player)
  // Nobody else comes: a test wants to know who did it.
  response.reinforcements=()=>{}
  if(!traffic)for(const car of [...arena.cars])arena.remove(car)
  const boss=arena.boss=createBoss(arena,player)
  arena.systems=[boss]
  arena.listeners=[boss]
  player.eye.set(x,y,z)
  player.velocity.set(0,0,0)
  const run={
    arena,player,response,boss,events,
    // Fixed stars, as the switches of the sandbox would do it.
    stars(n){
      arena.rules={stars:n}
      response.level=n
      response.points=[0,1,205,430,745,1130,1650,3000][n]
      response.coolAt=Infinity
      response.lastKnown.copy(player.eye)
      response.seenAt=arena.time
    },
    step(seconds,each){
      for(let i=Math.round(seconds/dt);i>0;i--){
        if(safe)response.hp=100
        arena.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
        if(each?.()===false)return false
      }
      return true
    },
    // Skips the way through the harbour: it stands at a place, ready to hunt, and its
    // barrels are cold until a test wants something else.
    ashore(x,z,yaw=0){
      boss.summon()
      boss.state='hunt'
      standAt(boss,x,z,yaw)
      boss.route.node=-1
      boss.planAt=0
      Object.assign(boss.guns,{mainAt:Infinity,salvoAt:Infinity,burstAt:Infinity})
      boss.stampAt=Infinity
      run.step(dt*2)
      return boss.model
    },
    until(done,seconds=60){
      let ok=false
      run.step(seconds,()=>{ok=!!done();return !ok})
      return ok
    },
    heard:name=>events.filter(e=>e.name===name)
  }
  if(level)run.stars(level)
  return run
}
export {vec,dt}
