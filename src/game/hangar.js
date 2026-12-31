import {vec,rot,clamp,FORWARD,UP} from './common.js'
import {updateUnit} from './fleet.js'
import {buildAircraft,seatPilot} from './airframe.js'
import {inView} from './spawn-sight.js'
import {TAG} from './tracks.js'
import {gravity} from './physics.js'
import {advanceFlight,shapeOf} from './pilot-air-shots.js'
import {dropFlares} from './pilot-air-arms.js'
import {crash,plunge} from './sortie.js'
import {makeLessons} from './pilot-air-help.js'

// Helicopters and jets that wait for the player. They are ordinary vehicles without a
// crew: anybody can shoot them to pieces, and they burn and blow up like the rest. What
// the player fires from one, and whatever falls out of the sky without a pilot, is moved
// here too. The flying itself is in pilot-air.js.
const KINDS={helicopter:{name:'Helicopter',hp:125,half:1.85,span:3.2},jet:{name:'Fighter jet',hp:110,half:2.44,span:4.6}}
// Between the fountain and the bench. Nearer to the street the rotor would turn in a
// column of the railway, see viaduct-parts.js.
const PLAZA={kind:'helicopter',x:28,z:93.4,yaw:Math.PI*.5,paint:'captured'}
const AWAY=80,PAUSE=50      // metres to the player and seconds until a lost one is replaced
const MOVED=20              // further from its place than this it is gone
const FULL=65               // metres up to which one shows all its parts
const LOOK=.5,SCRAP=2.5      // seconds between two looks, and tonnes
const BUMP=5                // m/s of a jolt that ends the fall of a pilotless helicopter

const from=vec(),down=vec(0,-1,0),spot=vec(),lift=vec(),speed=vec()
// The roof of the hospital has a pad, and there is room on the plaza. All others are
// parked by the builders of the districts.
function standsOf(city){
  const list=(city.parked??[]).filter(a=>KINDS[a.kind]),pad=city.towers.find(b=>b.name==='NORTHBANK GENERAL')
  if(pad)list.push({kind:'helicopter',x:pad.x,z:pad.z,yaw:0,paint:'civil',roof:pad})
  if(city.towers.length)list.push(PLAZA)
  return list.map((a,i)=>({...a,order:-101-i,entry:null,lost:undefined,p:vec(a.x,a.roof?.top??0,a.z)}))
}
// The height of the floor where the wheels go, or null while something is in the way.
function floorOf(arena,{x,z,yaw,kind,roof}){
  const {span}=KINDS[kind]
  let height=null
  for(const [side,along] of [[0,0],[-1,-1],[1,-1],[-1,1],[1,1]]){
    from.set(side*span*.4,0,along*span).applyQuaternion(rot(0,yaw))
    from.set(from.x+x,roof?roof.top+9:9,from.z+z)
    const hit=arena.physics.ray(from,down,roof?14:12)
    if(!hit||hit.normal.y<.9||(roof?hit.obj!==roof:hit.obj?.kind!=='ground')||height!==null&&Math.abs(hit.p.y-height)>.3)return null
    height=Math.max(height??-Infinity,hit.p.y)
  }
  return height
}
// Whoever brings a new one sweeps away the splinters of the last.
function sweepUp(arena,{x,z},floor){
  for(const o of [...arena.rubble])
    if(o.mass<SCRAP&&Math.abs(o.p.x-x)<8&&Math.abs(o.p.z-z)<9&&Math.abs(o.p.y-floor)<4)arena.remove(o)
}
const whole=u=>!!u.body&&u.hp>0&&!u.wrecked&&!u.submerged&&!u.failing
const flightless=u=>!!u.rotorShed||u.blades?.length>0&&u.blades.length<4

