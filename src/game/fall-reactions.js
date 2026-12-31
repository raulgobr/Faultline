import {clamp} from './common.js'
import {HIP,KNEE,ANKLE,SHOULDER,WRIST,CHEST,HEAD,JOINTS,NECK,W,axes,h,TOTAL} from './ragdoll.js'
import {Legs,smooth,wane} from './fall-legs.js'

// What the muscles still do after a hit. Nobody drops like a cut puppet and
// nobody topples like a plank: one leg gives way before the other, a hand goes
// to the wound, the weight is caught by a step or not, and within a second
// only weight and friction are left.
const TRUNK=[HIP,HIP+1,SHOULDER,SHOULDER+1,CHEST,HEAD].map(i=>i*3)

// give: when the weaker and the stronger leg start to yield, fade: for how long
// back: until when the spine holds the trunk up, and how long that takes to go
// neck: seconds until the head drops, foot: how long the soles stay put
// arms: seconds during which the hands know what they are doing
// sink: metres by which the hips are let down while the legs still hold
// poise: how well they still keep their balance, from 0 to 1
// kneel: they go down onto both knees and stay there while the spine holds
const KINDS={
  // Every string is cut at once.
  drop:{give:[0,.07],fade:.07,back:[0,.05],neck:0,foot:.16,arms:0,sink:0,poise:0},
  buckle:{give:[.05,.17],fade:.2,back:[.12,.34],neck:.45,foot:.28,arms:.9,sink:.05,poise:.45},
  knees:{give:[.06,.09],fade:.3,back:[.78,.3],neck:.55,foot:.5,arms:1.1,sink:.3,kneel:1,poise:1},
  stagger:{give:[.1,.2],fade:.2,back:[.12,.34],neck:.4,foot:.1,arms:.75,sink:.05,poise:.6},
  // Doubled over a wound, then onto the knees and to the side.
  fold:{give:[.3,.38],fade:.34,back:[1.05,.4],neck:1,foot:.8,arms:1.9,sink:.16,kneel:1,poise:.9},
  // Chest out and head back.
  arch:{give:[.16,.26],fade:.2,back:[.3,.3],neck:.08,foot:.2,arms:.55,sink:0,poise:.2},
  spun:{give:[.2,.34],fade:.22,back:[.3,.3],neck:.3,foot:.1,arms:.9,sink:.04,poise:.6},
  // Still on their feet for a moment, then on their knees, then down.
  cut:{give:[.1,.16],fade:.32,back:[1,.5],neck:.8,foot:.6,arms:1.5,sink:.3,kneel:1,poise:1},
  driven:{give:[0,.06],fade:.08,back:[.05,.18],neck:.05,foot:.2,arms:.3,sink:0,poise:0},
  stiff:{give:[.32,.36],fade:.1,back:[.4,.16],neck:.36,foot:.42,arms:0,sink:-.02,poise:.7},
  thrown:{give:[0,.03],fade:.1,back:[0,.16],neck:.16,foot:.02,arms:.45,sink:0,poise:0},
  tumble:{give:[.03,.14],fade:.18,back:[.05,.3],neck:.4,foot:.05,arms:.7,sink:0,poise:.25},
  struck:{give:[0,0],fade:.04,back:[.02,.22],neck:.12,foot:0,arms:.8,sink:0,poise:0},
  limp:{give:[0,0],fade:.05,back:[0,.1],neck:0,foot:0,arms:0,sink:0,poise:0},
  flail:{give:[0,0],fade:.2,back:[0,.12],neck:.5,foot:0,arms:1.5,sink:0,legs:1.2,poise:0}
}
// Height of the chest above the ground from which on somebody does not lie.
export const PROPPED=.205
// A foot this high above the ground is still on its way down.
export const RAISED=.4
// What the two hands do.
export const HANDS={LIMP:0,CLUTCH:1,BRACE:2,FLAIL:3}

