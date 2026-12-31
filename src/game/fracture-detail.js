import { H, MAT as M, SHOT_OUT, vec, rot, part, link, seeded } from './common.js'

const aggregate=[0xb7ac9a,0x948b80,0x786f65,0xa39a8b,0x887f73]
const iron=0x5c4234, frame=0x71777a, soot=0x413b36
const sides=[[1,0],[-1,0],[0,1],[0,-1]]

// Each exposed edge has its own stable order and variation. Cutting out a
// neighbouring bay doesn't reroll the remaining surfaces of a hanging tower.
function hash(n){
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return (n^(n>>>16))>>>0
}

// Keep the original suite and blinds fixed to the frame through rotation.
// A negative room channel denotes a severed power supply.
export function releasePane(a,x,z){
  const dx=Math.round(1-2*a.q.y*a.q.y), dz=Math.round(-2*a.q.y*a.q.w)
  a.releasedBay=Math.floor((x*dx+z*dz)/5.2+.01)+Math.round(z*dx-x*dz)*1.89-1024
  return {dx,dz}
}

// Work only on the already placed copies of the curtain wall. The intact
// tower and its collision panels keep their original material parameters.
function crackPanes(parts,b,center,live){
  const stride=b.nx*b.nz
  for(const a of parts){
    if(a.mat<M.FACADE||a.mat>=M.ROOF)continue
    const x=a.p.x+center.x,z=a.p.z+center.z
    const {dx,dz}=releasePane(a,x,z)
    if(a.glassEdge&&a.glassEdge<SHOT_OUT)continue
    const i=Math.floor((x-b.x+b.w*.5)/b.dx)
    const j=Math.floor((z-b.z+b.d*.5)/b.dz)
    const f=Math.floor((a.p.y+center.y-b.base)/H)
    const key=f*stride+i*b.nz+j
    const tile=live.get(key)
    if(!tile)continue
    const missing=(x,z)=>i+x>=0&&i+x<b.nx&&j+z>=0&&j+z<b.nz&&!live.has(key+x*b.nz+z)
    if(missing(-dx,-dz))a.glassEdge=1
    else if(missing(dx,dz))a.glassEdge=2
    else if(!live.has(key-stride))a.glassEdge=3
    else if(!live.has(key+stride)&&tile.slab.mat!==M.ROOF)a.glassEdge=4
    else if(!live.has(key-2*stride)&&hash(key^b.index)%3===0)a.glassEdge=3
  }
}

