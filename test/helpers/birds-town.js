import {vec,quat,part} from '../../src/game/common.js'
import {createBirds} from '../../src/game/birds.js'
import {KIND} from '../../src/game/birds-kinds.js'

// A square with one bench and a tower next to it, no physics and no crowd.
export const bench=(x,z)=>({kind:'bench',p:vec(x,.73,z),s:vec(.77,1.02,2.82),q:quat(),parts:[]})
export const tower=(x,z,w,d,top)=>({x,z,w,d,base:.22,top,rows:[],crown:[]})
export function town({towers=[],eye=vec(40,1.8,84)}={}){
  const heard=[]
  // The pavement of the block stands 22 cm above its streets.
  const fixed=[part(28,.095,84,41.8,.25,41.8,0)]
  const arena={time:0,look:'day',city:{props:[],towers,fixed},crowd:{bins:new Map()},cars:[],response:{units:[]},viewer:eye,
    emit(kind,p,size){heard.push([kind,p.clone(),size])}}
  const birds=createBirds(arena,{eye,velocity:vec()})
  birds.fresh=false
  birds.geeseAt=Infinity
  birds.places.at=()=>[]
  return {arena,birds,pool:birds.pool,heard,run(seconds,each){
    for(let i=0;i<seconds*60;i++){arena.time+=1/60;birds.step(1/60);each?.(i/60)}
  }}
}
export const settle=(t,kind='pigeon',count=14,x=40,z=84,r=4)=>{
  t.arena.city.props.push(bench(x,z))
  const place=t.birds.places.ground(KIND[kind],x,z,r,count)
  return t.birds.people(place)
}
export const crew=f=>[...f.crew.subarray(0,f.count)]
export const states=(pool,f,state)=>crew(f).filter(i=>pool.state[i]===state).length
