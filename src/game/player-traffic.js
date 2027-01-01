import {vec,quat,clamp} from './common.js'
import {canStand} from './navigation.js'

// Use the player's actual foot and head heights. A driver can pass under
// a flying player or over one sheltering below a bridge.
export function playerRoom(player,car,fx,fz){
  let room=personRoom(player,car,fx,fz)
  // Deer and cattle on the road stop a car as well.
  if(player?.herds)for(const herd of player.herds)room=Math.min(room,herd.room(car,fx,fz))
  return room
}
function personRoom(player,car,fx,fz){
  if(!player||player.vanished)return Infinity
  const {eye,velocity}=player,{p,s}=car
  if(eye.y-1.64>p.y+s.y*.5+.17||eye.y+.16<p.y-s.y*.5)return Infinity
  const x=eye.x-p.x,z=eye.z-p.z,along=x*fx+z*fz
  if(along<0||along>50)return Infinity
  const side=x*fz-z*fx,margin=s.x*.5+.48
  if(Math.abs(side)>margin){
    // Give the brakes time to respond to someone entering the lane.
    const crossing=side+(velocity.x*fz-velocity.z*fx)*clamp((along-s.z*.5)/Math.max(3,car.velocity),0,.55)
    if(side*crossing>0&&Math.abs(crossing)>margin)return Infinity
  }
  return Math.max(0,along-s.z*.5-1.65)
}

const start=vec(),end=vec(),half=vec(),up=vec(),inverse=quat(),axis=vec(),target=vec()
const axes=['x','y','z']

function pushClear(arena){
  if(canStand(arena,target))return true
  if(Math.abs(axis.y)>.4||target.y>232-.38)return false
  // The walker's capsule is 2 cm narrower than the landing check.
  // Allow for contact with a tilted road before trying a full curb step.
  // Match the controller's step limit and find the lowest clear footing.
  const y=target.y
  target.y=y+.035
  if(canStand(arena,target))return true
  let low=target.y,high=y+.38
  target.y=high
  if(!canStand(arena,target))return false
  for(let i=0;i<4;i++){
    target.y=(low+high)*.5
    if(canStand(arena,target))high=target.y
    else low=target.y
  }
  target.y=high
  return true
}

// Vehicle motion happens after the player's character-controller sweep.
// In the moving chassis frame sweep the capsule centre through the body
// expanded by the capsule radius and the projection of its vertical stem.
function separate(arena,player,{car,p,q}){
  if(!car.body||car===arena.held||p.equals(car.p)&&q.equals(car.q))return
  const {eye}=player
  start.copy(eye).y-=.74
  inverse.copy(car.q).invert()
  end.copy(start).sub(car.p).applyQuaternion(inverse)
  up.set(0,1,0).applyQuaternion(inverse)
  start.sub(p).applyQuaternion(inverse.copy(q).invert())
  // Retain a continuous bumper across the split chassis rails. Include
  // the top of the cabin, which can extend above the nominal vehicle box.
  half.copy(car.s).multiplyScalar(.5)
  for(const hull of car.hulls||[]){
    for(const k of axes)half[k]=Math.max(half[k],Math.abs(hull.p[k])+hull.s[k]*.5)
  }
  for(const k of axes)half[k]+=.39+.54*Math.abs(up[k])
  let enter=0,exit=1,face,sign,nearest=Infinity
  for(const k of axes){
    const d=end[k]-start[k],r=half[k]
    if(Math.abs(d)<1e-8){
      if(Math.abs(start[k])>=r)return
    }else{
      const direction=d>0?-1:1
      const first=(direction*r-start[k])/d,last=(-direction*r-start[k])/d
      if(first>=enter){enter=first;face=k;sign=direction}
      exit=Math.min(exit,last)
      if(enter>exit)return
    }
    // The controller may already be touching a rounded corner or a
    // window recess. In that case follow the nearest moving face.
    const depth=r-Math.abs(start[k])
    if(enter===0&&depth<nearest){nearest=depth;face=k;sign=start[k]<0?-1:1}
  }
  const depth=half[face]-sign*end[face]
  if(depth<=0||enter===0&&sign*(end[face]-start[face])>=0)return
  axis.set(0,0,0)
  axis[face]=sign
  axis.applyQuaternion(car.q)
  target.copy(eye).addScaledVector(axis,depth+.005)
  if(!pushClear(arena)||depth>.36&&arena.physics.ray(eye,axis,depth+.005,car)){
    // If trapped against a wall or another car, let the vehicle carry
    // the player onto its roof only when there is headroom.
    const lift=half.y*Math.abs(up.y)+half.x*Math.abs(up.x)+half.z*Math.abs(up.z)
    target.copy(eye).y=car.p.y+.74+lift+.01
    axis.set(0,1,0)
    if(target.y>232||!canStand(arena,target)||arena.physics.ray(eye,axis,target.y-eye.y+.16,car))return
  }
  eye.copy(target)
  const inward=player.velocity.dot(axis)
  if(inward<0)player.velocity.addScaledVector(axis,-inward)
}

// Reuse a few nearby poses. Traffic elsewhere in the city only pays
// for the distance check and keeps no history on the player.
export class PlayerTraffic{
  constructor(){
    this.poses=[]
    this.count=0
    this.aboard=false
  }
  watch(car,eye){
    // Somebody who drives cannot be run over on foot.
    if(this.aboard||!car.body||!car.active&&!car.speed||car.p.distanceToSquared(eye)>100)return
    const pose=this.poses[this.count++]??={p:vec(),q:quat()}
    pose.car=car
    pose.p.copy(car.p)
    pose.q.copy(car.q)
  }
  finish(arena,player){
    for(let i=0;i<this.count;i++){
      const pose=this.poses[i]
      separate(arena,player,pose)
      pose.car=null
    }
    this.count=0
  }
}
