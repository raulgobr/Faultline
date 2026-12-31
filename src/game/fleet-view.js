import {vessels} from './boats.js'
import {churn,eachAfloat} from './fleet-motion.js'
import {HULLS,sideAt} from './hull-mesh.js'
import {MARKS} from './boat-handling.js'
import {FLEET,detailed} from './landing-model.js'
import {ferryShade} from './ferry-model.js'
import {quat,vec} from './common.js'
import {displayed} from './motion.js'
import {dressed} from './ship-look.js'
import {TAG} from './tracks.js'
import {solidParts} from './close-ups.js'

// How the boats reach the picture. The graphics card carries every boat that
// nothing has happened to, see boatSail in wakes.js. A boat that was hit has
// parts of its own and is placed like a car, and so is one right in front of the
// camera, because close-ups are chosen by the processor. Both take the pose from
// here, so the change from one to the other cannot be seen.
export const BOILS=8
// Points of the way of the boat that the player steers: both ends of its hull
// and the places it remembers.
export const TRAIL=MARKS+2
const none=[]
// Seconds for which the foam behind a boat lasts after its hull has broken.
const FOAM=5
// Farther away than this a boat throws no shadow that anybody could see.
const SHADE=260
// A swimmer is no more than a dot beyond some 250 metres.
const DOTS=330
// Seconds in which the wake of a boat dies that no longer adds to it.
const FADE=5

// How wide a hull still is at its stern, as a share of its beam.
export const fullness=(length,beam,oval)=>oval?.3:2*sideAt(-length*.49,length,beam)/beam

export class FleetView{
  constructor(){
    const n=vessels.length
    this.places=new Float32Array(n*4)    // x, z, heading times the speed that made the wake
    this.turns=new Float32Array(n*4)     // attitude, zero when the card has nothing to draw
    this.heights=new Float32Array(n)     // of the water line
    this.strength=new Float32Array(n)    // of the wake, 0 to 1
    this.boils=new Float32Array(BOILS*4) // foundering hulls: x, z, radius, strength
    this.trail=new Float32Array(TRAIL*4) // from the bow back: x, z, strength, metres from the bow
    this.trailArea=new Float32Array(4)   // circle around it: x, z, radius, number of points
    this.trailHull=new Float32Array(4)   // half length, half beam, fullness of the stern, speed
    this.steered=null
    this.craft=new Float32Array(FLEET*4) // like `places` and `strength`, for landing craft
    this.craftPower=new Float32Array(FLEET)
    this.craftCount=0
  }
  update(arena,view=null){
    const {places,turns,heights,strength}=this,boats=arena?.boats??none
    this.follow(arena,view)
    for(let i=0;i<vessels.length;i++){
      const boat=boats[i],k=i*4
      strength[i]=turns[k]=turns[k+1]=turns[k+2]=turns[k+3]=0
      if(!boat||boat.gone)continue
      const {p,q}=displayed(boat,view),pace=Math.max(.3,boat.pace)
      places[k]=p.x
      places[k+1]=p.z
      places[k+2]=Math.cos(boat.yaw)*pace
      places[k+3]=-Math.sin(boat.yaw)*pace
      heights[i]=p.y
      const speed=boat.v.length()/5
      // The pieces drift apart, and the wake stays where the hull broke.
      const left=boat.broken?Math.max(0,1-(arena.time-boat.brokeAt)/FOAM):1
      strength[i]=speed<.01?0:Math.min(1,speed)*left
      if(!boat.loose&&!boat.near)q.toArray(turns,k)
      if(boat===this.steered)strength[i]=0
    }
    this.ferries(arena?.landings??none,view,arena?.time)
    this.boil(arena?.hulks??none)
    return this
  }
  // The boat that the player steers leaves a trail that bends. It is drawn until
  // another one is boarded, or until nothing is left of it.
  follow(arena,view){
    const {trailArea,trail,trailHull}=this,driven=arena?.physics?.driven
    trailArea[3]=0
    if(driven?.kind==='boat')this.steered=driven
    const boat=this.steered
    if(!boat)return
    if(boat.gone||boat.broken||boat.under||!boat.free){
      this.steered=null
      return
    }
    const {track,marks,heading}=boat.helm,{p}=displayed(boat,view),speed=Math.max(.5,boat.pace)
    const dx=Math.cos(boat.yaw)*boat.s.x*.5*heading,dz=-Math.sin(boat.yaw)*boat.s.x*.5*heading
    const push=Math.min(1,Math.hypot(boat.v.x,boat.v.z)/5)
    this.pass(0,p.x+dx,p.z+dz,push)
    this.pass(1,p.x-dx,p.z-dz,push)
    let n=2,most=push
    for(;n<marks+2;n++){
      const k=(n-2)*4,late=arena.time-track[k+3]-(trail[n*4-1]-boat.s.x)/speed,left=track[k+2]*Math.exp(-Math.max(0,late)/FADE)
      this.pass(n,track[k],track[k+1],left)
      most=Math.max(most,left)
    }
    if(most<.02)return
    // The circle around it all, with room for the arms of the wake.
    const last=(n-1)*4,x=(trail[0]+trail[last])*.5,z=(trail[1]+trail[last+1])*.5
    let reach=0
    for(let k=0;k<=last;k+=4)reach=Math.max(reach,Math.hypot(trail[k]-x,trail[k+1]-z))
    trailArea[0]=x
    trailArea[1]=z
    trailArea[2]=reach+trail[last+3]*.4+12
    trailArea[3]=n
    trailHull[0]=boat.s.x*.5
    trailHull[1]=boat.s.z*.5
    trailHull[2]=fullness(boat.s.x,boat.s.z,boat.oval)
    trailHull[3]=speed
  }
  pass(i,x,z,strength){
    const {trail}=this,k=i*4
    trail[k]=x
    trail[k+1]=z
    trail[k+2]=strength
    trail[k+3]=i?trail[k-1]+Math.hypot(x-trail[k-4],z-trail[k-3]):0
  }
  // A landing craft goes astern as well, and its wake with it.
  ferries(landings,view,time){
    const {craft,craftPower}=this,n=this.craftCount=Math.min(FLEET,landings.length)
    for(let i=0;i<n;i++){
      const o=landings[i],k=i*4,{p}=displayed(o,view),pace=Math.max(.3,o.pace)*o.sense
      craft[k]=p.x
      craft[k+1]=p.z
      craft[k+2]=Math.cos(o.yaw)*pace
      craft[k+3]=-Math.sin(o.yaw)*pace
      const speed=o.v.length()/5,left=o.broken?Math.max(0,1-(time-o.brokeAt)/FOAM):1
      craftPower[i]=speed<.01?0:Math.min(1,speed)*left
    }
  }
  // Two or three round patches along each hull that is going down.
  boil(hulks){
    const {boils}=this
    boils.fill(0)
    let n=0
    for(const o of hulks){
      const force=churn(o),count=o.s.x>30?3:o.s.x>12?2:1,cos=Math.cos(o.yaw),sin=Math.sin(o.yaw)
      if(force<=0)continue
      for(let i=0;i<count&&n<BOILS;i++,n++){
        const along=((i+.5)/count-.5)*o.s.x*.78
        boils[n*4]=o.p.x+cos*along
        boils[n*4+1]=o.p.z-sin*along
        boils[n*4+2]=o.s.z*.5+1.5+o.s.x*.07+3*Math.max(0,o.age/o.fall.sinks-.8)
        boils[n*4+3]=force
      }
    }
  }
}

