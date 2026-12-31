import {MAT as M} from '../common.js'
import {ASPHALT,RUNWAY,ground,layers,pad} from './airport-ground.js'
import {airliner,freighter,gateGuard,kite} from './airport-planes.js'
import {hall,jetBridge,wings} from './airport-terminal.js'
import {approachBar,blastFence,cargoShed,controlTower,fireStation,fuelTank,pipeRack,radarTower,windsock} from './airport-field.js'
import {dock,hangar,spareEngine} from './airport-hangars.js'
import {beltLoader,checkIn,cone,crashTender,floodMast,freight,fuelTruck,luggageTrain,powerCart,pusher,
  runwayBoard,seats,stairs,trolleys} from './airport-props.js'
import {SIDES,TEAL,quarter} from './airport-parts.js'
import {carPark,forecourt,fences,garden,lodgings,welcome} from './airport-streets.js'

// Breakwater Field, the airport across the south bridge. From north to south:
// the ring road, car parks and houses, the terminal road, the buildings with
// their stands, the taxiway, and the runway from x=-280 to 280 at z=740.
export const GATES=[{x:12,livery:'lark'},{x:56,livery:'bay'},{x:100,livery:'lark'}]
  .map(g=>({...g,z:644,span:35,nose:626,tail:662}))
export const STANDS=[{x:196,z:641,span:38,nose:661,tail:622},{x:256,z:644,span:35,nose:626,tail:662}]
export const APRON_BAYS=[[-262,632],[-214,632]],PADS=[[-116,642],[-84,642]]
const road={x0:-4,x1:172,z0:610.5,z1:617.5}
const south=Math.PI

function terminal(kit){
  hall(kit)
  wings(kit)
  for(const [n,g] of GATES.entries())jetBridge(kit,n+1,{x:g.x-11.5,z:612.6,wall:n===1?3.6:3},{x:g.x-3.75,z:g.z-10.9})
  // Under the vaults: desks in front, seats towards the windows of the apron.
  for(const n of [-2,-1,1,2])checkIn(kit,56+n*10,588,n+2)
  for(const u of [-24,-12,12,24])seats(kit,56+u,597.5,0)
  for(const u of [-6,6])seats(kit,56+u,597.5,0,0x9a3c22)
  trolleys(kit,37,584,quarter)
  trolleys(kit,75,584,quarter)
}
function stands(kit){
  for(const [n,{x,z,livery}] of GATES.entries()){
    airliner(kit,x,z,0,livery)
    // The first cart waits beside the low end of the belt.
    luggageTrain(kit,x+9.2,z+4.5,n*.1-.1,n===1?4:3)
    beltLoader(kit,x+4.6,z+7.8,-quarter)
    powerCart(kit,x+2.6,z-15.4,.2)
    for(const [u,v] of [[-19,4],[19,4],[-19,7],[19,7],[0,21]])cone(kit,x+u,z+v)
  }
  pusher(kit,GATES[1].x,617.4,0)
  pusher(kit,150,628,2.6)
  freighter(kit,STANDS[0].x,STANDS[0].z,south)
  airliner(kit,STANDS[1].x,STANDS[1].z,0,'bay')
  stairs(kit,STANDS[1].x-4.3,STANDS[1].z-10.9,-quarter)
  fuelTruck(kit,STANDS[1].x+14.5,STANDS[1].z-7,.12,1)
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
  crashTender(kit,-106.4,608,south,1)
  crashTender(kit,-93.6,608,south,2)
  for(const [x,z] of PADS)pad(kit,x,z)
  radarTower(kit,-128,782)
  windsock(kit,-196,772,-1.25)
  windsock(kit,214,772,-1.25)
  blastFence(kit,-289,640,quarter)
  blastFence(kit,120,676.5,Math.PI,3)
  for(const [x,n] of [[-330,3],[-362,2],[330,3],[362,2]])approachBar(kit,x,740,n)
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
  for(const [name,x,z,kind] of [['Breakwater Field Terminal',56,576,'crowd'],['Control tower',-52,593,'tower'],['Runway 09',-272,740,'runway'],['Runway 27',272,740,'runway'],
    ['Hangars',-238,612,'hangar'],['Fuel farm',212,530,'fuel'],['Ironside Cargo',196,592,'cargo'],['Airfield Fire Rescue',-100,594,'station'],['Apron',56,668,'apron']])kit.place(name,x,z,kind)
}

export function airport(kit){
  ground(kit,{gates:GATES,stands:STANDS,road})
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
  for(const x of [-238,-182,-128,-68,-22,34,78,122,166,226,280])floodMast(kit,x,x<-140?618:619.4,0)
  for(const [x,wide] of [[-262,10],[-86,9],[88,9],[262,10]])for(const s of SIDES)runwayBoard(kit,x+s*(wide+3),708,0)
  places(kit)
  kit.city.flights={x:0,z:RUNWAY.z}
}
