import {vec,quat,part,MAT} from './common.js'
import {builtShapes} from './automotive.js'
import {CENTRED,SHEET} from './wall-bite.js'

const local=vec(),inverse=quat(),at=vec()
// Metres by which a rim drops once the air is out, for a tyre of .335 m.
const DROP=.054

const inside=(car,p)=>local.copy(p).sub(car.p).applyQuaternion(inverse.copy(car.q).invert())

// Shot through the wall of a tyre. The rim sinks into the rubber and the
// rubber bulges. Every part of the wheel sits on the same axle.
export function burstTyres(arena,car,p){
  inside(car,p)
  for(const tyre of car.full){
    if(tyre.mat!==MAT.TIRE||tyre.burst)continue
    const r=tyre.s.x*.5,dz=local.z-tyre.p.z,dy=local.y-tyre.p.y
    if(local.x*tyre.p.x<0||Math.abs(local.x-tyre.p.x)>.34||dz*dz+dy*dy>(r+.05)**2)continue
    const drop=DROP*r/.335,x=tyre.p.x,z=tyre.p.z
    for(const a of car.full)if(a.rolling&&Math.abs(a.p.x-x)<.2&&Math.abs(a.p.z-z)<.05)a.p.y-=drop
    tyre.burst=true
    tyre.s.set(tyre.s.x-drop*2,tyre.s.y*1.24,tyre.s.z-drop*2)
    arena.emit('snap',p.clone(),.6,null)
  }
}

// Pellets at the height of the windows craze all of them at once. The second
// blast into the cabin leaves only holes.
export function crackCabin(arena,car,p,normal,share){
  const cabin=car.hulls.find(a=>a.cabinHull)
  if(!cabin||share<.12)return
  inside(car,p)
  at.copy(local).sub(cabin.p)
  if(Math.abs(at.x)>cabin.s.x*.5+.12||Math.abs(at.y)>cabin.s.y*.5+.1||Math.abs(at.z)>cabin.s.z*.5+.2)return
  car.cabinDamage=(car.cabinDamage||0)+.27*share
  arena.emit('shatter',p.clone(),.5+.5*share,normal,{glazing:1})
}

// --- holes in the paint -----------------------------------------------------------
// The solver knows a car as a few boxes. The place and slope of a hole come
// from the painted mesh, bent as its shader bends it.
const HOLES=54,BEFORE=.7,BEHIND=1.3
const Z=vec(0,0,1),way=vec(),right=vec(),above=vec(),slope=vec(),back=quat(),bent=[0,0,0]
// One entry per pellet, used again for every blast.
const paths=Array.from({length:9},()=>({from:vec(),u:0,v:0,best:0,on:null,spot:vec(),normal:vec()}))
const offset=pair=>((pair&63)-32)/32

