import {MAT as M,ID,TAU,part,rot} from '../common.js'
import {LANES,MASTS,RUNWAYS} from '../airfield-plan.js'
import {AMBER,BLACK,CHALK,DARK,FLOOR,GALV,RED_LIGHT,SAFETY,SIDES,STEEL,STONE,WHITE,YELLOW,hull,lamp,member,quarter,rod,trim} from './airport-parts.js'
import {blastFence,radarTower,windsock} from './airport-field.js'
import {floodMast} from './airport-props.js'

// What stands on the grass between the runways and behind their ends: aerials of the
// landing system, a second radar, the weather station, wind socks, fences against the
// jet blast, the house of the emergency power. All of it breaks.
const END=990.5                       // behind the track, in front of the fence
const SITES={radar:[-380,1172],weather:[380,1172],power:[-92,812],beacon:[20,1241]}
export const POWER_HOUSE='Field power'

// ---- the aerials behind the ends of the southern runway: a row of twelve ----
function localiser(kit,side){
  const members=[],gap=2.15
  for(let k=0;k<3;k++){
    const parts=[part(0,.14,(k-1)*gap*4,1.1,.28,gap*4-.1,STONE,M.CONCRETE),part(0,.62,(k-1)*gap*4,.12,.12,gap*4-.1,SAFETY,M.METAL)]
    for(let i=0;i<4;i++){
      const z=((k-1)*4+i-1.5)*gap,c=i%2?WHITE:SAFETY
      parts.push(part(0,1,z,.1,1.9,.1,c,M.METAL),part(.2,1.95,z,2.5,.09,.09,c,M.METAL))
      for(let j=0;j<5;j++)parts.push(part(1.3-j*.52,1.95,z,.05,.05,.7+j*.26,GALV,M.METAL))
    }
    parts.push(lamp(0,2.16,(k-1)*gap*4,.16,.2,.16,RED_LIGHT,'ball'))
    members.push(member('row'+k,.7,45,parts,[],{hulls:[hull(0,1,(k-1)*gap*4,.4,2,gap*4-.1)]}))
  }
  members.push(member('hut',2.6,80,[part(-.3,1.15,16.4,2.2,2.3,2.8,WHITE,M.PLAIN),part(-.3,2.36,16.4,2.5,.12,3.1,SAFETY,M.METAL),part(.82,1,16.9,.05,1.9,.9,STEEL,M.METAL),
    part(.82,1.5,15.7,.06,.5,.6,DARK,M.LOUVER)],[],{hulls:[hull(-.3,1.2,16.4,2.2,2.4,2.8)]}))
  return kit.structure({name:'Localiser '+(side<0?'27L':'09R'),category:'structure',x:side*END,y:FLOOR,z:RUNWAYS[1].z,yaw:side<0?0:Math.PI,members})
}
// The mast beside the touchdown zone that draws the slope down to it.
function glidePath(kit,side){
  const w=.9,high=14,cut=high/2,members=[]
  for(let k=0;k<2;k++){
    const y0=k*cut,y1=y0+cut,c=k?WHITE:SAFETY,parts=[]
    for(const a of SIDES)for(const b of SIDES)parts.push(part(a*w/2,(y0+y1)/2,b*w/2,.09,cut,.09,c,M.METAL))
    for(let i=0;i<4;i++)for(const s of SIDES){
      const y=y0+i*cut/4
      parts.push(rod([-w/2,y,s*w/2],[w/2,y+cut/4,s*w/2],.05,c),rod([s*w/2,y,-w/2],[s*w/2,y+cut/4,w/2],.05,c))
    }
    members.push(member('mast'+k,.9,70,parts,k?['mast0']:[],{hulls:[hull(0,(y0+y1)/2,0,w,cut,w)]}))
  }
  for(const [i,y] of [4.6,9,13.2].entries())members.push(member('bar'+i,.12,25,[part(.62,y,0,.5,.55,3.4,WHITE,M.PLAIN),part(.9,y,0,.06,.66,3.5,SAFETY,M.METAL),
    ...[-1.2,0,1.2].map(z=>part(.95,y,z,.06,.4,.07,STEEL,M.METAL))],['mast'+(y>cut?1:0)],{hulls:[hull(.7,y,0,.6,.6,3.5)]}))
  members.push(member('light',.02,10,[lamp(0,high+.25,0,.3,.34,.3,RED_LIGHT,'ball')],['mast1']),
    member('hut',2.4,80,[part(-3.4,1.15,0,2.6,2.3,2.2,WHITE,M.PLAIN),part(-3.4,2.36,0,2.9,.12,2.5,SAFETY,M.METAL),part(-3.1,1,1.12,.9,1.9,.05,STEEL,M.METAL),
      trim(part(-4,1.5,1.13,.6,.5,.04,DARK,M.LOUVER)),part(-1.4,.36,0,1.8,.06,.3,GALV,M.VENT)],[],{hulls:[hull(-3.4,1.2,0,2.6,2.4,2.2)]}))
  // The bars look towards those who come in.
  return kit.structure({name:'Glide path '+(side<0?'09R':'27L'),category:'structure',x:side*612,y:FLOOR,z:1424,yaw:side<0?Math.PI:0,members})
}

