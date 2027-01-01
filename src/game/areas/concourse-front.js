import {MAT as M,ID,part,rot,vec} from '../common.js'
import {ASPHALT,layers} from './airport-ground.js'
import {fence,put} from './fort-yard.js'
import {barrier,bench,taxiSign} from './airport-props.js'
import {CHALK,FLOOR,NAVY,SAFETY,STEEL,STONE,TEAL,WHITE,YELLOW,quarter,trim} from './airport-parts.js'
import {LINE,MIDDLE,DECK} from './concourse-plan.js'
import {carPark} from './concourse-carpark.js'
import {ENDS,ramps} from './concourse-drive.js'
import {DRIVE,toneOf} from './concourse-hall.js'
import {ROOFED} from './concourse-rail.js'
import {stand} from './concourse-shapes.js'
import {station} from './concourse-station.js'
import {back,label,loose,planter,trolleys} from './concourse-things.js'

// The side of the city: car park, hotel, station and a square with flags north of the
// road, the kerb for taxis and buses below the raised drive south of it.
const ROAD=608.5,PAVED=.262,EAST=-quarter
// Cars that stand still, see traffic.js.
function stop(kit,kind,x,z,turn,y=.23){
  const yards=kit.city.yards??=[]
  let own=yards.find(a=>a.area===kit.area.id&&a.kerb)
  if(!own)yards.push(own={area:kit.area.id,kerb:true,customers:[]})
  own.customers.push({kind,p:vec(x,y,z),turn})
}
const flat=(kit,x0,x1,z0,z1,color=0xb7aea2,top=PAVED)=>kit.box((x0+x1)/2,top-.06,(z0+z1)/2,x1-x0,.12,z1-z0,color,M.PAVING)

function floors(kit){
  const {pave,paint}=layers(kit)
  for(const [a,b] of [[306,776],[792,1000]])flat(kit,a,b,600.5,ROAD-.1)
  // The car park with its ways in and out.
  pave(388,466,548,595,ASPHALT,.256)
  for(const x of [392,452]){pave(x,x+8,595,ROAD,ASPHALT,.268);paint(x+3.9,x+4.1,596,ROAD-1)}
  // Around the hotel, the square in front of the hall, and up to the station.
  flat(kit,536,584,576,600.5,0xc3bcb0)
  flat(kit,584,702,566,600.5,0xc9c1b4)
  flat(kit,702,776,561,574,0xc3bcb0)
  flat(kit,724,740,574,600.5,0xc3bcb0)
  // For those who stay away longer, beyond the road to the city.
  pave(812,992,550,594,ASPHALT,.256);pave(836,846,594,ROAD,ASPHALT,.268);pave(958,968,594,ROAD,ASPHALT,.268)
  // Where cars leave the road for the ramps of the raised drive.
  for(const {side:s,low} of ENDS)pave(Math.min(low-s*1,low+s*17),Math.max(low-s*1,low+s*17),623.4,DRIVE.z1+LINE,ASPHALT,.266)
  for(const x of [MIDDLE-8,MIDDLE+4])for(let i=0;i<7;i++)paint(x+i*.95-.2,x+i*.95+.32,ROAD+.5,ROAD+14.5,CHALK,.05)
}
function hotel(kit){
  const b=kit.tower(560,565,{nx:6,nz:4,levels:14,style:0,site:{kind:'hotel',name:'AIRPORT HOTEL',color:TEAL,tint:0xbfd2d0}})
  for(const x of [546,574]){planter(kit,x,581,0,0xe9e6df,PAVED);kit.tree(x+(x<560?-6:6),592,.8)}
  for(const [x,kind] of [[552,'cab'],[566,'suv']])stop(kit,kind,x,586,EAST,PAVED)
  return b
}
function rental(kit){
  const {pave,paint}=layers(kit)
  flat(kit,318,352,553,573)
  kit.tower(335,563,{nx:5,nz:3,levels:2,style:2,site:{kind:'office',name:'CAR RENTAL',color:SAFETY,tint:0xe2d6c4}})
  pave(310,378,574,600.5,ASPHALT,.256);pave(340,348,600.5,ROAD,ASPHALT,.268)
  for(let i=0;i<=20;i++)for(const z of [576,594])paint(313+i*3-.06,313+i*3+.06,z-.2,z+4.9,CHALK,.266)
  for(const [i,kind] of [[1,'hatch'],[2,'hatch'],[4,'car'],[5,'car'],[8,'suv'],[9,'suv'],[13,'van'],[16,'car'],[18,'hatch']])stop(kit,kind,313+(i+.5)*3,578.4+(i%2)*18,i%2?Math.PI:0,PAVED)
}

