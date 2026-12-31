import {H,ID,UP,clamp,vec,quat} from './common.js'
import {fractureDetail} from './fracture-detail.js'
import {bayLoad} from './masonry.js'
import {pruneRoof,roofTile} from './roof-support.js'
import {moveFold} from './crumple.js'

// A severed part of a tower. It keeps the tower's grid of bays, so damage,
// contact and rendering all work on the same columns, slabs and panels that
// were standing a moment ago. Local coordinates are the original position in
// the city minus `center`, the middle of the bays it was made from.
const axes=[vec(1,0,0),UP,vec(0,0,1)]
const sides=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]

export const bayFloor=(b,tile)=>Math.round((tile.p.y-b.base)/H-.5)

const assembly=(b,layers,crown,base,center,size)=>({kind:'falling',tower:b,layers,crown,base,center,
  p:center.clone(),q:quat(),s:size,dir:vec(1),axis:vec(0,0,-1),angle:0,spin:0,velocity:vec(),
  age:0,chips:0,load:0,hanging:null,cells:new Set(),met:new Map(),still:0,meshed:0,
  skins:new Map(),folds:new Map(),parts:[],torn:[],fractureParts:[],
  hulls:[],probes:[]})

export function makeBlock(b,layers,crown,base){
  const height=H*layers.length
  const s=assembly(b,layers,crown,base,vec(b.x,base+height*.5,b.z),vec(b.w,height,b.d))
  if(layers.length)refresh(s)
  return s
}

// Everything that depends on which bays are still attached.
export function refresh(s){
  trim(s)
  s.hulls=hulls(s)
  findProbes(s)
  weigh(s)
  s.parts=dress(s)
  s.torn=fractureDetail([],s.tower,liveTiles(s),s.center,true,s.parts)
  s.fractureParts=s.torn
  s.frame=frameOf(s)
  s.stale=s.thinner=false
}

export function liveTiles(s){
  const tiles=[]
  for(const row of s.layers)for(const tile of row.tiles)if(tile.alive)tiles.push(tile)
  return tiles
}

// Only the drawn members have changed, not the shape of the block, so its
// broken edges are still the same.
export function redress(s){
  s.parts=dress(s)
  s.fractureParts=s.torn
}

const local=(a,center)=>({...a,p:a.p.clone().sub(center),q:a.q.clone(),s:a.s.clone()})

// Local copies of each bay are made once and survive later refreshes, so a
// storey that is already folding does not spring back when a wall is shot.
function dress(s){
  const parts=[],{skins,center}=s
  for(const row of s.layers){
    for(const tile of row.tiles){
      if(!tile.alive)continue
      let skin=skins.get(tile)
      if(!skin||!skin.folding&&skin.count!==tile.parts.length){
        skin={count:tile.parts.length,parts:tile.parts.map(a=>local(a,center)),slab:local(tile.slab,center)}
        skins.set(tile,skin)
      }
      parts.push(...skin.parts)
      if(row.scar)parts.push(skin.slab)
    }
    if(!row.scar)parts.push(local(row.slab,center))
  }
  for(const a of s.crown)parts.push(local(a,center))
  return parts
}

// Mass, centre of mass and moments of inertia of the surviving masonry.
export function weigh(s){
  let mass=0,volume=0,x=0,y=0,z=0
  const bays=[]
  for(const row of s.layers)for(const tile of row.tiles)if(tile.alive){
    const load=bayLoad(s.tower,tile),m=load.mass
    bays.push(tile,m)
    mass+=m
    volume+=load.volume
    x+=m*tile.p.x
    y+=m*tile.p.y
    z+=m*tile.p.z
  }
  s.materialMass=mass
  s.materialVolume=volume
  s.bays=bays.length/2
  const {dx,dz}=s.tower
  const n=Math.max(mass,.001)
  s.com=mass?vec(x/n,y/n,z/n).sub(s.center):vec()
  const moment=s.moment=vec((H*H+dz*dz)/12,(dx*dx+dz*dz)/12,(H*H+dx*dx)/12)
  for(let i=0;i<bays.length;i+=2){
    const {p}=bays[i],m=bays[i+1]/n
    const u=p.x-s.center.x-s.com.x,v=p.y-s.center.y-s.com.y,w=p.z-s.center.z-s.com.z
    moment.x+=m*(v*v+w*w)
    moment.y+=m*(u*u+w*w)
    moment.z+=m*(u*u+v*v)
  }
  s.inertia=(moment.x+moment.z)*.5
}

