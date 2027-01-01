import {vec} from './common.js'
import {inBay,openWater,surfaceAt} from './sealife-waters.js'

// The school of dolphins of the bay. There is one, and it comes to whoever is near
// the sea: it swims past in arcs, shows its backs as it breathes and now and then
// one of them leaps. It goes along with a boat that the player drives fast, on both
// sides of the bow. After a bang it is gone for a minute.
const {sin,cos,atan2,min,max,abs,hypot,PI}=Math
const TAU=PI*2
export const FAR=0,CRUISE=1,RIDE=2,DEEP=3
const MOST=7
const PACE=3.7,FASTEST=17             // m/s
const SWIMS=-1.55,DIVES=-7            // metres of its spine below the surface
const SPRING=9,DRAG=5.2,G=9.81
const FAST=4.5,SLOW=2.6               // m/s of a boat that they join, and leave
const ELBOW=1.5                       // metres between a boat and somebody who leaps
const LOST=340                        // metres from the player at which they are gone
const clamp=(x,a,b)=>x<a?a:x>b?b:x
const around=a=>a-TAU*Math.round(a/TAU)
const member=one=>({one,rest:'dolphin',size:1,shade:1,x:0,y:0,z:0,rel:SWIMS,yaw:0,pitch:0,roll:0,speed:0,phase:0,
  wait:0,breath:0,blown:true,leaping:false,out:false,beat:0,turn:0,bend:0,ahead:0,side:0,off:0,vx:0,vy:0,vz:0,dead:false})
// The boat that the player steers, or null.
export const steered=player=>{const o=player?.craft?.obj;return o?.craft&&o.helm&&!o.under?o:null}

