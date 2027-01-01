import {BONE,BONES,KINDS,NAMES,restJoints} from './wildlife-kinds.js'

// Turns what an animal is doing into the place and the turn of its bones: trunk,
// neck and head from a few angles, the legs from where their feet have to be.
// Everything happens in the space of the animal, which looks along -z, and goes
// to the world at the end. Nothing is allocated here.
//
// An animal has: kind (index), x y z (ground below it), yaw, tilt and lean (of the
// ground), speed, phase (strides so far), size, seed, and between 0 and 1: down
// (head to the ground), alert, lie, limp, shuffle (steps on the spot), rise (on its hind legs), plus look, nod, earL, earR, tail, wag, chew.
export const ROW=BONES.length*8
const {pelvis,loin,chest,neck,nape,head,jaw,earL,earR,tail,brush}=BONE,N=BONES.length
const J=new Float64Array(N*3),Q=new Float64Array(N*4)
const wrap=a=>a>Math.PI?a-2*Math.PI:a<-Math.PI?a+2*Math.PI:a
const ease=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t
// The turn of bone b is that of bone a, then t around x, y or z.
function byX(b,a,t){
  const s=Math.sin(t*.5),c=Math.cos(t*.5),x=Q[a*4],y=Q[a*4+1],z=Q[a*4+2],w=Q[a*4+3]
  Q[b*4]=w*s+x*c;Q[b*4+1]=y*c+z*s;Q[b*4+2]=z*c-y*s;Q[b*4+3]=w*c-x*s
}
function byY(b,a,t){
  const s=Math.sin(t*.5),c=Math.cos(t*.5),x=Q[a*4],y=Q[a*4+1],z=Q[a*4+2],w=Q[a*4+3]
  Q[b*4]=x*c-z*s;Q[b*4+1]=w*s+y*c;Q[b*4+2]=x*s+z*c;Q[b*4+3]=w*c-y*s
}
// Puts the joint of bone b where bone a carries it.
function hang(rest,b,a){
  const x=rest[b*3]-rest[a*3],y=rest[b*3+1]-rest[a*3+1],z=rest[b*3+2]-rest[a*3+2]
  const i=Q[a*4],j=Q[a*4+1],k=Q[a*4+2],w=Q[a*4+3],u=j*z-k*y+w*x,v=k*x-i*z+w*y,t=i*y-j*x+w*z
  J[b*3]=J[a*3]+x+2*(j*t-k*v)
  J[b*3+1]=J[a*3+1]+y+2*(k*u-i*t)
  J[b*3+2]=J[a*3+2]+z+2*(i*v-j*u)
}
// A leg bone: leans to the side by `side` (around z), swings by `t` (around x).
function limb(b,side,t){
  const s=Math.sin(t*.5),c=Math.cos(t*.5),r=Math.sin(side*.5),d=Math.cos(side*.5)
  Q[b*4]=d*s;Q[b*4+1]=r*s;Q[b*4+2]=r*c;Q[b*4+3]=d*c
}
// Measures of a kind that do not change: rest places, lengths and angles.
const angle=(y,z)=>Math.atan2(z,y)
function measure(name){
  const kind=KINDS[name],rest=Float64Array.from(restJoints(name).flat()),j=kind.joints
  const leg=(joints,bones)=>{
    const p=joints.map(k=>[j[k][1],-j[k][0],j[k][2]]),l=i=>Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]),a=i=>angle(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1])
    return {p,bones,l:[0,1,2,3].slice(0,p.length-1).map(l),a:[0,1,2,3].slice(0,p.length-1).map(a)}
  }
  const fore=leg(['shoulder','elbow','wrist','fetlock'],['arm','fore','cannon','hoof']),rear=leg(['hip','knee','hock','ankle'],['thigh','shank','meta','foot'])
  const m={...kind,name,rest,fore,rear,stand:Math.min(j.shoulder[1],j.hip[1]),toe:[j.toe[0]-j.fetlock[0],j.hindToe[0]-j.ankle[0]],graze:null,drink:null}
  m.graze=reachDown(m,.015*kind.tall);m.sip=reachDown(m,-.05*kind.tall)
  return m
}
// The angles of neck, nape and head with which the nose comes down to `low`.
function reachDown(m,low){
  const j=m.joints,part=(a,b)=>[j[b][0]-j[a][0],j[b][1]-j[a][1]],turn=([f,y],t)=>f*Math.sin(t)+y*Math.cos(t)
  const [one,two,face]=[part('neck','nape'),part('nape','head'),part('head','nose')],level=Math.atan2(face[1],face[0]),dip=m.tall*.05
  let best=null
  for(let t=0;t<=2.4;t+=.02){
    const a=-t*.78,b=-t*.22,h=-1.12-level,y=j.neck[1]-dip-j.neck[0]*.07+turn(one,a)+turn(two,a+b)+turn(face,h)
    best=[a+.07,b,h-a-b]
    if(y<=low)break
  }
  return best
}
export const MEASURES=NAMES.map(measure)
// Footfall: when each foot comes down, in strides, and how long it stays.
// Order: hind left, fore left, hind right, fore right.
export const GAITS={
  walk:{at:[0,.25,.5,.75],stay:.63,lift:.085},
  trot:{at:[0,.5,.5,0],stay:.44,lift:.16},
  gallop:{at:[0,.45,.09,.55],stay:.27,lift:.26},
  bound:{at:[0,.47,.04,.55],stay:.22,lift:.30}
}
// Metres that a stride covers at a speed (Alexander: 2.4 times the leg, by the
// root of the Froude number, nearly).
export const strideOf=(m,speed)=>2.35*m.stand*Math.max(.02,speed*speed/(9.8*m.stand))**.34
export function gaitOf(m,speed){
  if(m.hops)return speed<.05?GAITS.walk:GAITS.bound
  return speed<(m.walk+m.trot)*.5?GAITS.walk:speed<m.trot*1.5?GAITS.trot:GAITS[m.flight]
}
// Towards the end of its time on the ground a foot rolls over the toe.
const heelUp=late=>Math.max(0,late-.72)*1.9
const foot={x:0,y:0,z:0,s:0,air:0}
// Where a foot is at this moment, before the ground lifts it.
function step(a,m,gait,i,stride,go){
  const at=a.phase-gait.at[i],p=at-Math.floor(at),hind=i%2===0,half=stride*gait.stay*.5,run=gait===GAITS.gallop||gait===GAITS.bound
  const ahead=run?(hind?-.13:-.06)*m.tall*go:0
  if(p<gait.stay){
    const s=p/gait.stay
    foot.z=mix(-half,half,s)+ahead;foot.y=0;foot.s=s;foot.air=0
  }else{
    const s=(p-gait.stay)/(1-gait.stay),up=Math.sin(Math.PI*Math.min(1,s**.85))
    foot.z=mix(half,-half,ease(s))+ahead;foot.y=gait.lift*m.tall*up*go;foot.s=s;foot.air=up*go
  }
  foot.z*=go
}
// Two bones from (y,z) to a point: writes their angles to `bend`, which joint
// between them points forward.
const bend={one:0,two:0}
function two(y,z,ty,tz,l1,l2){
  const dy=ty-y,dz=tz-z,d=Math.max(Math.abs(l1-l2)+.004,Math.min(l1+l2-.001,Math.sqrt(dy*dy+dz*dz))),way=angle(dy,dz)
  const c=(l1*l1+d*d-l2*l2)/(2*l1*d),g=Math.acos(Math.max(-1,Math.min(1,c)))
  bend.one=way+g
  const ky=Math.cos(bend.one)*l1,kz=Math.sin(bend.one)*l1,ey=Math.cos(way)*d,ez=Math.sin(way)*d
  bend.two=angle(ey-ky,ez-kz)
}
// The least angle of a first bone from which the rest of the leg still reaches a point.
function least(dy,dz,first,rest){
  const d=Math.sqrt(dy*dy+dz*dz),c=(first*first+d*d-rest*rest)/(2*first*d)
  return angle(dy,dz)-Math.acos(Math.max(-1,Math.min(1,c)))
}
function put(b,x,y,z){J[b*3]=x;J[b*3+1]=y;J[b*3+2]=z}
// `side` -1 left, 1 right. The upper joint has been hung on the trunk already.
function foreleg(a,m,side,tx,ty,tz,air,late,fold){
  const {fore:{l,a:rest,p}}=m,blade=side<0?BONE.bladeL:BONE.bladeR,arm=blade+1,girdle=trunkTurn.chest
  // The whole blade slides over the ribs with the leg.
  const reach=(tz-p[3][1])/m.stand,swing=girdle-reach*.42*(1-fold)+air*.16
  limb(blade,0,swing*.6)
  hang(m.rest,arm,blade)
  const x=J[arm*3],y=J[arm*3+1],z=J[arm*3+2],lean=Math.atan2(tx-x-(p[3][2]-p[0][2])*side,y-ty)*(1-fold)
  // The elbow comes forward as far as the foot needs it to reach the ground.
  const upper=Math.max(swing*.75-reach*.25-air*.35-fold*.2,wrap(least(ty-y,tz-z,l[0],(l[1]+l[2])*.998)-rest[0]))
  const ey=y+Math.cos(rest[0]+upper)*l[0],ez=z+Math.sin(rest[0]+upper)*l[0]
  two(ey,ez,ty,tz,l[1],l[2])
  const one=bend.one,low=bend.two,wy=ey+Math.cos(one)*l[1],wz=ez+Math.sin(one)*l[1],r=Math.sin(lean)
  const out=(v,from)=>x+(from[2]-p[0][2])*side+(y-v)*r
  put(arm+1,out(ey,p[1]),ey,ez);put(arm+2,out(wy,p[2]),wy,wz)
  const fy=wy+Math.cos(low)*l[2],fz=wz+Math.sin(low)*l[2]
  put(arm+3,out(fy,p[3]),fy,fz)
  const cannon=wrap(low-rest[2])
  limb(arm,lean,upper);limb(arm+1,lean,wrap(one-rest[1]));limb(arm+2,lean,cannon)
  limb(arm+3,lean*.4,air>0?mix(0,cannon-1.05,Math.min(1,air*1.6)):fold>0?mix(0,cannon-.5,fold):-heelUp(late))
}
function hindleg(a,m,side,tx,ty,tz,air,late,fold){
  const {rear:{l,a:rest,p}}=m,thigh=side<0?BONE.thighL:BONE.thighR
  const x=J[thigh*3],y=J[thigh*3+1],z=J[thigh*3+2],lean=Math.atan2(tx-x-(p[3][2]-p[0][2])*side,y-ty)*(1-fold)
  const back=(tz-p[3][1])/m.stand,meta=mix(-back*.95-air*.75,1.42,fold)-Math.max(0,late-.6)*.35*(1-air)
  const ay=ty-Math.cos(rest[2]+meta)*l[2],az=tz-Math.sin(rest[2]+meta)*l[2]
  two(y,z,ay,az,l[0],l[1])
  const one=bend.one,low=bend.two,ky=y+Math.cos(one)*l[0],kz=z+Math.sin(one)*l[0],hy=ky+Math.cos(low)*l[1],hz=kz+Math.sin(low)*l[1],r=Math.sin(lean)
  const out=(v,from)=>x+(from[2]-p[0][2])*side+(y-v)*r
  put(thigh+1,out(ky,p[1]),ky,kz);put(thigh+2,out(hy,p[2]),hy,hz)
  const fy=hy+Math.cos(rest[2]+meta)*l[2],fz=hz+Math.sin(rest[2]+meta)*l[2]
  put(thigh+3,out(fy,p[3]),fy,fz)
  limb(thigh,lean,wrap(one-rest[0]));limb(thigh+1,lean,wrap(low-rest[1]));limb(thigh+2,lean,meta)
  limb(thigh+3,lean*.4,air>0?mix(0,meta-.95,Math.min(1,air*1.6)):fold>0?mix(0,.12,fold):-heelUp(late))
}
const trunkTurn={chest:0,pelvis:0}
function trunk(a,m,gait,go){
  const run=gait===GAITS.gallop||gait===GAITS.bound,w=2*Math.PI*a.phase,{rest}=m
  let y=0,pitch=0,flex=0,roll=0
  if(run){
    y=m.leap*(.5-.5*Math.cos(2*(w-1.04)))*(gait===GAITS.bound?.62+.38*Math.cos(w-2.4):.5)-.035*m.tall
    pitch=(gait===GAITS.bound?.15:.10)*Math.cos(w-1.9)
    flex=m.gather*Math.cos(w-5.8)
  }else if(gait===GAITS.trot)y=(.022*Math.cos(2*w-.6)-.012)*m.tall
  else{y=.010*Math.cos(2*w)*m.tall-.012*m.tall;roll=.022*Math.sin(w)}
  y*=go;pitch*=go;flex*=go
  const breath=Math.sin(a.breath)*.004*m.tall
  y+=breath
  // Lying down: the breast on the ground, legs folded below. Drinking and
  // grazing the shoulders sink a little.
  const keel=Math.min(m.rest[loin*3+1]*.62,m.stand*.66)
  y-=a.lie*keel+a.down*.03*m.tall
  pitch-=a.down*.07*(1-a.lie)
  // On its hind legs it stands upright, on a slope too.
  const up=m.rise?ease(a.rise):0,turn=up?up*(m.rise[0]-a.tilt*.8):0
  pitch+=turn
  Q[loin*4]=Math.sin(pitch*.5);Q[loin*4+1]=0;Q[loin*4+2]=0;Q[loin*4+3]=Math.cos(pitch*.5)
  if(roll||a.lie){
    const r=roll+a.lie*.13*a.hand,s=Math.sin(r*.5),c=Math.cos(r*.5),x=Q[loin*4],k=Q[loin*4+3]
    Q[loin*4]=c*x;Q[loin*4+1]=s*x;Q[loin*4+2]=s*k;Q[loin*4+3]=c*k
  }
  if(up)raise(m,y+m.rise[1]*m.tall*up,turn);else put(loin,rest[loin*3],rest[loin*3+1]+y,rest[loin*3+2])
  const sway=(run?0:.035*Math.sin(w)*go)
  byX(pelvis,loin,flex);byY(pelvis,pelvis,-a.bend*.5-sway);hang(rest,pelvis,loin)
  byX(chest,loin,-flex*.55);byY(chest,chest,a.bend*.5+sway);hang(rest,chest,loin)
  trunkTurn.pelvis=pitch+flex;trunkTurn.chest=pitch-flex*.55
  return y
}
// Bears and hares stand up on their hind legs: the trunk turns around the hips.
function raise(m,y,turn){
  const hy=m.rear.p[0][0],hz=m.rear.p[0][1],dy=m.rest[loin*3+1]-hy,dz=m.rest[loin*3+2]-hz,s=Math.sin(turn),c=Math.cos(turn)
  put(loin,0,hy+dy*c-dz*s+y,hz+dy*s+dz*c)
}
function neckAndHead(a,m,gait,go){
  const {rest,alert}=m,w=2*Math.PI*a.phase,d=a.down,up=a.alert*(1-d),g=a.sip>.5?m.sip:m.graze,run=gait===GAITS.gallop||gait===GAITS.bound
  // It holds the head still against the ground while the trunk rocks below it.
  const still=-trunkTurn.chest*(1-d)*.8,nod=(run?.05*Math.cos(w-.6):gait===GAITS.walk?.035*Math.cos(2*w+.8):0)*go
  const low=run?-.26*go*(1-up):0
  byX(neck,chest,mix(up*alert[0],g[0],d)+still*.6+nod+low+a.nod*.3-a.lie*(1-d)*.05);byY(neck,neck,a.look*.34);hang(rest,neck,chest)
  byX(nape,neck,mix(up*alert[1],g[1],d)+still*.4);byY(nape,nape,a.look*.33);hang(rest,nape,neck)
  byX(head,nape,mix(up*alert[2],g[2],d)-nod*.8-low*.55+a.nod);byY(head,head,a.look*.33);hang(rest,head,nape)
  byX(jaw,head,-a.chew);hang(rest,jaw,head)
  const lay=a.ears
  byY(earL,head,a.earL*.8);byX(earL,earL,lay*.95+a.earL*.12);hang(rest,earL,head)
  byY(earR,head,-a.earR*.8);byX(earR,earR,lay*.95+a.earR*.12);hang(rest,earR,head)
  byX(tail,pelvis,-a.tail-flexTail(run,w,go));byY(tail,tail,a.wag);hang(rest,tail,pelvis)
  byX(brush,tail,-a.tail*.45+flexTail(run,w-.9,go)*.8);byY(brush,brush,a.wag*.8);hang(rest,brush,tail)
}
const flexTail=(run,w,go)=>run?.16*Math.sin(w)*go:0
// Writes the row of an animal. `ground(x,z)` is the height of the ground there.
export function pose(a,out,o,ground){
  const m=MEASURES[a.kind],gait=gaitOf(m,a.speed),stride=strideOf(m,a.speed),go=a.limp>0?0:Math.min(1,Math.max(a.speed/(m.walk*.55),a.shuffle*.42)),s=a.size
  trunk(a,m,gait,go)
  neckAndHead(a,m,gait,go)
  const cy=Math.cos(a.yaw),sy=Math.sin(a.yaw)
  // The space of the animal in the world: heading, then the slope that it stands on.
  const ct=Math.cos(a.tilt*.5),st=Math.sin(a.tilt*.5),cl=Math.cos(a.lean*.5),sl=Math.sin(a.lean*.5),ch=Math.cos(a.yaw*.5),sh=Math.sin(a.yaw*.5)
  const ix=st*cl,iy=-st*sl,iz=ct*sl,iw=ct*cl
  const qx=ch*ix+sh*iz,qy=ch*iy+sh*iw,qz=ch*iz-sh*ix,qw=ch*iw-sh*iy
  const fold=a.lie
  for(let i=0;i<4;i++){
    const hind=i%2===0,side=i<2?-1:1,p=(hind?m.rear:m.fore).p[3]
    hang(m.rest,hind?(side<0?BONE.thighL:BONE.thighR):side<0?BONE.bladeL:BONE.bladeR,hind?pelvis:chest)
    let tx=p[2]*side,ty=p[0],tz=p[1],air=0,late=0
    if(a.limp>0){
      const loose=a.limp*(.25+.2*Math.sin(a.seed*9+i*2.1))
      ty+=m.tall*.10*loose*2;tz+=m.tall*(hind?-.10:.16)*loose*2+a.swing*(hind?.12:.15)*m.tall;air=.35*loose
    }else{
      step(a,m,gait,i,stride/s,go)
      tz+=foot.z;air=foot.air;late=foot.air>0?0:foot.s*go
      if(!go&&a.down>0&&!hind)tz-=side*a.hand*.10*m.tall*a.down      // one leg ahead while the head is down
      const lift=foot.y
      if(fold<1&&ground){
        // The place on the ground below that foot, seen from the animal.
        const wx=a.x+(cy*tx+sy*tz)*s,wz=a.z+(cy*tz-sy*tx)*s,h=ground(wx,wz)-a.y
        const up=(h/s-(Math.sin(-a.tilt)*tz+Math.sin(a.lean)*tx))
        ty+=Math.max(-.22*m.tall,Math.min(.22*m.tall,up))
      }
      const roll=heelUp(late),up=Math.sin(roll),short=1-Math.cos(roll),toe=m.toe[hind?1:0]
      ty+=lift+up*toe-short*p[0]
      tz-=up*p[0]+short*toe
    }
    if(fold>0){
      const fy=.045*m.tall,fz=hind?m.rear.p[3][1]-.30*m.tall:m.fore.p[1][1]+.02*m.tall
      ty=mix(ty,fy,fold);tz=mix(tz,fz,fold)
      if(hind)tx+=a.hand*.05*m.tall*fold
    }
    if(!hind&&a.rise>0&&m.rise){
      // Paws hang in front of the breast.
      const k=ease(a.rise)
      tx*=1-.15*k;ty=mix(ty,J[chest*3+1]-.16*m.tall,k);tz=mix(tz,J[chest*3+2]-.34*m.tall,k);air=Math.max(air,.55*k);late*=1-k
    }
    if(hind)hindleg(a,m,side,tx,ty,tz,air,late,fold);else foreleg(a,m,side,tx,ty,tz,air,late,fold)
  }
  for(let b=0;b<N;b++){
    const x=J[b*3]*s,y=(J[b*3+1]-a.pivot)*s+a.hover,z=J[b*3+2]*s,u=qy*z-qz*y+qw*x,v=qz*x-qx*z+qw*y,t=qx*y-qy*x+qw*z,k=o+b*8
    out[k]=a.x+x+2*(qy*t-qz*v);out[k+1]=a.y+y+2*(qz*u-qx*t);out[k+2]=a.z+z+2*(qx*v-qy*u);out[k+3]=0
    const i=Q[b*4],j=Q[b*4+1],l=Q[b*4+2],w=Q[b*4+3]
    out[k+4]=qw*i+qx*w+qy*l-qz*j
    out[k+5]=qw*j-qx*l+qy*w+qz*i
    out[k+6]=qw*l+qx*j-qy*i+qz*w
    out[k+7]=qw*w-qx*i-qy*j-qz*l
  }
}
