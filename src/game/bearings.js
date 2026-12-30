import { H, clamp, vec, quat } from './common.js'

// A support has two faces. Cutting the girder above an intact column is
// just as effective as cutting the column beneath the girder.
function bearings(s,building,contact){
  const seen=new Set(),cells=[]
  const inv=s.q.clone().invert(),b=s.tower
  for(const anchor of contact.anchors){
    const {row,tile,hull}=anchor
    if(!tile.alive||seen.has(tile))continue
    const local=tile.p.clone().sub(s.p).applyQuaternion(inv)
    if(hull){
      local.sub(hull.p)
      for(const k of ['x','y','z'])local[k]=clamp(local[k],.001-hull.half[k],hull.half[k]-.001)
      local.add(hull.p)
    }
    const i=clamp(Math.floor((local.x+s.s.x*.5)/b.dx),0,b.nx-1)
    const j=clamp(Math.floor((local.z+s.s.z*.5)/b.dz),0,b.nz-1)
    const f=clamp(Math.floor((local.y+s.s.y*.5)/H),0,s.layers.length-1)
    const mate=s.layers[f].tiles[i*b.nz+j]
    if(!mate.alive)continue
    seen.add(tile)
    const area=building.dx*building.dz*(.6+.4*Math.min(tile.strength,mate.strength))
    cells.push({row,tile,mate,area,x:tile.p.dot(s.dir),z:tile.p.dot(s.axis)})
  }
  contact.anchors=cells
  return {building,cells,drop:0}
}

function measure(pad){
  let area=0,x=0,z=0
  for(const c of pad.cells){
    if(!c.tile.alive||!c.mate.alive||pad.building.rows[c.row.f]!==c.row)continue
    const a=c.area*(1-.165*(c.tile.boreHits||0))*(1-.165*(c.mate.boreHits||0))
    area+=a
    x+=c.x*a
    z+=c.z*a
  }
  pad.area=area
  if(area>0){pad.x=x/area;pad.z=z/area}
}

// Compute reactions of a simply supported span in its original pose. If
// the central bays were removed, use the mass centroid of the remaining
// patches instead of the centre of the original building envelope.
function reactions(s,h){
  const {foot,end}=h
  measure(foot)
  measure(end)
  if(h.hulls!==s.hulls){
    h.hulls=s.hulls
    const center=vec()
    let total=0
    for(const a of s.hulls){
      const m=a.s.x*a.s.y*a.s.z
      center.addScaledVector(a.p,m)
      total+=m
    }
    center.divideScalar(Math.max(1,total)).applyQuaternion(h.pose.q).add(h.pose.p)
    h.load=center.dot(s.dir)
    h.lateral=center.dot(s.axis)
  }
  const reach=Math.max(1,end.x-foot.x)
  end.demand=clamp((h.load-foot.x)/reach,.12,.88)
  foot.demand=1-end.demand
  for(const pad of [foot,end]){
    const twist=Math.abs(h.lateral-pad.z)/Math.max(s.s.x,s.s.z)
    pad.capacity=pad.area/(pad.demand*(1+1.55*twist))
    pad.initial??=pad.capacity
    pad.reserve=clamp(pad.capacity/Math.max(.001,pad.initial),0,1)
  }
}

export function brace(s,contact){
  const h=s.hanging=contact
  h.pose={p:s.p.clone(),q:s.q.clone(),angle:s.angle}
  h.foot=bearings(s,s.tower,s.foot)
  h.end=bearings(s,h.other,h)
  h.strain=0
  h.span=Math.max(2,h.at.clone().sub(s.foot.at).dot(s.dir))
  s.slip=0
  reactions(s,h)
}

export function carry(s,dt){
  const h=s.hanging,{foot,end,pose}=h
  reactions(s,h)
  // A yielded pad settles under the redistributed load. With too little
  // contact left, progressive crushing consumes the last of its travel.
  const reserve=Math.min(foot.reserve,end.reserve)
  h.strain+=Math.max(0,.39-reserve)*dt
  s.sliding=false
  if(!reserve||s.released||h.strain>.082){
    s.hanging=null
    s.released=true
    s.spin=Math.max(.12,s.spin)
    s.free=foot.reserve<.39
    s.velocity.y=Math.min(-.8,s.velocity.y)
    s.nextDust=s.age
    return false
  }
  let moved=0
  for(const pad of [foot,end]){
    const target=1.42*(1-pad.reserve)**1.35+(pad.reserve<.39?h.strain*8:0)
    const dy=target-pad.drop
    if(dy<=.0001)continue
    const step=Math.min(dy,1.52*dt,dy*4.9*dt)
    pad.drop+=step
    moved+=step
  }
  if(!moved){
    s.spin=0
    s.velocity.set(0,0,0)
    return true
  }
  s.sliding=true
  s.slip=Math.max(foot.drop,end.drop)
  const weak=end.drop>=foot.drop
  s.slipAt=weak?h.at:s.foot.at
  const pivot=weak?s.foot.at:h.at
  const change=(end.drop-foot.drop)/h.span
  const previous=s.p.clone()
  s.p.copy(pose.p).sub(pivot).applyQuaternion(quat().setFromAxisAngle(s.axis,change)).add(pivot)
  s.p.y-=Math.min(foot.drop,end.drop)
  s.velocity.copy(s.p).sub(previous).divideScalar(dt)
  const angle=pose.angle+change
  s.spin=(angle-s.angle)/dt
  s.angle=angle
  s.q.setFromAxisAngle(s.axis,s.angle)
  return true
}
