import {clamp} from './common.js'
import {HIP,KNEE,ANKLE,TOE,JOINTS,BALL,W,axes,h} from './ragdoll.js'

// Legs that still carry somebody after a hit. They push with a force that has
// a limit, and that limit falls as the strength goes. The weight is kept above
// the soles as far as ankles can do that. Whoever tips over further needs a
// step, and the last one comes too short.
export const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
// 1 until `from`, then down to 0 within `over`.
export const wane=(t,from,over)=>1-smooth((t-from)/over)
const MASS=Float64Array.from(W,w=>1/w),TOTAL=MASS.reduce((a,b)=>a+b)
// Newton for a metre, for a metre per second, and at most, in one leg.
const STIFF=9000,DAMP=430,PUSH=1150
// A body tips over like a pole. This is how fast, standing and on the knees.
const STANDING=3.25,KNEELING=4.3
// How far ankles and toes can shift the weight: to the heels, to the balls of
// the feet and to the side. On the knees the toes behind help as well.
const HEEL=.05,TIP=.16,EDGE=.05,BACK=.3,KNEE_TIP=.03
// How firmly the weight is brought back to where it should be.
const FIRM=1.1
// Seconds that a foot is in the air, and the share by which someone tips over
// further in that time.
const STEP=.24,GROWN=Math.exp(STANDING*STEP)
// Metres that a sole gives in one pass before it slides.
const HOLD=.0022

// Middle of the body on the ground plan and how fast it moves.
const mid=new Float64Array(4)
function middle({p,v}){
  let x=0,z=0,a=0,b=0
  for(let i=0,j=0;i<JOINTS;i++,j+=3){
    const m=MASS[i]
    x+=m*p[j];z+=m*p[j+2];a+=m*v[j];b+=m*v[j+2]
  }
  mid[0]=x/TOTAL;mid[1]=z/TOTAL;mid[2]=a/TOTAL;mid[3]=b/TOTAL
}

