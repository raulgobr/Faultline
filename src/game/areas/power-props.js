import {vec,part,placed,rot,ID,TAU,MAT as M} from '../common.js'
import {galvanised} from './power-yard.js'
import {solarTable,SOLAR} from './power-machines.js'

// The loose things in the yards of Dynamo Flats: fences, cable drums, spare
// parts. A car goes through all of them.
const dark=0x32393d,concrete=0xa9a498,wood=0x8a6a48,yellow=0xc99a35,red=0xa8392c,white=0xdcd9cf
const X90=rot(TAU/4),Z90=rot(0,0,TAU/4)

export const FENCE=7.8          // metres of one panel
// A panel of the fence around the high voltage, with three wires on top.
function fencePanel(sign){
  const parts=[part(0,1.15,0,FENCE,2.1,.04,0x8d9698,M.LOUVER,ID,'box',FENCE_MESH)]
  for(const x of [-FENCE/2+.05,0,FENCE/2-.05])parts.push(part(x,1.3,0,.09,2.6,.09,galvanised,M.METAL))
  for(const y of [.12,2.22])parts.push(part(0,y,0,FENCE,.06,.06,galvanised,M.METAL))
  for(const y of [2.36,2.5,2.62])parts.push({...part(0,y,0,FENCE,.02,.02,0x767e80,M.METAL),cosmetic:true})
  if(sign)parts.push(...placed(sign,vec(-FENCE/4,1.45,.06)))
  return parts
}
export const FENCE_MESH=110     // wire mesh, see render/materials/plant.js
// Along a rectangle, without the gaps {side,at,wide}. Sides as in plots.js.
export function fenceRound(kit,{x0,x1,z0,z1},gaps,sign){
  const runs=[[0,z0,z1,x0,rot(0,TAU/4)],[2,z0,z1,x1,rot(0,-TAU/4)],[3,x0,x1,z0,ID],[1,x0,x1,z1,ID]]
  let n=0
  for(const [side,from,to,at,q] of runs){
    const count=Math.floor((to-from)/FENCE)
    for(let i=0;i<count;i++){
      const t=(from+to)/2+(i-(count-1)/2)*FENCE
      if(gaps.some(g=>g.side===side&&Math.abs(g.at-t)<(g.wide+FENCE)/2))continue
      const [x,z]=side%2?[t,at]:[at,t]
      kit.prop('fence',x,z,vec(FENCE,2.66,.12),fencePanel(n++%4===1?sign:null),q).mass=.16
    }
  }
}
export function cableDrum(kit,x,z,yaw,color=wood){
  const parts=[part(0,1,0,2,.16,2,color,M.WOOD,X90,'barrel'),part(0,1,0,1.3,1,1.3,0x26292b,M.TIRE,X90,'barrel')]
  parts[0].p.z=-.55
  parts.push({...part(0,1,.55,2,.16,2,color,M.WOOD,X90,'barrel')},part(0,1,.66,.5,.06,.5,dark,M.METAL,X90,'drum'))
  kit.prop('drum',x,z,vec(2,2,1.3),parts,rot(0,yaw)).mass=1.4
}
export function crates(kit,x,z,yaw){
  const parts=[part(0,.1,0,2.4,.18,1.5,wood,M.WOOD),part(-.5,.75,0,1.2,1.1,1.3,0xa07f55,M.WOOD),part(.68,.6,.05,.9,.8,1.1,0x957148,M.WOOD)]
  for(const s of [-.52,.52])parts.push(part(-.5,.75,s,1.24,.12,.32,wood,M.WOOD))
  kit.prop('crate',x,z,vec(2.4,1.3,1.5),parts,rot(0,yaw)).mass=.6
}
export function gasBottles(kit,x,z,yaw){
  const parts=[part(0,.08,0,1.7,.12,.8,dark,M.METAL)]
  for(let i=0;i<8;i++)parts.push(part((i%4-1.5)*.38,.86,(i>>2)*.36-.18,.26,1.46,.26,[red,0x4f7a5a,0x8d9698][i%3],M.METAL,ID,'drum'))
  for(const s of [-1,1])parts.push(part(s*.82,.8,0,.05,1.5,.7,yellow,M.METAL))
  kit.prop('crate',x,z,vec(1.7,1.6,.8),parts,rot(0,yaw)).mass=.7
}
export function barrier(kit,x,z,yaw,color=concrete){
  const parts=[part(0,.2,0,3,.4,.62,color,M.CONCRETE),part(0,.6,0,3,.5,.28,color,M.CONCRETE)]
  for(const s of [-1,1])parts.push({...part(s*.9,.62,.145,.5,.24,.02,red,M.MARK),cosmetic:true})
  kit.prop('barrier',x,z,vec(3,.86,.62),parts,rot(0,yaw)).mass=1.9
}
// A site cabin, and the relay houses of the switchyard.
export function cabin(kit,x,z,yaw,color,long=6){
  const parts=[part(0,1.5,0,long,2.7,2.6,color,M.LOUVER,ID,'box',FENCE_MESH-10),part(0,2.95,0,long+.3,.2,2.9,dark,M.METAL),part(0,.12,0,long-.4,.24,2.3,concrete,M.CONCRETE),
    part(long*.28,1.2,1.32,.95,2.1,.06,0x4b5a60,M.METAL),part(-long*.2,1.75,1.32,1.5,.9,.06,0x26363c,M.GLASS),part(-long*.32,3.3,0,1,.6,.9,0xb5b7b2,M.LOUVER)]
  kit.prop('cabin',x,z,vec(long,3.05,2.6),parts,rot(0,yaw)).mass=3.8
}
// Floodlights on a mast, for the yard at night.
export function floodMast(kit,x,z,yaw){
  const parts=[part(0,.25,0,.9,.5,.9,concrete,M.CONCRETE),part(0,6.6,0,.24,12.8,.24,galvanised,M.METAL,ID,'drum'),part(0,12.9,0,2.6,.14,.14,galvanised,M.METAL)]
  for(const s of [-1,0,1])parts.push(part(s*1,12.75,.25,.7,.5,.32,dark,M.METAL,rot(.5)),part(s*1,12.63,.4,.58,.38,.05,0xfff0cf,M.GLOW,rot(.5)))
  kit.prop('lantern',x,z,vec(.36,13,.36),parts,rot(0,yaw)).mass=.42
}
export const solar=(kit,x,z)=>{kit.prop('solar',x,z,SOLAR,solarTable()).mass=.32}
// Yellow posts keep lorries away from what they must not hit.
export function bollards(kit,points){
  for(const [x,z] of points){
    const parts=[part(0,.5,0,.24,1,.24,yellow,M.METAL,ID,'drum'),part(0,.72,0,.25,.16,.25,0x24292c,M.METAL,ID,'drum')]
    kit.prop('bollard',x,z,vec(.24,1,.24),parts).mass=.09
  }
}
// Pipes that wait for a repair, on sleepers.
export function pipeStack(kit,x,z,yaw){
  const parts=[]
  for(const s of [-1.8,1.8])parts.push(part(s,.1,0,.2,.2,2.6,wood,M.WOOD))
  for(const [y,z0] of [[.55,-.75],[.55,0],[.55,.75],[1.19,-.37],[1.19,.37]])parts.push(part(0,y,z0,.7,5.6,.7,0x7d8985,M.METAL,Z90,'drum'))
  kit.prop('pipes',x,z,vec(5.6,1.55,2.4),parts,rot(0,yaw)).mass=2.6
}
export function noticeBoard(kit,x,z,yaw,signs){
  const parts=[part(0,2.05,0,4.4,1.9,.1,white,M.METAL),part(-1.7,1,-.1,.12,2,.12,dark,M.METAL),part(1.7,1,-.1,.12,2,.12,dark,M.METAL),part(0,3.02,0,4.5,.08,.18,dark,M.METAL)]
  signs.forEach((sign,i)=>parts.push({...sign,p:vec(0,2.62-i*.55,.065)}))
  kit.prop('sign',x,z,vec(4.4,3.06,.3),parts,rot(0,yaw)).mass=.24
}
