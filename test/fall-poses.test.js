import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {resolveContact} from '../src/game/outcomes.js'
import {HIP,KNEE,ANKLE,SHOULDER,CHEST,HEAD,THIGH,axes} from '../src/game/ragdoll.js'

const dt=1/60
function street(){
  const arena={city:{towers:[],props:[]},cars:[],projectiles:[],score:{casualty(){}},emit(){}}
  const crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  return crowd
}
const at=(p,i)=>vec().fromArray(p,i*3)
// Hit somebody who looks and stands in his own way, and wait for him to lie still.
function struck(crowd,n,weapon,power,height){
  const a=crowd.add(vec(0,.02,20)),yaw=n*2.399,d=vec(Math.cos(n*1.7),-.05,Math.sin(n*1.7)).normalize()
  a.face.set(Math.sin(yaw),0,Math.cos(yaw))
  a.phase=n
  a.trait=.1
  if(n%3===0)a.speed=a.v.copy(a.face).multiplyScalar(n%2?3.6:1.3).length()
  if(weapon)crowd.kill(a,d,power,{weapon,variant:null,bodyPart:height>1.5?'head':'torso',
    point:a.p.clone().setY(a.p.y+height*a.style.size).addScaledVector(d,-.12)})
  else crowd.kill(a,vec(1,-19,0),0)
  return a
}
const CAUSES=[['auto',3.8,1.2],['auto',3.8,1.64],['katana',2.4,1.2],['vehicle',8,.5],['shotgun',7,1.2],[null,0,0]]

test('Hips, knees and the spine of a body at rest are never bent further than those of a living person',()=>{
  const crowd=street()
  for(const [weapon,power,height] of CAUSES)for(let n=0;n<10;n++){
    const a=struck(crowd,n,weapon,power,height),{body}=a.ragdoll,name=`${weapon} ${height} ${n}`
    let ticks=0
    while(!a.settled&&ticks++<480)crowd.settle(a,dt)
    assert.ok(a.settled,`${name} comes to rest`)
    body.frame()
    const {p,size}=body,up=vec(axes[3],axes[4],axes[5]),front=vec(axes[12],axes[13],axes[14])
    for(let k=0;k<2;k++){
      const thigh=at(p,KNEE+k).sub(at(p,HIP+k)),shin=at(p,ANKLE+k).sub(at(p,KNEE+k)),L=THIGH*size
      const raised=thigh.dot(up)/L
      assert.ok(raised<.95,`${name}: a thigh lies flat along the trunk (${raised.toFixed(2)})`)
      if(thigh.dot(shin)/L/L>.6)assert.ok(raised<.75,`${name}: a straight leg is folded up (${raised.toFixed(2)})`)
      assert.ok(thigh.dot(front)/L>raised*.35-.25,`${name}: a leg is raised beside the body`)
    }
    const flat=(i,v=at(p,i+1).sub(at(p,i)))=>v.addScaledVector(up,-v.dot(up)).normalize()
    const twist=flat(HIP).angleTo(flat(SHOULDER))
    assert.ok(twist<.9,`${name}: shoulders turned by ${(twist*57.3).toFixed()} degrees against the hips`)
    crowd.remove(crowd.people.indexOf(a))
  }
})

test('A limp body never climbs, and does not slide over the street by itself',()=>{
  const crowd=street()
  for(const [weapon,power,height] of CAUSES.slice(0,3))for(let n=0;n<14;n++){
    const a=struck(crowd,n,weapon,power,height),{p}=a.ragdoll.body,name=`${weapon} ${height} ${n}`
    const weight=()=>(p[HIP*3+1]+p[HIP*3+4]+2*p[CHEST*3+1]+p[HEAD*3+1])/5
    let low=9,rise=0,slid=0,x=0,z=0
    for(let i=0;i<400&&!a.settled;i++){
      crowd.settle(a,dt)
      low=Math.min(low,weight())
      if(a.ragdoll.body.landed)rise=Math.max(rise,weight()-low)
      if(i<150)continue
      if(x)slid+=Math.hypot(p[CHEST*3]-x,p[CHEST*3+2]-z)
      x=p[CHEST*3];z=p[CHEST*3+2]
    }
    assert.ok(rise<.2,`${name} rises by ${rise.toFixed(2)} m`)
    assert.ok(slid<1,`${name} moves on for ${slid.toFixed(2)} m`)
    crowd.remove(crowd.people.indexOf(a))
  }
})

test('Several bodies that fall together do not change each other',()=>{
  const crowd=street(),alone=struck(crowd,3,'auto',3.8,1.2)
  for(let i=0;i<150;i++)crowd.settle(alone,dt)
  const other=street(),a=struck(other,3,'auto',3.8,1.2)
  a.id=alone.id
  const b=struck(other,5,'shotgun',7,1.2)
  b.p.x+=30
  for(let i=0;i<48;i+=3)b.ragdoll.body.p[i]+=30
  for(let i=0;i<150;i++){other.settle(b,dt);other.settle(a,dt)}
  assert.ok(at(a.ragdoll.body.p,HEAD).distanceTo(at(alone.ragdoll.body.p,HEAD))<1e-9)
})
