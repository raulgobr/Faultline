import { H, ID, UP, clamp, vec, quat, placed } from './common.js'
import { intactParts } from './district.js'
import { fractureDetail } from './fracture-detail.js'
import { sectionContact, pointVelocity } from './section-contact.js'
import { brace, carry } from './bearings.js'
import { weighSpan } from './masonry.js'
import { pruneRoof } from './roof-support.js'
import { pileContact } from './pile-contact.js'
import { bridgeContact } from './bridge-contact.js'
import { onLand,WATER } from './world.js'
export { pruneRoof } from './roof-support.js'
export { pointVelocity, scrapeSections } from './section-contact.js'

export function breakTile(row, tile) {
  if (!tile.alive) return false
  tile.alive = false
  row.load -= tile.strength
  row.scar++
  return true
}

export function nearestTile(tower, p) {
  let nearest, best = Infinity
  for (const row of tower.rows) {
    for (const tile of row.tiles) {
      if (!tile.alive) continue
      const d = p.distanceToSquared(tile.p)
      if (d < best) {
        nearest = {row, tile}
        best = d
      }
    }
  }
  return nearest
}

function nearTower(b, p, radius) {
  return b.rows.length && p.y < b.top + radius && p.y > b.base - radius &&
    Math.abs(b.x - p.x) < radius + b.w * .5 && Math.abs(b.z - p.z) < radius + b.d * .5
}

// One cutter pulse exhausts its energy on the first intact structural
// layer. Work in the hit structure's own frame, including tilted spans.
function cutDistance(center, radius, origin, dir) {
  let start = 0, end = Infinity
  for (const axis of ['x','y','z']) {
    const delta = center[axis] - origin[axis], extent = radius[axis]
    if (Math.abs(dir[axis]) < 1e-6) {
      if (Math.abs(delta) > extent) return Infinity
      continue
    }
    const a = (delta - extent) / dir[axis], b = (delta + extent) / dir[axis]
    start = Math.max(start, Math.min(a,b))
    end = Math.min(end, Math.max(a,b))
    if (start > end) return Infinity
  }
  return start
}

export function fracture(b, center, radius, cutDir, keep) {
  if (!nearTower(b, center, radius)) return []
  const broken = []
  let first,dist=Infinity
  const halfCell = vec(b.dx*.5+.19, H*.5+.12, b.dz*.5+.19)
  for (const row of b.rows) {
    const dy = (b.base + (row.f+.5)*H - center.y) * 1.13
    if (!cutDir && Math.abs(dy) > radius + .5) continue
    for (const tile of row.tiles) {
      if (!tile.alive || keep?.(tile)) continue
      if (cutDir) {
        const range=cutDistance(tile.p,halfCell,center,cutDir)
        if(range<dist){dist=range;first={row,tile}}
        continue
      } else {
        const dx = tile.p.x - center.x, dz = tile.p.z - center.z
        // Reinforced corners may survive blasts on the edge of the shock front.
        const reach = radius + .92 - .48*tile.strength
        if (dx*dx + dz*dz + dy*dy > reach*reach) continue
      }
      breakTile(row, tile)
      broken.push(tile)
    }
  }
  if(first&&breakTile(first.row,first.tile))broken.push(first.tile)
  return broken
}

// Six-way connectivity allows a bay to hang from the floor above. For a
// standing tower the first fill includes every route to the foundation.
// For a moving span we need the individual groups after a through-cut.
function components(b,rows,standing) {
  const N = b.nx * b.nz, size = N * rows.length
  const queue = new Int32Array(size), seen = new Uint8Array(size)
  let head = 0, end = 0
  const visit = k => {
    if (seen[k] || !rows[Math.floor(k/N)].tiles[k%N].alive) return
    seen[k] = 1
    queue[end++] = k
  }
  const fill = () => {
    while (head<end) {
      const k = queue[head++], cell = k%N
      if (cell >= b.nz) visit(k-b.nz)
      if (cell < N-b.nz) visit(k+b.nz)
      if (cell%b.nz) visit(k-1)
      if (cell%b.nz < b.nz-1) visit(k+1)
      if (k >= N) visit(k-N)
      if (k < size-N) visit(k+N)
    }
  }
  let grounded=-1
  if(standing&&size){
    for(let k=0;k<N;k++)visit(k)
    fill()
    for(let i=0;i<end;i++)grounded=Math.max(grounded,queue[i])
  }
  const groups=[]
  for (let k=standing?N:0;k<size;k++) {
    if (seen[k]) continue
    const start = head
    visit(k)
    if (head===end) continue
    fill()
    groups.push(queue.subarray(start,end))
  }
  return {groups,grounded:Math.floor(grounded/N)}
}

