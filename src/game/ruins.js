import {H,ID,MAT,PITCH,clamp,part,rot,seeded,vec} from './common.js'
import {landAt,onLand} from './world.js'
import {inCountry} from './terrain-contact.js'
import {groundLoad} from './rubble-impact.js'
import {engulf,sinkWedged} from './burial.js'
import {blame} from './score.js'

// These are the compacted remains. Airborne pieces and loose, movable debris
// keep their own solver bodies and recycling budget.
export const MAX_RUINS=120
const margin=1.25
const rise=.31
// A heap under a fallen building. It is as high as its volume demands, on a
// slope a person can climb.
const heapSteps=44
const setback=.87

// A slab spanning a kerb must reach down to street level on its exposed side.
function foundation(x,z,w,d){
  const inside=(n,span)=>Math.abs(n-PITCH*(Math.floor(n/PITCH)+.5))+span*.5<=20.9
  return inside(x,w)&&inside(z,d)?.22:0
}

// On an uneven bearing, settle the crest with the central support or the
// mean loss across the footprint, whichever has sunk farther. The toe fills
// down to the deepest terrain vertex so an undercut edge cannot hover.
function seat(arena,r){
  const ground=arena.craters
  if(!ground?.revision||r.elevated)return
  const {p,s}=r
  const w=s.x*.5,d=s.z*.5
  if(ground.list&&!ground.list.some(c=>Math.abs(p.x-c.x)<w+c.radius+1&&
      Math.abs(p.z-c.z)<d+c.radius+1))return
  const flat=foundation(p.x,p.z,s.x,s.z)
  let low=flat,total=0,n=0
  // Terrain triangles are on a one-metre grid. Include the vertices of
  // partial cells along the perimeter to bound their interpolated heights.
  const right=Math.ceil(p.x+w),end=Math.ceil(p.z+d)
  for(let x=Math.floor(p.x-w);x<=right;x++)for(let z=Math.floor(p.z-d);z<=end;z++){
    const height=ground.heightAt(x,z)??flat
    low=Math.min(low,height)
    if(Math.abs(x-p.x)<=w&&Math.abs(z-p.z)<=d){
      total+=Math.min(height,flat)
      n++
    }
  }
  const center=ground.heightAt(p.x,p.z)??flat
  const grade=Math.min(center,n?total/n:flat)
  const fill=Math.max(0,grade-low),old=r.fill??0
  const shift=low-p.y+fill-old
  if(Math.abs(shift)+Math.abs(low-p.y)<.0001)return
  p.y=low
  r.fill=fill
  if(!r.steps.length)return
  // Replace only undercut heaps. Removing their old colliders wakes
  // resting bodies so the solver can drop them onto the lowered tread.
  arena.physics.remove(r)
  s.y+=fill-old
  r.steps[0].s.y+=fill-old
  r.steps[0].p.y-=(fill-old)*.5
  for(const step of r.steps){
    step.p.y+=shift
    arena.physics.terrace(r,step)
  }
  sinkWedged(arena,r,shift)
  r.revision=++arena.ruinRevision
}

// Keep the deposit on the map and trim its apron against standing structures.
// An upper-storey collision must not create a pile inside the building below.
function footprint(towers,p,w,d){
  const land=landAt(p.x,p.z)
  if(!land)return
  let left=Math.max(land.left+margin,p.x-w*.5), right=Math.min(land.right-margin,p.x+w*.5)
  let back=Math.max(land.top+margin,p.z-d*.5), front=Math.min(land.bottom-margin,p.z+d*.5)
  for(const b of towers){
    if(!b.rows.length)continue
    const x0=b.x-b.w*.5-.24,x1=b.x+b.w*.5+.24
    const z0=b.z-b.d*.5-.24,z1=b.z+b.d*.5+.24
    if(left>=x1||right<=x0||back>=z1||front<=z0)continue
    // Keep the largest unblocked rectangle beside the point of impact.
    const a=x0-left,bx=right-x1,c=z0-back,dz=front-z1
    if(Math.max(a,bx)*(front-back)>Math.max(c,dz)*(right-left)){
      if(a>bx)right=x0
      else left=x1
    }else if(c>dz)front=z0
    else back=z1
    if(right-left<3.6||front-back<3.6)return
  }
  const x=(left+right)*.5,z=(back+front)*.5
  w=right-left
  d=front-back
  if(w<3.6||d<3.6)return
  return {p:vec(x,foundation(x,z,w,d),z),s:vec(w,0,d)}
}

