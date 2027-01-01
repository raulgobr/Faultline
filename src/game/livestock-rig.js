import {RIGS} from './livestock-kinds.js'

// How the joints of an animal lie for one moment of what it does. The models are
// rigid pieces that overlap at the joints. The feet are set down first and the
// legs follow, so a hoof stays where it stands on level ground and on a slope.
//
// All of it happens in the frame of the animal: it looks along -Z, y=0 is the
// ground below its middle. The rows of a pose are {x,y,z} and {x,y,z,w}.
export const BONES=['body','neck','head','jaw','ear','ear','tail','tuft','fore','shin','foot','fore','shin','foot','hind','shank','foot','hind','shank','foot']
export const BIRD_BONES=['body','neck','head','wing','wingl','fore','shin','fore','shin']
export const bonesOf=kind=>RIGS[kind].bird?BIRD_BONES:BONES
// Left fore, right fore, left hind, right hind: the moment at which each foot is set down.
export const GAITS={
  walk:{off:[.25,.75,0,.5],duty:.66,lift:.1},
  trot:{off:[.5,0,0,.5],duty:.46,lift:.16},
  run:{off:[.62,.74,.12,0],duty:.3,lift:.24}
}
const {sin,cos,atan2,acos,PI,max,min,hypot}=Math
const row=()=>({p:{x:0,y:0,z:0},q:{x:0,y:0,z:0,w:1}})
export const newPose=()=>Array.from({length:BONES.length},row)
// What an animal does, in numbers that can be eased from one to the next.
export const newStance=()=>({phase:0,off:[.25,.75,0,.5],duty:.66,reach:0,lift:0,bob:0,rock:0,
  down:0,lie:0,sit:0,look:0,nod:0,chew:0,ears:0,wag:0,raise:0,flap:0,limp:0,slope:0,lean:0})

