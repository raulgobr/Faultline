import {vec} from '../../src/game/common.js'
import {createWildlife} from '../../src/game/wildlife.js'

// The animals need little of the city: an open country, a player, and whatever
// burns or stands in it.
const dt=1/60
export function country(more={}){
  const events=[],player={eye:vec(0,20,-400),velocity:vec(),craft:null,vanished:false}
  const arena={city:{},look:'day',active:new Set(),cars:[],streetHeight:()=>0,emit:(kind,p,size,dir,obj)=>events.push({kind,p,size,obj}),...more}
  const wild=createWildlife(arena,player)
  arena.wildlife=wild
  const live=(seconds,each)=>{for(let i=0;i<seconds*60;i++){wild.step(dt);each?.(i)}}
  // The player far enough from this group to be of no interest to it.
  const visit=(g,away=120)=>{
    player.eye.set(g.x+away,g.members[0].y+2,g.z)
    live(.6)
    return g
  }
  const tribe=name=>wild.groups.find(g=>g.tribe===name)
  return {arena,player,wild,events,live,visit,tribe}
}
