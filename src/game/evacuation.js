import {vec,UP,H,clamp} from './common.js'
import {pavement} from './crowd-routing.js'
import {gravity} from './gravity.js'

const down=vec(0,-1,0)

export function outerSide(tower,hole){
  const place=hole.i===0||hole.i===tower.nx-1?'x':'z'
  return {place,side:Math.sign(hole.p[place]-tower[place])||1}
}

// Each real entrance sits on the third bay of its wall. Keep the route
// attached to that cell so a late hit can close the door before arrival.
export function doorway(b,place,side,offset,hole){
  const x=place==='x', other=x?'z':'x'
  const i=x?(side<0?0:b.nx-1):Math.min(2,b.nx-1)
  const j=x?Math.min(2,b.nz-1):(side<0?0:b.nz-1)
  if(!hole&&b.rows[0].tiles&&!b.rows[0].tiles[i*b.nz+j]?.alive)return
  const p=vec(b.x,b.base,b.z)
  p[place]+=side*((x?b.w:b.d)*.5+.66)
  p[other]=(hole?hole.p[other]:b[other]+((x?j:i)+.5-(x?b.nz:b.nx)*.5)*(x?b.dz:b.dx))+offset
  if(hole)p.y=hole.p.y-H*.5+.09
  return p
}

// Solve for time of contact with the lower surface, including the upward
// push at takeoff. Re-evaluate the endpoint if a neighbouring roof catches
// the arc. A closing speed over 13.5 m/s is fatal in Crowd.move().
function landing(crowd,start,velocity){
  const physics=crowd.arena.physics
  const field=crowd.arena.craters
  let floor=pavement(start.x,start.z,field),roof
  let at,seconds
  for(let n=0;n<3;n++){
    const disc=velocity.y**2+2*gravity*(start.y-floor)
    if(disc<=0)return
    seconds=(velocity.y+Math.sqrt(disc))/gravity
    at=start.clone().addScaledVector(velocity,seconds)
    const local=pavement(at.x,at.z,field)
    const surface=physics?.ray?.(at.clone().setY(start.y+.84),down,start.y+1.5-Math.min(0,local),null,true)
    const last=floor
    if(surface&&surface.obj?.kind!=='ground'){
      if(surface.obj?.kind!=='tower'||Math.abs(surface.p.y-surface.obj.top)>.19)return
      roof=surface.obj
      floor=roof.top
    }else{
      roof=null
      floor=local
    }
    if(Math.abs(last-floor)<.03)break
    if(n===2)return
  }
  if(start.y-floor<.27||velocity.y**2+2*gravity*(start.y-floor)>13.25**2)return
  at.y=floor
  if(roof){
    if(crowd.indoors>=16||Math.abs(at.x-roof.x)>roof.w*.5-.4||Math.abs(at.z-roof.z)>roof.d*.5-.4)return
    // The downward probe checks the feet. Give the rest of the body the
    // same clearance from the parapet and plant as the onward route.
    if(!floorPlan(roof,roof.rows.length)?.clear(at,at))return
  }else if(crowd.occupied(at,.5))return
  // Follow the descending arc instead of checking only the opening. A
  // canopy, wire or scaffold can block an otherwise clear landing.
  if(physics?.ray){
    const last=start.clone().addScaledVector(UP,1.04),dir=vec()
    for(let i=1;i<=3;i++){
      const t=seconds*i/3
      at.copy(start).addScaledVector(velocity,t)
      at.y+=1.04-.5*gravity*t*t
      const distance=dir.subVectors(at,last).length()
      if(physics.ray(last,dir.normalize(),distance,null,true))return
      last.copy(at)
    }
  }
  return {floor,roof}
}

function supportedRoute(job){
  const {tower:b,hole,room,floor=0}=job
  if(!b.rows.length||job.cancelled)return false
  if(job.inLobby)return true
  if(!b.rows[floor])return false
  if(room){
    if(job.row!==b.rows[floor]||!hole&&!room.tile.alive)return false
    if(floor>0&&!b.rows[floor-1].tiles[room.tile.i*b.nz+room.tile.j]?.alive)return false
  }
  return true
}

// A temporarily occupied threshold is different from the loss of all four
// door bays. Retry only when an intact route and door still exist.
export function canWaitForDoor(job){
  if(job.hole||!supportedRoute(job))return false
  const b=job.tower
  return !!(doorway(b,'x',1,0)||doorway(b,'x',-1,0)||
            doorway(b,'z',1,0)||doorway(b,'z',-1,0))
}

export function planExit(crowd,job){
  const {tower:b,hole,floor=0,place,side,offset=0}=job
  if(!supportedRoute(job))return
  if(hole){
    if(hole.alive||!b.rows[floor].tiles.includes(hole))return
    const p=doorway(b,place,side,offset,hole)
    const land=landing(crowd,p,job.velocity)
    if(land)return {p,place,side,land}
    return
  }
  const other=place==='x'?'z':'x'
  for(const [axis,sign] of [[place,side],[place,-side],[other,1],[other,-1]]){
    const p=doorway(b,axis,sign,offset)
    if(!p||crowd.exitBlocked(p,.42,b))continue
    const beyond=p.clone()
    beyond[axis]+=sign*1.17
    if(crowd.exitBlocked(beyond,.38,b))continue
    return {p,place:axis,side:sign}
  }
}

