import {vec,rot,part,TAU,ID,MAT as M} from '../common.js'
import {groundAt} from '../world.js'
import {Plot,homestead} from './hills-plots.js'
import {FLOOR,TIN,CONCRETE,WHITE,panel} from './goldfield-parts.js'
import {greatBarn,hayBarn,machineShed,cowShed,lightHouse} from './goldfield-barns.js'
import {bin,elevator,dryer,tallSilo,digester,pit,RING,LID} from './goldfield-silos.js'
import {greenhouse} from './goldfield-glass.js'
import {windPump,mill,waterTower,clamp,irrigator} from './goldfield-works.js'
import {GRAVEL,MEADOW,SOIL,surface,gravel,track,verge,paddock,fence,gate,machine,trough,hens,stack,roundBales,orchard,pumpkins,petrolPump,board,poles,put} from './goldfield-yards.js'

// Goldfield, the farm country between Fernhill and the dam: an old farm with its red
// barn, a dairy, a grain store with a mill, a nursery under glass and a few houses on
// Harvest Road. Four lots, each a function; the fields around are outside the lattice.
const quarter=TAU/4
const at=(kit,x,z,def,yaw=0,y=FLOOR)=>kit.structure({...def,x,y,z,yaw})

export function goldfield(kit){
  verges(kit)
  oldFarm(kit)
  dairy(kit)
  store(kit)
  nursery(kit)
  hamlet(kit)
  outside(kit)
  parked(kit)
}

// Cars of the city, to be driven, dented and blown up like all others: the lorry that is
// being loaded at the straw stack, a tipper on the weighbridge, customers at the shop.
const CARS=[['suv',692,-1046,2.2],['straw',726.5,-1065.6,quarter],['tipper',684,-983,0,.35],['van',799,-988,quarter],['hatch',816,-995,-1.3]]
function parked(kit){
  const customers=CARS.map(([kind,x,z,turn,y=.3])=>({p:vec(x,y,z),turn,kind}))
  ;(kit.city.yards??=[]).push({area:kit.area.id,customers})
}

// Grass up to the roads, gravel where a drive leaves them. It covers the whole pavement and
// ends on the yards behind it, or a dark groove would run along between them.
const VERGE=2.74
function verges(kit){
  const lots=[
    {x0:623.5,x1:776.5,z0:-1168.5,z1:-1015.5,n:[],s:[[704,714]],w:[[-1056,-1050]],e:[[-1046,-1040]]},
    {x0:791.5,x1:944.5,z0:-1168.5,z1:-1015.5,n:[],s:[[846,858],[902,908]],w:[[-1056,-1048]],e:[[-1062,-1054]]},
    {x0:623.5,x1:776.5,z0:-1000.5,z1:-903.5,n:[[676,690],[738,750]],s:[],w:[[-930,-924]],e:[[-952,-944]]},
    {x0:791.5,x1:944.5,z0:-1000.5,z1:-903.5,n:[[796,824]],s:[],w:[],e:[[-974,-966]]}
  ]
  for(const {x0,x1,z0,z1,n,s,w,e} of lots){
    verge(kit,{z:z0+VERGE,from:x0,to:x1,drives:n})
    verge(kit,{z:z1-VERGE,from:x0,to:x1,drives:s})
    verge(kit,{x:x0+VERGE,from:z0+4.78,to:z1-4.78,drives:w})
    verge(kit,{x:x1-VERGE,from:z0+4.78,to:z1-4.78,drives:e})
  }
  for(const [a,b] of [[-1168.5,-1015.5],[-1000.5,-903.5]]){verge(kit,{x:601.9,wide:11.8,from:a,to:b});verge(kit,{x:966.1,wide:11.8,from:a,to:b})}
  for(const [a,b] of [[623.5,776.5],[791.5,944.5]]){verge(kit,{z:-1190.2,wide:11.8,from:a,to:b,drives:a>700?[[836,844]]:[]});verge(kit,{z:-881.8,wide:11.8,from:a,to:b})}
}

