import {vec} from './common.js'

// Whether everybody has left a building, for the double pay in score.js. The city does not
// know who is on the stairs. It knows since when a house is in alarm, and how long people
// take from there to the street, see reserve() in occupants.js: a moment to get going, then
// so many seconds for every storey. These numbers are for somebody slow on the top floor:
// 15 seconds for a house of two storeys, and just under a minute for a tower of 14.
const READY=8,STOREY=3.5
const AGAIN=20            // seconds between two messages

export const clearedIn=b=>READY+STOREY*(b.floorsAtStart??b.rows.length)

// Those of a district that has fallen leave it as well, whether there is an alarm or not.
function leavingFor(arena,b){
  const {crowd,districts,time}=arena,alarm=crowd?.occupants?.walls.get(b)?.alarm,district=districts?.at(b.x,b.z)
  return Math.max(alarm===undefined?-Infinity:crowd.time-alarm,district?.down?time-district.at:-Infinity)
}
export const isEmpty=(arena,b)=>leavingFor(arena,b)>=clearedIn(b)

// Tells the score, and the player what it was worth. Returns how to stop that.
export function watchVacancy(arena){
  const {score}=arena
  let told=-Infinity
  score.isEmpty=b=>isEmpty(arena,b)
  score.onEmpty=b=>{
    if(score.mode==='sandbox'||arena.time-told<AGAIN)return
    told=arena.time
    arena.emit?.('notice',vec(b.x,b.base+9,b.z),1,null,{text:'Empty building',sub:'Nobody was inside: double pay, half the danger',tone:'good'})
  }
  // The result of a run outlives its city.
  return ()=>{score.isEmpty=score.onEmpty=null}
}
