import {Arena} from '../../src/game/arena.js'
import {Crowd} from '../../src/game/crowd.js'
import {DUTY} from '../../src/game/soldier-duty.js'
import {FORWARD,ID,vec} from '../../src/game/common.js'
import {Physics,stepSize as dt} from '../../src/game/physics.js'
import {Response} from '../../src/game/response.js'
import {Score} from '../../src/game/score.js'

await Physics.ready()
export {dt,DUTY}

// Ground, a few buildings and standing cars, five stars and real sight lines.
// Nothing drives here unless a test asks for a unit to be deployed.
export function armyScene(t,{eye=vec(0,1.67,0),towers=[],cars=[]}={}){
  const physics=new Physics(),events=[]
  t.after(()=>physics.dispose())
  const player={eye:eye.clone(),dir:FORWARD.clone(),velocity:vec(),yaw:0,vanished:false}
  const city={towers:towers.map(([x,z,w,d,top=30],index)=>({kind:'tower',x,z,w,d,top,rows:[{f:0,tiles:[]}],index,base:.22,
    nx:Math.round(w/5.2),nz:Math.round(d/5.2),dx:w/Math.round(w/5.2),dz:d/Math.round(d/5.2),levels:7})),props:[],fixed:[]}
  const parked=cars.map(([x,z,along='z'])=>({kind:'van',vehicle:true,p:vec(x,1.1,z),s:vec(2.1,2.2,5),
    q:along==='x'?ID.clone().set(0,Math.SQRT1_2,0,Math.SQRT1_2):ID.clone(),axis:along==='x'?1:0,sign:1,speed:0,velocity:0,active:false}))
  for(const b of city.towers)physics.solid(vec(b.x,b.top*.5,b.z),vec(b.w,b.top,b.d),b)
  for(const c of parked)physics.solid(c.p,c.s,c,c.q)
  const arena=Object.assign(Object.create(Arena.prototype),{
    physics,objects:[],active:new Set(),rubble:new Set(),ruins:[],cars:parked,falling:[],revision:0,projectiles:[],
    city,fx:{fires:[]},time:0,score:new Score(),
    // What an explosion does to the city is not the matter here.
    blast(){},
    emit(kind,p,size,dir){events.push({kind,p,size,dir:dir?.clone?.()})}
  })
  const r=arena.response=new Response(arena,player)
  Object.assign(r,{level:5,points:1200,coolAt:1e9,advance:1e9,dispatch:1e9})
  const c=arena.crowd=new Crowd(arena)
  while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  physics.step()
  function run(seconds,each){
    for(let i=Math.round(seconds/dt);i>0;i--){
      arena.time+=dt
      r.hp=100
      r.step(dt)
      physics.step()
      c.step(dt,player.eye,player)
      each?.(c.time)
    }
  }
  // A truck that already stands where it wants to be.
  function truck(x,z){
    const u=r.deploy('truck',player.eye)
    u.stopped=true
    u.speed=0
    u.v.set(0,0,0)
    u.p.set(x,u.s.y*.5+.02,z)
    u.q.identity()
    if(u.route)u.route.staged=1e9
    u.body.setTranslation(u.p,true)
    u.body.setNextKinematicTranslation(u.p)
    physics.step()
    return u
  }
  const of=duty=>(c.army?.men||[]).filter(a=>!a.dead&&a.soldier.duty===duty)
  return {arena,r,c,player,events,run,truck,of,get army(){return c.army}}
}
// Is this point inside a building or a standing car?
export const inside=(arena,p,margin=0)=>arena.city.towers.some(b=>Math.abs(p.x-b.x)<b.w*.5+margin&&Math.abs(p.z-b.z)<b.d*.5+margin)||
  arena.cars.some(c=>{
    const long=c.axis===1,w=(long?c.s.z:c.s.x)*.5,d=(long?c.s.x:c.s.z)*.5
    return Math.abs(p.x-c.p.x)<w+margin&&Math.abs(p.z-c.p.z)<d+margin
  })