// ---- lot A: the old farm ----
function oldFarm(kit){
  gravel(kit,712,-1046,70,46)
  track(kit,709,-1023,709,-1012,{ruts:false,wide:9,color:GRAVEL})
  at(kit,700,-1085,greatBarn({name:'Red barn',L:30}))
  at(kit,714,-1088,{name:'Stave silo',category:'structure',members:tallSilo('s',0,0,{d:6,rings:5,words:[part(0,0,0,.1,.1,.1,CONCRETE,M.CONCRETE)]})})
  at(kit,714,-1078,{name:'Stave silo',category:'structure',members:tallSilo('s',0,0,{d:6,rings:3})})
  at(kit,752,-1060,machineShed({bays:4}),-quarter)
  at(kit,748,-1112,hayBarn({bays:4}))
  homestead(new Plot(kit,654,-1015.5,0,44,46),{form:'farmhouse',color:'white',mirror:0,u:-2,back:14,shed:0x8c4a38})
  at(kit,684,-1056,windPump())
  trough(kit,687.4,-1058,.2)
  orchard(kit,632,-1160,6,5,10,10)
  paddock(kit,700,-1162,771,-1130,{gates:[['s',712]]})
  trough(kit,716,-1133.4)
  kit.place('PADDOCK',735,-1146,'paddock')
  paddock(kit,628,-1096,662,-1068,{kind:'wire',gates:[['e',-1080]]})
  hens(kit,640,-1090,.3)
  hens(kit,651,-1091,-.2,0x5f7a6a)
  kit.place('HEN YARD',645,-1080,'henyard')
  stack(kit,727,-1069,0,[3,2,1])
  roundBales(kit,[[735,-1096,.1],[735,-1098,.1],[735,-1100.2,0],[735,-1098.6,.6],[668,-1106,1.1],[676,-1104,.4]])
  board(kit,'GOLDFIELD FARMS',724,-1022.6,0,{w:6.4})
  kit.tree(672,-1034,1.25,'oak')
  kit.tree(730,-1030,1.1,'linden')
  kit.vehicle('tractor',719,-1044,2.5)
  machine(kit,'plough',728,-1040,.5,0x2f5f8a)
  machine(kit,'trailer',738,-1046,1.35,0x4f6f4a)
  machine(kit,'sprayer',751.6,-1069,-quarter,0xb5402e)
}

// ---- lot B: the dairy ----
function dairy(kit){
  gravel(kit,864,-1080,112,38,CONCRETE)
  gravel(kit,852,-1041,14,42)
  gravel(kit,905,-1041,8,42)
  at(kit,868,-1080,cowShed())
  const front=[part(-3,1.15,.14,2.2,2.3,.12,0x5b6b70,M.LOUVER),part(2.5,1.7,.16,1.05,1.2,.12,0x6f8791,M.GLASS,ID,'hillCasement'),part(4.6,1.1,.16,1.05,2.15,.14,WHITE,M.PLAIN,ID,'hillBackDoor')]
  at(kit,819,-1072,lightHouse({name:'Milking parlour',W:14,D:12,h:3.6,rise:1.7,tin:0x4f6f8a,front,sign:[Object.assign(kit.sign('DAIRY',0,4.35,5.05,4.4,1,0xf3efe2),{cosmetic:true})]}))
  // Milk waits in two upright tanks at the gable.
  for(const dz of [-3,2.2])at(kit,809,-1072+dz,{name:'Milk tank',category:'structure',members:[{id:'tank',mass:9,hp:90,on:[],joint:.6,burst:'water',hulls:[{p:vec(0,3.2,0),s:vec(3,6,3),q:ID,round:true}],
    parts:[part(0,3.4,0,3,5.4,3,0xdfe3e4,M.METAL,ID,'barrel'),part(0,6.2,0,3,1.2,3,0xdfe3e4,M.METAL,ID,'orb'),part(0,.5,0,2.4,.9,2.4,0x7e8588,M.METAL,ID,'barrel'),part(0,1.2,1.55,.7,.8,.2,0x7e8588,M.METAL)]}]})
  at(kit,874,-1040,clamp(),0)
  at(kit,925,-1038,{name:'Slurry tank',category:'structure',members:pit('p',0,0,{d:20})})
  for(const [i,z] of [-1088,-1112].entries())at(kit,925,z,{name:'Biogas plant',category:'structure',role:'gas',members:digester('g'+i,0,0,{color:i?0x5a6f7a:0x4f6f5a})})
  // The engine that burns the gas stands in a container and feeds the grid.
  at(kit,910,-1100,{name:'Gas engine',category:'structure',role:'engine',members:[{id:'box',mass:9,hp:110,on:[],joint:.4,fuel:8,hulls:[{p:vec(0,1.45,0),s:vec(2.5,2.9,6.1),q:ID}],
    parts:[part(0,1.45,0,2.5,2.9,6.1,0x5f7a6a,M.LOUVER),part(.6,3.9,-2,.34,2.2,.34,0x7e8588,M.METAL,ID,'drum'),part(-.5,3.1,1.2,1.5,.5,1.9,0x7e8588,M.VENT)]}]})
  paddock(kit,797,-1163,898,-1106,{kind:'wire',gates:[['s',852],['w',-1130]]})
  trough(kit,846,-1110)
  trough(kit,820,-1112,.1)
  roundBales(kit,[[866,-1121,0],[830,-1140,.7]])
  kit.place('PASTURE',845,-1136,'pasture')
  homestead(new Plot(kit,818,-1015.5,0,42,40),{form:'colonial',color:'cream',mirror:1,u:0,back:11,shed:0x7b8f86,fence:'hedge'})
  board(kit,'DAIRY',842,-1022.4,0,{w:3.4})
  kit.tree(836,-1032,1.1,'oak')
  stack(kit,893,-1060,0,[2,1])
  kit.vehicle('tractor',884,-1056,-1.2)
  machine(kit,'trailer',862,-1054,quarter,0x9a3a2a)
}

