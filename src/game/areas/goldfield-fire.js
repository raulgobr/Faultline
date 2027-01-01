import {vec,quat,UP,clamp} from '../common.js'
import {blame} from '../score.js'
import {CHARRED} from '../finishes.js'

// Straw, boards and crops that burn. A building of Goldfield is made of light members,
// and each that has `burn` seconds in its definition catches fire on its own, hands it
// on to the ones around it, turns black and falls. So a hay barn is a torch within half
// a minute, a barn loses its roof before its walls, and sparks light the next one in
// the wind. The rule knows nothing of Goldfield: any list of timber structures will do.
//
//   .alight    the members that burn, `heat` 0 to 1 says how high
//   .pools     what goes on burning on the ground when they have fallen, loose bales (`o`)
//              and the load of a hay lorry, which take their fire along
export const LOOK=.25                 // seconds between two looks
export const MOST=56                  // members that burn at a time
const REACH=2.6                       // metres of air between two members that a flame bridges
const PASS={hay:1.5,wood:3.4,plant:2.2}// seconds until a member that burns well has lit the next
const RISE={hay:2.6,wood:6,plant:2.4}   // seconds until it does
const STRAW=.8                        // chance that a bang lights loose straw, where boards would not catch
const SPARKS=15,LEAP=.035             // metres to another building, and its chance at a look
const FALLS=.55                       // seconds between two members that fall
const WILD=3.2                        // seconds between two brands for the forest
const BALE=[34,52],CATCH=.11          // seconds that a loose bale burns, and its chance at a look to light another
const LOAD=[62,80],TANK=.42           // seconds that the bales on a lorry burn, and the part of them that its tank stands
const BED=vec(0,.7,1.5),BESIDE=2.2,BROAD=3.1// middle of its load, and how far from there it catches and hands on fire
const at=vec(),near=vec(),local=vec(),turn=quat()

