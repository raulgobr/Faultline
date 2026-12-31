// Switchback stairs in the stairwell of a floor plan. Two flights of twelve
// risers lead from the landing of one storey over a half landing to the next.
// What is drawn are real treads. What carries the player is a smooth slope
// through their front edges, so walking up or down never shakes the picture.
import {H,MAT as M,ID,part,rot,vec} from './common.js'
import {ROOM,finish} from './room-kinds.js'
import {FITTINGS} from './room-fittings.js'

export const RISERS=12, RISE=H/(2*RISERS), GOING=.29, FLIGHT=1.26
export const HEAD=2.5          // clear height of the house over the stairs
const RAIL=.95, SLAB=.2, SHELL=.16
const SHORT=5, TIGHT=1         // a well shorter than this gets landings of one metre
const tread=0xa8a49b, soffit=0xe2ded4, steel=0x2c3234, grip=0x7a5234, plaster=0xb9b4a9, trim=0xd6d2c8
const LIGHT=[1,.86,.68]

// Coordinates of a stairwell: u runs from the door end along the first
// flight, v across both flights, from the first to the second.
export class Well{
  constructor(core){
    this.core=core
    const {along}=core
    this.length=along.x?core.w:core.d
    this.width=along.x?core.d:core.w
    // In the end bay of a small house the treads are a little shorter.
    this.going=this.length<SHORT?(this.length-2*TIGHT)/(RISERS-1):GOING
    this.run=(RISERS-1)*this.going
    this.landing=(this.length-this.run)/2
    this.yaw=Math.atan2(along.x,along.z)
  }
  point(u,v,y){
    const {core:c}=this,a=u-this.length/2,b=v-this.width/2
    return vec(c.x+c.along.x*a+c.across.x*b,y,c.z+c.along.z*a+c.across.z*b)
  }
  box(u0,u1,v0,v1,y0,y1,color=0,mat=M.PLAIN,param=0){
    const p=this.point((u0+u1)/2,(v0+v1)/2,(y0+y1)/2),a=Math.abs(u1-u0),b=Math.abs(v1-v0),turn=!!this.core.along.x
    return part(p.x,p.y,p.z,turn?a:b,y1-y0,turn?b:a,color,mat,ID,'box',param)
  }
  // The same with one of the finishes that rooms are made of.
  lined(kind,color,...at){return this.box(...at,color,M.ROOM,finish(kind))}
  // A plate that rises from (u0,y0) to (u1,y1). `under` is how far its upper
  // face lies below that line.
  slope(u0,y0,u1,y1,v0,v1,thick,under=0,color=0,kind=ROOM.PAINT){
    const run=u1-u0,rise=y1-y0,length=Math.hypot(run,rise),angle=Math.atan2(rise,Math.abs(run))
    const down=under+thick/2,nx=-rise/length*Math.sign(run),ny=Math.abs(run)/length
    const p=this.point((u0+u1)/2-nx*down,(v0+v1)/2,(y0+y1)/2-ny*down)
    return part(p.x,p.y,p.z,Math.abs(v1-v0),thick,length,color,M.ROOM,
      rot(-angle,this.yaw+(run<0?Math.PI:0)),'box',finish(kind))
  }
  // The whole flight between two heights as one baked model, which stands in
  // for `count` plain parts when the eye is near. Its gap is at one side.
  model(v0,v1,y,back,count){
    const {across,along}=this.core,right=Math.sign(across.x*along.z-across.z*along.x)
    const p=this.point(this.length/2,(v0+v1)/2,y+H/4)
    return {count,part:part(p.x,p.y,p.z,v1-v0,H/2,this.run,tread,M.ROOM,rot(0,this.yaw+(back?Math.PI:0)),right>0?'flightA':'flightB',finish(ROOM.RAW))}
  }
  // A thing on the wall at the far side of the landing, facing the first flight.
  hung(name,u,y,color,param=finish(ROOM.MODEL)){
    const [,cy,cz,w,h,d]=FITTINGS[name],p=this.point(u,this.width-cz,y+cy),{across}=this.core
    return part(p.x,p.y,p.z,w,h,d,color,M.ROOM,rot(0,Math.atan2(-across.x,-across.z)),name,param)
  }
  // The part of every floor slab that is left out for the flights.
  opening(){
    const a=this.point(this.landing,0,0),b=this.point(this.length,this.width,0)
    return {x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),z0:Math.min(a.z,b.z),z1:Math.max(a.z,b.z),i:this.core.i,j:this.core.j}
  }
}

