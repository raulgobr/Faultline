import {groundAt} from './world.js'
import {openWater,surfaceAt} from './sealife-waters.js'

// Ducks and swans. A raft is one group of them on the water. It drifts about its
// place, every bird in its own way: it dips its head, stands on it, or cleans its
// back. Somebody who comes close makes them paddle away. A shock drives them up: a
// run over the water, a low arc, and down again a hundred metres further, or away
// for a while if it was the second one.
export const SWIM=1,FLY=2,GONE=0
const DIP=1,UPEND=2,PREEN=3
const {sin,cos,atan2,min,max,abs,hypot,PI}=Math
const TAU=PI*2
// Metres per second, m/s in the air, beats of the wings a second, metres that the run
// over the water and the climb take.
const WAYS={duck:{paddle:.5,hurry:1.5,fly:15.5,beat:8.2,run:3,climb:42,high:7},swan:{paddle:.55,hurry:1.3,fly:14,beat:3.3,run:16,climb:70,high:9}}
const AWAY=300,HIGH=24                // metres of the way out, and above the water
const NERVES=26                       // seconds in which a second shock is one too many
const clamp=(x,a,b)=>x<a?a:x>b?b:x
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const around=a=>a-TAU*Math.round(a/TAU)
const names={drake:['drake','drakeFly'],hen:['hen','henFly'],duckling:['duckling','duckling'],swan:['swan','swanFly']}

function bird(who,one,dice){
  return {who,rest:names[who][0],air:names[who][1],one,size:.94+.12*dice(),shade:.93+.1*dice(),state:SWIM,x:0,y:0,z:0,yaw:0,pitch:0,roll:0,speed:0,
    ox:0,oz:0,phase:dice()*TAU,act:0,wait:2+dice()*9,until:0,neck:0,head:0,beat:0,lead:null,
    vx:0,vy:0,vz:0,delay:0,sx:0,sz:0,ex:0,ez:0,long:1,way:0,high:0,arc:0}
}
function crewOf({kind,pairs,hens,young},dice){
  const list=[]
  for(let i=0;i<pairs;i++)kind==='swan'?list.push(bird('swan',i*2,dice),bird('swan',i*2+1,dice)):list.push(bird('drake',i,dice),bird('hen',i,dice))
  for(let i=0;i<hens;i++)list.push(bird('hen',pairs+i,dice))
  const mother=list.at(-1)
  for(let i=0;i<young;i++){
    const m=bird('duckling',i,dice)
    m.lead=mother
    list.push(m)
  }
  return list
}