function grow(arena,r){
  const last=r.steps.at(-1),rng=seeded(r.seed+7919*r.steps.length)
  let x=r.p.x,z=r.p.z,w=r.s.x,d=r.s.z
  if(last){
    // A wide, irregular terrace on every side leaves room for the character
    // controller's automatic step. Drift the crest as the loose rubble settles.
    const left=.34+rng()*.19,right=.34+rng()*.19
    const front=.34+rng()*.19,back=.34+rng()*.19
    x=last.p.x+(left-right)*.5
    z=last.p.z+(back-front)*.5
    w=last.s.x-left-right
    d=last.s.z-back-front
  }
  const h=rise+(rng()-.5)*.032+(last?0:r.fill??0)
  const step={p:vec(x,r.p.y+r.s.y+h*.5,z),s:vec(w,h,d),q:ID,finish:r.latest}
  const before=r.volume
  if(!r.elevated&&arena.active)blame(arena,r.latest?.chain?.unpaid,()=>engulf(arena,r,step),r.latest?.chain)
  r.steps.push(step)
  r.s.y+=h
  r.revision=++arena.ruinRevision
  r.next=arena.time+.064+.05*rng()
  arena.physics.terrace(r,step)
  if(r.volume>before)aim(arena,r)
}

// How high the pile has to be for everything that is in it by now.
function aim(arena,r){
  // Shallow mounds for a single storey, steep multi-metre ridges for a stack.
  r.goal=r.heap?treads(r):clamp(Math.round(.57*Math.cbrt(r.volume)/rise),Math.min(2,r.limit),r.limit)
  if(r.goal>r.steps.length)arena.settling.add(r)
}

function accumulate(arena,r,volume,tower,chain){
  let coat=r.materials.find(m=>m.tower===tower)
  if(!coat){
    coat={tower,volume:0,style:tower?.style??0,color:tower?.rubbleColor??tower?.shade??0xaaa79c,residential:!!tower?.residential}
    r.materials.push(coat)
  }
  coat.volume+=volume
  coat.chain??=chain
  r.latest=coat
  r.volume+=volume
  if(!r.steps.length)grow(arena,r)
  else if(r.materials.length>1)r.revision=++arena.ruinRevision
  aim(arena,r)
  return r
}

// Broken floors lie with air between them and take up far more room than the
// solid masonry that went into them.
const bulk=2.7
function treads(r){
  let left=r.volume*bulk,w=r.s.x,d=r.s.z,n=0
  while(left>0&&n<r.limit&&w>1.4&&d>1.4){
    left-=w*d*rise
    w-=setback
    d-=setback
    n++
  }
  return clamp(n,Math.min(2,r.limit),r.limit)
}

// Solid masonry that fits into a heap before its slopes meet at the top.
function capacity(r){
  let sum=0
  for(let n=0;n<r.limit;n++)sum+=Math.max(0,r.s.x-n*setback)*Math.max(0,r.s.z-n*setback)*rise
  return sum/bulk
}

// The rubble of a whole building, laid down in its footprint, against the foot
// of what still stands, or where a toppled part of it hit the street. `key`
// names the place, so more of the same building raises the heap that is
// already there. Returns the volume that found room.
export function heap(arena,b,key,p,w,d,volume,chain){
  const heaps=b.heaps??=new Map(),old=heaps.get(key)
  if(old&&arena.ruins.includes(old)){
    const taken=Math.min(volume,old.room-old.volume)
    if(taken<=0)return 0
    accumulate(arena,old,taken,b,chain)
    return taken
  }
  // A building makes only a few of these, so they need no reserve.
  if(!onLand(p.x,p.z)||inCountry(p.x,p.z)||arena.ruins.length>=MAX_RUINS)return 0
  const area=footprint(arena.city.towers,p,w,d)
  if(!area)return 0
  const seed=Math.imul(arena.ruins.length+1,489617)^Math.imul((b.index??0)+17,91831)
  const r=create(arena,{...area,heap:true},volume,b,seed,chain)
  r.room=capacity(r)
  heaps.set(key,r)
  return Math.min(volume,r.room)
}

