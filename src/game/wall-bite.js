import {MAT,TAU,vec,quat,part,clamp} from './common.js'

const Z=vec(0,0,1)
// Openings of a bay for each style of facade: how many, half the wall between
// two of them, sill and head in metres. A coarse copy of facade-layout.js.
// Styles without an entry are glass from edge to edge.
const openings={brick:[2,.62,.69,3.46],1:[2,.29,.89,3.3],2:[2,.53,.8,3.12],3:[2,.3,.74,3.1],4:[2,.44,.92,3.2]}
const SHARDS=70          // parts that shots may add to one bay
const stone={rim:[0xb7a990,0x857663,0x56493e,0x9c9080],bed:0x7d7265,mat:MAT.WALL}
const brick={rim:[0x8a4a38,0x6d3c2e,0xa8705a,0xb59a88],bed:0x6a4a3d,mat:MAT.WALL}

// Whether a hit on the front of a tower met solid wall and not a window.
export function solidWall(hit){
  const a=hit.part,b=hit.obj
  if(!a||a.mat<MAT.FACADE||a.mat>=MAT.ROOF)return !!a&&a.mat!==MAT.GLASS
  if(hit.row.f===0)return false
  const layout=openings[b.residential?'brick':b.style]
  if(!layout)return false
  const [count,pier,sill,head]=layout,at=hit.p.clone().sub(a.p).applyQuaternion(a.q.clone().invert())
  const up=at.y+a.s.y*.5,cell=a.s.x/count,across=((at.x+a.s.x*.5)%cell+cell)%cell
  return up<sill||up>head||across<pier||across>cell-pier
}

function chips(tile,hit,rng){
  const n=hit.normal.clone().normalize(),q=quat().setFromUnitVectors(Z,n)
  const look=hit.obj.residential&&hit.part?.mat>=MAT.FACADE&&hit.part.mat<MAT.ROOF?brick:stone
  return {look,add(center,x,y,out,w,h,d,color,turn,shape){
    if(tile.shards>=SHARDS)return
    tile.shards=(tile.shards||0)+1
    const p=vec(x,y,out).applyQuaternion(q).add(center),tilt=q.clone().multiply(quat().setFromAxisAngle(Z,turn))
    tile.parts.push(Object.assign(part(p.x,p.y,p.z,w,h,d,color,look.mat,tilt,shape),{detail:true,cosmetic:true,pitting:true}))
  },pick:()=>look.rim[Math.floor(rng()*look.rim.length)]}
}
// One pellet: a dark pit with a pale, broken lip.
export function pit(hit,rng){
  const {add,look,pick}=chips(hit.tile,hit,rng),r=.034+.03*rng(),turn=rng()*TAU
  add(hit.p,0,0,.003,r*2.5,r*2.1,.004,look.bed,turn,'rock')
  add(hit.p,0,0,.006,r*1.3,r*1.1,.004,0x1b1917,turn+1,'rock')
  const a=rng()*TAU
  add(hit.p,Math.cos(a)*r*1.2,Math.sin(a)*r*1.2,.004,r*1.5,r*.7,.012,pick(),a+1.5,'rock')
}
// Pellets that arrive close together tear out one wide and shallow bite. Its
// bed is raw, soot lies in the middle, and loose pieces stand up at the rim.
export function bite(hit,share,rng){
  const {add,look,pick}=chips(hit.tile,hit,rng),R=.17+.24*clamp(share,0,1),turn=rng()*TAU
  for(let i=0;i<3;i++){
    const a=turn+i*TAU/3,x=Math.cos(a)*R*.34,y=Math.sin(a)*R*.3
    add(hit.p,x,y,.003+.001*i,R*(1.45+.3*rng()),R*(1.1+.4*rng()),.004,look.bed,rng()*TAU,'rock')
  }
  for(let i=0;i<2;i++)add(hit.p,(rng()-.5)*R*.4,(rng()-.5)*R*.4,.008+.001*i,R*(.95-.3*i),R*(.7-.2*i),.004,i?0x181614:0x3a322c,rng()*TAU,'rock')
  const rim=9+Math.round(6*share)
  for(let i=0;i<rim;i++){
    const a=turn+(i+.7*rng())*TAU/rim,r=R*(.78+.34*rng()),w=R*(.2+.3*rng())
    add(hit.p,Math.cos(a)*r,Math.sin(a)*r*.86,.007,w,w*(.45+.35*rng()),.016+.03*rng(),pick(),a+TAU/4+rng()-.5,rng()<.5?'rock':'glass')
  }
}
