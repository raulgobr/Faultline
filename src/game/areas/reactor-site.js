import {vec,part,placed,link,rot,ID,TAU,MAT as M} from '../common.js'
import {hull,galvanised} from './power-yard.js'
import {piece} from './power-models.js'
import {FENCE,FENCE_MESH} from './power-props.js'
import {machine} from './reactor-models.js'

// What guards a nuclear power station and what waits in its yards: two fences
// with a lane between them, watch towers with cameras, the gate, sirens on masts,
// casks with old fuel, water tanks, and for visitors a model of all of it.
const dark=0x32393d,steel=0x4e595e,concrete=0xb4afa3,white=0xe0ddd3,red=0xa8392c,yellow=0xd2a03a,glass=0x26363c
const fine=a=>Object.assign(a,{fine:true})
const out=(angle,r,y=0)=>vec(Math.sin(angle)*r,y,Math.cos(angle)*r)

// --- the double fence ---------------------------------------------------------------
const LONG=2*FENCE
// Two lengths of fence as one loose thing: it falls as a whole, and there are half
// as many of them.
function doublePanel(sign){
  const parts=[part(0,1.15,0,LONG,2.1,.04,0x8d9698,M.LOUVER,ID,'box',FENCE_MESH)]
  for(const s of [-1,1])parts.push(piece('pwFence',galvanised,{at:vec(s*FENCE/2)}))
  if(sign)parts.push(...placed(sign,vec(-FENCE/2,1.45,.07)),...placed(sign,vec(-FENCE/2,1.45,-.07),rot(0,Math.PI)))
  return parts
}
// Around a rectangle without the gaps {side,at,wide}, sides as in plots.js. The runs
// are centred, so the corners are open by less than half a panel.
export function longFence(kit,{x0,x1,z0,z1},gaps,sign=null){
  let n=0
  for(const [side,from,to,at,q] of [[0,z0,z1,x0,rot(0,TAU/4)],[2,z0,z1,x1,rot(0,-TAU/4)],[3,x0,x1,z0,ID],[1,x0,x1,z1,ID]]){
    const count=Math.round((to-from)/LONG),step=(to-from)/count
    for(let i=0;i<count;i++){
      const t=from+(i+.5)*step
      if(gaps.some(g=>g.side===side&&Math.abs(g.at-t)<(g.wide+LONG)/2))continue
      const [x,z]=side%2?[t,at]:[at,t]
      kit.prop('fence',x,z,vec(LONG,2.66,.12),doublePanel(n++%3===1?sign:null),q).mass=.32
    }
  }
}

// --- watch towers and cameras ---------------------------------------------------------
// One of them as a member for gather() in power.js: a cabin with glass all around on
// four legs, a lamp that looks over the fence, and two cameras.
export function watchTower(x,z,yaw){
  const parts=[],high=8.4
  for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    parts.push(link(vec(sx*1.7,.1,sz*1.7),vec(sx*1.25,high,sz*1.25),.24,steel,M.METAL,'box'),part(sx*1.7,.2,sz*1.7,.7,.5,.7,concrete,M.CONCRETE))
    const [nx,nz]=[-sz,sx]
    for(const [y0,y1] of [[.4,4.2],[4.2,8]])parts.push(fine(link(vec(sx*(1.72-y0*.055),y0,sz*(1.72-y0*.055)),vec(nx*(1.72-y1*.055),y1,nz*(1.72-y1*.055)),.1,steel,M.METAL,'box')))
  }
  parts.push(part(0,high+.1,0,4.4,.2,4.4,dark,M.METAL),part(0,high+.75,0,3,1.1,3,0x6f7d72,M.LOUVER),part(0,high+1.85,0,2.9,1.1,2.9,glass,M.GLASS),part(0,high+2.6,0,3.9,.24,3.9,dark,M.METAL),part(0,high+2.85,0,2.4,.3,2.4,steel,M.METAL))
  for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]])parts.push(part(sx*1.44,high+1.85,sz*1.44,.12,1.2,.12,steel,M.METAL))
  for(const s of [-1,1]){
    parts.push(fine(part(s*2.15,high+1.15,0,.05,.05,4.3,yellow,M.METAL)),fine(part(0,high+1.15,s*2.15,4.3,.05,.05,yellow,M.METAL)))
    parts.push(machine('nuCamera',white,{at:vec(s*1.9,high+2.45,1.9),q:rot(0,s*.6)}))
  }
  parts.push(piece('pwCage',steel,{at:vec(0,.1,-1.95),q:rot(0,Math.PI),k:[1,high/10,1]}),part(.9,high+3.3,.9,.7,.6,.5,dark,M.METAL,rot(.4)),part(.9,high+3.24,1.16,.56,.46,.06,0xfff0cf,M.GLOW,rot(.4)))
  return {x,z,yaw,members:[{id:'tower',parts,hulls:[hull(0,high/2,0,2.6,high,2.6),hull(0,high+1.4,0,3.4,2.8,3.4)],mass:9,hp:74,on:[]}]}
}
// A horn on a mast, for the whole neighbourhood.
export function siren(kit,x,z,yaw){
  const parts=[part(0,.3,0,1,.6,1,concrete,M.CONCRETE),part(0,6.4,0,.26,12.4,.26,galvanised,M.METAL,ID,'drum'),machine('nuHorns',0xc9c4b4,{at:vec(0,12.2)}),part(.24,1.7,0,.3,.7,.5,0x8b9ca3,M.METAL)]
  kit.prop('siren',x,z,vec(.36,13.4,.36),parts,rot(0,yaw)).mass=.5
}