// Keep the detached members' pre-fracture geometry and material for the
// rubble pass. The original cells stay in the grid as holes.
function releaseGroup(rows,N,group,broken){
  const loose=[]
  for(const k of group){
    const row=rows[Math.floor(k/N)],tile=row.tiles[k%N]
    loose.push({...tile})
    breakTile(row,tile)
    broken.push(tile)
  }
  return loose
}

export function detachUnsupported(b,broken) {
  const N=b.nx*b.nz,isolated=[]
  const {groups,grounded}=components(b,b.rows,true)
  b.unsupported=null
  for(const group of groups){
    const first=Math.floor(group[0]/N)
    // A tower-wide shear is justified only above the last connected
    // storey. A tall corner can be larger than an entire floor by itself.
    if(first>grounded && group.length>N*.5){
      b.unsupported??=b.rows[first-1]
      continue
    }
    isolated.push(releaseGroup(b.rows,N,group,broken))
  }
  return isolated
}

// Weigh the intact floors from the roof down. A breach shifts the center of
// resistance away from the dead load. Where columns no longer line up, the
// intervening slab must also carry bending loads between adjacent bays.
export function weakestJoint(b) {
  let weakest = null
  const N = b.nx*b.nz
  let mass = 0, momentX = 0, momentZ = 0
  for (let f=b.rows.length-1; f>=0; f--) {
    const row = b.rows[f]
    if (!row.scar) {
      mass += N
      continue
    }
    let sumX = 0, sumZ = 0, rx = 0, rz = 0, offset = 0
    const below = b.rows[f-1]
    for (let i=0;i<N;i++) {
      const tile = row.tiles[i]
      if (!tile.alive) continue
      const x = tile.p.x-b.x, z = tile.p.z-b.z
      sumX += x
      sumZ += z
      rx += x*tile.strength
      rz += z*tile.strength
      if (below && !below.tiles[i].alive) offset += tile.strength
    }
    const loss = 1-clamp(row.load/row.capacity,0,1)
    if (loss >= .31 || row===b.unsupported) {
      const divisor = Math.max(row.load,.01)
      const dir = vec(momentX/Math.max(1,mass)-rx/divisor,0,momentZ/Math.max(1,mass)-rz/divisor)
      const eccentricity = dir.length()
      const pressure = Math.min(.145, mass/N*.006)
      const bending = Math.min(.12, Math.hypot(dir.x/b.w,dir.z/b.d)*.45)
      const reserve = mass<N ? .085*(1-mass/N) : 0
      const failure = row===b.unsupported ? 1 : loss+pressure+bending+.055*offset/divisor-.565-reserve
      if (failure >= 0 && (!weakest || failure>weakest.failure)) {
        const delay = clamp(.33-failure*.48-pressure*.7,.085,.31)
        weakest = {row,failure,delay,dir:dir.normalize(),loss,eccentricity}
      }
    }
    mass += N-row.scar
    momentX += sumX
    momentZ += sumZ
  }
  return weakest
}

const GRAVITY = 9.81
const axes = [vec(1,0,0), UP, vec(0,0,1)]

