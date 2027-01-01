import { H, UP, clamp, vec, placed } from './common.js'
import { makeBlock,breakTile,components,releaseGroup,chipBlock } from './block.js'
export { pruneRoof } from './roof-support.js'
export { pointVelocity, scrapeSections } from './section-contact.js'
export { breakTile,blastExposure } from './block.js'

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
// intervening slab must also carry bending loads between adjacent bays. `frail`
// is the share of its columns that a tower can spare less than the others.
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
    // A ragged top with next to nothing on it stands on what is left of it.
    if (loss >= .31 && mass > N*.25 || row===b.unsupported) {
      const divisor = Math.max(row.load,.01)
      const dir = vec(momentX/Math.max(1,mass)-rx/divisor,0,momentZ/Math.max(1,mass)-rz/divisor)
      const eccentricity = dir.length()
      const pressure = Math.min(.145, mass/N*.006)
      const bending = Math.min(.12, Math.hypot(dir.x/b.w,dir.z/b.d)*.45)
      const reserve = mass<N ? .085*(1-mass/N) : 0
      const failure = row===b.unsupported ? 1 : loss+pressure+bending+.055*offset/divisor+(b.frail??0)-.565-reserve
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

// Everything above the failed storey becomes one assembly in the frame it was
// built in. The storey itself stays between the two and is crushed by them.
export function shear(b, joint, source) {
  const first = joint.row.f
  const layers = b.rows.splice(first), seam = layers.shift(), crown = b.crown
  b.unsupported = null
  b.top = b.base+H*first
  b.crown = []
  b.levels = b.rows.length
  const s = makeBlock(b,layers,crown,b.top+H)
  const dir = joint.dir.clone()
  if (dir.lengthSq()<.1) dir.set(source.x-b.x,0,source.z-b.z).normalize()
  if (dir.lengthSq()<.1) dir.set(1,0,0)
  s.seam = seam
  s.dir = dir
  s.axis = vec().crossVectors(UP,dir)
  return s
}

export const chipSection = (s,p,radius,direction,round=false,isolated=[]) =>
  chipBlock(s,p,radius,direction,round,isolated,fracture)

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