function space(arena,tower,extra){
  // Upper deposits and secondary aprons may never consume the last ground
  // site reserved for a building that has yet to hit the street.
  const reserve=Math.max(0,arena.city.towers.length-arena.ruinOwners.size)
  return arena.ruins.length<MAX_RUINS-(extra||arena.ruinOwners.has(tower)?reserve:0)
}

function create(arena,area,volume,tower,seed,chain){
  const cap=area.heap?heapSteps:area.elevated?3:area.apron?5:14
  const span=Math.min(area.s.x,area.s.z)-.5
  const limit=Math.max(1,Math.min(cap,Math.floor(area.heap?span/setback:span)))
  const r={...area,kind:'ruin',limit,seed,volume:0,steps:[],materials:[],style:tower?.style??0,
    color:tower?.shade??0xaaa79c,residential:!!tower?.residential}
  seat(arena,r)
  arena.ruins.push(r)
  if(r.elevated){
    arena.roofRuins??=new Set()
    arena.roofRuins.add(r)
  }else if(tower)arena.ruinOwners.add(tower)
  return accumulate(arena,r,volume,tower,chain)
}

// Keep the crest intact. Excess falls down a free face, forming a lower,
// independently climbable apron. Prefer the side of the new impact and
// reject any candidate cut off from the parent by a wall or the map edge.
function spill(arena,r,p,volume,tower,seed,chain){
  if(r.apron||r.elevated||r.heap||volume<4||!space(arena,tower,true))return false
  const rng=seeded(seed)
  const across=clamp(1.45*Math.sqrt(volume),4.3,12.5)
  const out=clamp(Math.sqrt(volume),3.9,8.5)
  const sides=[[1,0],[-1,0],[0,1],[0,-1]]
  const x=p.x-r.p.x,z=p.z-r.p.z
  sides.sort(([ax,az],[bx,bz])=>(bx-ax)*x+(bz-az)*z)
  for(const [sx,sz] of sides){
    const w=sx?out:across,d=sz?out:across
    const a=vec(r.p.x+(sx?sx*(r.s.x+w)*.5:(rng()-.5)*r.s.x*.52),0,
      r.p.z+(sz?sz*(r.s.z+d)*.5:(rng()-.5)*r.s.z*.52))
    const area=footprint(arena.city.towers,a,w,d)
    if(!area)continue
    const dx=Math.abs(area.p.x-r.p.x)-(area.s.x+r.s.x)*.5
    const dz=Math.abs(area.p.z-r.p.z)-(area.s.z+r.s.z)*.5
    if(dx>.01||dz>.01||Math.min(dx,dz)>-1.6)continue
    if(arena.ruins.some(t=>t!==r&&!t.elevated&&
       Math.abs(area.p.x-t.p.x)<(area.s.x+t.s.x)*.5-.01&&
       Math.abs(area.p.z-t.p.z)<(area.s.z+t.s.z)*.5-.01))continue
    create(arena,{...area,apron:true},volume,tower,seed,chain)
    return true
  }
  return false
}

