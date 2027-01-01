import {RUNWAYS} from './airfield-plan.js'
import {POWER_HOUSE} from './areas/airfield-gear.js'

// The ground of the large airport while the game runs: whether a runway is free, and
// what its lights live on. arena.airfield, a system of systems.js:
//   power              [of the runways, of the lanes], 0 to 1. After a cut the
//                      emergency power brings back the runways after some seconds
//   runwayClear(id)    see below
// `runwayClear(arena,id)` is for whoever lands or starts there. It answers null while
// everything is all right, or {why,x,z}: why is crater, wreck, fire or flood. The map
// shows it, see map-places.js.
const START=9,WARM=1.6                 // seconds until the emergency power runs, and until lamps glow again
const LOOK=.5,EDGE=3                   // seconds between two looks, metres beside the runway that count
const SMALL=.35,FLAME=.6               // metres of a piece, size of a fire that nobody minds
const SUPPLY={x:0,z:952}               // the block that feeds the field, see power.js

const known=new WeakMap()
export function runwayClear(arena,id){
  let seen=known.get(arena)
  if(!seen)known.set(arena,seen=new Map())
  let entry=seen.get(id)
  if(!entry)seen.set(id,entry={at:-Infinity,answer:null})
  if(arena.time-entry.at<LOOK&&arena.time>=entry.at)return entry.answer
  entry.at=arena.time
  return entry.answer=lookOver(arena,RUNWAYS.find(r=>r.id===id))
}
// The tower of airtraffic.js knows best: it has wrecks towed away and holes filled.
function towerSays({strips,closed,arena:{craters,viewer}},{id,z}){
  if(closed==='flood')return {why:'flood',x:0,z}
  const x=strips.find(s=>s.id===id).blocks.find(x=>x!==viewer?.x)
  if(x===undefined)return null
  return {why:craters?.list.some(c=>c.x===x&&Math.abs(c.z-z)<c.radius+30)?'crater':'wreck',x,z}
}
function lookOver(arena,runway){
  if(arena.airtraffic?.strips)return towerSays(arena.airtraffic,runway)
  const {z,x0,x1,wide}=runway
  if(arena.flood?.active)return {why:'flood',x:0,z}
  const half=wide*.5+EDGE,on=(p,r)=>p.x>x0-r&&p.x<x1+r&&Math.abs(p.z-z)<half+r
  for(const c of arena.craters?.list??[])if(on(c,c.radius*.8))return {why:'crater',x:c.x,z:c.z}
  for(const o of arena.objects){
    if(!o.active&&!o.rubble||o.pilot||o.p.y>4||Math.max(o.s.x,o.s.z)<SMALL||!on(o.p,0))continue
    return {why:'wreck',x:o.p.x,z:o.p.z}
  }
  for(const w of arena.structures?.wrecks??[])if(w.p.y<6&&on(w.p,0))return {why:'wreck',x:w.p.x,z:w.p.z}
  for(const f of arena.fx?.fires??[])if(f.p&&on(f.p,0)&&(f.size??1)>FLAME)return {why:'fire',x:f.p.x,z:f.p.z}
  return null
}

export function createAirfield(arena){
  if(!arena.city?.fieldLights)return null
  const power=[1,1]
  let dark=0,house=null
  // The diesels stand in a house of their own. Whoever destroys it first and then cuts
  // the mains has a dark airport.
  function standby(){
    house??=arena.structures?.list.find(s=>s.name===POWER_HOUSE)??null
    return !house||house.ids.get('walls').standing
  }
  return {
    name:'airfield',power,
    runwayClear:id=>runwayClear(arena,id),
    step(dt){
      const lit=!arena.power||arena.power.lit(SUPPLY.x,SUPPLY.z)
      dark=lit?0:dark+dt
      const runways=lit||dark>START&&standby()?1:0,lanes=lit?1:0
      power[0]=runways?Math.min(1,power[0]+dt/WARM):Math.max(0,power[0]-dt*9)
      power[1]=lanes?Math.min(1,power[1]+dt/WARM):Math.max(0,power[1]-dt*9)
    }
  }
}
