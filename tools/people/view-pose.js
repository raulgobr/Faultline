// Bends a model with the joints of the game's own pose code. Every bone turns
// from its rest direction to the direction the pose asks for.
import {Matrix4,Quaternion,Vector3} from 'three'
import {stance,headTurn,leg,arm,hipJoint,knee,ankle,sole,shoulder,elbow,wrist} from '/src/game/crowd-pose.js'
import {NEUTRAL} from '/src/game/crowd-manner.js'

const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1)
const person=(change={})=>({role:'civilian',style:{size:1,manner:NEUTRAL},face:{x:0,z:1},p:{x:0,y:0,z:0},speed:0,phase:0,panic:0,...change})
const feet=(l,r)=>[l,r].map((f,i)=>({side:i?.09:-.09,along:0,height:0,pitch:0,lift:0,turn:0,...f}))
// Feet are listed right foot first, like in crowd-motion.js.
export const POSES={
  rest:person({feet:feet({},{})}),
  walk:person({speed:1.35,phase:.9}),
  walk2:person({speed:1.35,phase:2.6}),
  run:person({speed:4.4,phase:1.1,panic:5}),
  sit:person({seated:1}),
  brace:person({feet:feet({},{}),figure:{brace:1,look:0}}),
  phone:person({feet:feet({},{}),phone:true}),
  aim:person({role:'patrol',aiming:true,feet:feet({along:-.1},{along:.16}),aim:new Vector3(0,.02,1).normalize(),nozzle:new Vector3(.1,1.42,.5)}),
  jump:person({airborne:true})
}
// Pitch first, then a lean to the side, so the front stays in front.
function along(from,to){
  const d=new Vector3().subVectors(from,to).normalize(),level=Math.hypot(d.y,d.z)
  return new Quaternion().setFromAxisAngle(X,Math.atan2(d.z,d.y)).multiply(new Quaternion().setFromAxisAngle(Z,-Math.atan2(d.x,level)))
}
const spin=(axis,angle)=>new Quaternion().setFromAxisAngle(axis,angle)

function trunk(places,turns,g,rest,width){
  const lean=spin(Y,g.twist).multiply(spin(X,g.tilt)),low=spin(X,g.tilt*.5)
  places[0]=new Vector3(g.shift,g.hip,0);turns[0]=low
  const step=(bone,parent)=>new Vector3().subVectors(rest[bone],rest[parent]).applyQuaternion(turns[parent]).add(places[parent])
  // The rest pose leans by .05 already.
  const still=spin(X,-.05)
  turns[0]=low.multiply(spin(X,-.025))
  places[1]=step(1,0);turns[1]=lean.clone().slerp(turns[0],.5).multiply(spin(X,-.025))
  turns[2]=lean.multiply(still)
  places[2]=new Vector3(0,.27,0).applyQuaternion(spin(Y,g.twist).multiply(spin(X,g.tilt))).add(places[0])
  places[3]=step(3,2);places[4]=new Vector3(g.shift,g.headY,g.headZ)
  turns[4]=spin(Y,g.gaze).multiply(spin(X,g.nod))
  turns[3]=new Quaternion().setFromUnitVectors(new Vector3().subVectors(rest[4],rest[3]).normalize(),new Vector3().subVectors(places[4],places[3]).normalize())
}
export function bones(name,joints,width){
  const a=POSES[name],rest=joints.map(j=>new Vector3(...j)),places=[],turns=[]
  const g=stance(a,a,{seed:0})
  headTurn(a,{seed:0})
  trunk(places,turns,g,rest,width)
  for(const [s,L,A] of [[1,11,5],[-1,14,8]]){
    leg(s,a,1,true)
    const p=[hipJoint,knee,ankle].map(v=>v.clone().add(new Vector3(g.shift,0,0)))
    arm(s,a,a.face,{x:0,y:0,z:0},1,width)
    const q=[shoulder,elbow,wrist].map(v=>v.clone().add(new Vector3(g.shift,0,0)))
    for(const [first,list] of [[L,p],[A,q]])for(let i=0;i<3;i++){
      places[first+i]=list[i]
      if(i<2)turns[first+i]=along(list[i],list[i+1]).multiply(along(rest[first+i],rest[first+i+1]).invert())
    }
    turns[L+2]=spin(X,sole.pitch)
    turns[A+2]=turns[A+1]
  }
  const one=new Vector3(1,1,1)
  return rest.map((r,i)=>new Matrix4().compose(places[i],turns[i],one).multiply(new Matrix4().makeTranslation(-r.x,-r.y,-r.z)))
}
