import {H,vec,clamp} from './common.js'
import {gravity} from './gravity.js'
import {pavement} from './crowd-routing.js'
import {inView} from './spawn-sight.js'

// People and the wave. They run when it comes, the water lifts whoever it
// catches, they swim to the nearest wall and climb in at the first storey that
// is dry, and come out again when the street is. It is an action film: nobody
// drowns.
const NEAR=100            // metres from the viewer within which somebody is seen to swim
const HEAD=1.36           // how far the feet of somebody who swims hang below the surface
const LIFTS=1.05          // metres of water that take somebody off their feet
const STROKE=1.5,CLIMB=2.6
const RUN=15              // seconds before the front that people start to run
const SPAN=12             // everybody is looked at once in so many steps
const FALL=.75            // share of gravity that two steps of falling take on average
const flow=vec(),threat=vec()

export class Swimmers{
  constructor(flood){
    this.flood=flood
    this.arena=flood.arena
    this.list=[]
    this.clock=0
  }
  begin(){this.clock=0}
  // Whoever is still in the water has ground under their feet by now.
  end(){
    for(const {a} of this.list)a.due=0
    this.list.length=0
  }
  dispose(){this.list.length=0}

  step(dt){
    const {crowd}=this.arena
    if(!crowd?.people?.length)return
    this.clock++
    this.look(crowd)
    // Each of them every other step.
    for(let i=this.list.length-1;i>=0;i--)if((i+this.clock&1)===0&&!this.swim(crowd,this.list[i],dt*2))this.list.splice(i,1)
  }
  look(crowd){
    const {flood,arena}=this,{people}=crowd,eye=arena.viewer??flood.origin,{field,time}=flood
    let looks=2
    for(let i=people.length-1-this.clock%SPAN;i>=0;i-=SPAN){
      const a=people[i]
      if(!a||a.dead||a.indoor||a.ragdoll||a.carried||a.airborne)continue
      const {p}=a,level=flood.levelAt(p.x,p.z)
      if(level-p.y<LIFTS){
        const due=field.arrival(p.x,p.z)-time
        if(due>0&&due<RUN&&a.role==='civilian'&&!(a.panic>3))crowd.alarm(a,threat.set(p.x-field.dx*40,1,p.z-field.dz*40))
        continue
      }
      const x=p.x-eye.x,z=p.z-eye.z
      // Out of sight they have been inside for a while.
      if(x*x+z*z>NEAR*NEAR&&crowd.canRecycle(a)&&a.role==='civilian'){
        if(x*x+z*z>NEAR*NEAR*4||looks-->0&&!inView(arena,p,p.y+1))crowd.sleep.shelter(i)
        continue
      }
      this.enter(a)
    }
  }
  enter(a){
    if(a.panic<8)a.panic=8
    a.airborne=true
    a.landing=null
    this.list.push({a,since:this.flood.time,tower:null,sill:0,up:false})
  }
  // False once somebody is out of the water.
  swim(crowd,s,dt){
    const {flood}=this,{a}=s,{p,v}=a
    if(a.dead||a.ragdoll||a.indoor||a.carried||a.cells.length===0&&crowd.people.indexOf(a)<0)return false
    const level=flood.levelAt(p.x,p.z)
    if(!s.up&&level-pavement(p.x,p.z,this.arena.craters)<LIFTS*.8){
      v.y=Math.min(v.y,0)
      a.airborne=true
      return false
    }
    // They fall freely between two strokes, see move() in crowd-sim.js, so the
    // speeds set here make up for gravity.
    a.airborne=true
    a.due=0
    flood.current(p.x,p.z,flow)
    if(!s.tower&&flood.time>s.since+1.2+a.trait*3)this.seek(s)
    if(s.tower)return this.ashore(crowd,s,level,dt)
    this.drift(a,flow.x*.9,flow.z*.9,level,dt)
    return true
  }
  drift(a,x,z,level,dt){
    const {v,p}=a,share=1-Math.exp(-2.4*dt)
    v.x+=(x-v.x)*share
    v.z+=(z-v.z)*share
    const goal=level-HEAD+.07*Math.sin(this.flood.time*2.6+a.id)
    v.y=clamp((goal-p.y)*4,-2.4,7)+FALL*gravity*dt
    if(v.x*v.x+v.z*v.z>.2)a.face.set(v.x,0,v.z).normalize()
  }
  // The nearest house that still stands, rather downstream.
  seek(s){
    const {p}=s.a
    let best=Infinity
    for(const b of this.arena.city.towers){
      if(!b.rows.length)continue
      const x=p.x-clamp(p.x,b.x-b.w*.5,b.x+b.w*.5),z=p.z-clamp(p.z,b.z-b.d*.5,b.z+b.d*.5)
      const d=Math.hypot(x,z)+(x*flow.x+z*flow.z>0?6:0)
      if(d>=best||d>45)continue
      best=d
      s.tower=b
    }
    s.since=this.flood.time
  }
  ashore(crowd,s,level,dt){
    const {a,tower:b}=s,{p,v}=a
    if(!b.rows.length){s.tower=null;s.up=false;return true}
    const x=clamp(p.x,b.x-b.w*.5,b.x+b.w*.5)-p.x,z=clamp(p.z,b.z-b.d*.5,b.z+b.d*.5)-p.z,d=Math.hypot(x,z)||1
    if(d>.85&&!s.up){
      this.drift(a,flow.x*.5+x/d*STROKE*1.6,flow.z*.5+z/d*STROKE*1.6,level,dt)
      return true
    }
    if(!s.up){
      s.up=true
      s.sill=Math.min(b.top??Infinity,b.base+H*Math.max(1,Math.ceil((level+.9-b.base)/H)))-.5
    }
    // Hand over hand up the wall, then in at the window.
    v.set(x/d*.4,CLIMB+FALL*gravity*dt,z/d*.4)
    a.face.set(x/d,0,z/d)
    if(p.y<s.sill)return true
    if(a.role!=='civilian'||!crowd.canRecycle){s.up=false;s.tower=null;s.since=this.flood.time+20;return true}
    crowd.sleep.shelter(crowd.people.indexOf(a))
    return false
  }
}
