import {vec,rot,quat,part,ID,UP,TAU,MAT as M,clamp} from '../common.js'
import {blame} from '../score.js'
import {lotAt} from '../country-cover-field.js'
import {TABLE} from '../farm-machines.js'
import {LEAF,leafParts} from './goldfield-doors.js'
import {Barnfire} from './goldfield-fire.js'
import {Grain} from './goldfield-grain.js'
import {lampsOf} from './goldfield-lamps.js'
import {Rounds} from './goldfield-rounds.js'

// Goldfield while it is alive: what turns, what swings in the wind, and what the farms
// are made of when the fire comes. This is the system `arena.farms`.
//
//   .fire     straw, boards and crops that burn, see goldfield-fire.js
//   .grain    what runs out of torn bins, see goldfield-grain.js
//   .turns    the wheel of the wind pump and the one of the mill
//   .doors    leaves of the great barns
//   .rounds   the machines at work in the fields, see goldfield-rounds.js
//   .lamps    what shines at night as long as there is current, see goldfield-lamps.js
//   .rain(p)  a place under the arm that waters the field, or null without current
//
// The rest of the land reaches in here: a burning forest or field lights the barns, the
// shock wave of the reactor takes the glass first, the water of the dam the mill.
const FAR=700,Z=vec(0,0,1),X=vec(1,0,0),spin=quat()
const CALM=2.8                        // metres per second, the usual wind
const HOT={petrolBlast:1,petrolBurn:.6,tankRupture:.9,fire:.35,blast:.3,explosion:.3,planeCrash:1,forestFire:.8}
const RUN=.045,ROW=9                  // seconds from pane to pane, and how many a shot goes through
const GUST=170,FIREBALL=250           // metres per second, the front of the reactor, and how far it scares
const TABLE_WIDE=3.4                  // half of what a harvester takes at once
const OUTAGE={'Overhead line':150,'Gas engine':120},REPAIR=240   // metres that go dark, and for how long
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))

export function createFarms(arena,player){
  if(!arena.structures?.list||!arena.city.areas?.some(a=>a.id==='goldfield'))return null
  return new Farms(arena,player)
}

