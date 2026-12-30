import {H,MAT as M,UP,vec,quat} from './common.js'
import {grain} from './crush-front.js'
import {releasePane} from './fracture-detail.js'

// How a storey looks while it is being crushed. Every upright and every pane
// hinges at half height and is pushed out of the facade, because its length
// does not change while the floors close on each other. Glass is shed half way.
const half=H*.5
const along=vec(),from=vec(),to=vec(),elbow=vec(),spin=quat()
const hidden=1e-4

const isPane=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
const upright=a=>Math.abs(a.s.y-H)<.02&&Math.abs(a.q.x)+Math.abs(a.q.z)<.01

function hinge(a,start,end,q){
  along.subVectors(end,start)
  const length=along.length()
  a.p.addVectors(start,end).multiplyScalar(.5)
  a.s.y=Math.max(.05,length)
  if(length>.001)a.q.multiplyQuaternions(spin.setFromUnitVectors(UP,along.divideScalar(length)),q)
}

// `floor` is the height of the foot of the bay in the frame of `parts`.
export function fold(b,tile,parts,floor,seed=0){
  const joints=[],loose=[]
  const f=Math.round((tile.p.y-b.base)/H-.5)
  parts.forEach((a,n)=>{
    if(!upright(a)){
      if(a.s.x*a.s.y+a.s.y*a.s.z+a.s.x*a.s.z>.5)loose.push({a:{...a,p:a.p.clone(),q:a.q},p:a.p.clone(),high:a.p.y-floor>half})
      return
    }
    const part=()=>({...a,p:a.p.clone(),q:a.q.clone(),s:a.s.clone()})
    const r=grain(b,f,tile.i,tile.j,n+7+seed)
    const out=isPane(a)||tile.wall?vec(0,0,1).applyQuaternion(a.q):vec(Math.cos(r*6.3),0,Math.sin(r*6.3))
    // A corner post belongs to two facades and leaves between them.
    if(tile.wall&&!isPane(a))out.set(Math.sign(tile.p.x-b.x)*(tile.i===0||tile.i===b.nx-1),0,
      Math.sign(tile.p.z-b.z)*(tile.j===0||tile.j===b.nz-1)).normalize()
    joints.push({lo:part(),hi:part(),q:a.q,x:a.p.x,z:a.p.z,out,bulge:.5+.5*r,at:.38+.24*grain(b,f,tile.i,tile.j,n+31),
      glass:isPane(a)&&b.style!==2&&b.style!==4&&!b.residential})
  })
  return {floor,joints,loose,shed:false}
}

export function foldParts(folded){
  const parts=[]
  for(const j of folded.joints)parts.push(j.lo,j.hi)
  for(const l of folded.loose)parts.push(l.a)
  return parts
}

export function moveFold(folded,shift){
  folded.floor+=shift.y
  for(const j of folded.joints){
    j.x+=shift.x
    j.z+=shift.z
  }
  for(const l of folded.loose)l.p.add(shift)
}

// `drop` moves the upper end of the bay and `lift` the lower end.
export function bend(folded,drop,lift,shed){
  const {floor,joints,loose}=folded
  for(const j of joints){
    if(shed&&j.glass){
      j.lo.s.y=j.hi.s.y=j.lo.s.x=j.hi.s.x=hidden
      continue
    }
    from.set(j.x,floor,j.z).add(lift)
    to.set(j.x,floor+H,j.z).add(drop)
    const reach=along.subVectors(to,from).length()*.5
    const out=Math.sqrt(Math.max(0,half*half-reach*reach))*j.bulge
    elbow.lerpVectors(from,to,j.at).addScaledVector(j.out,out)
    hinge(j.lo,from,elbow,j.q)
    hinge(j.hi,elbow,to,j.q)
  }
  for(const l of loose)l.a.p.copy(l.p).add(l.high?drop:lift)
}

// Copies of a standing bay, marked as severed so rooms go dark and the
// facade keeps its pattern while it turns.
export function release(b,parts){
  return parts.filter(a=>!a.detail||a.s.y>.4).map(a=>{
    const copy={...a,p:a.p.clone(),q:a.q.clone(),s:a.s.clone()}
    if(isPane(copy))releasePane(copy,a.p.x,a.p.z)
    return copy
  })
}

// Express parts of the standing city in the frame of a moving block, which
// is where the renderer draws them. The copies are reused from step to step.
const back=quat()
export function intoFrame(s,parts,views){
  back.copy(s.q).invert()
  for(let n=0;n<parts.length;n++){
    const a=parts[n],v=views[n]??=({...a,p:vec(),q:quat()})
    v.p.copy(a.p).sub(s.p).applyQuaternion(back)
    v.q.multiplyQuaternions(back,a.q)
    v.s=a.s
  }
  return views
}
