import {vec,part,placed,rot,ID,TAU,MAT as M} from '../common.js'
import {layYards,CLEAR,COOLING,REACTORS,FUEL,DIESELS,PUMPS,VENT_AT,PAD,RING,GATE_X} from './power-ground.js'
import {coolingTower} from './power-cooling.js'
import {clad,skin,HALL,hallRoof,plainRoof,join} from './power-buildings.js'
import {reactorBuilding} from './reactor-building.js'
import {ventStack,fuelStore,pumpSet,dieselSet} from './reactor-works.js'
import {longFence,watchTower,siren,gateHouse,barrierArm,cask,waterTank,plantModel,drillTower,clarifier} from './reactor-site.js'
import {roofLamp} from './reactor-signs.js'
import {transformer,fireWall,yardRow,pylon} from './power-yard.js'
import {PYLONS,pylonYaw,STEPS,STEP_X,ENTRY,YARD} from './power-lines.js'
import {cladding,pale} from './power-models.js'
import {windTurbine,oilTank,pipeBridge,waterMain} from './power-machines.js'
import {cableDrum,crates,gasBottles,barrier,cabin,floodMast,solar,bollards,pipeStack,noticeBoard} from './power-props.js'

// Dynamo Flats, the nuclear power station in the north east. Two reactors under
// their domes make steam for the halls beside them. Pumps at the quay cool them,
// and what they give leaves through the switchyard and the line across the harbour.
//
//   quay, pumps | halls, two reactors, fuel store, diesels | three cooling towers
//               | (street)                                 |
//               | dry casks, water, visitors, fire brigade | switchyard
//   wind turbines stand on the north shore, solar tables along the water.
//
// The system of the station, power-plant.js, finds things by the `key` and the
// `role` of their definition: dome0 dome1 (role dome), pump0 pump1 (pump), fuel
// (fuel), diesel0 diesel1 (diesel), cooling0 to cooling2 (cooling), vent (stack).
const west=rot(0,-TAU/4)

// Several machines under one name and with one row in the list of the city.
// Member `a` of the third one is called a#2.
export function gather(name,key,role,category,list){
  const members=[]
  list.forEach((def,n)=>{
    const p=vec(def.x,0,def.z),q=rot(0,def.yaw??0),own=id=>id+'#'+n
    for(const m of def.members)members.push({...m,id:own(m.id),on:m.on.map(own),parts:placed(m.parts,p,q),
      hulls:m.hulls?.map(h=>({...h,p:h.p.clone().applyQuaternion(q).add(p),q:q.clone().multiply(h.q??ID)}))})
  })
  const x=members.reduce((sum,m)=>sum+m.parts[0].p.x,0)/members.length,z=members.reduce((sum,m)=>sum+m.parts[0].p.z,0)/members.length
  const back=vec(-x,0,-z)
  return {name,key,role,category,x,z,yaw:0,members:members.map(m=>({...m,parts:placed(m.parts,back),
    hulls:m.hulls?.map(h=>({...h,p:h.p.clone().add(back)}))}))}
}

// A red lamp on a roof, which turns in an alarm.
const warn=b=>{b.redLamp=true;b.crown.push(...roofLamp(b))}

