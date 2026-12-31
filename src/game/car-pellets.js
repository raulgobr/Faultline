import {vec,quat,part,MAT} from './common.js'
import {builtShapes} from './automotive.js'
import {SHEET} from './wall-bite.js'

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
const Z=vec(0,0,1),from=vec(),way=vec(),slope=vec(),spot=vec(),back=quat(),bent=[0,0,0]
const offset=pair=>((pair&63)-32)/32

// Metres by which a dent moves a vertex along the car (geometry-pass.js).
function dent(param,x,z){
  const pair=z>0?param>>>12:param,left=offset(pair),right=offset(pair>>>6)
  const side=Math.max(-1,Math.min(1,x*2.35)),u=Math.max(0,Math.min(1,(Math.abs(z)-.145)/.355))
  return u*u*(3-2*u)*side*((right-left)*.5+side*(left+right)*.5)
}
// How far the ray (from, way) runs to the outside of a mesh, up to `best`.
// The normal of the triangle it meets goes to `slope`.
function meet(a,mesh,best){
  const {x:sx,y:sy,z:sz}=a.s,{x:ox,y:oy,z:oz}=from,{x:dx,y:dy,z:dz}=way,dented=a.mat===MAT.CAB&&a.param>0
  for(let i=0;i<mesh.length;i+=24){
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
// One hole per pellet that reaches painted metal before it meets a window. The
// software renderer has no such meshes and goes without holes.
export function pepper(arena,car,pits,dir){
  const meshes=builtShapes()
  if(!meshes)return
  const seen=car.full.filter(a=>(a.mat===MAT.CAB||a.mat===MAT.GLASS)&&meshes[a.shape])
  let holes=car.full.filter(a=>a.mat===MAT.WOUND).length
  for(const {p} of pits){
    if(holes>=HOLES)return
    let best=BEHIND,on=null,normal=null
    for(const a of seen){
      back.copy(car.q).multiply(a.q).invert()
      from.copy(p).addScaledVector(dir,-BEFORE).sub(car.p)
      from.applyQuaternion(inverse.copy(car.q).invert()).sub(a.p).applyQuaternion(inverse.copy(a.q).invert())
      way.copy(dir).applyQuaternion(back)
      const reach=meet(a,meshes[a.shape],best)
      if(reach>=best)continue
      best=reach
      on=a
      normal=slope.clone().normalize()
      spot.copy(from).addScaledVector(way,reach).addScaledVector(normal,.0025).applyQuaternion(a.q).add(a.p)
    }
    if(on?.mat!==MAT.CAB)continue
    const wide=.046+.022*arena.random(),q=on.q.clone().multiply(quat().setFromUnitVectors(Z,normal))
    // A panel that comes off takes its holes along.
    car.full.push(Object.assign(part(spot.x,spot.y,spot.z,wide,wide,.003,on.color,MAT.WOUND,q,'box',SHEET+arena.random()*.98),
      {detail:true,cosmetic:true,on}))
    holes++
  }
}
