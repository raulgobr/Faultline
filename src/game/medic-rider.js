import {displayed} from './motion.js'
import {Fall} from './falls.js'
import {FallPose} from './crowd-pose.js'
import {HIP,KNEE,ANKLE,TOE,SHOULDER,ELBOW,WRIST,CHEST,HEAD,JOINTS} from './ragdoll.js'

// Whoever lies on a stretcher keeps their own body, face and clothes. The
// joints follow the deck, and somebody who is shot there falls off it like
// anybody else.

// On the back, the arms beside the body, for a person of size 1. Metres in the
// frame of the deck: x to the left of the person, z to the feet.
const PAD=.095,SUPINE=new Float64Array(JOINTS*3)
const put=(i,x,y,z)=>SUPINE.set([x,y,z],i*3)
for(const k of [0,1]){
  const s=k?1:-1
  put(HIP+k,s*.09,.207,-.016)
  put(KNEE+k,s*.1,.2,.421)
  put(ANKLE+k,s*.1,.15,.855)
  put(TOE+k,s*.13,.262,.872)
  put(SHOULDER+k,s*.19,.215,-.463)
  put(ELBOW+k,s*.24,.155,-.169)
  put(WRIST+k,s*.21,.155,.132)
}
put(CHEST,0,.211,-.253)
put(HEAD,0,.262,-.713)
// Metres by which they are lifted on the way from the ground.
const ARC=.12

// From here on the crowd leaves this body alone, see suffer() in wounded.js.
// Far away from the player nobody has joints yet. They start from the pose that
// this person is in, like every fall.
export function takeBody(crowd,a,litter){
  const {falls}=crowd
  let f=a.ragdoll
  if(!f){
    const pose=crowd.capturePose(a,new FallPose(a))
    f=a.ragdoll=falls.bodies.pop()??new Fall()
    f.body.begin(pose,a.face,a.style.width,0,0,0)
    falls.down.add(a)
  }
  if(falls.moving.has(a))falls.sleep(a)
  if(f.struggle){
    falls.struggles.push(f.struggle)
    f.struggle=null
  }
  f.body.landed=Math.max(f.body.landed,1)
  litter.from.set(f.body.p)
  litter.lifted=0
  a.carried=litter
}
// Every joint to its place on the deck. For a picture that is the place in
// between two steps of the simulation.
export function ride(litter,view){
  const {rider:a,deck,from,lifted}=litter
  // The dead can be taken out of the crowd at any time, and their joints with them.
  if(!a?.ragdoll)return
  const {p,size}=a.ragdoll.body
  const at=view?displayed(deck,view):deck,{q}=at,sin=2*q.y*q.w,cos=1-2*q.y*q.y
  const k=lifted*lifted*(3-2*lifted),up=Math.sin(Math.PI*k)*ARC
  for(let i=0;i<JOINTS*3;i+=3){
    const x=SUPINE[i]*size,z=SUPINE[i+2]*size
    p[i]=at.p.x+x*cos+z*sin
    p[i+1]=at.p.y+PAD+(SUPINE[i+1]-PAD)*size
    p[i+2]=at.p.z-x*sin+z*cos
    if(k<1)for(let j=i;j<i+3;j++)p[j]=from[j]+(p[j]-from[j])*k+(j===i+1?up:0)
  }
  if(view)return
  a.p.set((p[0]+p[3])*.5,Math.min(p[1],p[4])-.1,(p[2]+p[5])*.5)
  a.v.set(0,0,0)
}