export class Pod{
  constructor(sea){
    Object.assign(this,{sea,kind:'dolphin',state:FAR,alive:false,members:Array.from({length:MOST},(_,i)=>member(i)),count:0,
      x:0,y:0,z:0,yaw:0,turn:0,speed:PACE,quiet:5,due:0,tries:0,left:0,idle:0,near:0,only:0,boat:null})
  }
  // Looks for a place where they can come from. Nothing of it costs a dice roll until
  // there is one, so a city far from the sea stays as it was.
  arrive(eye){
    const {sea}=this,{arena,player}=sea,boat=steered(player),fast=boat&&abs(boat.helm.run)>FAST
    if(!fast&&eye.y>130)return false
    const a=fast?boat.yaw+PI+.5*((this.tries++%5)-2):this.tries++*2.39996,d=fast?58:80+(this.tries*37)%90
    const from=fast?boat.p:eye,x=from.x+cos(a)*d,z=from.z-sin(a)*d
    if(!inBay(z)||!openWater(x,z,17))return false
    const dice=arena.random
    this.count=4+Math.floor(dice()*4)
    Object.assign(this,{state:CRUISE,alive:true,x,z,y:surfaceAt(arena,x,z),turn:0,speed:PACE,idle:0,
      yaw:fast?boat.yaw:atan2(-(eye.z-z),eye.x-x)+(dice()<.5?-1:1)*(.35+.4*dice())})
    for(let i=0;i<this.count;i++){
      const m=this.members[i],small=i===this.count-1&&i>3
      Object.assign(m,{dead:false,size:small?.68:.93+.13*dice(),shade:.92+.12*dice(),rel:SWIMS-1,vy:0,yaw:this.yaw,pitch:0,roll:0,speed:PACE,
        phase:dice()*TAU,wait:3+dice()*12,breath:.6+i*.5+dice()*2,leaping:false,out:false})
      // Side by side and a little behind, in pairs.
      m.ahead=-1.9*i+dice()*1.2;m.side=(i&1?1:-1)*(1.1+.55*i)
      m.x=x+cos(this.yaw)*m.ahead+sin(this.yaw)*m.side
      m.z=z-sin(this.yaw)*m.ahead+cos(this.yaw)*m.side
      m.y=this.y+m.rel
    }
    return true
  }
  // Down and away, and for so many seconds nobody sees them again.
  scare(x,z,seconds=45){
    const {sea}=this
    if(this.state===FAR)return 0
    this.quiet=max(this.quiet,sea.time+seconds+30*sea.arena.random())
    if(this.state===DEEP)return 0
    Object.assign(this,{state:DEEP,left:5,boat:null,yaw:atan2(-(this.z-z),this.x-x),speed:8.5})
    return this.count
  }
  leave(seconds){
    this.state=FAR
    this.alive=false
    this.boat=null
    this.quiet=max(this.quiet,this.sea.time+seconds)
  }
  step(dt,eye){
    const {sea}=this
    if(this.state===FAR){
      if(sea.time<this.quiet||(this.due-=dt)>0)return
      this.due=this.arrive(eye)?.2:.7
      return
    }
    if((this.due-=dt)<=0){this.due=.2;this.decide(eye,.2)}
    if(this.state===FAR)return
    this.y=surfaceAt(sea.arena,this.x,this.z)
    if(this.state===DEEP){
      if((this.left-=dt)<=0)return this.leave(0)
    }
    this.yaw+=this.turn*dt
    this.x+=cos(this.yaw)*this.speed*dt;this.z-=sin(this.yaw)*this.speed*dt
    for(let i=0;i<this.count;i++)if(!this.members[i].dead)this.swim(this.members[i],dt)
  }
  // Five times a second: where to, and with whom.
  decide(eye,dt){
    const {sea}=this,boat=steered(sea.player),run=boat?abs(boat.helm.run):0
    const dx=eye.x-this.x,dz=eye.z-this.z,d=this.near=hypot(dx,dz)
    if(d>LOST)return this.leave(6)
    if(this.state===DEEP)return
    if(boat&&run>FAST&&d<300&&inBay(boat.p.z)){this.state=RIDE;this.boat=boat;this.idle=0}
    if(this.state===RIDE){
      this.idle=run<SLOW||boat!==this.boat?this.idle+dt:0
      if(this.idle>5||!boat){this.state=CRUISE;this.boat=null;this.speed=PACE+1}
      else{
        // The middle of the school keeps level with the bow.
        this.x=boat.p.x;this.z=boat.p.z;this.yaw=boat.yaw+(boat.helm.run<0?PI:0);this.turn=0;this.speed=run
        // Along a quay all of them keep to the side with the water.
        const port=this.beside(boat,-1),starboard=this.beside(boat,1)
        this.only=port===starboard?0:port?-1:1
        return
      }
    }
    // In long bends, towards the player if he is far, and never on land.
    const t=sea.time,ahead=this.room(0),want=d>105?clamp(around(atan2(-dz,dx)-this.yaw)*.5,-.3,.3):.17*sin(t*.23)+.1*sin(t*.071+2)
    if(ahead>1)this.turn+=(want-this.turn)*.25
    else{
      const port=this.room(.75),starboard=this.room(-.75)
      this.turn=port===starboard?(this.turn<0?-.75:.75):port>starboard?.75:-.75
      if(!ahead&&!port&&!starboard&&!openWater(this.x,this.z,3))return this.leave(4)
    }
    this.speed+=((ahead?PACE:2.2)-this.speed)*.3
  }
  // How much open water lies that way: 0 to 2.
  room(turn){
    const a=this.yaw+turn,c=cos(a),s=-sin(a)
    return openWater(this.x+c*15,this.z+s*15,7)?openWater(this.x+c*32,this.z+s*32,7)?2:1:0
  }
  beside(boat,side){
    const c=cos(this.yaw),s=sin(this.yaw),ahead=boat.s.x*.5+4,out=side*(boat.s.z*.5+3.4)
    return openWater(this.x+c*ahead+s*out,this.z-s*ahead+c*out,2.4)&&openWater(this.x+s*out,this.z+c*out,2.4)
  }
  // Whether there is water where it will be so many seconds from now.
  clear(m,seconds,room){return openWater(m.x+m.vx*seconds,m.z+m.vz*seconds,room)}
  swim(m,dt){
    const {sea,boat}=this,riding=this.state===RIDE&&boat,c=cos(this.yaw),s=sin(this.yaw)
    let ahead=m.ahead,side=m.side,across=false
    if(riding){
      // In two files beside the bow, a few metres from the planks.
      const own=m.one&1?1:-1,way=this.only||own,row=(m.one>>1)+(way===own?0:1.5)
      side=way*(boat.s.z*.5+2.1+.9*row+.5*sin(sea.time*.7+m.one))
      ahead=boat.s.x*.42-3.1*row+1.3*sin(sea.time*.43+m.one*1.7)
      // To the other side they go below the boat: first down, then across.
      const now=(m.x-this.x)*s+(m.z-this.z)*c
      across=now*side<0
      m.off=abs(now)-boat.s.z*.5
      if(across&&m.rel>-2.6)side=now
    }else{
      side+=.8*sin(sea.time*.37+m.one*1.9)
      ahead+=1.1*sin(sea.time*.29+m.one*2.3)
    }
    const dx=this.x+c*ahead+s*side-m.x,dz=this.z-s*ahead+c*side-m.z
    const wx=c*this.speed+dx*.75,wz=-s*this.speed+dz*.75,far=hypot(wx,wz)
    const rate=clamp(around(atan2(-wz,wx)-m.yaw)*2.6,-1.9,1.9)*(m.rel>.1?.1:1)
    m.yaw+=rate*dt
    if(m.rel<.1)m.speed+=clamp(min(FASTEST,far)-m.speed,-5*dt,6.5*dt)
    m.vx=cos(m.yaw)*m.speed;m.vz=-sin(m.yaw)*m.speed
    m.x+=m.vx*dt;m.z+=m.vz*dt
    this.rise(m,dt,across||riding&&this.below(m,boat)||!this.clear(m,.45,1.6))
    // A back that has just come over the top is arched, one that comes up is hollow.
    const climb=clamp(atan2(m.vy,max(2.4,m.speed)),-1.15,1.15),before=m.pitch
    m.pitch+=(climb-m.pitch)*min(1,dt*9)
    const bow=clamp(-(m.pitch-before)/dt*.42,-.45,.95),k=min(1,dt*6)
    m.bend+=(bow-m.bend)*k
    m.turn+=(clamp(-rate*.4,-.8,.8)-m.turn)*k
    m.roll+=((m.leaping?.5*sin(m.phase*.2):-rate*.16)-m.roll)*min(1,dt*3)
    m.phase+=dt*TAU*(.75+.16*m.speed)*(m.out?.5:1)
    m.beat=sin(m.phase)*(m.out?.22:min(.75,.25+m.speed*.06))
    m.y=this.y+m.rel
  }
  // Nobody swims through a hull: they pass below it.
  below(m,boat){
    const dx=m.x-boat.p.x,dz=m.z-boat.p.z,c=cos(boat.yaw),s=sin(boat.yaw)
    return abs(c*dx-s*dz)<boat.s.x*.5+1.2&&abs(s*dx+c*dz)<boat.s.z*.5+.7
  }
  // Up and down. Below the surface a spring holds the depth, above it there is only
  // weight.
  rise(m,dt,under){
    const {sea}=this,deep=this.state===DEEP,dice=sea.arena.random
    if(m.rel>0&&(m.leaping||m.vy<0&&m.rel>.3))m.vy-=G*dt
    else if(m.leaping&&m.vy>0){
      // On its way up. Who has turned towards land meanwhile lets it be.
      if(!this.clear(m,1.3,3)){m.leaping=false;m.vy=0}
    }
    else{
      m.leaping=false
      const want=deep?DIVES:under?-3.6:m.breath>-1.6&&m.breath<0?-.04:SWIMS
      m.vy+=((want-m.rel)*SPRING*(deep?.35:1)-m.vy*DRAG)*dt
    }
    m.rel+=m.vy*dt
    const out=m.rel>.12
    if(out!==m.out){
      m.out=out
      if(m.leaping||!out&&m.vy<-2.5)sea.splash(m.x+cos(m.yaw)*(out?.3:.9),m.z-sin(m.yaw)*(out?.3:.9),this.y,(out?.75:1.15)*m.size+.1*abs(m.vy))
    }
    if(deep||under)return
    if(m.breath>0&&m.breath<=dt)m.blown=false
    if(!m.blown&&m.breath<-.9&&m.breath>-1.6&&m.rel>-.3){
      m.blown=true
      if(!sea.beyond(m.x,m.z,90))sea.arena.emit?.('seaBlow',vec(m.x+cos(m.yaw)*.75*m.size,this.y+.2,m.z-sin(m.yaw)*.75*m.size),.85)
    }
    if((m.breath-=dt)<-2.3)m.breath=this.state===RIDE?2+dice()*2.5:3.4+dice()*5
    if((m.wait-=dt)>0||m.leaping||m.rel>-.5)return
    // Not so close to the planks that the boat could turn into them.
    if(this.boat&&m.off<ELBOW||!this.clear(m,.8,3)||!this.clear(m,1.6,4)){m.wait=.4;return}
    // A leap: from below with all it has.
    m.leaping=true
    m.vy=(this.state===RIDE?5.2:5.7)+dice()*1.5
    m.speed=max(m.speed,5.2)
    m.wait=this.state===RIDE?3.5+dice()*6:11+dice()*22
    m.breath=2.5+dice()*3
    const next=this.members[m.one+1]
    if(next&&m.one+1<this.count&&!next.dead&&dice()<.45)next.wait=min(next.wait,.18+dice()*.2)
  }
  lose(m){
    m.dead=true
    for(let i=0;i<this.count;i++)if(!this.members[i].dead)return
    this.leave(150)
  }
}
