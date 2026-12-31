import {vec} from '../../src/game/common.js'
import {streetAt} from '../../src/game/street-net.js'
import {Surroundings} from '../../src/game/traffic-around.js'

// One street on the island, and nobody but the cars of the list.
export function street(waiting,dir=vec(0,0,-1)){
  const cars=[],eye=vec(0,2,0),grid={player:{dir},streets:Array.from({length:99},()=>[]),decks:[],deckOf:()=>null,count:0}
  const arena={cars,objects:[],time:0,trafficGrid:grid,physics:{attach(car){car.body={}}},remove(car){cars.splice(cars.indexOf(car),1)}}
  const around=new Surroundings(waiting)
  return {arena,cars,eye,around,run(seconds){
    for(let i=0;i<seconds*60;i++){arena.time+=1/60;around.step(arena,eye)}
  }}
}
export const MAIN=streetAt(0,0)
export const line=(z,sign,more)=>({kind:'suv',paint:0x445566,serial:7,axis:0,sign,street:MAIN,speed:10,x:-1.75*sign,z,...more})