const HALL_X=534
function powerBlock(kit){
  const light=skin(pale),glazed=skin(cladding,HALL),base=skin(0x9b9488)
  // The turbine hall is 98 m long: three buildings behind one front.
  STEPS.forEach((z,i)=>{
    const b=kit.tower(HALL_X,z,{nx:4,nz:6,levels:5,style:0})
    b.name='TURBINE HALL'
    b.place='Turbine hall'
    b.works='turbine'
    clad(b,[base,glazed,glazed,glazed,light],cladding)
    hallRoof(b)
    warn(b)
    if(i<2)join(b,STEPS[i+1]-z-b.d,skin(cladding))
    if(i===1)b.crown.push(...placed([part(0,0,-.12,25,2.7,.2,0x26343c,M.METAL),kit.sign('TURBINE HALL',0,0,.02,23,2.1,0xe9e4d6)],vec(b.x-b.w/2-.2,b.top-2.2,b.z),west))
  })
  REACTORS.forEach(([x,z],i)=>{
    kit.structure(reactorBuilding('Reactor '+(i+1),'dome'+i,x,z,i?5:0,kit.sign('REACTOR '+(i+1),0,0,0,14,2.5,0x39434a)))
    kit.structure({...dieselSet('Diesel '+(i+1),DIESELS[i][0],DIESELS[i][1],kit.sign('DIESEL '+(i+1),0,0,0,3.4,.6,0x39434a)),key:'diesel'+i})
    kit.structure({...pumpSet('Cooling pumps '+(i+1),PUMPS[i][0],PUMPS[i][1]),key:'pump'+i})
  })
  kit.structure(ventStack(...VENT_AT))
  kit.structure(fuelStore('Fuel store',...FUEL,kit.sign('FUEL STORE',0,0,0,8,1.4,0xe9e4d6)))
  const aux=kit.tower(625,-433,{nx:4,nz:5,levels:6,style:0})
  aux.name='AUXILIARY BUILDING'
  aux.place='Auxiliary building'
  clad(aux,[base,skin(0xb3b1a6),skin(0xb3b1a6,HALL),skin(0xb3b1a6),skin(0xb3b1a6,HALL),skin(0x47606f)],0xb3b1a6)
  plainRoof(aux,0x5d666a)
  warn(aux)
  const control=kit.tower(530,-358,{nx:5,nz:3,levels:3,style:0}),wall=skin(0xb9b7ac,HALL)
  control.name='CONTROL ROOM'
  control.place='Control building'
  control.works='control'
  clad(control,[skin(0x9b9488),wall,wall],0xb9b7ac)
  plainRoof(control,0x5d666a)
  warn(control)
  kit.structure(gather('Steam lines','steam','pipes','structure',REACTORS.map(([,z])=>pipeBridge('',554.3,z,18.6,9.4))
    .concat(COOLING.map(([x,z])=>waterMain(x-37.2,z)))))
  kit.structure(gather('Step-up transformers','steps','steps','machine',
    STEPS.map((z,i)=>transformer('',STEP_X,z,-TAU/4,i)).concat([-1,1].map(s=>fireWall(STEP_X,STEPS[1]+s*16.6,TAU/4)))))
}

function southYard(kit){
  const words=r=>placed([part(0,0,-.1,8.2,2.1,.14,0xe3e0d6,M.METAL),kit.sign('GAS OIL',0,0,0,7,1.5,0x3a3f42),...[-1,1].map(s=>part(s*3,0,-.5,.14,1.6,.8,0x4e595e,M.METAL))],vec(-r-.42,6.6,0),west)
  kit.structure(gather('Oil tanks','oil','tank','tank',[oilTank('',642,-306,7,10,0xd3cfc2,words(7)),oilTank('',642,-285,7,10,0xc9c4b5,words(7))]))
  kit.structure(gather('Water tanks','water','tank','tank',[waterTank(616,-357),waterTank(647,-388)]))
  kit.structure(gather('Clarifiers','clear','basin','structure',CLEAR.map(at=>clarifier(...at))))
  const shop=kit.tower(634,-222,{nx:4,nz:3,levels:2,style:0})
  shop.name='WORKSHOP'
  shop.place='Workshop'
  clad(shop,[skin(0x8d6b52),skin(0xa58468,HALL)],0xa58468)
  plainRoof(shop,0x5b4a3d)
  const brigade=kit.tower(552,-222,{nx:6,nz:3,levels:2,style:0})
  brigade.name='FIRE BRIGADE'
  brigade.place='Fire brigade'
  brigade.works='brigade'
  clad(brigade,[skin(0xa8392c),skin(0xd8d3c6,HALL)],0xa8392c)
  plainRoof(brigade,0x5d666a)
  warn(brigade)
  // Beside the house over the stairs, which stands on the same edge.
  brigade.crown.push(...placed([part(0,0,-.1,14.4,2,.16,0xa8392c,M.METAL),kit.sign('FIRE BRIGADE',0,0,0,12.8,1.5,0xf0ece0)],vec(brigade.x-7.6,brigade.top+2.1,brigade.z-brigade.d/2+.2),rot(0,Math.PI)))
  kit.structure({...drillTower(566,-192),name:'Drill tower',key:'drill',role:'drill',category:'structure'})
  const guests=kit.tower(541,-306,{nx:5,nz:3,levels:2,style:0,fronts:[0,3]})
  guests.name='VISITOR CENTRE'
  guests.place='Visitor centre'
  guests.works='visitors'
  clad(guests,[skin(0xdcd8cc,HALL),skin(0xdcd8cc,HALL)],0xdcd8cc)
  plainRoof(guests,0x5d666a)
  guests.crown.push(...placed([part(0,0,-.1,16,1.9,.16,0x2f4a55,M.METAL),kit.sign('VISITOR CENTRE',0,0,0,14.6,1.35,0xf0ece0)],vec(guests.x,guests.top+2.1,guests.z+guests.d/2-.1)))
  const house=kit.tower(475,-230,{nx:3,nz:4,levels:2,style:0})
  house.name='PUMP HOUSE'
  house.place='Pump house'
  house.works='pumps'
  clad(house,[skin(0x9b9488),skin(0x3f6b84,HALL)],0x3f6b84)
  plainRoof(house,0x5d666a)
  house.crown.push(...placed([part(0,0,-.1,12,1.7,.16,0x26343c,M.METAL),kit.sign('PUMP HOUSE',0,0,0,10.6,1.25,0xe9e4d6)],vec(house.x+house.w/2,house.top+2,house.z),rot(0,TAU/4)))
}