// Store the rotating assembly in its original local frame. Damage can then
// use exactly the same column, slab and roof attachment data after release.
export function shear(b, joint, source) {
  const first = joint.row.f, from = first+1
  const height = H*(b.rows.length-from), base = b.base+H*from
  const p = vec(b.x,base+height*.5,b.z)
  const parts = height ? placed(intactParts(b,from),p.clone().negate()) : []
  const dir = joint.dir.clone()
  if (dir.lengthSq()<.1) dir.set(source.x-b.x,0,source.z-b.z).normalize()
  if (dir.lengthSq()<.1) dir.set(1,0,0)
  const axis = vec().crossVectors(UP,dir)
  const width = Math.hypot(dir.x*b.w,dir.z*b.d)
  const reach = .5*(Math.abs(dir.x)*b.w+Math.abs(dir.z)*b.d)
  const layers = b.rows.splice(first), seam = layers.shift()
  const crown = b.crown
  b.unsupported = null
  b.top = b.base+H*first
  b.crown = []
  b.levels = b.rows.length
  // Moment of inertia divided by mass, first at the center of mass and
  // subsequently at the hinge via the parallel-axis theorem.
  const inertia = (height*height+width*width)/12
  const lever = clamp(joint.eccentricity,1,width*.34)
  const pancake = height < width*.48 || (joint.loss>.83 && joint.eccentricity<1.6)
  const spin = pancake ? .038 : (.16+.14*joint.loss)*Math.sqrt(150/inertia)
  const section = {p,q:quat(),parts,s:vec(b.w,height,b.d),center:p.clone(),base,dir,axis,layers,
    seam,crown,tower:b,kind:'falling',age:0,angle:0,spin,chips:0,reach,inertia,lever,
    velocity:vec(),pancake,foot:null,hanging:null,free:false}
  section.hulls = hulls(section)
  weighSpan(section)
  section.fractureParts = fractureDetail([],b,layers.flatMap(row=>row.tiles),section.center,true,parts)
  return section
}

// Merge adjacent intact floors and rectangular patches of live bays. The
// kinematic rigid body, weapon rays and contact solver all use these shapes,
// including openings cut out of the assembly after it starts moving.
function hulls(s) {
  const b = s.tower, result = []
  const add = (i,j,f,nx,nz,h)=>{
    const size = vec(nx*b.dx,h*H,nz*b.dz)
    const p = vec(i*b.dx-b.w*.5,f*H-s.s.y*.5,j*b.dz-b.d*.5).addScaledVector(size,.5)
    result.push({p,q:ID,s:size,offset:vec(),half:size.clone().multiplyScalar(.5)})
  }
  for (let k=0;k<s.layers.length;) {
    const row = s.layers[k]
    if (!row.scar) {
      const first = k
      while (k<s.layers.length && !s.layers[k].scar) k++
      add(0,0,first,b.nx,b.nz,k-first)
      continue
    }
    const used = new Uint8Array(row.tiles.length)
    const live = idx => row.tiles[idx].alive && !used[idx]
    for (let i=0;i<b.nx;i++) for (let j=0;j<b.nz;j++) {
      if (!live(i*b.nz+j)) continue
      let length = 1, width = 1
      while (j+length<b.nz && live(i*b.nz+j+length)) length++
      outer: while (i+width<b.nx) {
        for (let z=j;z<j+length;z++) if (!live((i+width)*b.nz+z)) break outer
        width++
      }
      for (let x=i;x<i+width;x++) used.fill(1,x*b.nz+j,x*b.nz+j+length)
      add(i,j,k,width,length,1)
    }
    k++
  }
  return result
}

// A radial blast can strike the edge of a tilted span. Test the surviving
// boxes, not the original envelope, so a charge in an opening can miss.
export function blastExposure(s,p,radius){
  if(!(radius>0))return 0
  const q=p.clone().sub(s.p).applyQuaternion(s.q.clone().invert())
  if(Math.abs(q.x)>=radius+s.s.x*.5||Math.abs(q.z)>=radius+s.s.z*.5||
     Math.abs(q.y)>=radius+s.s.y*.5)return 0
  let d2=radius*radius
  for(const hull of s.hulls){
    const x=Math.max(0,Math.abs(q.x-hull.p.x)-hull.half.x)
    const y=Math.max(0,Math.abs(q.y-hull.p.y)-hull.half.y)
    const z=Math.max(0,Math.abs(q.z-hull.p.z)-hull.half.z)
    d2=Math.min(d2,x*x+y*y+z*z)
    if(!d2)return 1
  }
  return 1-Math.sqrt(d2)/radius
}