export class Raft{
  constructor(sea,home){
    Object.assign(this,{sea,home,kind:home.crew.kind,way:WAYS[home.crew.kind],members:crewOf(home.crew,sea.arena.random)})
    this.spread=this.kind==='swan'?2.6:1.9
    this.alive=false
  }
  // Somebody comes near: they have been here all the time.
  wake(){
    const {home,members}=this,dice=this.sea.arena.random
    Object.assign(this,{x:home.x,z:home.z,cx:home.x,cz:home.z,alive:true,away:false,aloft:0,left:0,hurry:0,shocked:-99,wait:0,y:0})
    this.level=this.y=surfaceAt(this.sea.arena,this.x,this.z)
    for(const m of members){
      Object.assign(m,{state:SWIM,act:0,pitch:0,roll:0,neck:0,head:0,beat:0,speed:0,vx:0,vy:0,vz:0,yaw:dice()*TAU})
      this.spot(m)
      m.x=this.x+m.ox;m.z=this.z+m.oz;m.y=this.level
    }
    this.left=members.length
  }
  // Another place within the raft.
  spot(m){
    const dice=this.sea.arena.random
    if(m.lead){m.ox=m.lead.ox-.5-m.one*.22+dice()*.2;m.oz=m.lead.oz+(dice()-.5)*.9;return}
    const a=dice()*TAU,r=this.spread*Math.sqrt(dice())*(this.members.length>6?1.5:1)
    m.ox=cos(a)*r;m.oz=sin(a)*r
  }
  step(dt){
    const level=surfaceAt(this.sea.arena,this.x,this.z)
    if(level===-Infinity||this.home.shut&&!this.away){
      this.home.shut=true
      if(!this.away)this.rise(this.x+1,this.z,true)
    }else this.level=this.y=level
    if(this.hurry>0)this.hurry-=dt
    if(!this.aloft)this.stray(dt)
    for(let i=0;i<this.members.length;i++){
      const m=this.members[i]
      if(m.state===SWIM)this.swim(m,dt)
      else if(m.state===FLY)this.fly(m,dt)
    }
  }
  stray(dt){
    const dx=this.gx-this.x,dz=this.gz-this.z,d=hypot(dx,dz)
    if((this.wait-=dt)<=0||!(d>.6)){
      const dice=this.sea.arena.random,a=dice()*TAU,r=this.home.stray*Math.sqrt(dice())
      this.gx=this.cx+cos(a)*r;this.gz=this.cz+sin(a)*r
      if(!openWater(this.gx,this.gz,3)){this.gx=this.cx;this.gz=this.cz}
      this.wait=14+dice()*26
      return
    }
    const v=(this.hurry>0?this.way.hurry*.9:.2)*dt/d
    this.x+=dx*min(1,v);this.z+=dz*min(1,v)
  }
  // Who lives in the middle of the city hopes for bread: closer to somebody who stands still.
  greet(x,z){
    const d=hypot(this.x-x,this.z-z)||1,c=(this.x-x)/d,s=(this.z-z)/d
    for(let r=4;r<=12;r+=2){
      if(r>d-1||!openWater(x+c*r,z+s*r,2))continue
      this.gx=x+c*r;this.gz=z+s*r;this.wait=9
      return
    }
  }
  // Away from whoever comes, but without haste.
  shy(x,z){
    let dx=this.x-x,dz=this.z-z
    const d=hypot(dx,dz)||1
    dx/=d;dz/=d
    for(const turn of [0,.8,-.8,1.6,-1.6]){
      const c=cos(turn),s=sin(turn),gx=this.x+(dx*c-dz*s)*9,gz=this.z+(dx*s+dz*c)*9
      if(!openWater(gx,gz,3))continue
      this.gx=gx;this.gz=gz;this.wait=6;this.hurry=5
      return
    }
  }
  swim(m,dt){
    const {way}=this,dice=this.sea.arena.random,t=this.sea.time
    const px=m.lead&&m.lead.state===SWIM?m.lead.x-cos(m.lead.yaw)*(.45+.24*m.one)+sin(m.one*2.4)*.14:this.x+m.ox
    const pz=m.lead&&m.lead.state===SWIM?m.lead.z+sin(m.lead.yaw)*(.45+.24*m.one)+cos(m.one*1.9)*.14:this.z+m.oz
    const dx=px-m.x,dz=pz-m.z,d=hypot(dx,dz),most=this.hurry>0?way.hurry:way.paddle*(m.lead?1.5:1)
    const off=around(atan2(-dz,dx)-m.yaw),busy=m.act===UPEND||m.act===PREEN&&!this.hurry
    const want=busy||d<.3?.03:min(most,d*.55)*max(.12,cos(off))
    const turn=d<.3||busy?.09*sin(t*.31+m.phase):clamp(off*1.6,-1.5,1.5)
    m.speed+=(want-m.speed)*min(1,dt*(m.speed>want+.5?1.1:1.9))
    m.yaw+=turn*dt
    m.vx=cos(m.yaw)*m.speed;m.vz=-sin(m.yaw)*m.speed;m.vy=0
    m.x+=m.vx*dt;m.z+=m.vz*dt
    const swell=sin(t*1.55+m.x*.7+m.phase*.2),deep=m.act===UPEND?ease((m.wait>0?m.until-m.wait:0)*1.4)*ease(m.wait*1.4):0
    m.y=this.level+swell*.014-deep*.05
    m.pitch+=(-1.28*deep+swell*.018-m.pitch)*min(1,dt*8)
    m.roll=.03*sin(t*1.1+m.phase)
    this.habits(m,dt,dice)
  }
  // What it does besides: nothing, for most of the time.
  habits(m,dt,dice){
    if((m.wait-=dt)<=0){
      if(m.act||this.hurry>0){m.act=0;m.wait=3+dice()*9}
      else{
        const r=dice()
        m.act=r<.5?DIP:r<.74&&this.kind==='duck'&&!m.lead?UPEND:r<.9?PREEN:0
        m.wait=m.until=m.act===DIP?1.1+dice()*1.8:m.act===UPEND?2.4+dice()*2:3+dice()*4
        if(dice()<.5)this.spot(m)
      }
    }
    const k=min(1,dt*4.5),neck=m.act===DIP?.98:m.act===UPEND?.5:m.act===PREEN?.42:this.hurry>0?-.18:.03*sin(m.phase+this.sea.time*.9)
    m.neck+=(neck-m.neck)*k
    m.head+=((m.act===PREEN?.95*(m.one&1?1:-1):.25*sin(this.sea.time*.37+m.phase*2))-m.head)*k
  }