// Resolve a horizontal contact to a single live slab. The intact merged
// slab is inset slightly farther than the tile geometry on a broken floor.
// A tray stays entirely on either version, including at the parapet.
function roofArea(b,p){
  if(!b?.rows.length||Math.abs(p.x-b.x)>b.w*.5||Math.abs(p.z-b.z)>b.d*.5)return
  const k=Math.round((p.y-b.base)/H)-1,row=b.rows[k]
  if(!row?.tiles)return
  const i=clamp(Math.floor((p.x-b.x+b.w*.5)/b.dx),0,b.nx-1)
  const j=clamp(Math.floor((p.z-b.z+b.d*.5)/b.dz),0,b.nz-1)
  const tile=row.tiles[i*b.nz+j]
  if(!tile.alive||b.rows[k+1]?.tiles[i*b.nz+j].alive)return
  const y=tile.slab.p.y+tile.slab.s.y*.5
  if(Math.abs(y-p.y)>.13)return
  const pad=.41
  let x0=tile.p.x-b.dx*.5+pad,x1=tile.p.x+b.dx*.5-pad
  let z0=tile.p.z-b.dz*.5+pad,z1=tile.p.z+b.dz*.5-pad
  // Clip away the footprint of rooftop plant. Do not perch a mound on
  // the top of a fan or let the underlying deposit protrude through it.
  if(k===b.rows.length-1)for(const a of b.crown){
    if(a.cosmetic||a.s.y<.65||a.p.y-a.s.y*.5>y+.8)continue
    const l=a.p.x-a.s.x*.5,r=a.p.x+a.s.x*.5,f=a.p.z-a.s.z*.5,t=a.p.z+a.s.z*.5
    if(x1<=l||x0>=r||z1<=f||z0>=t)continue
    const u=l-x0,v=x1-r,w=f-z0,d=z1-t
    if(Math.max(u,v)*(z1-z0)>Math.max(w,d)*(x1-x0)){
      if(u>v)x1=l
      else x0=r
    }else if(w>d)z1=f
    else z0=t
    if(x1-x0<2.1||z1-z0<2.1)return
  }
  return {elevated:true,support:{building:b,row,tile},
    p:vec((x0+x1)*.5,y,(z0+z1)*.5),s:vec(x1-x0,0,z1-z0)}
}

function supported(r){
  const {building,row,tile}=r.support
  return tile.alive&&building.rows[row.f]===row
}

// During a heavy roof strike the exact struck slab may itself be destroyed.
// A small fraction of the incoming floors fans across the freshly broken
// edge. It can only stay where a surviving, exposed slab caught that spray.
export function catchRoof(arena,b,p,reach,load){
  if(p.y<4||load.volume<2||!b.rows.length)return false
  const k=Math.round((p.y-b.base)/H)-1,row=b.rows[k]
  // The leading edge of a fast upright may already be partway through
  // the top skin by the time the solver observes the first roof contact.
  if(!row||Math.abs(p.y-(b.base+(k+1)*H))>.91)return false
  const area=[]
  const radius=Math.min(reach*.85+b.dx*.5,19)
  for(const tile of row.tiles){
    if(!tile.alive)continue
    const d=(tile.p.x-p.x)**2+(tile.p.z-p.z)**2
    if(d<=radius*radius)area.push({tile,d})
  }
  area.sort((a,b)=>a.d-b.d)
  for(const {tile} of area){
    const at=tile.slab.p.clone()
    at.y+=tile.slab.s.y*.5
    const caught=Math.min(10,load.volume*.48)
    if(deposit(arena,at,caught,load.tower,b,load.chain)){
      load.volume-=caught
      return true
    }
  }
  return false
}