// One probe just inside every open face. Whatever a severed block touches, it
// touches with one of these, so contact costs nothing for buried bays.
const inset=.06
export function findProbes(s){
  const {nx,nz,dx,dz}=s.tower,{layers,center}=s,list=[]
  const alive=(i,k,j)=>i>=0&&j>=0&&i<nx&&j<nz&&!!layers[k]?.tiles[i*nz+j].alive
  for(let k=0;k<layers.length;k++)for(const tile of layers[k].tiles){
    if(!tile.alive)continue
    const {i,j,p}=tile
    for(let face=0;face<6;face++){
      const [x,y,z]=sides[face]
      if(alive(i+x,k+y,j+z))continue
      list.push({k,row:layers[k],tile,face,x:p.x-center.x+x*(dx*.5-inset),
        y:p.y-center.y+y*(H*.5-inset),z:p.z-center.z+z*(dz*.5-inset)})
    }
  }
  s.probes=list
}

// Merge adjacent intact floors and rectangular patches of live bays. The
// kinematic rigid body, weapon rays and contact solver all use these shapes,
// including openings cut out of the assembly after it starts moving.
function hulls(s){
  const b=s.tower,{layers,center}=s,result=[]
  const x0=b.x-b.w*.5-center.x,z0=b.z-b.d*.5-center.z,y0=s.base-center.y
  const add=(i,j,f,nx,nz,h)=>{
    const size=vec(nx*b.dx,h*H,nz*b.dz)
    const p=vec(x0+i*b.dx,y0+f*H,z0+j*b.dz).addScaledVector(size,.5)
    result.push({p,q:ID,s:size,offset:vec(),half:size.clone().multiplyScalar(.5)})
  }
  const same=(a,b)=>a.scar===b.scar&&a.tiles.every((t,i)=>t.alive===b.tiles[i].alive)
  for(let k=0;k<layers.length;){
    const row=layers[k],first=k
    while(k<layers.length&&same(row,layers[k]))k++
    if(!row.scar){
      add(0,0,first,b.nx,b.nz,k-first)
      continue
    }
    const used=new Uint8Array(row.tiles.length)
    const live=n=>row.tiles[n].alive&&!used[n]
    for(let i=0;i<b.nx;i++)for(let j=0;j<b.nz;j++){
      if(!live(i*b.nz+j))continue
      let length=1,width=1
      while(j+length<b.nz&&live(i*b.nz+j+length))length++
      outer:while(i+width<b.nx){
        for(let z=j;z<j+length;z++)if(!live((i+width)*b.nz+z))break outer
        width++
      }
      for(let x=i;x<i+width;x++)used.fill(1,x*b.nz+j,x*b.nz+j+length)
      add(i,j,first,width,length,k-first)
    }
  }
  return result
}

const projected=(half,n)=>half.x*n.x+half.y*n.y+half.z*n.z

// World bounds of the surviving bays in the current pose.
const spans=[vec(),vec(),vec()]
export function frameOf(s){
  const basis=axes.map(n=>n.clone().applyQuaternion(s.q))
  const half=[s.s.x*.5,s.s.y*.5,s.s.z*.5]
  for(let i=0;i<3;i++)spans[i].set(Math.abs(axes[i].dot(basis[0])),Math.abs(axes[i].dot(basis[1])),Math.abs(axes[i].dot(basis[2])))
  const reach=n=>n.x*half[0]+n.y*half[1]+n.z*half[2]
  const low=vec(Infinity,Infinity,Infinity),high=vec(-Infinity,-Infinity,-Infinity)
  let bottom
  s.liveVolume=0
  for(const hull of s.hulls){
    hull.offset.copy(hull.p).applyQuaternion(s.q)
    hull.x=projected(hull.half,spans[0])
    hull.y=projected(hull.half,spans[1])
    hull.z=projected(hull.half,spans[2])
    if(hull.offset.y-hull.y<low.y)bottom=hull
    low.set(Math.min(low.x,hull.offset.x-hull.x),Math.min(low.y,hull.offset.y-hull.y),Math.min(low.z,hull.offset.z-hull.z))
    high.set(Math.max(high.x,hull.offset.x+hull.x),Math.max(high.y,hull.offset.y+hull.y),Math.max(high.z,hull.offset.z+hull.z))
    s.liveVolume+=hull.s.x*hull.s.y*hull.s.z
  }
  return {basis,half,low,high,bottom,x:reach(spans[0]),y:reach(spans[1]),z:reach(spans[2])}
}

