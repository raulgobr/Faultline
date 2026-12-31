import {fireShell} from '../../src/game/shotgun.js'
import {vec} from '../../src/game/common.js'

// A clear line onto a vehicle, a boat or a prop from this many metres away.
export function approach(arena,obj,metres,height=0){
  const target=obj.p.clone().add(vec(0,height,0))
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,origin=target.clone().add(vec(Math.cos(a)*metres,.4,Math.sin(a)*metres))
    const dir=target.clone().sub(origin).normalize(),hit=arena.physics.ray(origin,dir,90,null,true)
    if(hit?.obj===obj)return {origin,dir,hit}
  }
  return null
}
// Fires shells and returns what each of them was worth, one entry per award
// that really went to the player.
export function paidShots(arena){
  const paid=[],award=arena.award
  arena.award=function(p,points,...more){
    if(!this.unpaid)paid.push(points)
    return award.call(this,p,points,...more)
  }
  return (origin,dir)=>{
    paid.length=0
    fireShell(arena,origin,dir)
    return [...paid]
  }
}
