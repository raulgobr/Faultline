import {vec,clamp} from './common.js'
import {WATER,onLand} from './world.js'
import {pavement} from './crowd-routing.js'
import {castOff} from './boat-crew.js'

// Boats on the flood. All of them rise and fall with the sea. Small ones break
// their ropes when the wave comes and go where the water goes, also through the
// streets, and so does the one that the player steers. Houses are their shores
// then. When the water has gone they lie where it left them.
const SMALL={motorboat:.72,launch:1.35,tug:1.9}   // keel below the water line
const REACH=300           // metres from the viewer within which ropes break
const RISES=9,FALLS=3     // m/s that a hull follows the surface
const HEELS=.2            // radians that a hull leans on dry ground
const KNOCK=5             // steps between two looks at what stands in the way
const flow=vec(),none=[]
const UPROOTS=new Set(['lamp','tree','signal','sign','bin','hydrant','meter','newsbox','mailbox','bench','kiosk','vendor','phone'])

export class Afloat{
  constructor(flood){
    this.flood=flood
    this.arena=flood.arena
    // Houses as [x, z, half length, half depth, cos, sin], see shoreOf() in
    // boat-contact.js. `ashore` holds the boats that lie on dry land.
    this.walls=null
    this.ashore=[]
    this.clock=0
  }
  begin(){this.clock=0}
  end(){
    for(const boat of this.arena.boats??none){
      boat.unpaid=false
      if(!boat.aground)boat.raise=0
    }
  }
  dispose(){
    this.walls=null
    this.ashore.length=0
  }
  reopen(){this.walls=null}
  // What stops this hull, or null for the shore as it always was.
  banks(boat){
    if(!boat.aground&&!boat.inland)return null
    return this.walls??=this.arena.city.towers.filter(b=>b.rows.length).map(b=>[b.x,b.z,b.w*.5,b.d*.5,1,0])
  }

  step(dt){
    const {arena,flood}=this,{boats}=arena
    this.clock++
    if(!boats?.length)return
    for(let i=0;i<boats.length;i++){
      const boat=boats[i]
      if(!boat.gone&&!boat.broken)this.carry(boat,dt)
    }
    // Rafts and swimmers of the harbour, which are put back on its old level
    // before every step.
    for(const o of arena.flotsam??none)if(!o.waiting)o.p.y+=flood.levelAt(o.p.x,o.p.z)-WATER
    this.hold()
  }
  carry(boat,dt){
    const {flood}=this,{p}=boat,keel=SMALL[boat.craft],level=flood.levelAt(p.x,p.z)
    if(!boat.free&&keel&&level>WATER+1&&flood.phase!=='draining'&&this.breaksLoose(boat))castOff(this.arena,boat)
    const over=boat.free&&onLand(p.x,p.z,-boat.s.x*.5-1.6)
    // Over the quays while there is water enough, and never back in one jump.
    boat.inland=!!over&&(boat.inland||keel!==undefined&&level>keel)||!!(boat.free&&keel&&level>keel)
    let goal=level
    if(boat.inland&&onLand(p.x,p.z)){
      const ground=pavement(p.x,p.z,this.arena.craters)
      if(level-ground<(keel??2)){
        goal=ground+(keel??2)
        this.strand(boat)
      }else if(boat.aground)this.refloat(boat)
    }else if(over&&!boat.aground&&level<(keel??2))this.slipOff(boat,dt)
    boat.raise=(boat.raise??0)+clamp(goal-WATER-(boat.raise??0),-FALLS*dt,RISES*dt)
    if(boat.aground)return void(boat.list+=(boat.leans-boat.list)*Math.min(1,dt*1.4))
    if(!boat.free||!boat.helm)return
    flood.flowAt(p.x,p.z,flow)
    // What it runs into on its own way is nobody's doing.
    boat.unpaid=this.arena.physics.driven!==boat
    boat.drift.x+=flow.x*.85*dt
    boat.drift.z+=flow.z*.85*dt
    boat.helm.still=0
    // The current turns the keel along itself.
    const rate=Math.hypot(flow.x,flow.z)
    if(rate>.4)boat.helm.turn+=clamp((-flow.z*Math.cos(boat.yaw)-flow.x*Math.sin(boat.yaw))/rate,-1,1)*rate*.05*dt
    if(boat.inland&&(this.clock+boat.index)%KNOCK===0)this.knock(boat)
  }
  // Only what lies in port. Whoever is out at sea rides over it.
  breaksLoose(boat){
    const eye=this.arena.viewer??this.flood.origin,{p}=boat
    return (boat.moored||onLand(p.x,p.z,-26))&&Math.hypot(p.x-eye.x,p.z-eye.z)<REACH
  }
  strand(boat){
    if(boat.aground)return
    boat.aground=true
    boat.leans=boat.index%2?HEELS:-HEELS
    this.ashore.push(boat)
    this.arena.emit('creak',boat.p.clone(),3,null,boat)
  }
  refloat(boat){
    boat.aground=false
    boat.leans=boat.list=0
    this.ashore.splice(this.ashore.indexOf(boat),1)
  }
  // Half over the quay when the water goes: it slides back into the harbour.
  slipOff(boat,dt){
    const {p,s}=boat,reach=s.x*.5+2
    for(const [x,z] of ways)if(!onLand(p.x+x*reach,p.z+z*reach,-1)){
      boat.drift.x+=x*3*dt
      boat.drift.z+=z*3*dt
      return
    }
  }
  // Lamps and small trees go over when a hull comes along.
  knock(boat){
    const {arena}=this,{p,s,v}=boat,reach=s.x*.5+.5
    for(const o of arena.objects){
      const x=o.p.x-p.x,z=o.p.z-p.z
      if(x>reach||x< -reach||z>reach||z< -reach||o.active||!UPROOTS.has(o.kind))continue
      const cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
      if(Math.abs(x*cos-z*sin)>s.x*.5+.3||Math.abs(x*sin+z*cos)>s.z*.5+.4)continue
      arena.activate(o)
      if(o.body){
        o.unpaid=true
        flow.set((flow.x+v.x)*.8,.6,(flow.z+v.z)*.8)
        o.body.setLinvel(flow,true)
      }
    }
  }
  // Nothing moves what lies on dry land, neither its engine nor a push.
  hold(){
    const {ashore}=this
    for(let i=ashore.length-1;i>=0;i--){
      const boat=ashore[i]
      if(boat.gone||!boat.body){ashore.splice(i,1);continue}
      boat.v.set(0,0,0)
      boat.push.set(0,0,0)
      boat.drift.set(0,0,0)
      if(!boat.helm)continue
      boat.helm.turn=boat.helm.run=boat.helm.slip=0
      boat.helm.still=9
    }
  }
}
const ways=[[1,0],[-1,0],[0,1],[0,-1]]
