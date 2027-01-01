import {vec,PITCH} from './common.js'
import {TILE,tileKey,cell} from './crowd-grid.js'
import {cover} from './spawn-sight.js'
import {above} from './terrain-contact.js'

// What stands around a soldier, as upright boxes: corners of buildings, cars,
// wrecks, rubble and street furniture. A list is good for one search only, so
// the records are used again and nothing is allocated.
const HIDES={tree:1.5,sculpture:0,bin:2,cabinet:2,vendor:1,newsbox:2,mailbox:2,kiosk:1.5,barrier:1,stack:1.5}
export const near=[]
export const surroundings={count:0}

function add(x,z,ax,az,length,width,top,obj,penalty,gap,hides=true){
  const b=near[surroundings.count++]??=
    {x:0,z:0,ax:1,az:0,length:0,width:0,top:0,obj:null,penalty:0,gap:0,hides:false,pad:0,blocks:false}
  b.x=x;b.z=z;b.ax=ax;b.az=az
  b.length=length;b.width=width;b.top=top
  b.obj=obj
  // What it is worth as cover, and how far off its face somebody hides. People
  // keep a distance from cars of their own accord, see avoidVehicle().
  b.penalty=penalty
  b.gap=gap
  b.hides=hides
}
function vehicle(car,penalty){
  const {p,s,q}=car
  const x=-2*(q.x*q.z+q.w*q.y),z=2*(q.x*q.x+q.y*q.y)-1,l=Math.sqrt(x*x+z*z)
  const y=above(p)
  if(y<3&&l>.8)add(p.x,p.z,x/l,z/l,s.z*.5,s.x*.5,y+s.y*.5,car,penalty,.76)
}
// Something that is no cover but in the way: a wall, a column, a table.
export const obstacle=(x,z,length,width)=>add(x,z,1,0,length,width,3,null,0,0,false)
export function upright({p,s,q}){
  const x=q?-2*(q.x*q.z+q.w*q.y):0,z=q?2*(q.x*q.x+q.y*q.y)-1:-1,l=Math.sqrt(x*x+z*z)
  if(l>.5)add(p.x,p.z,x/l,z/l,s.z*.5,s.x*.5,p.y+s.y*.5,null,0,0,false)
}
function furniture(item){
  const {p,s,q}=item
  if(item.active||s.x<.45&&s.z<.45&&!(item.kind in HIDES))return
  const turned=Math.abs(q?.y||0)>.4&&Math.abs(q.y)<.92
  add(p.x,p.z,turned?1:0,turned?0:1,s.z*.5,s.x*.5,p.y+s.y*.5,item,HIDES[item.kind]??0,.55,item.kind in HIDES)
}

// Things lie in every tile that they reach into. Only the one with their
// middle counts, so nothing is taken twice.
function loose(crowd,i,j){
  const bin=crowd.bins.get(tileKey(i,j))
  if(!bin)return
  for(let k=0;k<bin.length;k++){
    const item=bin[k]
    if(Math.floor(item.p.x/TILE)!==i||Math.floor(item.p.z/TILE)!==j)continue
    if(k<bin.fixed)furniture(item)
    else if(k<bin.movers){
      if(item.lo<.7&&item.hi>.4&&item.piece!==crowd.arena.held)
        add(item.p.x,item.p.z,item.ax,item.az,item.length-.39,item.width-.39,item.hi,item.piece||item,0,.72)
    }else if((item.stopped||item.offDuty)&&item.q)vehicle(item,1)
  }
}
// Buildings and traffic are kept by block. The middle of a street is the border
// between two of them.
function onBlock(crowd,i,j,x0,x1,z0,z1){
  const block=crowd.blocks.get(i*64+j)
  if(block)for(const b of block.towers)
    if(b.rows.length&&b.x-b.w*.5<x1&&b.x+b.w*.5>x0&&b.z-b.d*.5<z1&&b.z+b.d*.5>z0)
      add(b.x,b.z,1,0,b.w*.5,b.d*.5,b.top,b,-1.5,.68)
  const {road}=crowd,slots=road.cells.get(tileKey(i,j))
  if(slots)for(const k of slots){
    const car=road.cars[k]
    if(!car||car.active||Math.abs(car.velocity||0)>.2)continue
    const {x,z}=car.p
    if(x<x0||x>x1||z<z0||z>z1||Math.floor(x/PITCH)!==i||Math.floor(z/PITCH)!==j)continue
    // Whoever only waits at a light takes the cover along.
    vehicle(car,car.speed&&!car.abandoned?5:0)
  }
}
export function look(crowd,p,reach){
  surroundings.count=0
  const x0=p.x-reach,x1=p.x+reach,z0=p.z-reach,z1=p.z+reach
  for(let i=Math.floor(x0/PITCH);i<=Math.floor(x1/PITCH);i++)
    for(let j=Math.floor(z0/PITCH);j<=Math.floor(z1/PITCH);j++)onBlock(crowd,i,j,x0,x1,z0,z1)
  for(let i=Math.floor(x0/TILE);i<=Math.floor(x1/TILE);i++)
    for(let j=Math.floor(z0/TILE);j<=Math.floor(z1/TILE);j++)loose(crowd,i,j)
}
// The list must not keep a wreck or a building alive.
export function forget(){
  for(let i=0;i<surroundings.count;i++)near[i].obj=null
  surroundings.count=0
}

// Does the way from (x,z) along (dx,dz) run through this rectangle around the
// origin? Its half sides are w and d.
function meets(x,z,dx,dz,w,d){
  if(w<=0||d<=0)return false
  let enter=0,leave=1
  for(let k=0;k<2;k++){
    const o=k?z:x,v=k?dz:dx,half=k?d:w
    if(Math.abs(v)<1e-6){
      if(Math.abs(o)>=half)return false
      continue
    }
    const s=(-half-o)/v,t=(half-o)/v
    enter=Math.max(enter,Math.min(s,t))
    leave=Math.min(leave,Math.max(s,t))
    if(enter>=leave)return false
  }
  return true
}
export function through(b,x0,z0,x1,z1,pad){
  const {ax,az}=b,x=x0-b.x,z=z0-b.z,dx=x1-x0,dz=z1-z0
  return meets(x*ax+z*az,z*ax-x*az,dx*ax+dz*az,dz*ax-dx*az,b.length+pad,b.width+pad)
}
// Metres from the outline of a box. Negative inside.
export function outside(b,x,z){
  const dx=x-b.x,dz=z-b.z
  return Math.max(Math.abs(dx*b.ax+dz*b.az)-b.length,Math.abs(dz*b.ax-dx*b.az)-b.width)
}
// Is there room for somebody to stand here?
export function roomFor(x,z,margin){
  for(let i=0;i<surroundings.count;i++)if(outside(near[i],x,z)<margin)return false
  return true
}
// Is there a building on the straight way? Works over any distance.
export function walled(crowd,from,to,pad=.3){
  const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/28))
  let last
  for(let k=0;k<=n;k++){
    const block=crowd.blocks.get(cell(from.x+dx*k/n,from.z+dz*k/n))
    if(!block||block===last)continue
    last=block
    for(const b of block.towers)
      if(b.rows.length&&meets(from.x-b.x,from.z-b.z,dx,dz,b.w*.5+pad,b.d*.5+pad))return true
  }
  return false
}

const eye=vec(),toward=vec()
export function clearView(crowd,x,y,z,target,self=null){
  eye.set(x,y,z)
  const d=toward.subVectors(target,eye).length()
  return d<.1||!cover(crowd.arena,eye,toward.multiplyScalar(1/d),d-.06,self)
}
