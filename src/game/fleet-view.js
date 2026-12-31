import {courses} from './boats.js'
import {churn,eachAfloat} from './fleet-motion.js'
import {FLEET,detailed} from './landing-model.js'
import {displayed} from './motion.js'
import {TAG} from './tracks.js'

// How the boats reach the picture. The graphics card carries every boat that
// nothing has happened to, see boatSail in wakes.js. A boat that was hit has
// parts of its own and is placed like a car. Both take the pose from here, so
// the change from one to the other cannot be seen.
export const BOILS=8
const none=[]
// Seconds for which the foam behind a boat lasts after its hull has broken.
const FOAM=5
// Farther away than this a boat throws no shadow that anybody could see.
const SHADE=260
// A swimmer is no more than a dot beyond some 250 metres.
const DOTS=330

export class FleetView{
  constructor(){
    const n=courses.length
    this.places=new Float32Array(n*4)    // x, z, heading times the speed that made the wake
    this.turns=new Float32Array(n*4)     // attitude, zero when the card has nothing to draw
    this.heights=new Float32Array(n)     // of the water line
    this.strength=new Float32Array(n)    // of the wake, 0 to 1
    this.boils=new Float32Array(BOILS*4) // foundering hulls: x, z, radius, strength
    this.craft=new Float32Array(FLEET*4) // like `places` and `strength`, for landing craft
    this.craftPower=new Float32Array(FLEET)
    this.craftCount=0
  }
  update(arena,view=null){
    const {places,turns,heights,strength}=this,boats=arena?.boats??none
    for(let i=0;i<courses.length;i++){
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
      if(!boat.loose)q.toArray(turns,k)
    }
    this.trail(arena?.landings??none,view,arena?.time)
    this.boil(arena?.hulks??none)
    return this
  }
  // A landing craft goes astern as well, and its wake with it.
  trail(landings,view,time){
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
function place(o,scene,view,cast){
  const {eye,moving,shadowObjects,tracks}=scene,{p,q}=displayed(o,view)
  const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,r=o.radius
  const d2=dx*dx+dy*dy+dz*dz
  if(d2>(r*DOTS)**2)return
  if(cast&&r>1&&d2<(SHADE+r)**2)shadowObjects.place(shadowModel(scene,o),p,q)
  if(o.course&&!o.loose||!scene.visible(dx,dy,dz,r))return
  const parts=o.craft==='lander'?detailed(o.parts,d2):o.parts
  moving.place(scene.model(parts),p,q,tracks.follow(o,p,q)*TAG)
}
// The far shore throws no shadows, and boats are built of the same material.
// Give their larger parts a plain one.
const casters=new WeakMap()
function shadowModel(scene,{parts}){
  let model=casters.get(parts)
  if(!model){
    const list=parts.filter(a=>Math.min(a.s.x,a.s.y,a.s.z)>.35||a.solid)
      .map(({p,q,s,shape})=>({p,q,s,shape:shape==='drum'?'drum':'box'}))
    casters.set(parts,model=scene.model(list))
  }
  return model
}