export class Legs{
  constructor(){
    this.lengths=new Float64Array(2)
    // Where each sole stands: ankle, then ball.
    this.soles=new Float64Array(12)
    this.until=new Float64Array(2)
    // The foot in the air: from where to where.
    this.from=new Float64Array(6)
    this.to=new Float64Array(6)
    this.steps=0
  }
  begin(body,rule,weak){
    const {p,size}=body,{lengths,soles,until}=this
    this.rule=rule
    this.weak=weak
    this.steps=0
    this.foot=-1
    this.began=0
    this.next=.06
    for(let k=0;k<2;k++){
      const i=(HIP+k)*3,a=(ANKLE+k)*3,t=(TOE+k)*3
      lengths[k]=Math.hypot(p[a]-p[i],p[a+1]-p[i+1],p[a+2]-p[i+2])
      for(let n=0;n<3;n++){
        soles[k*6+n]=p[a+n]
        soles[k*6+3+n]=p[t+n]
      }
      until[k]=rule.foot*(k===weak?.7:1)
    }
    // A foot that swings through the air has nothing to stand on.
    const lift=p[ANKLE*3+1]-p[ANKLE*3+4]
    if(Math.abs(lift)>.05*size)until[lift>0?0:1]=0
  }
  // The strength lasts for that much longer.
  linger(seconds){
    for(let k=0;k<2;k++)if(this.until[k])this.until[k]+=seconds
  }
  stands(k,time){return time<this.until[k]&&!(this.began&&this.foot===k)}
  // `t` counts from the moment when the strength begins to go, `spine` is what
  // the back still does.
  force(body,t,spine){
    const {rule,weak}=this,sink=rule.sink*body.size*smooth(t/.3)
    let tone=0
    for(let k=0;k<2;k++){
      const own=wane(t,rule.give[k===weak?0:1],rule.fade)
      if(own<=0||!this.stands(k,body.time))continue
      this.press(body,k,own,sink)
      tone=Math.max(tone,own)
    }
    const knees=rule.kneel&&this.down(body)
    if(knees)tone=spine
    if(tone>0)this.balance(body,tone*rule.poise,t,knees)
  }
  // Both knees are on the ground.
  down({p,base,radius}){
    const a=KNEE*3+1
    return p[a]-base[KNEE]<radius[KNEE]*1.5&&p[a+3]-base[KNEE+1]<radius[KNEE+1]*1.5
  }
  // Push hip and ankle apart.
  press({p,v},k,tone,sink){
    const i=(HIP+k)*3,a=(ANKLE+k)*3,x=p[i]-p[a],y=p[i+1]-p[a+1],z=p[i+2]-p[a+2]
    // On a leg that slants too much the sole would only slide away.
    tone*=clamp((1.05*y-Math.sqrt(x*x+z*z))/(.45*Math.max(y,.05)),0,1)
    const d=Math.sqrt(x*x+y*y+z*z)||1,rate=((v[i]-v[a])*x+(v[i+1]-v[a+1])*y+(v[i+2]-v[a+2])*z)/d
    const f=Math.min(PUSH*tone,(this.lengths[k]-sink-d)*STIFF-rate*DAMP)
    if(f<=0)return
    const n=f*h/d,m=n*W[HIP+k],o=n*W[ANKLE+k]
    v[i]+=x*m;v[i+1]+=y*m;v[i+2]+=z*m
    v[a]-=x*o;v[a+1]-=y*o;v[a+2]-=z*o
  }
  // Keep the point where the body would come to rest above the ground that
  // carries it.
  balance(body,tone,t,knees){
    middle(body)
    const {p,v,size,time}=body,{soles}=this,rate=knees?KNEELING:STANDING
    let x=0,z=0,fx=0,fz=0,n=0
    for(let k=0;k<2;k++){
      if(knees){x+=p[(KNEE+k)*3];z+=p[(KNEE+k)*3+2];n++;continue}
      if(!this.stands(k,time))continue
      const i=k*6
      x+=soles[i];z+=soles[i+2];n++
      fx+=soles[i+3]-soles[i];fz+=soles[i+5]-soles[i+2]
    }
    if(!n)return
    if(knees){fx=axes[12];fz=axes[14]}
    const l=1/(Math.sqrt(fx*fx+fz*fz)||1)
    x/=n;z/=n;fx*=l;fz*=l
    const cx=mid[0]+mid[2]/rate-x,cz=mid[1]+mid[3]/rate-z
    const along=cx*fx+cz*fz,side=cx*fz-cz*fx
    const wide=(knees||n>1?EDGE+.08:EDGE)*size
    // Whoever goes down on the knees lets the weight go ahead of the feet.
    const want=(knees?-.07:this.rule.kneel?.05+.2*smooth(t/.25):.05)*size
    const f=clamp(along+FIRM*(along-want),-(knees?BACK:HEEL)*size,(knees?KNEE_TIP:TIP)*size)
    const s=clamp(side*(1+FIRM),-wide,wide)
    if(!knees&&this.steps&&!this.began&&time>this.next){
      // The edge of the ground that carries, on the way to where the body goes.
      const a=clamp(along,-HEEL*size,TIP*size),b=clamp(side,-wide,wide)
      if(Math.hypot(along-a,side-b)>.03*size)this.step(body,x+fx*a+fz*b,z+fz*a-fx*b,cx+x,cz+z)
    }
    const by=-rate*rate*tone*h,ax=(fx*f+fz*s)*by,az=(fz*f-fx*s)*by
    for(let j=0;j<JOINTS*3;j+=3){
      if(j>=(knees?HIP+2:ANKLE)*3&&j<(TOE+2)*3)continue
      v[j]+=ax;v[j+2]+=az
    }
  }
  // Put a foot where the fall would end. (sx,sz) is the edge of the ground that
  // carries, (cx,cz) where the body is heading.
  step(body,sx,sz,cx,cz){
    const {p,size,time,world}=body,{from,to}=this,dx=cx-sx,dz=cz-sz
    const ahead=k=>p[(ANKLE+k)*3]*dx+p[(ANKLE+k)*3+2]*dz
    // The foot that is further behind, or else the other one in turn.
    const k=this.foot<0||time>this.next+.15?(ahead(0)<ahead(1)?0:1):1-this.foot,a=(ANKLE+k)*3,b=a+6
    const reach=GROWN*(this.steps>1?1.04:.62)
    const n=1/(Math.hypot(axes[12],axes[14])||1),fx=axes[12]*n,fz=axes[14]*n,out=(k?1:-1)*.075*size
    let x=sx+dx*reach+axes[9]*out-fx*.05*size-p[a],z=sz+dz*reach+axes[11]*out-fz*.05*size-p[a+2]
    const long=Math.hypot(x,z),most=.85*size
    if(long>most){x*=most/long;z*=most/long}
    for(let i=0;i<3;i++){from[i]=p[a+i];from[3+i]=p[b+i]}
    // Kerbs and stairs: the sole keeps its height above the floor.
    const old=world?.height?.(p[a],p[a+1],p[a+2])??0,floor=world?.height?.(p[a]+x,p[a+1]+.1,p[a+2]+z)??old
    const rise=clamp(floor-old,-.4,.3),y=Math.min(p[a+1],old+.1*size)+rise
    to[0]=p[a]+x;to[1]=y;to[2]=p[a+2]+z
    to[3]=to[0]+fx*BALL[1]*size;to[4]=y+BALL[0]*size;to[5]=to[2]+fz*BALL[1]*size
    this.foot=k
    this.steps--
    this.began=time
    this.until[k]=Math.max(this.until[k],this.until[1-k])
  }
  land(time){
    const {soles,to,foot}=this
    for(let i=0;i<6;i++)soles[foot*6+i]=to[i]
    this.began=0
    this.next=time+.01
  }
  // The soles, in every pass of the solver.
  plant(body){
    const {p,size,time}=body,{soles,until,from,to}=this
    if(this.began){
      const s=smooth((time-this.began)/STEP),a=(ANKLE+this.foot)*3,up=Math.sin(Math.PI*clamp((time-this.began)/STEP,0,1))*.085*size
      for(let i=0;i<3;i++){
        const y=i===1?up:0
        p[a+i]+=clamp(from[i]+(to[i]-from[i])*s+y-p[a+i],-.012,.012)
        p[a+6+i]+=clamp(from[3+i]+(to[3+i]-from[3+i])*s+y-p[a+6+i],-.012,.012)
      }
      if(s>=1)this.land(time)
    }
    for(let k=0;k<2;k++){
      if(!this.stands(k,time))continue
      const tone=wane(time,until[k]-.05,.05)
      // The heels come off the ground when somebody goes down on the knees.
      if(!this.rule.kneel)this.rub(p,soles,k*6,(ANKLE+k)*3,size,tone)
      this.rub(p,soles,k*6+3,(TOE+k)*3,size,tone)
    }
  }
  // Rubber holds up to a limit, then it slides and holds further on. A sole
  // that has left the ground does not hold at all.
  rub(p,soles,i,j,size,tone){
    if(p[j+1]>soles[i+1]+.03*size)return
    const x=soles[i]-p[j],z=soles[i+2]-p[j+2],d=Math.sqrt(x*x+z*z),most=HOLD*size
    const by=(d>most?most/d:1)*tone
    p[j]+=x*by;p[j+2]+=z*by
    if(d<=most)return
    soles[i]=p[j];soles[i+2]=p[j+2]
  }
}
