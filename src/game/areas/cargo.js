import {flightTower} from './cargo-tower.js'
import {bigHangar} from './cargo-hangars.js'
import {freightHall} from './cargo-halls.js'
import {repairs} from './cargo-repair.js'
import {stock} from './cargo-stock.js'
import {fuelFarm} from './cargo-fuel.js'
import {field} from './cargo-field.js'
import {yard} from './cargo-yard.js'
import {cargoGround} from './cargo-ground.js'
import {apron} from './cargo-apron.js'
import {HALLS,HANGARS,OFFICES} from './cargo-plan.js'

// Cargo City: freight, hangars, fuel and light aircraft in the west of the airport.
// What stands where is in cargo-plan.js.
export function cargo(kit){
  cargoGround(kit)
  flightTower(kit)
  for(const h of HALLS)freightHall(kit,h,{shut:k=>k%3===1})
  for(const h of HANGARS)bigHangar(kit,h)
  repairs(kit)
  stock(kit)
  fuelFarm(kit)
  field(kit)
  yard(kit)
  apron(kit)
  offices(kit)
  kit.place(kit.area.name,-520,675,'cargo')
}
function offices(kit){
  const [one,two]=OFFICES
  kit.tower(one.x,one.z,{nx:5,nz:6,levels:one.levels,style:3,site:{name:'CARGO CITY',kind:'office',color:0x9a3a2c,tint:0x56666c}})
  kit.tower(two.x,two.z,{nx:5,nz:6,levels:two.levels,style:2,site:{name:'CUSTOMS',kind:'office',color:0x2c6386,tint:0x6b7477}})
}
