import {vec,part,placed,rot,ID,TAU,MAT as M} from '../common.js'
import {layYards,COOLING,HEAP_X,STACKER_X,CRANE_X} from './power-ground.js'
import {coolingTower,chimney} from './power-cooling.js'
import {clad,skin,HALL,hallRoof,boilerRoof,plainRoof,join} from './power-buildings.js'
import {transformer,fireWall,yardRow,pylon} from './power-yard.js'
import {PYLONS,pylonYaw,STEPS,STEP_X,ENTRY,YARD} from './power-lines.js'
import {pierBelt,boilerBelt,yardBelt,coalHeap,stacker,unloader,barge,cladding,pale} from './power-coal.js'
import {windTurbine,gasTurbine,oilTank,ashSilos,dustFilter,pipeBridge,waterMain} from './power-machines.js'
import {fenceRound,cableDrum,crates,gasBottles,barrier,cabin,floodMast,solar,bollards,pipeStack,noticeBoard} from './power-props.js'

// Dynamo Flats, the power station in the north east. Coal comes over the quay
// at the water, burns in the two boilers in the middle, and leaves as current
// through the switchyard and the line across the harbour.
//
//   quay | halls, boilers, chimneys | three cooling towers
//        | (street)                 |
//        | coal, gas, workshop      | switchyard
//   wind turbines stand on the north shore, solar tables along the water.
//
// The system of the station, power-plant.js, finds things by the `key` and the
// `role` of their definition.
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

const BOILERS=[-458,-408],BOILER_X=570,FILTER_X=597,CHIMNEY_X=622.5,HALL_X=534
function powerBlock(kit){
  const steelBlue=skin(cladding),light=skin(pale),glazed=skin(cladding,HALL),base=skin(0x9b9488)
  // The turbine hall is 98 m long: three buildings behind one front.
  STEPS.forEach((z,i)=>{
    const b=kit.tower(HALL_X,z,{nx:4,nz:6,levels:5,style:0})
    b.name='TURBINE HALL'
    b.place='Turbine hall'
    clad(b,[base,glazed,glazed,glazed,light],cladding)
    hallRoof(b)
    if(i<2)join(b,STEPS[i+1]-z-b.d,skin(cladding))
    if(i===1)b.crown.push(...placed([part(0,0,-.12,25,2.7,.2,0x26343c,M.METAL),kit.sign('TURBINE HALL',0,0,.02,23,2.1,0xe9e4d6)],vec(b.x-b.w/2-.2,b.top-2.2,b.z),west))
  })
  BOILERS.forEach((z,i)=>{
    const b=kit.tower(BOILER_X,z,{nx:5,nz:5,levels:9,style:0}),band=skin(0x47606f)
    b.name='BOILER HOUSE'
    b.place='Boiler house '+(i+1)
    clad(b,[base,steelBlue,steelBlue,steelBlue,steelBlue,steelBlue,steelBlue,band,light],cladding)
    boilerRoof(b,kit.sign(i?'FLATS':'DYNAMO',0,0,0,i?18.5:22,4.3,0xffc46a))
    kit.structure(dustFilter('Dust filter',FILTER_X,z,CHIMNEY_X-FILTER_X-3.2))
    kit.structure({...chimney('Chimney',CHIMNEY_X,z),key:'chimney'+i})
  })
  const control=kit.tower(530,-358,{nx:5,nz:3,levels:3,style:0}),wall=skin(0xb9b7ac,HALL)
  control.name='CONTROL ROOM'
  control.place='Control building'
  clad(control,[skin(0x9b9488),wall,wall],0xb9b7ac)
  plainRoof(control,0x5d666a)
  kit.structure(gather('Steam lines','steam','pipes','structure',BOILERS.map(z=>pipeBridge('',550.7,z,11.6,9.4))
    .concat(COOLING.map(([x,z])=>waterMain(x-37.2,z)))))
  kit.structure(ashSilos(640,-363,3))
  kit.structure(gather('Step-up transformers','steps','steps','machine',
    STEPS.map((z,i)=>transformer('',STEP_X,z,-TAU/4,i)).concat([-1,1].map(s=>fireWall(STEP_X,STEPS[1]+s*16.6,TAU/4)))))
}

