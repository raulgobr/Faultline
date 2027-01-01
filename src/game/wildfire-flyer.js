import {placed,vec,UP} from './common.js'
import {blame} from './score.js'
import {heightAt} from './terrain.js'
import {WATER} from './world.js'

// What the machines that fight a forest fire have in common: they carry water and let
// it go, and when somebody hits one it is loose like anything else in the world. It
// burns, falls, breaks up, and lights the wood where it comes down.
const FALL=16                     // seconds until a lost one is given up
const spin=vec(),out=vec()

export class Flyer{
  constructor(fire){
    this.fire=fire
    this.arena=fire.arena
    this.craft=null
    this.phase='gone'
    this.angle=this.rate=this.speed=this.climb=0
    this.load=0               // 0..1 of its tank
    this.gushes=[]            // water on its way down: {p,v,age,size,heavy}
    this.count=this.age=0
    this.touching=this.pouring=false
  }
  get out(){return this.phase!=='gone'}
  enter(craft){
    this.craft=craft
    this.arena.objects.push(craft)
    this.arena.physics.attach(craft,true)
  }
  step(dt){
    this.fall(dt)
    if(this.phase==='gone')return
    const {craft,arena}=this
    if(!craft.body)return this.leave()
    if(this.phase==='lost')return this.sink(dt)
    if(craft.active)return this.lose()
    this.fly(dt)
    craft.body.setNextKinematicTranslation(craft.p)
    craft.body.setNextKinematicRotation(craft.q)
    if(arena.viewer&&this.phase==='home'&&craft.p.distanceToSquared(arena.viewer)>1700**2)this.leave()
  }
  // The highest ground on the next `far` metres of its way.
  crest(far,step=24,x=Math.cos(this.angle),z=Math.sin(this.angle)){
    const {p}=this.craft
    let top=WATER
    for(let d=0;d<=far;d+=step)top=Math.max(top,heightAt(p.x+x*d,p.z+z*d))
    return top
  }
  // ---- water ----
  gush(p,v,size,loose){
    const random=()=>this.arena.random()-.5
    this.gushes.push({p:vec(p.x+random()*1.6,p.y,p.z+random()*1.6),v:vec(v.x+random()*loose,v.y+random()*2,v.z+random()*loose),
      age:0,size:size+random(),seed:random()+.5,heavy:this.count++%4===0})
  }
  // It breaks up in the air, slows down and falls like heavy rain.
  fall(dt){
    const {gushes}=this,drag=Math.exp(-1.25*dt),{x=0,z=0}=this.arena.weather?.wind??{}
    for(let i=gushes.length-1;i>=0;i--){
      const g=gushes[i]
      g.age+=dt
      g.v.x=(g.v.x-x*.6)*drag+x*.6
      g.v.z=(g.v.z-z*.6)*drag+z*.6
      g.v.y=Math.max(-17,g.v.y-9.8*dt)
      g.p.addScaledVector(g.v,dt)
      g.size+=dt*(3.8+2.6*g.seed)
      if(g.p.y>Math.max(heightAt(g.p.x,g.p.z),WATER)&&g.age<9)continue
      gushes.splice(i,1)
      this.wet(g.p)
    }
  }
  wet(p){
    const {arena,fire,thick}=this
    fire.watch.landed(p,fire.douse(p,thick))
    // It puts out whatever else burns there.
    for(const f of arena.fx?.fires??[])if(!f.wild&&f.p.distanceToSquared(p)<thick*thick)f.life=Math.min(f.life,.4)
  }
  // ---- when somebody has hit it ----
  lose(){
    const {craft,arena}=this
    this.phase='lost'
    this.age=0
    this.touching=this.pouring=false
    craft.thrown=FALL
    arena.emit('fire',craft.p.clone(),craft.flames??3,UP,craft)
    craft.body.setAngvel(spin.set(-.35,this.rate+(craft.whirl??0),this.rate*2+.6),true)
    this.fire.watch.air.lost(this)
  }
  sink(dt){
    const {craft,arena}=this
    if(craft===arena.held){this.age=0;return}
    this.age+=dt
    if(craft.thrown>0&&!craft.submerged&&this.age<FALL)return
    blame(arena,craft.unpaid,()=>this.crash())
    this.leave()
  }
  // What it lights down there is the doing of whoever has brought it down.
  crash(){
    const {craft,arena,fire}=this,v=craft.body.linvel(),{p}=craft,wet=heightAt(p.x,p.z)<WATER
    arena.emit('planeCrash',p.clone(),wet?6:craft.crash??14,UP,craft)
    if(!wet)fire.ignite(p,12)
    for(const {at,s,mass,parts} of craft.pieces){
      out.copy(at).applyQuaternion(craft.q)
      const o={kind:'panel',active:true,rubble:true,p:out.clone().add(p),q:craft.q.clone(),s,mass,parts:placed(parts,at.clone().negate())}
      arena.addRubble(o,out.setLength(3).add(v).setY(Math.max(1.5,out.y*.3)))
    }
  }
  leave(){
    this.arena.remove(this.craft)
    this.phase='gone'
    this.touching=this.pouring=false
  }
}
