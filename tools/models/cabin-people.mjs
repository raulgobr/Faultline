import {readFileSync} from 'node:fs'
import {Matrix4,Quaternion,Vector3} from 'three'
import {Mesh,vertex,sweep,block,merge} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {BODY,HELM} from '../../src/game/cabin-parts.js'

// People at the wheel. The bodies of the crowd (src/assets/people.bin) sit down
// once, here, with their hands on the rim. The result is a rigid model in
// metres: the middle of the skull is the origin and the nose of the car -z.
const file=name=>new URL('../../src/assets/'+name,import.meta.url)
const VERTEX=24,REACH=2.2
const [PELVIS,ABDOMEN,CHEST,NECK,HEAD]=[0,1,2,3,4],ARM=[5,8],LEG=[11,14]
const LOWER=new Set([12,13,15,16])
// Finishes of the people file: skin, hair, coat, trousers, shoes, eyes, gear.
const GEAR=7
const LOOK=[BODY.PAINTED,BODY.SKIN,BODY.HAIR,F.OWN,BODY.LEGS,BODY.LEGS,BODY.EYES,BODY.PAINTED]

// Where the wheel is, seen from the head of somebody who looks along +z.
// `tilt` counts from an upright wheel, `grip` from its top, left then right.
const wheelAt=([y,z,tilt,radius])=>({wheel:[0,y,-z],tilt,radius})
export const SEATED={
  car:{...wheelAt(HELM.car),grip:[1.12,1.2],lean:[-.4,-.34,-.24,-.02,.03],thigh:.2,shin:-.62},
  van:{...wheelAt(HELM.van),grip:[1.25,1.05],lean:[-.2,-.17,-.13,0,.03],thigh:.02,shin:-1.1}
}
const v3=a=>new Vector3(...a)
const about=(axis,angle)=>new Quaternion().setFromAxisAngle(axis,angle)
const X=new Vector3(1,0,0)
const swing=(from,to)=>new Quaternion().setFromUnitVectors(from.clone().normalize(),to.clone().normalize())
const frame=(a,b)=>{
  const x=a.clone().normalize(),y=b.clone().addScaledVector(x,-b.dot(x)).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,new Vector3().crossVectors(x,y)))
}