// ---- lot C: the grain store and the mill ----
const BINS=[[-11,-8],[0,-8],[11,-8],[-11,8],[0,8],[11,8]]
function store(kit){
  gravel(kit,712,-957,78,74)
  track(kit,683,-990,683,-1003,{ruts:false,wide:12,color:GRAVEL})
  const members=[],lid=4*RING+LID-.2
  BINS.forEach(([x,z],i)=>{members.push(...bin('b'+i,x,z))})
  members.push(...elevator('leg',5.5,0,24,BINS.map(([x,z],i)=>['b'+i+'lid',x,lid,z])),dryer('dry',-7,0,quarter))
  at(kit,708,-957,{name:'Grain store',category:'structure',role:'grain',members})
  // Painted on a round wall: three short pieces follow it, one long one would cut into it.
  const words=[-1,1].flatMap(s=>['GOL','DFI','ELD'].map((text,k)=>{
    const a=s*quarter+(k-1)*.56
    return Object.assign(kit.sign(text,Math.sin(a)*4.08,27.6,Math.cos(a)*4.08,2.25,1.7,0x5d4a30,rot(0,a)),{cosmetic:true})
  }))
  at(kit,744,-962,{name:'Grain silo',category:'structure',role:'grain',members:tallSilo('t',0,0,{d:8,rings:8,words})})
  at(kit,744,-950,{name:'Grain silo',category:'structure',role:'grain',members:tallSilo('t',0,0,{d:8,rings:6})})
  kit.vehicle('combine',684,-937,quarter)
  machine(kit,'trailer',716,-934,1.2,0x2f5f8a)
  // Weighbridge with its office.
  kit.box(684,.3,-983,3.4,.1,16,0x6d7275,M.METAL)
  at(kit,691,-985,lightHouse({name:'Weigh house',W:6,D:4.4,h:2.8,rise:.9,tin:0x5d6468,front:[part(-1.4,1.1,.16,1.05,2.15,.14,WHITE,M.PLAIN,ID,'hillBackDoor')]}),-quarter)
  board(kit,'GRAIN',668,-994,TAU/2,{w:3.6})
  // The mill at its race.
  const race=627
  for(const s of [-1,1]){
    kit.box(race+s*1.35,.42,-952,.44,.54,96,0x8f897b,M.CONCRETE)
    kit.box(race+s*1.35,.72,-952,.56,.1,96,0xa39c8c,M.CONCRETE)
    for(let i=0;i<32;i++)kit.fixed(part(race+s*1.6,.44,-998.5+i*3,3,.52,.12,0x8f897b,M.CONCRETE,rot(0,s*quarter),'farmStones'))
  }
  surface(kit,race,-952,2.3,96,0x3f7f8c,M.GLASS,.4)
  surface(kit,race,-952,2.4,96,0x5a5242,M.CONCRETE,.3,.02)
  at(kit,race+6.55,-950,mill())
  gravel(kit,652,-950,34,10)
  kit.tree(640,-930,1.15,'linden')
  kit.tree(650,-972,1,'oak')
  stack(kit,664,-940,.4,[2])
  fence(kit,631,-990,631,-962,'rail')
  fence(kit,631,-938,631,-908,'rail')
  paddock(kit,646,-928,768,-906,{kind:'wire',gates:[['n',700]]})
  trough(kit,704,-923)
  kit.place('SHEEP PASTURE',707,-917,'pasture')
}

