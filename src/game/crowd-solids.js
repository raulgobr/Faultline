import {ID,PITCH,quat,rot,vec} from './common.js'

// What stands in the districts on the shores and takes up ground: buildings,
// the feet of cranes, tanks and other structures, containers and the like. Used
// once, while the paths are laid out. Everything is a rectangle on the ground.
const HEAD=1.9,WIDE=2.2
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
// The boxes of a member of a structure that somebody on foot would walk into.
function* footprints({x,z,yaw=0,members=[]}){
  const facing=rot(0,yaw)
  for(const {hulls,parts} of members)for(const box of hulls??parts??[]){
    // Most of a structure is far above everybody's head.
    if(box.p.y-(box.s.x+box.s.y+box.s.z)*.5>HEAD)continue
    place.copy(box.p).applyQuaternion(facing)
    turn.copy(facing).multiply(box.q??ID)
    const [rx,ry,rz]=reach({s:box.s,q:turn})
    if(place.y-ry<HEAD&&place.y+ry>.4)yield {x:x+place.x,z:z+place.z,rx,rz}
  }
}

export class Obstacles{
  constructor(city){
    this.cells=new Map()
    for(const b of city.towers)if(b.area)this.add({x:b.x,z:b.z,rx:b.w*.5,rz:b.d*.5})
    for(const o of city.props)if(o.s.x>WIDE||o.s.z>WIDE){
      const [rx,,rz]=reach(o)
      this.add({x:o.p.x,z:o.p.z,rx,rz})
    }
    for(const def of city.structures||[])for(const box of footprints(def))this.add(box)
  }
  add(box){
    const {x,z,rx,rz}=box
    this.each(x-rx,z-rz,x+rx,z+rz,key=>{
      const list=this.cells.get(key)
      list?list.push(box):this.cells.set(key,[box])
    })
  }
  each(x0,z0,x1,z1,visit){
    for(let i=Math.floor(x0/PITCH);i<=Math.floor(x1/PITCH);i++)
      for(let j=Math.floor(z0/PITCH);j<=Math.floor(z1/PITCH);j++)visit(i*64+j)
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