  // A shock at x, z. `far` when they will not come back.
  rise(x,z,far=false){
    if(this.aloft||!this.alive)return 0
    const {sea}=this,{random}=sea.arena,again=sea.time-this.shocked<NERVES
    this.shocked=sea.time
    const end=far||again?null:this.landing(x,z)
    this.away=!end
    const to=end??this.wayOut(x,z),bow=(random()<.5?-1:1)*(.07+.09*random())
    for(const m of this.members){
      if(m.state!==SWIM)continue
      if(m.lead){
        // The young ones cannot fly yet. They dive, and that is the last of them.
        m.state=GONE
        this.left--
        continue
      }
      const ex=to.x+m.ox*1.4,ez=to.z+m.oz*1.4
      Object.assign(m,{state:FLY,act:0,neck:0,head:0,delay:random()*.55+hypot(m.x-x,m.z-z)*.006,sx:m.x,sz:m.z,ex,ez,long:max(1,hypot(ex-m.x,ez-m.z)),way:0})
      m.high=(this.away?HIGH:this.way.high)*(.85+.3*random())
      m.arc=m.long*bow*(.9+.2*random())
      this.aloft++
    }
    if(this.aloft&&!this.away){this.x=this.cx=this.gx=to.x;this.z=this.cz=this.gz=to.z}
    return this.aloft
  }
  // Open water away from the shock, with nothing but water on the way there.
  landing(x,z){
    const {random}=this.sea.arena,from=atan2(this.z-z,this.x-x)
    for(let n=0;n<9;n++){
      const a=from+(random()-.5)*(.9+n*.35),d=(150-n*8)*(.85+.3*random()),c=cos(a),s=sin(a)
      const tx=this.x+c*d,tz=this.z+s*d
      if(openWater(tx,tz,9)&&openWater(this.x+c*d*.5,this.z+s*d*.5,5)&&openWater(this.x+c*d*.8,this.z+s*d*.8,5)&&
        abs(surfaceAt(this.sea.arena,tx,tz)-this.level)<1)return {x:tx,z:tz}
    }
    return null
  }
  // Where they leave: as far as possible over the water.
  wayOut(x,z){
    const from=atan2(this.z-z,this.x-x)
    let best=from,most=-9
    for(let n=0;n<9;n++){
      const a=from+(n+1>>1)*(n&1?.33:-.33)
      let wet=-n*.12
      for(const d of [40,90,150,220])if(openWater(this.x+cos(a)*d,this.z+sin(a)*d,8))wet++
      if(wet>most){most=wet;best=a}
    }
    return {x:this.x+cos(best)*AWAY,z:this.z+sin(best)*AWAY}
  }
  fly(m,dt){
    if(m.delay>0){
      m.delay-=dt
      m.neck+=(-.3-m.neck)*min(1,dt*9)
      if(m.delay>0)return
      m.speed=2.4
      this.sea.splash(m.x,m.z,this.level,.45)
    }
    const {way,away}=this,left=m.long-m.way
    m.speed+=((away?way.fly:min(way.fly,4.2+max(0,left)*.4))-m.speed)*min(1,dt*1.3)
    m.way+=m.speed*dt
    const k=min(1,m.way/m.long),ux=(m.ex-m.sx)/m.long,uz=(m.ez-m.sz)/m.long,side=m.arc*sin(PI*k)
    const up=ease((m.way-way.run)/way.climb),down=away?1:ease(left/way.climb)
    const x=m.sx+ux*m.way-uz*side,z=m.sz+uz*m.way+ux*side
    let y=this.level+m.high*up*down+.1*min(1,m.way)
    // Around the lakes the land rises.
    if(away)y=max(y,groundAt(x,z)+7*up)
    m.vx=(x-m.x)/dt;m.vy=(y-m.y)/dt;m.vz=(z-m.z)/dt
    m.x=x;m.y=y;m.z=z
    const yaw=atan2(-m.vz,m.vx),rate=around(yaw-m.yaw),soft=min(1,dt*6),near=!away&&left<14?1-max(0,left)/14:0
    m.yaw+=rate*min(1,dt*9)
    m.pitch+=(atan2(m.vy,max(3,m.speed))*.8+.5*near-m.pitch)*soft
    m.roll+=(clamp(m.arc/m.long*6*sin(PI*k),-.5,.5)*(1-near)-m.roll)*soft
    m.neck+=(.06-.25*near-m.neck)*soft
    m.head*=1-soft
    m.phase+=dt*TAU*way.beat*(.9+.02*m.one)
    m.beat=sin(m.phase)*(near?.85:.72)+.08+.2*near
    if(away?m.way>=m.long||this.sea.beyond(m.x,m.z,270):k>=1)this.end(m)
  }
  end(m){
    this.aloft--
    if(this.away){m.state=GONE;this.left--;return}
    Object.assign(m,{state:SWIM,speed:min(m.speed,3.2),roll:0,act:0,wait:2+this.sea.arena.random()*7,y:this.level})
    this.sea.splash(m.x,m.z,this.level,.5)
  }
  // One of them has been hit.
  lose(m){
    if(m.state===FLY)this.aloft--
    m.state=GONE
    this.left--
  }
}
