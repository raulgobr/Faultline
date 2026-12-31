import {clamp} from './common.js'
import {HIP,ANKLE,TOE,SHOULDER,WRIST,CHEST,HEAD,JOINTS,NECK,W,axes,h} from './ragdoll.js'

// What the muscles still do after a hit. Nobody drops like a cut puppet and
// nobody topples like a plank: one leg gives way before the other, a hand goes
// to the wound, the weight is caught by a step or not, and within a second
// only weight and friction are left.
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
// 1 until `from`, then down to 0 within `over`.
const wane=(t,from,over)=>1-smooth((t-from)/over)
const clear=a=>a.fill(0)

// give: when the weaker and the stronger leg start to yield, fade: for how long
// back: until when the spine holds the trunk up, and how long that takes to go
// neck: seconds until the head drops, foot: how long the soles stay put
// arms: seconds during which the hands know what they are doing
// sink: metres by which the hips are let down while the legs still hold
const KINDS={
  drop:{give:[0,.03],fade:.09,back:[0,.12],neck:0,foot:.1,arms:0,sink:0},
  buckle:{give:[.05,.17],fade:.2,back:[.12,.34],neck:.45,foot:.28,arms:.9,sink:.05},
  knees:{give:[.06,.09],fade:.36,back:[.72,.3],neck:.55,foot:.5,arms:1.1,sink:.3},
  stagger:{give:[.1,.2],fade:.2,back:[.12,.34],neck:.4,foot:.1,arms:.75,sink:.05},
  thrown:{give:[.02,.05],fade:.16,back:[.05,.3],neck:.16,foot:.02,arms:.45,sink:0},
  tumble:{give:[.03,.14],fade:.18,back:[.05,.3],neck:.4,foot:.05,arms:.7,sink:0},
  limp:{give:[0,0],fade:.05,back:[0,.1],neck:0,foot:0,arms:0,sink:0},
  flail:{give:[0,0],fade:.2,back:[0,.12],neck:.5,foot:0,arms:1.5,sink:0,legs:1.2}
}
// What the two hands do.
export const HANDS={LIMP:0,CLUTCH:1,BRACE:2,FLAIL:3}

