import {quat} from './common.js'
import {axes} from './crowd-bones.js'
import {elbow,wrist,sine,cosine} from './crowd-pose.js'
import {fright} from './crowd-fright.js'
import {GRIP,FACE,RIGHT} from './crowd-attitude.js'

// The hands of smooth bodies. An arm only says where the wrist is. A hand that
// went on straight from there would shake hands with the air in front of it:
// at rest its back is half turned to the front, and a hand that holds, covers
// or leans on something lies flat on it. Grips are rows as in
// crowd-attitude.js.
const KEYS=[-.1,0,.8,-.2,-1,0],SPREAD=[0,0,0,-.3,-1,0],WARD=[0,.7,0,-.2,-.1,1]
const COVER=[-.5,.1,-.6,-.2,-1,0],CRADLE=[0,0,0,0,-.1,-1],GROUND=[-.15,0,2.6,0,-1,0]
// Half the angle by which a free hand is rolled inwards about the forearm.
const ROLL=.235,SIN=Math.sin(ROLL),COS=Math.cos(ROLL)
// The cotangent of the widest bend of a wrist, seventy degrees.
const BENT=.364
// Pull of the fingers and side of the palm, in the frame of the body.
const h=new Float64Array(6),turn=quat()
function take(q,i,s,weight,sin,cos){
  const x=s*q[i],y=q[i+1],z=q[i+2],u=s*q[i+3],v=q[i+4],w=q[i+5]
  h[0]+=(x*cos+z*sin-h[0])*weight
  h[1]+=(y-h[1])*weight
  h[2]+=(z*cos-x*sin-h[2])*weight
  h[3]+=(u*cos+w*sin-h[3])*weight
  h[4]+=(v-h[4])*weight
  h[5]+=(w*cos-u*sin-h[5])*weight
}
// Starts from the free hand, whose palm faces along its own x axis.
function free({x,y,z,w},s,frame){
  const a=-s*(1-2*(y*y+z*z)),b=-2*s*(x*y+w*z),c=-2*s*(x*z-w*y)
  h[0]=h[1]=h[2]=0
  h[3]=a*frame.rx+b*frame.ry+c*frame.rz
  h[4]=a*frame.ux+b*frame.uy+c*frame.uz
  h[5]=a*frame.fx+b*frame.fy+c*frame.fz
}
// Turns the hand on arm s of a body in `frame` about its wrist.
export function restHand(palm,s,frame,g){
  const {q}=palm,{x,y,z,w}=q,n=-s*SIN,{seated,fling,brace,floor}=g,guard=g.guard&&g.wound.bodyPart==='arm'?g.guard:0
  q.set(x*COS-z*n,y*COS+w*n,z*COS+x*n,w*COS-y*n)
  const base=s===1?0:RIGHT,busy=g.q[base],{hands}=fright
  if(!busy&&!seated&&!fling&&!hands&&!brace&&!guard&&!floor)return
  free(q,s,frame)
  // One reason after the other, in the order in which the arm obeys them.
  if(seated)take(KEYS,0,s,seated,0,1)
  if(busy){
    // It turns with the chest, or with the head if it lies there.
    const angle=g.twist+(g.gaze-g.twist)*g.q[base+FACE]
    take(g.q,base+GRIP,s,busy,sine(angle),cosine(angle))
  }
  if(fling)take(SPREAD,0,s,fling,0,1)
  if(hands)take(WARD,0,s,Math.min(1,hands),0,1)
  if(brace)take(COVER,0,s,brace,sine(g.gaze),cosine(g.gaze))
  if(guard)take(CRADLE,0,s,guard,0,1)
  if(floor)take(GROUND,0,s,floor,0,1)
  lay(q,s,frame)
}
function lay(q,s,frame){
  let x=wrist.x-elbow.x,y=wrist.y-elbow.y,z=wrist.z-elbow.z
  const n=1/Math.sqrt(x*x+y*y+z*z||1)
  x*=n;y*=n;z*=n
  const pull=h[0]*x+h[1]*y+h[2]*z,ax=h[0]-pull*x,ay=h[1]-pull*y,az=h[2]-pull*z
  const ahead=Math.max(1+pull,BENT*Math.sqrt(ax*ax+ay*ay+az*az),.05)
  x=x*ahead+ax;y=y*ahead+ay;z=z*ahead+az
  const d=(h[3]*x+h[4]*y+h[5]*z)/(x*x+y*y+z*z)
  axes(turn,-s*(h[3]-d*x),-s*(h[4]-d*y),-s*(h[5]-d*z),-x,-y,-z)
  q.multiplyQuaternions(frame.q,turn)
}