// Centre is the original world-space centre of the released section. Build
// the detail once in its unrotated local frame, never from its current pose.
export function fractureDetail(parts,b,tiles,center,whole=false,localParts){
  const live=new Map(), stride=b.nx*b.nz
  for(const t of tiles)if(t.alive){
    const f=Math.floor((t.p.y-b.base)/H)
    live.set(f*stride+t.i*b.nz+t.j,t)
  }
  if(!live.size)return parts
  if(localParts)crackPanes(localParts,b,center,live)
  const edges=[], bottoms=[], cores=[]
  const salt=Math.imul(b.index+1,0x9e3779b1)
  for(const [key,t] of live){
    const seed=hash(salt^key)
    if(!live.has(key-stride)){
      const x=t.i===0?-1:t.i===b.nx-1?1:0
      const z=t.j===0?-1:t.j===b.nz-1?1:0
      const alongX=x&&(!z||seed&1)
      bottoms.push({t,seed,nx:alongX?x:0,nz:alongX?0:z||1})
      // Interior breaks expose the lift shaft and reinforced column cages
      // even when an intact perimeter ring hides the full building sides.
      if(!t.wall&&(t.strength>1||t.i===Math.floor(b.nx/2)&&t.j===Math.floor(b.nz/2))){
        cores.push({t,nx:0,nz:1,seed:hash(seed+4),n:1,interior:true})
      }
    }
    for(let d=0;d<4;d++){
      const [nx,nz]=sides[d]
      if(t.i+nx<0||t.i+nx>=b.nx||t.j+nz<0||t.j+nz>=b.nz)continue
      const other=key+nx*b.nz+nz
      if(live.has(other))continue
      const edge={t,nx,nz,seed:hash(seed+d)}
      edges.push(edge)
      // One continuous shear wall per selected run, ending at the lowest
      // surviving bay. Never span a removed storey or seal a breach.
      if(live.has(key+stride)&&!live.has(other+stride))continue
      let n=1
      while(live.has(key-n*stride)&&!live.has(other-n*stride))n++
      if(n>1||!t.wall)cores.push({...edge,n})
    }
  }
  const size=Math.sqrt(live.size)
  const start=parts.length, budget=whole?Math.min(96,18+Math.ceil(size*9)):Math.min(34,5+Math.ceil(size*6))
  const add=a=>{
    if(parts.length-start>=budget)return
    a.detail=a.cosmetic=true
    parts.push(a)
  }
  // X is along the torn edge, Z points into the void, Y is measured from
  // the slab at the top of this room. This also handles rotated fragments.
  function dress({t,nx,nz,seed,n,interior},bottom,lipOnly=false){
    const r=seeded(seed), yaw=Math.atan2(nx,nz)
    const width=nx?b.dz:b.dx, depth=nx?b.dx:b.dz
    const base=t.slab.p.clone().sub(center)
    const offset=interior||bottom&&!t.wall?0:depth*.5
    const at=(u,h,v)=>vec(base.x+nz*u+nx*(offset+v),base.y+h,base.z-nx*u+nz*(offset+v))
    const solid=(p,w,h,d,c,mat,shape='box',pitch=0,turn=0,roll=0)=>
      add(part(p.x,p.y,p.z,w,h,d,c,mat,rot(pitch,yaw+turn,roll),shape))
    const beam=(a,z,w,c)=>add(link(a,z,w,c,M.METAL,'box'))
    const stone=()=>aggregate[Math.floor(r()*aggregate.length)]
    const sign=r()<.5?-1:1
    if(n){
      const u=(r()-.5)*width*.36, height=H*n-.42-r()*1.23
      const span=(t.wall ? .2 : .41)*width+r()*.68
      solid(at(u,-height*.5,-.69),span,height+.06,.54,0x70695e,M.WALL)
      solid(at(u,-height,-.69),span*1.17,.92,.89,stone(),M.WALL,'glass',.14,.11,.21*sign)
      beam(at(u,-height+.42,-.63),at(u+.36*sign,-height-1.02,-.24),.114,iron)
      return
    }
    if(bottom){
      // The room floor belongs to the missing bay below. Broken wall feet
      // hang from actual cladding, interior beams attach to the ceiling.
      const floor=-H+t.slab.s.y*.5
      const u=(r()-.5)*1.6
      const h=t.wall?floor:-.21
      const brick=t.wall&&b.residential
      solid(at(u,h,-.27),width*(.49+r()*.47),.42+r()*.81,1.36+r(),
        brick?0x965d48:stone(),brick?M.BRICK:M.WALL,'rock',.24*r(),.31*r(),sign*.21)
      const joint=at(u+.42*sign,h-.53,-.04), end=at(u+.97*sign,h-1.1-r()*1.2,.19+r())
      beam(at(u,h+.11,-.23),joint,.186,soot)
      beam(joint,end,t.wall ? .12 : .079,t.wall?frame:iron)
      if(t.wall&&!brick){
        solid(at(u-.49*sign,h-.27,-.14),1.31+r(),.87+r()*.7,.06,
          0x586776,M.GLASS,'glass',-.21,.08,sign*.41)
      }
      const v=t.wall?-depth*.45:-.59
      solid(at(0,-.17,v),width*.91,.22,depth*.72,soot,M.WALL,'glass',.044,.32*sign,.015)
      solid(at(.66*sign,-.31,v),.345,.42,depth*.93,0x706c67,M.CONCRETE)
      return
    }
    // A ragged plate of the torn floor sags past the straight edge of the
    // bay, over a darker spalled underside. Kink reinforcing bars out past it.
    const u=(r()-.5)*width*.36, plate=seed&2?'slabA':'slabB'
    solid(at(u,-.064,-.09),width*(.61+r()*.36),.25+r()*.09,1.15+r()*.87,
      stone(),M.WALL,plate,.38*r(),.27*sign,.17*r()-.09)
    if(lipOnly)return
    solid(at(-u,-.19,-.49),width*.71,.29,1.67+r(),soot,M.WALL,plate,.18,-.21*sign,.07)
    const elbow=at(u,-.14,.67)
    beam(at(u,0,-.24),elbow,.084,iron)
    beam(elbow,at(u+.39*sign,-.27-r()*.89,1.25+r()*.87),.078,iron)
    const outer=nx?t.j===0||t.j===b.nz-1:t.i===0||t.i===b.nx-1
    if(outer){
      const end=Math.sign(nz*(t.p.x-b.x)-nx*(t.p.z-b.z))*(width*.5-.19)
      beam(at(end,-.13,-.31),at(end-.14*sign,-1.47-r()*1.75,.57+r()),.177,frame)
    }
  }
  const order=(a,b)=>a.seed-b.seed
  cores.sort((a,b)=>b.n-a.n||order(a,b))
  bottoms.sort((a,b)=>Number(b.t.wall)-Number(a.t.wall)||order(a,b))
  edges.sort(order)
  const coreCount=Math.min(cores.length,Math.floor(budget*.071))
  for(let i=0;i<coreCount;i++)dress(cores[i],false)
  // Give even a many-storey cut a broken silhouette before spending the
  // rest of its budget on the close-up reinforcement and window frames.
  const lips=Math.min(edges.length-2,budget-coreCount*3-11,Math.floor(budget*.35))
  for(let i=0;i<lips;i++)dress(edges.pop(),false,true)
  for(let i=0;i<Math.max(bottoms.length,edges.length)&&parts.length-start<budget;i++){
    if(i<bottoms.length)dress(bottoms[i],true)
    if(i<edges.length)dress(edges[i],false)
  }
  return parts
}
