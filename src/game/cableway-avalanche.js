import {vec,quat,rot,clamp,MAT as M} from './common.js'
import {Batch} from './batches.js'
import {groundAt} from './world.js'
import {normalAt} from './terrain.js'
import {gravity} from './gravity.js'
import {blame} from './score.js'
import {SNOWFIELD,SUMMIT} from './cableway-summit.js'
import {shaped} from './cableway-shapes.js'

// The snow that hangs over the western edge of the summit. A blast, an earthquake or the
// pressure wave of the reactor breaks a block out of it, the others follow one after the
// other, and all of it runs down the gully to the edge of Highmoor. It is a crowd of
// bodies that slide on the land under their own weight, with the friction of snow and the
// drag that grows with their speed. They take trees along, strike what stands in their way,
// and lie as heaps in the end.
//   state   per body: 0 not there, 1 runs, 2 lies      speed   per body, m/s
//   front   the fastest body, for sounds and clouds    running how many are under way
export const RUNS=1,LIES=2
const MOST=96,EACH=9                        // bodies in all and from one block
const MU=.3,FLAT=.3,LOW=45,DRAG=.0034       // friction, more of it on the low ground, 1/m
const SPREADS=.28                           // seconds until the next block breaks
const STEEP=1.28                            // one plus the square of a slope that holds no snow
const HEARS=12                              // metres that a blast of no size reaches
const HEARD=900                             // metres within which somebody is told about it
const TRAIL=24,HEAPS=170                    // metres between two small heaps, and how many
const WHITE=0xeef3f7
const n=vec(),p=vec(),dir=vec(),q=quat(),tilt=quat(),UPWARD=vec(0,1,0)
const draft=new Batch()
const SIZES=[.62,.85,1.1].map(s=>[shaped('cableSnow',WHITE,{mat:M.PLAIN,sx:s,sy:s,sz:s})])