export class Farms{
  constructor(arena,player){
    this.name='farms'
    this.arena=arena
    const own=this.own=arena.structures.list.filter(s=>s.area==='goldfield')
    this.turns=own.filter(s=>s.def.turns).map(s=>new Wheel(s))
    this.doors=own.flatMap(s=>(s.def.doors??[]).map((d,i)=>new Leaf(s,d,i)))
    this.fire=new Barnfire(arena,own)
    this.grain=new Grain(arena,own)
    this.rounds=new Rounds(arena,player)
    this.clock={lick:0,cloud:0,chaff:0,drop:0,straw:0,mist:0}
    this.shots=[]                     // shots on their way through the glass
    this.shaken=[]                    // members that the pressure of the reactor will reach
    this.look=0
    this.scan=0
    this.quiet=0
    for(const s of own)for(const def of s.def.members)if(def.glass)s.ids.get(def.id).glass=def.glass
    const arm=own.find(s=>s.def.spray)
    this.arm=arm
    this.rain=arm?p=>this.spray(arm,p):null
    this.mill=this.turns.find(t=>t.s.name==='Mill')
    this.reels=[]                     // harvesters, see farm-machines.js
    this.lamps=lampsOf(own)
  }
  step(dt){
    const {arena}=this,w=arena.weather?.wind,wind=w?clamp(Math.hypot(w.x,w.z)/CALM,.2,5):1,now=arena.time
    for(let i=0;i<this.turns.length;i++)this.turns[i].step(dt,wind)
    for(let i=0;i<this.doors.length;i++)this.doors[i].step(dt,now,wind)
    if(this.fire.active)this.fire.step(dt)
    this.grain.step(dt)
    this.rounds.step(dt)
    if(this.reels.length)this.thresh(dt)
    if(this.shots.length)this.run(now)
    if(this.shaken.length)this.shake(now)
    if(now<this.look)return
    this.look=now+.5
    this.reels=(arena.garage??[]).filter(e=>e.kind==='combine').map(e=>e.obj)
    this.around()
  }
  // The reel of a harvester turns with its speed. In a field it lays the crop down as
  // wide as its table, and the straw flies out behind, see goldfield-effects.js.
  thresh(dt){
    for(const u of this.reels){
      const speed=u.hp>0?Math.abs(u.speed||0):0
      u.mowing=false
      if(speed<.15)continue
      u.reelAngle=((u.reelAngle??0)-speed*dt*1.5)%TAU
      u.reel.rotation.setFromAxisAngle(X,u.reelAngle)
      way.set(0,0,-1).applyQuaternion(u.q)
      const x=u.p.x-way.x*TABLE,z=u.p.z-way.z*TABLE
      if(!lotAt(x,z))continue
      u.mowing=true
      this.arena.cover?.tread?.press(x,z,TABLE_WIDE,way.x,way.z,1)
    }
  }
  // What the country around does to the farms, one building at a look.
  around(){
    const {arena,own}=this,s=own[this.scan++%own.length],fire=arena.wildfire,{bales}=this.fire,bale=bales[this.scan%bales.length]
    if(fire?.burning>0&&fire.hot&&bale&&!bale.lit&&fire.hot(bale.p.x,bale.p.z))blame(arena,true,()=>this.fire.kindle(bale.p,1))
    if(fire?.burning>0&&fire.hot)for(let k=0;k<4;k++){
      const a=k*TAU/4+this.scan,x=s.p.x+Math.sin(a)*s.radius*.8,z=s.p.z+Math.cos(a)*s.radius*.8
      if(fire.hot(x,z)){blame(arena,true,()=>this.fire.ignite(vec(x,1.5,z),5+s.radius*.5,s));break}
    }
    const depth=arena.reservoir?.broken?arena.reservoir.depthAt(this.mill.p.x,this.mill.p.z):0
    this.mill.flood=depth
    if(depth>1.5&&this.mill.m.standing)blame(arena,!!arena.reservoir.unpaid,()=>arena.structures.strike(this.mill.m,60*depth,this.mill.p.clone(),vec(0,0,1)))
  }
  event(kind,p,size,dir,obj){
    if(!p)return
    if(kind==='steelBreak'){
      if(obj?.glass)this.pane(obj,p,dir)
      else if(obj){
        this.grain.broke(obj,p,dir)
        this.dark(obj)
      }
      return
    }
    if(kind==='reactorBlast')return this.pressure(p)
    if(kind==='ignite'){if(size>0)this.fire.ignite(p,2.5+size*.6);return}
    if(!(size>0)||p.x<560||p.x>1040||p.z>-640||p.z<-1230)return
    if(kind==='blast'||kind==='explosion'){
      for(const d of this.doors)d.push(p,size)
      this.rounds.alarm(p,size)
    }
    // Nobody has to pay for what a forest fire hands on.
    if(Object.hasOwn(HOT,kind))blame(this.arena,kind==='forestFire',()=>this.fire.heard(p,size,HOT[kind]))
  }

  // The farms hang on their overhead line, and the gas engine feeds it. Without either
  // the lamps go out and the arm over the field runs dry.
  dark(m){
    const s=m.structure,wide=OUTAGE[s?.name]
    if(!wide||s.dark||m.wire)return
    s.dark=true
    const {power}=this.arena
    // A line of poles has its own middle far away, the pole that fell knows where it is.
    power?.cut?.(m.p.x,m.p.z,wide,REPAIR)
    if(this.arm)power?.cut?.(this.arm.p.x,this.arm.p.z,0,REPAIR)
  }