// Two fences around the reactors, open at two gates, and what watches over them.
function guard(kit){
  const {x0,x1,z0,z1}=RING,gap=3.4,gates=[{side:1,at:GATE_X,wide:2},{side:0,at:-433,wide:2}]
  const danger=[part(0,0,0,.9,.62,.03,0xe2b53a,M.METAL),kit.sign('RADIATION',0,.14,.024,.76,.17,0x1b1c1d),kit.sign('KEEP OUT',0,-.12,.024,.7,.15,0x1b1c1d)]
  longFence(kit,RING,gates,danger)
  longFence(kit,{x0:x0+gap,x1:x1-gap,z0:z0+gap,z1:z1-gap},gates)
  kit.structure(gather('Watch towers','watch','watch','structure',[watchTower(x0-3.4,z0+3,.8),watchTower(x1-7,z0+7,-.8),watchTower(x1-7,z1-7,-2.4),watchTower(x0+7,z1-7,2.4)]))
  gateHouse(kit,GATE_X+9.4,-341.2-10.4,Math.PI)
  for(const s of [-1,1])barrierArm(kit,GATE_X+s*4.9,-345,s>0?Math.PI:0,1.1)
  for(const [x,z,yaw] of [[566,-486,.4],[652,-420,1.8],[652.6,-262,.9],[489,-300,2.4]])siren(kit,x,z,yaw)
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)cask(kit,PAD.x-13.5+i*9,PAD.z-7.6+j*7.6,(i*5+j*3)%7)
  longFence(kit,{x0:PAD.x-PAD.w/2+1,x1:PAD.x+PAD.w/2-1,z0:PAD.z-PAD.d/2+1,z1:PAD.z+PAD.d/2-1},[{side:2,at:PAD.z,wide:2}],danger)
  plantModel(kit,534,-287,0)
}

function highVoltage(kit){
  const {x,rows,bays,bay}=YARD
  rows.forEach((z,i)=>kit.structure({...yardRow('Switchgear',x,z,{bays,bay,kind:i%2?'isolator':'breaker'}),key:'row'+i}))
  kit.structure({...yardRow('Line gantry',ENTRY.x,ENTRY.z,{bays:1,switches:false,yaw:TAU/4}),key:'entry'})
  kit.structure(gather('Transformers','bank','bank','machine',
    [-1.5,-.5,.5,1.5].map(i=>transformer('',x+i*bay,-211,0)).concat([-1,0,1].map(i=>fireWall(x+i*bay,-211)))))
  for(const [key,at] of Object.entries(PYLONS))kit.structure({...pylon('Pylon',at[0],at[1],pylonYaw(at),at[3]),key})
}

// Wind on the north shore, and sun along the water in front of the halls. No
// tree stands at the foot of a turbine.
const WIND=[544,736]
function windAndSun(kit){
  const {props}=kit.city,close=o=>o.kind==='tree'&&o.p.z<-508&&WIND.some(x=>Math.abs(o.p.x-x)<8)
  for(let i=props.length;i--;)if(close(props[i]))props.splice(i,1)
  WIND.forEach((x,i)=>kit.structure({...windTurbine('Wind turbine',x,-527,-.5+.12*i),key:'wind'+i}))
  for(let i=0;i<12;i++)for(const x of [474.4,482.6])solar(kit,x,-487+i*10)
  for(let i=0;i<14;i++){
    const x=521+i*18.6
    if(!WIND.some(w=>Math.abs(w-x)<8))kit.tree(x,i%2?-519:-530,.75+.4*kit.rng())
  }
}