// Volume is loose masonry in m³. A high contact must lie on an actual
// terrace or the upper face of the struck building's surviving slab.
export function deposit(arena,p,volume,tower,surface,chain){
  if(!Number.isFinite(p.x+p.y+p.z+volume)||!onLand(p.x,p.z)||volume<1||surface?.released)return
  // A heap is a stack of level terraces. On a hillside the pieces stay loose.
  if(inCountry(p.x,p.z))return
  const ground=arena.craters?.heightAt(p.x,p.z)??0
  if(p.y<ground-.7)return
  const seed=Math.imul(arena.ruins.length+1,489617)^Math.imul((tower?.index??0)+17,91831)
  const high=p.y>ground+.62
  let near,dist=Infinity
  for(const r of arena.ruins){
    const dx=Math.abs(r.p.x-p.x),dz=Math.abs(r.p.z-p.z)
    const overlap=high?.5:.84
    if(dx>r.s.x*overlap||dz>r.s.z*overlap||p.y>r.p.y+r.s.y+.48||p.y<r.p.y-.7)continue
    if(r.elevated&&!supported(r))continue
    if(high&&!r.steps.some(t=>Math.abs(p.x-t.p.x)<=t.s.x*.5+.03&&
       Math.abs(p.z-t.p.z)<=t.s.z*.5+.03&&Math.abs(p.y-t.p.y)<=t.s.y*.5+.13))continue
    const d=dx*dx+dz*dz
    if(d<dist){near=r;dist=d}
  }
  if(near){
    const cap=((near.limit-.5)*rise/.57)**3
    const surplus=Math.min(volume*.88,Math.max(0,near.volume+volume-cap))
    if(spill(arena,near,p,surplus,tower,seed,chain))volume-=surplus
    return accumulate(arena,near,volume,tower,chain)
  }
  if(high){
    if(!surface?.rows)return
    const area=roofArea(surface,p)
    if(!area)return
    const prior=arena.ruins.find(r=>r.support?.tile===area.support.tile)
    if(prior)return accumulate(arena,prior,volume,tower,chain)
    if(!space(arena,tower,true))return
    return create(arena,area,volume,tower,seed,chain)
  }
  if(!space(arena,tower,false))return
  const rng=seeded(seed)
  const span=clamp(Math.cbrt(volume)*2.65,5,19)
  const area=footprint(arena.city.towers,p,span*(.88+.24*rng()),span*(.88+.24*rng()))
  if(area)return create(arena,area,volume,tower,seed,chain)
}

export function releaseRuins(arena){
  if(!arena.roofRuins?.size)return
  for(const r of arena.roofRuins){
    if(supported(r))continue
    r.released=true
    arena.physics.remove(r)
    arena.roofRuins.delete(r)
    arena.settling.delete(r)
    arena.ruins.splice(arena.ruins.indexOf(r),1)
    arena.ruinRevision++
    if(!arena.addRubble)continue
    // Representative fragments bring the source material with them. A
    // severed roof does not create its replacement pile until they land.
    const rng=seeded(r.seed)
    const count=Math.max(r.volume<2?1:2,r.materials.length)
    for(let i=0;i<count;i++){
      const m=r.materials[i%r.materials.length]
      const size=vec(.72+.4*rng(),.26+.2*rng(),.63+.32*rng())
      const p=r.p.clone()
      p.x+=i%2?.54:-.54
      p.y+=size.y*.5+.03+.49*Math.floor(i/2)
      p.z+=(rng()-.5)*.67
      const slab=part(0,0,0,size.x,size.y,size.z,m.residential?0x985e47:0x938776,
        m.residential?MAT.BRICK:MAT.WALL,ID,i%2?'slabA':'slabB')
      const piece={kind:'rubble',rubble:true,active:true,crushed:true,p,q:rot(0,rng()*2),s:size,parts:[slab],
        breakUntil:arena.time+.24,unpaid:!!m.chain?.unpaid,masonry:{tower:m.tower,chain:m.chain,volume:m.volume/(r.materials.length===1?count:1)}}
      arena.addRubble(piece,vec((i%2?.55:-.55),-.58,rng()-.5))
    }
  }
}

export function settleRuins(arena){
  releaseRuins(arena)
  if(arena.craters?.revision&&arena.craters.revision!==arena.seatedRevision){
    arena.seatedRevision=arena.craters.revision
    for(const r of arena.ruins)seat(arena,r)
  }
  // Spread growth over the dusty interval after impact. Bodies can climb
  // with the rubble instead of being ejected by a suddenly solid tall mound.
  let budget=4
  for(const r of arena.settling){
    if(arena.time<r.next)continue
    grow(arena,r)
    // A big heap has many treads to lay before the dust thins out.
    if(r.heap&&r.goal-r.steps.length>4)grow(arena,r)
    groundLoad(arena,r)
    if(r.steps.length>=r.goal)arena.settling.delete(r)
    if(!--budget)break
  }
}
