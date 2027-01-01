import {Animal,advance,wrap} from './livestock-animal.js'
import {Fence} from './livestock-fence.js'
import {vec} from './common.js'

// A herd on its pasture: it grazes, rests, drinks, comes to see who stands at the
// fence, and runs when something frightens it. Frightened cattle and horses go
// through a fence. Later they walk back to the gap they have made.
const {atan2,hypot,min,max,floor,abs,PI}=Math
export const WAKE=200,CLOSE=70
const FLEE=14            // seconds until a great fright is over
const HEAVY=new Set(['cow','horse'])
const LIES=new Set(['cow','sheep','goat','horse'])
const MARGIN=1.3
const INWARD={n:[0,1],s:[0,-1],w:[1,0],e:[-1,0]}

export class Pasture{
  constructor(system,plan){
    const {luck,arena}=system
    Object.assign(this,plan)
    this.system=system
    this.x=(plan.left+plan.right)/2
    this.z=(plan.top+plan.bottom)/2
    this.fence=plan.gate?new Fence(arena,plan,luck):null
    this.herds=plan.herds.map(([kind,count,more])=>new Herd(system,this,kind,count,more))
    this.reach=hypot(plan.right-plan.left,plan.bottom-plan.top)/2
    this.asleep=0
    this.near=Infinity
  }
  distance({x,z}){return hypot(max(this.left-x,0,x-this.right),max(this.top-z,0,z-this.bottom))}
  holds(x,z,m=0){return x>this.left+m&&x<this.right-m&&z>this.top+m&&z<this.bottom-m}
  // The gate, in the words of a gap that somebody has broken: a place and the way in.
  entrance(){
    if(!this.gate)return null
    const [side,at]=this.gate,[nx,nz]=INWARD[side]
    return {x:nx>0?this.left:nx<0?this.right:at,z:nz>0?this.top:nz<0?this.bottom:at,nx,nz}
  }
  step(dt,time,eye){
    const d=this.near=this.distance(eye)
    if(d>(this.wild>time?WAKE*1.75:WAKE)){
      if(this.asleep===Infinity)this.asleep=time
      return
    }
    this.blocks??=this.look()
    // Nobody saw them for a while: everybody has found the way home.
    if(this.asleep<Infinity&&time-this.asleep>45)for(const h of this.herds)h.gather()
    this.asleep=Infinity
    for(const h of this.herds)h.step(dt,time,d)
  }
  // What the farm has put on the pasture: a trough, bales, a hen house.
  look(){
    const {arena}=this.system,list=[]
    for(const o of arena.objects??[]){
      if(o.vehicle||o.kind==='fence'||o.kind==='gate'||!this.holds(o.p.x,o.p.z,-1)||!o.s)continue
      list.push({x:o.p.x,z:o.p.z,r:Math.max(o.s.x,o.s.z)*.5,o})
    }
    if(this.trough&&this.rails)list.push({x:this.trough[0],z:this.trough[1],r:1.1,o:null})
    for(const h of this.herds)for(const a of h.members)for(const b of list){
      const x=a.p.x-b.x,z=a.p.z-b.z,l=hypot(x,z)||1,r=b.r+a.rig.long*.55
      if(l<r){a.p.x=b.x+x/l*r;a.p.z=b.z+z/l*r}
    }
    return list
  }
  // Rails or the fence of the farm give way in front of an animal.
  breach(side,x,z,dx,dz,speed){
    if(this.rails)return this.fence.smash(side,x,z,dx,dz,speed)
    const {arena}=this.system,at=vec(x,0,z)
    this.props??=arena.objects.filter(o=>(o.kind==='fence'||o.kind==='gate')&&this.distance(o.p)<4)
    for(const o of this.props)if(!o.active&&hypot(o.p.x-x,o.p.z-z)<o.s.x*.5+.6){
      arena.activate(o)
      if(o.body)arena.kick(o,vec(dx,.35,dz).multiplyScalar(speed*.7*(o.mass||.1)),at.setY(o.p.y+.3))
      this.fence.broken++
      const bay=side.at(x,z)
      for(let i=max(0,bay-3);i<min(side.n,bay+4);i++)side.whole[i]=0
    }
    return true
  }
}

