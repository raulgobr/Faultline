import {surfaceAt} from './sealife-waters.js'

// Three seals on the quiet end of the beach at Brightwater Pier. They lie in the sun
// until somebody comes near. Then they hump down the sand into the water, look back
// from there with only their heads out, and come up again when it is calm.
const {sin,cos,atan2,min,max,hypot,PI}=Math
const TAU=PI*2
export const LIE=0,DOWN=1,SWIM=2,UP=3
// The sand falls from the edge of the land into the water, see pier-shore.js.
const EDGE=462,TOP=.32,FALL=4.5/13
const sand=x=>TOP-FALL*(EDGE-x)
const LYING=.21,AFLOAT=-.95           // metres of the spine over the sand, and below the surface
const places=[[452.9,310.4,.5],[452.2,313.3,-.35],[453.3,315.9,2.6]]
const MIDDLE={x:452.6,z:313.2},SEEN=170,SHY=10.5,CALM=38
const around=a=>a-TAU*Math.round(a/TAU)

const seal=([x,z,yaw],one)=>({one:one*5+1,hx:x,hz:z,hy:yaw,state:LIE,size:[1,.86,1.06][one],shade:[1,1.1,.92][one],x,z,y:sand(x)+LYING,yaw,pitch:0,roll:0,speed:0,
  dry:1,beat:0,turn:0,bend:0,phase:one*2.1,wait:0,mood:0,until:3+one*4,dead:false,vx:0,vy:0,vz:0,sx:436-one*3.5,sz:307+one*6})

export class Seals{
  constructor(sea){
    const {areas}=sea.arena.city??{}
    Object.assign(this,{sea,kind:'seal',x:MIDDLE.x,y:sand(MIDDLE.x),z:MIDDLE.z,members:places.map(seal),alive:false,frightened:-99})
    // Without the district there is no beach.
    this.home=!!areas?.some?.(a=>(a?.id??a)==='pier')
  }
  step(dt,eye){
    if(!this.home)return
    const d=hypot(eye.x-MIDDLE.x,eye.z-MIDDLE.z)
    this.alive=d<SEEN
    if(!this.alive)return
    const {time,arena}=this.sea,level=surfaceAt(arena,440,MIDDLE.z)
    if(d<SHY&&eye.y<9||level>sand(MIDDLE.x)+.5)this.frightened=time
    for(let i=0;i<this.members.length;i++){
      const m=this.members[i]
      if(!m.dead)this.move(m,dt,level,eye,time)
    }
  }
  scare(x,z,reach){
    if(!this.alive||hypot(MIDDLE.x-x,MIDDLE.z-z)>reach)return 0
    this.frightened=this.sea.time
    return this.members.length
  }
  head(m,x,z,rate,dt){
    const turn=around(atan2(-(z-m.z),x-m.x)-m.yaw)
    m.yaw+=max(-rate*dt,min(rate*dt,turn))
    return Math.abs(turn)
  }
  // Over the sand in humps, one after the other.
  hump(m,pace,dt){
    m.phase+=dt*6.2
    const push=max(0,sin(m.phase))
    m.speed=pace*(.35+1.1*push)
    m.bend=.34*sin(m.phase)
    m.y=sand(m.x)+LYING+.07*push
    this.lean(m,1)
  }
  lean(m,k){
    const a=Math.atan(FALL)
    m.pitch=a*cos(m.yaw)*k
    m.roll=a*sin(m.yaw)*k
  }
  move(m,dt,level,eye,time){
    const fear=time-this.frightened,k=min(1,dt*3),{random}=this.sea.arena
    m.speed=0
    if(m.state===LIE){
      m.y=sand(m.x)+LYING
      m.dry=min(1,m.dry+dt/50)
      this.lean(m,1)
      if((m.until-=dt)<0){m.mood=random()*4|0;m.until=3+random()*8}
      // Flat on the belly, or head and tail up, and sometimes a look at who is there.
      const near=fear<3||hypot(eye.x-m.x,eye.z-m.z)<24
      m.bend+=((m.mood===1||near?-.62:m.mood===2?-.3:.03)-m.bend)*k
      m.turn+=((near?max(-1,min(1,-around(atan2(-(eye.z-m.z),eye.x-m.x)-m.yaw)*.6)):m.mood===3?.5:0)-m.turn)*k
      m.beat+=((m.mood===2?.4*sin(time*1.7+m.phase):0)-m.beat)*k
      if(fear<1){
        m.wait=m.wait>0?m.wait:.15+random()*.8
        if((m.wait-=dt)<=0){m.state=DOWN;m.wait=0}
      }
    }else if(m.state===DOWN){
      m.turn*=1-k
      const off=this.head(m,m.sx,m.sz,2.6,dt)
      this.hump(m,off>1?.3:2.3,dt)
      if(m.y<level-.12){
        m.state=SWIM
        m.until=time+CALM*(.8+.5*random())
        this.sea.splash(m.x-.5,m.z,level,.9)
      }
    }else if(m.state===SWIM){
      const d=hypot(m.sx-m.x,m.sz-m.z),there=d<1.2
      m.dry=0
      if(there)this.head(m,eye.x,eye.z,1,dt)
      else{this.head(m,m.sx,m.sz,2.4,dt);m.speed=min(3.2,.8+d)}
      // Upright in the water, the head out of it.
      const up=there?1:0
      m.pitch+=(1.05*up-m.pitch)*k
      m.roll*=1-k
      m.bend+=(.5*up-m.bend)*k
      m.phase+=dt*(there?1.4:9)
      m.beat=(there?.12:.5)*sin(m.phase)
      m.y+=(level+(there?-.40+.03*sin(time*1.6+m.phase*.1):AFLOAT)-m.y)*k
      if(fear<2)m.until=time+CALM*(.8+.5*m.size)
      else if(time>m.until&&hypot(eye.x-m.hx,eye.z-m.hz)>SHY+5)m.state=UP
    }else{
      const d=hypot(m.hx-m.x,m.hz-m.z),ground=sand(m.x)+LYING
      if(fear<1){m.state=DOWN;return}
      this.head(m,m.hx,m.hz,2,dt)
      if(ground<level-.5){
        m.speed=2.2
        m.phase+=dt*8
        m.beat=.5*sin(m.phase)
        m.pitch*=1-k;m.bend*=1-k
        m.y+=(max(ground,level-.5)-m.y)*k
      }else{
        this.hump(m,1.05,dt)
        m.beat*=1-k
      }
      if(d<.35){m.state=LIE;m.until=2}
    }
    m.vx=cos(m.yaw)*m.speed;m.vz=-sin(m.yaw)*m.speed
    m.x+=m.vx*dt;m.z+=m.vz*dt
  }
}
