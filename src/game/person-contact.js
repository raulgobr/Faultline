import {vec,quat,clamp} from './common.js'
import {CrowdRig} from './crowd-model.js'
import {personMeshes} from './geometry.js'
import {displayWalk} from './crowd-motion.js'

// Queries and rendering share joint coordinates, but never share mutable
// instances. Only the few actors close to the ray need to build a pose.
const rig=new CrowdRig(), local=vec(), direction=vec(), inverse=quat()
const view={alpha:1}, axes=['x','y','z']
const result={dist:0,bodyPart:null}
const meshes=personMeshes()
// Hair, boots and folded garments can extend beyond a nominal unit box.
const extents={}
for(const [name,mesh] of Object.entries(meshes)){
  const radius=extents[name]=vec()
  for(let i=0;i<mesh.length;i+=8){
    radius.x=Math.max(radius.x,Math.abs(mesh[i]))
    radius.y=Math.max(radius.y,Math.abs(mesh[i+1]))
    radius.z=Math.max(radius.z,Math.abs(mesh[i+2]))
  }
}

// First intersect the oriented part bounds. For tailored garments and the
// head, test only the surviving parts against the original loft triangles.
// The transformed ray keeps its original distance parameter in metres.
function intersect(m,p,d,best){
  inverse.copy(m.q).conjugate()
  local.subVectors(p,m.p).applyQuaternion(inverse)
  direction.copy(d).applyQuaternion(inverse)
  let entry=0,exit=best
  for(const axis of axes){
    local[axis]/=m.s[axis]
    direction[axis]/=m.s[axis]
    const x=local[axis],v=direction[axis]
    const radius=extents[m.shape]?.[axis]??.5
    if(Math.abs(v)<1e-8){
      if(Math.abs(x)>radius)return Infinity
    }else{
      const k=-x/v,h=radius/Math.abs(v)
      entry=Math.max(entry,k-h)
      exit=Math.min(exit,k+h)
      if(entry>exit)return Infinity
    }
  }
  const mesh=meshes[m.shape]
  if(!mesh)return entry
  const {x:dx,y:dy,z:dz}=direction
  let nearest=Infinity
  for(let i=0;i<mesh.length;i+=24){
    const x=mesh[i],y=mesh[i+1],z=mesh[i+2]
    const ax=mesh[i+8]-x,ay=mesh[i+9]-y,az=mesh[i+10]-z
    const bx=mesh[i+16]-x,by=mesh[i+17]-y,bz=mesh[i+18]-z
    const rx=dy*bz-dz*by,ry=dz*bx-dx*bz,rz=dx*by-dy*bx
    const det=ax*rx+ay*ry+az*rz
    if(Math.abs(det)<1e-8)continue
    const sx=local.x-x,sy=local.y-y,sz=local.z-z
    const u=(sx*rx+sy*ry+sz*rz)/det
    if(u<0||u>1)continue
    const qx=sy*az-sz*ay,qy=sz*ax-sx*az,qz=sx*ay-sy*ax
    const v=(dx*qx+dy*qy+dz*qz)/det
    if(v<0||u+v>1)continue
    const t=(bx*qx+by*qy+bz*qz)/det
    // A segment can begin inside a moving part. An outward crossing
    // in front of the origin distinguishes that case from an empty corner.
    if(t>=0&&t<nearest)nearest=!entry&&det<0?0:t
  }
  return nearest
}

export function personContact(a,p,d,limit,dt,field){
  const x=a.p.x-p.x,y=a.p.y+1-p.y,z=a.p.z-p.z
  const t=clamp(x*d.x+y*d.y+z*d.z,0,limit)
  if((x-t*d.x)**2+(y-t*d.y)**2+(z-t*d.z)**2>1.65**2)return null
  rig.begin()
  rig.draw(a,0,displayWalk(a,view,dt,0,field))
  result.dist=limit
  for(const m of rig.parts){
    if(!m.bodyPart)continue
    const dist=intersect(m,p,d,result.dist)
    if(dist>=result.dist)continue
    result.dist=dist
    result.bodyPart=m.bodyPart
  }
  return result.dist<limit?result:null
}