// Metres by which a dent moves a vertex along the car (geometry-pass.js).
function dent(param,x,z){
  const pair=z>0?param>>>12:param,left=offset(pair),right=offset(pair>>>6)
  const side=Math.max(-1,Math.min(1,x*2.35)),u=Math.max(0,Math.min(1,(Math.abs(z)-.145)/.355))
  return u*u*(3-2*u)*side*((right-left)*.5+side*(left+right)*.5)
}
// The pellets fly side by side, so what lies in their path shows in a view
// along it. `near` gets the triangles that touch the frame around them all.
// Nearly all of a mesh is sorted out here, at a few products a corner.
const near=[]
function inPath(a,mesh,count){
  const {x:sx,y:sy,z:sz}=a.s,dented=a.mat===MAT.CAB&&a.param>0
  let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity
  for(let i=0;i<count;i++){
    const {u,v}=paths[i]
    u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)
  }
  near.length=0
  const loose=dented?1:0,wide=Math.abs(right.x)*sx+Math.abs(right.y)*sy+Math.abs(right.z)*(sz+loose)
  const high=Math.abs(above.x)*sx+Math.abs(above.y)*sy+Math.abs(above.z)*(sz+loose)
  if(u0>wide*.51||u1<-wide*.51||v0>high*.51||v1<-high*.51)return
  const ux=right.x*sx,uy=right.y*sy,uz=right.z*sz,vx=above.x*sx,vy=above.y*sy,vz=above.z*sz
  for(let i=0;i<mesh.length;i+=24){
    let left=0,over=0,under=0,beyond=0
    for(let k=i;k<i+24;k+=8){
      const x=mesh[k],y=mesh[k+1],z=mesh[k+2],shift=dented?dent(a.param,x,z):0
      const u=x*ux+y*uy+z*uz+shift*right.z,v=x*vx+y*vy+z*vz+shift*above.z
      if(u<u0)left++;else if(u>u1)beyond++
      if(v<v0)under++;else if(v>v1)over++
    }
    if(left<3&&beyond<3&&under<3&&over<3)near.push(i)
  }
}
// How far a pellet runs to the outside of a mesh, up to `best`. The normal of
// the triangle it meets goes to `slope`.
function meet(a,mesh,from,best){
  const {x:sx,y:sy,z:sz}=a.s,{x:ox,y:oy,z:oz}=from,{x:dx,y:dy,z:dz}=way,dented=a.mat===MAT.CAB&&a.param>0
  for(const i of near){
    for(let k=0;k<3;k++)bent[k]=mesh[i+k*8+2]*sz+(dented?dent(a.param,mesh[i+k*8],mesh[i+k*8+2]):0)
    const ax=mesh[i]*sx,ay=mesh[i+1]*sy,az=bent[0]
    const ux=mesh[i+8]*sx-ax,uy=mesh[i+9]*sy-ay,uz=bent[1]-az,vx=mesh[i+16]*sx-ax,vy=mesh[i+17]*sy-ay,vz=bent[2]-az
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,facing=nx*dx+ny*dy+nz*dz
    if(facing>-1e-9)continue
    const tx=ox-ax,ty=oy-ay,tz=oz-az,t=-(nx*tx+ny*ty+nz*tz)/facing
    if(t<0||t>=best)continue
    const qx=ty*dz-tz*dy,qy=tz*dx-tx*dz,qz=tx*dy-ty*dx
    const v=(ux*qx+uy*qy+uz*qz)/facing,u=-(vx*qx+vy*qy+vz*qz)/facing
    if(u<0||v<0||u+v>1)continue
    best=t
    slope.set(nx,ny,nz)
  }
  return best
}
// All pellets against one part of the car.
function meetPart(car,a,mesh,pits,count,dir){
  inverse.copy(car.q).multiply(a.q).invert()
  way.copy(dir).applyQuaternion(inverse)
  right.set(way.z,0,-way.x)
  if(right.lengthSq()<1e-6)right.set(1,0,0)
  above.crossVectors(way,right.normalize())
  back.copy(car.q).invert()
  for(let i=0;i<count;i++){
    const path=paths[i]
    path.from.copy(pits[i].p).addScaledVector(dir,-BEFORE).sub(car.p).applyQuaternion(back).sub(a.p)
    path.from.applyQuaternion(inverse.copy(a.q).invert())
    path.u=path.from.dot(right)
    path.v=path.from.dot(above)
  }
  inPath(a,mesh,count)
  if(!near.length)return
  for(let i=0;i<count;i++){
    const path=paths[i],reach=meet(a,mesh,path.from,path.best)
    if(reach>=path.best)continue
    path.best=reach
    path.on=a
    path.normal.copy(slope).normalize()
    path.spot.copy(path.from).addScaledVector(way,reach).addScaledVector(path.normal,.0025).applyQuaternion(a.q).add(a.p)
  }
}
// One hole per pellet that reaches painted metal before it meets a window. The
// software renderer has no such meshes and goes without holes. Returns how many
// met metal, their middle and the way out of the metal there, in the world.
const struck={count:0,p:vec(),normal:vec()}
export function pepper(arena,car,pits,dir){
  const meshes=builtShapes()
  struck.count=0
  struck.p.set(0,0,0)
  struck.normal.set(0,0,0)
  if(!meshes)return struck
  const count=Math.min(pits.length,paths.length)
  for(let i=0;i<count;i++)Object.assign(paths[i],{best:BEHIND,on:null})
  let holes=0
  for(const a of car.full){
    if(a.mat===MAT.WOUND)holes++
    else if((a.mat===MAT.CAB||a.mat===MAT.GLASS)&&meshes[a.shape])meetPart(car,a,meshes[a.shape],pits,count,dir)
  }
  for(let i=0;i<count;i++){
    const {on,spot,normal}=paths[i]
    if(on?.mat!==MAT.CAB)continue
    struck.count++
    struck.p.add(spot)
    struck.normal.add(local.copy(normal).applyQuaternion(on.q))
    if(holes>=HOLES)continue
    const wide=.046+.022*arena.random(),q=on.q.clone().multiply(quat().setFromUnitVectors(Z,normal))
    // A panel that comes off takes its holes along.
    car.full.push(Object.assign(part(spot.x,spot.y,spot.z,wide,wide,.003,CENTRED,MAT.WOUND,q,'box',SHEET+arena.random()*.98),
      {detail:true,cosmetic:true,on}))
    holes++
  }
  struck.p.multiplyScalar(1/Math.max(1,struck.count)).applyQuaternion(car.q).add(car.p)
  struck.normal.applyQuaternion(car.q).normalize()
  return struck
}
