import {vec,part,placed,link,rot,ID,TAU,MAT as M} from '../common.js'
import {BLADE,model} from './power-shapes.js'
import {hull,galvanised} from './power-yard.js'
import {SHEET,cladding,pale} from './power-coal.js'

// Everything around the power block that is neither a building nor high
// voltage: wind and sun on the north shore, gas turbines, tanks, silos, filters.
const white=0xd8dbd8,steel=0x4e595e,dark=0x32393d,concrete=0xa9a498,red=0xa8392c
export const CELLS=120          // solar cells, see render/materials/plant.js
const Z90=rot(0,0,TAU/4)
const sheet=(x,y,z,w,h,d,color,q=ID)=>part(x,y,z,w,h,d,color,M.LOUVER,q,'box',SHEET)

// --- wind --------------------------------------------------------------------

export const HUB={y:62.6,z:4.3}
// The blades around their hub, the axis along z.
export function rotorParts(){
  const parts=[part(0,0,-.1,2.3,2.3,2.1,white,M.CAB,ID,'orb')]
  for(let i=0;i<3;i++){
    const q=rot(0,0,i*TAU/3)
    parts.push(...placed([model('windBlade',white,M.PLAIN)],vec(0,.7,0).applyQuaternion(q),q))
  }
  return parts
}
// The rotor turns while the turbine stands, see power-plant.js.
export function windTurbine(name,x,z,yaw){
  const members=[],cuts=[0,21,42,61],wide=y=>4.2-2*y/61
  for(let i=0;i<3;i++){
    const y=(cuts[i]+cuts[i+1])/2,h=cuts[i+1]-cuts[i],parts=[]
    // Two drums each let the tube taper without a visible step.
    for(const s of [-1,1])parts.push(part(0,y+s*h/4,0,wide(y+s*h/4),h/2,wide(y+s*h/4),white,M.CAB,ID,'barrel'))
    if(!i)parts.push(part(0,.25,0,7.6,.7,7.6,concrete,M.CONCRETE,ID,'barrel'),part(0,1.5,wide(1)/2,.95,2.2,.12,dark,M.METAL))
    else parts.push(part(0,cuts[i],0,wide(cuts[i])+.12,.2,wide(cuts[i])+.12,0xb4b9b7,M.METAL,ID,'barrel'))
    members.push({id:'tube'+i,parts,hulls:[hull(0,y,0,wide(y)*.9,h,wide(y)*.9)],mass:[46,36,27][i],hp:[64,46,34][i],on:i?['tube'+(i-1)]:[]})
  }
  members.push({id:'nacelle',parts:[part(0,HUB.y,-1.2,3.2,3.3,9.4,white,M.CAB,ID,'trim'),part(0,HUB.y+1.8,-4.4,.12,1,.12,dark,M.METAL),
    part(0,HUB.y+1.95,-3,.5,.6,.5,0xff3f19,M.GLOW,ID,'drum')],hulls:[hull(0,HUB.y,-1.2,3.2,3.3,9.4)],mass:24,hp:26,on:['tube2'],fuel:3.5})
  const blades=[0,1,2].map(i=>({p:vec(0,BLADE/2+.7,0).applyQuaternion(rot(0,0,i*TAU/3)).add(vec(0,HUB.y,HUB.z)),s:vec(1.7,BLADE,.5),q:rot(0,0,i*TAU/3)}))
  // It has no parts of its own while it turns, see power-plant.js.
  members.push({id:'rotor',parts:[],hulls:[hull(0,HUB.y,HUB.z,2.2,2.2,2.2),...blades],mass:15,hp:20,on:['nacelle']})
  return {name,category:'mast',role:'wind',x,z,yaw,members}
}

// --- sun ---------------------------------------------------------------------

