import {MAT as M,ID,part,placed,quat,vec} from './common.js'
import {LIVERIES,TYPES} from './airliner-types.js'
import {section,shapeOf,stationAt} from './airliner-shape.js'
import {bakedParts,cube,legsOf} from './airliner-parts.js'

// What an airliner is made of when it meets the ground or a building: hulls for the
// solver, and the pieces it breaks into with their mass, their fuel and what shows at
// the torn ends. All of it lies in the space of the plane, see airliner-models.js.
const SIDES=[-1,1],NAMES=['nose','front','middle','rear','tail'],HULL_SHARE=[.075,.16,.235,.14,.09]
const WING_SHARE=.11,ENGINE_SHARE=.08
const Y=vec(0,1),AROUND=ID.clone().setFromAxisAngle(Y,Math.PI)

function barrelAt(type,z0,z1){
  const {w,yc,up,down}=section(type,(z0+z1)*.5)
  return {at:vec(0,yc+(up-down)*.5,(z0+z1)*.5),s:vec(w*2,up+down,z1-z0)}
}
function wingAt(type,side){
  const {wing,tip}=shapeOf(type),a=wing[0],b=wing.at(-1),x0=side*a[0],x1=side*(b[0]+(tip?.[1]??0)),z0=a[1],z1=Math.max(b[1]+b[2],a[1]+a[2])
  return {at:vec((x0+x1)*.5,(a[3]+b[3])*.5,(z0+z1)*.5),s:vec(Math.abs(x1-x0),Math.abs(b[3]-a[3])+a[4]*.7,z1-z0)}
}
// {name,at,s,mass,fuel} of every piece, engines last.
export function layoutOf(type){
  const t=TYPES[type],cuts=[t.nose,...shapeOf(type).cuts,t.tail],engines=t.engines.length*2
  return [
    ...NAMES.map((name,i)=>({name,...barrelAt(type,cuts[i],cuts[i+1]),mass:t.mass*HULL_SHARE[i],fuel:name==='middle'?8:0,from:cuts[i],to:cuts[i+1]})),
    ...SIDES.map(side=>({name:side<0?'wingL':'wingR',side,...wingAt(type,side),mass:t.mass*WING_SHARE,fuel:9})),
    ...t.engines.flatMap(([x,y,z,r],i)=>SIDES.map(side=>({name:'engine',side,index:i,at:vec(side*x,y,z+r*(t.propellers?2:.8)),s:vec(r*2,r*2,r*(t.propellers?5:3.6)),mass:t.mass*ENGINE_SHARE/engines,fuel:2})))
  ]
}
// ---- boxes for the solver ----
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const tilt=(yaw,roll)=>quat().setFromAxisAngle(Y,yaw).multiply(quat().setFromAxisAngle(vec(0,0,1),roll))
// The wing between two stations as a box that follows its sweep.
function panel(wing,x0,x1,side,thin=1){
  const a=stationAt(wing,x0),b=stationAt(wing,x1),dx=x1-x0,za=a[1]+a[2]*.45,zb=b[1]+b[2]*.45,dz=zb-za,dy=b[3]-a[3]
  return hull(side*(x0+x1)*.5,(a[3]+b[3])*.5,(za+zb)*.5,Math.hypot(dx,dz),Math.max(.22,(a[4]+b[4])*.45*thin),(a[2]+b[2])*.42,tilt(-side*Math.atan2(dz,dx),side*Math.atan2(dy,dx)))
}
// By the piece they belong to, in the names of areas/airport-planes.js.
const solids=new Map()
export function solidsOf(type){
  if(solids.has(type))return solids.get(type)
  const t=TYPES[type],s=shapeOf(type),cuts=[t.nose,...s.cuts,t.tail],tip=s.wing.at(-1)[0],kink=s.wing.at(-2)[0]
  const barrel=(i,k)=>{const {at,s:size}=barrelAt(type,cuts[i],cuts[i+1]);return hull(0,at.y,at.z,size.x*k,size.y*k,size.z)}
  const [,,,root]=s.fin[0],fin=s.fin[1],[q0,q1]=s.stabiliser,out={}
  t.engines.forEach(([x,y,z,r],i)=>{for(const side of SIDES)out['eng'+(side<0?'L':'R')+(i||'')]=[hull(side*x,y,z+r*(t.propellers?2:.6),r*1.7,r*1.7,r*(t.propellers?5:3))]})
  for(const side of SIDES)out['wing'+(side<0?'L':'R')]=[panel(s.wing,Math.max(s.wing[0][0],t.r*.8),kink,side),panel(s.wing,kink,tip,side)]
  Object.assign(out,{mid:[barrel(2,.88)],front:[barrel(1,.88)],nose:[barrel(0,.84)],rear:[barrel(3,.88)],tail:[barrel(4,.84),
    hull(0,(root+fin[3])*.5,(s.fin[0][1]+s.fin[0][2]*.5+fin[1]+fin[2]*.5)*.5,.4,fin[3]-root,(s.fin[0][2]+fin[2])*.42),
    hull(0,(q0[3]+q1[3])*.5,(q0[1]+q0[2]*.5+q1[1]+q1[2]*.5)*.5,q1[0]*1.9,.3,(q0[2]+q1[2])*.42)]})
  for(const g of legsOf(type)){
    // The hull above it ends where the leg begins.
    const r=g.wheels[0][3],top=Math.min(g.hinge,g.kind==='nose'?section(type,g.z).yc-section(type,g.z).down*.9:g.hinge)
    out['gear'+(g.kind==='nose'?'N':g.side<0?'L':'R')+(g.id.replace(/\D/g,''))]=[hull(g.x,top*.5,g.z,r*2.4,top,r*(g.kind==='bogie'?4:2))]
  }
  solids.set(type,out)
  return out
}
export const hullsOf=type=>Object.values(solidsOf(type)).flat()
// ---- what the pieces look like ----
// The torn end of the hull at z: rags, ribs and wires, then rows of seats and the dark.
function opening(type,l,paint,z,way,deep){
  const t=TYPES[type],{w,yc,up,down}=section(type,z),h=(up+down)*.5,y=yc+(up-down)*.5,q=way>0?ID:AROUND,out=[]
  const lies=(shape,w,h,d,z,color=l.hull,mat=M.PLAIN,param=paint)=>part(0,y,z,10*w,10*h,10*d,color,mat,q,shape,param)
  out.push(lies('airTorn',w*.985,h*.985,t.r*.75,z))
  const pitch=t.r>2.4?.86:.8,rows=t.cargo?1:Math.min(3,Math.floor(deep*.5/pitch)),long=t.cargo?Math.min(3.2,deep*.5):pitch
  for(let i=0;i<rows;i++)out.push(lies(t.cargo?'airBay':t.r>2.4?'airCabinWide':'airCabin',w*.97,h*.97,long,z-way*(.25+(i+.5)*long),l.accent,M.CAB,0))
  out.push(part(0,y,z-way*(.3+rows*long),w*1.86,.06,h*1.86,0x090a0b,M.CAB,quat().setFromAxisAngle(vec(1),Math.PI/2),'barrel'))
  return out
}
// What belongs to a piece, and what one sees inside once it has come off.
function looksOf(type,l,paint,list,piece){
  const {name,side}=piece
  if(name==='engine'){
    const e=list.engines[piece.index*2+(side<0?0:1)]
    return {parts:placed([...e.cowl??[],...e.sleeve??[],...e.blades],e.at),inside:[]}
  }
  const own=list.pieces.find(a=>a.id===name[0].toUpperCase()+name.slice(1)).parts,moving=test=>list.movers.filter(test).flatMap(a=>placed(a.parts,a.at)),{from,to}=piece,deep=to-from
  if(side){
    const [x,z,chord,y,thick]=shapeOf(type).wing[0]
    return {parts:[...own,...moving(a=>a.side===side&&a.kind!=='elevator')],
      inside:x>.2?[part(side*x,y,z,10*Math.min(1.4,chord*.2),10*thick,10*chord,l.hull,M.PLAIN,side>0?ID:AROUND,'airRoot',paint)]:[]}
  }
  return {parts:name==='tail'?[...own,...moving(a=>a.kind==='elevator'||a.kind==='rudder')]:own,
    inside:[...name!=='nose'?opening(type,l,paint,from,-1,deep):[],...name!=='tail'?opening(type,l,paint,to,1,deep):[]]}
}
const cache=new Map()
// The pieces of a modelled plane. Planes in the same paint share the lists. `inside` is
// hidden while the plane is whole.
export function bakedPieces(type,livery,number){
  const list=bakedParts(type,livery,number),known=cache.get(list)
  if(known)return known
  const l=LIVERIES[livery],paint=list.whole[0].param,out=layoutOf(type).map(a=>{
    const back=a.at.clone().negate(),{parts,inside}=looksOf(type,l,paint,list,a)
    return {...a,parts:placed(parts,back),inside:placed(inside,back)}
  })
  cache.set(list,out)
  return out
}
// Seats that fall out of a torn cabin.
export const benchParts=(livery,k=1)=>[cube('airBench',{hull:LIVERIES[livery].accent},0,.86*k)]
