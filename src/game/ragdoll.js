import {clamp} from './common.js'
import {gravity} from './gravity.js'

// Sixteen joints held together by lengths. Whoever goes down near the player
// gets this body: it starts from the pose of the last picture, the muscles
// give way over a few tenths of a second, and what is left is weight.
// The joint of the person's right side has number n, the left one n+1.
export const HIP=0,KNEE=2,ANKLE=4,TOE=6,SHOULDER=8,ELBOW=10,WRIST=12,CHEST=14,HEAD=15,JOINTS=16
const N=JOINTS*3
// Short steps with few passes keep the bones stiff without feeding energy
// into the knees. Four of them make up one tick of the simulation.
export const h=1/240
const PASSES=3
// Sinews stop a joint softly. One pass takes back this share of the way that it
// went too far, and never more than so many metres.
const EASE=.008,SOFT=.35
// Metres per step by which sinews spread a folded limb. Weight does .00017.
const SINEW=.00013
// Joules that muscles can add in one step, and limp flesh.
const EFFORT=.7,LIMP=.012
// Metres per second with which a whole body can leave the ground again: only
// after a hard landing. A limb that is squeezed below a body does not jack it up.
const BOUNCE=.45,CREEP=.03,SPRING=.12
// Flesh does not bounce, it gives. Of every metre per second that the ground
// stops, so much of the motion of the limbs and of the spin is gone, and lying
// flesh resists being rolled over, in radians per second squared.
const SHOCK=1.5,TWIST=2.6,ROLLING=5
// Joints that make somebody more than a pair of feet on the ground, and those
// that make them lie there.
const FLESH=0xff0f,UPPER=0xc300
// Kilograms. The thigh and the calf hang on the joints at their ends.
const MASS=[9,9,6,6,3,3,1.1,1.1,7,7,2.7,2.7,1.7,1.7,13,5.2]
export const W=Float64Array.from(MASS,m=>1/m)
export const TOTAL=MASS.reduce((a,b)=>a+b)
export const THIGH=.437,ARM=.303,NECK=.257
// The ball of the foot from the ankle, in the frame of the shoe.
export const BALL=[-.05,.13]
const FOOT=Math.hypot(...BALL)

// Pairs of joints with the least and the greatest distance between them.
// First what keeps the limbs out of each other and out of the trunk, then the
// bones, which have the last word in every pass.
const FAR=9
// The thigh meets the belly, so a knee keeps away from the shoulder above it,
// and further from the other one.
const LAP=.24,ACROSS=.34
// A thigh only goes up in front of the body, never beside it. How far depends on
// the sinews behind the knee: hardly above the hip with a straight leg, and up
// to the chest when it is folded.
const STRAIGHT=.35,FOLDED=1.9
// The trunk with the head above one hip, and how far it turns when a leg is
// moved by a metre at a distance of one metre.
const ABOVE=[HIP,HIP+1,SHOULDER,SHOULDER+1,CHEST,HEAD],COUNTER=1.2
// Radians by which the shoulders can turn against the hips, and the share of a
// correction that the shoulders make. They are wider and heavier.
const WRING=.82,SHOULDERS_TURN=.26
const gaps=[[KNEE,KNEE+1,.15],[ANKLE,ANKLE+1,.12],[KNEE,ANKLE+1,.13],[KNEE+1,ANKLE,.13],[CHEST,HEAD,.38]]
const bones=[]
for(const k of [0,1]){
  const arm=ELBOW+k,hand=WRIST+k,knee=KNEE+k,foot=ANKLE+k
  gaps.push([HIP+k,foot,.24],[SHOULDER+k,hand,.17],[CHEST,arm,.16],[CHEST,hand,.15],
    [HIP+k,hand,.13],[HIP+1-k,hand,.13],[HEAD,hand,.17],[HEAD,arm,.17],[HEAD,knee,.21],[knee,TOE+k,.425])
  bones.push([HIP+k,knee,THIGH],[knee,foot,THIGH],[foot,TOE+k,FOOT],[SHOULDER+k,arm,ARM],[arm,hand,ARM])
}
const TRUNK=[[HIP,HIP+1],[SHOULDER,SHOULDER+1],[HIP,SHOULDER],[HIP+1,SHOULDER+1],[HIP,SHOULDER+1],[HIP+1,SHOULDER]]
export const RULES=[...gaps,...bones,...TRUNK],COUNT=RULES.length
const FROM=Int32Array.from(RULES,r=>r[0]*3),TO=Int32Array.from(RULES,r=>r[1]*3)
const SHARE=Float64Array.from(RULES,r=>W[r[0]]/(W[r[0]]+W[r[1]]))
// The spine gives a little: the back rounds, one side shortens, the shoulders
// turn against the hips. Twisting by 35 degrees changes a diagonal by one percent.
const GIVE=[[1,1],[.97,1],[.9,1.012],[.9,1.012],[.93,1],[.93,1]]

