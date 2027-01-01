import {DAMS,NATURE,WATER,flatAt} from './world.js'
import {heightAt} from './terrain.js'

// The open country as an animal sees it: where it can go, where it does not like
// to go, and which way is best.
const roads=new Set(DAMS)
const BLOCKED=9,EDGE=26,RISE=4,ROOM=1.3
export const blocked=cost=>cost>=BLOCKED
export const yawOf=(dx,dz)=>Math.atan2(-dx,-dz)
export const wrap=a=>a-2*Math.PI*Math.round(a/(2*Math.PI))

export function landUnder(arena){
  // Height of the ground, 0 on the flat pieces and their roads, lower in a crater.
  const height=(x,z)=>{
    const hole=arena.craters?.revision?arena.craters.heightAt(x,z):null
    return hole??(z>=NATURE.bottom||flatAt(x,z)?0:heightAt(x,z))
  }
  // 0 is good ground, 9 and more is none at all. `fleeing` they care less.
  const cost=(x,z,fleeing)=>{
    if(x<NATURE.left+EDGE||x>NATURE.right-EDGE||z<NATURE.top+EDGE||z>NATURE.bottom-4)return BLOCKED
    const flat=flatAt(x,z)
    let sum=flat?roads.has(flat)?fleeing?.15:1.2:fleeing?3:BLOCKED:0
    if(!flat){
      const h=heightAt(x,z)
      if(h<WATER+.55)return BLOCKED
      const slope=Math.max(Math.abs(heightAt(x+RISE,z)-heightAt(x-RISE,z)),Math.abs(heightAt(x,z+RISE)-heightAt(x,z-RISE)))/(2*RISE)
      if(slope>.92)return BLOCKED
      sum+=slope>.55?(slope-.55)*6:0
    }
    const fire=arena.wildfire
    if(fire)sum+=heat(fire,x,z)*12
    return sum
  }
  // Whether there is room between the trunks and the stones.
  let free=true
  const stands=i=>{if(arena.forest.trees.state[i]<3)free=false}
  let px=0,pz=0
  const lies=o=>{if(Math.hypot(o.p.x-px,o.p.z-pz)<o.wide*(o.kind==='log'?.5:.8)+ROOM*.6)free=false}
  const clear=(x,z)=>{
    free=true;px=x;pz=z
    arena.forest?.near(x,z,ROOM,stands)
    if(free)arena.cover?.stones?.each(x,z,ROOM,lies)
    return free
  }
  return {height,cost,clear}
}
export const heat=(fire,x,z)=>fire.heat?.(x,z)??0

const TURNS=[0,.3,-.3,.62,-.62,.95,-.95,1.35,-1.35,1.8,-1.8,2.3,-2.3,Math.PI]
// The heading nearest to the wanted one along which the ground stays good.
// `hand` is the side to which it turns first, so that it does not waver.
export function clearWay(land,x,z,yaw,far,fleeing,hand=1){
  let best=yaw,least=Infinity
  for(let i=0;i<TURNS.length;i++){
    const way=yaw+TURNS[i]*hand,dx=-Math.sin(way),dz=-Math.cos(way)
    let sum=Math.abs(TURNS[i])*(fleeing?1.25:.7)
    for(const share of [.14,.38,.7,1]){
      const c=land.cost(x+dx*far*share,z+dz*far*share,fleeing)
      sum+=c*(1.25-share)
      // What lies behind the water does not matter.
      if(c>=BLOCKED){sum+=BLOCKED*(1-share);break}
    }
    if(sum<least){least=sum;best=way}
    if(sum<=Math.abs(TURNS[i])*1.25&&i===0)break
  }
  return best
}
// A good place around a point, or null. `rng` makes it another one every time.
export function placeNear(land,x,z,reach,rng,suits=null){
  for(let i=0;i<26;i++){
    const a=rng()*Math.PI*2,r=reach*Math.sqrt(rng())*(i<4?.4:1),px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r
    if(land.cost(px,pz,false)<.35&&(!suits||i>18||suits(px,pz))&&land.clear(px,pz))return {x:px,z:pz}
  }
  return null
}
// The nearest shore of the lake or a brook, a few steps from the water.
export function shoreNear(land,x,z,reach){
  let best=null,least=reach
  for(let i=0;i<20;i++){
    const a=i/20*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a)
    for(let r=6;r<least;r+=7){
      if(land.height(x+dx*r,z+dz*r)>=WATER-.1||flatAt(x+dx*r,z+dz*r))continue
      // Back to dry ground, step by step.
      let back=r
      while(back>0&&land.height(x+dx*back,z+dz*back)<WATER+.42)back-=.8
      if(back>0&&back<least&&land.cost(x+dx*(back-1.5),z+dz*(back-1.5),false)<4){least=back;best={x:x+dx*back,z:z+dz*back,dx,dz}}
      break
    }
  }
  return best
}
