import {vec,TAU,UP} from './common.js'

// Small tools for meshes that are modelled in metres once, then drawn as instances.
// Eight numbers a vertex: position, normal and texture coordinate.
const side=vec(),over=vec(),along=vec(),point=vec(),normal=vec()

// A round bar through the given points.
export function tube(out,pts,radii,sides){
  const rings=[]
  let length=0
  for(let i=0;i<pts.length;i++){
    along.subVectors(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)]).normalize()
    side.crossVectors(along,Math.abs(along.y)>.9?vec(1,0,0):UP).normalize()
    over.crossVectors(side,along)
    if(i)length+=pts[i].distanceTo(pts[i-1])
    const ring=[]
    for(let k=0;k<=sides;k++){
      const a=k/sides*TAU
      normal.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(over,Math.sin(a))
      const p=pts[i].clone().addScaledVector(normal,radii[i])
      ring.push([p.x,p.y,p.z,normal.x,normal.y,normal.z,k/sides,length*.31])
    }
    rings.push(ring)
  }
  for(let i=0;i<rings.length-1;i++)for(let k=0;k<sides;k++){
    const a=rings[i][k],b=rings[i][k+1],c=rings[i+1][k+1],d=rings[i+1][k]
    out.push(...a,...c,...b,...a,...d,...c)
  }
}

// A closed, soft skin through rings of points. `at(v,a)` gives the point at height
// v from 0 to 1 and at angle a. Every corner takes the slope around it.
export function loft(out,rows,cols,at){
  const ring=(j,i)=>at(Math.max(0,Math.min(rows,j))/rows,((i+cols)%cols)/cols*TAU)
  const emit=(j,i)=>{
    const p=ring(j,i)
    normal.subVectors(ring(j,i+1),ring(j,i-1)).cross(side.subVectors(ring(j+1,i),ring(j-1,i))).normalize()
    out.push(p.x,p.y,p.z,normal.x,normal.y,normal.z,i/cols,j/rows)
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    emit(j,i);emit(j,i+1);emit(j+1,i+1)
    emit(j,i);emit(j+1,i+1);emit(j+1,i)
  }
  for(const j of [0,rows]){
    const middle=vec(),up=j?1:-1
    for(let i=0;i<cols;i++)middle.addScaledVector(ring(j,i),1/cols)
    for(let i=0;i<cols;i++){
      const a=ring(j,i),b=ring(j,i+1)
      for(const p of j?[middle,a,b]:[middle,b,a])out.push(p.x,p.y,p.z,0,up,0,.5,j/rows)
    }
  }
}

// Meshes live in a unit box. These give the box and squeeze the mesh into it.
export function bounds(data){
  const lo=vec(Infinity,Infinity,Infinity),hi=vec(-Infinity,-Infinity,-Infinity)
  for(let i=0;i<data.length;i+=8){
    point.set(data[i],data[i+1],data[i+2])
    lo.min(point)
    hi.max(point)
  }
  return {p:lo.clone().lerp(hi,.5),s:hi.sub(lo)}
}
export function boxed(data,{p,s}){
  const mesh=new Float32Array(data)
  for(let i=0;i<mesh.length;i+=8){
    mesh[i]=(mesh[i]-p.x)/s.x
    mesh[i+1]=(mesh[i+1]-p.y)/s.y
    mesh[i+2]=(mesh[i+2]-p.z)/s.z
  }
  return mesh
}

// One flat face with its corners in order. `both` also writes the back.
export function panel(out,corners,both=false){
  const [a,b,c,d]=corners
  normal.subVectors(b,a).cross(side.subVectors(c,a)).normalize()
  const uv=[[0,0],[1,0],[1,1],[0,1]]
  const emit=(list,sign)=>{for(const i of list){
    const p=corners[i]
    out.push(p.x,p.y,p.z,normal.x*sign,normal.y*sign,normal.z*sign,...uv[i])
  }}
  emit(d?[0,1,2,0,2,3]:[0,1,2],1)
  if(both)emit(d?[0,2,1,0,3,2]:[0,2,1],-1)
}
