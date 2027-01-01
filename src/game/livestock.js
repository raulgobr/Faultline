import {vec,clamp} from './common.js'
import {floorAt} from './livestock-ground.js'
import {dice} from './livestock-animal.js'
import {HOMES,PASTURES} from './livestock-plan.js'
import {Pasture} from './livestock-herd.js'
import {LivestockView} from './livestock-view.js'
import {SheepDog} from './livestock-dogs.js'
import {Pets} from './livestock-pets.js'
import {Harm} from './livestock-harm.js'
import {Alarm} from './livestock-alarm.js'
import {Contact} from './livestock-contact.js'

// The animals of the farms and the pets of the suburbs.
// A system of systems.js: arena.livestock. `list` holds every animal: where it is
// (p), what it is (kind) and whether it still lives (dead). scare(p,reach) makes
// those within reach run away from a place. `strays` are the footprints of those
// that are out on the road, for whoever drives there.
const NEEDS={dairy:'goldfield',paddock:'goldfield',henyard:'goldfield',fold:'goldfield',north:'goldfield',ridge:'goldfield',south:'goldfield',slope:'goldfield',yard:'goldfield',
  alm:'highmoor',alp:'highmoor',camp:'pinewood',freight:'cargo'}
const NAMES={fernhill:'hills',lantern:'oldtown',pinewood:'pinewood'}
const VIEW=400,LOW=12
const FENCED=520         // metres from a pasture at which its fence is made
const ahead=vec(),start=vec()

