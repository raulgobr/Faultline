import {clamp} from './common.js'
import {HIP,KNEE,ANKLE,SHOULDER,ELBOW,WRIST,CHEST,HEAD,axes,h} from './ragdoll.js'
import {gravity} from './gravity.js'

// The muscles of somebody who lives but cannot walk any more. They work on
// the same body of joints as a fall: every joint that is meant to be somewhere
// is drawn there with the strength that is left, and bones, floor and walls
// decide what comes of it.
export const LIE=0,CRAWL=1,SIT=2
// Metres per second at which a limb moves on purpose.
const LIMB=1.5,TRUNK=.8
const STROKE=1.35
const CORNERS=[HIP,HIP+1,SHOULDER,SHOULDER+1]
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

export class Struggle{
  constructor(){
    // Where the hands have hold of the ground while they pull.
    this.grip=new Float64Array(6)
    this.held=new Uint8Array(2)
    this.wall=new Float64Array(6)
    this.begin(null,LIE,0,1,.5)
  }
  // `limb` is the joint above the wound, `side` 0 for the right one.
  begin(body,plan,limb,side,chance){
    this.plan=plan
    this.limb=limb
    this.side=side
    this.chance=chance
    // Muscles may add energy as long as somebody lives.
    this.awake=Infinity
    // Nobody stands on these soles.
    this.slides=true
    this.clock=chance*3
    this.strength=1
    this.speed=0
    this.dx=0;this.dz=1
    // One arm asks for help in this direction, from 0 to 1.
    this.call=this.callX=this.callZ=0
    // The side that goes up while the body turns over, or 0.
    this.turning=0
    this.held.fill(0)
    return this
  }
  toward(dx,dz){
    const n=1/(Math.hypot(dx,dz)||1)
    this.dx=dx*n;this.dz=dz*n
    return this
  }
  // The foot of a wall: a point on it and the way it faces.
  against(x,y,z,nx,nz){this.wall.set([x,y,z,nx,0,nz]);return this}
  force(body){
    this.clock+=h
    this.speed=0
    if(this.plan===CRAWL)this.crawl(body)
    else if(this.plan===SIT)this.sit(body)
    else this.lie(body)
  }
  hold(){}
  plant(){}
  // Draw one joint to a point, no faster than `most`. `lift` is the share of
  // its own weight that the muscles carry.
  servo(body,i,x,y,z,most,firm,lift){
    const {p,v}=body,j=i*3
    x=(x-p[j])*7;y=(y-p[j+1])*7;z=(z-p[j+2])*7
    const d=Math.sqrt(x*x+y*y+z*z),s=d>most?most/d:1,k=firm*this.strength
    v[j]+=(x*s-v[j])*k
    v[j+1]+=(y*s-v[j+1])*k+gravity*h*lift*this.strength
    v[j+2]+=(z*s-v[j+2])*k
  }
  // A point given in the frame of the trunk, from joint `from`: across to the
  // left, up the spine, to the front.
  local(body,i,from,a,b,c,most,firm,lift){
    const {p,size}=body,j=from*3
    a*=size;b*=size;c*=size
    this.servo(body,i,p[j]+axes[0]*a+axes[3]*b+axes[6]*c,p[j+1]+axes[1]*a+axes[4]*b+axes[7]*c,p[j+2]+axes[2]*a+axes[5]*b+axes[8]*c,most,firm,lift)
  }
  // Hands press on the wound.
  clutch(body,tone,both=true){
    const {p,size}=body,{limb,side}=this,a=(limb+side)*3,b=a+6,leg=limb===HIP||limb===KNEE
    const x=p[a]*.5+p[b]*.5+axes[6]*.07*size,y=p[a+1]*.5+p[b+1]*.5+axes[7]*.07*size,z=p[a+2]*.5+p[b+2]*.5+axes[8]*.07*size
    const near=leg?side:1-side
    this.servo(body,WRIST+near,x,y,z,LIMB,.16*tone,.9)
    if(!both)return
    if(leg)this.servo(body,WRIST+1-near,x+axes[3]*.09*size,y+axes[4]*.09*size,z+axes[5]*.09*size,LIMB,.14*tone,.9)
    // An arm that was hit rests across the belly.
    else this.local(body,WRIST+side,CHEST,(side?-.05:.05),-.1,.17,LIMB,.05,.5)
  }
  // Raise one hand to whoever could help.
  beckon(body){
    if(this.call<=0)return false
    const {p,size}=body,free=this.limb===SHOULDER||this.limb===ELBOW?1-this.side:this.side?0:1
    const s=(SHOULDER+free)*3,k=size*smooth(this.call*2),wave=Math.sin(this.clock*5)*.05
    this.servo(body,WRIST+free,p[s]+(this.callX*.42-this.callZ*wave)*k,p[s+1]+.33*k,p[s+2]+(this.callZ*.42+this.callX*wave)*k,LIMB,.17,1)
    return true
  }
  // Pain comes in waves. In between the body gives in to its weight.
  lie(body){
    const {limb,side,clock,chance}=this,t=clock*(.8+.3*chance)
    const wave=Math.max(0,Math.sin(t*2.1)),pain=wave*wave,leg=limb===HIP||limb===KNEE
    const front=axes[7]
    if(front<.35){this.turnOver(body,1);return}
    this.turning=0
    if(!this.beckon(body)||leg)this.clutch(body,.55+.45*pain)
    // The hurt knee is drawn up, the other heel scrapes over the ground.
    const near=leg?side:chance<.5?0:1,out=near?.07:-.07,slide=.5+.5*Math.sin(t*1.3+chance*6)
    this.local(body,KNEE+near,HIP+near,out,-.27+.05*pain,.32+.05*pain,LIMB,.09,.85)
    this.local(body,ANKLE+near,HIP+near,out,-.5,.08,LIMB,.05,.5)
    const far=1-near
    this.local(body,KNEE+far,HIP+far,-out,-.4+.05*slide,.06+.16*slide,.5,.035,.5)
    // Shoulders and head come up with each wave, and the body rocks.
    const up=.055*pain*(.6+.4*chance),rock=Math.sin(t*1.05)*.5
    for(let k=0;k<2;k++){
      const j=(SHOULDER+k)*3+1
      body.v[j]+=(up*9-body.v[j]*.6)*.05*this.strength+gravity*h*.5*pain
    }
    this.gaze(body,.12+.16*pain,.5+.4*pain)
    this.roll(body,rock*this.strength,.02)
  }
  // The head lifts to the front.
  gaze(body,nod,lift){
    const {p,size}=body,s=SHOULDER*3,j=HEAD*3
    const x=(p[s]+p[s+3])*.5,y=(p[s+1]+p[s+4])*.5,z=(p[s+2]+p[s+5])*.5,L=.257*size,b=Math.sqrt(1-nod*nod)
    this.servo(body,HEAD,x+(axes[3]*b+axes[6]*nod)*L,y+(axes[4]*b+axes[7]*nod)*L,z+(axes[5]*b+axes[8]*nod)*L,1,.08,lift)
  }
  // Turn about the long axis with so many radians per second. The side that
  // goes up is carried by `lift` times its own weight.
  roll(body,w,firm,lift=0){
    const {p,v}=body,c=CHEST*3
    for(let n=0;n<4;n++){
      const j=CORNERS[n]*3,x=p[j]-p[c],y=p[j+1]-p[c+1],z=p[j+2]-p[c+2]
      const a=w*(axes[4]*z-axes[5]*y),b=w*(axes[5]*x-axes[3]*z),d=w*(axes[3]*y-axes[4]*x)
      v[j]+=(a-v[j])*firm;v[j+1]+=(b-v[j+1])*firm+(b>0?gravity*h*lift:0);v[j+2]+=(d-v[j+2])*firm
    }
  }
  // Onto the back (1) or onto the belly (-1), over the side that is lower. The
  // upper knee and arm swing across first, the lower arm keeps out of the way.
  turnOver(body,to){
    if(!this.turning)this.turning=Math.abs(axes[1])>.12?Math.sign(axes[1]):this.chance<.5?1:-1
    const high=this.turning>0?1:0,low=1-high,s=high?1:-1,{strength}=this
    this.roll(body,this.turning*to*2.9*strength,.1,3.2*strength)
    this.local(body,KNEE+high,HIP+high,-s*.16,-.33,-to*.24,LIMB,.09,.95)
    this.local(body,WRIST+high,SHOULDER+high,-s*.3,-.05,-to*.32,2.4,.11,.95)
    this.local(body,WRIST+low,HIP+low,s*-.06,.04,.06,2,.08,.3)
  }
  // On elbows and one knee, a hand's breadth at a time.
  crawl(body){
    const {p,v,size,base}=body,{dx,dz,limb,side}=this,leg=limb===HIP||limb===KNEE
    if(axes[7]>-.55){
      this.turnOver(body,-1)
      this.held.fill(0)
      return
    }
    this.turning=0
    const t=this.clock/STROKE
    // Turn the spine along the way, by the shoulders against the hips.
    const cross=axes[5]*dx-axes[3]*dz,ahead=axes[3]*dx+axes[5]*dz
    const yaw=clamp(cross*2.2+(ahead<0?Math.sign(cross||1)*1.4:0),-1.3,1.3)*this.strength
    const c=CHEST*3
    for(let i=0;i<CORNERS.length;i++){
      const j=CORNERS[i]*3,x=p[j]-p[c],z=p[j+2]-p[c+2]
      v[j]+=(yaw*z-v[j]*.3)*.12;v[j+2]+=(-yaw*x-v[j+2]*.3)*.12
    }
    let pull=0
    for(let k=0;k<2;k++){
      const hurt=!leg&&k===side,s=(SHOULDER+k)*3,n=k*3,out=k?.13:-.13
      const f=(t+k*.5)%1
      if(hurt){this.local(body,WRIST+k,CHEST,k?-.04:.04,-.1,.15,LIMB,.05,.5);continue}
      if(f<.36||!this.held[k]){
        // Reach ahead over the ground.
        const q=smooth(f/.36),reach=(.12+.34*q)*size
        const x=p[s]+dx*reach+axes[0]*out*size,z=p[s+2]+dz*reach+axes[2]*out*size,y=base[WRIST+k]+(.045+.07*Math.sin(Math.PI*q))*size
        this.servo(body,WRIST+k,x,y,z,2.2,.2,.9)
        if(f>.3){this.grip[n]=p[(WRIST+k)*3];this.grip[n+1]=base[WRIST+k]+.04*size;this.grip[n+2]=p[(WRIST+k)*3+2];this.held[k]=1}
        if(f<.36)continue
      }
      if(f>.97)this.held[k]=0
      this.servo(body,WRIST+k,this.grip[n],this.grip[n+1],this.grip[n+2],2,.3,0)
      pull=Math.max(pull,Math.sin(Math.PI*clamp((f-.36)/.6,0,1)))
    }
    this.speed=(ahead>.4?.62:.1)*pull*this.strength
    for(let i=0;i<CORNERS.length;i++){
      const j=CORNERS[i]*3,k=.16*this.strength
      v[j]+=(dx*this.speed-v[j])*k;v[j+2]+=(dz*this.speed-v[j+2])*k
      // Part of the weight rests on the elbows and the sound knee.
      if(CORNERS[i]<SHOULDER)v[j+1]+=gravity*h*.55*this.strength
    }
    // The elbows carry the chest, the head looks where it wants to go.
    for(let k=0;k<2;k++){
      const j=(SHOULDER+k)*3+1,high=base[SHOULDER+k]+(.235+.02*pull)*size-p[j]
      v[j]+=clamp(high*6-v[j],-1,1)*.1*this.strength+(high>0?gravity*h*.9*this.strength:0)
    }
    this.servo(body,HEAD,(p[24]+p[27])*.5+dx*.2*size,(p[25]+p[28])*.5+.15*size,(p[26]+p[29])*.5+dz*.2*size,1,.12,.95)
    this.legs(body,t,leg,side)
  }
  // The sound leg pushes, a hurt one is dragged along.
  legs(body,t,leg,side){
    for(let k=0;k<2;k++){
      const f=(t+(1-k)*.5)%1,out=k?1:-1
      if(leg&&k===side)continue
      const bent=Math.sin(Math.PI*clamp(f/.5,0,1)),push=f>.36&&f<.95
      this.local(body,KNEE+k,HIP+k,out*(.05+.24*bent),-.41+.27*bent,.04,1.4,.07,.4)
      if(push)this.local(body,ANKLE+k,HIP+k,out*(.08+.1*bent),-.84+.3*bent,-.02,1.2,.04,.2)
    }
  }
  // Up against a wall, with the hurt leg stretched out.
  sit(body){
    const {p,size,base}=body,[wx,,wz,nx,,nz]=this.wall,{limb,side,chance}=this
    const t=this.clock,leg=limb===HIP||limb===KNEE,breath=Math.sin(t*2.2)*.008
    // Across the wall to the left of somebody who faces away from it.
    const lx=nz,lz=-nx,lean=(chance-.5)*.16
    for(let k=0;k<2;k++){
      const s=k?1:-1,out=s*.09*size,wide=s*.176*size,floor=base[HIP+k]
      this.servo(body,HIP+k,wx+nx*.2*size+lx*out,floor+.105*size,wz+nz*.2*size+lz*out,TRUNK,.085,.5)
      this.servo(body,SHOULDER+k,wx+nx*(.17+breath)*size+lx*(wide+lean*size),floor+(.535+breath-Math.abs(lean)*.12)*size,wz+nz*(.17+breath)*size+lz*(wide+lean*size),TRUNK,.085,.97)
      const hx=p[(HIP+k)*3],hz=p[(HIP+k)*3+2],up=leg?k!==side:k===(chance<.5?0:1)
      const foot=(up?.5:.84)*size
      this.servo(body,ANKLE+k,hx+nx*foot+lx*out*(up?.4:1),base[ANKLE+k]+.09*size,hz+nz*foot+lz*out*(up?.4:1),LIMB,.07,.6)
      this.servo(body,KNEE+k,hx+nx*foot*.52+lx*out*.5,base[KNEE+k]+(up?.42:.1)*size,hz+nz*foot*.52+lz*out*.5,LIMB,.06,.8)
    }
    const seated=smooth((axes[4]-.55)/.3)
    if(!this.beckon(body)||leg)this.clutch(body,.35+.65*seated)
    // The head sinks onto the chest and comes up again with every breath.
    this.gaze(body,.28+.14*Math.sin(t*.9+chance*5),.95)
  }
}
