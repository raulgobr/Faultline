import {MAT as M} from '../common.js'
import {LANES} from '../airfield-plan.js'
import {ASPHALT,layers,pad,yards} from './airport-ground.js'
import {airliner,gateGuard,kite} from './airport-planes.js'
import {hall,jetBridge,wings} from './airport-terminal.js'
import {cargoShed,controlTower,fireStation,fuelTank,pipeRack,radarTower,windsock} from './airport-field.js'
import {dock,hangar,spareEngine} from './airport-hangars.js'
import {beltLoader,checkIn,cone,floodMast,freight,fuelTruck,luggageTrain,powerCart,pusher,
  seats,stairs,trolleys} from './airport-props.js'
import {TEAL,quarter} from './airport-parts.js'
import {carPark,forecourt,fences,garden,lodgings,welcome} from './airport-streets.js'

// Breakwater Field, the old part of the airport across the south bridge. From north
// to south: the ring road, car parks and houses, the terminal road, the buildings
// with their stands. Its short runway has become the lane N of the large airport
// around it, see airfield-plan.js.
// The planes at the gates and on the apron stay: the traffic of airtraffic.js has its
// own stands. Their airlines are the ones on the board in the hall.
export const GATES=[{x:12,livery:'sealark',number:1},{x:56,livery:'breakwater',number:2},{x:100,livery:'sealark',number:3}]
  .map(g=>({type:'narrow',z:644,span:36,nose:625,tail:663,...g}))
export const STANDS=[{x:196,z:642,type:'freighter',livery:'ironside',number:6,yaw:Math.PI,craft:'freighter'},
  {x:-42,z:648,type:'narrow',livery:'breakwater',number:4},{x:-135.5,z:628,type:'bizjet',livery:'vesper',number:5}]
export const APRON_BAYS=[[-249,632],[-206,632]],PADS=[[-116,642],[-84,642]]
const south=Math.PI

function terminal(kit){
  hall(kit)
  wings(kit)
  for(const [n,g] of GATES.entries())jetBridge(kit,n+1,{x:g.x-11.5,z:612.6,wall:n===1?3.6:3},{x:g.x-3.75,z:g.z-13.1})
  // Under the vaults: desks in front, seats towards the windows of the apron.
  for(const n of [-2,-1,1,2])checkIn(kit,56+n*10,588,n+2)
  for(const u of [-24,-12,12,24])seats(kit,56+u,597.5,0)
  for(const u of [-6,6])seats(kit,56+u,597.5,0,0x9a3c22)
  trolleys(kit,37,584,quarter)
  trolleys(kit,75,584,quarter)
}
function stands(kit){
  for(const [n,gate] of GATES.entries()){
    const {x,z}=gate
    airliner(kit,gate)
    // The first cart waits beside the low end of the belt.
    luggageTrain(kit,x+9.2,z+4.5,n*.1-.1,n===1?4:3)
    beltLoader(kit,x+4.6,z+7.8,-quarter)
    powerCart(kit,x+2.6,z-15.4,.2)
    for(const [u,v] of [[-19,4],[19,4],[-19,7],[19,7],[0,21]])cone(kit,x+u,z+v)
  }
  pusher(kit,GATES[1].x,617.4,0)
  pusher(kit,150,628,2.6)
  for(const stand of STANDS)airliner(kit,stand)
  fuelTruck(kit,284,631,.12,1)
  fuelTruck(kit,136,622,quarter,2)
  luggageTrain(kit,60,614,-quarter,4)
  for(let i=0;i<7;i++)freight(kit,178+i*3.1-(i>3?10.8:0),i>3?613.4:610.8,(i%3-1)*.12,[0xaeb5b8,0xb9a98a,0x8fa0a8][i%3])
  stairs(kit,146,618,2.2)
}
function field(kit){
  controlTower(kit,-52,593)
  hangar(kit,APRON_BAYS[0][0],588,{name:'HANGAR 1'})
  hangar(kit,APRON_BAYS[1][0],588,{name:'HANGAR 2'})
  dock(kit,APRON_BAYS[0][0]+3,580,0)
  spareEngine(kit,APRON_BAYS[0][0]-9,589,.35,0xd9552a)
  spareEngine(kit,APRON_BAYS[1][0]+8,584,-.5,TEAL)
  dock(kit,APRON_BAYS[1][0]-5,581,.12)
  hangar(kit,-157,590,{name:'FLYING CLUB',wide:27,bays:3,spring:5.6,rise:4,skin:0xb7c1b4,band:0xa3492f})
  fireStation(kit,-100,594)
  cargoShed(kit,196,592)
  for(const [x,z,yaw,paint] of [[-168,624,2.7,[0xf2efe6,0xc0392b]],[-154,622,3.3,[0xf2efe6,0x1f5d8c]],[-168,642,2.9,[0xe8c33a,0x26343c]],[-152,641,3.5,[0xf2efe6,0x2f7a4b]]])kite(kit,x,z,yaw,paint)
  for(const [x,z] of PADS)pad(kit,x,z)
  // One for sightseers, see "Borrowed wings" in operations-airport.js.
  kit.vehicle('helicopter',...PADS[0],Math.PI,{paint:'civil'})
  radarTower(kit,-128,782)
  windsock(kit,-262,786,-1.25)
  windsock(kit,214,786,-1.25)
}
function fuelFarm(kit){
  for(const [n,x] of [190,205,220].entries())fuelTank(kit,n+1,x,526)
  fuelTank(kit,4,235,526,4.2,7)
  pipeRack(kit,212,539.5,54,[-22,-7,8,23])
  // Trucks fill up under the roof at the end of the pipes.
  layers(kit).pave(234,254,533,552.3,ASPHALT,.258)
  kit.box(212,.242,526,64,.02,17,0x86827a,M.CONCRETE)
  // A low wall keeps what leaks from the tanks.
  for(const [x,z,w,d] of [[212,517.6,64,.4],[212,534.4,64,.4],[180,526,.4,17],[244,526,.4,17]])kit.box(x,.52,z,w,.6,d,0xa8a39a,M.CONCRETE)
}
function places(kit){
  for(const [name,x,z,kind] of [['Breakwater Field Terminal',56,576,'crowd'],['Control tower',-52,593,'tower'],
    ['Hangars',-228,612,'hangar'],['Fuel farm',212,530,'fuel'],['Ironside Cargo',196,592,'cargo'],['Airfield Fire Rescue',-100,594,'station'],['Apron',56,668,'apron']])kit.place(name,x,z,kind)
}

export function airport(kit){
  yards(kit)
  forecourt(kit)
  welcome(kit)
  garden(kit)
  gateGuard(kit,0,532,2.4)
  carPark(kit,68.1,155.9)
  fences(kit)
  lodgings(kit)
  terminal(kit)
  stands(kit)
  field(kit)
  fuelFarm(kit)
  for(const x of [-228,-179,-128,-68,-22,34,78,122,166,226,268])floodMast(kit,x,x<-140?618:619.4,0)
  places(kit)
  // Light aircraft use the western half of taxiway B, where no airliner comes.
  kit.city.flights={x:-380,z:LANES.find(a=>a.id==='B').at}
}
