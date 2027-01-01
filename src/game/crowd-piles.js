import {clamp} from './common.js'
import {TILE,tile,tileKey} from './crowd-grid.js'
import {pavement,skirtCrater} from './crowd-routing.js'

const sq=(x,z)=>x*x+z*z,NONE=[]
export function cutsPath(b,x,z,rx=0,rz=0){
  const dx=Math.abs(x-b.x)-rx,dz=Math.abs(z-b.z)-rz
  if(b.crater)return sq(Math.max(0,dx),Math.max(0,dz))<b.rx*b.rx
  return dx<b.rx&&dz<b.rz
}


// With `pits` a crater is no obstacle: whoever gets out of a car in there walks up its slope.
export function buried(crowd,p,pits=false){
  if(!crowd.pileCount)return false
  const bin=crowd.piles.get(tile(p.x,p.z))
  if(bin)for(const b of bin)if(!(pits&&b.crater)&&cutsPath(b,p.x,p.z))return true
  return false
}
// Only test the local bins along a link. A late-game walk should not
// depend on the number of streets that were destroyed across town.
function linkClear(piles,a,b){
  const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
  const rx=Math.abs(a.x-x)+.32,rz=Math.abs(a.z-z)+.32
  const x0=Math.floor((x-rx)/TILE),x1=Math.floor((x+rx)/TILE)
  const z0=Math.floor((z-rz)/TILE),z1=Math.floor((z+rz)/TILE)
  for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
    const bin=piles.get(tileKey(i,j))
    if(bin)for(const h of bin)if(cutsPath(h,x,z,rx,rz))return false
  }
  return true
}

function insertPile(piles,b){
  const {rx,rz}=b
  const x0=Math.floor((b.x-rx-4)/TILE),x1=Math.floor((b.x+rx+4)/TILE)
  const z0=Math.floor((b.z-rz-4)/TILE),z1=Math.floor((b.z+rz+4)/TILE)
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)piles.add(tileKey(x,z),b)
}
const same=(b,heap)=>b.heap===heap&&b.x===heap.p.x&&b.z===heap.p.z&&
  b.rx===heap.s.x*.5+.4&&b.rz===heap.s.z*.5+.4

// The ground can open below somebody, or a pile can close their route.
function reroute(crowd,a,dug){
  const {craters}=crowd.arena
  if(dug&&!a.indoor&&!a.airborne){
    const floor=a.onRubble?crowd.streetLevel(a):craters.heightAt(a.p.x,a.p.z)
    if(floor!=null){
      if(a.motion)a.motion.span=0
      if(a.p.y-floor>.34){
        a.airborne=true
        a.due=0
        a.settled=false
        a.deathGroundAge=0
        a.v.y=Math.min(0,a.v.y)
      }else a.p.y=floor
    }
  }
  if(a.dead)return
  if(a.role!=='civilian'){
    if(a.station&&crowd.buried(a.station))a.station.copy(crowd.nearest(a.p).p)
    return
  }
  if(a.exit&&crowd.buried(a.exit))a.exit=null
  if(a.dest.open.length&&(!a.from||a.from.open.includes(a.dest)))return
  a.dest=crowd.nearest(a.p)
  a.from=null
  a.crossing=a.signalWait=false
  a.wait=0
}

// Keep the original sidewalk graph. Rebuild the local steering grid
// only when the footprint of a permanent pile or excavation changes.
export function updatePiles(crowd){
  const {ruins,ruinRevision,craters}=crowd.arena
  const cuts=craters?.list?.length||0
  const changed=crowd.craterRevision!==craters?.revision||crowd.cutCount!==cuts
  const total=ruins?.length||0
  if(!changed&&crowd.pileTotal===total&&crowd.pileRevision===ruinRevision)return
  crowd.craterRevision=craters?.revision
  crowd.cutCount=cuts
  crowd.pileTotal=total
  crowd.pileRevision=ruinRevision
  const ground=ruins?.filter(r=>!r.elevated)||[]
  const count=ground.length,bounds=crowd.pileBounds
  // Settling adds vertical steps without changing the walking routes.
  if(!changed&&count===bounds.length&&bounds.every((b,i)=>same(b,ground[i])))return
  crowd.pileCount=count+cuts
  crowd.piles.clear()
  bounds.length=0
  for(const heap of ground){
    const {p,s}=heap
    const b={x:p.x,z:p.z,rx:s.x*.5+.4,rz:s.z*.5+.4,heap}
    bounds.push(b)
    insertPile(crowd.piles,b)
    crowd.danger.litter(heap)
  }
  if(cuts)for(const {x,z,radius} of craters.list){
    const r=radius+.44
    insertPile(crowd.piles,{x,z,rx:r,rz:r,crater:true})
  }
  // All sidewalk links are axis-aligned, so their extents are exact. A district
  // without a ruin or a crater keeps all of its links.
  const list=cuts?craters.list:NONE
  for(const {nodes,left,right,top,bottom} of crowd.quarters){
    const near=b=>b.x>left&&b.x<right&&b.z>top&&b.z<bottom
    const touched=bounds.some(near)||list.some(near)
    for(const n of nodes)n.open=!crowd.pileCount?null:touched?n.links.filter(({p})=>linkClear(crowd.piles,n.p,p)):n.links
  }
  if(crowd.pileCount)for(const a of crowd.people)reroute(crowd,a,changed&&cuts)
}

