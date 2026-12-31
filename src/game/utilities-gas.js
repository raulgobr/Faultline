import {ID,MAT as M,UP,clamp,part,vec} from './common.js'
import {blame} from './score.js'

// Gas from broken lines. A leak hisses until a spark or a fire finds it, then
// burns like a torch. Now and then the fire runs back into the line and lifts
// one manhole cover after the other.
export const FLAMES=6
const LEAKS=8
const HISS=38,BURNS=[48,72]       // seconds without a spark, and in flames
const SPARK=[1.4,6.5]
// --- the row of covers ---
export const COVERS=6,BEAT=.5
const HEAVE=5.2                   // metres in which cars are lifted
const IRON=0x3a3d40,ROAD=0x4a4c51
// What lights a leak, and from how far away: flames, then sparks.
const HOT={blast:9,fire:9,petrolBurn:9,petrolBlast:14,gasBurst:9,ignite:9,chargeBlow:9,transformerBlow:9,lightning:14,
  spark:2,snap:2,pierce:2,crumple:3}
const FLAME=6.5                   // metres

const push=vec()

export class Gas{
  constructor(arena,net,random){
    Object.assign(this,{arena,net,random})
    // {p,dir,r,age,life,lit,spark,out,runs,unpaid}. `out` is set when it is over.
    this.leaks=[]
    this.chain=null
    this.flames=0
    this.chains=0                 // rows so far, for the statistics of a run
  }
  get busy(){return this.leaks.length>0||this.chain!==null}
  between([a,b]){return a+(b-a)*this.random()}

  // Opens the line at a point {axis,line,x,z}. `runs`: the fire may follow it.
  open(pipe,{spark=this.random()<.86?this.between(SPARK):Infinity,runs=false}={}){
    const {arena,leaks}=this
    if(leaks.length>=LEAKS||leaks.some(a=>(a.p.x-pipe.x)**2+(a.p.z-pipe.z)**2<49))return null
    const p=vec(pipe.x,0,pipe.z),lean=(this.random()-.5)*.3
    p.y=arena.streetHeight(p)+.05
    const leak={p,pipe,dir:vec(lean,1,(this.random()-.5)*.3).normalize(),r:1,age:0,life:HISS,lit:false,spark,
      out:false,runs,unpaid:!!arena.unpaid}
    leaks.push(leak)
    arena.emit('gasJet',p.clone(),1,leak.dir,leak)
    arena.crowd?.nearby(p,12,a=>arena.crowd.alarm(a,p))
    return leak
  }
  light(leak){
    if(leak.lit||leak.out)return
    if(this.flames>=FLAMES){leak.spark=Infinity;return}
    this.flames++
    leak.lit=true
    leak.age=0
    leak.life=this.between(BURNS)
    leak.r=.85+.4*this.random()
    blame(this.arena,leak.unpaid,()=>{
      this.arena.emit('gasBurst',leak.p.clone(),2.4,leak.dir,leak)
      // The same jet again, now as a flame of so many metres.
      leak.high=FLAME*leak.r
      this.arena.emit('gasJet',leak.p.clone(),leak.high,leak.dir,leak)
      this.heave(leak.p,.6)
    })
    if(leak.runs&&!this.chain)this.run(leak)
  }
  step(dt){
    const {leaks}=this
    let n=0
    for(let i=0;i<leaks.length;i++){
      const a=leaks[i]
      a.age+=dt
      if(!a.lit&&a.age>=a.spark)this.light(a)
      if(a.age<a.life){leaks[n++]=a;continue}
      a.out=true
      if(a.lit)this.flames--
    }
    leaks.length=n
    if(this.chain&&this.arena.time>=this.chain.at)this.pop(this.chain)
  }
  // Something burns or blows up at p.
  hear(kind,p,size){
    const reach=HOT[kind]
    if(!reach)return
    for(const a of this.leaks)if(!a.lit&&a.p.distanceToSquared(p)<(reach+Math.min(size,reach))**2)a.spark=Math.min(a.spark,a.age+.12)
  }

  // --- the fire in the line -------------------------------------------------