// Step just inside the struck hull before choosing a cell on an edge.
// The same bore damage that weakens a column also weakens a bearing.
function pierce(s,point,dir){
  const b=s.tower
  point.addScaledVector(dir,.004)
  const i=clamp(Math.floor((point.x-b.x+b.w*.5)/b.dx),0,b.nx-1)
  const j=clamp(Math.floor((point.z-b.z+b.d*.5)/b.dz),0,b.nz-1)
  const row=s.layers[clamp(Math.floor((point.y-s.base)/H),0,s.layers.length-1)]
  const tile=row.tiles[i*b.nz+j]
  if(!tile.alive)return []
  tile.boreHits=(tile.boreHits||0)+1
  // chips records contacts for diagnostics. Only local damage can cut a bay.
  s.chips++
  if(tile.boreHits<(tile.strength>1?3:2))return []
  breakTile(row,tile)
  return [tile]
}

function splitIslands(s,tiles,isolated){
  const b=s.tower,N=b.nx*b.nz
  const {groups}=components(b,s.layers,false)
  if(groups.length<2)return
  // Keep the part still spanning the bearings, or the largest fragment
  // when the cut severed the span. Lost mates release it in carry().
  let keep=groups[0]
  const pads=s.hanging
  const mates=pad=>new Set(pad.cells.filter(c=>c.tile.alive&&c.mate.alive).map(c=>c.mate))
  const foot=pads&&mates(pads.foot),end=pads&&mates(pads.end)
  const member=k=>s.layers[Math.floor(k/N)].tiles[k%N]
  for(const g of groups){
    if(g.length>keep.length)keep=g
    if(!foot)continue
    if(g.some(k=>foot.has(member(k)))&&g.some(k=>end.has(member(k)))){
      keep=g
      break
    }
  }
  for(const g of groups)if(g!==keep)isolated.push(releaseGroup(s.layers,N,g,tiles))
}

export function chipSection(s,p,radius,direction,round=false,isolated=[]) {
  const inv = s.q.clone().invert()
  const center = p.clone().sub(s.p).applyQuaternion(inv).add(s.center)
  const b = {...s.tower,rows:s.layers,top:s.base+s.s.y,crown:s.crown}
  const dir=direction?.clone().applyQuaternion(inv)
  const tiles = round?pierce(s,center,dir):fracture(b,center,radius,dir)
  if (!tiles.length) return []
  if(!round)s.chips++
  splitIslands(s,tiles,isolated)
  s.looseRoof=pruneRoof(b,s.layers.at(-1))
  s.crown = b.crown
  s.hulls = hulls(s)
  weighSpan(s)
  s.parts = placed(intactParts(b),s.center.clone().negate())
  s.fractureParts = fractureDetail([],b,s.layers.flatMap(row=>row.tiles),s.center,true,s.parts)
  // A motionless span can still lose a bay to the cutter. Invalidate its
  // contact bounds even when this tick will not advance the rotation.
  if(s.frame)s.frame=frameOf(s)
  return tiles
}

// Separating axes of the moving box and axis-aligned building cells. Cache
// the moving projections once per frame, then test only nearby live bays.
function frameOf(s) {
  const basis = axes.map(n=>n.clone().applyQuaternion(s.q))
  const half = [s.s.x*.5,s.s.y*.5,s.s.z*.5]
  const radius = n => Math.abs(n.dot(basis[0]))*half[0]+Math.abs(n.dot(basis[1]))*half[1]+Math.abs(n.dot(basis[2]))*half[2]
  const normals = [...axes,...basis]
  for (const a of axes) for (const b of basis) {
    const n = vec().crossVectors(a,b)
    if (n.lengthSq()>.000001) normals.push(n.normalize())
  }
  const projections = normals.map(n=>({n,r:radius(n),
    x:Math.abs(n.dot(basis[0])),y:Math.abs(n.dot(basis[1])),z:Math.abs(n.dot(basis[2]))}))
  const low=vec(Infinity,Infinity,Infinity),high=vec(-Infinity,-Infinity,-Infinity)
  let bottom
  s.liveVolume=0
  for (const hull of s.hulls) {
    hull.offset.copy(hull.p).applyQuaternion(s.q)
    hull.x = projected(hull.half,projections[0])
    hull.y = projected(hull.half,projections[1])
    hull.z = projected(hull.half,projections[2])
    if(hull.offset.y-hull.y<low.y)bottom=hull
    for(const k of ['x','y','z']){
      low[k]=Math.min(low[k],hull.offset[k]-hull[k])
      high[k]=Math.max(high[k],hull.offset[k]+hull[k])
    }
    s.liveVolume+=hull.s.x*hull.s.y*hull.s.z
  }
  return {basis,half,low,high,bottom,projections,x:projections[0].r,y:projections[1].r,z:projections[2].r}
}

