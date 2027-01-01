import {seeded,vec} from './common.js'
import {displayed} from './motion.js'
import {memory} from './crowd-bones.js'
import {RAMP} from './ramp-boxes.js'

// Who sits at the wheel of the open vehicles of the apron. Like the riders of the cable
// cars they are drawn by the crowd and are no part of its simulation. Whoever loses his
// vehicle jumps off and is somebody in the crowd from then on.
// Where the feet of somebody would be who sits there: x, height over the ground, z.
const SEATS={towtug:[-.3,.2,.1],beltloader:[-.55,.55,-.5]}
const SEEN=52,CLOSE=16,MIDDLE=100   // metres, and squares of metres
const KINDS=6,rng=seeded(60608)
const at=vec(),ahead=vec()

export class Seats{
  constructor(ramp){
    this.ramp=ramp
    this.styles=null
    this.list=[]
  }
  sit(unit){
    const {occupants}=this.ramp.arena.crowd??{}
    if(!occupants?.wardrobe)return null
    this.styles??=Array.from({length:KINDS},()=>occupants.wardrobe('civilian',rng,'apron'))
    const seed=unit.car.serial??0
    return {lod:0,pose:{p:vec(),face:vec(0,0,-1),role:'civilian',airborne:false,recover:0,speed:0,panic:0,phase:seed,seated:1,
      style:this.styles[seed%KINDS],lap:0,phone:false,coverage:1,figure:memory()}}
  }
  // What the crowd draws on top of its own people: [{pose,lod}].
  people(view,forward){
    const {list,ramp}=this,{eye}=view
    list.length=0
    if(!ramp.awake)return list
    for(const u of ramp.fleet.units){
      const seat=SEATS[u.kind]
      if(!seat||u.car.p.distanceToSquared(eye)>SEEN*SEEN)continue
      const o=u.driver??=this.sit(u)
      if(!o)break
      const {pose}=o,shown=displayed(u.car,view)
      pose.p.set(seat[0],seat[1]-RAMP[u.kind].size[1]*.5,seat[2]).applyQuaternion(shown.q).add(shown.p)
      at.subVectors(pose.p,eye)
      if(at.dot(forward)<-1.6)continue
      pose.face.copy(ahead.set(0,0,-1).applyQuaternion(shown.q)).setY(0).normalize()
      // Over the shoulder while he reverses.
      pose.gaze=u.v>.1&&u.goal<u.s?.9:.35*Math.sin(ramp.arena.time*.3+pose.phase)**3
      const d=at.lengthSq()
      o.lod=d<CLOSE?0:d<MIDDLE?1:2
      list.push(o)
    }
    return list
  }
  // The vehicle has been hit or taken.
  leave(unit){
    const {crowd}=this.ramp.arena,{car}=unit
    if(!unit.driver||!crowd||car.wrecked||crowd.people.length>=crowd.maxPeople)return
    at.set(-car.s.x*.5-.6,-car.s.y*.5,0).applyQuaternion(car.q).add(car.p)
    const a=crowd.add(at.clone().setY(this.ramp.arena.streetHeight(at)),'civilian',null,rng,null,'apron')
    a.style=unit.driver.pose.style
    unit.driver=null
    crowd.alarm(a,car.p.clone())
  }
}
