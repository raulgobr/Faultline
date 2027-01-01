import {vec} from './common.js'
import {layWay,nearestOn} from './ramp-path.js'
import {FLOOR,figures,jobsAt,toWorld,trainWay,tugAt,world} from './ramp-plan.js'
import {layOut} from './ramp-view.js'
import {RAMP} from './ramp-boxes.js'
import {Gang} from './ramp-crew.js'

// One stand of the airport at work. As soon as a plane has stopped, the bridge comes to
// its door and everybody drives up from the places in front of its wings; before it leaves
// they go back there, and the tug pushes. A stand far from the player has no Turn at all.
const WORK=[165,235]       // seconds from the last turn of the wheels until everybody packs up
const SEEN=[70,240]        // the same for a plane that has stood there when the player came
const BEAT=.2              // seconds between two looks at a stand
const LATE=20              // who should have been at work for so long is there already
const yawOf=(stand,yaw)=>stand.yaw+yaw
const facing=side=>side>0?Math.PI/2:-Math.PI/2

export class Turn{
  constructor(ramp,entry){
    this.ramp=ramp
    this.entry=entry
    this.stand=entry.stand
    this.jobs=[]
    this.births=[]
    this.train=null
    this.tug=null
    this.gear=null
    this.plane=null
    this.wait=Math.random()*BEAT
    this.away=false
    // It belongs to the pier and is only lent, see bridges in ramp.js.
    this.bridge=ramp.bridges.get(this.stand.id)??null
    this.type=null
    this.until=0
    this.gang=null
    this.look(true)
  }
  get docked(){return this.entry.state==='docked'&&!!this.entry.plane&&!this.entry.plane.dead}
  get now(){return this.ramp.arena.airtraffic?.time??this.ramp.arena.time}
  age(){return this.now-(this.entry.since??0)}
  // Seconds of work that are left.
  left(){return this.until-this.now}

  // ---- who belongs to this stand ----
  equip(type){
    this.dismiss()
    this.type=type
    const old=this.stand.pier==='T'
    this.jobs=(old?[]:jobsAt(type,this.stand)).map(j=>({...j,unit:null,state:'home'}))
    this.births=this.jobs.slice()
    if(type!=='bizjet')this.births.push('tug')
    if(!old&&this.stand.pier)this.births.push('train')
  }
  // Everybody who drives here leaves the world, before others take their places.
  dismiss(){
    const {fleet}=this.ramp,{tug,train}=this
    for(const j of this.jobs)if(j.unit)fleet.drop(j.unit)
    if(tug)fleet.drop(tug)
    if(train)for(const u of [train.lead,...train.carts])fleet.drop(u)
    this.tug=this.train=null
  }
  // Nobody is on the way: the next type of plane may bring others.
  get parked(){
    const {tug,train}=this
    return this.jobs.every(j=>j.still||j.state==='home'||!j.unit||j.unit.gone)&&(!tug||tug.gone||tug.state==='home')&&(!train||train.lead.gone||train.state==='yard')
  }
  // One vehicle a step, so that nobody feels it.
  bear(){
    const job=this.births.shift()
    if(job==='tug')return this.bearTug()
    if(job==='train')return this.bearTrain()
    const {stand,ramp:{fleet}}=this,there=job.still||this.docked&&!this.away&&this.age()>job.when+LATE
    const side=job.still?0:facing(job.side)
    if(!job.still){
      job.path=layWay(world(stand,job.way))
      job.s=there?job.path.long:0
    }
    const place=toWorld(stand,...(there?job.spot:job.way[0]))
    // Who comes round a corner waits with the nose to the tail of the plane.
    const yaw=job.still?job.turn??0:there||job.way.length===2?side:Math.PI
    job.unit=fleet.add(job.kind,place,yawOf(stand,yaw),{stand,job,top:3.2,liftTop:job.lift,hold:job.hold,load:job.load})
    if(job.rise){
      // Stairs reach as high as the door is.
      const {car}=job.unit,k=(job.rise+.02)/3.02,[body]=car.bodyParts
      body.s.y*=k
      body.p.y=body.s.y*.5-car.s.y*.5
    }
    job.state=there?'work':'home'
    if(job.still)return
    job.unit.s=job.s
    if(there)job.unit.lift=job.unit.liftTo=1
  }
  bearTug(){
    const {stand,ramp:{fleet}}=this,t=tugAt(this.type)
    this.tugPlan={past:layWay(world(stand,t.past)),back:layWay(world(stand,[...t.back].reverse())),hold:t.hold}
    const pushed=this.entry.state==='leaving'&&this.entry.plane
    this.tug=fleet.add('pushback',toWorld(stand,...t.wait),yawOf(stand,Math.PI/2),{stand,top:2.6})
    this.tug.state='home'
    if(pushed)this.tug.state='late'
  }
  bearTrain(){
    const plan=trainWay(this.stand,this.type)
    if(!plan)return
    const {fleet}=this.ramp,way=layWay(plan.points,4.5),stop=nearestOn(way,plan.stop.x,plan.stop.z).s
    const lead=fleet.add('towtug',{x:way.x[0],z:way.z[0]},0,{top:5.4,stand:this.stand}),carts=[0,1,2].map(()=>fleet.add('bagcart',{x:way.x[0],z:way.z[0]},0,{load:'bags',stand:this.stand}))
    fleet.hitch(lead,carts)
    lead.way=way
    lead.goal=lead.s=this.docked&&this.age()>40?stop:0
    fleet.pose(lead)
    lead.way=null
    this.train={lead,carts,way,stop,state:lead.s===stop?'loading':'yard',until:this.ramp.arena.time+(lead.s===stop?20:4+Math.random()*12)}
  }