  // Along the street, to the side on which it goes on for longer.
  run(leak){
    const ways=[1,-1].map(sign=>this.net.shafts(leak.pipe,sign,COVERS))
    if(this.random()<.5)ways.reverse()
    const shafts=ways[1].length>ways[0].length?ways[1]:ways[0]
    if(shafts.length<2)return null
    const count=Math.min(shafts.length,COVERS-1+Math.round(this.random()))
    this.chains++
    return this.chain={shafts:shafts.slice(0,count),next:0,at:this.arena.time+.9,unpaid:leak.unpaid,
      // Which one of them breaks into a cellar.
      cellar:this.random()<.6?Math.floor(this.random()*count):-1}
  }
  pop(chain){
    const {x,z}=chain.shafts[chain.next],p=vec(x,0,z)
    chain.at+=BEAT
    blame(this.arena,chain.unpaid,()=>{
      this.lift(p)
      if(chain.next===chain.cellar)this.cellar(p)
    })
    if(++chain.next===chain.shafts.length)this.chain=null
  }
  lift(p){
    const {arena}=this
    p.y=arena.streetHeight(p)+.1
    const bowl=arena.craters.hit(p,5.4)
    arena.emit('gasBurst',p.clone(),1.6,UP)
    if(bowl)arena.excavate(bowl,p)
    this.cover(p)
    this.slabs(p)
    this.heave(p,1)
    arena.crowd?.impact(p,2.6,6)
  }
  cover(p){
    const {arena}=this,s=vec(.78,.09,.78)
    arena.addRubble({p:p.clone().setY(p.y+.35),q:ID.clone(),s,mass:.085,kind:'rubble',active:true,rubble:true,
      parts:[part(0,0,0,s.x,s.y,s.z,IRON,M.METAL,ID,'drum'),part(0,.05,0,.56,.02,.56,IRON,M.METAL,ID,'drum')]},
      push.set((this.random()-.5)*3.4,14.5+5*this.random(),(this.random()-.5)*3.4))
  }
  slabs(p){
    const {arena}=this,count=2+Math.round(this.random())
    for(let i=0;i<count;i++){
      const a=6.283*(i+this.random()*.7)/count,cos=Math.cos(a),sin=Math.sin(a)
      const slab=part(p.x+cos*1.1,p.y+.3,p.z+sin*1.1,.9+.7*this.random(),.2,.7+.6*this.random(),ROAD,M.CONCRETE)
      arena.piece(slab,push.set(cos*(2+2*this.random()),6+4*this.random(),sin*(2+2*this.random())),true)
    }
  }
  // Cars go up and land hard, but the street is not mined: no fireball of
  // petrol under every one of them.
  heave(p,strength){
    const {arena}=this
    for(let i=arena.objects.length-1;i>=0;i--){
      const o=arena.objects[i]
      if(!o.vehicle||o.kind==='boat'||!o.collider||Math.abs(o.p.x-p.x)>HEAVE+3||Math.abs(o.p.z-p.z)>HEAVE+3||o.p.y>p.y+4)continue
      const dx=o.p.x-p.x,dz=o.p.z-p.z,d=Math.max(0,Math.hypot(dx,dz)-Math.min(o.s.x,o.s.z)*.4)
      if(d>=HEAVE)continue
      this.throwCar(o,p,strength*(1-d/HEAVE)*Math.min(1,1.9/o.mass),dx,dz)
    }
  }
  throwCar(o,p,force,dx,dz){
    const {arena}=this
    if(o.military){
      if(force>.12)arena.response?.damage(o,p,force*46,UP)
      if(!o.active)return
    }else arena.activate(o)
    if(!o.body||!o.active)return
    const v=o.body.linvel(),l=Math.hypot(dx,dz)||1,out=2.2*force
    o.body.setLinvel(push.set(v.x+dx/l*out,Math.max(v.y,0)+9*force,v.z+dz/l*out),true)
    // The end over the shaft goes up first.
    o.body.setAngvel(push.set(-dz/l*1.9*force,(this.random()-.5)*force,dx/l*1.9*force),true)
    if(!o.military)arena.damageVehicle(o,push.set(o.p.x-dx*.4,o.p.y-o.s.y*.5,o.p.z-dz*.4).clone(),UP,clamp(force*.5,.05,.4))
  }
  // Gas in a cellar: the ground floor of the nearest house burns.
  cellar(p){
    const {arena}=this
    let best=null,near=15
    for(const b of arena.city.towers){
      if(!b.rows.length)continue
      const d=Math.max(Math.abs(p.x-b.x)-b.w*.5,Math.abs(p.z-b.z)-b.d*.5)
      if(d<near){near=d;best=b}
    }
    if(best)arena.emit('ignite',vec(clamp(p.x,best.x-best.w*.5+.6,best.x+best.w*.5-.6),(best.base??0)+1.6,
      clamp(p.z,best.z-best.d*.5+.6,best.z+best.d*.5-.6)),2,null,best)
  }
}
