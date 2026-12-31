import {MAT,UP,vec,quat,clamp,link} from './common.js'
import {WATER} from './world.js'
import {deckCell,stretchStay} from './bridge-model.js'
import {gravity} from './gravity.js'

// Each end retains its own length. The sudden loss of tension retracts a
// short length into its socket, then the severed strand swings under gravity.
const nodes=5
function tail(anchor,cut,pull,orientation){
  const points=[],last=[]
  const jump=anchor.clone().sub(cut).normalize().multiplyScalar(-.13)
  jump.add(vec(pull*.069).applyQuaternion(orientation))
  for(let i=0;i<=nodes;i++){
    const p=anchor.clone().lerp(cut,i/nodes)
    points.push(p)
    last.push(p.clone().addScaledVector(jump,i/nodes))
  }
  return {points,last,rest:anchor.distanceTo(cut)/nodes}
}

export function sever(arena,u,p){
  if(!u?.standing)return
  const b=u.bridge
  const lower=u.anchor.clone().applyQuaternion(u.deck.q).add(u.deck.p)
  const wire=lower.clone().sub(u.top)
  const t=clamp(p.clone().sub(u.top).dot(wire)/wire.lengthSq(),.024,.976)
  const cut=u.top.clone().lerp(lower,t)
  u.tails=[tail(u.top,cut,u.sign,b.q),tail(lower,cut,-u.sign,b.q)]
  u.age=0
  u.parts=[]
  for(const {points} of u.tails)for(let i=1;i<=nodes;i++){
    u.parts.push(link(points[i-1],points[i],i===1?.31:.24,i===1?0x566064:0xb8b5aa,MAT.METAL))
  }
  arena.physics.remove(u)
  u.standing=false
  u.condition=0
  b.loose.add(u)
  b.revision++
  b.dirty=true
  if(!(b.nextSnap>arena.time)){
    const toward=wire.normalize()
    arena.emit('snap',cut,clamp(u.s.y*.085,2,6),toward)
    arena.emit('spark',cut.clone(),1.4,toward)
    b.nextSnap=arena.time+.042
  }
}

export function moveStay(arena,u){
  if(!u?.standing)return
  if(!u.body){
    arena.physics.remove(u)
    arena.physics.attach(u,true)
  }
  stretchStay(u)
  u.collider.setHalfExtents(u.s.clone().multiplyScalar(.5))
  u.body.setNextKinematicTranslation(u.p)
  u.body.setNextKinematicRotation(u.q)
}

const delta=vec(),lower=vec(),min=vec(),max=vec()
const localA=vec(),localB=vec(),toPanel=quat()
const radius=.12

// Clip the projection of a cable segment to the footprint of each intact
// strip. Its lowest point can be well between two nodes at a broken edge.
// Weight the correction by distance along the segment, like the length
// constraint below. The cable can still slide over an edge or into a cut.
function deckContact(bridge,a,b,fixed){
  if(Math.min(a.y,b.y)>2||Math.max(a.y,b.y)<-5)return
  const axis=bridge.k===0?'z':'x'
  const start=Math.min(a[axis],b[axis])-.3,end=Math.max(a[axis],b[axis])+.3
  for(const panel of bridge.deck){
    if(!panel.standing||panel.p[axis]+panel.s.z*.5<start||panel.p[axis]-panel.s.z*.5>end)continue
    toPanel.copy(panel.q).invert()
    localA.subVectors(a,panel.p).applyQuaternion(toPanel)
    localB.subVectors(b,panel.p).applyQuaternion(toPanel)
    const dx=localB.x-localA.x,dz=localB.z-localA.z
    for(const h of panel.hulls){
      // Carriageway boxes span at least a lane. Ignore the lower steel.
      if(h.s.x<3)continue
      const top=h.p.y+h.s.y*.5+radius,bottom=h.p.y-h.s.y*.5-radius
      if(Math.min(localA.y,localB.y)>=top||Math.max(localA.y,localB.y)<=bottom)continue
      const x=h.p.x-localA.x,z=h.p.z-localA.z
      const width=h.s.x*.5,depth=h.s.z*.5
      const rx=1/(Math.abs(dx)<1e-8?1e-8:dx),rz=1/(Math.abs(dz)<1e-8?1e-8:dz)
      const near=Math.max(0,x*rx-width*Math.abs(rx),z*rz-depth*Math.abs(rz))
      const far=Math.min(1,x*rx+width*Math.abs(rx),z*rz+depth*Math.abs(rz))
      if(near>far)continue
      const dy=localB.y-localA.y
      const t=dy<0?far:near,low=localA.y+dy*t,high=localA.y+dy*(dy<0?near:far)
      if(low>=top||high<=bottom)continue
      const above=high>=h.p.y
      const right=above?t:dy<0?near:far,left=fixed?0:1-right
      const push=clamp((above?top-low:bottom-high)/Math.max(.05,left*left+right*right),-.48,.48)
      a.addScaledVector(panel.normal,push*left)
      b.addScaledVector(panel.normal,push*right)
      localA.y+=push*left
      localB.y+=push*right
    }
  }
}

