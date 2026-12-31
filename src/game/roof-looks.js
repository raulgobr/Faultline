import {MAT as M,ID,part,rot,vec} from './common.js'
import {closeUps} from './close-ups.js'
import {closeCrown,closeMount} from './close-bays.js'

// What a roof looks like. The parts of a crown carry the physics: boxes that
// are hit, cut at the edge of a hole and thrown about. A part with a `look` is
// drawn by one or more baked models instead (tools/models/roofs*.mjs), chosen
// here whenever the roof is packed, so a cut parapet keeps whole stones.
// `turn` counts quarter turns: the model's +z looks along +z, +x, -z or -x.
export const TURNS=[0,1,2,3].map(k=>k?rot(0,k*Math.PI/2):ID)
export const NORMALS=[[0,1],[1,0],[0,-1],[-1,0]]
export const looks=(a,look,turn=0)=>Object.assign(a,{look,turn})
const BAY=5.2,WALL=4.6,DARK=0x15191b
// Heights that the walls of a plant room were modelled at, in metres.
const HEIGHTS=[1.9,2.9,5.4,7.6]
const nearest=h=>HEIGHTS.reduce((best,v,i)=>Math.abs(Math.log(h/v))<Math.abs(Math.log(h/HEIGHTS[best]))?i:best,0)

// One length of parapet in bays, with an outlet for the rain on two sides.
function rim(a,out){
  const axis=a.turn%2?'z':'x',length=a.s[axis],n=Math.max(1,Math.round(length/BAY)),q=TURNS[a.turn]
  const stone=a.look==='rimStone'
  for(let i=0;i<n;i++){
    const p=a.p.clone()
    p[axis]+=((i+.5)/n-.5)*length
    out.push({p,s:vec(length/n,a.s.y,.32),q,color:a.color,mat:a.mat,shape:stone?'parapetStone':'parapetMetal',param:0})
    if(i===1&&a.turn%2)out.push({p,s:vec(5.2,.75,.32),q,color:a.color,mat:M.METAL,shape:'parapetScupper',param:0})
  }
}
const inside=(p,parts,own)=>parts.some(b=>b!==own&&b.look==='plant'&&
  Math.abs(p.x-b.p.x)<b.s.x/2&&Math.abs(p.y-b.p.y)<b.s.y/2&&Math.abs(p.z-b.p.z)<b.s.z/2)
// The box of a plant room becomes the dark behind its louvres.
function plant(a,out,parts){
  const {p,s}=a,kind=nearest(s.y)
  out.push({...a,color:DARK,mat:M.PLAIN})
  for(let turn=0;turn<4;turn++){
    const axis=turn%2?'z':'x',length=s[axis],[nx,nz]=NORMALS[turn],n=Math.max(1,Math.round(length/WALL))
    const x=p.x+nx*s.x/2,z=p.z+nz*s.z/2
    if(length<.6||inside(vec(x+nx*.3,p.y,z+nz*.3),parts,a))continue
    for(let i=0;i<n;i++){
      const at=vec(x,p.y,z),door=a.door&&!turn&&i===(n>1?1:0)&&s.y>1.4
      at[axis]+=((i+.5)/n-.5)*length
      out.push({p:at,s:vec(length/n,s.y,.16),q:TURNS[turn],color:a.color,mat:M.METAL,shape:(door?'plantDoor':'plantWall')+kind,param:0})
    }
  }
}
// Two pipes with a cable tray between them are one model, hung on the left one.
function pipes(a,out){
  const n=Math.max(1,Math.round(a.s.z/5))
  for(let i=0;i<n;i++)out.push(part(a.p.x+.3,a.p.y,a.p.z+((i+.5)/n-.5)*a.s.z,.84,.24,a.s.z/n,a.color,M.METAL,ID,'pipeRun'))
}
// What a collapse has cut to a smaller piece keeps its plain look.
const uncut=(a,s)=>Math.abs(a.s.x*a.s.z-s.x*s.z)<.4
const flat=(shape,s)=>(a,out)=>out.push(uncut(a,s)?{...a,s,q:TURNS[a.turn],shape}:a)
const draw={rimStone:rim,rimMetal:rim,plant,pipes,hidden(){},
  stairTop:flat('stairTop',vec(5.64,.16,3.28)),roofDoor:flat('roofDoor',vec(1.14,2.19,.06))}

// The list as it is drawn. Without a look nothing changes and nothing is copied.
export function dressed(parts){
  if(!parts.some(a=>a.look))return parts
  const out=[]
  for(const a of parts)if(a.look)draw[a.look](a,out,parts);else out.push(a)
  return out
}
const near=a=>closeUps.has(a.shape)?{...a,shape:closeUps.get(a.shape)}:a
closeCrown((b,parts)=>dressed(parts).map(near))
closeMount((site,parts)=>parts.map(a=>a.shape==='roofRim'||a.shape==='corniceCorner'?near(a):a))

// From the next street on, the models give way to the boxes they stand for.
const plain={roofBarrel:'barrel',roofLid:'cone',condenser:'box',condenserFan:'drum',airHandler:'box',coolingTower:'box',chimney:'box',solarRow:'box',ductRun:'box'}
export const distant=(a,far)=>plain[a.shape]&&!a.fadeTrim?{...a,shape:far&&a.shape==='roofBarrel'?'drum':plain[a.shape]}:a
// What throws the shadow: a box, unless light falls through the thing or round
// it. Tiles and drains lie flat and throw none.
const airy=new Set(['roofStand','roofDeck','hoarding','windowCrane','mastHead','solarRow','ductRun','roofDishes','roofVents','coolingTower','chimney','skylight'])
const casts={roofBarrel:'drum',roofLid:'cone',roofPath:null,roofDrain:null,condenserFan:null}
export const castShape=a=>airy.has(a.shape)?a.shape:a.shape in casts?casts[a.shape]:'box'
export const castRoof=(batch,parts)=>{for(const a of parts){const shape=castShape(a);if(shape)batch.add(shape,a.p,a.s,a.q)}}
// The simple picture without a graphics card knows boxes, drums and cones.
export const simple=a=>a.cosmetic&&castShape(a)!=='box'?null:distant(a)
export const isTank=a=>a.mat===M.WOOD&&(a.shape==='roofBarrel'||a.shape==='barrel')