// The flights between the floor at height y and the next one. `closed` fills
// the corner below the second flight, where nothing leads further down.
export function flights(well,y,closed=false){
  const {length:L,width:W,landing:A,going}=well,B=A+well.run,mid=y+H/2,W2=W-FLIGHT
  const parts=[],solids=[],plain=[[],[]]
  for(let n=1;n<RISERS;n++){
    const u=A+(n-1)*going,back=B-(n-1)*going
    plain[0].push(well.lined(ROOM.RAW,tread,u-.02,u+going,0,FLIGHT,y+n*RISE-RISE-.03,y+n*RISE))
    plain[1].push(well.lined(ROOM.RAW,tread,back+.02,back-going,W2,W,mid+n*RISE-RISE-.03,mid+n*RISE))
  }
  // The edges of the floor above are cased, all around the opening.
  const under=y+H-.29,over=y+H-.004
  parts.push(well.lined(ROOM.PAINT,trim,A,L,-.01,.012,under,over),well.lined(ROOM.PAINT,trim,A,L,W-.012,W+.01,under,over),
    well.lined(ROOM.PAINT,trim,L-.012,L+.01,0,W,under,over),well.lined(ROOM.PAINT,trim,A-.01,A+.012,0,W,under,over),
    well.lined(ROOM.RAW,tread,B,L,0,W,mid-SLAB,mid))
  plain[0].push(well.slope(A,y,B,mid-RISE,0,FLIGHT,.12,.03,soffit))
  plain[1].push(well.slope(B,mid,A,y+H-RISE,W2,W,.12,.03,soffit))
  solids.push(well.slope(A-going,y,B,mid,0,FLIGHT,SLAB),well.slope(B+going,mid,A,y+H,W2,W,SLAB),
    well.box(B,L,0,W,mid-SLAB,mid))
  // Both railings stand in the gap between the flights.
  for(const [i,[v,u0,y0,u1,y1]] of [[FLIGHT+.03,A-.06,y+RISE-.035,B,mid],[W2-.03,B+.06,mid+RISE-.035,A,y+H]].entries()){
    // Upright boxes end where the flight ends. A slanted plate would reach
    // out over the landing with its lower corner.
    for(let k=0;k<4;k++){
      const a=k/4,b=(k+1)/4,rise=y1-y0
      solids.push(well.box(u0+(u1-u0)*a,u0+(u1-u0)*b,v-.02,v+.02,y0+rise*a,y0+rise*b+RAIL))
    }
    plain[i].push(well.slope(u0,y0+RAIL,u1,y1+RAIL,v-.03,v+.03,.045,0,grip,ROOM.VENEER))
    for(const h of [.2,.44,.68])plain[i].push(well.slope(u0,y0+h,u1,y1+h,v-.009,v+.009,.018,0,steel))
    for(let k=0;k<4;k++){
      const t=.02+k*.32,u=u0+(u1-u0)*t,foot=y0+(y1-y0)*t
      plain[i].push(well.lined(ROOM.PAINT,steel,u-.02,u+.02,v-.02,v+.02,foot-.06,foot+RAIL-.04))
    }
  }
  for(const [i,list] of plain.entries()){
    const whole=well.model(i?W2:0,i?W:FLIGHT,i?mid:y,i>0,list.length)
    for(const a of list)a.whole=whole
    parts.push(...list)
  }
  if(closed){
    const wall=well.lined(ROOM.PAINT,trim,A+.02,A+.12,W2-.09,W,y,y+H-.4)
    parts.push(wall)
    solids.push(wall)
  }
  return {parts,solids}
}

// Where the stairs end, a rail closes the side that would lead further up.
export function lastLanding(well,y){
  const {landing:A}=well,parts=[well.lined(ROOM.VENEER,grip,A-.04,A+.02,0,FLIGHT,y+RAIL-.045,y+RAIL)]
  for(const h of [.2,.44,.68])parts.push(well.lined(ROOM.PAINT,steel,A-.019,A-.001,0,FLIGHT,y+h-.018,y+h))
  for(const v of [.03,FLIGHT/2,FLIGHT-.03])parts.push(well.lined(ROOM.PAINT,steel,A-.03,A+.01,v-.02,v+.02,y,y+RAIL-.04))
  return {parts,solids:[well.box(A-.03,A+.01,0,FLIGHT,y,y+RAIL)]}
}

// On the landing hang the number of the storey and a hose in its cabinet.
export function landing(well,y,f){
  const u=well.landing/2,p=well.point(u,well.width-.008,y+2.02),{across}=well.core
  return {parts:[well.hung('hoseCabinet',u,y+1.12,0xb3231c),
    part(p.x,p.y,p.z,.36,.24,.012,0xeae6da,M.ROOM,rot(0,Math.atan2(-across.x,-across.z)),'box',finish(ROOM.BOARD,64+f%10))],solids:[]}
}
// Where the lights of one storey hang: over the door, on the wall of the half
// landing, and in the house on the roof.
function fittings(well,y,rises,last){
  const {length:L,width:W,landing:A}=well,list=[{u:A/2,v:W/2,y:y+H-.3,wall:false}]
  if(rises)list.push({u:L-.03,v:W/2,y:y+H/2+2.05,wall:true})
  if(last)list.push({u:L-.03,v:W/2,y:y+H+2.05,wall:true})
  return list
}
export function stairLights(...at){
  const [well]=at
  return fittings(...at).flatMap(({u,v,y,wall})=>wall?
    [well.lined(ROOM.STEEL,0xc9cbc9,u-.02,u+.03,v-.34,v+.34,y-.06,y+.06),well.lined(ROOM.LAMP,0xfff0d8,u-.05,u-.02,v-.32,v+.32,y-.045,y+.045)]:
    [well.lined(ROOM.STEEL,0xc9cbc9,u-.1,u+.1,v-.34,v+.34,y-.01,y+.04),well.lined(ROOM.LAMP,0xfff0d8,u-.08,u+.08,v-.32,v+.32,y-.03,y-.01)])
}
export function stairLamps(...at){
  const [well]=at
  return fittings(...at).map(({u,v,y})=>({p:well.point(u-.12,v,y-.1),color:LIGHT,power:1,reach:6.5,down:0}))
}