export class Reaction{
  constructor(){
    this.lengths=new Float64Array(2)
    // Where each sole stands: ankle and ball, then where a step leads.
    this.stand=new Float64Array(12)
    this.until=new Float64Array(2)
    this.move=new Float64Array(4)
    this.from=new Float64Array(2)
    this.wound=new Float64Array(3)
    this.lean=new Float64Array(3)
    this.hands=new Uint8Array(2)
    this.begin(null,'limp',0,0,1)
  }
  // `dx`, `dz` is the way the blow pushes, `side` the side that gives way first.
  begin(body,kind,dx,dz,side,chance=.5){
    this.kind=kind
    this.rule=KINDS[kind]
    this.dx=dx;this.dz=dz
    this.weak=side>0?1:0
    this.chance=chance
    this.steps=0
    this.late=0
    this.pace=0
    this.awake=0
    clear(this.move);clear(this.until);clear(this.from);clear(this.wound);this.hands.fill(0)
    if(!body)return this
    const {p,size}=body
    body.frame()
    this.lean.set([axes[3],axes[4],axes[5]])
    for(let k=0;k<2;k++){
      const i=(HIP+k)*3,a=(ANKLE+k)*3,t=(TOE+k)*3
      this.lengths[k]=Math.hypot(p[a]-p[i],p[a+1]-p[i+1],p[a+2]-p[i+2])
      for(let n=0;n<3;n++){
        this.stand[k*6+n]=p[a+n]
        this.stand[k*6+3+n]=p[t+n]
      }
      this.until[k]=this.rule.foot*(k===this.weak?.7:1)
    }
    // Until then some muscle still works.
    const {give,fade,back,foot}=this.rule
    this.awake=Math.max(give[1]+fade,back[0]+back[1],foot)
    // A foot that swings through the air has nothing to stand on.
    const lift=p[ANKLE*3+1]-p[ANKLE*3+4]
    if(Math.abs(lift)>.05*size)this.until[lift>0?0:1]=0
    return this
  }
  // Remember the wound in the frame of the trunk, for the hands to find.
  hurt(body,x,y,z){
    const {p}=body,c=CHEST*3
    x-=p[c];y-=p[c+1];z-=p[c+2]
    const across=x*axes[0]+y*axes[1]+z*axes[2],up=x*axes[3]+y*axes[4]+z*axes[5]
    // Nobody reaches their own back. The hand goes to the front of that side.
    this.wound[0]=clamp(across,-.13,.13)
    this.wound[1]=clamp(up,-.2,.2)
    this.wound[2]=.135*body.size
  }
  reach(hands){this.hands.set(hands);return this}
  // Catch the weight with a step or two in the direction of the push.
  stagger(body,count,length){
    this.steps=count
    this.stride=length
    this.next=.05
    this.foot=-1
    this.pace=length/.27
    this.late=.05+count*.27
    this.awake+=this.late
    for(let k=0;k<2;k++)this.until[k]=9
  }
  walk(body){
    const {p,size}=body,t=body.time
    if(!this.steps||t<this.next)return
    // The foot that is further behind the movement takes the next step.
    const ahead=k=>p[(ANKLE+k)*3]*this.dx+p[(ANKLE+k)*3+2]*this.dz
    const k=this.foot<0?(ahead(0)<ahead(1)?0:1):1-this.foot,a=(ANKLE+k)*3
    this.foot=k
    this.steps--
    this.next=t+.27
    this.from[0]=t;this.from[1]=k
    const hx=(p[0]+p[3])*.5,hz=(p[2]+p[5])*.5,out=(k?1:-1)*.1*size
    const x=hx+this.dx*this.stride*size+axes[9]*out,z=hz+this.dz*this.stride*size+axes[11]*out
    this.move[0]=p[a];this.move[1]=p[a+2]
    this.move[2]=x-p[a];this.move[3]=z-p[a+2]
    if(!this.steps){
      // The last step does not hold any more.
      this.until[k]=t+.27+.12
      this.until[1-k]=t+.29
      this.pace*=.6
    }
  }
  // Muscles that pull with a force, before the bodies move.
  force(body){
    const {rule,weak}=this,{v}=body,t=body.time-this.late
    this.walk(body)
    if(this.pace&&body.time<this.next+.05){
      // The hips travel with the steps.
      for(let i=0;i<6;i+=3){
        const by=(this.pace-v[i]*this.dx-v[i+2]*this.dz)*h*8
        v[i]+=this.dx*by;v[i+2]+=this.dz*by
      }
    }
    const loose=t-rule.back[0]-rule.back[1]
    if(loose>0&&!body.still)this.topple(body,loose)
    const neck=wane(t,rule.neck,.3)
    if(neck>0)this.head(body,neck)
    if(rule.arms)for(let k=0;k<2;k++)this.arm(body,k,wane(t,rule.arms*(k===weak?1:.72),.35)*smooth((body.time-.05)/.16))
    if(rule.legs&&!body.landed)for(let k=0;k<2;k++)this.kick(body,k,wane(t,rule.legs,.4))
  }
  // Legs in the air run on, or trail behind.
  kick(body,k,tone){
    if(tone<=0)return
    const {p,v,size}=body,i=(HIP+k)*3,a=(ANKLE+k)*3,side=k?1:-1
    const beat=Math.sin(body.time*(7+this.chance*3)+k*2.6+this.chance*5),f=.12+.34*beat,u=-.66-.08*beat,s=side*(.1+.1*this.chance)
    const K=62*tone*h,C=9*tone*h
    for(let n=0;n<3;n++){
      const at=p[i+n]+(axes[n]*s+axes[3+n]*u+axes[6+n]*f)*size,by=(at-p[a+n])*K-(v[a+n]-v[i+n])*C
      v[a+n]+=by
      v[i+n]-=by*.33
    }
  }
  // Muscles that keep a length, after they have moved.
  hold(body){
    const {rule,weak,lengths}=this,t=body.time-this.late
    const sink=rule.sink*body.size*smooth(t/.3)
    for(let k=0;k<2;k++){
      const tone=wane(t,rule.give[k===weak?0:1],rule.fade)
      if(tone>0)body.pull(HIP+k,ANKLE+k,lengths[k]-sink,.06*tone*tone,true)
    }
    const spine=wane(t,rule.back[0],rule.back[1])
    if(spine>0)this.upright(body,spine)
  }
  // Keep the shoulders above the hips, leaning as they did when it began.
  upright(body,tone){
    const {p,size}=body,s=SHOULDER*3,L=.447*size,k=.016*tone
    const {lean}=this
    const x=(p[0]+p[3])*.5+lean[0]*L-(p[s]+p[s+3])*.5
    const y=(p[1]+p[4])*.5+lean[1]*L-(p[s+1]+p[s+4])*.5
    const z=(p[2]+p[5])*.5+lean[2]*L-(p[s+2]+p[s+5])*.5
    const a=W[SHOULDER],b=W[HIP],m=k*a/(a+b),n=k-m
    for(let i=0;i<6;i+=3){
      p[s+i]+=x*m;p[s+i+1]+=y*m;p[s+i+2]+=z*m
      p[i]-=x*n;p[i+1]-=y*n;p[i+2]-=z*n
    }
  }
  // Limp bodies do not balance on their knees or heels. Tip over what is still
  // stacked, the longer it stands the harder: along the blow while the trunk
  // is upright, over the weaker side when it has folded down onto the knees.
  topple(body,loose){
    const {p,v,size,base}=body,s=SHOULDER*3
    const hip=(p[1]+p[4])*.5-base[0],chest=(p[s+1]+p[s+4])*.5-base[SHOULDER]
    if(hip<.25*size&&chest<.3*size)return
    const by=h*Math.min(11,3+loose*6)
    if(axes[4]>.5){
      for(let i=0;i<6;i+=3){v[s+i]+=this.dx*by;v[s+i+2]+=this.dz*by}
      return
    }
    const side=this.weak?by:-by,n=1/(Math.hypot(axes[9],axes[11])||1)
    for(let i=0;i<6;i+=3){
      v[i]+=axes[9]*n*side;v[i+2]+=axes[11]*n*side
      v[s+i]+=axes[9]*n*side*.6;v[s+i+2]+=axes[11]*n*side*.6
    }
  }
  head(body,tone){
    const {p,v,size}=body,s=SHOULDER*3,q=HEAD*3,L=NECK*size,K=170*tone*h,C=15*tone*h
    for(let i=0;i<3;i++){
      const at=(p[s+i]+p[s+3+i])*.5+(axes[3+i]*.985+axes[6+i]*.17)*L
      v[q+i]+=(at-p[q+i])*K-(v[q+i]-(v[s+i]+v[s+3+i])*.5)*C
    }
  }
  arm(body,k,tone){
    if(tone<=0)return
    const mode=this.hands[k]
    if(!mode||mode===HANDS.FLAIL&&body.landed>.05)return
    const {p,v,size}=body,c=CHEST*3,w=(WRIST+k)*3,s=(SHOULDER+k)*3,side=k?1:-1
    let x,y,z,K=130
    if(mode===HANDS.CLUTCH){
      const {wound}=this,a=wound[0]+side*.03,b=wound[1]+(k===this.weak?0:-.07)*size,d=wound[2]
      x=p[c]+axes[0]*a+axes[3]*b+axes[6]*d
      y=p[c+1]+axes[1]*a+axes[4]*b+axes[7]*d
      z=p[c+2]+axes[2]*a+axes[5]*b+axes[8]*d
      K=165
    }else if(mode===HANDS.BRACE){
      // Down and ahead of the fall, to catch the ground.
      const fx=v[s],fz=v[s+2],n=1/(Math.hypot(fx,fz)+.6)
      x=p[s]+(fx*n*.3+axes[0]*side*.16)*size
      y=Math.max(body.base[WRIST+k]+.03,p[s+1]-.5*size)
      z=p[s+2]+(fz*n*.3+axes[2]*side*.16)*size
    }else{
      // Arms fly out and row in the air.
      const beat=Math.sin(body.time*(9+this.chance*4)+k*2.4+this.chance*7)
      const a=side*(.42+.06*beat),b=.16+.2*beat,d=.12-.16*beat*side
      x=p[s]+(axes[0]*a+axes[3]*b+axes[6]*d)*size
      y=p[s+1]+(axes[1]*a+axes[4]*b+axes[7]*d)*size
      z=p[s+2]+(axes[2]*a+axes[5]*b+axes[8]*d)*size
      K=90
    }
    const g=K*tone*h,C=19*tone*h
    const ax=(x-p[w])*g-(v[w]-v[s])*C,ay=(y-p[w+1])*g-(v[w+1]-v[s+1])*C+9*tone*h,az=(z-p[w+2])*g-(v[w+2]-v[s+2])*C
    v[w]+=ax;v[w+1]+=ay;v[w+2]+=az
    v[s]-=ax*.2;v[s+1]-=ay*.2;v[s+2]-=az*.2
  }
  // Soles that still stand, in every pass of the solver.
  plant(body){
    const {p,size}=body,{stand,until,move,from}=this,t=body.time
    for(let k=0;k<2;k++){
      if(t>=until[k])continue
      const a=(ANKLE+k)*3,b=(TOE+k)*3,n=k*6
      let x=0,z=0,y=0
      if(this.foot===k&&from[0]){
        const s=smooth((t-from[0])/.25)
        x=move[2]*s;z=move[3]*s
        y=Math.sin(Math.PI*clamp((t-from[0])/.25,0,1))*.09*size
        if(s>=1){
          // It has arrived. From here on this is where the foot stands.
          for(let i=0;i<6;i+=3){stand[n+i]+=move[2];stand[n+i+2]+=move[3]}
          from[0]=0
          x=z=y=0
        }
      }
      const g=.75*wane(t,until[k]-.05,.05)
      p[a]+=(stand[n]+x-p[a])*g;p[a+1]+=(stand[n+1]+y-p[a+1])*g;p[a+2]+=(stand[n+2]+z-p[a+2])*g
      p[b]+=(stand[n+3]+x-p[b])*g;p[b+1]+=(stand[n+4]+y-p[b+1])*g;p[b+2]+=(stand[n+5]+z-p[b+2])*g
    }
  }
}

// The blow itself. Joints near the point take most of it, the rest follows.
export function strike(body,point,dx,dy,dz,base,local,width=.05){
  const {p,v,size}=body,s=1/(width*size*size)
  for(let i=0,j=0;i<JOINTS;i++,j+=3){
    const x=p[j]-point.x,y=p[j+1]-point.y,z=p[j+2]-point.z
    const k=base+local*Math.exp(-(x*x+y*y+z*z)*s)
    v[j]+=dx*k;v[j+1]+=dy*k;v[j+2]+=dz*k
  }
}
// Turn the whole body about its middle, in radians per second.
export function spin(body,wx,wy,wz){
  const {p,v}=body,c=CHEST*3
  for(let j=0;j<JOINTS*3;j+=3){
    const x=p[j]-p[c],y=p[j+1]-p[c+1],z=p[j+2]-p[c+2]
    v[j]+=wy*z-wz*y;v[j+1]+=wz*x-wx*z;v[j+2]+=wx*y-wy*x
  }
}