const hole=tile=>({i:tile.i,j:tile.j,p:tile.p,slab:tile.slab,strength:tile.strength,wall:tile.wall,parts:[],alive:false})

// Lift a connected group of bays out of a block, or out of a standing tower
// when `s` is null. Position, orientation and the motion of the parent at the
// new centre carry over, so nothing jumps when a structure comes apart.
export function carve(b,tiles,s=null,crown=[]){
  let first=Infinity,last=-1,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  const owned=new Map()
  for(const tile of tiles){
    const f=bayFloor(b,tile)
    first=Math.min(first,f)
    last=Math.max(last,f)
    x0=Math.min(x0,tile.p.x)
    x1=Math.max(x1,tile.p.x)
    z0=Math.min(z0,tile.p.z)
    z1=Math.max(z1,tile.p.z)
    owned.set(f*1024+tile.i*b.nz+tile.j,tile)
  }
  const layers=[]
  for(let f=first;f<=last;f++){
    const source=s?s.layers[f-Math.round((s.base-b.base)/H)]:b.rows[f]
    const row={f,capacity:source.capacity,load:0,scar:0,slab:source.slab,pitted:source.pitted,tiles:[]}
    for(let k=0;k<source.tiles.length;k++){
      const tile=owned.get(f*1024+k)
      row.tiles.push(tile??hole(source.tiles[k]))
      if(tile)row.load+=tile.strength
      else row.scar++
    }
    layers.push(row)
  }
  const base=b.base+H*first
  const center=vec((x0+x1)*.5,base+layers.length*H*.5,(z0+z1)*.5)
  const child=assembly(b,layers,crown,base,center,vec(x1-x0+b.dx,layers.length*H,z1-z0+b.dz))
  if(s)inherit(child,s,tiles)
  refresh(child)
  return child
}

function inherit(child,s,tiles){
  const shift=s.center.clone().sub(child.center)
  child.q.copy(s.q)
  child.p.copy(shift).negate().applyQuaternion(s.q).add(s.p)
  child.velocity.crossVectors(s.axis,child.p.clone().sub(s.p)).multiplyScalar(s.spin).add(s.velocity)
  child.spin=s.spin
  child.angle=s.angle
  child.axis.copy(s.axis)
  child.dir.copy(s.dir)
  child.chain=s.chain
  child.unpaid=s.unpaid
  child.age=s.age
  for(const tile of tiles){
    const skin=s.skins.get(tile)
    if(!skin)continue
    moveSkin(skin,shift)
    child.skins.set(tile,skin)
    const old=s.folds.get(tile)
    if(!old)continue
    old.row=child.layers[bayFloor(child.tower,tile)-child.layers[0].f]
    child.folds.set(tile,old)
  }
}

// Drop storeys that have been crushed away and recentre on what is left, so
// the bounds seen by the renderer, dust and hazards shrink with the block.
export function trim(s){
  const N=s.tower.nx*s.tower.nz
  let lo=0,hi=s.layers.length
  while(lo<hi&&s.layers[lo].scar===N)lo++
  while(hi>lo&&s.layers[hi-1].scar===N)hi--
  if(lo===hi||!lo&&hi===s.layers.length)return
  if(hi<s.layers.length)s.crown=[]
  s.layers=s.layers.slice(lo,hi)
  s.base+=lo*H
  const center=vec(s.center.x,s.base+(hi-lo)*H*.5,s.center.z)
  const shift=s.center.clone().sub(center)
  const arm=shift.clone().negate().applyQuaternion(s.q)
  s.p.add(arm)
  s.velocity.add(arm.cross(s.axis).multiplyScalar(-s.spin))
  s.center=center
  s.s.y=(hi-lo)*H
  for(const skin of s.skins.values())moveSkin(skin,shift)
}