// ---- the weather station: a mast, a screen on legs, rain gauge and cloud meter ----
function weatherStation(kit){
  const [x,z]=SITES.weather
  kit.box(x,FLOOR-.01,z,13,.06,13,0x9a948a,M.PAVING)
  for(const s of SIDES)for(const [w,d,u,v] of [[13,.05,0,s*6.5],[.05,13,s*6.5,0]])kit.box(x+u,FLOOR+.95,z+v,w,.05,d,WHITE,M.METAL)
  for(let i=0;i<16;i++){
    const t=(i%4-1.5)*3.25+1.6,s=i<8?-1:1,along=i%8<4
    kit.box(x+(along?t-1.6:s*6.5),FLOOR+.5,z+(along?s*6.5:t-1.6),.06,1,.06,WHITE,M.METAL)
  }
  const cup=i=>[rod([0,10.5,0],[Math.sin(i*TAU/3)*.55,10.5,Math.cos(i*TAU/3)*.55],.035,BLACK),part(Math.sin(i*TAU/3)*.55,10.5,Math.cos(i*TAU/3)*.55,.2,.2,.2,BLACK,M.PLAIN,ID,'ball')]
  kit.structure({name:'Weather station',category:'structure',x,y:FLOOR,z,yaw:.0,members:[
    member('mast',.35,45,[part(0,.15,0,.9,.3,.9,STONE,M.CONCRETE),part(0,5.1,0,.14,10,.14,WHITE,M.METAL,ID,'rod'),...[3,6.4].map(y=>part(0,y,0,.18,1.1,.18,SAFETY,M.METAL,ID,'rod')),
      part(0,9.9,0,2.2,.07,.07,GALV,M.METAL),rod([0,7,0],[2.6,0,2.6],.03,GALV),rod([0,7,0],[-2.6,0,2.6],.03,GALV),rod([0,7,0],[0,0,-3.4],.03,GALV)],[],{hulls:[hull(0,5,0,.24,10,.24)]}),
    member('cups',.01,8,[0,1,2].flatMap(cup),['mast'],{spin:7}),
    member('vane',.01,8,[part(.95,10.3,0,.05,.6,.05,STEEL,M.METAL),part(.95,10.62,-.2,.04,.05,1,BLACK,M.METAL),part(.95,10.62,.36,.03,.34,.34,SAFETY,M.METAL)],['mast']),
    member('screen',.08,25,[...SIDES.flatMap(a=>SIDES.map(b=>part(-3.4+a*.34,.6,-3+b*.34,.07,1.2,.07,WHITE,M.WOOD))),part(-3.4,1.62,-3,.95,.85,.95,WHITE,M.LOUVER),part(-3.4,2.1,-3,1.15,.08,1.15,WHITE,M.PLAIN)],[],
      {hulls:[hull(-3.4,1.05,-3,.9,2.1,.9)]}),
    member('meter',.15,30,[part(3.4,.1,-3,1.1,.2,1.1,STONE,M.CONCRETE),part(3.4,.95,-3,.62,1.5,.62,WHITE,M.METAL,rot(.12)),trim(part(3.4,1.72,-2.9,.5,.05,.5,BLACK,M.GLASS))],[],{hulls:[hull(3.4,.85,-3,.8,1.7,.8)]}),
    member('gauge',.03,15,[part(-1.9,.55,3.6,.1,1.1,.1,STEEL,M.METAL),part(-1.9,1.25,3.6,.34,.5,.34,GALV,M.METAL,ID,'drum'),part(3.2,1.1,3.2,1.5,.05,.9,0x16263f,M.GLASS,rot(-.6)),part(3.2,.5,3.3,.08,1,.08,STEEL,M.METAL)],[],{hulls:[hull(-1.9,.75,3.6,.4,1.5,.4)]})
  ]})
}