  // ---- the course of a visit ----
  step(dt){
    if(this.births.length)this.bear()
    if(this.gang?.jobs.length)this.gang.bear()
    this.wait-=dt
    if(this.wait>0)return
    this.wait+=BEAT
    this.look()
  }
  look(fresh=false){
    const {plane}=this.entry,type=plane?.type??(this.type||this.stand.size)
    if(type!==this.type&&this.parked)this.equip(type)
    if(this.docked){
      if(plane!==this.plane){this.arrive(plane,fresh);this.away=false}
      // The last train has to be out of the way first.
      const gone=(this.left()<0||!!this.ramp.closed)&&(this.away||this.trainGone()||!!this.ramp.closed)
      if(gone!==this.away){this.away=gone;if(gone)this.pack()}
      if(!this.away)this.work()
      plane.busy=this.busy()
    }else if(this.plane){
      // It burns or has been blown up: whoever still can gets away from it.
      if(this.entry.state!=='leaving'){this.plane=null;this.away=true;this.pack()}
      else this.push()
    }
    this.follow()
    if(this.gang)this.command()
  }
  // The people are there only while the player is close enough to see them.
  staff(wanted){
    if(wanted===!!this.gang)return
    if(!wanted){this.gang.dismiss();this.gang=null}
    else if(this.ramp.arena.crowd)this.gang=new Gang(this.ramp,this)
  }
  command(){
    const {gang,entry:{plane,state},stand,docked}=this
    const near=plane&&Math.hypot(plane.p.x-stand.x,plane.p.z-stand.z)<85
    gang.wave(!!plane&&!plane.dead&&!this.ramp.closed&&(state==='arriving'&&near||state==='leaving'))
    if(docked&&!this.away&&!gang.busy)gang.muster(this.type,this.jobs)
    else if(gang.busy&&(!docked||this.away))gang.rest()
  }
  arrive(plane,fresh){
    const [a,b]=fresh?SEEN:WORK
    this.plane=plane
    this.gear=null
    this.until=this.now+a+(b-a)*Math.random()
    if(!this.bridge)return
    this.bridge.type=plane.type
    if(fresh||this.age()>35)this.bridge.jump(1)
    else this.bridge.serve(plane.type)
  }
  work(){
    const age=this.age(),{fleet,arena}=this.ramp
    if(!this.gear&&age>7)this.gear=gearOf(this)
    if(this.bridge&&this.bridge.wanted===0)this.bridge.serve(this.plane.type)
    for(const j of this.jobs)if(j.state==='home'&&!j.still&&j.unit&&!j.unit.gone&&age>j.when&&fleet.idle(j.unit)){
      fleet.send(j.unit,{way:j.path,from:0,to:j.path.long})
      j.state='going'
    }
  }
  // Everything back from the plane: the bridge last, or nobody could get out.
  pack(){
    for(const j of this.jobs)if(j.unit&&!j.still&&j.state!=='home'){j.state='leaving';j.unit.liftTo=0}
    this.gear=null
    this.bridge?.withdraw()
  }
  // Lifts go up when the wheels stand, and vehicles leave when the lifts are down.
  follow(){
    const {fleet,arena}=this.ramp
    for(const j of this.jobs){
      const {unit}=j
      if(!unit||unit.gone||j.still)continue
      if(j.state==='going'&&fleet.idle(unit)){j.state='work';unit.liftTo=1}
      else if(j.state==='leaving'&&!unit.way&&unit.lift<.02){
        fleet.send(unit,{way:j.path,from:unit.s,to:0})
        j.state='returning'
      }else if(j.state==='returning'&&fleet.idle(unit))j.state='home'
    }
    this.trains(arena.time)
    this.tow()
  }
  // Nobody can back out from the rear hold while the train stands there.
  trainGone(){
    const t=this.train
    return !t||t.lead.gone||t.state==='yard'||t.state==='back'&&t.lead.s>t.way.long*.5+45
  }
  trains(time){
    const t=this.train,{fleet}=this.ramp
    if(t?.state==='loading'&&this.left()<30)t.until=0
    if(!t||t.lead.gone||!fleet.idle(t.lead)||time<t.until)return
    const useful=this.docked&&!this.away&&this.left()>95&&this.age()>12
    if(t.state==='yard'&&useful){fleet.send(t.lead,{way:t.way,from:t.lead.s,to:t.stop});t.state='coming'}
    else if(t.state==='coming'){t.state='loading';t.until=time+24+Math.random()*16}
    else if(t.state==='loading'){
      for(const c of t.carts)c.load=c.load?null:'bags'
      fleet.send(t.lead,{way:t.way,from:t.stop,to:t.way.long-.05});t.state='back'
    }else if(t.state==='back'){
      // The loop is closed: its end is its beginning.
      for(const c of t.carts)c.load='bags'
      t.lead.s=0
      t.state='yard'
      t.until=time+12+Math.random()*14
    }
  }
  // ---- the tug ----
  tow(){
    const {tug,tugPlan:plan}=this,{fleet}=this.ramp
    if(!tug||tug.gone)return
    if(tug.state==='home'&&this.docked&&this.away&&this.jobs.every(j=>j.still||j.state==='home'||!j.unit||j.unit.gone)){
      fleet.send(tug,{way:plan.past,from:0,to:plan.past.long,top:2.2},{way:plan.back,from:plan.back.long,to:0,top:1.6})
      tug.state='coming'
    }else if(tug.state==='coming'&&fleet.idle(tug))tug.state='hitched'
    else if(tug.state==='pushing'&&this.entry.state!=='leaving'){
      // Away from the plane, back to the stand along its axis, and home.
      const {x,z}=tug.car.p,home=toWorld(this.stand,...plan.hold)
      const way=layWay([[x,z],[home.x,home.z]])
      fleet.send(tug,{way,from:0,to:way.long,top:3.4},{way:plan.back,from:0,to:plan.back.long,top:2.4},{way:plan.past,from:plan.past.long,to:0,top:2.2})
      tug.state='homeward'
    }else if(tug.state==='homeward'&&fleet.idle(tug))tug.state='home'
  }
  push(){
    this.gear=null
    const {tug}=this
    if(tug&&!tug.gone&&(tug.state==='hitched'||tug.state==='late')&&!tug.way)tug.state='pushing'
  }
  // While it pushes, the tug hangs at the nose wheel, once a step after the planes.
  hang(){
    const {tug,plane,ramp:{fleet}}=this
    if(tug?.state!=='pushing'||tug.gone||!plane||plane.state&&plane.state!=='pushback')return
    fleet.hold(tug,plane,this.tugPlan.hold)
  }
  // The plane may go when nobody stands at it any more and the tug has it.
  busy(){
    if(this.births.length)return true
    if(!this.away)return this.jobs.some(j=>!j.still&&j.unit&&!j.unit.gone&&j.state!=='home')||!!this.tug&&!this.tug.gone&&this.stand.pier!=='T'
    const out=this.jobs.every(j=>j.still||!j.unit||j.unit.gone||j.state==='home'||j.state==='returning'&&j.unit.s<j.path.long-6)
    return !out||(this.bridge?.reach??0)>.4||!!this.tug&&!this.tug.gone&&this.tug.state!=='hitched'
  }
  dispose(){
    this.dismiss()
    if(this.plane)this.plane.busy=false
    this.gang?.dismiss()
  }
}