function drape({points,last,rest},anchor,dt,b){
  if(anchor){
    last[0].copy(points[0])
    points[0].copy(anchor)
  }
  for(let i=anchor?1:0;i<=nodes;i++){
    const p=points[i],v=delta.subVectors(p,last[i]).multiplyScalar(p.y<WATER?.81:.997)
    last[i].copy(p)
    p.add(v)
    p.y-=gravity*dt*dt
  }
  for(let j=0;j<4;j++){
    for(let i=1;i<=nodes;i++){
      const a=points[i-1],end=points[i],fixed=i===1&&anchor
      delta.subVectors(end,a)
      const length=delta.length()
      if(length<.00001)continue
      delta.multiplyScalar((length-rest)/length*(fixed?1:.5))
      if(!fixed)a.add(delta)
      end.sub(delta)
    }
    if(j===1||j===3)for(let i=1;i<=nodes;i++)deckContact(b,points[i-1],points[i],i===1&&anchor)
  }
}

export function swingStays(b,dt,arena){
  for(const u of b.loose){
    u.age+=dt
    // The pinned end can keep moving as its supporting deck sags. A broken
    // socket lets go immediately. A loaded socket pulls out after the whip.
    const top=u.leg.top>=u.top.y&&u.age<1.38?u.top:null
    const fixed=u.deck.standing&&u.age<.61&&deckCell(u.deck,u.anchor).alive
    const foot=fixed?lower.copy(u.anchor).applyQuaternion(u.deck.q).add(u.deck.p):null
    drape(u.tails[0],top,dt,b)
    drape(u.tails[1],foot,dt,b)
    min.set(Infinity,Infinity,Infinity)
    max.set(-Infinity,-Infinity,-Infinity)
    let k=0
    for(const {points,last} of u.tails){
      for(let i=0;i<=nodes;i++){
        const p=points[i]
        min.min(p);max.max(p)
        if(!u.splashed&&last[i].y>=WATER&&p.y<WATER&&last[i].y-p.y>dt*1.3){
          u.splashed=true
          arena?.emit('splash',p.clone().setY(WATER),.6,UP)
        }
      }
      for(let i=1;i<=nodes;i++){
        const rod=u.parts[k++]
        rod.p.copy(points[i-1]).lerp(points[i],.5)
        delta.subVectors(points[i],points[i-1])
        rod.s.y=Math.max(.001,delta.length())
        rod.q.setFromUnitVectors(UP,delta.normalize())
      }
    }
    u.p.copy(min).lerp(max,.5)
    u.radius=max.distanceTo(min)*.5
    if(max.y<WATER-.42||u.age>7){
      u.visible=false
      u.tails=u.parts=[]
      b.loose.delete(u)
    }
  }
}