function dress(kit){
  const danger=()=>[part(0,0,0,.9,.62,.03,0xe2b53a,M.METAL),kit.sign('DANGER',0,.14,.024,.72,.17,0x1b1c1d),kit.sign('HIGH VOLTAGE',0,-.12,.024,.78,.13,0x1b1c1d)]
  longFence(kit,{x0:684.8,x1:771.6,z0:-292.6,z1:-180.4},[{side:0,at:-226,wide:6},{side:0,at:-190,wide:6}],danger())
  longFence(kit,{x0:512.4,x1:546,z0:-489,z1:-384},[{side:1,at:530,wide:60},{side:2,at:-440,wide:120},{side:3,at:530,wide:60}],danger())
  const board=(x,z,yaw,...words)=>noticeBoard(kit,x,z,yaw,words.map((w,i)=>kit.sign(w,0,0,0,i?3.4:3.9,i?.3:.42,i?0x46545b:0x9c3a2a)))
  board(515,-346,-TAU/4-.3,'DYNAMO FLATS','HARD HATS ONLY','VISITORS TO THE GATE')
  board(514.6,-324,-TAU/4+.3,'COOLING WATER','RADIATION','NO SMOKING')
  board(682.6,-296,-TAU/4,'SWITCHYARD','HIGH VOLTAGE','KEEP OUT')
  board(682.4,-392,-TAU/4,'COOLING WATER','KEEP OUT')
  for(const [x,z,yaw,c] of [[690,-233.4,.2],[693.6,-233,1.1,0x9b4a35],[764,-190,-.4],[588,-196,.6],[592,-193,2],[549,-203,.4],[655,-470,.3,0x9b4a35]])cableDrum(kit,x,z,yaw,c)
  for(const [x,z,yaw] of [[652,-214,.3],[653,-218,1.7],[641,-381,.2],[491,-240,1.4],[760,-188,.2],[536,-184,.3],[540,-187,1.2]])crates(kit,x,z,yaw)
  for(const [x,z,yaw] of [[648.5,-215.5,0],[643,-411,.4]])gasBottles(kit,x,z,yaw)
  for(const [x,z,yaw] of [[655,-440,0],[656,-425,.1],[589,-216,1.57],[592.6,-216,1.57],[486.4,-222,1.5],[534,-199,.1],[534.4,-194.6,.06],[546,-184,1.5]])pipeStack(kit,x,z,yaw)
  for(let i=0;i<4;i++)barrier(kit,652.6,-312+i*9,TAU/4)
  for(const [x,z,yaw,c,l] of [[766,-226,-TAU/4,0x9aa79f,7.5],[690,-215,TAU/4,0x9aa79f,6],[588,-188,0,0xb5803f,6],[580,-188,0,0x6d8791,6],[474,-332,0,0xb5803f,6],...COOLING.map(([,z])=>[688,z+16,TAU/4,0x9aa79f,6])])cabin(kit,x,z,yaw,c,l)
  for(const [x,z,yaw] of [[559,-436,0],[559,-486,0],[644,-380,2.4],[572,-252,.8],[656,-262,-2],[688,-288,.8],[768,-184,-2.4],[688,-186,2.2],[489,-316,-1.8],[489,-224,-1.8],[584,-384,1.6]])floodMast(kit,x,z,yaw)
  bollards(kit,[-476,-443,-423,-390].map(z=>[545.6,z]))
  for(const x of [521,542])kit.tree(x,-346.6,.7+.3*kit.rng())
  for(let i=0;i<7;i++)kit.tree(773.6,-488+i*28,.75+.35*kit.rng())
  for(const [x,z] of [[684,-492],[684.6,-427],[685,-421],[684,-360],[685,-354],[612,-203],[621,-181],[655,-181],[658,-202],[628,-204]])kit.tree(x,z,.7+.4*kit.rng())
}

export function power(kit){
  layYards(kit)
  powerBlock(kit)
  for(const [i,[x,z]] of COOLING.entries())kit.structure({...coolingTower('Cooling tower',x,z),key:'cooling'+i})
  southYard(kit)
  guard(kit)
  highVoltage(kit)
  windAndSun(kit)
  dress(kit)
  for(const x of [531,537.4])kit.vehicle('patrol',x,-379,0)
  kit.place('Cooling towers',COOLING[1][0],COOLING[1][1])
  kit.place('Turbine hall',HALL_X,STEPS[1])
  kit.place('Switchyard',YARD.x,YARD.rows[1])
  kit.place('Cooling pumps',PUMPS[0][0],(PUMPS[0][1]+PUMPS[1][1])/2)
  kit.place('Reactors',REACTORS[0][0],(REACTORS[0][1]+REACTORS[1][1])/2)
}
