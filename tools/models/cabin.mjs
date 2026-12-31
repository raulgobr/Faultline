import {driver,SEATED} from './cabin-people.mjs'
import {steeringWheel} from './cabin-seats.mjs'
import {interior,extras,taxi,police,plan} from './cabin-cars.mjs'
import {cab} from './cabin-cabs.mjs'
import {EXTENT,HEAVY} from '../../src/game/cabin-parts.js'

// Everything behind the windows of the road vehicles. The middle of each box
// is the head of the driver, that of the steering wheel its hub.
const around=(p,extent)=>({p,s:EXTENT[extent]}),middle=[0,0,0]
const CARS=['saloon','suv','hatch','van']
const DRIVERS={car:['consultant','teacher','student','manager','engineer','runner','officer'],van:['courier','designer','firefighter','medic']}
const LOOK={consultant:.1,teacher:-.12,student:.0,manager:.16,engineer:-.05,runner:.08,courier:-.14,designer:.1,officer:.2,firefighter:-.1,medic:.12}

export default function*(){
  for(const name of CARS){
    const {head,hz}=plan(name),box=around([0,head,hz],name==='van'?'van':'car')
    yield {name:name+'Cabin',box,parts:interior(name).parts,shade:{reach:.45,strength:.85}}
    for(const i of [0,1,2])yield {name:name+'Things'+i,box,parts:extras(name,i).parts,shade:{reach:.12,strength:.6}}
  }
  for(const [name,{head,z}] of Object.entries(HEAVY))
    yield {name:name+'Cabin',box:around([0,head,z],'heavy'),parts:cab(name).parts,shade:{reach:.45,strength:.85}}
  const {head,hz}=plan('saloon'),box=around([0,head,hz],'car')
  yield {name:'cabKit',box,parts:taxi().parts,shade:{reach:.1,strength:.6}}
  yield {name:'patrolKit',box,parts:police().parts,shade:{reach:.1,strength:.6}}
  yield {name:'steeringWheel',box:around(middle,'helm'),parts:steeringWheel(SEATED.car.radius).parts,shade:{reach:.05,strength:.7}}
  yield {name:'steeringWheelVan',box:around(middle,'helm'),parts:steeringWheel(SEATED.van.radius).parts,shade:{reach:.05,strength:.7}}
  for(const [seat,names] of Object.entries(DRIVERS))for(const name of names)
    yield {name:'driver'+name[0].toUpperCase()+name.slice(1),box:around(middle,'body'),parts:driver(name,{seat,look:LOOK[name]}).parts,shade:{reach:.25,strength:.8}}
}