// How far the skin is from the joint, by the direction of the surface.
const HIPS=[.088,.05,.112],SHOULDERS=[.062,.09,.112],BELLY=[.17,.1,.118]
const ROUND=Float64Array.from([.1,.1,.062,.062,.052,.052,.04,.04,.1,.1,.046,.046,.038,.038,.12,.105])
// Rubber soles hold better than cloth, as long as somebody stands on them. The
// legs of a limp body slide out, and its arms prop up nothing.
const STAND=Float64Array.from([.62,.62,.6,.6,.8,.8,.85,.85,.6,.6,.5,.5,.55,.55,.62,.5])
const GRIP=STAND.map((g,i)=>i>=KNEE&&i<SHOULDER?.3:i>=ELBOW&&i<CHEST?.22:g)

// Axes of the trunk and of the pelvis, shared by everything below:
// 0 to 2 across to the person's left, 3 to 5 up the spine, 6 to 8 to the front,
// 9 to 11 across the pelvis, 12 to 14 its front.
export const axes=new Float64Array(15)

export class Ragdoll{
  constructor(){
    this.p=new Float64Array(N)
    this.o=new Float64Array(N)
    this.v=new Float64Array(N)
    // Height of the ground below each joint, its slope and the radius there.
    this.base=new Float64Array(JOINTS)
    this.slope=new Float64Array(JOINTS*2)
    this.radius=new Float64Array(JOINTS)
    this.low=new Float64Array(COUNT)
    this.high=new Float64Array(COUNT)
    this.owed=new Float64Array(3)
    this.size=1
    this.reset()
  }
  reset(){
    this.time=0
    this.pending=0
    this.quiet=0
    this.touched=0
    // Metres per second that the ground has stopped since the last tick.
    this.shock=0
    // Seconds spent lying almost still, and how firmly the limits still turn
    // a joint back. They let go in the end, or shoes would twitch for ever.
    this.still=0
    this.firm=SOFT
    // Seconds since the trunk reached the ground. From then on sinews hold the
    // weight of a limb, but no longer that of the whole body.
    this.landed=0
    this.ease=EASE
    this.sloped=false
    this.world=null
    this.drive=null
  }
  // Take over a recorded pose. `yaw` turns the shoes, `pitch` rolls them.
  begin(sample,face,width,vx,vy,vz){
    const {p,v,low,high}=this,size=this.size=sample.size,{points,root,head,pitch}=sample
    this.reset()
    const put=(i,q)=>{
      p[i*3]=root.x+q.x*size;p[i*3+1]=root.y+q.y*size;p[i*3+2]=root.z+q.z*size
    }
    for(let k=0;k<2;k++){
      const n=k*6
      put(HIP+k,points[n]);put(KNEE+k,points[n+1]);put(ANKLE+k,points[n+2])
      put(SHOULDER+k,points[n+3]);put(ELBOW+k,points[n+4]);put(WRIST+k,points[n+5])
      const s=Math.sin(pitch[k]),c=Math.cos(pitch[k]),a=(ANKLE+k)*3,t=(TOE+k)*3
      const down=BALL[0]*c-BALL[1]*s,along=BALL[0]*s+BALL[1]*c
      p[t]=p[a]+face.x*along*size
      p[t+1]=p[a+1]+down*size
      p[t+2]=p[a+2]+face.z*along*size
    }
    p[HEAD*3]=head.p.x;p[HEAD*3+1]=head.p.y;p[HEAD*3+2]=head.p.z
    for(let i=0;i<3;i++)p[CHEST*3+i]=.235*(p[i]+p[3+i])+.265*(p[SHOULDER*3+i]+p[SHOULDER*3+3+i])
    for(let i=0;i<N;i+=3){v[i]=vx;v[i+1]=vy;v[i+2]=vz}
    const x=.462*width,trunk=[.18,2*x,Math.hypot(x-.09,.447),0,Math.hypot(x+.09,.447),0]
    trunk[3]=trunk[2];trunk[5]=trunk[4]
    for(let n=0;n<COUNT;n++){
      const [,,length]=RULES[n],t=n-COUNT+TRUNK.length
      if(t>=0){low[n]=trunk[t]*GIVE[t][0]*size;high[n]=trunk[t]*GIVE[t][1]*size}
      else{low[n]=length*size;high[n]=n<gaps.length?FAR:length*size}
    }
    this.frame()
    this.thickness()
  }
  // The trunk is a plate between hips and shoulders.
  frame(){
    const {p}=this,s=SHOULDER*3
    let ux=p[s]+p[s+3]-p[0]-p[3],uy=p[s+1]+p[s+4]-p[1]-p[4],uz=p[s+2]+p[s+5]-p[2]-p[5]
    let n=1/(Math.sqrt(ux*ux+uy*uy+uz*uz)||1)
    ux*=n;uy*=n;uz*=n
    const across=(at,x,y,z)=>{
      const d=x*ux+y*uy+z*uz
      x-=d*ux;y-=d*uy;z-=d*uz
      const n=1/(Math.sqrt(x*x+y*y+z*z)||1)
      axes[at]=x*=n;axes[at+1]=y*=n;axes[at+2]=z*=n
      const f=at?12:6
      axes[f]=y*uz-z*uy;axes[f+1]=z*ux-x*uz;axes[f+2]=x*uy-y*ux
    }
    axes[3]=ux;axes[4]=uy;axes[5]=uz
    // The chest turns with the shoulders and a little with the hips.
    const hx=p[3]-p[0],hy=p[4]-p[1],hz=p[5]-p[2]
    across(0,p[s+3]-p[s]+hx*.4,p[s+4]-p[s+1]+hy*.4,p[s+5]-p[s+2]+hz*.4)
    across(9,hx,hy,hz)
  }
  // On the back a body is as thick as the chest is deep, on the side as wide
  // as the shoulders. A shoe stands on its sole or lies on its edge.
  thickness(){
    const {radius,size,p}=this,x=axes[1],y=axes[4],z=axes[7]
    const across=([a,b,c])=>Math.sqrt((a*x)**2+(b*y)**2+(c*z)**2)*size
    for(let i=0;i<JOINTS;i++)radius[i]=ROUND[i]*size
    radius[HIP]=radius[HIP+1]=across(HIPS)
    radius[SHOULDER]=radius[SHOULDER+1]=across(SHOULDERS)
    radius[CHEST]=across(BELLY)
    for(let k=0;k<2;k++){
      const a=(ANKLE+k)*3,t=(TOE+k)*3,n=(KNEE+k)*3
      // The sole faces away from the shin, square to the line of the foot.
      const f=(p[t+1]-p[a+1])/(FOOT*size),s=(p[n+1]-p[a+1])/(THIGH*size)
      const dot=((p[t]-p[a])*(p[n]-p[a])+(p[t+1]-p[a+1])*(p[n+1]-p[a+1])+(p[t+2]-p[a+2])*(p[n+2]-p[a+2]))/(FOOT*THIGH*size*size)
      const up=clamp((s-dot*f)/Math.sqrt(Math.max(.05,1-dot*dot)),-1,1)
      const nose=.933*f+.359*up,sole=.933*up-.359*f,edge=.05*Math.sqrt(Math.max(0,1-nose*nose-sole*sole))
      radius[ANKLE+k]=Math.max(.045,edge+(sole>0?.088*sole:-.032*sole)+Math.max(0,.075*nose))*size
      radius[TOE+k]=Math.max(.036,edge+(sole>0?.038*sole:-.05*sole)+Math.max(0,-.05*nose))*size
    }
  }
  // Limp joints are not loose hinges. Sinews open a limb that is folded up, so
  // nobody ends as a ball. They are weaker than its weight and lift nothing.
  unfold(){
    const {size}=this
    for(let k=0;k<2;k++){
      this.spread(HIP+k,ANKLE+k,.72*size)
      this.spread(SHOULDER+k,KNEE+k,.74*size)
      this.spread(SHOULDER+k,WRIST+k,.42*size)
    }
  }
  spread(i,j,length){
    const {p}=this,a=i*3,b=j*3
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],d=Math.sqrt(x*x+y*y+z*z)
    if(d>=length||d<1e-6)return
    const k=SINEW*Math.min(1,(length-d)*8)/d,m=W[i]/(W[i]+W[j])
    p[a]-=x*k*m;p[a+1]-=y*k*m;p[a+2]-=z*k*m
    p[b]+=x*k*(1-m);p[b+1]+=y*k*(1-m);p[b+2]+=z*k*(1-m)
  }
  // Pull two joints towards a distance, by a share of what is missing.
  pull(i,j,length,share,least=false){
    const {p}=this,a=i*3,b=j*3
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],d=Math.sqrt(x*x+y*y+z*z)
    if(d<1e-6||least&&d>=length)return
    const k=share*(d-length)/d,m=W[i]/(W[i]+W[j])
    p[a]+=x*k*m;p[a+1]+=y*k*m;p[a+2]+=z*k*m
    p[b]-=x*k*(1-m);p[b+1]-=y*k*(1-m);p[b+2]-=z*k*(1-m)
  }
  lengths(){
    const {p,low,high}=this
    for(let n=0;n<COUNT;n++){
      const a=FROM[n],b=TO[n],x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
      const d2=x*x+y*y+z*z,lo=low[n],hi=high[n]
      if(d2<=hi*hi&&d2>=lo*lo||d2<1e-12)continue
      const d=Math.sqrt(d2),k=(d>hi?d-hi:d-lo)/d,s=SHARE[n]*k,t=k-s
      p[a]+=x*s;p[a+1]+=y*s;p[a+2]+=z*s
      p[b]-=x*t;p[b+1]-=y*t;p[b+2]-=z*t
    }
    this.belly()
  }
  // The middle of the trunk rides between its four corners.
  belly(){
    const {p}=this,s=SHOULDER*3,c=CHEST*3
    for(let i=0;i<3;i++){
      const d=.235*(p[i]+p[3+i])+.265*(p[s+i]+p[s+3+i])-p[c+i]
      // By their weights, so that nothing is gained together.
      p[c+i]+=d*.711
      const back=d*.289
      p[i]-=back;p[3+i]-=back;p[s+i]-=back;p[s+3+i]-=back
    }
  }
  // Turn a joint back into its limits. That is a repair and not a blow: it
  // moves the joint without giving it speed, or a folded knee would kick the
  // whole body into the air. Only speed that leads further out is lost, and
  // the joint `q` that the limb hangs on takes over what it loses. Otherwise a
  // limb at its limit would carry the falling body like a parachute.
  repair(j,q,x,y,z){
    const {p,o,owed}=this,m=MASS[j/3]/TOTAL
    owed[0]-=x*m;owed[1]-=y*m;owed[2]-=z*m
    p[j]+=x;p[j+1]+=y;p[j+2]+=z
    o[j]+=x;o[j+1]+=y;o[j+2]+=z
    const n=x*x+y*y+z*z
    if(n<1e-12)return
    const d=((p[j]-o[j]-p[q]+o[q])*x+(p[j+1]-o[j+1]-p[q+1]+o[q+1])*y+(p[j+2]-o[j+2]-p[q+2]+o[q+2])*z)/n
    if(d>=0)return
    const s=d*W[j/3]/(W[j/3]+W[q/3]),t=d-s
    o[j]+=x*s;o[j+1]+=y*s;o[j+2]+=z*s
    o[q]-=x*t;o[q+1]-=y*t;o[q+2]-=z*t
  }
  // Keep two joints apart like soft flesh between them: it stops them where
  // they meet, and does not throw them back.
  apart(i,j,least){
    const {p,o}=this,a=i*3,b=j*3
    let x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const d=Math.sqrt(x*x+y*y+z*z)
    if(d>=least||d<1e-6)return
    x/=d;y/=d;z/=d
    const m=W[i]/(W[i]+W[j]),by=Math.min(EASE,(least-d)*SOFT)
    // Closing speed goes, by the weights of the two.
    const v=Math.min(0,(p[b]-o[b]-p[a]+o[a])*x+(p[b+1]-o[b+1]-p[a+1]+o[a+1])*y+(p[b+2]-o[b+2]-p[a+2]+o[a+2])*z)
    const s=by*m,t=by-s,g=v*m,q=v-g
    p[a]-=x*s;p[a+1]-=y*s;p[a+2]-=z*s
    p[b]+=x*t;p[b+1]+=y*t;p[b+2]+=z*t
    o[a]-=x*(s+g);o[a+1]-=y*(s+g);o[a+2]-=z*(s+g)
    o[b]+=x*(t+q);o[b+1]+=y*(t+q);o[b+2]+=z*(t+q)
  }
  // The spine turns only so far. Hips and shoulders share the way back, and
  // the spin that led there is gone.
  wring(){
    const {p,o}=this,s=SHOULDER*3,ux=axes[3],uy=axes[4],uz=axes[5]
    // The lines across the shoulders and the hips, square to the spine, and
    // the way that their left ends move when they turn to the left.
    let bx=p[s+3]-p[s],by=p[s+4]-p[s+1],bz=p[s+5]-p[s+2],ax=p[3]-p[0],ay=p[4]-p[1],az=p[5]-p[2]
    const b=bx*ux+by*uy+bz*uz,a=ax*ux+ay*uy+az*uz
    bx-=ux*b;by-=uy*b;bz-=uz*b;ax-=ux*a;ay-=uy*a;az-=uz*a
    const sx=uy*bz-uz*by,sy=uz*bx-ux*bz,sz=ux*by-uy*bx,hx=uy*az-uz*ay,hy=uz*ax-ux*az,hz=ux*ay-uy*ax
    const angle=Math.atan2(hx*bx+hy*by+hz*bz,ax*bx+ay*by+az*bz),way=Math.sign(angle),over=Math.abs(angle)-WRING
    if(over<=0)return
    const turn=(at,x,y,z)=>((p[at+3]-o[at+3]-p[at]+o[at])*x+(p[at+4]-o[at+4]-p[at+1]+o[at+1])*y+(p[at+5]-o[at+5]-p[at+2]+o[at+2])*z)/(x*x+y*y+z*z+1e-6)
    const spin=Math.max(0,(turn(s,sx,sy,sz)-turn(0,hx,hy,hz))*way)*way,fix=way*Math.min(.03,over*SOFT)
    const swing=(at,x,y,z,by,less)=>{
      by*=.5;less*=.5
      p[at+3]+=x*by;p[at+4]+=y*by;p[at+5]+=z*by
      p[at]-=x*by;p[at+1]-=y*by;p[at+2]-=z*by
      by+=less
      o[at+3]+=x*by;o[at+4]+=y*by;o[at+5]+=z*by
      o[at]-=x*by;o[at+1]-=y*by;o[at+2]-=z*by
    }
    swing(s,sx,sy,sz,-fix*SHOULDERS_TURN,spin*SHOULDERS_TURN)
    swing(0,hx,hy,hz,fix*(1-SHOULDERS_TURN),-spin*(1-SHOULDERS_TURN))
  }
  // Knees only bend forwards and elbows only backwards, however the limb lies.
  // The natural direction turns with the limb by the shortest way from hanging
  // down along the trunk.
  hinge(i,m,e,side,front,arm){
    const {p,size}=this,a=i*3,b=m*3,c=e*3
    let x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2]
    const d=Math.sqrt(x*x+y*y+z*z)
    if(d<1e-4)return
    x/=d;y/=d;z/=d
    const sign=arm?-1:1,fx=axes[front]*sign,fy=axes[front+1]*sign,fz=axes[front+2]*sign
    const ex=-axes[3],ey=-axes[4],ez=-axes[5],along=1+ex*x+ey*y+ez*z
    if(along<.12)return
    const k=(fx*x+fy*y+fz*z)/along
    const nx=fx-k*(ex+x),ny=fy-k*(ey+y),nz=fz-k*(ez+z)
    // Across the limb, away from the other one.
    const q=arm?-side:side
    const sx=(ny*z-nz*y)*q,sy=(nz*x-nx*z)*q,sz=(nx*y-ny*x)*q
    if(!arm)this.shoe(e,nx,ny,nz,sx,sy,sz)
    const bx=p[b]-(p[a]+p[c])*.5,by=p[b+1]-(p[a+1]+p[c+1])*.5,bz=p[b+2]-(p[a+2]+p[c+2])*.5
    const ahead=bx*nx+by*ny+bz*nz,out=bx*sx+by*sy+bz*sz,bend=Math.sqrt(ahead*ahead+out*out)
    if(bend<.004*size)return
    let f=ahead,s=out
    if(arm){
      // The upper arm turns freely in the shoulder. Only the inside is barred.
      const over=-(ahead*.8+out*.6)
      if(over<=0)return
      f+=over*.8;s+=over*.6
    }else{
      f=Math.max(0,f)
      const room=.006*size
      s=clamp(s,-.36*f-room,1.15*f+room)
      if(f===ahead&&s===out)return
    }
    // Swing the joint about the line of the limb, so that no bone is stretched.
    const n=Math.sqrt(f*f+s*s)
    if(bend>.04*size&&n>.002){f*=bend/n;s*=bend/n}
    f-=ahead;s-=out
    const far=Math.sqrt(f*f+s*s),by1=far*this.firm>this.ease?this.ease/far:this.firm
    f*=by1;s*=by1
    this.repair(b,a,f*nx+s*sx,f*ny+s*sy,f*nz+s*sz)
  }
  // The foot points where the knee points. It falls outwards on a leg at rest.
  shoe(i,nx,ny,nz,sx,sy,sz){
    const {p,size}=this,a=i*3,b=a+6
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const out=x*sx+y*sy+z*sz,ahead=x*nx+y*ny+z*nz
    this.tilt(b,0,x,y,z,sx,sy,sz,clamp(out,-.055*size,.115*size)-out)
    this.tilt(b,0,x,y,z,nx,ny,nz,Math.max(ahead,-.055*size)-ahead)
  }
  // Swing a bone (x,y,z) about its upper end until it has moved by so much
  // along an axis. What hangs on its lower end comes along.
  tilt(j,more,x,y,z,ax,ay,az,by){
    if(!by)return
    by=Math.max(-this.ease,Math.min(this.ease,by*this.firm))
    const n=(x*ax+y*ay+z*az)/(x*x+y*y+z*z||1)
    x=(ax-x*n)*by;y=(ay-y*n)*by;z=(az-z*n)*by
    this.repair(j,j-6,x,y,z)
    if(more)for(let k=j+6;k<=j+more;k+=6)this.repair(k,j-6,x,y,z)
    if(more)this.counter(j-6,j,x,y,z)
  }
  // Where a thigh is turned back the trunk turns the other way. Somebody who
  // kneels bent over backwards would hang on the limit of the hips for ever.
  counter(a,b,x,y,z){
    const {p,o,owed}=this,k=COUNTER/(this.size*this.size)
    const rx=p[b]-p[a],ry=p[b+1]-p[a+1],rz=p[b+2]-p[a+2]
    const wx=(rz*y-ry*z)*k,wy=(rx*z-rz*x)*k,wz=(ry*x-rx*y)*k
    for(let n=0;n<ABOVE.length;n++){
      const i=ABOVE[n],j=i*3
      if(j===a)continue
      const u=p[j]-p[a],v=p[j+1]-p[a+1],w=p[j+2]-p[a+2],m=MASS[i]/TOTAL
      const dx=wy*w-wz*v,dy=wz*u-wx*w,dz=wx*v-wy*u
      p[j]+=dx;p[j+1]+=dy;p[j+2]+=dz
      o[j]+=dx;o[j+1]+=dy;o[j+2]+=dz
      owed[0]-=dx*m;owed[1]-=dy*m;owed[2]-=dz*m
    }
  }
  // Thighs and upper arms swing within the sockets of the hips and shoulders.
  socket(i,j,side,front,length,back,wide,cross){
    const {p}=this,a=i*3,b=j*3,x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const f=x*axes[front]+y*axes[front+1]+z*axes[front+2],r=front===6?0:9,more=front===6?6:12
    if(f<-back*length)this.tilt(b,more,x,y,z,axes[front],axes[front+1],axes[front+2],-back*length-f)
    const s=x*axes[r]+y*axes[r+1]+z*axes[r+2],out=s*side
    const by=out>wide*length?wide*length-out:out<-cross*length?-cross*length-out:0
    if(by)this.tilt(b,more,x,y,z,axes[r],axes[r+1],axes[r+2],by*side)
  }
  // Bring down a thigh that is raised further than it is in front of the body.
  raised(i,j,length){
    const {p}=this,a=i*3,b=j*3,c=b+6,x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const up=x*axes[3]+y*axes[4]+z*axes[5]
    if(up<=0)return
    // 1 for a straight knee, 0 for one that is bent by more than a right angle.
    const bend=clamp(.8*(x*(p[c]-p[b])+y*(p[c+1]-p[b+1])+z*(p[c+2]-p[b+2]))/(length*length)+.2,0,1)
    const flex=FOLDED+(STRAIGHT-FOLDED)*bend,n=1/Math.sqrt(1+flex*flex)
    const over=(up-flex*(x*axes[12]+y*axes[13]+z*axes[14]))*n-.05*length
    if(over>0)this.tilt(b,6,x,y,z,(axes[3]-flex*axes[12])*n,(axes[4]-flex*axes[13])*n,(axes[5]-flex*axes[14])*n,-over)
  }
  // The head stays within a cone above the shoulders.
  neck(){
    const {p,size}=this,s=SHOULDER*3,q=HEAD*3,L=NECK*size
    let x=p[q]-(p[s]+p[s+3])*.5,y=p[q+1]-(p[s+1]+p[s+4])*.5,z=p[q+2]-(p[s+2]+p[s+5])*.5
    const n=1/(Math.sqrt(x*x+y*y+z*z)||1)
    const side=clamp((x*axes[0]+y*axes[1]+z*axes[2])*n,-.6,.6)
    const nod=clamp((x*axes[6]+y*axes[7]+z*axes[8])*n,-.62,.78)
    let up=Math.sqrt(Math.max(.05,1-side*side-nod*nod))
    const m=L/Math.sqrt(side*side+nod*nod+up*up)
    x=m*(side*axes[0]+up*axes[3]+nod*axes[6])-x
    y=m*(side*axes[1]+up*axes[4]+nod*axes[7])-y
    z=m*(side*axes[2]+up*axes[5]+nod*axes[8])-z
    const w=W[HEAD],t=W[SHOULDER]*.5,k=1/(w+t),g=t*k
    p[q]+=x*w*k;p[q+1]+=y*w*k;p[q+2]+=z*w*k
    p[s]-=x*g;p[s+1]-=y*g;p[s+2]-=z*g
    p[s+3]-=x*g;p[s+4]-=y*g;p[s+5]-=z*g
  }
  joints(){
    const {size,owed,p,o}=this
    owed[0]=owed[1]=owed[2]=0
    for(let k=0;k<2;k++){
      const side=k?1:-1
      this.socket(HIP+k,KNEE+k,side,12,THIGH*size,.36,.86,.42)
      this.raised(HIP+k,KNEE+k,THIGH*size)
      this.apart(SHOULDER+k,KNEE+k,LAP*size)
      this.apart(SHOULDER+1-k,KNEE+k,ACROSS*size)
      this.socket(SHOULDER+k,ELBOW+k,side,6,ARM*size,.85,2,.6)
      this.hinge(HIP+k,KNEE+k,ANKLE+k,side,12,false)
      this.hinge(SHOULDER+k,ELBOW+k,WRIST+k,side,6,true)
    }
    // Nobody can pull themselves along by their own bootstraps: the rest of the
    // body moves back by as much as the repaired limbs went ahead.
    const [x,y,z]=owed
    if(x||y||z)for(let j=0;j<N;j+=3){p[j]+=x;p[j+1]+=y;p[j+2]+=z;o[j]+=x;o[j+1]+=y;o[j+2]+=z}
    this.wring()
    this.neck()
  }
  // Lift what is below the ground. Friction takes back the sideways part of
  // the step, up to a share of the depth that was corrected.
  ground(){
    const {p,o,base,radius,slope,sloped,drive}=this,grips=drive&&!drive.slides&&this.time<drive.awake?STAND:GRIP
    for(let i=0,j=0;i<JOINTS;i++,j+=3){
      let deep=base[i]+radius[i]-p[j+1]
      if(deep<=0)continue
      this.touched|=1<<i
      if(sloped&&(slope[i*2]||slope[i*2+1])){
        const x=-slope[i*2],z=-slope[i*2+1],n=1/Math.sqrt(1+x*x+z*z)
        deep*=n
        this.rub(j,deep*grips[i],x*n,n,z*n,deep,0,0,0)
        continue
      }
      p[j+1]+=deep
      const x=p[j]-o[j],z=p[j+2]-o[j+2],t=x*x+z*z,grip=deep*grips[i]
      if(t<=grip*grip){p[j]=o[j];p[j+2]=o[j+2]}
      else{const s=grip/Math.sqrt(t);p[j]-=x*s;p[j+2]-=z*s}
    }
  }
  // Push joint j out along a normal, against a surface that may move itself.
  rub(j,grip,nx,ny,nz,deep,vx,vy,vz){
    const {p,o}=this
    p[j]+=nx*deep;p[j+1]+=ny*deep;p[j+2]+=nz*deep
    let x=p[j]-o[j]-vx*h,y=p[j+1]-o[j+1]-vy*h,z=p[j+2]-o[j+2]-vz*h
    const d=x*nx+y*ny+z*nz
    x-=d*nx;y-=d*ny;z-=d*nz
    const t=Math.sqrt(x*x+y*y+z*z),s=t<=grip?1:grip/t
    p[j]-=x*s;p[j+1]-=y*s;p[j+2]-=z*s
  }
  step(){
    const {p,o,v,world,drive}=this
    this.time+=h
    this.touched=0
    this.frame()
    drive?.force(this)
    // What the last step left stretched or squeezed is put right before this one
    // begins. Afterwards it would turn into speed, and the body would bounce.
    this.lengths()
    let given=0,fell=0,rose=0,east=0,south=0
    const G=gravity*h,LIFT=2*gravity
    for(let i=0,n=0;i<N;i+=3,n++){
      fell+=MASS[n]*v[i+1];east+=MASS[n]*v[i];south+=MASS[n]*v[i+2]
      given+=MASS[n]*(v[i]*v[i]+v[i+1]*v[i+1]+v[i+2]*v[i+2]+LIFT*p[i+1])
      v[i+1]-=G
      o[i]=p[i];o[i+1]=p[i+1];o[i+2]=p[i+2]
      p[i]+=v[i]*h;p[i+1]+=v[i+1]*h;p[i+2]+=v[i+2]*h
    }
    drive?.hold(this)
    this.unfold()
    world?.level(this)
    for(let n=0;n<PASSES;n++){
      this.lengths()
      this.joints()
      drive?.plant(this)
      world?.solids(this,n===PASSES-1)
      this.ground()
    }
    const {touched}=this
    let taken=0
    for(let i=0,j=0;i<JOINTS;i++,j+=3){
      v[j]=(p[j]-o[j])/h
      // A joint that starts inside the pavement is lifted, not launched.
      v[j+1]=touched>>i&1?Math.min(.6,(p[j+1]-o[j+1])/h):(p[j+1]-o[j+1])/h
      v[j+2]=(p[j+2]-o[j+2])/h
      rose+=MASS[i]*v[j+1]
      taken+=MASS[i]*(v[j]*v[j]+v[j+1]*v[j+1]+v[j+2]*v[j+2]+LIFT*p[j+1])
    }
    if(touched&FLESH)this.shock+=Math.max(0,(rose-fell)/TOTAL)
    // Bones, joints and the ground only ever take energy out of a body, speed
    // and height together. A folded limb that is squeezed from two sides must
    // not throw it around.
    if(world?.pushed)return
    const most=given+2*(drive&&this.time<drive.awake?EFFORT:LIMP)
    if(taken>most)this.calm(taken-most)
    // Nobody bounces off the pavement like a ball.
    if(!touched)return
    const spring=drive&&this.time<drive.awake?BOUNCE:Math.min(BOUNCE,CREEP+SPRING*(Math.abs(fell)+Math.abs(east)+Math.abs(south))/TOTAL)
    const over=rose/TOTAL-Math.max(fell/TOTAL,spring)
    if(over>0)for(let j=1;j<N;j+=3){v[j]-=over;p[j]-=over*h}
  }
  // Take back this much, twice the joules. The limbs slow down against the
  // body as a whole first, so that it still falls freely.
  calm(much){
    const {v}=this
    let x=0,y=0,z=0,all=0
    for(let i=0,j=0;i<JOINTS;i++,j+=3){
      const m=MASS[i],a=v[j],b=v[j+1],c=v[j+2]
      x+=m*a;y+=m*b;z+=m*c;all+=m*(a*a+b*b+c*c)
    }
    x/=TOTAL;y/=TOTAL;z/=TOTAL
    const whole=TOTAL*(x*x+y*y+z*z),own=all-whole
    if(own<1e-9)return
    const s=Math.sqrt(Math.max(0,own-much)/own)
    for(let j=0;j<N;j+=3){
      v[j]=x+(v[j]-x)*s;v[j+1]=y+(v[j+1]-y)*s;v[j+2]=z+(v[j+2]-z)*s
    }
  }
  // Flesh and joints soak up the motion of the limbs against each other. What
  // the body does as a whole, its flight and its spin, stays as it is.
  soak(share,twist){
    const {p,v}=this
    let cx=0,cy=0,cz=0,mx=0,my=0,mz=0
    for(let i=0,j=0;i<JOINTS;i++,j+=3){
      const m=MASS[i]
      cx+=m*p[j];cy+=m*p[j+1];cz+=m*p[j+2]
      mx+=m*v[j];my+=m*v[j+1];mz+=m*v[j+2]
    }
    const k=1/TOTAL
    cx*=k;cy*=k;cz*=k;mx*=k;my*=k;mz*=k
    let lx=0,ly=0,lz=0,xx=.05,yy=.05,zz=.05,xy=0,xz=0,yz=0
    for(let i=0,j=0;i<JOINTS;i++,j+=3){
      const m=MASS[i],x=p[j]-cx,y=p[j+1]-cy,z=p[j+2]-cz,a=v[j]-mx,b=v[j+1]-my,c=v[j+2]-mz
      lx+=m*(y*c-z*b);ly+=m*(z*a-x*c);lz+=m*(x*b-y*a)
      xx+=m*(y*y+z*z);yy+=m*(x*x+z*z);zz+=m*(x*x+y*y)
      xy-=m*x*y;xz-=m*x*z;yz-=m*y*z
    }
    // Spin of the whole body from its angular momentum.
    const A=yy*zz-yz*yz,B=xz*yz-xy*zz,C=xy*yz-xz*yy,det=xx*A+xy*B+xz*C
    if(Math.abs(det)<1e-9)return
    const D=xx*zz-xz*xz,E=xy*xz-xx*yz,F=xx*yy-xy*xy
    const wx=(A*lx+B*ly+C*lz)/det,wy=(B*lx+D*ly+E*lz)/det,wz=(C*lx+E*ly+F*lz)/det
    const less=twist>0?Math.min(1,twist/(Math.sqrt(wx*wx+wy*wy+wz*wz)+1e-6)):0
    for(let j=0;j<N;j+=3){
      const x=p[j]-cx,y=p[j+1]-cy,z=p[j+2]-cz,a=wy*z-wz*y,b=wz*x-wx*z,c=wx*y-wy*x
      v[j]+=share*(mx+a-v[j])-a*less
      v[j+1]+=share*(my+b-v[j+1])-b*less
      v[j+2]+=share*(mz+c-v[j+2])-c*less
    }
  }
  // Advance by the time that has passed, in steps of fixed length.
  advance(dt,damping){
    this.pending=Math.min(this.pending+dt,.067)
    // The axes are shared, and until now they belonged to somebody else.
    this.frame()
    this.thickness()
    this.firm=SOFT*Math.max(0,1-this.still*.9)
    this.ease=EASE*Math.max(.035,1-this.landed*1.6)
    let most=0
    while(this.pending+1e-9>=h){
      this.step()
      this.pending-=h
    }
    this.soak(1-Math.exp(-dt*damping-this.shock*SHOCK),this.shock*TWIST+(this.touched&UPPER?dt*ROLLING:0))
    this.shock=0
    const {v,still}=this,ease=still>.4?Math.exp(-dt*(still-.4)*14):1
    for(let j=0;j<N;j+=3){
      v[j]*=ease;v[j+1]*=ease;v[j+2]*=ease
      most=Math.max(most,v[j]*v[j]+v[j+1]*v[j+1]+v[j+2]*v[j+2])
    }
    this.quiet=most<.012?this.quiet+dt:0
    return most
  }
  shift(x,y,z){
    const {p}=this
    for(let j=0;j<N;j+=3){p[j]+=x;p[j+1]+=y;p[j+2]+=z}
  }
  // Give every joint a push: fields of a blast, a blow or a passing car.
  push(i,x,y,z){
    const {v}=this,j=i*3
    v[j]+=x;v[j+1]+=y;v[j+2]+=z
  }
  rest(){
    this.v.fill(0)
    this.pending=0
  }
  // Begin to fall again from the pose at rest.
  stir(){
    this.time=this.still=this.quiet=this.landed=this.shock=0
    this.ease=EASE
  }
  get lowest(){
    const {p,radius}=this
    let y=Infinity
    for(let i=0;i<JOINTS;i++)y=Math.min(y,p[i*3+1]-radius[i])
    return y
  }
}