function projected(half,n) {
  return half.x*n.x+half.y*n.y+half.z*n.z
}

function closest(s,p,hull) {
  const point = s.p.clone()
  if (hull) point.add(hull.offset)
  const arm = p.clone().sub(point)
  const {basis} = s.frame
  const half = hull ? [hull.half.x,hull.half.y,hull.half.z] : s.frame.half
  for (let i=0;i<3;i++) point.addScaledVector(basis[i],clamp(arm.dot(basis[i]),-half[i],half[i]))
  return point
}

// A contact with the stump is a vertical non-penetration constraint. Solve
// for the lowest allowed center height across every overlapping slab below
// the hinge. A missing corner offers no fictitious support over the cut.
function seat(s) {
  const b = s.tower, f = s.frame
  if (!b.rows.length || s.p.y-f.y>b.top+.05) return null
  const dx = b.dx*.5, dz = b.dz*.5
  let high = -Infinity, at
  const anchors = []
  for (const hull of s.hulls) {
    if (s.p.y+hull.offset.y-hull.y>b.top+.05) continue
    for (let k=b.rows.length-1;k>=0;k--) {
      const limit = b.base+(k+1)*H+hull.y-hull.offset.y
      if (limit<Math.max(high-.02,s.p.y-.05)) break
      const row = b.rows[k]
      for (const tile of row.tiles) {
        if (!tile.alive) continue
        const x = s.p.x+hull.offset.x-tile.p.x, z = s.p.z+hull.offset.z-tile.p.z
        if (Math.abs(x)>hull.x+dx || Math.abs(z)>hull.z+dz) continue
        let level = limit
        for (const axis of f.projections) {
          const n = axis.n, lateral = x*n.x+z*n.z
          const reach = projected(hull.half,axis)+dx*Math.abs(n.x)+dz*Math.abs(n.z)+H*.5*Math.abs(n.y)
          if (Math.abs(n.y)<.00001) {
            if (Math.abs(lateral)>reach) {level=-Infinity;break}
          } else {
            const y = tile.p.y-hull.offset.y+(reach-Math.sign(n.y)*lateral)/Math.abs(n.y)
            if (y<level) level=y
          }
        }
        if (level<high-.02 || level<s.p.y-.05) continue
        if (level>high+.02) anchors.length = 0
        if (level>high) {
          high = level
          at = tile.p.clone().addScaledVector(UP,H*.5)
          at.x += Math.sign(s.dir.x)*dx
          at.z += Math.sign(s.dir.z)*dz
        }
        anchors.push({row,tile,hull})
      }
    }
  }
  if (!anchors.length) return null
  s.p.y = high
  return {anchors,at}
}

export function topple(s,dt) {
  s.age += dt
  s.motionStep=dt
  if (s.hanging && carry(s,dt)) {
    if(s.sliding)s.frame=frameOf(s)
    return
  }
  const last = s.p.clone(), half = s.s.y*.5
  const sin = Math.sin(s.angle), cos = Math.cos(s.angle)
  const airborne = s.free || s.deflected
  if (!airborne && !s.pancake) {
    // Initial eccentric loading buckles columns. Once the foot makes contact
    // gravity can brake or accelerate the roll about the new bearing edge.
    const arm = s.foot ? s.reach*.55 : -s.lever
    const inertia = s.inertia+(s.foot ? arm*arm+half*half : 0)
    const torque = GRAVITY*(half*sin-arm*cos)
    s.spin = clamp(s.spin+torque*dt/inertia,.035,1.4)
  }
  s.angle += s.spin*dt
  s.q.setFromAxisAngle(s.axis,s.angle)
  s.frame = frameOf(s)
  if (airborne) {
    s.p.addScaledVector(s.velocity,dt)
  } else {
    const origin = s.rollOrigin || s.center
    const travel = half*Math.sin(s.angle)+s.reach*(1-Math.cos(s.angle))
    s.p.set(origin.x,s.p.y+s.velocity.y*dt,origin.z).addScaledVector(s.dir,travel)
  }
  s.p.y -= GRAVITY*dt*dt
  const oldFoot = s.foot
  s.foot = seat(s)
  if (s.foot && !oldFoot) {
    if (s.deflected) {
      // Rebase at the new bearing. Reusing the old path would teleport
      // the horizontal correction back into the measured impact speed.
      const travel = half*Math.sin(s.angle)+s.reach*(1-Math.cos(s.angle))
      s.rollOrigin = s.p.clone().addScaledVector(s.dir,-travel)
      s.deflected = false
    }
    s.contactSpeed = Math.max(0,-s.velocity.y)+s.spin*s.reach
    s.spin *= .89
    s.touchdown = true
  }
  s.velocity.copy(s.p).sub(last).divideScalar(dt)
  if (!s.free && (s.angle>Math.PI*.5 || (oldFoot && !s.foot && s.angle>.35))) s.free = true
}

