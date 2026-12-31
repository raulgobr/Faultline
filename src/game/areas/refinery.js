import {vec} from '../common.js'
import {paint,QUARTER,moved} from './refinery-parts.js'
import {CELLS,FARM,SPHERES,COLUMNS,FLARE_AT,middle,reachOf} from './refinery-plan.js'
import {storageTank,sphere,bullets,gasHolder} from './refinery-tanks.js'
import {column,heater,chimney,flare,coolers,pipeRack} from './refinery-process.js'
import {catCracker} from './refinery-cracker.js'
import {lorryRack,wagon,waterTower} from './refinery-yard.js'
import {jetty,coaster} from './refinery-jetty.js'
import {pavings,bund} from './refinery-ground.js'
import {furnish} from './refinery-props.js'

// Cinder Point, the refinery in the south west. Two streets cut it into four
// lots: the gate with the offices in the north west, the process units in the
// north east, the gas works in the south west, the tank farm in the south east.
// The jetties and the flare stand on the quay. Pipe racks tie it all together,
// and refinery-fire.js carries a fire from one vessel to the next.
const add=(kit,name,category,x,z,members,yaw=0)=>kit.structure({name,category,x,z,yaw,members})

export function refinery(kit){
  pavings(kit)
  tankFarm(kit)
  processUnits(kit)
  gasWorks(kit)
  quay(kit)
  racks(kit)
  buildings(kit)
  furnish(kit)
  kit.place('Cinder Point',-672,336,'refinery')
  kit.place('Tank farm',-588,420,'fuel')
  kit.place('Gas works',-728,410,'fuel')
  kit.place('Distillation columns',-613,228,'works')
  kit.place('Tidefuel jetty',-430,445,'jetty')
  kit.place('The flare',...FLARE_AT,'landmark')
}

function tankFarm(kit){
  let seed=0
  for(const [i,j,tanks] of FARM){
    const cx=middle(CELLS.x[i]),cz=middle(CELLS.z[j])
    bund(kit,CELLS.x[i],CELLS.z[j],tanks.map(([x,z,{d}])=>[cx+x,cz+z,d]))
    const members=tanks.flatMap(([x,z,tank],k)=>moved(storageTank({fuel:reachOf(tank.d),...tank,seed:++seed}),x,z,tanks.length>1?'t'+k:''))
    add(kit,tanks.length>1?'Tanks '+tanks[0][2].name.slice(-2)+' to '+tanks.at(-1)[2].name.slice(-2):'Tank '+tanks[0][2].name.slice(-2),'tankfarm',cx,cz,members)
  }
}

function processUnits(kit){
  for(const [x,z,column_] of COLUMNS)add(kit,'Distillation column','structure',x,z,column({...column_,fuel:Math.round(7+column_.d*1.1)}))
  add(kit,'Cat cracker','structure',-556,290,catCracker())
  add(kit,'Crude oil heaters','structure',-626,202,[...moved(heater({fuel:0}),-19,0,'a'),...moved(heater(),0,0,'b'),...moved(heater({fuel:0,stack:14}),19,0,'c')])
  add(kit,'North chimney','structure',-590,196,chimney({h:66}))
  add(kit,'South chimney','structure',-574,196,chimney({h:60,d:5.8}))
  add(kit,'Cooling units','structure',-636,306,coolers({cells:5}))
  // Small tanks for one day's work, beside the cat cracker.
  add(kit,'Day tanks','tankfarm',-526,296,[0,1,2].flatMap(k=>moved(storageTank({d:9,h:11+k,roof:'cone',fuel:9,seed:40+k,color:k%2?paint.cream:paint.white}),0,(k-1)*14,'d'+k)))
}

function gasWorks(kit){
  for(const [i,[x,z,d]] of SPHERES.entries())add(kit,'Gas sphere '+(i+1),'tankfarm',x,z,sphere({d,name:'LIQUID GAS',fuel:Math.round(d*1.25)}),i*.4)
  add(kit,'Gasholder','tankfarm',-743,423,gasHolder({}))
  add(kit,'Gas bullets','tankfarm',-700.5,412,bullets({}))
  // Two sidings under one loading rack.
  const wagons=[[0,-19,-3.2],[1,-6,-3.2],[2,7.2,-3.2],[3,-12.5,3.2],[4,.8,3.2]].map(([i,x,z])=>wagon(i,x,z))
  add(kit,'Rail loading rack','structure',-722,479,[...lorryRack({bays:4,pitch:9}),...wagons])
}

