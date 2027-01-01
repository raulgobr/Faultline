import {MAT as M,UP,clamp,quat,vec} from './common.js'
import {CHARRED} from './finishes.js'
import {isTimber} from './timber.js'
import {blame} from './score.js'
import {blameless} from './blaze-causes.js'

// Wood that burns: houses, cabins, sheds and halls out of timber, whose members
// are no building of storeys (those are in blaze.js) but structures of
// steelwork.js. Flames eat into a beam, run along to what it touches, jump to the
// next house with the wind, and what has burnt through breaks and takes along what
// it carried. A system of systems.js: arena.timber. Without a fire it costs nothing.
//   ignite(p,far=3)   lights the nearest timber within `far` metres, true if it took
//   list              what burns: {m,heat 0..1,p,...}
const MOST=30                // members in flames at the same time
const TICK=.5                // seconds between two bites into one member
const THROUGH=[26,48]        // seconds until a member has burnt through
const GROWS=9                // seconds until it burns at full size
const TOUCH=.075             // chance per tick that a neighbour in the same house catches fire
const JUMP=.022,LEAP=7.5     // chance per tick and metres to another house, further with the wind
const SOAK=.75               // heavy rain puts a small fire out and slows a large one
const DUSTY=7                // metres from flames to a silo that lets it go up
const PILES=4,PILE=/^(logs?|boards|firewood|stump|kennel|picnic|outhouse|logseat)$/
const at=vec(),q=vec(),turn=quat()
// What sets wood alight, and how far around it.
const SPARKS={ignite:(size=2)=>1.5+size,petrolBlast:size=>size*.9,tankRupture:size=>size*.8,planeCrash:size=>size,lightning:()=>4,petrolBurn:()=>3.5}