const sortOf=m=>m.plants?'plant':/^hay|^feed|^heap/.test(m.id)?'hay':'wood'
export class Barnfire{
  constructor(arena,list){
    this.arena=arena
    this.list=list
    this.bales=arena.city.props.filter(o=>o.hay)
    this.alight=[]
    this.pools=[]
    this.of=new Map()                 // member: its fire
    this.look=0
    this.fall=0
    this.wild=0
    this.turn=0
    this.burnt=0
    // The definitions know what burns, the members do not.
    for(const s of list)for(const def of s.def.members){
      const m=s.ids.get(def.id)
      if(m&&def.burn>0){m.burn=def.burn;m.plants=!!def.plants}
    }
  }
  get active(){return this.alight.length>0||this.pools.length>0}
  // The nearest member that burns and is not on fire yet, within `r` metres of p.
  nearest(p,r,only=null){
    let best=null,least=r*r
    for(const s of only?[only]:this.list){
      if(s.down&&!s.members.some(m=>m.standing))continue
      const dx=s.p.x-p.x,dz=s.p.z-p.z,far=r+s.radius
      if(dx*dx+dz*dz>far*far)continue
      for(const m of s.members){
        if(!m.standing||!m.burn||this.of.has(m))continue
        const d=gap(m,p)
        if(d<least){least=d;best=m}
      }
    }
    return best
  }
  // Fire at a point. True if something caught.
  ignite(p,r=3,only=null){
    if(this.alight.length>=MOST||this.wet()&&this.arena.random()<.6)return false
    const m=this.nearest(p,r,only)
    return m?this.light(m,p):!only&&this.straw(p,r)
  }
  straw(p,r){return this.load(p,r)||this.kindle(p,r)}
  // The bales on a lorry. Whoever drives it on carries the fire with him, into a barn or
  // along the forest, until the tank goes up.
  load(p,r){
    const {arena}=this,car=arena.cars.find(c=>c.kind==='straw'&&c.body&&!c.torch&&bedOf(c).distanceTo(p)<BESIDE+r*.5)
    if(!car)return false
    car.torch=true
    const now=arena.time,long=LOAD[0]+(LOAD[1]-LOAD[0])*arena.random(),spot=vec()
    this.pools.push({get p(){return car.q?bedOf(car,spot):spot},o:car,lorry:true,r:1.5,heat:.15,since:now,until:now+long,tank:now+long*TANK,seed:arena.random(),kind:'hay',unpaid:!!arena.unpaid})
    arena.emit('ignite',car.p.clone(),0)
    return true
  }
  // Loose bales burn as well, and take their fire along when they roll or fly.
  kindle(p,r){
    const {arena}=this,now=arena.time
    let o=null,least=r*r
    for(const a of this.bales){
      const d=a.lit?least:a.p.distanceToSquared(p)
      if(d<least){least=d;o=a}
    }
    if(!o||!arena.objects.includes(o))return false
    o.lit=true
    arena.activate(o)
    const long=BALE[0]+(BALE[1]-BALE[0])*arena.random()
    this.pools.push({p:o.p,o,r:clamp(o.s.x*.45,.75,1.2),heat:.1,since:now,until:now+long,seed:arena.random(),kind:'hay',unpaid:!!arena.unpaid})
    arena.emit('ignite',o.p.clone(),0)
    return true
  }
  smoulder(f,span,now){
    const {arena}=this,{o}=f
    f.heat=Math.min(1,f.heat+span/RISE.hay)
    if(!f.black&&now>(f.since+f.until)*.5){
      f.black=true
      if(f.lorry)for(const a of o.full)a.coverage=a.shape==='lorryBales'?CHARRED:a.coverage
      else o.parts=o.parts.map(a=>({...a,coverage:CHARRED}))
    }
    if(f.heat>.6&&arena.random()<CATCH*(f.lorry?2:1))blame(arena,f.unpaid,()=>this.ignite(f.p,f.r+(f.lorry?BROAD:1.9)))
    if(!f.lorry)return
    if(now>=this.wild)this.brand(now,f)
    if(now<f.tank||o.wrecked)return
    if(f.unpaid)o.unpaid=true
    arena.ignite(o,.1)
  }
  light(m,p=m.p){
    if(this.of.has(m)||!m.standing||this.alight.length>=MOST)return false
    const kind=sortOf(m),box=m.s,fire={m,s:m.structure,kind,p:p.clone(),since:this.arena.time,heat:0,left:m.burn,charred:false,unpaid:!!this.arena.unpaid,
      next:PASS[kind]*(.7+this.arena.random()*.6)+RISE[kind]*.5,r:clamp(Math.cbrt(box.x*box.y*box.z)*.55,1,3.6),seed:this.arena.random()}
    // Flames stand on the member, not where a spark has touched it.
    fire.p.copy(m.p)
    fire.feet=feetOf(m,fire)
    this.of.set(m,fire)
    this.alight.push(fire)
    this.arena.emit('ignite',fire.p.clone(),0)
    return true
  }
  wet(){return (this.arena.weather?.rain??0)>.45}
  step(dt){
    const {arena}=this,now=arena.time
    if(now<this.look||!this.active)return
    const span=Math.min(LOOK*2,LOOK+Math.max(0,now-this.look))
    this.look=now+LOOK
    const slow=this.wet()?.45:1
    for(let i=this.alight.length;i--;){
      const f=this.alight[i]
      if(!f.m.standing){this.settle(f,i);continue}
      f.heat=Math.min(1,f.heat+span/RISE[f.kind])*(slow<1?.8:1)
      f.left-=span*(.35+.65*f.heat)*(slow<1?1.6:1)
      if(!f.charred&&f.left<f.m.burn*.62)char(f)
      if((f.next-=span*slow*(.4+.6*f.heat))<=0)this.pass(f)
      if(f.left<=0&&now>=this.fall)this.end(f,i)
    }
    for(let i=this.pools.length;i--;){
      const f=this.pools[i]
      if(now>f.until||f.o&&!f.o.body)this.pools.splice(i,1)
      else if(f.o)this.smoulder(f,span,now)
    }
    if(this.alight.length&&now>=this.wild)this.brand(now)
  }
  // To the members around it, upward first, and now and then to another building.
  pass(f){
    const {arena}=this
    f.next=PASS[f.kind]*(.6+arena.random()*.8)
    at.copy(f.m.p)
    at.y+=f.m.s.y*.35
    const reach=REACH+Math.max(f.m.s.x,f.m.s.z,f.m.s.y)*.5,next=this.nearest(at,reach,f.s)
    if(next)blame(arena,f.unpaid,()=>this.light(next,near.copy(next.p).lerp(f.p,.3)))
    if(f.heat<.7||arena.random()>LEAP*10*(f.kind==='hay'?1.6:1))return
    // Sparks go with the wind.
    const wind=arena.weather?.wind,a=arena.random()*Math.PI*2,d=SPARKS*(.4+arena.random()*.6)
    near.set(f.m.p.x+Math.sin(a)*d+(wind?.x??0)*2,f.m.p.y,f.m.p.z+Math.cos(a)*d+(wind?.z??0)*2)
    for(const s of this.list){
      if(s===f.s||Math.hypot(s.p.x-near.x,s.p.z-near.z)>s.radius+6)continue
      blame(arena,f.unpaid,()=>this.ignite(near,7,s))
      break
    }
  }
  // The forest and the crops take it from here, see wildfire.js.
  brand(now,f=this.alight[Math.floor(this.arena.random()*this.alight.length)]){
    this.wild=now+WILD
    const {arena}=this
    if(f.heat<.6||!arena.wildfire?.ignite)return
    const a=arena.random()*Math.PI*2,d=f.r+4+arena.random()*10
    blame(arena,f.unpaid,()=>arena.wildfire.ignite(vec(f.p.x+Math.sin(a)*d,0,f.p.z+Math.cos(a)*d),2))
  }
  // Burnt through: it falls, and what it carried falls with it.
  end(f,i){
    const {arena}=this,{m}=f
    this.fall=arena.time+FALLS*(.6+arena.random()*.8)
    this.settle(f,i)
    this.burnt++
    blame(arena,f.unpaid,()=>arena.structures.strike(m,m.hp+1,m.p.clone(),UP))
  }
  settle(f,i){
    this.alight.splice(i,1)
    const y=this.arena.streetHeight?.(f.p)??0
    this.pools.push({p:vec(f.p.x,y+.2,f.p.z),r:f.r*(f.kind==='hay'?1.5:1.1),heat:Math.max(.35,f.heat*.8),since:this.arena.time,until:this.arena.time+(f.kind==='hay'?34:18),seed:f.seed,kind:f.kind,feet:null})
    // The oldest heap of embers makes room, a bale keeps its fire.
    if(this.pools.length>30)this.pools.splice(Math.max(0,this.pools.findIndex(f=>!f.o)),1)
  }
  // Water: what stands in it goes out. `level(x,z)` is how high it is at a place.
  quench(level){
    for(let i=this.alight.length;i--;){
      const f=this.alight[i]
      if(!(level(f.p.x,f.p.z)>f.p.y))continue
      this.alight.splice(i,1)
      this.of.delete(f.m)
    }
    for(const f of this.pools)if(level(f.p.x,f.p.z)>f.p.y)f.until=0
  }
  // Something hot has gone off here.
  heard(p,size,chance){
    const r=Math.min(9,2+size*.5),dice=this.arena.random()
    if(dice<=chance)this.ignite(p,r)
    else if(dice<STRAW)this.straw(p,r)
  }
}
const bedOf=(car,out=at)=>out.copy(BED).applyQuaternion(car.q).add(car.p)
// The squared way from a point to the box of a member that stands upright.
function gap(m,p){
  const s=m.structure,c=local.copy(p).sub(s.p).applyQuaternion(turn.copy(s.q).invert()).sub(m.c),b=m.s
  const x=Math.max(0,Math.abs(c.x)-b.x/2),y=Math.max(0,Math.abs(c.y)-b.y/2),z=Math.max(0,Math.abs(c.z)-b.z/2)
  return x*x+y*y+z*z
}
// Where flames stand: on the upper side of a member and along its faces, in the world.
// What is as thin as a wall or a roof burns along its middle.
const FEET=7
function feetOf(m,f){
  const s=m.structure,b=m.s,list=[]
  for(let i=0;i<FEET;i++){
    const a=(f.seed*7+i*.618)%1,c=(f.seed*3+i*.382)%1,side=i%3
    let x=(a-.5)*b.x*.92,y=b.y*.5,z=(c-.5)*b.z*.92
    if(side===1){y=(c-.45)*b.y;if(b.x>b.z)z=Math.sign(a-.5)*b.z*.52;else x=Math.sign(a-.5)*b.x*.52}
    if(side===2){y=(a-.45)*b.y;if(b.x>b.z)x=Math.sign(c-.5)*b.x*.52;else z=Math.sign(c-.5)*b.z*.52}
    list.push(vec(x,y,z).add(m.c).applyQuaternion(s.q).add(s.p))
  }
  return list
}
function char(f){
  f.charred=true
  f.m.parts=f.m.parts.map(a=>({...a,coverage:CHARRED}))
  f.s.revision++
}
