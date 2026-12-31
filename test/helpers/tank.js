import {Arena} from '../../src/game/arena.js'
import {Player} from '../../src/game/player.js'
import {Response} from '../../src/game/response.js'
import {Physics,stepSize as dt} from '../../src/game/physics.js'
import {buildUnit} from '../../src/game/fleet.js'
import {vec,rot} from '../../src/game/common.js'
import {board,drive,look} from '../../src/game/pilot.js'

await Physics.ready()

const HP={tank:240,apc:160,patrol:75}

const clear=(arena,x,z,r)=>{for(const car of [...arena.cars])if(Math.hypot(car.p.x-x,car.p.z-z)<r)arena.remove(car)}

// Puts the hull down somewhere else, at rest. In a run without traffic nobody
// stands there: which car would be in the way changes with every new street.
export function place({arena,player,tank,traffic},x,z,yaw){
  if(!traffic)clear(arena,x,z,60)
  tank.p.set(x,tank.s.y*.5+.35,z)
  tank.q.copy(rot(0,yaw))
  tank.body.setTranslation(tank.p,true)
  tank.body.setRotation(tank.q,true)
  tank.body.setLinvel(vec(),true)
  tank.body.setAngvel(vec(),true)
  tank.v.set(0,0,0)
  arena.physics.sync()
  player.eye.copy(tank.p)
}

// An empty tank anywhere in the city, the player on foot beside it and a set of
// keys that are held down.
export function tankRun(t,{x=0,z=0,yaw=0,kind='tank',traffic=false}={}){
  const events=[],arena=new Arena('free',(name,p,size,dir,obj)=>{events.push({name,p,size,obj})}),player=new Player()
  t.after(()=>arena.dispose())
  const response=arena.response=new Response(arena,player)
  if(!traffic)clear(arena,x,z,120)
  const keys=new Set(),input={held:k=>keys.has(k),stickX:0,stickY:0,consumeFire:()=>keys.has('Fire')}
  const put=(kind,x,z,yaw,more)=>{
    const u=buildUnit(kind),hp=HP[kind]
    Object.assign(u,{military:true,hp,maxHp:hp,p:vec(x,u.s.y*.5+.02,z),q:rot(0,yaw),v:vec(),speed:0,age:0,fired:0,
      settle:0,settleAt:0,stopped:true,order:9},more)
    arena.objects.push(u)
    arena.physics.attach(u,true)
    return u
  }
  const tank=put(kind,x,z,yaw,{offDuty:true,dislodged:true,order:-1})
  arena.activate(tank)
  arena.garage=[{kind,name:'Battle tank',p:tank.p,obj:tank}]
  const run={
    arena,player,response,tank,keys,input,events,put,traffic,
    // On foot at `out` metres from the side of the hull.
    beside(out=1.2,side=1){
      player.eye.set(side*(tank.s.x*.5+out),.4,0).applyQuaternion(tank.q).add(tank.p)
      player.flying=false
    },
    face(yaw,pitch=0){player.yaw=yaw;player.pitch=pitch;player.orient()},
    // The point above, seen from the camera of the vehicle.
    aimAt(p){
      for(let i=0;i<6;i++){
        const from=run.view().eye,way=p.clone().sub(from).normalize()
        run.face(Math.atan2(-way.x,-way.z),Math.asin(way.y))
      }
    },
    view(age=1){
      const view=player.view({fov:72,quality:'high'})
      look(arena,player,view,age)
      return view
    },
    step(seconds,each){
      for(let i=Math.round(seconds/dt);i>0;i--){
        arena.step(dt,player.craft?drive(arena,player,input,dt):{origin:player.eye,dir:player.dir})
        if(player.craft)run.view(dt)
        each?.()
      }
    },
    start(){
      run.beside()
      run.face(yaw)
      if(!board(arena,player))throw Error('nobody got into the tank')
      // The first step moves the player from the ground to the seat.
      run.step(dt)
      return player.craft
    },
    seen:name=>events.filter(e=>e.name===name)
  }
  return run
}