  // ---- glass ----
  // A wall of panes that breaks comes down as a rain of them, and what broke it flies on
  // through the next house.
  pane(m,p,dir){
    const {arena}=this,now=arena.time
    if(now>=this.quiet){
      this.quiet=now+.06
      arena.emit('shatter',m.p.clone().setY(m.p.y+1.2),4.5,dir?.clone()??null,{glazing:1})
    }
    if(!dir||Math.abs(dir.y)>.5||this.shots.length>5||this.running)return
    this.shots.push({p:p.clone(),dir:dir.clone().setY(0).normalize(),at:now+RUN,left:ROW,s:m.structure,unpaid:!!arena.unpaid})
  }
  run(now){
    const {arena}=this
    for(let i=this.shots.length;i--;){
      const shot=this.shots[i]
      if(now<shot.at)continue
      shot.at=now+RUN
      let next=null,least=16
      for(const s of this.own)if(s.def.role==='glass')for(const m of s.members){
        if(!m.standing||!m.glass)continue
        const x=m.p.x-shot.p.x,z=m.p.z-shot.p.z,along=x*shot.dir.x+z*shot.dir.z,aside=Math.abs(x*shot.dir.z-z*shot.dir.x)
        if(along>.4&&along<least&&aside<2.1){least=along;next=m}
      }
      if(!next||!shot.left--){this.shots.splice(i,1);continue}
      shot.p.addScaledVector(shot.dir,least)
      this.running=true
      blame(arena,shot.unpaid,()=>arena.structures.strike(next,40,shot.p.clone().setY(next.p.y),shot.dir.clone()))
      this.running=false
    }
  }

  // ---- the reactor of Dynamo Flats, four hundred metres to the south ----
  // Its front takes seconds to get here. Glass goes at once, then loose sheets and doors.
  pressure(p){
    const {arena}=this
    this.rounds.alarm(p,FIREBALL)
    for(const leaf of this.doors)this.shaken.push({leaf,at:arena.time+Math.hypot(leaf.p.x-p.x,leaf.p.z-p.z)/GUST})
    for(const s of this.own)for(const m of s.members){
      const sheet=/^(roof|gable|lid|vent)/.test(m.id)
      if(!m.standing||!m.glass&&!sheet)continue
      const d=Math.hypot(m.p.x-p.x,m.p.z-p.z)
      if(!m.glass&&arena.random()>clamp(620/d-.35,.12,.8))continue
      this.shaken.push({m,at:arena.time+d/GUST+arena.random()*.25,dir:vec(m.p.x-p.x,0,m.p.z-p.z).normalize()})
    }
    this.shaken.sort((a,b)=>b.at-a.at)
  }
  shake(now){
    const {arena,shaken}=this
    // At most three a step: the solver gets the pieces one by one.
    this.running=true
    for(let k=0;k<3&&shaken.length&&shaken.at(-1).at<=now;k++){
      const {m,dir,leaf}=shaken.pop()
      if(leaf)leaf.speed-=9
      else if(m.standing)blame(arena,true,()=>arena.structures.strike(m,m.glass?60:m.hp+1,m.p.clone(),dir))
    }
    this.running=false
  }

  // ---- water for the field ----
  spray(arm,p){
    const {arena}=this,{spans,span,h}=arm.def.spray
    if(arena.power&&!arena.power.lit(arm.p.x,arm.p.z)||!arm.ids.get('well').standing)return null
    const i=1+Math.floor(Math.random()*spans)
    if(!arm.ids.get('pipe'+i).standing)return null
    return p.set((i-1+Math.random())*span,h*(.35+.3*Math.random()),(Math.random()-.5)*3).applyQuaternion(arm.q).add(arm.p)
  }

  draw(scene,view,castShadows){
    for(let i=0;i<this.turns.length;i++)this.turns[i].draw(scene,castShadows)
    for(let i=0;i<this.doors.length;i++)this.doors[i].draw(scene,castShadows)
    if(this.grain.heaps.length)this.grain.draw(scene,this.arena.time)
  }
  marks(add){
    const {alight}=this.fire
    if(alight.length>5)add(mark.copy(alight[0].p).setY(alight[0].p.y+9),'Farm on fire','bad')
  }
  dispose(){this.arena=null}
}
const mark=vec(),way=vec()