function moveSkin(skin,shift){
  for(const a of skin.parts)a.p.add(shift)
  skin.slab.p.add(shift)
  if(skin.folded)moveFold(skin.folded,shift)
}

// Roof plant and masts stay with the group that holds their footing.
export function splitCrown(s,groups){
  const crowns=groups.map(()=>[]),top=s.layers.at(-1)
  if(!top)return crowns
  const owner=new Map()
  groups.forEach((tiles,n)=>{for(const tile of tiles)owner.set(tile,n)})
  for(const a of s.crown){
    const n=owner.get(roofTile(s.tower,top,a.p))
    if(n!==undefined)crowns[n].push(a)
  }
  return crowns
}

export function breakTile(row,tile){
  if(!tile.alive)return false
  tile.alive=false
  row.load-=tile.strength
  row.scar++
  return true
}

// Six-way connectivity allows a bay to hang from the floor above. For a
// standing tower the first fill includes every route to the foundation.
// For a moving span we need the individual groups after a through-cut.
export function components(b,rows,standing){
  const N=b.nx*b.nz,size=N*rows.length
  const queue=new Int32Array(size),seen=new Uint8Array(size)
  let head=0,end=0
  const visit=k=>{
    if(seen[k]||!rows[Math.floor(k/N)].tiles[k%N].alive)return
    seen[k]=1
    queue[end++]=k
  }
  const fill=()=>{
    while(head<end){
      const k=queue[head++],cell=k%N
      if(cell>=b.nz)visit(k-b.nz)
      if(cell<N-b.nz)visit(k+b.nz)
      if(cell%b.nz)visit(k-1)
      if(cell%b.nz<b.nz-1)visit(k+1)
      if(k>=N)visit(k-N)
      if(k<size-N)visit(k+N)
    }
  }
  let grounded=-1
  if(standing&&size){
    for(let k=0;k<N;k++)visit(k)
    fill()
    for(let i=0;i<end;i++)grounded=Math.max(grounded,queue[i])
  }
  const groups=[]
  for(let k=standing?N:0;k<size;k++){
    if(seen[k])continue
    const start=head
    visit(k)
    if(head===end)continue
    fill()
    groups.push(queue.subarray(start,end))
  }
  return {groups,grounded:Math.floor(grounded/N)}
}

// Keep the detached members' pre-fracture geometry and material for the
// rubble pass. The original cells stay in the grid as holes.
export function releaseGroup(rows,N,group,broken){
  const loose=[]
  for(const k of group){
    const row=rows[Math.floor(k/N)],tile=row.tiles[k%N]
    loose.push({...tile})
    breakTile(row,tile)
    broken.push(tile)
  }
  return loose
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

export function splitIslands(s,tiles,isolated){
  const b=s.tower,N=b.nx*b.nz
  const {groups}=components(b,s.layers,false)
  if(groups.length<2)return
  // Keep the part still spanning the bearings, or the largest fragment
  // when the cut severed the span. Lost mates release it in carry().
  let keep=groups[0]
  const pads=s.hanging?.end?s.hanging:null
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

// `fracture` belongs to the standing tower and is passed in by structure.js.
export function chipBlock(s,p,radius,direction,round,isolated,fracture){
  const inv=s.q.clone().invert()
  const center=p.clone().sub(s.p).applyQuaternion(inv).add(s.center)
  const b={...s.tower,rows:s.layers,top:s.base+s.s.y,crown:s.crown}
  const dir=direction?.clone().applyQuaternion(inv)
  const tiles=round?pierce(s,center,dir):fracture(b,center,radius,dir)
  if(!tiles.length)return []
  if(!round)s.chips++
  splitIslands(s,tiles,isolated)
  s.looseRoof=pruneRoof(b,s.layers.at(-1))
  s.crown=b.crown
  refresh(s)
  return tiles
}
