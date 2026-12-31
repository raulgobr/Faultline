import {Arena} from '../../src/game/arena.js'
import {Crowd} from '../../src/game/crowd.js'
import {Physics,stepSize as dt} from '../../src/game/physics.js'
import {Player} from '../../src/game/player.js'
import {Response} from '../../src/game/response.js'
import {createDisasters} from '../../src/game/disasters.js'
import {seeded,vec} from '../../src/game/common.js'

// A whole city with a disaster in it, stepped the way the game does it.
export async function struckCity(t,{eye=vec(3,1.7,96),crowd=false}={}){
  await Physics.ready()
  const events=[],player=new Player()
  let arena=null
  arena=new Arena('free',(kind,p,size,dir,obj)=>{
    events.push({kind,p:p?.clone(),size,obj,time:arena?.time??0})
    arena?.crowd?.event(kind,p,size,dir,obj)
  })
  t.after(()=>arena.dispose())
  player.eye.copy(eye)
  player.flying=false
  if(crowd)arena.crowd=new Crowd(arena)
  const response=arena.response=new Response(arena,player)
  const disasters=arena.disasters=createDisasters(arena,player)
  arena.systems=[disasters]
  arena.listeners=[]
  const input={origin:player.eye,dir:player.dir,weapon:0,fire:false}
  const run=(seconds,each)=>{
    for(let i=Math.round(seconds/dt);i>0;i--){
      arena.step(dt,input)
      arena.crowd?.step(dt,player.eye,player)
      if(each?.())return true
    }
    return false
  }
  const heard=kind=>events.filter(e=>e.kind===kind)
  const free=()=>arena.score.total===0&&response.points===0&&Object.values(arena.score.counts).every(n=>!n)
  return {arena,player,response,disasters,events,heard,free,run}
}

// Just enough of a city to run the clockwork of a disaster in.
export function emptyCity(seed=7){
  const random=seeded(seed),events=[]
  const arena={time:0,random,range:(a,b)=>a+random()*(b-a),unpaid:false,viewer:vec(0,1.7,0),
    streetHeight:()=>0,city:{towers:[]},objects:[],cars:[],boats:[],bridges:[],falling:[],active:new Set(),changed:new Set(),
    emit:(kind,p,size,dir,obj)=>events.push({kind,obj,time:arena.time,unpaid:arena.unpaid})}
  const player={eye:arena.viewer,dir:vec(0,0,-1),velocity:vec(),traffic:null}
  arena.physics={move:(p,delta)=>p.add(delta)}
  arena.disasters=createDisasters(arena,player)
  const run=(seconds,each)=>{
    for(let i=Math.round(seconds/dt);i>0;i--){
      arena.time+=dt
      arena.disasters.step(dt)
      if(each?.())return true
    }
    return false
  }
  return {arena,player,disasters:arena.disasters,events,run}
}
