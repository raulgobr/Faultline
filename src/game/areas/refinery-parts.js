import {vec,rot,part,link,placed,ID,MAT as M} from '../common.js'
import {inscriptions} from '../labels.js'
import {works} from './works-models.js'

// Small vocabulary for the works at Cinder Point: shapes with their usual
// materials, solid boxes, and members that carry each other. Everything is in
// metres, in the frame of one structure with the ground at y=0.
export const paint={
  white:0xe8e1cf,cream:0xd6cba9,silver:0xc6cacc,zinc:0x9fa5a8,dull:0x80878a,rust:0x6a3e26,scale:0x59331f,soot:0x1d1a18,char:0x2b2623,
  iron:0x3a4348,dark:0x20262a,yellow:0xe4b01c,red:0xb5291c,blue:0x2d6390,teal:0x117d82,amber:0xf1b23c,green:0x44705a,
  concrete:0xaaa59a,stone:0x8f8a80,brick:0x7c4a38
}
export const QUARTER=Math.PI/2
const upright=rot(QUARTER)
export const box=(x,y,z,w,h,d,color,mat=M.METAL,q=ID)=>part(x,y,z,w,h,d,color,mat,q)
export const can=(x,y,z,d,h,color,mat=M.METAL,shape='barrel')=>part(x,y,z,d,h,d,color,mat,ID,shape)
export const tube=(a,b,d,color=paint.silver,mat=M.METAL)=>link(vec(...a),vec(...b),d,color,mat,'drum')
export const bar=(a,b,w,color=paint.iron,mat=M.METAL)=>link(vec(...a),vec(...b),w,color,mat,'box')
// A cylinder that lies along x or z.
export const lying=(x,y,z,d,length,color,along='x',mat=M.METAL,shape='barrel')=>
  part(x,y,z,d,length,d,color,mat,along==='x'?rot(0,0,QUARTER):upright,shape)
// The outline of a tank wall, a stair or a railing, stretched to its size.
export const shaped=(shape,x,y,z,w,h,d,color,turn=0,mat=M.METAL)=>part(x,y,z,w,h,d,color,mat,turn?rot(0,turn):ID,shape)
// What nobody sees from beyond 150 m, and what is too thin to be hit.
export const fine=a=>Object.assign(a,{fine:true})
export const thin=a=>Object.assign(a,{cosmetic:true})
// Black and yellow, on whatever a lorry could run into.
export const hazard=(x,y,z,w,h,d,q=ID)=>part(x,y,z,w,h,d,paint.yellow,M.STRIPE,q)
// Pipe work turns its corners in a ball of the same width.
export function pipe(points,d,color=paint.silver){
  const list=[]
  for(let i=1;i<points.length;i++){
    list.push(tube(points[i-1],points[i],d,color))
    if(i<points.length-1)list.push(part(...points[i],d*1.02,d*1.02,d*1.02,color,M.METAL,ID,'ball'))
  }
  return list
}
// At night they are all that is seen of the works from the island.
export const lamp=(x,y,z,size=.34)=>part(x,y,z,size,size*.55,size,0xffdca2,M.GLOW)
export const railing=(x,y,z,d)=>fine(thin(works(d>11?'worksRim':'worksRound',paint.yellow,{at:vec(x,y,z),k:d>11?[d/16,1,d/16]:[d/7,1,d/7]})))
export const fence=(x,y,z,length,turn=0)=>fine(thin(works('worksRail',paint.yellow,{at:vec(x,y,z),q:rot(0,turn),k:[length/3,1,1]})))
export const ladder=(x,y,z,h,turn=0,color=paint.yellow)=>fine(thin(works('worksCage',color,{at:vec(x,y,z),q:rot(0,turn),k:[1,h/9,1]})))
export const words=(text,x,y,z,w,h,color,q=ID)=>{
  const at=inscriptions.indexOf(text)
  if(at<0)throw Error('Not in areas/names.js: '+text)
  return thin(part(x,y,z,w,h,.018,color,M.SIGN,q,'box',at))
}
// A round platform with grating, brackets, railing and a lamp.
export function deck(x,y,z,d,lit=true){
  const list=[works('worksDeck',paint.teal,{at:vec(x,y,z),k:[d/7,1,d/7]}),railing(x,y,z,d)]
  if(lit)list.push(lamp(x+d*.46,y+1.25,z),lamp(x-d*.34,y+1.25,z-d*.34))
  return list
}

export const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
// Two crossed boxes stand in for a cylinder.
export const roundHull=(x,y,z,d,h)=>d<5?[hull(x,y,z,d*.9,h,d*.9)]:[hull(x,y,z,d*.72,h,d*.72),hull(x,y,z,d*.72,h,d*.72,rot(0,QUARTER*.5))]
export const member=(id,on,parts,rest)=>({id,on,parts,...rest})
function shifted(vessel,at,q){
  const {x,y,z}=vec(vessel.x??0,vessel.y??0,vessel.z??0).applyQuaternion(q).add(at)
  return {...vessel,x,y,z}
}
// Moves the members of one model to another place in the same structure. The
// ids get a prefix, so that several of a kind can share a structure.
export function moved(members,x,z,prefix='',turn=0){
  const at=vec(x,0,z),q=rot(0,turn),own=new Set(members.map(m=>m.id))
  return members.map(m=>({...m,id:prefix+m.id,on:(m.on??[]).map(id=>own.has(id)?prefix+id:id),
    parts:placed(m.parts,at,q),...m.hulls&&{hulls:placed(m.hulls,at,q)},...m.vessel&&{vessel:shifted(m.vessel,at,q)}}))
}