// ---- lot D: the nursery and the shop ----
function nursery(kit){
  gravel(kit,810,-984.4,30,22.8)
  const front=[-4.4,-1.6,1.6,4.4].map(x=>part(x,1.5,.16,2.1,2,.12,0x6f8791,M.GLASS,ID,'hillCasement'))
  at(kit,808,-974,lightHouse({name:'Farm shop',W:15,D:9,h:3.4,rise:1.7,porch:2.4,wall:0xb9a98a,tin:0x8f382a,front,
    sign:[part(0,4.5,4.9,8.4,1.3,.1,0x2f4a34,M.WOOD),Object.assign(kit.sign('FARM SHOP',0,4.5,4.97,7.6,.95,0xf0e6c8),{cosmetic:true})]}),TAU/2)
  pumpkins(kit,803,-982.6)
  pumpkins(kit,811,-982.4,1.7)
  for(let i=0;i<5;i++)put(kit,'crate',799+i*1.35,-980.3,vec(1.1,.7,.8),[part(0,.33,0,1.1,.66,.8,0x8a6b4a,M.WOOD),part(0,.68,0,.96,.12,.66,[0xb03a2a,0xc9a63a,0x6f8a3c,0xd07a2a,0x8f2f3a][i],M.PLAIN,ID,'rock')],.2)
  petrolPump(kit,819.5,-990,0xa83a2c)
  petrolPump(kit,822.5,-990,0x2f5f8a)
  for(let i=0;i<6;i++)at(kit,838+i*10.6,-956,greenhouse({name:'Greenhouse '+(i+1),bays:12,crop:true}))
  gravel(kit,864,-928.6,72,5,0xb9ae98)
  gravel(kit,864,-984,72,6,0xb9ae98)
  at(kit,923,-984,waterTower(kit))
  for(let i=0;i<4;i++)surface(kit,919,-966+i*8,34,5.4,i%2?SOIL:MEADOW,M.GRASS,.262)
  track(kit,905,-998,905,-934)
}
function hamlet(kit){
  const homes=[[806,'cottage','white','picket'],[834,'bungalow','sage','hedge'],[862,'ranch','butter','picket'],[892,'cottage','sky','hedge'],[920,'farmhouse','rust','picket']]
  homes.forEach(([x,form,color,fenced],i)=>homestead(new Plot(kit,x,-903.5,0,27,24),{form,color,mirror:i%2,u:0,back:9.4,fence:fenced,shed:0}))
}

// ---- what stands on the fields and along the roads ----
function outside(kit){
  // The strip of the crop duster, mown short, with its plane at the end.
  surface(kit,880,-881.8,168,8.4,0x8a9a58,M.GRASS,.268)
  for(let i=0;i<8;i++)for(const s of [-1,1])put(kit,'marker',800+i*23,-881.8+s*4.5,vec(.9,.3,.3),[part(0,.15,0,.9,.3,.3,WHITE,M.PLAIN)],.04)
  machine(kit,'plane',950,-881.8,quarter,0xd8863a)
  at(kit,900,-764,irrigator(),.5,groundAt(900,-764))
  // On the verge of Harvest Road, clear of drives and garden paths.
  at(kit,0,0,poles(kit,639.5,-1017.8,774,-1017.8,5))
  at(kit,0,0,poles(kit,801,-1017.8,928,-1017.8,4))
  roundBales(kit,[[602,-1090,.4],[603,-1060,1.2],[966,-960,.2],[965,-930,.9]])
}
export {panel,TIN}