// One table of the solar field, tilted to the south. A loose thing.
export const SOLAR=vec(7.6,2.4,3.3)
export function solarTable(){
  const lean=rot(.46),parts=[part(0,1.45,0,7.6,.09,3.6,0x16243c,M.LOUVER,lean,'box',CELLS),part(0,1.36,.02,7.7,.06,3.66,0x9aa1a3,M.METAL,lean)]
  for(const s of [-1,1])parts.push(part(s*2.6,.95,-.75,.12,1.9,.12,galvanised,M.METAL),part(s*2.6,.45,.95,.12,.9,.12,galvanised,M.METAL),
    link(vec(s*2.6,.2,-.7),vec(s*2.6,.95,.9),.08,galvanised,M.METAL,'box'))
  return parts
}

// --- gas turbines, tanks, silos ----------------------------------------------

export function gasTurbine(name,x,z,yaw){
  const body=[part(0,.35,0,16.5,.7,5.6,concrete,M.CONCRETE),sheet(.6,2.75,0,13,4,4.2,0x8b999c),part(.6,4.85,0,13.2,.2,4.4,steel,M.METAL)]
  for(let i=-2;i<=2;i++)body.push(part(.6+i*2.5,2.7,0,.18,4.2,4.36,steel,M.METAL))
  for(const s of [-1,1])body.push(part(-2.6,2.2,s*2.14,1.2,2.3,.08,dark,M.METAL),part(3.6,3.3,s*2.13,2,1.1,.1,0x39454b,M.LOUVER))
  body.push(part(1.2,5.3,0,3,.7,1.4,0x9aa3a4,M.METAL,ID,'trim'),part(7.9,1.6,1.6,1,1.9,1,0xc9b04a,M.METAL))
  const intake=[sheet(-6.4,8.2,0,5,6,6.4,pale),part(-9.05,8.2,0,.4,5.6,6,0x4a565b,M.LOUVER),part(-6.4,11.35,0,5.4,.3,6.8,steel,M.METAL)]
  for(const s of [-1,1])for(const t of [-1,1])intake.push(part(-6.4+s*2.1,2.9,t*2.8,.35,5.2,.35,steel,M.METAL))
  const stack=[part(9.4,7.2,0,3.2,14,3.2,0xa9b0ae,M.METAL,ID,'barrel'),part(9.4,14.3,0,3.5,.4,3.5,dark,M.METAL,ID,'barrel'),
    part(9.4,10.5,0,3.36,.3,3.36,steel,M.METAL,ID,'barrel'),part(9.4,14.54,0,2.8,.06,2.8,0x120f0e,M.PLAIN,ID,'barrel'),part(9.4,.4,0,4.4,.8,4.4,concrete,M.CONCRETE)]
  return {name,category:'machine',role:'gas',x,z,yaw,members:[
    {id:'turbine',parts:body,hulls:[hull(.6,2.6,0,13,4.6,4.3)],mass:86,hp:56,on:[],fuel:11,burst:'gas'},
    {id:'intake',parts:intake,hulls:[hull(-6.4,8.2,0,5,6,6.4),...[-1,1].flatMap(s=>[-1,1].map(t=>hull(-6.4+s*2.1,2.6,t*2.8,.5,5.2,.5)))],mass:16,hp:24,on:[]},
    {id:'stack',parts:stack,hulls:[hull(9.4,7.2,0,2.8,14.4,2.8)],mass:17,hp:32,on:[]}
  ]}
}
export function oilTank(name,x,z,r,high,color,words=null){
  const parts=[part(0,high/2+.3,0,2*r,high,2*r,color,M.METAL,ID,'barrel'),part(0,high+.42,0,2*r+.3,.3,2*r+.3,steel,M.METAL,ID,'barrel'),
    part(0,high+.75,0,r*1.2,.5,r*1.2,color,M.METAL,ID,'barrel'),part(0,.2,0,2*r+1.2,.5,2*r+1.2,concrete,M.CONCRETE,ID,'barrel')]
  for(const y of [.35,.7])parts.push(part(0,high*y,0,2*r+.14,.16,2*r+.14,0x8b9496,M.METAL,ID,'barrel'))
  parts.push(part(0,high/2+.4,-r-.35,.65,high+.6,.55,0x77807f,M.LOUVER))
  if(words)parts.push(...words)
  // Three boxes make a cylinder that is round enough to lean on.
  const hulls=[0,1,2].map(i=>hull(0,high/2+.3,0,2*r*.97,high,r*1.06,rot(0,i*TAU/6)))
  return {name,category:'tank',role:'tank',x,z,yaw:0,members:[{id:'tank',parts,hulls,mass:Math.round(r*r*high*.8),hp:44,on:[],fuel:15,burst:'gas'}]}
}
// Fly ash waits in tall silos on legs. A lorry drives in below.
export function ashSilos(x,z,n){
  const members=[]
  for(let i=0;i<n;i++){
    const cx=(i-(n-1)/2)*8.4,legs=[part(cx,6.1,0,7.2,.7,7.2,steel,M.METAL)]
    for(const s of [-1,1])for(const t of [-1,1]){
      legs.push(part(cx+s*3,2.9,t*3,.55,5.8,.55,steel,M.METAL),part(cx+s*3,.2,t*3,1.3,.6,1.3,concrete,M.CONCRETE))
    }
    for(const t of [-1,1])legs.push(link(vec(cx-3,.5,t*3),vec(cx+3,5.7,t*3),.2,steel,M.METAL,'box'))
    members.push({id:'legs'+i,parts:legs,hulls:[-1,1].flatMap(s=>[-1,1].map(t=>hull(cx+s*3,2.9,t*3,.6,5.8,.6))),mass:12,hp:30,on:[]})
    const silo=[part(cx,13.6,0,6.6,14.4,6.6,i%2?0xb8bcb5:0xc4c2b6,M.CONCRETE,ID,'barrel',290),part(cx,21,0,6.9,.4,6.9,steel,M.METAL,ID,'barrel'),
      part(cx,4.9,0,3.4,2.4,3.4,dark,M.METAL,ID,'drum'),part(cx,22.1,0,2,1.8,1.6,pale,M.LOUVER),part(cx,17.9,0,6.78,.9,6.78,red,M.PLAIN,ID,'barrel')]
    members.push({id:'silo'+i,parts:silo,hulls:[hull(cx,13.6,0,5.9,14.4,5.9)],mass:210,hp:62,on:['legs'+i],burst:'dust'})
  }
  members.push({id:'walk',parts:[part(0,21.6,0,n*8.4-2,.2,1.2,steel,M.METAL),part(0,22.5,.6,n*8.4-2,.06,.06,0xc9b04a,M.METAL),part(0,22.5,-.6,n*8.4-2,.06,.06,0xc9b04a,M.METAL)],
    mass:2,hp:12,on:Array.from({length:n},(_,i)=>'silo'+i)})
  return {name:'Ash silos',category:'tank',role:'silo',x,z,yaw:0,members}
}
// A dust filter between boiler and chimney: a big box on legs with hoppers
// below, and the flue that runs on into the chimney at +x.
export function dustFilter(name,x,z,reach){
  const box=[sheet(0,13,0,16,11,17,cladding),sheet(0,18.7,0,16.6,.5,17.6,pale)],frame=[]
  for(let i=-1;i<=1;i++){
    box.push(part(i*5,19.9,0,2.6,1.9,14,0x8b999c,M.LOUVER))
    for(const t of [-1,1])box.push(part(i*5,6.2,t*4.2,3.2,2.8,3.2,dark,M.METAL,rot(TAU/2),'cabin'))
    for(const t of [-1,0,1])frame.push(part(i*7.4,3.7,t*7.8,.55,7.6,.55,steel,M.METAL),part(i*7.4,.2,t*7.8,1.3,.6,1.3,concrete,M.CONCRETE))
  }
  for(const t of [-1,1])for(const s of [-1,1])frame.push(link(vec(s*7.4,.5,t*7.8),vec(0,7.3,t*7.8),.3,steel,M.METAL,'box'))
  const flue=[part((8+reach)/2,12.4,0,reach-8,4.4,4.8,0x6d7c82,M.LOUVER,ID,'box',SHEET)]
  for(let i=0;i<3;i++)flue.push(part(8+(reach-8)*(i+.5)/3,12.4,0,.3,4.8,5.2,steel,M.METAL))
  const inlet=[part(-10.6,13.4,0,5.4,5.2,6.4,0x6d7c82,M.LOUVER,ID,'box',SHEET),part(-10.6,13.4,0,.3,5.6,6.8,steel,M.METAL)]
  return {name,category:'structure',role:'filter',x,z,yaw:0,members:[
    {id:'frame',parts:frame,hulls:[-1,0,1].flatMap(i=>[-1,1].map(t=>hull(i*7.4,3.7,t*7.8,.6,7.4,.6))),mass:26,hp:44,on:[]},
    {id:'box',parts:box,hulls:[hull(0,13,0,16,11,17),hull(0,6.2,0,13,2.6,12)],mass:140,hp:58,on:['frame'],burst:'dust'},
    {id:'flue',parts:flue,hulls:[hull((8+reach)/2,12.4,0,reach-8,4.4,4.8)],mass:16,hp:24,on:['box'],burst:'dust'},
    {id:'inlet',parts:inlet,hulls:[hull(-10.6,13.4,0,5.4,5.2,6.4)],mass:15,hp:24,on:['box'],burst:'dust'}
  ]}
}
// Steam from the boilers to the turbines, on a rack over the service road.
export function pipeBridge(name,x,z,wide,high){
  const parts=[],members=[]
  for(const s of [-1,1]){
    const legs=[]
    for(const t of [-1,1])legs.push(part(s*(wide/2-.6),high/2,t*2.2,.4,high,.4,steel,M.METAL),part(s*(wide/2-.6),.2,t*2.2,1.1,.6,1.1,concrete,M.CONCRETE))
    legs.push(part(s*(wide/2-.6),high+.1,0,.45,.4,5.4,steel,M.METAL),link(vec(s*(wide/2-.6),.5,-2.2),vec(s*(wide/2-.6),high-.2,2.2),.18,steel,M.METAL,'box'))
    members.push({id:s<0?'west':'east',parts:legs,hulls:[-1,1].map(t=>hull(s*(wide/2-.6),high/2,t*2.2,.5,high,.5)),mass:4,hp:26,on:[]})
  }
  for(const [t,r,c] of [[-1.5,1.05,0xc2c6c4],[0,1.3,0xb6bcba],[1.6,.8,0xa8392c]])parts.push(part(0,high+.4+r/2,t,r,wide+1.6,r,c,M.METAL,Z90,'drum'))
  for(const s of [-.7,0,.7])parts.push(part(s*wide*.45,high+.35,0,.2,.25,5,steel,M.METAL))
  members.push({id:'pipes',parts,hulls:[hull(0,high+1,0,wide+1.4,1.5,4.6)],mass:9,hp:20,on:['west','east'],needs:2,burst:'steam'})
  return {name,category:'structure',role:'pipes',x,z,yaw:0,members}
}
// Cooling water comes out of the ground at the street and runs into the basin.
export function waterMain(x,z){
  const parts=[],blue=0x4f7484
  for(const s of [-1.4,1.4]){
    parts.push(part(0,1.15,s,1.7,12.4,1.7,blue,M.METAL,Z90,'barrel'),part(-6.1,.65,s,1.9,1.3,1.9,blue,M.METAL,ID,'barrel'),part(-6.1,1.15,s,1.9,1.9,1.9,blue,M.METAL,ID,'orb'))
    for(const t of [-2,2])parts.push(part(t,1.15,s,2,.22,2,steel,M.METAL,Z90,'barrel'))
  }
  for(const t of [-3.6,3.6])parts.push(part(t,.3,0,.9,.7,5,concrete,M.CONCRETE))
  parts.push(part(0,2.35,-1.4,.9,.9,.9,0xa8392c,M.METAL,ID,'drum'),part(0,2.9,-1.4,1.1,.12,1.1,0xa8392c,M.METAL,ID,'barrel'))
  return {x,z,members:[{id:'main',parts,hulls:[hull(-.4,1.1,0,12.8,2,4.6)],mass:14,hp:34,on:[],burst:'water'}]}
}