function towerContact(s,b) {
  const f = s.frame, p = s.p, dx = b.dx*.5, dz = b.dz*.5
  if (!b.rows.length || Math.abs(b.x-p.x)>b.w*.5+f.x || Math.abs(b.z-p.z)>b.d*.5+f.z ||
      p.y-f.y>b.top || p.y+f.y<b.base) return null
  let best = -Infinity, at, normal
  const anchors = []
  for (const hull of s.hulls) {
    const cx = p.x+hull.offset.x, cy = p.y+hull.offset.y, cz = p.z+hull.offset.z
    if (Math.abs(b.x-cx)>b.w*.5+hull.x || Math.abs(b.z-cz)>b.d*.5+hull.z) continue
    const start = Math.max(0,Math.floor((cy-hull.y-b.base)/H))
    const end = Math.min(b.rows.length,Math.floor((cy+hull.y-b.base)/H)+1)
    for (let k=start;k<end;k++) {
      const row = b.rows[k]
      for (const tile of row.tiles) {
        if (!tile.alive) continue
        const x = cx-tile.p.x, z = cz-tile.p.z, y = cy-tile.p.y
        if (Math.abs(x)>dx+hull.x || Math.abs(z)>dz+hull.z) continue
        let depth = Infinity, face, side
        for (const axis of f.projections) {
          const n = axis.n, d = n.x*x+n.y*y+n.z*z
          const overlap = projected(hull.half,axis)+dx*Math.abs(n.x)+H*.5*Math.abs(n.y)+dz*Math.abs(n.z)-Math.abs(d)
          if (overlap<depth) {
            depth = overlap
            face = n
            side = d<0 ? -1:1
            if (depth<0) break
          }
        }
        if (depth<0) continue
        anchors.push({row,tile,hull})
        if (depth<=best) continue
        best = depth
        at = closest(s,tile.p,hull)
        normal = face.clone().multiplyScalar(side)
      }
    }
  }
  return at && {at,normal,other:b,anchors}
}

// A narrow section can descend into an excavation. A broad slab spanning
// the same hole can land on the intact lip well before its centre reaches
// the bottom. Only sample the additional corners near disturbed terrain.
function touchdown(s,craters){
  const {p,frame}=s
  const low=p.y+frame.low.y
  if(low>(craters?.revision ? 1 : .16))return
  const at=closest(s,vec(p.x,-10000,p.z),frame.bottom)
  const level=(x,z)=>onLand(x,z) ? craters?.heightAt(x,z)??.16 : WATER
  at.y=level(at.x,at.z)
  let depth=at.y-low
  if(craters?.revision&&craters.list.some(c=>Math.abs(p.x-c.x)<frame.x+c.radius+1&&
       Math.abs(p.z-c.z)<frame.z+c.radius+1)){
    const point=vec()
    for(const h of s.hulls){
      if(p.y+h.offset.y-h.y>1)continue
      for(let i=0;i<8;i++){
        point.set(i&1?h.half.x:-h.half.x,i&2?h.half.y:-h.half.y,i&4?h.half.z:-h.half.z)
          .applyQuaternion(s.q).add(h.offset).add(p)
        if(point.y>1)continue
        const height=level(point.x,point.z)
        if(height-point.y<=depth)continue
        depth=height-point.y
        at.set(point.x,height,point.z)
      }
    }
    const correction=craters.peakContact?.(s,at,depth)
    if(correction>=0)return {at,other:null,normal:UP,correction}
  }
  if(depth>=0)return {at,other:null,normal:UP}
}

