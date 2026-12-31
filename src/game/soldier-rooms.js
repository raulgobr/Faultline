import {vec,clamp} from './common.js'
import {floorPlan} from './floor-plan.js'
import {forget,obstacle,roomFor,surroundings,upright} from './soldier-boxes.js'
import {findWay} from './soldier-way.js'

// The ground floor of a building the way a soldier needs it: which rooms there
// are, which doors join them, and the way through a room around its furniture.
export const STREET=-1
const NOWHERE=-2
// Every door and every way through a room is at least 90 cm wide.
const PAD=.24,OUT=.08,BODY=.2
const HEAD=1.8,FLAT=.2,AROUND=3.5

const floors=new WeakMap()
export function groundFloor(b){
  let floor=floors.get(b)
  if(!floor)floors.set(b,floor=draw(b))
  return floor
}
function draw(b){
  const plan=floorPlan(b),rooms=plan.rooms(0),doors=[]
  rooms.forEach((room,i)=>{
    for(const {p,dir,width,street} of room.doors){
      const twin=doors.find(o=>Math.abs(o.p.x-p.x)+Math.abs(o.p.z-p.z)<.05)
      // `dir` points out of the room `from`.
      if(twin)twin.to=i
      else doors.push({p,dir,width,from:i,to:street?STREET:NOWHERE})
    }
  })
  const walls=plan.walls(0).filter(w=>w.y0<HEAD)
  for(const door of doors)if(door.to===STREET)walls.push(front(door,-1),front(door,1))
  return {b,rooms,doors,walls,pillars:plan.pillars??[]}
}
// The front of the house beside a street door.
const REACH=2.2,THICK=.12
function front({p,dir,width},side){
  const at=side*(width*.5+REACH),x=p.x+dir.z*at,z=p.z+dir.x*at
  const w=Math.abs(dir.z)*REACH+Math.abs(dir.x)*THICK,d=Math.abs(dir.x)*REACH+Math.abs(dir.z)*THICK
  return {x0:x-w,x1:x+w,z0:z-d,z1:z+d,y0:0}
}

export const within=(b,p,margin=0)=>Math.abs(p.x-b.x)<b.w*.5+margin&&Math.abs(p.z-b.z)<b.d*.5+margin
// The room around this point, or the nearest one for somebody in a doorway.
export function roomAt({rooms},p){
  let best=Infinity,at=0
  for(let i=0;i<rooms.length&&best>0;i++){
    const r=rooms[i],d=Math.max(r.x0-p.x,p.x-r.x1,0)+Math.max(r.z0-p.z,p.z-r.z1,0)
    if(d<best){best=d;at=i}
  }
  return at
}

// The first door on the shortest way from one room to another, or to the
// street. Searched from the far end, and never through the street.
const queue=new Int8Array(64),seen=new Uint8Array(64)
export function doorToward({doors},from,to){
  seen.fill(0)
  let head=0,tail=1
  queue[0]=to
  seen[to+2]=1
  while(head<tail){
    const at=queue[head++]
    for(const d of doors){
      const next=d.from===at?d.to:d.to===at?d.from:NOWHERE
      if(next===NOWHERE||seen[next+2])continue
      if(next===from)return d
      seen[next+2]=1
      if(next!==STREET)queue[tail++]=next
    }
  }
  return null
}

// Walls, columns and furniture between here and there.
function clutter(crowd,floor,p,goal){
  const {b,walls,pillars}=floor
  const x0=Math.min(p.x,goal.x)-AROUND,x1=Math.max(p.x,goal.x)+AROUND
  const z0=Math.min(p.z,goal.z)-AROUND,z1=Math.max(p.z,goal.z)+AROUND
  surroundings.count=0
  for(const w of walls)if(w.x0<x1&&w.x1>x0&&w.z0<z1&&w.z1>z0)
    obstacle((w.x0+w.x1)*.5,(w.z0+w.z1)*.5,(w.x1-w.x0)*.5,(w.z1-w.z0)*.5)
  for(const {x,z,w} of pillars)if(x>x0&&x<x1&&z>z0&&z<z1)obstacle(x,z,w*.5,w*.5)
  const storey=crowd.arena.indoors?.open.find(o=>o.b===b)?.storeys.get(0)
  for(const item of storey?.made?.solids??[]){
    const {x,y,z}=item.p,half=item.s.y*.5
    if(x>x0&&x<x1&&z>z0&&z<z1&&y-half<b.base+HEAD&&y+half>b.base+FLAT)upright(item)
  }
}
const bounds={x0:0,x1:0,z0:0,z1:0}
export function wayInside(crowd,floor,a,goal){
  const s=a.soldier,{b}=floor
  bounds.x0=b.x-b.w*.5+BODY
  bounds.x1=b.x+b.w*.5-BODY
  bounds.z0=b.z-b.d*.5+BODY
  bounds.z1=b.z+b.d*.5-BODY
  clutter(crowd,floor,a.p,goal)
  s.steps=roomFor(goal.x,goal.z,PAD)?findWay(a.p,goal,s.way,PAD,OUT,bounds):0
  s.step=0
  forget()
  return s.steps>0
}

// Through a door and at once to one side of it, so that the next man has room.
const goal=vec()
export function through(crowd,floor,a,{p,dir,from},room){
  const sign=from===room?1:-1,dx=dir.x*sign,dz=dir.z*sign,side=a.soldier.index&1?1:-1
  for(const [deep,aside] of [[.95,side],[.95,-side],[1.25,0],[.8,0]]){
    goal.set(p.x+dx*deep-dz*aside*1.05,a.p.y,p.z+dz*deep+dx*aside*1.05)
    if(wayInside(crowd,floor,a,goal))return true
  }
  return false
}

// Nobody is pushed through a partition or a window by his comrades. Only the
// doors to the street are open.
export function holdInside(a,b){
  const {p}=a,{walls,doors}=groundFloor(b)
  for(const w of walls){
    const thin=w.x1-w.x0<w.z1-w.z0
    const low=(thin?w.x0:w.z0)-BODY,high=(thin?w.x1:w.z1)+BODY,at=thin?p.x:p.z,along=thin?p.z:p.x
    if(at<=low||at>=high||along<(thin?w.z0:w.x0)-.02||along>(thin?w.z1:w.x1)+.02)continue
    const to=at-low<high-at?low:high
    if(thin)p.x=to
    else p.z=to
  }
  for(const {to,p:q,dir,width} of doors)
    if(to===STREET&&Math.abs((p.x-q.x)*dir.z-(p.z-q.z)*dir.x)<width*.5&&Math.abs((p.x-q.x)*dir.x+(p.z-q.z)*dir.z)<1.4)return
  if(!within(b,p))return
  p.x=clamp(p.x,b.x-b.w*.5+BODY,b.x+b.w*.5-BODY)
  p.z=clamp(p.z,b.z-b.d*.5+BODY,b.z+b.d*.5-BODY)
}