// The place and the turn of every bone.
function pose(joints,seat,look){
  const rest=joints.map(v3),places=[],turns=[],{lean}=seat
  const step=(i,parent)=>rest[i].clone().sub(rest[parent]).applyQuaternion(turns[parent]).add(places[parent])
  places[PELVIS]=new Vector3()
  lean.forEach((angle,i)=>{
    if(i)places[i]=step(i,i-1)
    turns[i]=about(X,angle)
  })
  turns[HEAD]=about(new Vector3(0,1,0),look).multiply(turns[HEAD])
  turns[NECK]=about(new Vector3(0,1,0),look*.5).multiply(turns[NECK])
  const skull=places[HEAD].clone()
  for(const p of places)p.sub(skull)
  LEG.forEach((b,i)=>{
    const s=i?-1:1,shin=rest[b+1].distanceTo(rest[b]),low=rest[b+2].distanceTo(rest[b+1])
    places[b]=step(b,PELVIS)
    const out=new Vector3(s*.17,Math.sin(seat.thigh),Math.cos(seat.thigh)).normalize()
    turns[b]=swing(rest[b+1].clone().sub(rest[b]),out)
    places[b+1]=places[b].clone().addScaledVector(out,shin)
    const down=new Vector3(s*.03,Math.sin(seat.shin),Math.cos(seat.shin)).normalize()
    turns[b+1]=swing(rest[b+2].clone().sub(rest[b+1]),down)
    places[b+2]=places[b+1].clone().addScaledVector(down,low)
    turns[b+2]=about(X,-.5)
  })
  ARM.forEach((b,i)=>arm(rest,places,turns,b,i,seat,step))
  return {rest,places,turns}
}
// The palm lies on the rim from outside, the fingers point away from the
// driver and curl around it, the elbow hangs down and out.
function arm(rest,places,turns,b,i,{wheel,tilt,radius,grip},step){
  const s=i?-1:1,angle=grip[i],up=new Vector3(0,Math.cos(tilt),Math.sin(tilt)),n=new Vector3(0,Math.sin(tilt),-Math.cos(tilt))
  const out=new Vector3(s*Math.sin(angle),0,0).addScaledVector(up,Math.cos(angle))
  const wrist=v3(wheel).addScaledVector(out,radius+.034).addScaledVector(n,.088)
  places[b]=step(b,CHEST).add(new Vector3(0,-.012,.03))
  const from=places[b],a=rest[b+1].distanceTo(rest[b]),c=rest[b+2].distanceTo(rest[b+1])
  const way=wrist.clone().sub(from),far=Math.min(way.length(),(a+c)*.995),along=way.normalize()
  const pole=new Vector3(s*.62,-1,-.15);pole.addScaledVector(along,-pole.dot(along)).normalize()
  const x=(far*far+a*a-c*c)/(2*far),h=Math.sqrt(Math.max(0,a*a-x*x))
  const elbow=from.clone().addScaledVector(along,x).addScaledVector(pole,h)
  places[b+1]=elbow;places[b+2]=from.clone().addScaledVector(along,far)
  turns[b]=swing(rest[b+1].clone().sub(rest[b]),elbow.clone().sub(from))
  const fore=rest[b+2].clone().sub(rest[b+1]).normalize()
  turns[b+1]=swing(fore,places[b+2].clone().sub(elbow))
  // At rest the fingers follow the forearm and the palm faces the thigh.
  turns[b+2]=frame(n.clone().multiplyScalar(-1),out.clone().multiplyScalar(-1)).multiply(frame(fore,new Vector3(-s,0,0)).invert())
  // The forearm takes half of the roll of the hand.
  const q=turns[b+1].clone().invert().multiply(turns[b+2]),roll=2*Math.atan2(q.x*fore.x+q.y*fore.y+q.z*fore.z,q.w)
  turns[b+1].multiply(about(fore,Math.atan2(Math.sin(roll),Math.cos(roll))*.5))
}
// Fingers hang straight at rest. Beyond the knuckles they are laid around a
// bar: every one of them keeps its thickness.
function curl(p,n,rest,b,s){
  const wrist=rest[b+2],along=wrist.clone().sub(rest[b+1]).normalize(),palm=new Vector3(-s,0,0)
  palm.addScaledVector(along,-palm.dot(along)).normalize()
  const o=p.clone().sub(wrist),t=o.dot(along)-.082
  if(t<=0||o.z>.045+t)return
  const R=.03,angle=Math.min(t/R,3.4),q=o.dot(palm),r=R-q,turn=new Quaternion().setFromAxisAngle(new Vector3().crossVectors(along,palm),angle)
  p.addScaledVector(along,-t).addScaledVector(palm,-q)
  p.addScaledVector(palm,R-r*Math.cos(angle)).addScaledVector(along,r*Math.sin(angle))
  n.applyQuaternion(turn)
}

function read({lods},data){
  const [{vertices:[at,count],indices:[first,total]}]=lods,list=[]
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength),i16=o=>view.getInt16(o,true),u16=o=>view.getUint16(o,true)
  for(let i=0;i<count;i++){
    const o=at+i*VERTEX
    list.push({p:new Vector3(i16(o),i16(o+2),i16(o+4)).multiplyScalar(REACH/32767),finish:i16(o+6),
      n:new Vector3(view.getInt8(o+8),view.getInt8(o+9),view.getInt8(o+10)).normalize(),uv:[u16(o+12)/65535,u16(o+14)/65535],
      bones:[0,1,2,3].map(k=>[data[o+16+k],data[o+20+k]/255]).filter(([,w])=>w)})
  }
  return {list,index:Array.from({length:total},(_,i)=>u16(first+i*2))}
}
const strongest=({bones})=>bones.reduce((a,b)=>b[1]>a[1]?b:a)[0]