// ---- a beacon for those who pass high above: a white cone in a ring of short posts ----
function beacon(kit){
  const [x,z]=SITES.beacon
  kit.structure({name:'Radio beacon',category:'structure',x,y:FLOOR,z,yaw:0,members:[
    member('house',9,130,[part(0,1.5,0,7.4,3,7.4,WHITE,M.PLAIN,ID,'drum'),part(0,3.1,0,16,.22,16,GALV,M.VENT,ID,'drum'),part(0,2.95,0,16.3,.1,16.3,SAFETY,M.METAL,ID,'ring'),
      ...Array.from({length:8},(_,i)=>rod([Math.sin(i*TAU/8)*3.5,.4,Math.cos(i*TAU/8)*3.5],[Math.sin(i*TAU/8)*7.3,2.95,Math.cos(i*TAU/8)*7.3],.12,STEEL)),part(0,1.1,3.72,1,2.1,.08,STEEL,M.METAL)],[],{hulls:[hull(0,1.5,0,6,3,6),hull(0,3.1,0,13,.3,13)]}),
    member('cone',.6,40,[part(0,4.4,0,2.6,2.5,2.6,WHITE,M.PLAIN,ID,'cone'),part(0,3.4,0,2.8,.3,2.8,SAFETY,M.PLAIN,ID,'drum'),lamp(0,5.7,0,.24,.3,.24,RED_LIGHT,'ball')],['house'],{hulls:[hull(0,4.3,0,1.8,2.2,1.8)]}),
    member('posts',.3,40,Array.from({length:16},(_,i)=>part(Math.sin(i*TAU/16)*6.9,3.75,Math.cos(i*TAU/16)*6.9,.2,1.1,.2,i%2?SAFETY:WHITE,M.PLAIN,ID,'drum')),['house'])
  ]})
}

// ---- the emergency power: two diesels in a house of concrete. Without it the runways
// stay dark after a cut, see game/airfield.js ----
function powerHouse(kit){
  const [x,z]=SITES.power
  kit.box(x,FLOOR-.01,z,17,.06,12,0x8f8a80,M.PAVING)
  kit.structure({name:POWER_HOUSE,category:'structure',x,y:FLOOR,z,yaw:0,members:[
    member('walls',26,170,[part(0,1.8,0,11,3.6,6.4,0xb9b3a6,M.CONCRETE),part(0,.3,0,11.2,.6,6.6,STONE,M.CONCRETE),...[-3.4,0,3.4].map(u=>part(u,1.9,3.24,1.9,2.2,.08,STEEL,M.LOUVER)),
      part(-5.54,1.2,1.2,.08,2.2,1.2,SAFETY,M.METAL),trim(kit.sign('FIELD POWER',0,3.24,3.24,3.6,.5,CHALK))],[],{brittle:true,hulls:[hull(0,1.8,0,11,3.6,6.4)]}),
    member('roof',9,120,[part(0,3.72,0,11.6,.26,7,STEEL,M.METAL),...[-3,3].flatMap(u=>[part(u,4.3,-1.6,.42,1.2,.42,GALV,M.METAL,ID,'drum'),part(u,5.2,-1.6,.34,1,.34,GALV,M.METAL,ID,'drum')]),lamp(4.9,3.3,3.3,.5,.1,.3,AMBER)],['walls'],{hulls:[hull(0,3.9,0,11.6,.6,7)]}),
    member('tank',3.5,70,[part(7.4,1.15,0,1.7,1.7,4.2,YELLOW,M.METAL,rot(quarter),'drum'),...SIDES.map(s=>part(7.4,.3,s*1.3,1.5,.6,.3,STONE,M.CONCRETE)),rod([6.6,1.1,0],[5.5,1.1,0],.1,STEEL)],[],{fuel:1.2,hulls:[hull(7.4,1.15,0,1.7,1.9,4.2)]})
  ]})
}

// Concrete mouths where the drains go under a lane.
function culverts(kit){
  for(const z of [1149,1262])for(const l of LANES)if(!l.axis&&l.to>1300)for(const s of SIDES){
    const x=l.at+s*19.5,v=z+1.6*Math.sin(x*.013)
    if(Math.abs(x)>905)continue
    kit.box(x,FLOOR+.1,v,.5,.5,3.6,STONE,M.CONCRETE)
    kit.box(x+s*.27,FLOOR+.02,v,.03,.3,1.9,BLACK,M.PLAIN)
  }
}
export function gear(kit){
  for(const s of SIDES){
    blastFence(kit,s*END,RUNWAYS[0].z,-s*quarter,7)
    localiser(kit,s)
    glidePath(kit,s)
    for(const z of [1172,1241])windsock(kit,s*720,z,-1.25)
  }
  for(const [x,z] of MASTS)floodMast(kit,x,z,x===326?-quarter:x===975?quarter:x<-700?0:Math.PI)
  radarTower(kit,...SITES.radar)
  weatherStation(kit)
  beacon(kit)
  powerHouse(kit)
  culverts(kit)
  kit.place('Radar',...SITES.radar,'tower')
  kit.place('Weather station',...SITES.weather,'station')
}