const seen=(scene,p,r,far=FAR)=>{
  const {eye}=scene,x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z,d=x*x+y*y+z*z
  return d<far*far&&(d<400||scene.visible(x,y,z,r))?d:-1
}
// While its member stands, a moving thing is drawn by the system. Once the member falls,
// it has the thing as it stood then, and both fall together.
function carry(m,still){
  let parts=m.parts,whole=null
  Object.defineProperty(m,'parts',{enumerable:true,get:()=>m.standing?parts:whole??=[...parts,...still()],set(list){if(m.standing)parts=list;else whole=list}})
}
class Wheel{
  constructor(s){
    const {turns}=s.def
    Object.assign(this,{s,m:s.ids.get(turns.id),turns,angle:0,speed:turns.speed,axis:turns.axis==='x'?X:Z,flood:0,q:quat(),r:Math.max(...turns.size)*.6})
    this.model=[part(0,0,0,...turns.size,turns.color??0xb4babc,turns.color?M.WOOD:M.METAL,ID,turns.shape)]
    this.p=turns.at.clone().applyQuaternion(s.q).add(s.p)
    carry(this.m,()=>this.model.map(a=>({...a,p:turns.at.clone(),q:quat().setFromAxisAngle(this.axis,this.angle)})))
  }
  step(dt,wind){
    if(!this.m.standing)return
    const {turns}=this
    this.speed=damp(this.speed,turns.speed*(turns.wind?Math.min(wind,3.5):1+this.flood*4),.8,dt)
    this.angle=(this.angle+this.speed*dt)%TAU
  }
  draw(scene,castShadows){
    if(!this.m.standing)return
    const d=seen(scene,this.p,this.r)
    if(d<0)return
    this.q.copy(this.s.q).multiply(spin.setFromAxisAngle(this.axis,this.angle))
    const model=scene.model(this.model)
    if(castShadows&&d<140*140)scene.shadowObjects.place(model,this.p,this.q)
    ;(scene.closeTo(d,this.r)?scene.moving.close:scene.moving).place(model,this.p,this.q)
  }
}
// One leaf of a barn door on its hinge. It stands open, the wind moves it a little,
// and the pressure of an explosion slams it.
const OPEN=1.9
class Leaf{
  constructor(s,{x,z,hand,color,on},i){
    Object.assign(this,{s,m:s.ids.get(on),hand,rest:OPEN+(i?.18:-.12),angle:OPEN,speed:0,phase:i*2.1,q:quat(),parts:leafParts(color)})
    const at=vec(x,0,z)
    this.p=at.clone().applyQuaternion(s.q).add(s.p)
    this.mid=vec(0,LEAF.h/2,0).add(this.p)
    carry(this.m,()=>{
      const q=rot(0,this.yaw())
      return this.parts.map(a=>({...a,p:a.p.clone().applyQuaternion(q).add(at),q:q.clone().multiply(a.q)}))
    })
  }
  // The leaf reaches from its hinge toward the middle of the gate when it is shut.
  yaw(){return this.hand<0?-this.angle:Math.PI+this.angle}
  push(p,size){
    const d=Math.hypot(p.x-this.p.x,p.z-this.p.z)
    if(d<size*5+8)this.speed-=clamp(size*14/(d+4),0,9)
  }
  step(dt,now,wind){
    const pull=(this.rest-this.angle)*1.6+Math.sin(now*.7+this.phase)*.12*wind+Math.sin(now*1.9+this.phase)*.05*wind
    this.speed+=(pull-this.speed*.9)*dt
    this.angle+=this.speed*dt
    if(this.angle<.04){this.angle=.04;this.speed*=-.35}
    if(this.angle>2.75){this.angle=2.75;this.speed*=-.3}
  }
  draw(scene,castShadows){
    if(!this.m.standing)return
    const d=seen(scene,this.mid,3,320)
    if(d<0)return
    this.q.copy(this.s.q).multiply(spin.setFromAxisAngle(UP,this.yaw()))
    const model=scene.model(this.parts)
    if(castShadows&&d<90*90)scene.shadowObjects.place(model,this.p,this.q)
    ;(scene.closeTo(d,2)?scene.moving.close:scene.moving).place(model,this.p,this.q)
  }
}