const charred=m=>{
  m.parts=m.parts.map(a=>a.mat===M.GLASS||a.mat===M.GLOW||a.cosmetic?a:{...a,coverage:CHARRED})
  m.structure.revision++
}
export class TimberFire{
  constructor(arena){
    this.name='timber'
    this.arena=arena
    this.list=[]
    this.piles=[]
    this.known=new Set()
    this.wild=0
    this.houses=null
  }
  // Timber structures, found once: the city does not build new ones. The farms see to
  // theirs, because straw and crops burn there as well, see areas/goldfield-fire.js.
  get stock(){return this.houses??=this.arena.structures.list.filter(s=>s.area!=='goldfield'&&s.members.some(isTimber))}
  event(kind,p,size){
    if(kind==='blast'){
      // An explosion scatters wood more often than it lights it.
      if(size>3&&this.arena.random()<.28)this.ignite(p,size*.55)
      return
    }
    const reach=Object.hasOwn(SPARKS,kind)?SPARKS[kind](size):0
    // A thunderstorm sets a house on fire as well: nobody is paid for that.
    if(reach&&p)blame(this.arena,kind==='lightning'||blameless(this.arena.blaze??this,p),()=>this.ignite(p,Math.min(16,reach)))
  }
  ignite(p,far=3){
    const m=this.nearest(p,far)
    if(m)return this.light(m,p)
    return this.kindlePile(p,far)
  }
  nearest(p,far,except=null){
    let best=null,least=far
    for(const s of this.stock){
      if(s===except||Math.hypot(s.p.x-p.x,s.p.z-p.z)>s.radius+far)continue
      for(const m of s.members){
        if(!m.standing||this.known.has(m)||!isTimber(m))continue
        const d=this.gap(m,p)
        if(d<least){least=d;best=m}
      }
    }
    return best
  }
  // Metres from a point to the box of a member.
  gap(m,p){
    q.copy(p).sub(m.structure.p).applyQuaternion(turn.copy(m.structure.q).conjugate()).sub(m.box.p).applyQuaternion(turn.copy(m.box.q).conjugate())
    const {s}=m.box
    return Math.hypot(Math.max(0,Math.abs(q.x)-s.x/2),Math.max(0,Math.abs(q.y)-s.y/2),Math.max(0,Math.abs(q.z)-s.z/2))
  }
  light(m,p){
    if(this.list.length>=MOST||this.known.has(m))return false
    const {arena}=this
    this.known.add(m)
    this.list.push({m,p:m.p.clone(),heat:.08,since:arena.time,bite:arena.time+TICK*arena.random(),wants:arena.range(...THROUGH),black:false,unpaid:!!arena.unpaid})
    if(this.list.length===1)arena.emit('timberFire',(p??m.p).clone(),2,null,m)
    return true
  }
  // Stacks of wood burn where they lie.
  kindlePile(p,far){
    const {arena}=this
    this.piles=this.piles.filter(o=>arena.time<o.fireUntil&&arena.objects.includes(o))
    if(this.piles.length>=PILES)return false
    let best=null,least=far
    for(const o of arena.objects){
      if(!PILE.test(o.kind)||o.fireUntil>arena.time)continue
      const d=Math.hypot(o.p.x-p.x,o.p.y-p.y,o.p.z-p.z)-Math.max(o.s.x,o.s.z)*.5
      if(d<least){least=d;best=o}
    }
    if(!best)return false
    best.fireUntil=arena.time+90
    this.piles.push(best)
    arena.emit('fire',best.p.clone(),clamp(best.s.y*.5,.8,2.4),UP,best)
    return true
  }
  step(dt){
    const {arena,list}=this
    if((this.wild-=dt)<=0){this.wild=1.5;this.edge()}
    if(!list.length)return
    const {time}=arena,rain=arena.weather?.rain??0
    for(let i=list.length-1;i>=0;i--){
      const f=list[i]
      if(time<f.bite)continue
      f.bite=time+TICK
      if(!f.m.standing||!this.burn(f,rain))list.splice(i,1)
    }
  }
  // Half a second of one member. False if it is over.
  burn(f,rain){
    const {arena}=this,{m}=f
    f.heat=clamp(f.heat+TICK/GROWS*(1-rain*1.5),0,1)
    if(f.heat<=0||rain>.4&&f.heat<.5&&arena.random()<rain*SOAK*.2){this.known.delete(m);return false}
    if(!f.black&&f.heat>.55){f.black=true;charred(m)}
    // Whatever this fire lights belongs to whoever has lit it.
    blame(arena,f.unpaid,()=>this.spread(f,rain))
    m.hp-=m.maxHp*TICK/f.wants*f.heat*(1-rain*.5)
    if(m.hp>0)return true
    blame(arena,f.unpaid,()=>{
      arena.structures.strike(m,m.maxHp+1,m.p.clone(),null)
      arena.emit('timberFalls',m.p.clone(),clamp(m.s.length()*.3,1,4),null,m)
    })
    return false
  }
  spread(f,rain){
    const {arena}=this,{m}=f,{wind}=arena.weather??{},heat=f.heat*(1-rain*SOAK)
    if(arena.random()<TOUCH*heat*2){
      // What it carries is above the flames, so it is the first to catch fire.
      const all=arena.random()<.7&&m.holds.length?m.holds:m.on,next=all[Math.floor(arena.random()*all.length)]
      if(next?.standing&&isTimber(next)&&!this.known.has(next))this.light(next)
      else this.beside(m)
    }
    if(arena.random()>JUMP*heat)return
    const gust=Math.hypot(wind?.x??0,wind?.z??0),far=LEAP+Math.min(9,gust*.7)
    at.copy(m.p).add(q.set(wind?.x??0,0,wind?.z??0).multiplyScalar(gust?Math.min(6,gust*.5)/gust:0))
    const other=this.nearest(at,far,m.structure)
    if(other)this.light(other)
    else if(!this.kindlePile(at,LEAP*.6))this.leave(at)
    this.dust(m)
  }
  beside(m){
    for(const a of m.structure.members)if(a!==m&&a.standing&&!this.known.has(a)&&isTimber(a)&&a.p.distanceTo(m.p)<(a.s.length()+m.s.length())*.42)return this.light(a)
  }
  // Out into the grass and the trees around the village.
  leave(p){
    const {arena}=this
    if(arena.wildfire?.ignite&&arena.random()<.5)arena.wildfire.ignite({x:p.x,y:arena.streetHeight(p),z:p.z},5)
  }
  // Flames beside a silo full of sawdust.
  dust(m){
    const {structures}=this.arena
    for(const s of structures.near(m.p,DUSTY))for(const a of s.members)
      if(a.burst==='dust'&&a.standing&&a.fuel&&this.gap(a,m.p)<DUSTY)return structures.strike(a,a.maxHp*.45,a.p.clone(),null)
  }
  // The forest fire at the edge of a village looks for wood.
  edge(){
    const {wildfire}=this.arena
    if(!wildfire?.burning||!wildfire.heat)return
    const {stock}=this,s=stock[Math.floor(this.arena.random()*stock.length)]
    if(!s)return
    const a=this.arena.random()*Math.PI*2,r=s.radius+9
    at.set(s.p.x+Math.sin(a)*r,s.p.y+1.5,s.p.z+Math.cos(a)*r)
    if(wildfire.heat(at.x,at.z)>.3)blame(this.arena,true,()=>this.ignite(at,12))
  }
  dispose(){this.list.length=this.piles.length=0;this.known.clear();this.arena=null}
}
export const createTimberFire=arena=>arena.structures?new TimberFire(arena):null