export function fallImpact(s,towers,sections=[],handled=null,ruins=[],bridges=[],craters=null) {
  if (s.hanging) return null
  if(ruins.length){
    const hit=pileContact(s,ruins)
    if(hit)return hit
  }
  if (s.foot && (s.pancake || s.free || (s.age>2 && s.spin<.04))) {
    return {at:s.foot.at,other:s.tower,normal:UP}
  }
  if(bridges.length){
    const hit=bridgeContact(s,bridges)
    if(hit)return hit
  }
  const ground=touchdown(s,craters)
  if(ground)return ground
  for (const b of towers) {
    if (b===s.tower) continue
    const contact = towerContact(s,b)
    if (contact) return contact
  }
  let scrape=null
  for (const other of sections) {
    if (s===other || handled?.has(other)) continue
    const impact=sectionContact(s,other)
    if(!impact)continue
    if(!impact.scrape)return impact
    if(!scrape||impact.depth>scrape.depth)scrape=impact
  }
  return scrape
}

// Resolve a moderate side impact into a lodged girder. The surviving load
// path at the contact and the stump both have to stay intact to keep it up.
export function braceImpact(s,contact) {
  const {at,other,anchors,normal} = contact
  if (!anchors || !s.foot || s.released || s.free || s.pancake || other.failure) return
  const lever = s.p.clone().sub(s.foot.at).dot(s.dir)
  if (lever<-.5 || at.clone().sub(s.p).dot(s.dir)<0) return
  const speed = pointVelocity(s,at)
  const closing = Math.max(0,-speed.dot(normal))
  const energy = s.layers.length*(closing*closing+.28*speed.lengthSq())
  const seat = anchors.find(({row})=>row.load>row.capacity*.59)
  if (!seat || energy>1320) return
  s.spin = 0
  s.velocity.set(0,0,0)
  const center = at.clone().addScaledVector(normal,-2)
  // Keep the buttresses actually under the leading edge. The wall just
  // above and behind them can spall without deleting the entire bearing.
  const supports=new Set(anchors.filter(a=>a.row===seat.row).map(a=>a.tile.i*other.nz+a.tile.j))
  const keep = t => supports.has(t.i*other.nz+t.j) && t.p.y<=seat.tile.p.y
  const chips=fracture(other,center,7.2,null,keep)
  brace(s,contact)
  return chips
}

// Partition the load and exposed surfaces along bay boundaries. These bounds
// include air and are never passed to the physics engine as solid blocks.
export function fragments(s) {
  const b = s.tower, pieces = []
  const depth = Math.max(2,Math.ceil(s.layers.length/5))
  for (let n=0;n<s.layers.length;n+=depth) {
    const top = Math.min(n+depth,s.layers.length)
    const iCut = Math.floor((b.nx+(n/depth%2))/2)
    const jCut = Math.floor((b.nz+(1-n/depth%2))/2)
    const group = (i,j) => +(i>=iCut)+2*(j>=jCut)
    const groups = [[],[],[],[]]
    for (let f=n;f<top;f++) for (const tile of s.layers[f].tiles) {
      if (tile.alive) groups[group(tile.i,tile.j)].push(tile)
    }
    for (let k=0;k<4;k++) {
      const tiles = groups[k]
      if (!tiles.length) continue
      const min = tiles[0].p.clone(), max = min.clone(), parts = [], roof = []
      for (const tile of tiles) {
        min.min(tile.p)
        max.max(tile.p)
        parts.push(...tile.parts,tile.slab)
      }
      if (top===s.layers.length) {
        for (const a of s.crown) {
          if (group((a.p.x-b.x+b.w*.5)/b.dx,(a.p.z-b.z+b.d*.5)/b.dz)===k) roof.push(a)
        }
        parts.push(...roof)
      }
      const size = max.clone().sub(min).add(vec(b.dx,H,b.dz)).multiplyScalar(.95)
      const center = min.lerp(max,.5)
      const p = center.clone().sub(s.center).applyQuaternion(s.q).add(s.p)
      const local = placed(parts,center.clone().negate())
      pieces.push({p,q:s.q.clone(),parts:local,tiles,roof,s:size})
    }
  }
  return pieces
}