export class Reaction{
  constructor(){
    this.legs=new Legs()
    this.wound=new Float64Array(3)
    this.lean=new Float64Array(3)
    this.hands=new Uint8Array(2)
    this.later=new Uint8Array(2)
    this.begin(null,'limp',0,0,1)
  }
  // `dx`, `dz` is the way the blow pushes, `side` the side that gives way first.
  begin(body,kind,dx,dz,side,chance=.5){
    this.kind=kind
    this.rule=KINDS[kind]
    this.dx=dx;this.dz=dz
    this.weak=side>0?1:0
    this.chance=chance
    this.late=0
    this.awake=0
    // Nobody is as quick as the next one.
    this.pace=.78+.5*(chance*7.13%1)
    // When the seat reached the ground.
    this.seat=Infinity
    // Posture: radians by which the trunk bends to the front, and leans along
    // the blow, and how fast it turns to the person's left.
    this.bend=this.sway=this.yaw=0
    this.bendNext=this.swayNext=0
    // From then on hands and posture are different.
    this.change=Infinity
    this.changed=0
    this.wound.fill(0);this.hands.fill(0)
    if(!body)return this
    body.frame()
    this.lean.set([axes[3],axes[4],axes[5]])
    this.legs.begin(body,this.rule,this.weak)
    // Until then some muscle still works.
    const {give,fade,back,foot}=this.rule
    this.awake=Math.max(give[1]+fade,back[0]+back[1],foot)/this.pace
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
  reach(hands,later=null,at=0){
    this.hands.set(hands)
    if(later){this.later.set(later);this.change=at}
    return this
  }
  post({bend=0,sway=0,yaw=0,next=null}){
    this.bend=this.bendNext=Math.tan(Math.min(1.2,bend))
    this.sway=this.swayNext=Math.tan(sway)
    this.yaw=yaw
    if(next){this.bendNext=Math.tan(Math.min(1.2,next.bend??0));this.swayNext=Math.tan(next.sway??0)}
    return this
  }
  // Stand there for a while before anything gives way.
  linger(seconds){
    this.late+=seconds
    this.awake+=seconds
    this.legs.linger(seconds)
    return this
  }
  // Try to catch the weight with that many steps.
  stagger(count){
    this.legs.steps=count
    return this.linger(.05+count*.27)
  }
  // Muscles that pull with a force, before the bodies move.
  force(body){
    const {rule,weak}=this,t=(body.time-this.late)*this.pace
    if(body.time<this.awake&&!body.landed)this.legs.force(body,t,this.spine(body))
    if(body.time>this.change){this.hands.set(this.later);this.changed=this.change;this.change=Infinity}
    if(this.yaw)this.turn(body,wane(body.time,.12+this.late*.7,.3))
    const loose=Math.max(t-rule.back[0]-rule.back[1],body.time-this.seat-.2)
    if(loose>0&&!body.still)this.topple(body,loose)
    if(body.landed)this.drop(body)
    const neck=wane(t,rule.neck,.3)
    if(neck>0)this.head(body,neck)
    if(rule.arms)for(let k=0;k<2;k++)this.arm(body,k,wane(t,rule.arms*(k===weak?1:.72),.35)*smooth((body.time-.05)/.16))
    if(rule.legs&&!body.landed)for(let k=0;k<2;k++)this.kick(body,k,wane(t,rule.legs,.4))
  }
  // The trunk turns about the line of the hips. That moves nobody from the spot:
  // what the joints gain together is taken back.
  turn(body,tone){
    if(tone<=0){this.yaw=0;return}
    const {p,v}=body,w=this.yaw*tone,cx=(p[0]+p[3])*.5,cz=(p[2]+p[5])*.5,vx=(v[0]+v[3])*.5,vz=(v[2]+v[5])*.5
    let mx=0,mz=0,all=0
    for(let i=0;i<6;i++){
      const j=TRUNK[i],x=p[j]-cx,z=p[j+2]-cz,r2=x*x+z*z+1e-4
      const by=(w-((v[j]-vx)*z-(v[j+2]-vz)*x)/r2)*.07,m=1/W[j/3]
      v[j]+=z*by;v[j+2]-=x*by
      mx+=m*z*by;mz-=m*x*by;all+=m
    }
    mx/=all;mz/=all
    for(let i=0;i<6;i++){v[TRUNK[i]]-=mx;v[TRUNK[i]+2]-=mz}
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
  // Muscles that keep a posture, after the joints have moved.
  hold(body){
    const spine=this.spine(body)
    if(spine>0)this.upright(body,spine)
  }
  // How well the back still holds the trunk. Nobody sits there like a doll:
  // soon after the seat has reached the ground it lets go.
  spine({p,base,radius,time}){
    const {back}=this.rule,low=Math.min(p[1]-base[0]-radius[0],p[4]-base[1]-radius[1])
    if(this.seat>time&&low<.02)this.seat=time
    return Math.min(wane((time-this.late)*this.pace,back[0],back[1]),wane(time-this.seat,.05,.24))
  }
  // Keep the shoulders above the hips, leaning as they did when it began and
  // by whatever the posture adds.
  upright(body,tone){
    const {p,size}=body,s=SHOULDER*3,k=.016*tone
    const {lean}=this,t=smooth(body.time/.22),later=this.changed?smooth((body.time-this.changed)/.25):0
    const bend=this.bend+(this.bendNext-this.bend)*later,sway=this.sway+(this.swayNext-this.sway)*later
    let lx=lean[0],ly=lean[1],lz=lean[2]
    if(bend||sway){
      // The front of the hips on the ground plan.
      const hx=p[3]-p[0],hz=p[5]-p[2],n=bend*t/(Math.sqrt(hx*hx+hz*hz)||1)
      lx+=this.dx*sway*t-hz*n;lz+=this.dz*sway*t+hx*n
    }
    const L=.447*size/Math.sqrt(lx*lx+ly*ly+lz*lz)
    const x=(p[0]+p[3])*.5+lx*L-(p[s]+p[s+3])*.5
    const y=(p[1]+p[4])*.5+ly*L-(p[s+1]+p[s+4])*.5
    const z=(p[2]+p[5])*.5+lz*L-(p[s+2]+p[s+5])*.5
    const a=W[SHOULDER],b=W[HIP],m=k*a/(a+b),n=k-m
    for(let i=0;i<6;i+=3){
      p[s+i]+=x*m;p[s+i+1]+=y*m;p[s+i+2]+=z*m
      p[i]-=x*n;p[i+1]-=y*n;p[i+2]-=z*n
    }
  }
  // Limp bodies do not balance on their knees or heels. Tip over what is still
  // stacked, the longer it stands the harder: to where the trunk leans already,
  // over the weaker side when it has folded down onto the knees or rests on them.
  topple(body,loose){
    const {p,v,size,base}=body,s=SHOULDER*3
    // On an arm that is still under the body the chest lies this high as well.
    if((p[1]+p[4])*.5-base[0]<.25*size&&p[CHEST*3+1]-base[CHEST]<PROPPED*size)return
    const by=h*Math.min(12,4+loose*12)
    if(axes[4]>.5&&loose<.7){
      const x=axes[3]+this.dx*.12,z=axes[5]+this.dz*.12,n=by/(Math.hypot(x,z)||1)
      this.tip(body,x*n,z*n,0)
      return
    }
    // It only has to lose its hold, to the side where the hips are not above the
    // legs. Some do stay on their knees and their face.
    let n=1/(Math.hypot(axes[9],axes[11])||1),off=0
    for(let j=KNEE*3;j<SHOULDER*3;j+=3)off+=((p[0]+p[3])*.5-p[j])*axes[9]*n+((p[2]+p[5])*.5-p[j+2])*axes[11]*n
    n*=Math.abs(off)>.12?Math.sign(off):this.weak?1:-1
    const x=axes[9]*n,z=axes[11]*n
    if(loose>3)return
    // Sitting, it is the shoulders that go over. On the knees it is the hips.
    if((p[1]+p[4])*.5-base[0]<.2*size){if((v[s]+v[s+3])*x+(v[s+2]+v[s+5])*z<2)this.tip(body,x*by,z*by,0)}
    else if((v[0]+v[3])*x+(v[2]+v[5])*z<1.2)this.tip(body,x*by*.6,z*by*.6,1.7)
  }
  // A leg that points up when the body has come down does not stay there.
  drop({p,v,base,size}){
    for(let k=0;k<2;k++){
      const j=(ANKLE+k)*3
      if(p[j+1]-base[ANKLE+k]<RAISED*size)continue
      const side=k?2.5*h:-2.5*h
      for(let i=0;i<3;i++){v[j+i]+=axes[9+i]*side-axes[3+i]*7*h;v[j-6+i]+=axes[9+i]*side-axes[3+i]*5*h}
    }
  }
  // Shoulders go one way, the hips by a share of it, and all the rest the other
  // way, so that nobody is pushed along the street.
  tip({v},x,z,hips){
    const s=SHOULDER*3,mean=(2/W[SHOULDER]+2*hips/W[HIP])/TOTAL,u=x*mean,w=z*mean
    for(let i=0;i<6;i+=3){
      v[i]+=x*hips;v[i+2]+=z*hips
      v[s+i]+=x;v[s+i+2]+=z
    }
    for(let j=0;j<JOINTS*3;j+=3){v[j]-=u;v[j+2]-=w}
  }
  head(body,tone){
    const {p,v,size}=body,s=SHOULDER*3,q=HEAD*3,L=NECK*size,K=170*tone*h,C=15*tone*h
    for(let i=0;i<3;i++){
      const at=(p[s+i]+p[s+3+i])*.5+(axes[3+i]*.985+axes[6+i]*.17)*L
      const by=(at-p[q+i])*K-(v[q+i]-(v[s+i]+v[s+3+i])*.5)*C
      v[q+i]+=by
      // The neck rests on the shoulders.
      v[s+i]-=by*.37;v[s+3+i]-=by*.37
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
  plant(body){this.legs.plant(body)}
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
