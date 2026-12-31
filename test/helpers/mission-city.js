import {vec} from '../../src/game/common.js'
import {Score} from '../../src/game/score.js'
import {Missions} from '../../src/game/missions.js'

// A city without physics, just enough for the goals of the missions: towers are lists of
// rows, and whoever tests takes them away. `emitted` keeps the names of the events.
export function tower(x,z,floors,more={}){
  return {x,z,w:20,d:20,top:floors*3.2,rows:Array.from({length:floors},(_,i)=>i),floorsAtStart:floors,name:'',...more}
}
export function cityOf(more={}){
  const {towers=[],mode='free',...rest}=more,emitted=[],notices=[]
  const player={eye:vec(3,20,96),yaw:0,pitch:0,weapon:0,craft:null,vanished:false,orient(){}}
  const arena={time:0,falling:[],bridges:[],boats:[],garage:[],score:new Score(mode),city:{towers,parked:[],areas:[]},
    career:{missions:{},points:0,credit(n){this.points+=n},
      finish(id,medal,best){this.missions[id]={medal,best,done:(this.missions[id]?.done??0)+1}}},
    emit(kind,p,size,dir,obj){
      emitted.push(kind)
      if(kind==='notice')notices.push(obj)
      arena.missions?.event(kind,p,size,dir,obj)
    },...rest}
  arena.missions=new Missions(arena,player)
  // Lets seconds go by. `each` may do something in every step.
  const pass=(seconds,each)=>{
    for(let t=0;t<seconds-1e-9;t+=.05){
      arena.time+=.05
      each?.(arena.time)
      arena.missions.step(.05)
    }
  }
  return {arena,player,missions:arena.missions,emitted,notices,pass}
}
// A mission as short as possible around goals of one's own.
export const missionWith=(goals,more={})=>({id:'trial',title:'Trial',text:'A trial.',place:'Here',find:()=>({}),
  goals,time:60,medals:{silver:20,gold:10},reward:1000,...more})