// --- the gate ---------------------------------------------------------------------------
export function gateHouse(kit,x,z,yaw){
  const parts=[part(0,.12,0,6.8,.24,4,concrete,M.CONCRETE),part(0,.8,0,6,1.2,3.2,0x9b9488,M.CONCRETE),part(0,2,0,5.9,1.2,3.1,glass,M.GLASS),part(0,2.85,0,7.2,.3,4.6,0x47606f,M.METAL),part(0,3.05,0,6,.12,3.4,dark,M.METAL)]
  for(const sx of [-1,0,1])for(const sz of [-1,1])parts.push(part(sx*2.95,1.7,sz*1.55,.12,2.2,.12,steel,M.METAL))
  parts.push(part(-2.2,1.4,1.62,.95,2.1,.06,0x4b5a60,M.METAL),machine('nuCamera',white,{at:vec(3,3.2,1.8),q:rot(0,.7)}))
  kit.prop('cabin',x,z,vec(6.4,3.1,3.6),parts,rot(0,yaw)).mass=7
}
// A barrier across a road: the arm is 6.4 m long and stands half open.
export function barrierArm(kit,x,z,yaw,lift=.02){
  const parts=[part(0,.55,0,.5,1.1,.5,yellow,M.METAL),part(0,1.15,0,.56,.12,.56,dark,M.METAL)],q=rot(0,0,lift)
  parts.push(...placed([part(3.1,0,.3,6.4,.12,.05,white,M.METAL),...[0,1,2,3].map(i=>part(.9+i*1.5,0,.3,.7,.125,.056,red,M.METAL)),part(-.7,0,.3,.8,.3,.12,dark,M.METAL)],vec(0,.98),q))
  kit.prop('barrier',x,z,vec(.6,1.2,.6),parts,rot(0,yaw)).mass=.4
}