export class Livestock{
  constructor(arena,player,has){
    this.name='livestock'
    this.arena=arena
    this.player=player
    this.luck=dice(20270101)
    this.time=0
    this.ground=(x,z)=>floorAt(arena,x,z)
    // Who might come: the player, on foot or in something.
    this.visitor={x:1e6,y:0,z:1e6,speed:0,still:0,low:false,wheels:false,ground:0}
    this.quiet=0
    this.pastures=PASTURES.filter(a=>has(NEEDS[a.id])).map(a=>new Pasture(this,a))
    this.herds=this.pastures.flatMap(a=>a.herds)
    this.shepherds=this.herds.filter(h=>h.pasture.dog&&h.kind==='sheep').map(h=>new SheepDog(this,h))
    this.working=this.shepherds.map(s=>s.a)
    this.homes=HOMES.filter(a=>has(NAMES[a.id])).map(a=>new Pets(this,a))
    this.list=[...this.herds.flatMap(a=>a.members),...this.working,...this.homes.flatMap(a=>a.members)]
    this.awake=[]
    this.strays=[]
    // All that are awake, for whatever may meet them: {members,place} of every herd,
    // of the dogs at work and of the pets of a district.
    this.groups=[]
    this.kennel={members:this.working,place:{near:0,distance:()=>0}}
    this.view=new LivestockView()
    this.sides=null        // of the fences, once a renderer has asked for them
    this.harm=new Harm(this)
    this.alarm=new Alarm(this)
    this.contact=new Contact(this)
  }
  step(dt){
    const {time}=this.arena,{visitor,awake,groups}=this
    this.time=time
    this.watch(dt)
    awake.length=this.strays.length=groups.length=0
    for(const f of this.pastures){
      f.step(dt,time,visitor)
      if(f.asleep!==Infinity)continue
      awake.push(f)
      for(const h of f.herds)groups.push(h)
    }
    if(this.sides)this.fence()
    for(const s of this.shepherds)if(s.herd.pasture.asleep===Infinity)s.step(dt,time)
    if(awake.length&&this.working.length)groups.push(this.kennel)
    for(const h of this.homes)if(h.step(dt,time,visitor))groups.push(h)
    if(this.harm.loose.length)this.harm.step(dt)
    if(awake.length)this.alarm.step(time)
    if(groups.length)this.contact.step()
  }
  watch(dt){
    const {visitor:v,player,arena}=this,eye=player?.eye??arena.viewer
    if(!eye)return
    const speed=Math.hypot(eye.x-v.x,eye.z-v.z)/Math.max(dt,1e-3)
    v.speed+=(Math.min(speed,60)-v.speed)*Math.min(1,dt*6)
    v.x=eye.x
    v.y=eye.y
    v.z=eye.z
    this.quiet+=dt
    if(arena.physics.steps%10===0){
      v.ground=this.ground(eye.x,eye.z)
      v.low=eye.y-v.ground<LOW
      if(this.harm.lying.length)this.harm.tidy(v)
    }
    v.wheels=!!arena.physics.driven
    v.still=v.low&&!v.wheels&&v.speed<1.1&&this.quiet>6?v.still+dt:0
  }
  // Steers a running animal around what stands in its way. It looks as far ahead as
  // it gets in half a second, and to both sides when there is something.
  avoid(a){
    const {arena}=this,{p}=a,reach=1.2+a.rig.long*.5+a.v*.55
    start.set(p.x,p.y+Math.min(.75,a.rig.height*.55),p.z)
    const free=w=>{
      ahead.set(-Math.sin(w),0,-Math.cos(w))
      const x=p.x+ahead.x*reach,z=p.z+ahead.z*reach,h=this.ground(x,z)
      // Neither into the water nor up a wall of rock.
      if(h<-.6||Math.abs(h-p.y)>reach*1.05)return false
      ahead.y=clamp((h-p.y)/reach,-.6,.9)
      return !arena.physics.ray(start,ahead.normalize(),reach)
    }
    if(free(a.heading))return true
    const first=a.id&1?1:-1
    for(const k of [.6,-.6,1.25,-1.25,2,-2,2.8])if(free(a.heading+k*first)){a.heading+=k*first;return true}
    a.want=0
    a.v*=.3
    return false
  }
  anyone(p,reach){
    for(const f of this.pastures)if(f.near<420&&f.distance(p)<reach+(f.wild>this.time?80:0))return true
    for(const h of this.homes)if(h.distance(p)<reach)return true
    return false
  }
  scare(p,reach,power=1){
    this.quiet=0
    const {time}=this
    for(const f of this.pastures)if(f.near<420)for(const h of f.herds)for(const a of h.members){
      const d=a.away(p.x,p.z)
      if(d<reach)h.startle(a,p.x,p.z,power*(1-.5*d/reach),time)
    }
    for(const s of this.shepherds)this.shy(s.a,p,reach,power)
    for(const h of this.homes)if(h.distance(p)<reach)for(const a of h.members)if(!a.hidden)this.shy(a,p,reach,power)
  }
  shy(a,p,reach,power){
    const d=a.away(p.x,p.z)
    if(d>reach||a.loose||a.dead)return
    a.fear=Math.max(a.fear,power*(1-.5*d/reach))
    a.sx=p.x
    a.sz=p.z
  }
  blast(p,size){
    for(const f of this.pastures){
      const d=f.distance(p),near=f.near<420
      if(f.rails&&d<size)f.fence.blast(p,size,near)
      if(near&&d<size*1.3+(f.wild>this.time?80:0))for(const h of f.herds)this.harm.blast(p,size,h.members)
    }
    this.harm.blast(p,size,this.working)
    for(const h of this.homes)if(h.distance(p)<size*1.3)this.harm.blast(p,size,h.members.filter(a=>!a.hidden))
  }
  event(kind,p,size,dir,obj){this.alarm.hear(kind,p,size,dir,obj)}
  sectors(){return this.sides??=[]}
  // Makes one side of a fence that somebody comes near to. All of them at once would
  // take a tenth of a second at loading.
  fence(){
    for(const f of this.pastures)if(f.rails&&f.near<FENCED&&f.fence.build(this.sides))return
  }
  draw(scene,view,castShadows){
    const {eye}=scene
    for(const a of this.pastures)if(a.distance(eye)<VIEW)for(const h of a.herds)this.view.draw(scene,h.members,castShadows)
    this.view.draw(scene,this.working,castShadows)
    for(const h of this.homes)if(h.distance(eye)<240){
      this.view.draw(scene,h.members,castShadows)
      for(const a of h.walkers)this.view.lead(scene,a)
    }
  }
  dispose(){
    this.list.length=this.pastures.length=this.homes.length=0
    this.arena=null
  }
}
export function createLivestock(arena,player){
  const built=new Set((arena.city.areas??[]).map(a=>a.id))
  const has=id=>built.has(id)
  if(!Object.values(NEEDS).some(has)&&!Object.values(NAMES).some(has))return null
  return new Livestock(arena,player,has)
}
