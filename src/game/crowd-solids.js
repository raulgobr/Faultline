import {ID,quat,rot,vec} from './common.js'
import {tile,tileKey,TILE} from './crowd-grid.js'
import {pushOutside} from './crowd-piles.js'
import {STEP} from './floors.js'

// What stands in the districts on the shores and takes up ground: buildings,
// walls, the feet of cranes, tanks and other structures, containers and the
// like. The paths are laid out around them. Later they only stop those who have
// left the paths. Everything is a rectangle on the ground.
const HEAD=1.9,WIDE=2.2,SHOULDER=.42,SQUARE=14
const BARS=new Set(['wall','stall','fence'])
const axis=vec(),place=vec(),turn=quat()

// Half sizes of a turned box along the axes of the world.
function reach({s,q=ID}){
  const half=[0,0,0]
  for(const [k,size] of [['x',s.x],['y',s.y],['z',s.z]]){
    axis.set(0,0,0)
    axis[k]=size*.5
    axis.applyQuaternion(q)
    half[0]+=Math.abs(axis.x)
    half[1]+=Math.abs(axis.y)
    half[2]+=Math.abs(axis.z)
  }
  return half
}
// The boxes of a member of a structure that somebody on foot would walk into, on the
// street or on a floor at the height `base`.
function* footprints({x,y=0,z,yaw=0,members=[]},index,base){
  const facing=rot(0,yaw),lift=base?y-base:0
  for(const {id,hulls,parts} of members)for(const box of hulls??parts??[]){
    // Most of a structure is far above everybody's head.
    if(box.p.y+lift-(box.s.x+box.s.y+box.s.z)*.5>HEAD)continue
    place.copy(box.p).applyQuaternion(facing)
    turn.copy(facing).multiply(box.q??ID)
    const [rx,ry,rz]=reach({s:box.s,q:turn})
    place.y+=lift
    if(place.y-ry<HEAD&&place.y+ry>.4)yield {x:x+place.x,z:z+place.z,rx,rz,of:index,id,member:null}
  }
}

export class Obstacles{
  // Of a floor above the street only what is inside `box` counts: {x0,x1,z0,z1}.
  constructor(city,{base=0,box=null}={}){
    this.cells=new Map()
    // Walls and structures by tile. The crowd knows buildings and most props itself.
    this.walls=new Map()
    const inside=(x,z)=>!box||x>box.x0-SQUARE&&x<box.x1+SQUARE&&z>box.z0-SQUARE&&z<box.z1+SQUARE
    if(!base)for(const b of city.towers)if(b.area)this.add({x:b.x,z:b.z,rx:b.w*.5,rz:b.d*.5})
    for(const o of city.props)if((o.s.x>WIDE||o.s.z>WIDE)&&inside(o.p.x,o.p.z)&&o.p.y-o.s.y*.5<base+HEAD&&o.p.y+o.s.y*.5>base+.3){
      const [rx,,rz]=reach(o),box={x:o.p.x,z:o.p.z,rx,rz,of:-1,id:null,member:null,prop:o}
      // Too long to be walked around like a bin or a lamp, unless it stands at an angle.
      if(!base&&BARS.has(o.kind)&&rx*rz*4<o.s.x*o.s.z*1.2)this.stand(box)
      else this.add(box)
    }
    for(const a of city.fixed||[])if(a.solid&&inside(a.p.x,a.p.z))this.wall(a,base)
    for(const [i,def] of (city.structures||[]).entries())if(inside(def.x,def.z))for(const box of footprints(def,i,base))this.stand(box)
  }
  wall(a,base){
    const [rx,ry,rz]=reach(a)
    if(a.p.y+ry>base+STEP&&a.p.y-ry<base+HEAD)this.stand({x:a.p.x,z:a.p.z,rx,rz,of:-1,id:null,member:null})
  }
  stand(box){
    const {x,z,rx,rz}=box,wide=SHOULDER
    this.add(box)
    for(let i=Math.floor((x-rx-wide)/TILE);i<=Math.floor((x+rx+wide)/TILE);i++)
      for(let j=Math.floor((z-rz-wide)/TILE);j<=Math.floor((z+rz+wide)/TILE);j++){
        const key=tileKey(i,j),list=this.walls.get(key)
        list?list.push(box):this.walls.set(key,[box])
      }
  }
  // Nobody walks through a wall or the leg of a crane, as long as it stands.
  keepOut(a,structures){
    const {p}=a,list=this.walls.get(tile(p.x,p.z))
    if(!list||p.y>HEAD)return
    for(let i=0;i<list.length;i++){
      const box=list[i],rx=box.rx+SHOULDER,rz=box.rz+SHOULDER,dx=p.x-box.x,dz=p.z-box.z
      if(dx<rx&&dx>-rx&&dz<rz&&dz>-rz&&standing(box,structures))pushOutside(a,box.x,box.z,rx,rz)
    }
  }
  add(box){
    const {x,z,rx,rz}=box
    this.each(x-rx,z-rz,x+rx,z+rz,key=>{
      const list=this.cells.get(key)
      list?list.push(box):this.cells.set(key,[box])
    })
  }
  each(x0,z0,x1,z1,visit){
    for(let i=Math.floor(x0/SQUARE);i<=Math.floor(x1/SQUARE);i++)
      for(let j=Math.floor(z0/SQUARE);j<=Math.floor(z1/SQUARE);j++)visit(i*1024+j)
  }
  // Does the straight way between two places touch something, for somebody who
  // is `wide` metres from the middle to the shoulder?
  blocked(ax,az,bx,bz,wide){
    let hit=false
    this.each(Math.min(ax,bx)-wide,Math.min(az,bz)-wide,Math.max(ax,bx)+wide,Math.max(az,bz)+wide,key=>{
      if(!hit)hit=!!this.cells.get(key)?.some(b=>crosses(b,ax,az,bx-ax,bz-az,wide))
    })
    return hit
  }
}
// The structures are made after the crowd, in the order of their definitions.
function standing(box,structures){
  // One that has been knocked away is somewhere else now.
  if(box.prop)return box.prop.p.x===box.x&&box.prop.p.z===box.z
  if(box.of<0||!structures)return true
  box.member??=structures.list[box.of]?.members.find(m=>m.id===box.id)??null
  return box.member?.standing!==false
}
function crosses({x,z,rx,rz},ax,az,dx,dz,wide){
  let enter=0,leave=1
  for(const [from,step,middle,half] of [[ax,dx,x,rx+wide],[az,dz,z,rz+wide]]){
    if(Math.abs(step)<1e-6){
      if(Math.abs(from-middle)>=half)return false
      continue
    }
    const a=(middle-half-from)/step,b=(middle+half-from)/step
    enter=Math.max(enter,Math.min(a,b))
    leave=Math.min(leave,Math.max(a,b))
  }
  return enter<leave
}
