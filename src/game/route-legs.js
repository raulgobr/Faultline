// The long part of a route, before the last street: straights, bends, changes
// of lane and, in front of a broken bridge, a turn in three moves. A leg knows
// its first pose and how far along the route it begins.
//
// `n` is the side that the vehicle steers to. A bend has a radius, a change of
// lane a `slip` in metres toward that side. `way` is -1 in reverse gear.
const bend=(x,z,fx,fz,nx,nz,radius,angle,way=1)=>({from:0,length:radius*angle,x,z,fx,fz,nx,nz,radius,slip:0,way})

const pose={x:0,z:0,fx:0,fz:0,scale:1}
export function legPose(leg,s,out=pose){
  const {x,z,fx,fz,nx,nz,radius,slip,way}=leg
  if(radius){
    const a=s/radius,sin=Math.sin(a),cos=Math.cos(a),r=radius*way
    out.x=x+r*(fx*sin+nx*(1-cos))
    out.z=z+r*(fz*sin+nz*(1-cos))
    out.fx=fx*cos+nx*sin
    out.fz=fz*cos+nz*sin
    out.scale=1
    return out
  }
  let side=0,slope=0
  if(slip){
    const t=Math.min(1,Math.max(0,s/leg.length))
    side=slip*t*t*(3-2*t)
    slope=slip*6*t*(1-t)/leg.length
  }
  const scale=1/Math.sqrt(1+slope*slope)
  out.x=x+fx*s*way+nx*side
  out.z=z+fz*s*way+nz*side
  out.fx=(fx+nx*slope)*scale
  out.fz=(fz+nz*slope)*scale
  out.scale=scale
  return out
}

// The leg at this distance. Look-ups come in order, so the last one is close.
export function legAt(r,d){
  const {legs}=r
  let i=Math.min(r.leg||0,legs.length-1)
  while(i>0&&d<legs[i].from)i--
  while(i+1<legs.length&&d>=legs[i+1].from)i++
  r.leg=i
  return legs[i]
}
export function transit(r,d,out){
  const leg=legAt(r,d)
  return legPose(leg,d-leg.from,out)
}

// Collects legs one after the other and keeps the pose at the end of the last.
export class Way{
  constructor(x,z,fx,fz){
    this.legs=[]
    this.length=0
    this.at={x,z,fx,fz,scale:1}
  }
  add(leg){
    if(leg.length<=1e-4)return
    leg.from=this.length
    this.length+=leg.length
    this.legs.push(leg)
    legPose(leg,leg.length,this.at)
    // Bends end on the axes of the street grid. Leave no rounding behind.
    if(Math.abs(this.at.fx)<1e-9)this.at.fx=0
    if(Math.abs(this.at.fz)<1e-9)this.at.fz=0
  }
  ahead(length,slip=0){
    const {x,z,fx,fz}=this.at,side=Math.sign(slip)||1
    this.add({from:0,length,x,z,fx,fz,nx:-fz*side,nz:fx*side,radius:0,slip:Math.abs(slip),way:1})
  }
  // `side` is 1 for a bend to the right.
  bend(side,radius,angle=Math.PI*.5,way=1){
    const {x,z,fx,fz}=this.at
    this.add(bend(x,z,fx,fz,-fz*side,fx*side,radius,angle,way))
  }
  // Forward, back and forward again, always toward the same side. With a gap or
  // a wreck in front it begins in reverse and takes no more road than it had.
  turnRound(side,radius,back=false){
    for(const way of back?[-1,1,-1]:[1,-1,1]){
      this.bend(side,radius,Math.PI/3,way)
      this.legs.at(-1).slow=true
    }
  }
  // Metres that this vehicle can still drive straight on before the line of
  // another street, measured along its heading.
  metresTo(x,z){
    const {at}=this
    return (x-at.x)*at.fx+(z-at.z)*at.fz
  }
  asideOf(x,z){
    const {at}=this
    return (z-at.z)*at.fx-(x-at.x)*at.fz
  }
}

// Fastest speed here that still allows for every bend and stop ahead. `grip`
// is the sideways acceleration that the vehicle holds.
const CREEP=2.9
export function paceLimit(r,limit,brake,grip){
  const {legs,travel}=r
  let i=legs.indexOf(legAt(r,travel))
  for(;i<legs.length;i++){
    const leg=legs[i],left=Math.max(0,leg.from-travel)
    if(left>0&&2*brake*left>limit*limit)break
    let top=limit
    if(leg.slow)top=CREEP
    else if(leg.radius)top=Math.sqrt(grip*leg.radius)
    else if(leg.slip)top=leg.length*Math.sqrt(grip/(6*leg.slip))
    if(top<limit)limit=Math.min(limit,Math.sqrt(top*top+2*brake*left))
    // The gear changes only at rest.
    const next=legs[i+1]
    if(next&&next.way!==leg.way)limit=Math.min(limit,Math.sqrt(2*brake*Math.max(0,next.from-travel-.02))+.25)
  }
  return limit
}
