import {vec,quat,UP,MAT} from './common.js'
import {WATER,onLand} from './world.js'

const ROOM=24            // cases that lie around at the same time
export const STAY=26     // seconds
const FADE=1.2
export const LENGTH=.076,WIDTH=.0235
const gravity=9.81,LOWEST=-400
const DOWN=vec(0,-1,0),turn=quat(),flat=quat(),axis=vec()

// Empty cases. They fall as points onto the floor found below them when they
// were thrown out, so no solver body and no query is needed on the way. The
// records are used in turn, and a case at rest costs nothing but its place.
export class ShellPool{
  constructor(){
    this.list=Array.from({length:ROOM},()=>({
      p:vec(),v:vec(),q:quat(),axis:vec(0,1,0),spin:0,floor:0,wet:false,bornAt:-1e9,resting:true,heard:false}))
    this.next=0
    this.moving=0
  }
  launch(arena,p,v,dir){
    const shell=this.list[this.next],{random}=arena
    this.next=(this.next+1)%ROOM
    if(shell.resting)this.moving++
    shell.p.copy(p)
    shell.v.copy(v)
    // It leaves pointing forwards and tumbles over its brass end.
    shell.q.setFromUnitVectors(UP,dir)
    shell.axis.set(random()-.5,1.4*(random()-.2),random()-.5).normalize()
    shell.spin=16+random()*17
    shell.bornAt=arena.time
    shell.resting=shell.heard=false
    const land=onLand(p.x,p.z)
    const ground=arena.physics.ray(p,DOWN,-LOWEST,arena.held,true)
    shell.floor=ground?.p.y??(land?0:WATER)
    shell.wet=!land&&shell.floor<=WATER
    if(shell.wet)shell.floor=WATER
    return shell
  }
  step(arena,dt){
    for(const shell of this.list){
      if(shell.resting)continue
      shell.v.y-=gravity*dt
      shell.p.addScaledVector(shell.v,dt)
      shell.q.premultiply(turn.setFromAxisAngle(shell.axis,shell.spin*dt))
      if(shell.v.y<0&&shell.p.y<=shell.floor+WIDTH*.5)this.land(arena,shell)
    }
  }
  land(arena,shell){
    const speed=-shell.v.y
    shell.p.y=shell.floor+WIDTH*.5
    if(shell.wet){
      this.rest(shell)
      shell.bornAt=-1e9
      return
    }
    if(!shell.heard){
      shell.heard=true
      arena.emit('shellDrop',shell.p.clone(),1)
    }
    if(speed>.9){
      shell.v.set(shell.v.x*.55,speed*.34,shell.v.z*.55)
      shell.spin*=.62
      return
    }
    // It comes to rest on its side, whichever way it pointed.
    axis.set(0,1,0).applyQuaternion(shell.q).setY(0)
    if(axis.lengthSq()<.01)axis.set(1,0,0)
    shell.q.copy(flat.setFromUnitVectors(UP,axis.normalize()))
    this.rest(shell)
  }
  rest(shell){
    shell.resting=true
    shell.v.set(0,0,0)
    this.moving--
  }
}
// Its size from 0 to 1. A case that has lain long enough shrinks away.
export const presence=(shell,time)=>{
  const age=time-shell.bornAt
  return age<0||age>STAY?0:Math.min(1,(STAY-age)/FADE)
}

const at=vec(),size=vec(),NEAR=34
export function drawShells(batch,pool,time,eye){
  for(const shell of pool.list){
    const k=presence(shell,time)
    if(!k||shell.p.distanceToSquared(eye)>NEAR*NEAR)continue
    axis.set(0,1,0).applyQuaternion(shell.q)
    batch.add('drum',at.copy(shell.p).addScaledVector(axis,.0065*k),size.set(WIDTH,LENGTH*.83,WIDTH).multiplyScalar(k),shell.q,0xa8231d,MAT.PLAIN)
    batch.add('drum',at.copy(shell.p).addScaledVector(axis,-.0315*k),size.set(WIDTH*1.09,LENGTH*.2,WIDTH*1.09).multiplyScalar(k),shell.q,0xc39a4c,MAT.METAL)
  }
}