// ---- two double rows of bays with trees between them ----
const KINDS=['car','suv','hatch','car','van','car','hatch','suv']
function longStay(kit){
  const {paint}=layers(kit),x0=818,bay=2.8,n=60
  for(const [z,turn] of [[552.6,0],[568.8,Math.PI],[574.6,0],[590.4,Math.PI]]){
    for(let i=0;i<=n;i++)paint(x0+i*bay-.06,x0+i*bay+.06,z-.6,z+4.4,CHALK,.266)
    for(let i=0;i<n;i++)if(kit.rng()<.13)stop(kit,KINDS[i%KINDS.length],x0+(i+.5)*bay,z+1.9,turn,PAVED)
  }
  kit.box(x0+n*bay/2,.34,573.4,n*bay,.22,.7,STONE,M.CONCRETE)
  for(let i=2;i<n;i+=7)kit.tree(x0+i*bay,573.4,.65+.3*kit.rng())
  for(const x of [834,956])barrier(kit,x,597,0)
}

// ---- the square ----
function flag(kit,x,z,color){
  const high=11,o=kit.prop('sign',x,z,vec(.2,high,.2),[part(0,.25,0,.6,.5,.6,STONE,M.CONCRETE,ID,'drum'),part(0,high/2,0,.12,high,.12,WHITE,M.PLAIN,ID,'rod'),
    ...[0,1,2,3].map(i=>part(.5+i*.86,high-1.15-i*.05,.07*Math.sin(i*2.1),.9,1.9,.03,color,M.PLAIN,rot(0,(i%2?-1:1)*.2))),part(0,high+.08,0,.2,.2,.2,YELLOW,M.METAL,ID,'ball')],ID,null,PAVED)
  o.mass=.08
}
function square(kit){
  for(let i=0;i<9;i++)flag(kit,MIDDLE-26+i*6.5,597,toneOf(i*2.25))
  // The name on a long low wall among the flowers, for those who come from the city.
  const long=34,wall=kit.prop('sculpture',MIDDLE,578,vec(long,3.3,1),[part(0,1.6,0,long,3.2,.8,0xe9e6df,M.CONCRETE),part(0,3.3,0,long+.4,.2,1.1,TEAL,M.METAL),part(0,.45,0,long+.02,.3,.84,TEAL,M.PLAIN),
    ...[1,-1].map(s=>label(kit,'BREAKWATER INTERNATIONAL',0,1.9,s*.42,31,1.75,0x143f48,s>0?ID:back))],ID,null,PAVED)
  wall.mass=60
  for(const s of [-1,1]){
    kit.box(MIDDLE,PAVED+.1,578+s*2.3,long+6,.3,3.2,s>0?0xb8462f:0xe0a93a,M.GRASS)
    for(const u of [22,36,50,64])kit.tree(MIDDLE+s*u*.62,572+u%3*3,.8+.4*kit.rng())
  }
  for(const x of [594,604,616,626])bench(kit,x,588,Math.PI)
  for(const x of [650,664,678])planter(kit,x,590,0,0xe9e6df,PAVED,x/14|0)
  // Green around the way to the station.
  for(const [x0,x1] of [[704,722],[742,772]]){
    kit.box((x0+x1)/2,PAVED-.03,587.4,x1-x0-2,.14,21,0x66803f,M.GRASS)
    for(let x=x0+4;x<x1-2;x+=8)for(const z of [580,592])kit.tree(x,z,.75+.45*kit.rng())
  }
  for(const z of [579,586,593])for(const s of [-1,1])bench(kit,732+s*6.6,z,s*quarter)
  for(const x of [640,654,668,682,696])kit.tree(x,571,.8+.4*kit.rng())
  for(const x of [320,372,410,436,474,498,522,700,800,818,836,960,980])kit.tree(x,602.5,.7+.4*kit.rng())
  kit.place('Airport square',MIDDLE,590,'crowd')
}