// Shins under the dashboard, the back against the seat, what is sat upon.
function unseen(tri){
  const mean=k=>(tri[0][k]+tri[1][k]+tri[2][k])/3,y=mean(1),z=mean(2),up=mean(4),back=mean(5)
  if(z<-.5&&y<-.5)return true
  if(up<-.55&&y<-.55)return true
  // Nobody sits down with an air cylinder or a bag on the back.
  if(tri[0].finish===GEAR&&tri[0].main<=CHEST&&z>.08)return true
  return tri[0].main<=CHEST&&y<-.28&&back>.45&&z>.02
}

// `look` turns the head, `belt` lays the seat belt over the chest.
export function driver(name,{seat='car',look=0,grip}={}){
  const json=JSON.parse(readFileSync(file('people.json'))),data=readFileSync(file('people.bin'))
  const model=json.models.find(m=>m.name===name),{list,index}=read(model,data)
  const {rest,places,turns}=pose(model.joints,{...SEATED[seat],...grip&&{grip}},look)
  const moved=list.map(v=>{
    const p=v.p.clone(),n=v.n.clone(),main=strongest(v)
    ARM.forEach((b,i)=>{if(main===b+2)curl(p,n,rest,b,i?-1:1)})
    const at=new Vector3(),way=new Vector3()
    for(const [b,w] of v.bones){
      at.addScaledVector(p.clone().sub(rest[b]).applyQuaternion(turns[b]).add(places[b]),w)
      way.addScaledVector(n.clone().applyQuaternion(turns[b]),w)
    }
    way.normalize()
    // Nobody goes barefoot, and the pictures are stored bottom up.
    return Object.assign(vertex([-at.x,at.y,-at.z],[-way.x,way.y,-way.z],v.uv[0],1-v.uv[1]),{main,finish:v.finish})
  })
  const parts=new Map(),knee=Math.min(places[12].y,places[15].y)-.09
  for(let i=0;i<index.length;i+=3){
    const tri=[0,1,2].map(k=>moved[index[i+k]])
    // The feet are out of sight below the dashboard.
    if(tri.every(v=>LOWER.has(v.main)&&v[1]<knee)||unseen(tri))continue
    const look=LOOK[tri[0].finish]??BODY.PAINTED
    if(!parts.has(look))parts.set(look,new Mesh())
    parts.get(look).v.push(...tri)
  }
  const chest=[...parts].filter(([f])=>f!==BODY.HAIR&&f!==BODY.SKIN).flatMap(([,m])=>m.v).filter(v=>v.main<=CHEST)
  return {parts:[...parts,...belt(chest,places)],joints:places.map(p=>[-p.x,p.y,-p.z])}
}
// Over the left shoulder to the right hip, a finger's width off the coat.
function belt(chest,places){
  const from=places[ARM[0]],hip=places[PELVIS],path=[]
  const a=[-from.x*.62,from.y+.05],b=[-hip.x+.17,hip.y+.02]
  for(let i=0;i<=14;i++){
    const t=i/14,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t
    let front=Infinity
    for(const v of chest)if(Math.abs(v[0]-x)<.045&&Math.abs(v[1]-y)<.045)front=Math.min(front,v[2])
    if(front<Infinity)path.push([x,y,front])
  }
  if(path.length<4)return []
  // One pull of the hand smooths the way over the folds.
  for(let k=0;k<4;k++)for(let i=1;i<path.length-1;i++)path[i][2]=Math.min(path[i][2],(path[i-1][2]+path[i+1][2])/2)
  // Over the shoulder and up to the pillar behind the door.
  const top=[path[0][0]-.035,path[0][1]+.035,path[0][2]+.13],pillar=[path[0][0]-.13,path[0][1]+.13,path[0][2]+.36]
  const line=[pillar,top,...path].map(([x,y,z])=>vertex([x,y,z-.008],[-.1,.12,-.98]))
  return [[F.BLACK,merge(sweep(line,[[-.023,0,0,1],[.023,0,0,1]]),block([b[0]+.02,b[1]-.02,path.at(-1)[2]+.02],[.05,.07,.03],.008))]]
}