export class Herd{
  constructor(system,pasture,kind,count,more={}){
    const {luck}=system
    this.system=system
    this.pasture=this.place=pasture
    this.kind=kind
    this.members=[]
    this.thirsty=luck.range(20,90)
    this.guests=0
    this.mx=this.mz=0        // where the frightened ones run
    const spots=Array.from({length:1+floor(count/12)},()=>[luck.range(pasture.left,pasture.right),luck.range(pasture.top,pasture.bottom)])
    for(let i=0;i<count;i++){
      const [x,z]=luck.pick(spots),r=(NEAR[kind]??5)*Math.sqrt(count)
      const a=new Animal(kind,{luck,x:0,z:0,yaw:luck.range(-PI,PI),coat:more.coats?.[i%more.coats.length],bells:!!more.bells&&i%2===0})
      a.pasture=pasture
      this.put(a,x+luck.range(-r,r),z+luck.range(-r,r))
      this.members.push(a)
      this.begin(a,luck)
    }
    this.spread()
  }
  // Nobody begins inside of somebody else.
  spread(){
    const {members}=this,r=members[0].rig.long*.95
    for(let round=0;round<12;round++)for(const a of members)for(const b of members){
      const x=a.p.x-b.p.x,z=a.p.z-b.p.z,d=hypot(x,z)
      if(a===b||d>=r)continue
      const k=(r-d)*.5,w=a.id*2.4
      this.put(a,a.p.x+(d>.01?x/d:Math.sin(w))*k,a.p.z+(d>.01?z/d:Math.cos(w))*k)
    }
  }
  begin(a,luck){
    const roll=luck.roll()
    a.until=luck.range(0,9)
    if(LIES.has(this.kind)&&this.kind!=='horse'&&roll<.3){a.state='rest';a.lie=a.stance.lie=1;a.chew=1;a.until=luck.range(8,50)}
    else if(roll<.82){a.state='graze';a.down=a.stance.down=1;a.chew=1}
  }
  inside(v,lo,hi){return max(lo+MARGIN+1,min(hi-MARGIN-1,v))}
  put(a,x,z){
    const f=this.pasture
    a.p.x=this.inside(x,f.left,f.right)
    a.p.z=this.inside(z,f.top,f.bottom)
    a.p.y=this.system.ground(a.p.x,a.p.z)
    a.out=false
    a.heading=a.yaw
  }
  gather(){
    const {luck}=this.system,f=this.pasture
    for(const a of this.members)if(a.out&&!a.loose&&!a.dead){
      this.put(a,luck.range(f.left,f.right),luck.range(f.top,f.bottom))
      a.fear=a.v=a.want=0
      this.begin(a,luck)
    }
  }
  step(dt,time,far){
    const {system,members}=this,{ground,luck}=system,every=far<CLOSE?9:18
    if(time>this.thirsty){
      this.thirsty=time+luck.range(60,130)
      if(this.pasture.trough)for(const a of members)if(luck.roll()<.3&&!a.fear&&!a.out&&!a.loose&&!a.dead&&a.state!=='rest')this.drink(a,time)
    }
    let mx=0,mz=0
    this.guests=0
    for(const a of members){
      if(a.loose||a.dead)continue
      if(a.state==='curious')this.guests++
      if(a.fear>0){mx-=Math.sin(a.yaw);mz-=Math.cos(a.yaw)}
      a.tick++
      if(a.tick%every===0){
        this.think(a,time,every/60)
        // A bell speaks with every other step, and now and then while its cow grazes.
        if(a.bells&&far<110&&luck.roll()<(a.v>.3?.22:.03))system.arena.emit('cowbell',a.p.clone(),1,null,a)
      }
      // Farther away every third step is enough.
      if(far<CLOSE)this.move(a,dt,time,ground)
      else if(a.tick%3===0)this.move(a,dt*3,time,ground)
    }
    this.mx=mx
    this.mz=mz
  }
  move(a,dt,time,ground){
    const {p}=a,x=p.x,z=p.z
    advance(a,dt,time,ground)
    if(a.out)return
    this.hold(a,x,z)
    if(a.v>.05)for(const b of this.pasture.blocks){
      const u=p.x-b.x,w=p.z-b.z,r=b.r+a.rig.wide*.5,d=u*u+w*w
      if(d<r*r&&d>1e-4&&!b.o?.active){const k=r/Math.sqrt(d);p.x=b.x+u*k;p.z=b.z+w*k}
    }
  }
  // The fence: an open bay lets through, a whole one stops, or breaks.
  hold(a,x,z){
    const f=this.pasture,{p}=a,m=a.rig.wide*.5+.25
    if(f.holds(p.x,p.z,m))return
    const dx=p.x-x,dz=p.z-z,side=f.fence?.facing(p.x,p.z,dx,dz,m+.8)
    if(a.fear>0&&side){
      const {luck}=this.system,bold=HEAVY.has(a.kind)?a.v>2.6:a.v>3&&luck.roll()<.02
      if(side.open(p.x,p.z)||bold){
        const l=hypot(dx,dz)||1
        if(!side.open(p.x,p.z)){f.breach(side,p.x,p.z,dx/l,dz/l,a.v);a.v*=.62}
        // Who has begun to go through goes through.
        a.pu=dx/l
        a.pw=dz/l
        a.pt=this.system.time+1.2
        if(!f.holds(p.x,p.z,-.1)){a.out=true;a.gap={x:p.x,z:p.z,nx:-dx/l,nz:-dz/l}}
        return
      }
    }
    p.x=max(f.left+m,min(f.right-m,p.x))
    p.z=max(f.top+m,min(f.bottom-m,p.z))
  }
  think(a,time,dt){
    if(a.fear>0)return this.flee(a,time,dt)
    if(a.out)return this.home(a,time)
    const {luck,visitor}=this.system,d=a.away(visitor.x,visitor.z)
    a.look=a.nod=0
    if(d<30&&visitor.low)this.meet(a,d,time)
    if(time>a.until)this.choose(a,time,luck)
    this.carryOn(a,time,luck)
    this.part(a)
  }
  // Somebody is near: heads go up, the shy ones step back, a quiet guest is visited.
  meet(a,d,time){
    const {visitor,luck}=this.system,{shy}=a.nature,rush=visitor.speed>4.5
    if(d<shy*(rush?3:1)&&(visitor.speed>.9||d<shy*.45)&&a.state!=='evade'||rush&&visitor.wheels&&d<13){
      const k=(rush?11:5)/max(d,.3)
      this.walk(a,a.p.x+(a.p.x-visitor.x)*k,a.p.z+(a.p.z-visitor.z)*k,rush?a.nature.trot*1.4:a.nature.walk*1.5,'evade')
      a.until=time+luck.range(2.5,5)
      return
    }
    const eye=a.bearing(visitor.x,visitor.z)
    if(d<16&&a.state!=='rest'&&a.want===0&&(a.id*7+floor(time/6))%3===0){a.look=eye;a.down=0}
    else if(d<9&&a.state==='rest')a.look=eye
    if(visitor.still>4&&this.guests<5&&d<26&&a.state!=='curious'&&a.kind!=='sheep'&&a.kind!=='hen'&&a.stance.lie<.2&&luck.roll()<.12){
      a.state='curious'
      a.until=time+luck.range(14,30)
      this.guests++
    }
  }
  walk(a,x,z,speed,state='walk'){
    const f=this.pasture
    a.state=state
    a.lie=0
    a.down=0
    a.go(this.inside(x,f.left,f.right),this.inside(z,f.top,f.bottom),speed)
  }
  drink(a,time){
    const [x,z]=this.pasture.trough,{luck}=this.system,w=luck.range(0,2*PI),r=a.rig.long*.62+.5
    this.walk(a,x+Math.sin(w)*r,z+Math.cos(w)*r,a.nature.walk*1.2,'drink')
    a.until=time+luck.range(25,45)
  }
  choose(a,time,luck){
    const roll=luck.roll(),{walk,herd}=a.nature
    a.chew=1
    if(LIES.has(a.kind)&&a.kind!=='horse'&&roll<.16&&a.state!=='evade'){
      a.state='rest'
      a.lie=1
      a.down=0
      a.stop()
      a.until=time+luck.range(25,70)
      return
    }
    a.lie=0
    if(roll<.5){
      // A step or two further, the nose in the grass.
      const w=a.yaw+luck.range(-.8,.8),r=luck.range(.8,3.4)
      this.walk(a,a.p.x-Math.sin(w)*r,a.p.z-Math.cos(w)*r,walk*.5,'browse')
      a.down=1
      a.until=time+luck.range(4,9)
    }else if(roll<.62){
      const b=luck.pick(this.members)
      this.walk(a,b.p.x+luck.range(-herd,herd)*.6,b.p.z+luck.range(-herd,herd)*.6,walk)
      a.until=time+luck.range(8,22)
    }else if(roll<.74){
      a.state='stand'
      a.down=0
      a.stop()
      a.until=time+luck.range(3,8)
    }else{
      a.state='graze'
      a.down=1
      a.stop()
      a.until=time+luck.range(6,20)
    }
  }
  carryOn(a,time,luck){
    const {visitor}=this.system
    if(a.state==='curious'){
      const d=a.away(visitor.x,visitor.z),stay=2.1+a.rig.long*.55+a.id%3*.7
      a.look=a.bearing(visitor.x,visitor.z)
      a.down=0
      if(!visitor.low||visitor.speed>2.5){a.state='stand';a.until=time+2;a.stop();return}
      if(d>stay+.5){
        const w=(a.id%7-3)*.32,k=stay/d,u=(a.p.x-visitor.x)*k,v=(a.p.z-visitor.z)*k
        this.walk(a,visitor.x+u*Math.cos(w)-v*Math.sin(w),visitor.z+v*Math.cos(w)+u*Math.sin(w),a.nature.walk*(d>10?1.15:.8),'curious')
      }else{a.stop();a.turnTo(visitor.x,visitor.z);a.nod=-.12+.1*Math.sin(time*1.7+a.id)}
      if(a.away(a.gx,a.gz)<.5)a.stop()
      return
    }
    if(a.want>0){
      a.turnTo(a.gx,a.gz)
      if(a.away(a.gx,a.gz)<.35+a.v*.3){
        a.stop()
        if(a.state==='drink'){
          const [x,z]=this.pasture.trough
          a.turnTo(x,z)
          a.down=.62
          a.chew=1
        }else if(a.state!=='evade'){a.state='graze';a.down=1}
      }
    }else if(a.state==='drink'&&this.pasture.trough)a.turnTo(this.pasture.trough[0],this.pasture.trough[1])
  }
  // Nobody stands in anybody else, and nobody in the trough.
  part(a){
    const wide=a.rig.long*.42+.15
    let ux=0,uz=0
    for(const b of this.members){
      if(b===a||b.dead)continue
      const x=a.p.x-b.p.x,z=a.p.z-b.p.z,d=x*x+z*z,r=wide*2
      if(d>=r*r||d<1e-6)continue
      const l=Math.sqrt(d),k=(r-l)/r/l
      ux+=x*k
      uz+=z*k
    }
    for(const b of this.pasture.blocks){
      if(b.o?.active)continue
      const x=a.p.x-b.x,z=a.p.z-b.z,l=hypot(x,z),r=b.r+a.rig.long*.32
      if(l<r&&l>.01){ux+=x/l*2*(r-l);uz+=z/l*2*(r-l)}
    }
    const l=hypot(ux,uz)
    if(l<.12||a.stance.lie>.15)return
    if(a.want>0)a.heading=wrap(a.heading+max(-.7,min(.7,wrap(atan2(-ux,-uz)-a.heading)))*min(1,l*2))
    else if(l>.3&&a.state!=='evade'){this.walk(a,a.p.x+ux/l*1.4,a.p.z+uz/l*1.4,a.nature.walk*.6,'shift');a.until=this.system.time+3}
  }
  // The dog works: whoever is close to it goes to the middle of the flock.
  driven(dog,x,z,time){
    for(const a of this.members){
      if(a.fear>0||a.out||a.loose||a.dead)continue
      const d=a.away(dog.p.x,dog.p.z)
      if(d>11)continue
      const u=(a.p.x-dog.p.x)/Math.max(d,.5),w=(a.p.z-dog.p.z)/Math.max(d,.5)
      this.walk(a,a.p.x+(x-a.p.x)*.55+u*5,a.p.z+(z-a.p.z)*.55+w*5,d<5?a.nature.trot*1.5:a.nature.trot,'evade')
      a.until=time+2.4
    }
  }
  // ---- fright ----
  startle(a,x,z,power,time){
    if(a.loose||a.dead)return
    const {luck}=this.system,was=a.fear
    a.fear=min(1.25,max(a.fear,power*luck.range(.8,1.15)))
    a.sx=x
    a.sz=z
    a.lie=a.sit=a.down=a.look=0
    a.state='flee'
    a.freeze=was>0?0:luck.range(0,.35)
    this.pasture.wild=time+22
  }
  flee(a,time,dt){
    const {luck,arena}=this.system,f=this.pasture,{run,trot}=a.nature
    a.fear=max(0,a.fear-dt/FLEE)
    a.raise=HEAVY.has(a.kind)||a.kind==='goat'?.55:0
    a.chew=0
    if((a.freeze-=dt)>0)return
    if(a.fear<=0){
      a.raise=0
      a.state='stand'
      a.stop()
      a.until=time+luck.range(3,7)
      a.stray=time+luck.range(9,22)
      return
    }
    if(time<a.pt){
      a.heading=atan2(-a.pu,-a.pw)
      a.want=run*.8
      return
    }
    let u=a.p.x-a.sx,w=a.p.z-a.sz
    const l=hypot(u,w)||1,herd=hypot(this.mx,this.mz)
    u/=l
    w/=l
    // The way of the others counts nearly as much as the danger.
    if(herd>1){u+=this.mx/herd*.75;w+=this.mz/herd*.75}
    for(const b of this.members)if(b!==a&&!b.dead){
      const x=a.p.x-b.p.x,z=a.p.z-b.p.z,d=x*x+z*z,r=a.rig.long*.85
      if(d<r*r&&d>1e-6){const k=1.1*(r-Math.sqrt(d))/r/Math.sqrt(d);u+=x*k;w+=z*k}
    }
    if(!a.out)this.along(a,f,u,w)
    else a.heading=atan2(-u,-w)
    a.heading+=luck.range(-.16,.16)
    a.want=a.fear>.25?run*(.62+.38*min(1,a.fear))*(.88+a.id%5*.05):trot
    if(a.out)this.system.avoid(a)
    if(luck.roll()<.035)arena.emit('animalFlee',a.p.clone(),1,null,a)
  }
  // Inside of a fence the timid run along it, the heavy ones into it.
  along(a,f,u,w){
    const ahead=2.2+a.v*.6,x=a.p.x+u*ahead,z=a.p.z+w*ahead
    if(!f.holds(x,z,.8)&&!(HEAVY.has(a.kind)&&a.fear>.3&&f.fence)){
      const side=f.fence?.facing(a.p.x,a.p.z,u,w,ahead+1)
      if(!(side&&side.open(x,z))){
        if((x<f.left+.8&&u<0)||(x>f.right-.8&&u>0)){u=0;w=w||(a.id&1?1:-1)}
        if((z<f.top+.8&&w<0)||(z>f.bottom-.8&&w>0)){w=0;u=abs(u)>.05?u:(a.id&1?1:-1)}
      }
    }
    a.heading=atan2(-u,-w)
  }
  // The way back: to the gap, then through it.
  home(a,time){
    a.look=0
    a.raise=0
    if(time<(a.stray??0))return
    const g=a.gap??{x:this.pasture.x,z:this.pasture.z,nx:0,nz:0}
    const past=(a.p.x-g.x)*g.nx+(a.p.z-g.z)*g.nz,aside=abs((a.p.x-g.x)*g.nz-(a.p.z-g.z)*g.nx)
    if(this.pasture.holds(a.p.x,a.p.z,1.2)){a.out=false;a.stop();a.state='stand';a.until=time+1;return}
    const k=past<-3&&aside>1.6?-2.4:4
    a.state='home'
    a.down=0
    a.go(g.x+g.nx*k,g.z+g.nz*k,a.nature.walk*1.35)
    this.system.avoid(a)
  }
}
const NEAR={cow:4.6,horse:5,sheep:2.1,goat:2.4,hen:1.4,rooster:2}