// How far the neck has to bow for the mouth to reach the grass.
const BOWED=-1.36
const bows=new Map()
function bowOf(r){
  let m=bows.get(r)
  if(m===undefined){
    const long=hypot(r.head[1],r.head[2]),up=atan2(r.head[1],-r.head[2])
    const need=(r.body[1]+r.neck[1]*.95-r.muzzle*.977-.03*r.body[1])/long
    bows.set(r,m={neck:up+Math.asin(max(.2,min(.95,need))),head:r.nod-BOWED})
  }
  return m
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const mul=(o,a,b)=>{
  const x=a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y=a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,z=a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,w=a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z
  o.x=x;o.y=y;o.z=z;o.w=w
  return o
}
const turn={x:0,y:0,z:0,w:1}
// Adds a turn about one axis of the piece itself.
const about=(q,axis,angle)=>{
  turn.x=turn.y=turn.z=0
  turn[axis]=sin(angle*.5)
  turn.w=cos(angle*.5)
  return mul(q,q,turn)
}
const copy=(o,q)=>{o.x=q.x;o.y=q.y;o.z=q.z;o.w=q.w;return o}
// out = p + q * (x,y,z)
export const carry=(out,p,q,x,y,z)=>{
  const u=2*(q.y*z-q.z*y),v=2*(q.z*x-q.x*z),t=2*(q.x*y-q.y*x)
  out.x=p.x+x+q.w*u+q.y*t-q.z*v
  out.y=p.y+y+q.w*v+q.z*u-q.x*t
  out.z=p.z+z+q.w*t+q.x*v-q.y*u
  return out
}
const joint=(out,from,[x,y,z],side=1)=>carry(out.p,from.p,from.q,x*side,y,z)

const memo=new Map()
function limbOf(l){
  let m=memo.get(l)
  if(!m)memo.set(l,m={a:hypot(l.knee[1],l.knee[2]),b:hypot(l.heel[1],l.heel[2]),upper:atan2(l.knee[2],-l.knee[1]),lower:atan2(l.heel[2],-l.heel[1])})
  return m
}
// Two bones from the joint in the trunk to a heel at (y,z). `fold` turns them into the
// way they lie under a resting animal: `one` and `two` are their angles there.
function reachFor(upper,lower,foot,l,x,y,z,tilt,fold=0,one=0,two=0){
  const m=limbOf(l),from=upper.p,dy=y-from.y,dz=z-from.z,d=min(max(hypot(dy,dz),Math.abs(m.a-m.b)+.004),(m.a+m.b)*.9995)
  const way=atan2(dz,-dy),open=acos(max(-1,min(1,(m.a*m.a+d*d-m.b*m.b)/(2*m.a*d))))
  let first=way-l.bend*open,ey=from.y-d*cos(way),ez=from.z+d*sin(way)
  if(fold>0)first+=(one-first)*fold
  const ky=from.y-m.a*cos(first),kz=from.z+m.a*sin(first)
  let second=atan2(ez-kz,-(ey-ky))
  if(fold>0){
    second+=(two-second)*fold
    ey=ky-m.b*cos(second)
    ez=kz+m.b*sin(second)
    tilt+=(-two-tilt)*fold
  }
  const spread=x-from.x
  copy(upper.q,{x:0,y:0,z:0,w:1});about(upper.q,'x',m.upper-first)
  lower.p.x=from.x+spread*m.a/(m.a+m.b);lower.p.y=ky;lower.p.z=kz
  copy(lower.q,{x:0,y:0,z:0,w:1});about(lower.q,'x',m.lower-second)
  if(!foot)return
  foot.p.x=x;foot.p.y=ey;foot.p.z=ez
  copy(foot.q,{x:0,y:0,z:0,w:1});about(foot.q,'x',tilt)
}
// Where a foot is in its round: metres along and above its place, and its tilt.
const step={z:0,y:0,tilt:0}
function stepOf(s,i,size){
  const t=(s.phase+s.off[i])%1
  if(t<s.duty){step.z=s.reach*(2*t/s.duty-1);step.y=0;step.tilt=0;return step}
  const u=(t-s.duty)/(1-s.duty)
  step.z=s.reach*(1-2*ease(u))
  step.y=s.lift*size*sin(PI*u)
  step.tilt=-1.25*sin(PI*min(1,u*1.25))*min(1,s.lift*9)
  return step
}

// How far a tail has to be lifted so that it ends on the ground and not in it.
function restTail(r,y,pitch){
  const [,down,back]=r.tuft,below=atan2(-down,back)+pitch,long=hypot(down,back)
  return max(0,below-Math.asin(max(0,min(1,(y-r.body[1]*.06)/long))))
}

// Fills `out` with the joints of an animal in the state `s`.
export function pose(kind,s,out){
  const r=RIGS[kind]
  if(r.bird)return perch(r,s,out)
  const [body,neck,head,jaw,right,left,tail,tuft]=out,high=r.body[1],lie=s.lie,sit=s.sit
  const beat=2*PI*s.phase,low=high*(r.claws?.3:.36)
  body.p.x=0
  body.p.z=0
  body.p.y=high+(low-high)*lie-high*.31*sit+s.bob*high*cos(beat*2)-s.limp*high*.5
  copy(body.q,{x:0,y:0,z:0,w:1})
  about(body.q,'x',s.slope*(1-sit*.5)+s.rock*sin(beat)+.62*sit-.05*s.down)
  about(body.q,'z',s.lean*.7+lie*.12)
  const bow=s.down,far=bowOf(r)
  joint(neck,body,r.neck)
  copy(neck.q,body.q)
  about(neck.q,'y',s.look*.55)
  about(neck.q,'x',s.nod*.5-bow*far.neck-s.slope*.4-sit*.12-s.rock*.8*sin(beat))
  joint(head,neck,r.head)
  copy(head.q,body.q)
  about(head.q,'y',s.look)
  about(head.q,'x',r.nod+s.nod-bow*far.head-s.slope*.6-sit*.62-s.rock*.5*sin(beat+.5))
  joint(jaw,head,r.jaw)
  copy(jaw.q,head.q)
  about(jaw.q,'x',-s.chew*.34)
  about(jaw.q,'y',s.chew*.12*sin(beat*3+s.chew*7))
  for(const side of [1,-1]){
    const ear=side>0?right:left
    joint(ear,head,r.ear,side)
    copy(ear.q,head.q)
    if(r.upright){about(ear.q,'z',-side*(.2+.25*max(0,s.ears)));about(ear.q,'x',-1.1*max(0,-s.ears))}
    else if(r.flop){
      if(side<0)about(ear.q,'y',PI)
      about(ear.q,'z',.1+.5*max(0,s.ears))
    }else about(ear.q,'z',(side>0?0:PI)+side*(s.ears*.5-.1))
  }
  joint(tail,body,r.tail)
  copy(tail.q,body.q)
  about(tail.q,'y',s.wag*.8)
  const rest=r.tuft[1]<0?max(lie,sit):0,down=s.slope+.62*sit,flat=rest>0?restTail(r,tail.p.y,down):0
  about(tail.q,'x',-s.raise*1.7-flat*rest)
  about(tail.q,'z',s.wag*.55)
  joint(tuft,tail,r.tuft)
  copy(tuft.q,tail.q)
  about(tuft.q,'x',-s.raise*.5-max(0,(r.hang??1.45)+down-flat-.05)*rest)
  about(tuft.q,'z',s.wag*.6)
  for(let i=0;i<4;i++){
    const front=i<2,l=front?r.fore:r.hind,side=i%2?1:-1,at=8+i*3,upper=out[at],round=stepOf(s,i,high)
    joint(upper,body,l.at,side)
    // Where the foot would stand on level ground, below the joint of the resting body.
    const x=l.at[0]*side*(1-.1*(1-lie)),z=l.at[2]+l.knee[2]+l.heel[2]+round.z+(front?sit*.05*high:0),ground=Math.tan(s.slope)*-z+Math.tan(s.lean)*x
    const y=ground+l.foot+round.y,fold=front?lie:max(lie,sit),paws=r.claws&&front
    // Hoofed animals tuck their forelegs in, dogs and cats lay them out in front.
    reachFor(upper,out[at+1],out[at+2],l,x+lie*side*(paws?.0:.07)*high,y,z,round.tilt+s.slope,fold,front?(paws?.5:-1.38):lie>.5?1.3:.85,front?(paws?-1.5:1.52):-1.5)
  }
  return out
}

// Birds walk on two legs and carry two wings.
function perch(r,s,out){
  const [body,neck,head,right,left]=out,high=r.body[1],beat=2*PI*s.phase,peck=s.down
  body.p.x=0
  body.p.z=0
  body.p.y=high*(1-.38*s.lie)+s.bob*high*cos(beat*2)
  copy(body.q,{x:0,y:0,z:0,w:1})
  about(body.q,'x',s.slope*.3-peck*.5+s.rock*sin(beat))
  about(body.q,'z',s.lean*.3+.07*sin(beat)*min(1,s.lift*8))
  joint(neck,body,r.neck)
  copy(neck.q,body.q)
  about(neck.q,'y',s.look*.6)
  about(neck.q,'x',s.nod*.6-peck*1.25+s.rock*2*cos(beat*2))
  joint(head,neck,r.head)
  copy(head.q,body.q)
  about(head.q,'y',s.look)
  about(head.q,'x',s.nod-peck*.55)
  for(const side of [1,-1]){
    const wing=side>0?right:left
    joint(wing,body,r.wing,side)
    copy(wing.q,body.q)
    about(wing.q,'z',side*s.flap*(.75+.75*sin(beat*5)))
  }
  for(let i=0;i<2;i++){
    const side=i?1:-1,l=r.fore,upper=out[5+i*2],round=stepOf(s,i,high)
    joint(upper,body,l.at,side)
    const x=l.at[0]*side*.8,z=l.at[2]+l.knee[2]+l.heel[2]+round.z
    reachFor(upper,out[6+i*2],null,l,x,l.foot*(1-.6*s.lie)+round.y+Math.tan(s.slope)*-z,z,0)
  }
  return out
}
// A pose as one position and turn in the world, for whoever stands at p and looks along yaw.
export const facing=(q,yaw)=>{q.x=q.z=0;q.y=sin(yaw*.5);q.w=cos(yaw*.5);return q}
export const joined=(a,b,out)=>{
  carry(out.p,a.p,a.q,b.p.x,b.p.y,b.p.z)
  mul(out.q,a.q,b.q)
  return out
}