export function createHangar(arena,player){
  if(!player)return null
  const stands=standsOf(arena.city),shots=[],flares=[],falling=[],lessons=makeLessons(arena,player)
  let next=0
  arena.garage??=[]
  function fill(stand){
    const floor=floorOf(arena,stand)
    if(floor===null)return false
    if(arena.rubble.size)sweepUp(arena,stand,floor)
    const {kind,x,z,yaw}=stand,{name,hp,half}=KINDS[kind],u=buildAircraft(kind,stand.paint)
    Object.assign(u,{military:true,offDuty:true,dislodged:true,stopped:true,hp,maxHp:hp,order:stand.order,p:vec(x,floor+half+.02,z),q:rot(0,yaw),
      v:vec(),speed:0,age:0,fired:0,settle:0,settleAt:0,route:null,crew:null})
    arena.objects.push(u)
    arena.physics.attach(u,true)
    // From here on it stands on its wheels like anything else, and sleeps.
    arena.activate(u)
    updateUnit(u,0,arena.time,FORWARD)
    stand.lost=undefined
    stand.entry={kind,name,p:u.p,obj:u}
    arena.garage.push(stand.entry)
    return true
  }
  function strike(entry){
    const i=arena.garage.indexOf(entry)
    if(i>=0)arena.garage.splice(i,1)
  }
  const unseen=(p,u=null)=>p.distanceToSquared(player.eye)>AWAY*AWAY&&!inView(arena,p,p.y+2,u)
  // Twice a second. Nobody sees one come or go.
  function tend(){
    for(const stand of stands){
      const {entry}=stand,u=entry?.obj,mine=u&&u===player.craft?.obj,ok=!!u&&whole(u)
      if(ok&&!mine)u.parts=u.p.distanceToSquared(player.eye)<FULL*FULL?u.full:u.distant
      if(entry&&!ok)strike(entry)
      if(mine||ok&&!flightless(u)&&Math.abs(u.p.x-stand.x)+Math.abs(u.p.z-stand.z)<MOVED){stand.lost=undefined;continue}
      stand.lost??=arena.time
      if(arena.time-stand.lost<PAUSE||!unseen(stand.p)||ok&&!unseen(u.p,u))continue
      if(ok){
        arena.remove(u)
        strike(entry)
      }
      stand.entry=null
      // Rubble may lie there for good. Try again after a while.
      if(!fill(stand))stand.lost=arena.time-PAUSE+8
    }
  }

  // --- Without a pilot ---------------------------------------------------
  function letGo(u){
    const {craft}=u
    u.driven=false
    u.mount=null
    u.fired=u.burner=0
    if(craft)craft.left=true
    seatPilot(u,false)
  }
  function wreckAt(u,p,dir){
    if(arena.response)arena.response.damage(u,p??u.p,Infinity,dir)
    else arena.remove(u)
  }
  function fall(u,spin){
    Object.assign(u,{failing:true,unpaid:!!arena.unpaid,failureAt:arena.time,spin,jolt:0})
    if(!falling.includes(u))falling.push(u)
  }
  // A helicopter loses its lift little by little and turns on the way down.
  function sink(u,dt){
    const {body}=u
    if(!body||u.submerged||u.wrecked)return true
    const age=arena.time-u.failureAt
    u.rotorPower=Math.exp(-age*.3)
    speed.copy(body.linvel())
    const jolt=speed.y-u.jolt
    u.jolt=speed.y
    if(age>.2&&jolt>BUMP){
      u.failing=false
      wreckAt(u,u.p.clone(),down)
      return true
    }
    if(body.isSleeping()||age>25){
      u.failing=false
      u.rotorPower=0
      updateUnit(u,dt,arena.time,FORWARD)
      return true
    }
    body.applyImpulse(lift.copy(UP).applyQuaternion(u.q).multiplyScalar(gravity*u.mass*.9*u.rotorPower**2*dt),true)
    updateUnit(u,dt,arena.time,FORWARD)
    return false
  }
  function advanceFalls(dt){
    for(let i=falling.length-1;i>=0;i--){
      const u=falling[i]
      if(u.kind==='helicopter'?sink(u,dt):!u.body||u.crashed||!arena.response||plunge(arena.response,u,dt))falling.splice(i,1)
      else if(u.crashed)falling.splice(i,1)
    }
  }

  for(const stand of stands)fill(stand)
  return {
    name:'hangar',stands,shots,flares,falling,
    step(dt){
      if(shots.length||flares.length)advanceFlight(arena,this,dt)
      if(falling.length)advanceFalls(dt)
      lessons.step(dt)
      if(arena.time<next)return
      next=arena.time+LOOK
      tend()
      lessons.look(stands)
    },
    // The player jumped out in mid-air.
    abandon({obj:u}){
      letGo(u)
      fall(u,.5)
      lessons.out(KINDS[u.kind==='helicopter'?'helicopter':'jet'].name,false)
    },
    // Shot down, or flown into something: see crash() in pilot-air-jet.js.
    doom(u,p,dir){
      const s=u.craft?.flight
      letGo(u)
      if(player.gliding)lessons.out(KINDS[u.kind==='helicopter'?'helicopter':'jet'].name,true)
      if(u.kind==='helicopter')return wreckAt(u,p,dir)
      u.hp=Math.max(1,u.hp)
      if(s?.ground!==false&&!s?.wall)return wreckAt(u,p,dir)
      u.v.copy(u.craft.v)
      fall(u,(u.stick.roll<0?-1:1)*2.1)
      if((s.wall||s.sea)&&arena.response)crash(arena.response,u,s.wall,s.sea)
    },
    action(key,who){
      if(key!=='KeyF'||!who.craft?.wings)return false
      dropFlares(arena,who,who.craft)
      return true
    },
    draw(scene,view){
      if(!shots.length)return
      const {eye,moving,tracks}=scene,behind=view.resetMotion?0:(clamp(view.alpha??1,0,1)-1)/60
      for(const shot of shots){
        spot.copy(shot.p).addScaledVector(shot.v,behind)
        if(scene.visible(spot.x-eye.x,spot.y-eye.y,spot.z-eye.z,2))moving.parts(shapeOf(shot),spot,shot.q,tracks.follow(shot,spot,shot.q)*TAG)
      }
    },
    event:kind=>lessons.heard(kind),
    hud:()=>lessons.card(),
    marks(add){
      const lock=player.craft?.lock
      if(lock?.ready>=1&&lock.obj.p)add(lock.obj.p,'Locked','warn')
      lessons.marks(add)
    },
    dispose(){shots.length=flares.length=falling.length=0}
  }
}
