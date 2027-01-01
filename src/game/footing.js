import {groundAt,onLand,WATER} from './world.js'

// Height of whatever a falling block would land on, without the bridges and
// buildings that have their own contact. Piles count as ground once they
// have formed. Blocks sink through the harbour to its bed.
const bed=WATER-9
export function footing(arena){
  const near=r=>arena.falling.some(({p,s})=>{
    const reach=(s.x+s.y+s.z)*.5
    return Math.abs(p.x-r.p.x)<r.s.x*.5+reach&&Math.abs(p.z-r.p.z)<r.s.z*.5+reach
  })
  const piles=arena.ruins.filter(r=>!r.released&&!r.elevated&&r.steps.length&&near(r))
  let crest=1
  for(const r of piles)crest=Math.max(crest,r.p.y+r.s.y)
  return {towers:arena.city.towers,crest,level(x,z){
    if(!onLand(x,z))return bed
    let y=arena.craters?.heightAt(x,z)??(groundAt(x,z)||.16)
    for(const r of piles){
      if(Math.abs(x-r.p.x)>r.s.x*.5||Math.abs(z-r.p.z)>r.s.z*.5||r.p.y+r.s.y<=y)continue
      for(let i=r.steps.length-1;i>=0;i--){
        const {p,s}=r.steps[i]
        if(Math.abs(x-p.x)>s.x*.5||Math.abs(z-p.z)>s.z*.5)continue
        y=Math.max(y,p.y+s.y*.5)
        break
      }
    }
    return y
  }}
}
