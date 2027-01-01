import {vec,clamp} from './common.js'
import {WATER,groundAt} from './world.js'
import {RESERVOIR} from './terrain.js'
import {cellOf,inArea} from './reservoir-field.js'
import {Floats} from './flood-float.js'
import {Swimmers} from './flood-people.js'
import {Bather} from './flood-player.js'
import {Breach as Damage} from './flood-damage.js'

// What the water of the valley does to cars, people, boats and the player. The parts
// of the harbour flood do the work. They ask for the water in the same words, so this
// is a flood as they know it, over the levels of the reservoir.
const REACH=420                 // metres from the middle of the lake or of the valley
const FALLS=1.6,RISES=5         // m/s that a boat in the channel follows the water
const TOWED=150                 // seconds until the last car is towed away
const STROKE=.9                 // seconds between two strokes of the player
const TOSSED=1.3                // seconds within which the front throws a car over
const flow=vec(),spin=vec()

// The front as the parts of the harbour flood ask for it. In the fields of Goldfield,
// where the houses are, it comes from the west.
class Course{
  constructor(waters){
    Object.assign(this,{waters,front:null,start:0,dx:1,dz:0,towers:[]})
  }
  arrival(x,z){
    const {front}=this
    return front&&inArea(x,z)?this.start+(front.mixed(front.crest,x,z)>groundAt(x,z)+.3?front.mixed(front.arrival,x,z):1e6):-1e6
  }
  strength(x,z){return this.front&&inArea(x,z)?clamp((this.front.mixed(this.front.crest,x,z)-Math.max(groundAt(x,z),WATER))/6,0,1.2):0}
  heading(x,z,out){
    if(!this.front)return out.set(0,0,1)
    const n=cellOf(x,z)
    return out.set(this.front.wayX[n],0,this.front.wayZ[n])
  }
  along(){return 0}
  ashore(){return 1}
  inside(){return false}
}

export class Waters{
  constructor(reservoir){
    Object.assign(this,{reservoir,arena:reservoir.arena,player:reservoir.player,water:reservoir.field})
    this.active=false
    this.phase='wave'
    this.time=0
    this.ebb=Infinity
    this.field=new Course(this)
    this.origin=vec(RESERVOIR.x,0,RESERVOIR.z)
    this.floats=new Floats(this)
    this.swimmers=new Swimmers(this)
    this.bather=new Bather(this)
    this.damage=new Damage(this)
    this.boats=[]
    this.busy=this.swims=false
    this.strokeAt=0
  }
  levelAt(x,z){return this.water.levelAt(x,z)}
  depthAt(x,z){return this.water.depthAt(x,z)}
  flowAt(x,z,out){return this.water.flowAt(x,z,out)}
  current(x,z,out){return this.water.flowAt(x,z,out)}
  carries(o){return this.busy&&o.unpaid!==false&&o!==this.arena.physics.driven}
  begin(){
    this.busy=this.active=true
    this.field.front=this.water.front
    this.field.start=this.time
    this.damage.begin()
    this.floats.begin()
    this.swimmers.begin()
  }
  end(){
    if(!this.busy)return
    this.busy=this.active=false
    this.floats.end(TOWED)
    this.swimmers.end()
    this.damage.end()
    for(const boat of this.boats)if(!boat.gone)boat.raise=0
    this.boats.length=0
  }

  step(dt){
    const eye=this.arena.viewer
    this.time+=dt
    if(this.busy){
      this.floats.step(dt)
      this.swimmers.step(dt)
      this.damage.step(dt)
      this.toss()
      this.lift(dt)
    }else this.floats.tow.step(dt)
    this.bather.wet=0
    if(!eye||!inArea(eye.x,eye.z))return
    this.bather.step(dt)
    this.bathe(eye)
    if(!this.busy)this.lake(dt,eye)
  }
  // Into the water with a splash, and a ripple at every stroke.
  bathe(eye){
    const {arena,player,bather}=this,was=this.swims
    this.swims=bather.wet>.5&&!player.flying
    if(!this.swims||was&&(arena.time<this.strokeAt||Math.hypot(player.velocity.x,player.velocity.z)<1))return
    this.strokeAt=arena.time+STROKE
    arena.emit('splash',vec(eye.x,this.levelAt(eye.x,eye.z),eye.z),was?.7:2.6)
  }
  // At rest: what was thrown into the lake floats, and nothing else is looked at.
  lake(dt,eye){
    if(Math.hypot(eye.x-RESERVOIR.x,eye.z-RESERVOIR.z)>REACH)return
    const {floats,arena}=this
    floats.clock++
    for(const o of arena.active)if(o.body&&!o.rubble&&!o.resting&&o!==arena.held&&inArea(o.p.x,o.p.z))floats.push(o,dt,eye)
  }
  // The front itself turns cars over and takes them along; behind it they only swim.
  toss(){
    const {front}=this.field
    for(const o of this.arena.active){
      if(!(o.vehicle||o.military)||!o.body||o.tossed===front||!inArea(o.p.x,o.p.z))continue
      const since=front.since(o.p.x,o.p.z)
      if(since<.3||since>TOSSED||this.field.strength(o.p.x,o.p.z)<.22)continue
      o.tossed=front
      front.flowAt(o.p.x,o.p.z,flow)
      const k=(.5+(o.serial??o.p.x)*.37%.5)/(1+Math.max(0,o.mass-3)*.12)
      spin.set(flow.z,0,-flow.x).multiplyScalar(.24*k)
      o.body.setLinvel({x:flow.x*k,y:3.4*k,z:flow.z*k},true)
      o.body.setAngvel(spin,true)
    }
  }
  // Boats in the channel rise with the wave and go where it goes.
  lift(dt){
    const {arena,water,boats}=this
    if(arena.flood?.active)return
    for(const boat of arena.boats??none){
      if(boat.gone||boat.broken||!inArea(boat.p.x,boat.p.z))continue
      const level=water.levelAt(boat.p.x,boat.p.z),goal=level===-Infinity?0:clamp(level-WATER,0,9),raise=boat.raise??0
      if(!goal&&!raise)continue
      if(!boats.includes(boat))boats.push(boat)
      boat.raise=raise+clamp(goal-raise,-FALLS*dt,RISES*dt)
      if(!boat.free||!boat.helm)continue
      water.flowAt(boat.p.x,boat.p.z,flow)
      boat.drift.x+=flow.x*.8*dt
      boat.drift.z+=flow.z*.8*dt
      boat.unpaid=arena.physics.driven!==boat
    }
  }
  dispose(){
    this.floats.dispose()
    this.swimmers.dispose()
    this.damage.dispose()
    this.boats.length=0
  }
}
const none=[]
