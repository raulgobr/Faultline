import {vec,quat,clamp,part,MAT as M} from './common.js'
import {carShell,FLOOR,MIDDLE,WIDE,LONG} from './train-model.js'

// A car off the rails gets a coachwork of its own, which folds where it is
// hit. Until then all cars of a livery share one.
const PIECE=2.5            // metres, longer panels are cut before they can fold
const AXES=['x','y','z']
const longest=a=>Math.max(a.s.x,a.s.y,a.s.z)

function* lengths(a){
  const long=longest(a)
  // Baked pieces stay whole: half of one would be a small one, not a part of it.
  if(long<=PIECE*1.3||a.mat===M.SIGN||a.shape!=='box'){yield a;return}
  const axis=AXES.find(k=>a.s[k]===long),n=Math.ceil(long/PIECE)
  for(let i=0;i<n;i++){
    const p=vec(),s=a.s.clone()
    p[axis]=long*((i+.5)/n-.5)
    s[axis]=long/n
    yield {...a,s,p:p.applyQuaternion(a.q).add(a.p)}
  }
}
// The line has no current any more, or the car no contact with it.
const unlit=a=>a.mat===M.GLOW?{...a,mat:M.PLAIN,color:0x8b867b}:a

// What everything else in the city sees of a loose car. The coachwork is
// drawn by train.js, as one model.
export const CHASSIS=[part(0,FLOOR-.12-MIDDLE,0,WIDE-.3,.12,LONG-.5,0x24292d,M.METAL)]

export function strip(car){
  const {cars,livery}=car.train,shell=carShell(livery,false)
  const list=[...shell.shell,...shell.leaves[0],...shell.leaves[1]]
  if(car.index===0)list.push(...shell.front)
  if(car.index===cars.length-1)list.push(...shell.rear)
  car.mesh=[]
  for(const a of list)car.mesh.push(...lengths(unlit(a)))
  car.seated=new Set(car.riders)
  car.mesh.push(...car.riders)
  car.shade=shell.plain
}

const local=vec(),spare=vec(),turn=quat(),axis=vec()
function gap(a,at){
  local.copy(at).sub(a.p).applyQuaternion(turn.copy(a.q).conjugate())
  return Math.hypot(...AXES.map(k=>Math.max(0,Math.abs(local[k])-a.s[k]*.5)))
}
// at: where it was hit, out: from the middle of the car toward the obstacle,
// both in the frame of the car. deep: how far the metal gives way there.
export function dent(car,at,out,deep){
  const reach=1.3+deep*2.4,next=[]
  for(const a of car.mesh){
    // Whoever stood is on the floor now, where nobody sees them from outside.
    if(car.seated?.has(a))continue
    const d=gap(a,at)
    if(d>reach){next.push(a);continue}
    const share=(1-d/reach)**1.3
    if(a.mat===M.GLASS&&share*deep>.09)continue
    // Panels turn about the line where they still hold.
    axis.crossVectors(out,spare.copy(a.p).sub(at)).normalize()
    if(axis.lengthSq()<.5)axis.set(0,1,0)
    // The longer one is, the less it can turn without leaving the car.
    const bend=clamp(share*deep*.85,0,.5)*(((a.p.x*7+a.p.y*13+a.p.z*3)%1)>.35?1:-.6)*Math.min(1,PIECE/longest(a))
    next.push({...a,p:a.p.clone().addScaledVector(out,-deep*share),q:quat().setFromAxisAngle(axis,bend).multiply(a.q)})
  }
  car.seated=null
  car.mesh=next
}