// ---- below the raised drive: taxis, buses ----
function shelter(kit,x,z,yaw,parts=[]){
  const {long,high,deep}=ROOFED
  return loose(kit,'shelter',x,z,[long,high+.6,deep],[stand('cncCanopy',0,0,0,TEAL),...parts],yaw,.9,PAVED)
}
function kerb(kit){
  for(const [i,x] of [566,575,584,593,627,636,645].entries())stop(kit,i%5===4?'suv':'cab',x,626.7,EAST,.27)
  for(const x of [560,650])taxiSign(kit,x,631.4)
  for(const x of [500,522])stop(kit,'apronbus',x,626.5,EAST,.27)
  for(const x of [492,514,536])loose(kit,'sign',x,631.5,[.3,3,.3],[part(0,1.5,0,.1,3,.1,STEEL,M.METAL,ID,'rod'),part(0,2.7,0,1.7,.6,.12,NAVY,M.METAL),...[1,-1].map(s=>label(kit,'BUSES',0,2.7,s*.07,1.3,.34,0xffffff,s>0?ID:back))],0,.06,PAVED)
  for(const x of [505,527,570,600,620,655])bench(kit,x,633.6,Math.PI)
  for(const x of [590,630])trolleys(kit,x,634,quarter,PAVED)
  // On the other side of the road, for the buses back to the city.
  for(const x of [684,690,696])shelter(kit,x,603.4,0)
  // Up on the drive people are set down.
  for(const [x,kind] of [[470,'cab'],[486,'car'],[508,'suv'],[596,'cab'],[622,'cab'],[668,'van'],[710,'cab'],[742,'suv']])stop(kit,kind,x,LINE+DRIVE.z1-4.6,EAST,FLOOR+DECK+.02)
}

// ---- the fence between the road and the aircraft, with a post at either end ----
function guard(kit,s){
  const {pave}=layers(kit),x=MIDDLE+s*297,z=655,panel=fence(12),inner=MIDDLE+s*207
  pave(x-4,x+4,623.4,700,ASPHALT,.262)
  pave(Math.min(x-s*4,inner-s*6),Math.max(x-s*4,inner-s*6),690,700,ASPHALT,.261)
  for(let u=MIDDLE+s*213;Math.abs(u-MIDDLE)<(s<0?310:386);u+=s*12)if(Math.abs(u-x)>10)put(kit,{...panel,parts:panel.parts.slice(),detail:panel.detail?.slice()},u,z,0)
  for(const e of [-1,1])barrier(kit,x-e*4.3,z+e*1.2,e<0?Math.PI:0)
  const hut=loose(kit,'sign',x+s*6.6,z,[2.8,3,2.8],[part(0,.55,0,2.7,1.1,2.7,WHITE,M.PLAIN),part(0,1.7,0,2.6,1.25,2.6,0x12181c,M.CAB),part(0,2.45,0,2.72,.3,2.72,WHITE,M.PLAIN),part(0,2.68,0,3.5,.18,3.5,TEAL,M.METAL),
    trim(part(0,2.56,0,3.1,.125,3.1,0xfff0d8,M.GLOW))],0,1.4,PAVED)
  kit.place('Control post',x,z,'queue')
  return hut
}
export function front(kit){
  floors(kit)
  rental(kit)
  carPark(kit)
  hotel(kit)
  longStay(kit)
  square(kit)
  station(kit)
  ramps(kit)
  kerb(kit)
  for(const s of [-1,1])guard(kit,s)
}