export function placeFleet(scene,arena,view,castShadows){
  eachAfloat(arena,place,scene,view,castShadows)
}
const inside=vec(),turn=quat()
// Containers have to be this many times nearer, squared, than other pieces.
const MANY=2.6
// Squared distance from a point to a box.
const beyond=(at,p,s)=>Math.max(0,Math.abs(at.x-p.x)-s.x*.5)**2+Math.max(0,Math.abs(at.y-p.y)-s.y*.5)**2+Math.max(0,Math.abs(at.z-p.z)-s.z*.5)**2
function place(o,scene,view,cast){
  const {eye,moving,shadowObjects,tracks}=scene,{p,q}=displayed(o,view)
  const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,r=o.radius
  const d2=dx*dx+dy*dy+dz*dz,near=scene.closeTo(d2,r,o.make?.closer)
  // The card knows only the plain models. Beside a boat the processor draws the
  // close-up instead, and update() above leaves the place of the other one empty.
  o.near=false
  if(d2>(r*DOTS)**2)return
  const parts=o.craft==='lander'?detailed(o.parts,d2):o.parts,pieces=dressed(parts)
  // A long ship is close only where the camera stands: every piece of it decides
  // for itself. The card goes on drawing a ship that has none.
  if(near)inside.set(-dx,-dy,-dz).applyQuaternion(turn.copy(q).invert())
  const isClose=a=>near&&(a.p?scene.closeTo(beyond(inside,a.p,a.s)*(a.many?MANY:1)):pieces.length<2)
  if(cast&&r>1&&d2<(SHADE+r)**2){
    if(near)for(const a of pieces)(isClose(a)?shadowObjects.close:shadowObjects).place(scene.model(casting(a.parts)),p,q)
    else shadowObjects.place(shadowModel(scene,o),p,q)
  }
  if(!scene.visible(dx,dy,dz,r))return
  o.near=near&&pieces.some(isClose)
  if(o.course&&!o.loose&&!o.near)return
  const tag=tracks.follow(o,p,q)*TAG
  for(const a of pieces)(isClose(a)?moving.close:moving).place(scene.model(a.parts),p,q,tag)
}
// The far shore throws no shadows, and boats are built of the same material: the
// depth pass drops it. So whatever casts a shadow is handed over without one.
// Beside the camera every part casts its own shape, or the close-up would stand
// in the shade of the plain hull around it.
const castings=new WeakMap()
function casting(parts){
  let list=castings.get(parts)
  if(!list)castings.set(parts,list=solidParts(parts).filter(a=>!a.rope).map(({p,q,s,shape})=>({p,q,s,shape})))
  return list
}
// Further away the larger parts are enough, as boxes. A deck keeps its shape: as a
// box it would stick out of the bow and shade it. So does a heap of stone.
const OWN_SHADOW=new Set(['drum','shipDeck','bargeStone'])
const casters=new WeakMap()
function shadowModel(scene,{parts}){
  let model=casters.get(parts)
  if(!model){
    const list=parts.filter(a=>!a.rope&&!a.thin&&(Math.min(a.s.x,a.s.y,a.s.z)>.35||a.solid))
      .flatMap(a=>ferryShade(a)??[{p:a.p,q:a.q,s:a.s,shape:OWN_SHADOW.has(a.shape)?a.shape:HULLS[a.shape]??'box'}])
    casters.set(parts,model=scene.model(list))
  }
  return model
}