export class Avalanche{
  constructor(line){
    this.line=line
    this.building=line.arena.structures?.list.find(a=>a.name===SNOWFIELD.name)??null
    this.count=this.running=this.tick=0
    this.queue=[]                 // blocks that break next: {i,at}
    this.broken=new Set()
    this.state=new Uint8Array(MOST)
    for(const name of ['x','y','z','vx','vz','speed','size','seed','wait','way','slow'])this[name]=new Float32Array(MOST)
    this.heaps=[]                 // parts that lie for good
    this.front=-1
    this.next=0
    this.unpaid=false
    this.targets=null
    this.entry={list:null,shown:false,distance:0}
    this.fresh=false
  }
  // Several times a second: has somebody broken a block out of it?
  watch(){
    const {building}=this
    if(!building||this.broken.size===building.members.length)return
    building.members.forEach((m,i)=>{if(!m.standing&&!this.broken.has(i))this.release(i,0)})
  }
  blast(at,size){
    const {building}=this
    if(!building)return
    let best=-1,least=HEARS+size*1.5
    building.members.forEach((m,i)=>{const d=m.p.distanceTo(at);if(d<least&&!this.broken.has(i)){least=d;best=i}})
    if(best>=0)this.release(best,.1)
  }
  // An earthquake or a pressure wave.
  tremble(){if(this.building&&!this.broken.size)this.release(this.building.members.length>>1,.6)}
  release(i,wait){
    if(this.broken.has(i)||this.queue.some(a=>a.i===i))return
    const {arena,player}=this.line
    if(!this.broken.size&&!this.queue.length){
      this.unpaid=!!arena.unpaid
      const at=this.building.members[i].p
      if(player?.eye.distanceTo(at)<HEARD)arena.emit('notice',at.clone(),1,null,{text:'Avalanche',sub:'It runs down to Highmoor: get out of its way',tone:'warn'})
      this.targets=arena.structures.list.filter(s=>s!==this.building&&s.p.x>-260&&s.p.x<120&&s.p.z<-1500&&s.p.z>SUMMIT.z)
    }
    this.queue.push({i,at:arena.time+wait})
  }
  burst(i){
    const {arena}=this.line,m=this.building.members[i],{out}=SNOWFIELD
    this.broken.add(i)
    // Out over the western edge.
    dir.set(-Math.cos(SUMMIT.yaw),0,Math.sin(SUMMIT.yaw))
    blame(arena,this.unpaid,()=>{
      // It bursts into snow, and no solid piece of it is left.
      if(m.wreck)arena.structures.discard(m.wreck)
      else if(m.standing)arena.structures.dismount(m)
      arena.award?.(m.p,160,'structure')
    })
    arena.emit('avalanche',m.p.clone(),2,dir.clone())
    for(let k=0;k<EACH&&this.count<MOST;k++){
      const j=this.count++,random=()=>arena.random(),across=(random()-.5)*5
      this.state[j]=RUNS
      this.running++
      this.x[j]=m.p.x+dir.x*(out+random()*3)-dir.z*across
      this.z[j]=m.p.z+dir.z*(out+random()*3)+dir.x*across
      this.y[j]=groundAt(this.x[j],this.z[j])
      this.vx[j]=dir.x*(3+random()*3);this.vz[j]=dir.z*(3+random()*3)
      this.size[j]=random()
      this.seed[j]=random()*6.28
      this.wait[j]=random()*1.9
    }
    for(const k of [i-1,i+1])if(this.building.members[k])this.release(k,SPREADS)
  }
  step(dt){
    const {queue}=this
    if(!queue.length&&!this.running)return
    const {arena}=this.line
    for(let k=queue.length-1;k>=0;k--)if(arena.time>=queue[k].at)this.burst(queue.splice(k,1)[0].i)
    this.tick++
    let fastest=0
    this.front=-1
    for(let i=0;i<this.count;i++){
      if(this.state[i]!==RUNS)continue
      if(this.wait[i]>0){this.wait[i]-=dt;continue}
      this.flow(i,dt)
      if(this.speed[i]>fastest){fastest=this.speed[i];this.front=i}
    }
    // What they meet is looked up ten times a second.
    for(let i=this.tick%6;i<this.count;i+=6)if(this.state[i]===RUNS&&this.wait[i]<=0)this.meet(i)
    if(this.front>=0&&arena.time>this.next){
      this.next=arena.time+.7
      arena.emit('avalanche',this.at(this.front).clone(),1+fastest*.08)
    }
  }
  at(i){return p.set(this.x[i],this.y[i],this.z[i])}
  flow(i,dt){
    const {x,y,z,vx,vz,seed}=this
    normalAt(x[i],z[i],n)
    const hx=-n.x/n.y,hz=-n.z/n.y,steep=1+hx*hx+hz*hz
    let u=vx[i],w=vz[i]
    const up=hx*u+hz*w,v=Math.sqrt(u*u+w*w+up*up),mu=MU+FLAT*clamp((LOW-y[i])/LOW,0,1)
    const drag=Math.min(1/dt,(mu*gravity/Math.sqrt(steep)+DRAG*v*v)/Math.max(.4,v)),weave=Math.sin(this.line.arena.time*.8+seed[i]*5)*.09
    u+=(-gravity*hx/steep-drag*u-w*weave)*dt
    w+=(-gravity*hz/steep-drag*w+u*weave)*dt
    // They keep each other at a distance, a few at a time.
    const j=(i+1+this.tick%11)%this.count
    if(j!==i&&this.state[j]){
      const dx=x[i]-x[j],dz=z[i]-z[j],d2=dx*dx+dz*dz
      if(d2<20&&d2>.01){const k=(20-d2)*.09/Math.sqrt(d2);u+=dx*k*dt*11;w+=dz*k*dt*11}
    }
    vx[i]=u;vz[i]=w
    x[i]+=u*dt;z[i]+=w*dt
    y[i]=groundAt(x[i],z[i])
    this.speed[i]=v
    this.way[i]+=v*dt
    if(this.way[i]>TRAIL*(1+.5*Math.sin(seed[i]))){this.way[i]=0;this.leave(i,.28+.2*this.size[i])}
    this.slow[i]=v<1.1&&steep<STEEP?this.slow[i]+dt:0
    if(this.slow[i]>.35)this.lie(i)
  }
  // Out of the snow a heap of its own stays behind.
  leave(i,s,lift=0){
    if(this.heaps.length>=HEAPS)return null
    const a=this.pose(i),h=s*(.8+.3*Math.sin(this.seed[i]*3))
    a.y+=lift
    this.heaps.push(shaped('cableSnow',WHITE,{at:a.clone(),q:q.clone(),mat:M.PLAIN,sx:s*1.15,sy:h,sz:s*1.2}))
    this.fresh=true
    return h
  }
  lie(i){
    this.state[i]=LIES
    this.speed[i]=0
    this.running--
    let under=0
    for(let j=0;j<this.count;j++)if(j!==i&&this.state[j]===LIES&&(this.x[i]-this.x[j])**2+(this.z[i]-this.z[j])**2<14)under++
    const s=.8+.5*this.size[i],lift=Math.min(2.4,under*.6),{physics}=this.line.arena
    this.leave(i,s,lift)
    if(physics?.scene)physics.solid(vec(this.x[i],this.y[i]+lift*.5+.35*s,this.z[i]),vec(4.4*s,lift+1.5*s,5.6*s),{kind:'ground'},q.clone())
  }
  // A body lies on the slope and looks the way it goes.
  pose(i){
    normalAt(this.x[i],this.z[i],n)
    q.copy(rot(0,Math.atan2(this.vx[i],this.vz[i]))).premultiply(tilt.setFromUnitVectors(UPWARD,n))
    return this.at(i)
  }
  meet(i){
    const {line}=this,{arena}=line,v=this.speed[i],at=this.at(i)
    if(v<4)return
    dir.set(this.vx[i],0,this.vz[i]).normalize()
    blame(arena,this.unpaid,()=>{
      const {forest,crowd}=arena,way=dir.clone()
      forest?.near?.(at.x,at.z,4,j=>{if(forest.trees.state[j]<3)forest.fell(j,way,.12*v)})
      crowd?.impact?.(at.clone(),3.6,4+v*.3)
      for(const s of this.targets??[]){
        if((s.p.x-at.x)**2+(s.p.z-at.z)**2>(s.radius+4)**2)continue
        for(const m of s.members)if(m.standing&&m.p.y-m.s.y*.5<at.y+4&&Math.hypot(m.p.x-at.x,m.p.z-at.z)<3+Math.hypot(m.s.x,m.s.z)*.5)
          arena.structures.strike(m,v*v*.05,at,way)
      }
    })
    this.sweep(at,v)
  }
  // The player is carried along and comes off with a fright.
  sweep(at,v){
    const {player,arena}=this.line,eye=player?.eye
    if(!eye||player.craft||player.arrival>0||eye.y-at.y>6||(eye.x-at.x)**2+(eye.z-at.z)**2>22)return
    player.velocity.x+=(dir.x*v*.9-player.velocity.x)*.5
    player.velocity.z+=(dir.z*v*.9-player.velocity.z)*.5
    player.velocity.y=Math.max(player.velocity.y,2.5)
    player.grounded=false
    arena.response?.hurt?.({power:1.2,v:player.velocity.clone()})
  }
  draw(scene,cast){
    if(!this.count)return
    const {eye}=scene
    for(let i=0;i<this.count;i++){
      if(this.state[i]!==RUNS||this.wait[i]>0)continue
      const dx=this.x[i]-eye.x,dy=this.y[i]-eye.y,dz=this.z[i]-eye.z
      if(!scene.visible(dx,dy,dz,6))continue
      const parts=SIZES[Math.min(2,Math.floor(this.size[i]*3))],a=this.pose(i)
      a.y+=.25*Math.sin(this.seed[i]+this.line.arena.time*7)
      scene.moving.place(scene.model(parts),a,q,0)
      if(cast)scene.shadowObjects.place(scene.model(parts),a,q)
    }
    if(this.fresh&&(!this.running||this.tick%30===0))this.pack(scene)
  }
  pack(scene){
    this.fresh=false
    draft.reset()
    draft.parts(this.heaps)
    this.entry.shown=true
    scene.world.put(this.entry,draft)
  }
}