export function skirtPile(a,wish,bin){
  for(const b of bin){
    if(b.crater){skirtCrater(a,wish,b);continue}
    const dx=a.p.x-b.x,dz=a.p.z-b.z
    const gx=Math.abs(dx)-b.rx,gz=Math.abs(dz)-b.rz
    const gap=Math.max(gx,gz)
    if(gap>3.5||Math.min(gx,gz)>0)continue
    const axis=gx>gz?'x':'z',side=axis==='x'?'z':'x'
    if(wish[axis]*(axis==='x'?dx:dz)>=0)continue
    // Blend into motion along the nearest face. Preserve an intentional
    // sideways turn, otherwise favor whichever corner is closer.
    const bend=clamp((3.5-gap)/3,0,1)
    const speed=wish.length()
    const sign=Math.abs(wish[side])>speed*.62?Math.sign(wish[side]):Math.sign(side==='x'?dx:dz)||1
    wish[axis]*=1-bend
    wish[side]+=(sign*speed-wish[side])*bend
  }
}

// The graph still routes around the whole pile. A person already within
// its footprint rides the actual tread underfoot as the deposit grows.
export function streetLevel(crowd,a){
  const p=a.p
  let level=pavement(p.x,p.z,crowd.arena.craters)
  if(a.onRubble)a.onRubble=false
  if(!crowd.pileBounds.length)return level
  const bin=crowd.piles.get(tile(p.x,p.z))
  if(bin)for(const b of bin){
    if(b.crater||!cutsPath(b,p.x,p.z))continue
    for(const step of b.heap.steps||[]){
      if(Math.abs(p.x-step.p.x)>step.s.x*.5||Math.abs(p.z-step.p.z)>step.s.z*.5)break
      level=Math.max(level,step.p.y+step.s.y*.5)
      a.onRubble=true
    }
  }
  return level
}

export function pushOutside(a,x,z,rx,rz){
  const {p,v}=a
  const dx=p.x-x,dz=p.z-z
  const ox=rx-Math.abs(dx),oz=rz-Math.abs(dz)
  if(ox<=0||oz<=0)return
  const along=ox<oz?'x':'z'
  p[along]+=Math.min(ox,oz)*(Math.sign(ox<oz?dx:dz)||1)
  const side=along==='x'?'z':'x'
  if(!a.airborne&&!a.dead&&Math.abs(v[side])<.47){
    const sign=Math.sign(ox<oz?dz:dx)||1
    v[side]=sign*Math.max(Math.abs(v[along])*.74,Math.abs(v[side]))
  }
  v[along]=0
}

export function climbFace(crowd,a,p){
  const bin=crowd.piles.get(tile(p.x,p.z))
  if(bin)for(const b of bin){
    if(b.crater||p.y>=b.heap.p.y+b.heap.s.y||!cutsPath(b,p.x,p.z))continue
    // A high face blocks travel at the nearest riser only. Never
    // eject a walker from the centre of a newly formed terrace.
    for(const step of b.heap.steps||[]){
      if(step.p.y+step.s.y*.5<=p.y+.42)continue
      const x=step.s.x*.5+.29-Math.abs(p.x-step.p.x)
      const z=step.s.z*.5+.29-Math.abs(p.z-step.p.z)
      if(Math.min(x,z)<.28)pushOutside(a,step.p.x,step.p.z,step.s.x*.5+.29,step.s.z*.5+.29)
      break
    }
  }
}
