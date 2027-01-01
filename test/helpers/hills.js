import {UP,rot,vec} from '../../src/game/common.js'
import {heightAt} from '../../src/game/terrain.js'
import {gradient,inCountry} from '../../src/game/terrain-contact.js'
import {NATURE} from '../../src/game/world.js'

export const EYE=1.67
const grade={x:0,z:0}
export const steepness=(x,z)=>{gradient(x,z,grade);return Math.atan(Math.hypot(grade.x,grade.z))*180/Math.PI}
// The first place of the open country whose slope and height lie in a range, so
// that a finer mountain needs no new numbers here. `way` is where it rises to. The
// slope goes on like that for `up` metres that way and `down` metres back.
export function slope(from,to,{low=5,high=390,seed=0,up=20,down=0}={}){
  for(let i=seed;i<400000;i++){
    const x=NATURE.left+120+(i*137.31)%(NATURE.right-NATURE.left-240),z=NATURE.top+120+(i*61.73)%(NATURE.bottom-NATURE.top-200)
    const y=heightAt(x,z)
    if(y<low||y>high)continue
    const s=steepness(x,z)
    if(s<from||s>to)continue
    gradient(x,z,grade)
    const l=Math.hypot(grade.x,grade.z)||1,way={x:grade.x/l,z:grade.z/l}
    let even=true
    // Three lines side by side, because nobody walks quite straight.
    for(let side=-3;side<=3&&even;side+=3)for(let d=-down;d<up&&even;d+=2.5){
      const u=x+way.x*d-way.z*side,v=z+way.z*d+way.x*side
      const rise=Math.atan((heightAt(u+way.x*2.5,v+way.z*2.5)-heightAt(u,v))/2.5)*180/Math.PI
      even=inCountry(u,v)&&steepness(u,v)<to+4&&rise>from*.6
    }
    if(!even)continue
    return {x,y,z,way,yaw:Math.atan2(-way.x,-way.z),degrees:s,next:i+1}
  }
  throw Error('no such slope')
}
// A player whose keys a test holds down.
export function walkerIn(arena,player){
  const keys=new Set()
  const input={held:k=>keys.has(k),stickX:0,stickY:0,lookX:0,lookY:0,consumeFire:()=>false}
  return {
    keys,
    put(x,z,yaw,y=heightAt(x,z)+EYE){
      player.eye.set(x,y,z)
      player.velocity.set(0,0,0)
      player.yaw=yaw
      player.pitch=0
      player.orient()
      player.flying=false
      player.grounded=true
      player.swimming=false
      arena.physics.walking=true
    },
    // Runs `frames` steps and tells what happened on the way.
    run(frames,each){
      const seen={air:0,below:0,far:0,fastest:0},last=player.eye.clone()
      for(let i=0;i<frames;i++){
        arena.time+=1/60
        player.move(1/60,input,arena)
        const {eye}=player
        if(!player.grounded)seen.air++
        seen.below=Math.max(seen.below,heightAt(eye.x,eye.z)+EYE-eye.y)
        const step=eye.distanceTo(last)
        seen.far+=step
        seen.fastest=Math.max(seen.fastest,step*60)
        last.copy(eye)
        each?.(i)
      }
      return seen
    }
  }
}
// Puts a body down on a slope, along its normal, and turns its nose to `yaw`.
export function lay(arena,obj,x,z,yaw,gap=.12){
  gradient(x,z,grade,1.5)
  const n=vec(-grade.x,1,-grade.z).normalize()
  obj.q.setFromUnitVectors(UP,n).multiply(rot(0,yaw))
  obj.p.set(x,heightAt(x,z),z).addScaledVector(n,obj.s.y*.5+gap)
  obj.body.setTranslation(obj.p,true)
  obj.body.setRotation(obj.q,true)
  obj.body.setLinvel(vec(),true)
  obj.body.setAngvel(vec(),true)
  arena.physics.sync()
  return n
}