// The door of the house on the roof as it stands open.
export const openLeaf=(well,y)=>well.box(-SHELL-1.12,-SHELL,1.24,1.285,y+.01,y+2.18,0x4d5a62,M.METAL)

// The little house on the roof that the stairs come out of. `inside` is the
// room that has to stay free of everything else on the roof, `way` the path
// through whatever stands before its door.
export function stairHead(well,y,reach=1.2){
  const {length:L,width:W}=well,t=SHELL,top=y+HEAD,door=[.1,1.24],high=y+2.2
  const wall=(u0,u1,v0,v1,y0,y1)=>well.box(u0,u1,v0,v1,y0,y1,plaster,M.CONCRETE)
  const parts=[
    wall(-t,L+t,-t,0,y,top),wall(-t,L+t,W,W+t,y,top),wall(L,L+t,0,W,y,top),
    wall(-t,0,door[1],W,y,top),wall(-t,0,0,door[0],y,top),wall(-t,0,door[0],door[1],high,top),
    well.box(-t-.12,L+t+.12,-t-.12,W+t+.12,top,top+.16,0x7f8385,M.METAL),
    well.lined(ROOM.PAINT,trim,0,L,0,W,top-.03,top)
  ]
  const leaf=well.box(-t/2-.03,-t/2+.03,door[0],door[1],y+.01,high,0x4d5a62,M.METAL)
  const box=(u0,u1,v0,v1)=>{
    const a=well.point(u0,v0,0),b=well.point(u1,v1,0)
    return {x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),z0:Math.min(a.z,b.z),z1:Math.max(a.z,b.z)}
  }
  // The end of the path has to be open ahead or to one side.
  const u=-t-reach,exits=[box(u-1,u,...door),box(u,u+1.1,door[1]+.1,door[1]+1.1),box(u,u+1.1,door[0]-1.1,door[0]-.1)]
  return {parts,leaf,inside:{...box(-t,L+t,-t,W+t),y0:y,y1:top+.16},way:{...box(u,.02,door[0]-.05,door[1]+.05),y0:y,y1:high},
    exits:exits.map(a=>({...a,y0:y+.1,y1:y+1.8})),
    door:{p:well.point(-t,(door[0]+door[1])/2,y),dir:well.core.along.clone().negate()}}
}

const EPS=1e-4
// What is left of an upright box when a room is cut out of it.
export function carveBox(a,hole){
  const turned=Math.abs(a.q.y)>.5&&Math.abs(a.q.y)<.9
  const sx=turned?a.s.z:a.s.x,sz=turned?a.s.x:a.s.z,{p}=a
  let x0=p.x-sx/2,x1=p.x+sx/2,y0=p.y-a.s.y/2,y1=p.y+a.s.y/2,z0=p.z-sz/2,z1=p.z+sz/2
  if(x0>=hole.x1-EPS||x1<=hole.x0+EPS||y0>=hole.y1-EPS||y1<=hole.y0+EPS||z0>=hole.z1-EPS||z1<=hole.z0+EPS)return null
  const left=[],add=(ax,bx,ay,by,az,bz)=>{
    if(bx-ax<.02||by-ay<.02||bz-az<.02)return
    left.push({...a,q:ID,p:vec((ax+bx)/2,(ay+by)/2,(az+bz)/2),s:vec(bx-ax,by-ay,bz-az)})
  }
  if(hole.x0>x0){add(x0,hole.x0,y0,y1,z0,z1);x0=hole.x0}
  if(hole.x1<x1){add(hole.x1,x1,y0,y1,z0,z1);x1=hole.x1}
  if(hole.z0>z0){add(x0,x1,y0,y1,z0,hole.z0);z0=hole.z0}
  if(hole.z1<z1){add(x0,x1,y0,y1,hole.z1,z1);z1=hole.z1}
  if(hole.y1<y1)add(x0,x1,hole.y1,y1,z0,z1)
  if(hole.y0>y0)add(x0,x1,y0,hole.y0,z0,z1)
  return left
}
