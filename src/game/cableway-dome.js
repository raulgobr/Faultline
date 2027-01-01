import {vec,quat,rot,clamp,MAT as M,part} from './common.js'
import {TAG} from './tracks.js'
import {STATIONS} from './cableway-line.js'
import {DRIVES} from './cableway-build.js'
import {OBSERVATORY,SPRING,domeParts,scopeParts} from './cableway-summit.js'
import {shaped} from './cableway-shapes.js'

// What turns on the mountain: the dome of the observatory, which opens at night and
// follows its telescope across the sky, and the wheels of the haul ropes. From far away
// the dome is an ordinary part of its building, set down as it stands at that moment.
const OPEN=1.34,SHUTS=.16,TURN=.085         // radians, radians a second
const REST=26                               // seconds on one star
const NEAR=420,BACK=470,WHEELS=170          // metres
const at=vec(),way=quat()
const shell=[shaped('cableDome',0xe9e9e3)],shutter=[shaped('cableShutter',0xe9e9e3)]
const yoke=[shaped('cableYoke',0x3f6f8c)],tube=[shaped('cableTube',0x3f6f8c)],wheel=[shaped('cableSheave',0x8f2a22)]
const lamp=[part(0,-1.4,0,.5,.1,.5,0xff5a3a,M.GLOW)]

export class Summit{
  constructor(line){
    this.line=line
    const s=line.arena.structures?.list.find(a=>a.name===OBSERVATORY)??null
    this.building=s
    this.dome=s?.ids.get('dome')??null
    this.pier=s?.ids.get('pier')??null
    this.yaw=0
    this.goal=0
    this.open=0
    this.up=.84
    this.aim=.84
    this.next=0
    this.live=false
    // Houses with lamps that burn from dusk to dawn.
    this.houses=line.arena.structures?.list.filter(a=>a.def.lamps)??[]
    this.lit=false
    this.wheels=DRIVES.map(({station,side,p})=>{
      const a=STATIONS.find(b=>b.id===station)
      return {track:side,station:a,p:p.clone().applyQuaternion(rot(0,a.yaw)).add(vec(a.x,a.y,a.z)),yaw:a.yaw,
        holder:line.arena.structures?.list.find(b=>Math.hypot(b.p.x-a.x,b.p.z-a.z)<1)?.ids.get('drive'+(side<0?'l':'r'))??null}
    })
  }
  // Several times a second.
  watch(eye,night){
    this.lights(night&&this.line.halt!=='power')
    const {dome,building}=this
    if(!dome?.standing)return
    const d=eye?eye.distanceTo(building.p):Infinity,live=d<(this.live?BACK:NEAR)&&(night||this.open>0)
    this.night=night
    if(live===this.live)return
    this.live=live
    // Back among the parts that do not move, or out of them.
    dome.apart=live
    if(this.pier)this.pier.apart=live
    if(!live)this.set()
    building.revision++
  }
  lights(on){
    if(on===this.lit)return
    this.lit=on
    for(const s of this.houses){
      for(const m of s.members){
        const lamps=s.def.lamps[m.id]
        if(!lamps||!m.standing)continue
        m.day??=m.parts
        m.parts=on?[...m.day,...lamps]:m.day
      }
      s.revision++
    }
  }
  set(){
    if(!this.live&&!this.night)this.open=0
    this.dome.parts=domeParts(this.yaw,this.open)
    if(this.pier?.standing)this.pier.parts=scopeParts(this.yaw,this.up)
  }
  step(dt){
    if(!this.live||!this.dome.standing)return
    const {arena}=this.line,most=SHUTS*dt,turn=TURN*dt
    this.open+=clamp((this.night?OPEN:0)-this.open,-most,most)
    if(this.night&&arena.time>this.next&&this.yaw===this.goal){
      this.next=arena.time+REST
      this.goal=clamp(this.yaw+(arena.random()-.5)*2.6,-2.6,2.6)
      this.aim=.55+arena.random()*.55
    }
    this.yaw+=clamp(this.goal-this.yaw,-turn,turn)
    this.up+=clamp(this.aim-this.up,-turn*.5,turn*.5)
  }
  draw(scene,cast){
    const {eye}=scene,{building,dome,pier}=this
    if(this.live&&dome.standing){
      at.set(0,SPRING,0).applyQuaternion(building.q).add(building.p)
      const dx=at.x-eye.x,dy=at.y-eye.y,dz=at.z-eye.z,seen=scene.visible(dx,dy,dz,9),into=scene.closeTo(dx*dx+dy*dy+dz*dz,6)?scene.moving.close:scene.moving
      const turned=rot(0,this.yaw).premultiply(building.q)
      if(seen)into.place(scene.model(shell),at,turned,scene.tracks.follow(shell,at,turned)*TAG)
      way.copy(turned).multiply(rot(this.open,0))
      if(seen)into.place(scene.model(shutter),at,way,0)
      if(cast)scene.shadowObjects.place(scene.model(shell),at,turned)
      if(seen&&this.open>.02&&pier?.standing){
        at.y+=.3
        into.place(scene.model(yoke),at,turned,0)
        into.place(scene.model(lamp),at,turned,0)
        way.copy(turned).multiply(rot(this.up,0))
        into.place(scene.model(tube),at,way,0)
      }
    }
    for(let i=0;i<this.wheels.length;i++)this.spin(this.wheels[i],scene)
  }
  spin(w,scene){
    const {eye}=scene,dx=w.p.x-eye.x,dy=w.p.y-eye.y,dz=w.p.z-eye.z,d2=dx*dx+dy*dy+dz*dz
    if(d2>WHEELS*WHEELS||w.holder&&!w.holder.standing||!scene.visible(dx,dy,dz,1.5))return
    const cabin=this.line.cabins[w.track<0?0:1]
    way.copy(rot(0,w.yaw)).multiply(rot(-cabin.way/1.25,0))
    const into=scene.closeTo(d2,1.4)?scene.moving.close:scene.moving
    into.place(scene.model(wheel),w.p,way,0)
  }
}
