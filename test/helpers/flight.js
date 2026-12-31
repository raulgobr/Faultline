import {Arena} from '../../src/game/arena.js'
import {Player} from '../../src/game/player.js'
import {Response} from '../../src/game/response.js'
import {Physics,stepSize as dt} from '../../src/game/physics.js'
import {createHangar} from '../../src/game/hangar.js'
import {vec,rot} from '../../src/game/common.js'
import {board,drive,look} from '../../src/game/pilot.js'

await Physics.ready()

// The city with its hangar, the player on foot beside one of the aircraft and a set of
// keys that are held down. `parked` are more places, like those of the districts.
export function flightRun(t,{parked=[],traffic=false,systems=true,areas=false}={}){
  const events=[],arena=new Arena('free',(name,p,size,dir,obj)=>{events.push({name,p,size,dir,obj})},false,{areas}),player=new Player()
  t.after(()=>arena.dispose())
  const response=arena.response=new Response(arena,player)
  if(!traffic)for(const car of [...arena.cars])arena.remove(car)
  // The compact flight range has a roof and a ground pad. Runs with real
  // districts use only their own stands, as in the portable game.
  const roof=arena.city.towers.find(b=>b.name==='NORTHBANK GENERAL')
  const pads=areas?arena.city.parked:[
    {kind:'helicopter',x:roof.x,z:roof.z,yaw:0,paint:'civil',roof},
    {kind:'helicopter',x:28,z:93.4,yaw:Math.PI*.5,paint:'captured'}
  ]
  arena.city.parked=[...pads,...parked]
  const hangar=createHangar(arena,player)
  arena.hangar=hangar
  if(systems)arena.systems=[hangar]
  const keys=new Set(),input={held:k=>keys.has(k),stickX:0,stickY:0,consumeFire:()=>keys.has('Fire')}
  const run={
    arena,player,response,hangar,events,keys,input,
    find:(kind,at=null)=>hangar.stands.find(s=>s.kind===kind&&(!at||Math.hypot(s.x-at[0],s.z-at[1])<3))?.entry?.obj??null,
    face(yaw,pitch=0){player.yaw=yaw;player.pitch=pitch;player.orient()},
    hold(...list){keys.clear();for(const k of list)keys.add(k)},
    // On foot beside the machine and in through the door.
    sit(u){
      player.eye.set(u.s.x*.5+1.2,.2,0).applyQuaternion(u.q).add(u.p)
      player.flying=false
      if(!board(arena,player))throw Error('nobody got into the aircraft')
      return player.craft
    },
    // Puts it into the air at full life, on its way.
    launch(u,p,yaw,speed=0,climb=0){
      const craft=run.sit(u),s=craft.flight
      run.face(yaw,Math.atan2(climb,Math.max(1,speed)))
      u.p.copy(p)
      u.q.copy(rot(0,yaw))
      u.body.setTranslation(u.p,true)
      u.body.setRotation(u.q,true)
      const v=vec(-Math.sin(yaw)*speed,climb,-Math.cos(yaw)*speed)
      if(craft.wings==='jet'){
        Object.assign(s,{ground:false,power:1,speed:v.length(),yaw,out:0,started:true})
        u.v.copy(v)
      }else{
        Object.assign(s,{down:false,power:1,started:true})
        u.body.setLinvel(v,true)
      }
      craft.v.copy(v)
      player.eye.copy(u.p)
      craft.eye.copy(u.p)
      arena.physics.sync()
      return craft
    },
    view(age=1){
      const view=player.view({fov:72,quality:'high'})
      if(player.craft)look(arena,player,view,age)
      return view
    },
    step(seconds,each){
      for(let i=Math.round(seconds/dt);i>0;i--){
        const order=player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir}
        if(!player.craft)player.move(dt,input,arena)
        arena.step(dt,order)
        if(player.craft)run.view(dt)
        if(each?.()===false)return false
      }
      return true
    },
    seen:name=>events.filter(e=>e.name===name)
  }
  return run
}