// Cones at the wings, chocks at the wheels, the hose under the wing, the cable of the
// power unit.
function gearOf(turn){
  const {stand,type,jobs}=turn,f=figures(type),at=(x,z)=>{const w=toWorld(stand,x,z);return [w.x,w.z]},nose=-f.long*.5
  const lift=(x,y,z)=>{const [a,b]=at(x,z);return vec(a,FLOOR+y,b)}
  const edge=x=>f.wing[0]+Math.tan(type==='regional'?.03:.45)*x,tip=f.span*.5-.6
  const cones=[[-tip,edge(tip)-1],[tip,edge(tip)-1],[tip,edge(tip)+4.6],[-tip,edge(tip)+4.6],[0,nose-1.1],[0,f.long*.5+1]]
  if(f.engine)for(const s of [-1,1])cones.push([s*f.engine[0],f.engine[1]-1.6],[s*(f.engine[0]+2.1),f.engine[1]+.4])
  const chocks=[[0,f.gear-.52],[0,f.gear+.52],...[-1,1].flatMap(s=>[-1,1].map(k=>[s*f.mains[0],f.mains[1]+k*(type==='narrow'?.76:type==='wide'||type==='heavy'?1.62:.6)]))]
  const lines=[],carts=[],cable=jobs.find(j=>j.kind==='gpu'),fuel=jobs.find(j=>j.hose)
  if(cable){
    const [x,z]=cable.spot,belly=type==='regional'?1:f.sill-1.2
    lines.push({w:.05,color:0xe2b21f,points:[lift(x-.2,.7,z+1.3),lift(x-.5,.04,z+1.9),lift(.9,.04,f.gear-1.2),lift(.42,.05,f.gear-.9),lift(.3,belly*.6,f.gear-1),lift(.3,belly,f.gear-1.05)]})
  }
  if(fuel){
    const s=fuel.side,x=Math.abs(fuel.spot[0])-RAMP.fueller.size[2]*.5+.4,z=fuel.spot[1],under=Math.min(f.engine[0]+3.4,x+1.5),h=f.wing[1]+(f.wing[2]-f.wing[1])*under/(f.span*.5)-.35,w=edge(under)+1.7
    lines.push({w:.1,color:0x16181b,points:[lift(s*(x+1.2),1.1,z+1.25),lift(s*(x+1),.3,z+1.8),lift(s*(x+.6),.06,z+2.4),lift(s*(under+.5),.06,w-1),lift(s*under,.5,w-.3),lift(s*under,h*.7,w),lift(s*under,h,w)]})
    // The cart that measures what goes into the wing.
    carts.push([...at(s*(under+.5),w-1.9),stand.yaw])
  }
  const p=toWorld(stand,0,0)
  return {p,parts:layOut({cones:cones.map(([x,z])=>at(x,z)),chocks:chocks.map(([x,z])=>[...at(x,z),stand.yaw]),lines,carts})}
}