// --- casks, water, a model --------------------------------------------------------------
export function cask(kit,x,z,yaw){
  kit.prop('cask',x,z,vec(3.1,5.7,3.1),[machine('nuCask',0xc2beb2,{mat:M.CONCRETE})],rot(0,yaw)).mass=95
}
// Clean water for the reactors in steel tanks, two in a row, with stairs and pipes.
export function waterTank(x,z){
  const r=4.4,h=9.6,parts=[part(0,.2,0,2*r+1.2,.4,2*r+1.2,concrete,M.CONCRETE,ID,'barrel'),part(0,h/2+.4,0,2*r,h,2*r,0xd3d8d6,M.METAL,ID,'barrel'),part(0,h+.5,0,2*r+.2,.24,2*r+.2,steel,M.METAL,ID,'barrel'),part(0,h+.85,0,r*1.3,.6,r*1.3,0xd3d8d6,M.METAL,ID,'barrel')]
  for(const y of [.32,.66])parts.push(part(0,h*y+.4,0,2*r+.12,.16,2*r+.12,0x9aa6a8,M.METAL,ID,'barrel'))
  parts.push(part(0,h*.5+.4,0,2*r+.05,1.1,2*r+.05,0x3f6b84,M.METAL,ID,'barrel'),piece('pwCage',steel,{at:out(2.4,r+.36,.3),q:rot(0,2.4),k:[1,h/10,1]}),link(vec(r-.2,1.3,0),vec(r+2.2,1.3,0),.6,0x4f7484,M.METAL,'drum'),part(r+1.2,1.3,0,.24,1,1,steel,M.METAL))
  return {x,z,members:[{id:'tank',parts,hulls:[0,1,2].map(i=>hull(0,h/2+.4,0,2*r*.97,h,r*1.06,rot(0,i*TAU/6))),mass:420,hp:120,on:[],burst:'water',brittle:false}]}
}
// The station at a scale of 1 to 40 on a plinth, for those who come to look.
export function plantModel(kit,x,z,yaw){
  const y=.95,parts=[part(0,.42,0,6.6,.84,4.4,0x8d6b52,M.WOOD),part(0,y-.06,0,6.4,.08,4.2,0x4c6a44,M.PLAIN),part(0,y-.015,.2,6.3,.02,.36,0x55585b,M.PLAIN)]
  const dome=(mx,mz)=>parts.push(part(mx,y+.43,mz,1,.86,1,white,M.PLAIN,ID,'barrel'),part(mx,y+.86,mz,1,1,1,white,M.PLAIN,ID,'orb'))
  dome(-.9,-1.1);dome(.45,-1.1)
  parts.push(part(-.2,y+1,-.35,.07,2,.07,0xc0503c,M.PLAIN,ID,'drum'),part(-.3,y+.25,-1.95,2.4,.5,.36,0x707c81,M.PLAIN),part(.95,y+.3,-.3,.65,.6,.5,0xb3b1a6,M.PLAIN),part(-1.5,y+.17,-.3,.55,.34,.42,0x47606f,M.PLAIN))
  for(const mz of [-1.35,.0,1.35])parts.push(machine('nuTower',white,{at:vec(2.35,y,mz),mat:M.PLAIN}))
  for(let i=0;i<4;i++)parts.push(fine(part(-2.6+i*.8,y+.12,1.3,.5,.24,.3,[0x8b999c,0xc99a35,0x9b4a35,0x6d8791][i],M.PLAIN)))
  // A rail around it, low enough for children.
  for(const sx of [-1,1])for(const sz of [-1,1])parts.push(part(sx*3.5,.5,sz*2.4,.06,1,.06,steel,M.METAL,ID,'drum'))
  for(const s of [-1,1])parts.push(part(0,.98,s*2.4,7.06,.05,.05,steel,M.METAL),part(s*3.5,.98,0,.05,.05,4.86,steel,M.METAL))
  kit.prop('model',x,z,vec(6.6,2.4,4.4),parts,rot(0,yaw)).mass=3
}
// A flat round basin in which the water of the canal clears, with its bridge.
export function clarifier(x,z,r=6.4){
  const n=20,parts=[Object.assign(part(0,.5,0,2*r,.12,2*r,0x4d6b68,M.GLASS,ID,'barrel'),{water:true}),part(0,.3,0,2*r,.1,2*r,0x6f6a5c,M.CONCRETE,ID,'barrel'),
    part(0,.9,0,1.1,1.9,1.1,concrete,M.CONCRETE,ID,'barrel'),part(0,1.6,0,2*r+1,.14,.9,0x55595b,M.METAL)]
  for(const s of [-1,1])parts.push(fine(part(0,2.1,s*.45,2*r+1,.05,.05,yellow,M.METAL)))
  for(let i=0;i<n;i++)parts.push(part(...out(i/n*TAU,r,.7).toArray(),2*r*Math.tan(Math.PI/n)+.1,1,.36,0xa39d90,M.CONCRETE,rot(0,i/n*TAU)))
  // Its floor carries whoever climbs in, one box of the wall is as long as two pieces of it.
  const hulls=[0,1,2].map(i=>hull(0,.28,0,2*r*.97,.56,r*1.06,rot(0,i*TAU/6))).concat(hull(0,1.6,0,2*r+1,.14,.9))
  for(let i=0;i<n;i+=2){const a=(i+.5)/n*TAU;hulls.push({p:out(a,r,.7),s:vec(4*r*Math.tan(Math.PI/n),1,.5),q:rot(0,a)})}
  return {x,z,members:[{id:'basin',parts,hulls,mass:85,hp:130,on:[],burst:'water'}]}
}
// A tower of steel for the drill of the fire brigade, with a hose drying in it.
export function drillTower(x,z){
  const parts=[],h=15
  for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]])parts.push(part(sx*1.8,h/2,sz*1.8,.26,h,.26,red,M.METAL),part(sx*1.8,.2,sz*1.8,.8,.5,.8,concrete,M.CONCRETE))
  for(let y=3.4;y<h;y+=3.7){
    parts.push(part(0,y,0,3.9,.14,3.9,0x55595b,M.METAL))
    for(const s of [-1,1])parts.push(fine(link(vec(-1.8,y-3.3,s*1.8),vec(1.8,y,s*1.8),.12,red,M.METAL,'box')),part(s*1.85,y+1,0,.05,.05,3.7,yellow,M.METAL),part(0,y+1,s*1.85,3.7,.05,.05,yellow,M.METAL))
  }
  parts.push(part(1.86,h*.55,0,.1,h*.8,2.6,0x8d6b52,M.WOOD),part(-.9,h*.52,-1.2,.16,h*.86,.16,0xd8cda8,M.PLAIN))
  return {x,z,members:[{id:'drill',parts,hulls:[hull(0,h/2,0,3.8,h,3.8)],mass:16,hp:86,on:[]}]}
}