function quay(kit){
  // The launch of the harbour passes east of x -427 as far south as z 300, so the
  // ship lies at the other jetty.
  add(kit,'Jetty 1','structure',-462,252,jetty({name:'JETTY 1',out:15,arms:2,stowed:true}))
  add(kit,'Jetty 2','structure',-462,445,jetty({name:'JETTY 2'}))
  add(kit,'Coaster','structure',-417.6,447,coaster())
  add(kit,'Flare','structure',...FLARE_AT,flare())
  add(kit,'Water tower','structure',-692,266,waterTower())
}

// The racks keep their feet out of the streets and off the lanes of the yard.
function racks(kit){
  const street=line=>[line*56-8.4,line*56+8.4]
  // From the loading rack for lorries past the columns to the first jetty.
  const west=street(-12),east=street(-9),south=street(6),shift=(at,o)=>at.map(v=>v-o)
  add(kit,'Pipe rack west','structure',-645,252,pipeRack({from:-57,to:36,skip:[shift(west,-645)],bent:10}))
  add(kit,'Pipe rack east','structure',-537,252,pipeRack({from:-72,to:72,skip:[shift(east,-537)],bent:10}))
  // Between the bunds. Local x points north here.
  const north=z=>375-z
  const lamp=kit.city.props.find(o=>o.kind==='lamp'&&Math.abs(o.p.x+606.5)<4&&Math.abs(o.p.z-336)<9)
  // The street lamp at this crossing would stand between the pipes.
  if(lamp)lamp.p.x-=6
  add(kit,'Pipe rack south','structure',-606.5,375,pipeRack({from:north(441),to:north(256),skip:[[north(south[1]),north(south[0])]],bent:10}),QUARTER)
  add(kit,'Gas main','structure',-660,445,pipeRack({from:-29,to:50,skip:[shift(west,-660)],bent:10,high:false}))
  add(kit,'Oil main','structure',-540,445,pipeRack({from:-62,to:75,skip:[shift(east,-540)],bent:10,high:false}))
}

function buildings(kit){
  const tidefuel={name:'TIDEFUEL',color:paint.teal,tint:0x2f5d60}
  kit.tower(-751,196,{nx:6,nz:3,levels:4,style:0,site:{...tidefuel,name:'CINDER POINT',kind:'office'}})
  kit.tower(-706,196,{nx:5,nz:3,levels:2,style:2,site:{name:'WORKS FIRE BRIGADE',kind:'office',color:paint.red,tint:0xa8432f}})
  const house=(x,z,nx,nz,levels,style,name,color=paint.teal,tint=0x5d6a6c)=>kit.tower(x,z,{nx,nz,levels,style,site:{name,kind:'office',color,tint}})
  house(-759,236,4,3,2,3,'CONTROL ROOM')
  house(-756.5,309,5,4,2,5,'WORKSHOP',paint.blue,0x6f3b2c)
  house(-759,268,4,3,3,2,'LABORATORY')
  house(-543,203,5,4,5,3,'FURNACE HALL',paint.rust,0x7b6a5c)
  house(-535,234,5,2,2,5,'COMPRESSORS',paint.blue,0x5b5f5c)
  house(-743,459,6,3,3,5,'RETORT HOUSE',paint.rust,0x6f3b2c)
  house(-481,385,3,5,2,2,'PUMP HOUSE')
  kit.tower(-481,300,{nx:3,nz:4,levels:3,style:2,site:{...tidefuel,kind:'office'}})
  lorryPark(kit)
}

// Lorries wait at the loading rack, staff cars in front of the office. They are
// cars like all others, see traffic.js.
function lorryPark(kit){
  add(kit,'Lorry loading rack','structure',-713,291,lorryRack({}))
  const customers=[]
  for(const [x,side] of [[-708,-1],[-720,-1],[-706,1],[-718.4,1]])customers.push({p:vec(x,.22,291+side*3.3),turn:QUARTER,kind:'tanker'})
  customers.push({p:vec(-690.5,.22,316),turn:QUARTER,kind:'tanker'})
  for(const [i,x] of [-728,-721.6,-715.2,-705.6,-699.2].entries())customers.push({p:vec(x,.22,226),turn:i%2?Math.PI:0,kind:i===3?'suv':null})
  ;(kit.city.yards??=[]).push({area:kit.area.id,customers})
}