function coalAndGas(kit){
  kit.structure({...pierBelt(485,STACKER_X,-300,-212),key:'pierBelt'})
  kit.structure({...boilerBelt(BOILER_X,[-234,-262,-290,-319,-352,-376,-394.6],4.4,32.5,[vec(STACKER_X+3,9.2,-212),vec(BOILER_X-3.7,9.4,-230.6)]),key:'boilerBelt'})
  kit.structure({name:'Yard conveyor',category:'structure',role:'conveyor',x:0,z:0,yaw:0,members:yardBelt(STACKER_X,-320,-216,5)})
  kit.structure(coalHeap(HEAP_X,-270,3))
  kit.structure(stacker(STACKER_X,-262))
  kit.structure(unloader(CRANE_X,-268))
  kit.structure(barge(-268))
  kit.structure(gasTurbine('Gas turbine',608,-306,0))
  kit.structure(gasTurbine('Gas turbine',608,-284,0))
  const words=r=>placed([part(0,0,-.1,8.2,2.1,.14,0xe3e0d6,M.METAL),kit.sign('GAS OIL',0,0,0,7,1.5,0x3a3f42),...[-1,1].map(s=>part(s*3,0,-.5,.14,1.6,.8,0x4e595e,M.METAL))],vec(-r-.42,6.6,0),west)
  kit.structure(gather('Oil tanks','oil','tank','tank',[oilTank('',642,-306,7,10,0xd3cfc2,words(7)),oilTank('',642,-285,7,10,0xc9c4b5,words(7))]))
  const shop=kit.tower(634,-222,{nx:4,nz:3,levels:2,style:0})
  shop.name='WORKSHOP'
  shop.place='Workshop'
  clad(shop,[skin(0x8d6b52),skin(0xa58468,HALL)],0xa58468)
  plainRoof(shop,0x5b4a3d)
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
const WIND=[544,640,736]
function windAndSun(kit){
  const {props}=kit.city,close=o=>o.kind==='tree'&&o.p.z<-508&&WIND.some(x=>Math.abs(o.p.x-x)<8)
  for(let i=props.length;i--;)if(close(props[i]))props.splice(i,1)
  WIND.forEach((x,i)=>kit.structure({...windTurbine('Wind turbine',x,-527,-.5+.12*i),key:'wind'+i}))
  for(let i=0;i<15;i++)for(const x of [474.4,482.6])solar(kit,x,-489+i*9.4)
  for(let i=0;i<14;i++){
    const x=521+i*18.6
    if(!WIND.some(w=>Math.abs(w-x)<8))kit.tree(x,i%2?-519:-530,.75+.4*kit.rng())
  }
}

function dress(kit){
  const danger=()=>[part(0,0,0,.9,.62,.03,0xe2b53a,M.METAL),kit.sign('DANGER',0,.14,.024,.72,.17,0x1b1c1d),kit.sign('HIGH VOLTAGE',0,-.12,.024,.78,.13,0x1b1c1d)]
  fenceRound(kit,{x0:684.8,x1:771.6,z0:-292.6,z1:-180.4},[{side:0,at:-226,wide:9},{side:0,at:-190,wide:8}],danger())
  fenceRound(kit,{x0:512.4,x1:546,z0:-489,z1:-384},[{side:1,at:530,wide:60},{side:2,at:-440,wide:120},{side:3,at:530,wide:60}],danger())
  const board=(x,z,yaw,...words)=>noticeBoard(kit,x,z,yaw,words.map((w,i)=>kit.sign(w,0,0,0,i?3.4:3.9,i?.3:.42,i?0x46545b:0x9c3a2a)))
  board(515,-346,-TAU/4-.3,'DYNAMO FLATS','HARD HATS ONLY','VISITORS TO THE GATE')
  board(514.6,-324,-TAU/4+.3,'COAL PIER','KEEP CLEAR OF THE CRANE','NO SMOKING')
  board(682.6,-296,-TAU/4,'SWITCHYARD','HIGH VOLTAGE','KEEP OUT')
  board(682.4,-392,-TAU/4,'COOLING WATER','KEEP OUT')
  for(const [x,z,yaw,c] of [[690,-233.4,.2],[693.6,-233,1.1,0x9b4a35],[764,-190,-.4],[588,-196,.6],[592,-193,2],[549,-206,.4],[552.6,-204.4,1.7,0x9b4a35],[546,-202,2.6],[655,-470,.3,0x9b4a35],[655,-466.6,1.2]])cableDrum(kit,x,z,yaw,c)
  for(const [x,z,yaw] of [[652,-214,.3],[653,-218,1.7],[626,-392,.2],[610,-376,1.5],[560,-386,.1],[478,-222,.4],[491,-240,1.4],[760,-188,.2],[536,-184,.3],[540,-187,1.2]])crates(kit,x,z,yaw)
  for(const [x,z,yaw] of [[648.5,-215.5,0],[619,-392.5,.4],[626,-446,1.6]])gasBottles(kit,x,z,yaw)
  for(const [x,z,yaw] of [[655,-440,0],[656,-425,.1],[589,-216,1.57],[592.6,-216,1.57],[486.4,-222,1.5],[534,-199,.1],[534.4,-194.6,.06],[546,-184,1.5]])pipeStack(kit,x,z,yaw)
  for(let i=0;i<10;i++)barrier(kit,597+i*3.3,-326.9,0)
  for(let i=0;i<5;i++)barrier(kit,652.6,-314+i*8.4,TAU/4)
  for(const [x,z,yaw,c,l] of [[766,-226,-TAU/4,0x9aa79f,7.5],[690,-215,TAU/4,0x9aa79f,6],[588,-188,0,0xb5803f,6],[580,-188,0,0x6d8791,6],[474,-332,0,0xb5803f,6],[655,-484,-TAU/4,0x6d8791,6],...COOLING.map(([,z])=>[688,z+16,TAU/4,0x9aa79f,6])])cabin(kit,x,z,yaw,c,l)
  for(const [x,z,yaw] of [[559,-436,0],[559,-486,0],[644,-380,2.4],[572,-252,.8],[656,-262,-2],[688,-288,.8],[768,-184,-2.4],[688,-186,2.2],[489,-316,-1.8],[489,-224,-1.8],[584,-384,1.6]])floodMast(kit,x,z,yaw)
  bollards(kit,[-476,-452,-443,-423,-403,-390].flatMap(z=>[[545.6,z],[556,z+3]]).concat([[601,-312],[601,-300],[601,-290],[601,-278],[622,-312],[622,-300],[622,-290],[622,-278]]))
  for(let i=0;i<7;i++)kit.tree(521+i*21,-346.6,.7+.3*kit.rng())
  for(let i=0;i<9;i++)kit.tree(773.6,-488+i*21,.75+.35*kit.rng())
  for(const [x,z] of [[684,-492],[684.6,-427],[685,-421],[684,-360],[685,-354],[612,-203],[621,-181],[655,-181],[658,-202],[628,-204]])kit.tree(x,z,.7+.4*kit.rng())
}

export function power(kit){
  layYards(kit)
  powerBlock(kit)
  for(const [i,[x,z]] of COOLING.entries())kit.structure({...coolingTower('Cooling tower',x,z),key:'cooling'+i})
  coalAndGas(kit)
  highVoltage(kit)
  windAndSun(kit)
  dress(kit)
  for(const [kind,x,z,yaw] of [['truck',524,-372,0],['truck',612,-252,0],['truck',620.4,-252,0],['patrol',531,-379,0],['patrol',537.4,-379,0]])kit.vehicle(kind,x,z,yaw)
  kit.place('Cooling towers',COOLING[1][0],COOLING[1][1])
  kit.place('Turbine hall',HALL_X,STEPS[1])
  kit.place('Switchyard',YARD.x,YARD.rows[1])
  kit.place('Coal pier',CRANE_X,-268)
}