// A floor is supported by the ceiling slab of the bay beneath it.
// Place four waypoints in each supported cell so the middle column is
// bypassed on either side. Cache the graph until either floor changes.
const paths=new WeakMap()
const axis=vec()
function roofObstacles(b){
  const boxes=[]
  for(const a of b.crown||[]){
    if(a.cosmetic)continue
    // Keep the narrow edge of parapets, pipes and long plant housings.
    // Project the local half-axes once when the roof graph is rebuilt.
    let rx=.38, ry=0, rz=.38
    for(const k of ['x','y','z']){
      axis.set(0,0,0)
      axis[k]=a.s[k]*.5
      if(a.q)axis.applyQuaternion(a.q)
      rx+=Math.abs(axis.x)
      ry+=Math.abs(axis.y)
      rz+=Math.abs(axis.z)
    }
    if(a.p.y-ry>b.top+1.6||a.p.y+ry<b.top+.12)continue
    boxes.push({p:a.p,rx,rz})
  }
  return boxes
}
export function floorPlan(b,f){
  const row=b.rows[f],below=b.rows[f-1]
  if(!row&&!below)return null
  // The roof and the top occupied storey can both be active. Their
  // routes need distinct cache entries even though they share a slab.
  const key=row||b
  const old=paths.get(key)
  if(old&&old.f===f&&old.scar===row?.scar&&old.under===below?.scar&&
    (row||old.roofDeck===below&&old.crown===b.crown))return old
  const w=b.nx*2,d=b.nz*2
  const dx=b.dx*.5,dz=b.dz*.5,x0=b.x-b.w*.5,z0=b.z-b.d*.5
  const nodes=Array(w*d), posts=[]
  for(const tile of row?.tiles||[])if(tile.alive){
    for(const a of tile.parts)if(a.pillar){
      posts.push({p:a.p,r:.38+Math.hypot(a.s.x,a.s.z)*.5})
    }
  }
  const boxes=row?null:roofObstacles(b)
  const clear=(a,b)=>{
    const x=b.x-a.x,z=b.z-a.z
    for(const post of posts){
      const rx=post.p.x-a.x,rz=post.p.z-a.z
      const t=clamp((rx*x+rz*z)/(x*x+z*z||1),0,1)
      if((rx-x*t)**2+(rz-z*t)**2<post.r**2)return false
    }
    if(boxes){
      // Test both footprint axes and the segment normal. This also covers
      // a single waypoint and the diagonal from a landing to its first node.
      const mx=(a.x+b.x)*.5,mz=(a.z+b.z)*.5,ax=Math.abs(x),az=Math.abs(z)
      for(const {p,rx,rz} of boxes){
        const dx=p.x-mx,dz=p.z-mz
        if(Math.abs(dx)>rx+ax*.5||Math.abs(dz)>rz+az*.5)continue
        if(Math.abs(dx*z-dz*x)<=rx*az+rz*ax)return false
      }
    }
    return true
  }
  const join=(a,b)=>{
    if(a&&b&&clear(a.p,b.p)){a.links.push(b);b.links.push(a)}
  }
  for(let i=0;i<w;i++)for(let j=0;j<d;j++){
    if(f&&!below?.tiles[(i>>1)*b.nz+(j>>1)]?.alive)continue
    const p=vec(x0+(i+.5)*dx,b.base+H*f,z0+(j+.5)*dz)
    if(!clear(p,p))continue
    const index=i*d+j,n=nodes[index]={p,links:[]}
    if(i)join(n,nodes[index-d])
    if(j)join(n,nodes[index-1])
  }
  const plan={nodes,clear,f,scar:row?.scar,under:below?.scar,w,d,x0,z0,dx,dz}
  if(!row){plan.roofDeck=below;plan.crown=b.crown}
  paths.set(key,plan)
  return plan
}

export function shelterPath(plan,start,goal){
  const {x0,z0,dx,dz,d,nodes,clear}=plan
  const i=Math.floor((start.x-x0)/dx),j=Math.floor((start.z-z0)/dz)
  let origin,dist=Infinity
  for(let u=i&~1;u<=(i|1);u++)for(let v=j&~1;v<=(j|1);v++){
    const n=nodes[u*d+v]
    if(!n)continue
    const r=n.p.distanceToSquared(start)
    if(r<dist&&clear(start,n.p)){origin=n;dist=r}
  }
  if(!origin)return []
  const queue=[origin], visited=new Set(queue)
  let best=origin
  dist=origin.p.distanceToSquared(goal)
  for(let k=0;k<queue.length;k++){
    const node=queue[k]
    for(const next of node.links){
      if(visited.has(next))continue
      next.parent=node
      visited.add(next)
      queue.push(next)
      const r=next.p.distanceToSquared(goal)
      if(r<dist){best=next;dist=r}
    }
  }
  const route=[]
  for(let n=best;n!==origin;n=n.parent)route.push(n.p)
  route.push(origin.p)
  return route.reverse()
}
