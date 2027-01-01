import {vec,part,placed,link,rot,ID,TAU,MAT as M} from '../common.js'
import {BLADE,model} from './power-shapes.js'
import {piece} from './power-models.js'
import {hull,galvanised} from './power-yard.js'

// Everything around the power block that is neither a building nor high
// voltage: wind and sun on the north shore, tanks and pipes.
const white=0xd8dbd8,steel=0x4e595e,dark=0x32393d,concrete=0xa9a498
export const CELLS=120          // solar cells, see render/materials/plant.js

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

// --- tanks and pipes ---------------------------------------------------------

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
// Steam from the reactors to the turbines, on a rack over the service road.
export function pipeBridge(name,x,z,wide,high){
  const feet=[-1,1].map(s=>s*(wide/2-.6)),parts=[piece('pwSteam',steel,{k:[(wide+1.6)/13.2,1,1]}),...feet.map(at=>piece('pwRack',steel,{at:vec(at)}))]
  const hulls=feet.flatMap(at=>[-1,1].map(t=>hull(at,high/2,t*2.2,.5,high,.5))).concat(hull(0,high+1,0,wide+1.4,1.5,4.6))
  return {name,category:'structure',role:'pipes',x,z,yaw:0,members:[{id:'pipes',parts,hulls,mass:17,hp:40,on:[],burst:'steam'}]}
}
// Cooling water comes out of the ground at the street and runs into the basin.
export function waterMain(x,z){
  const parts=[piece('pwMain',0x4f7484)]
  return {x,z,members:[{id:'main',parts,hulls:[hull(-.4,1.1,0,12.8,2,4.6)],mass:14,hp:34,on:[],burst:'water'}]}
}
