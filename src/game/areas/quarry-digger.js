import {vec,quat,clamp,MAT as M} from '../common.js'
import {piece} from './quarry-models.js'
import {DIGGER} from './quarry-plan.js'

// The excavator of the quarry. It is a structure whose five members move while they
// stand: quarry-works.js draws them in the pose of the moment. Whatever breaks off
// falls the way it stood just then.
export const YELLOW=0xc7962c
export const PIECES=['tracks','house','boom','stick','bucket']
const MODEL={tracks:'qrDigTracks',house:'qrDigHouse',boom:'qrDigBoom',stick:'qrDigStick',bucket:'qrDigBucket'}
// Pins of the pieces, each in the frame of the piece that carries it.
const PIN={house:vec(0,1.9,0),boom:vec(0,1.35,-1.5),stick:vec(0,0,-7.6),bucket:vec(0,0,-4.1)}
const X=vec(1),Y=vec(0,1),turn=quat()

// One round of its work: seconds, turn of the house, boom, stick, bucket. Angles rise
// with the arm. The bucket fills in the heap and opens over the tray.
const LOAD=-2.36                   // where the tray waits
const ROUND=[
  [0,0,.12,-.72,-.35],[1.6,0,-.08,-.95,-.1],[3.6,.02,-.02,-1.75,.95],[5,.02,.42,-1.62,1.2],
  [8,LOAD,.72,-1.32,1.15],[9,LOAD,.7,-1.05,.9],[10.4,LOAD,.72,-.82,-.95],[11.4,LOAD,.74,-.95,-.8],
  [14.2,0,.5,-.8,-.4],[15,0,.12,-.72,-.35]
]
export const CYCLE=ROUND.at(-1)[0],TIPS=[9.6,10.6],FULL=[3.2,9.8]
const smooth=t=>t*t*(3-2*t)
const pose=[0,0,0,0]
export function poseAt(t){
  let i=1
  while(i<ROUND.length-1&&ROUND[i][0]<t)i++
  const a=ROUND[i-1],b=ROUND[i],k=smooth(clamp((t-a[0])/(b[0]-a[0]),0,1))
  for(let j=0;j<4;j++)pose[j]=a[j+1]+(b[j+1]-a[j+1])*k
  return pose
}
// Places and turns of all five pieces in the frame of the machine.
export const frames=()=>Object.fromEntries(PIECES.map(id=>[id,{p:vec(),q:quat()}]))
export function setFrames(f,[swing,boom,stick,bucket]){
  f.tracks.p.set(0,0,0)
  f.tracks.q.identity()
  f.house.p.copy(PIN.house)
  f.house.q.setFromAxisAngle(Y,swing)
  follow(f.house,f.boom,PIN.boom,boom)
  follow(f.boom,f.stick,PIN.stick,stick)
  follow(f.stick,f.bucket,PIN.bucket,bucket)
  return f
}
function follow(from,to,pin,angle){
  to.p.copy(pin).applyQuaternion(from.q).add(from.p)
  to.q.copy(from.q).multiply(turn.setFromAxisAngle(X,angle))
}
export const drawn=id=>[piece(MODEL[id],YELLOW,{mat:M.METAL})]
const SOLID={
  tracks:[[-2.35,.8,0,.9,1.6,7.4],[2.35,.8,0,.9,1.6,7.4],[0,1.2,0,3.9,.9,2.8]],
  house:[[0,1.7,1.9,5,3.2,6.4],[-1.75,2.5,-1.7,1.6,2.4,2.2]],boom:[[0,1.1,-3.8,.9,1.6,7.8]],
  stick:[[0,.2,-1.6,.7,1,5.4]],bucket:[[0,-.9,-.5,2.2,1.7,1.9]]
}
const MASS={tracks:44,house:52,boom:11,stick:6,bucket:5}
const HP={tracks:360,house:300,boom:170,stick:130,bucket:120}
const ON={tracks:[],house:['tracks'],boom:['house'],stick:['boom'],bucket:['stick']}
export function digger(){
  const f=setFrames(frames(),poseAt(0))
  return {name:'Excavator',category:'structure',role:'digger',key:'digger',x:DIGGER.x,y:.2,z:DIGGER.z,yaw:DIGGER.yaw,
    members:PIECES.map(id=>({id,parts:drawn(id).map(a=>({...a,p:a.p.clone().applyQuaternion(f[id].q).add(f[id].p),q:f[id].q.clone().multiply(a.q)})),
      hulls:SOLID[id].map(([x,y,z,w,h,d])=>({p:vec(x,y,z).applyQuaternion(f[id].q).add(f[id].p),s:vec(w,h,d),q:f[id].q.clone()})),
      on:ON[id],mass:MASS[id],hp:HP[id],joint:1.4,whole:true}))}
}
