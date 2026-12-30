// Switchback stairs in the stairwell of a floor plan. Two flights of twelve
// risers lead from the landing of one storey over a half landing to the next.
// What is drawn are real treads. What carries the player is a smooth slope
// through their front edges, so walking up or down never shakes the picture.
import {H,MAT as M,ID,part,rot,vec} from './common.js'

export const RISERS=12, RISE=H/(2*RISERS), GOING=.29, FLIGHT=1.26
export const HEAD=2.5          // clear height of the house over the stairs
const RUN=(RISERS-1)*GOING, RAIL=.95, SLAB=.2, SHELL=.16
const tread=0x8f8b84, soffit=0xc9c4b8, steel=0x3a4349, grip=0x6f7a80, plaster=0xb9b4a9

// Coordinates of a stairwell: u runs from the door end along the first
// flight, v across both flights, from the first to the second.
export class Well{
  constructor(core){
    this.core=core
    const {along}=core
    this.length=along.x?core.w:core.d
    this.width=along.x?core.d:core.w
    this.landing=(this.length-RUN)/2
    this.yaw=Math.atan2(along.x,along.z)
  }
  point(u,v,y){
    const {core:c}=this,a=u-this.length/2,b=v-this.width/2
    return vec(c.x+c.along.x*a+c.across.x*b,y,c.z+c.along.z*a+c.across.z*b)
  }
  box(u0,u1,v0,v1,y0,y1,color=0,mat=M.PLAIN){
    const p=this.point((u0+u1)/2,(v0+v1)/2,(y0+y1)/2),a=Math.abs(u1-u0),b=Math.abs(v1-v0),turn=!!this.core.along.x
    return part(p.x,p.y,p.z,turn?a:b,y1-y0,turn?b:a,color,mat)
  }
  // A plate that rises from (u0,y0) to (u1,y1). `under` is how far its upper
  // face lies below that line.
  slope(u0,y0,u1,y1,v0,v1,thick,under=0,color=0,mat=M.PLAIN){
    const run=u1-u0,rise=y1-y0,length=Math.hypot(run,rise),angle=Math.atan2(rise,Math.abs(run))
    const down=under+thick/2,nx=-rise/length*Math.sign(run),ny=Math.abs(run)/length
    const p=this.point((u0+u1)/2-nx*down,(v0+v1)/2,(y0+y1)/2-ny*down)
    return part(p.x,p.y,p.z,Math.abs(v1-v0),thick,length,color,mat,
      rot(-angle,this.yaw+(run<0?Math.PI:0)))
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
  const {length:L,width:W,landing:A}=well,B=A+RUN,mid=y+H/2,W2=W-FLIGHT
  const parts=[],solids=[]
  for(let n=1;n<RISERS;n++){
    const u=A+(n-1)*GOING,back=B-(n-1)*GOING
    parts.push(well.box(u-.02,u+GOING,0,FLIGHT,y+n*RISE-RISE-.03,y+n*RISE,tread,M.CONCRETE),
      well.box(back+.02,back-GOING,W2,W,mid+n*RISE-RISE-.03,mid+n*RISE,tread,M.CONCRETE))
  }
  parts.push(well.box(B,L,0,W,mid-SLAB,mid,tread,M.CONCRETE),
    well.slope(A,y,B,mid-RISE,0,FLIGHT,.12,.03,soffit),
    well.slope(B,mid,A,y+H-RISE,W2,W,.12,.03,soffit))
  solids.push(well.slope(A-GOING,y,B,mid,0,FLIGHT,SLAB),well.slope(B+GOING,mid,A,y+H,W2,W,SLAB),
    well.box(B,L,0,W,mid-SLAB,mid))
  // Both railings stand in the gap between the flights.
  for(const [v,u0,y0,u1,y1] of [[FLIGHT+.03,A-.06,y+RISE-.035,B,mid],[W2-.03,B+.06,mid+RISE-.035,A,y+H]]){
    // Upright boxes end where the flight ends. A slanted plate would reach
    // out over the landing with its lower corner.
    for(let k=0;k<4;k++){
      const a=k/4,b=(k+1)/4,rise=y1-y0
      solids.push(well.box(u0+(u1-u0)*a,u0+(u1-u0)*b,v-.02,v+.02,y0+rise*a,y0+rise*b+RAIL))
    }
    parts.push(well.slope(u0,y0+RAIL,u1,y1+RAIL,v-.025,v+.025,.05,0,grip,M.METAL),
      well.slope(u0,y0+RAIL/2,u1,y1+RAIL/2,v-.012,v+.012,.03,0,steel,M.METAL))
    for(let k=0;k<4;k++){
      const t=.02+k*.32,u=u0+(u1-u0)*t,foot=y0+(y1-y0)*t
      parts.push(well.box(u-.02,u+.02,v-.02,v+.02,foot-.06,foot+RAIL-.02,steel,M.METAL))
    }
  }
  if(closed){
    const wall=well.box(A+.02,A+.12,W2-.09,W,y,y+H-.4,plaster,M.WALL)
    parts.push(wall)
    solids.push(wall)
  }
  return {parts,solids}
}

// Where the stairs end, a rail closes the side that would lead further up.
export function lastLanding(well,y){
  const {landing:A}=well,parts=[],bar=(h,t)=>parts.push(well.box(A-.03,A+.01,0,FLIGHT,y+h-t,y+h,t>.04?grip:steel,M.METAL))
  bar(RAIL,.05);bar(RAIL/2,.03)
  for(const v of [.03,FLIGHT/2,FLIGHT-.03])parts.push(well.box(A-.03,A+.01,v-.02,v+.02,y,y+RAIL-.02,steel,M.METAL))
  return {parts,solids:[well.box(A-.03,A+.01,0,FLIGHT,y,y+RAIL)]}
}

// The little house on the roof that the stairs come out of. `inside` is the
// room that has to stay free of everything else on the roof, `way` the path
// through whatever stands before its door.
export function stairHead(well,y,reach=1.2){
  const {length:L,width:W}=well,t=SHELL,top=y+HEAD,door=[.1,1.24],high=y+2.2
  const wall=(u0,u1,v0,v1,y0,y1)=>well.box(u0,u1,v0,v1,y0,y1,plaster,M.CONCRETE)
  const parts=[
    wall(-t,L+t,-t,0,y,top),wall(-t,L+t,W,W+t,y,top),wall(L,L+t,0,W,y,top),
    wall(-t,0,door[1],W,y,top),wall(-t,0,0,door[0],y,top),wall(-t,0,door[0],door[1],high,top),
    well.box(-t-.12,L+t+.12,-t-.12,W+t+.12,top,top+.16,0x7f8385,M.METAL)
  ]
  const leaf=well.box(-t/2-.03,-t/2+.03,door[0],door[1],y+.01,high,0x4d5a62,M.METAL)
  const box=(u0,u1,v0,v1)=>{
    const a=well.point(u0,v0,0),b=well.point(u1,v1,0)
    return {x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),z0:Math.min(a.z,b.z),z1:Math.max(a.z,b.z)}
  }
  // The end of the path has to be open ahead or to one side.
  const u=-t-reach,exits=[box(u-1,u,...door),box(u,u+1.1,door[1]+.1,door[1]+1.1),box(u,u+1.1,door[0]-1.1,door[0]-.1)]
  return {parts,leaf,inside:{...box(0,L,0,W),y0:y,y1:top},way:{...box(u,.02,door[0]-.05,door[1]+.05),y0:y,y1:high},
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
