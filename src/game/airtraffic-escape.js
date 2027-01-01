import {MAT as M,part,rot,seeded,vec} from './common.js'
import {TYPES} from './airliner-types.js'
import {pavement} from './crowd-routing.js'

// Everybody out: yellow slides at the doors of a damaged airliner, and people who run
// from them. They join the crowd of the city, as long as it has room for them.
const NEAR=420           // metres to the player beyond which nobody would see them
const FIRST=2.2,EVERY=.42,PER_DOOR=6
const STEEP=1.45         // metres out for each metre down
const LEAST=2            // metres of a sill that needs a slide
const STAYS=170          // seconds
const YELLOW=0xd9b32c
const spot=vec(),way=vec()

function slidesOf(plane){
  return plane.doors.filter(d=>d.y>LEAST).flatMap(({x,y,z,side,w})=>{
    const out=y*STEEP,q=rot(0,0,-side*Math.atan2(y,out)),long=Math.hypot(y,out),at=(d,up=0)=>[x+side*(out*.5),y*.5+up,z+d]
    return [part(...at(0),long,.22,w*1.5,YELLOW,M.PLAIN,q),...[-1,1].map(s=>part(...at(s*w*.78,.22),long,.42,.42,YELLOW,M.PLAIN,q))]
  })
}
export class Escape{
  constructor(traffic){
    this.traffic=traffic
    this.list=[]
    this.shapes=new Map()
  }
  open(plane,structure){
    const {arena}=this.traffic,t=TYPES[plane.type],{viewer}=arena
    if(t.cargo||!viewer||viewer.distanceToSquared(plane.p)>NEAR*NEAR)return
    if(!this.shapes.has(plane.type))this.shapes.set(plane.type,slidesOf(plane))
    this.list.push({parts:this.shapes.get(plane.type),doors:plane.doors,p:plane.p.clone(),q:plane.q.clone(),structure,since:0,next:FIRST,n:0,left:plane.doors.length*PER_DOOR})
  }
  step(dt){
    for(let i=this.list.length-1;i>=0;i--){
      const e=this.list[i]
      e.since+=dt
      if(e.structure.down||e.since>STAYS){this.list.splice(i,1);continue}
      if(e.left>0&&e.since>e.next){
        e.next+=EVERY
        e.left--
        this.person(e)
      }
    }
  }
  // At the foot of one slide after the other.
  person(e){
    const {arena}=this.traffic,{crowd}=arena,n=e.n++,d=e.doors[n%e.doors.length]
    if(!crowd?.add||crowd.people.length+crowd.queue.length>=crowd.evacuationLimit)return
    way.set(d.side,0,0).applyQuaternion(e.q)
    spot.set(d.x+d.side*(d.y*STEEP+1.1),0,d.z).applyQuaternion(e.q).add(e.p)
    spot.y=pavement(spot.x,spot.z,arena.craters)
    if(crowd.exitBlocked?.(spot,.5))return
    const person=crowd.add(spot.clone(),'civilian',null,seeded(60013+n*131+Math.round(e.p.x*7)))
    if(!person)return
    person.face.copy(way)
    person.transient=crowd.time+45
    crowd.alarm(person,e.p)
  }
  draw(scene){
    for(const e of this.list){
      const {eye}=scene
      if(e.since>.8&&scene.visible(e.p.x-eye.x,e.p.y-eye.y,e.p.z-eye.z,45))scene.moving.place(scene.model(e.parts),e.p,e.q,0)
    }
  }
}
