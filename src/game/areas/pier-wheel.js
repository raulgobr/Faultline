import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,clamp,part,placed,rot,ID,TAU,UP,MAT as M} from '../common.js'
import {onLand,WATER} from '../world.js'
import {displayed} from '../motion.js'
import {TAG} from '../tracks.js'
import {WHEEL,ARC,BULBS,TUB,piece,rimPoint} from './pier-shapes.js'
import {model,placeMoving,withCloseUp} from './pier-models.js'
import {Roll} from './pier-roll.js'
import {crush,resting,slam} from './pier-crush.js'

// The big wheel of the pier. It turns on two A frames, which are a structure
// like any other. As long as both bearings stand it is a ride with lights. Then
// it drops off its axle, rolls down the ramp of its station and away through the
// streets, sheds its gondolas, falls over and breaks into pieces.
export const HUB=30,TURNING=-.13          // m above the street, radians a second (48 s a turn)
const RUNOUT=9                            // seconds from full speed to a standstill, and back
const CRANK=TAU/170/-TURNING              // the share of its speed by hand: 170 s a turn
const RIM=WHEEL.radius+.15,HALF=WHEEL.half+.2,MASS=118,TUB_MASS=1.4,ARC_MASS=6.4,HUB_MASS=22
export const PRICE=4000
const NEAR=420                            // metres at which its shape follows it for rays and shots
const WHITE=0xe9e4d6,STEEL=0xcfc8b6
export const FADED=[0xd5604a,0xe2a93b,0x3f9a96,0xe9dcbd,0x4c7fb0]
const LIGHTS=[0xffc46a,0xff6f61,0x6fd6e0]
const DEAD=0x5b5a55

const out=vec(),speed=vec(),spot=vec(),turned=quat(),hang=quat(),spare=quat()
const X=vec(1)

// What the gondolas hang from, as solid boxes: enough for a shot or a landing.
function skeleton(){
  const {radius,inner,half,count}=WHEEL,boxes=[],bays=24,mid=(radius+inner)*.5,chord=2*mid*Math.tan(Math.PI/bays)
  for(const s of [-1,1])for(let i=0;i<bays;i++){
    const a=(i+.5)/bays*TAU
    boxes.push({p:rimPoint(a,mid,s*half),s:vec(.4,radius-inner+.25,chord),q:rot(a)})
  }
  for(let k=0;k<count;k++){
    const a=k/count*TAU
    boxes.push({p:rimPoint(a,radius,0),s:vec(half*2,.25,.25),q:rot(a)})
    if(k%2===0)for(const s of [-1,1])boxes.push({p:rimPoint(a,inner*.5,s*(half+.35)),s:vec(.25,inner,.5),q:rot(a)})
  }
  boxes.push({p:vec(),s:vec(half*2+1.8,3.2,3.2),q:ID})
  return boxes
}
const FACES=[0,4,6,0,6,2, 1,3,7,1,7,5, 0,1,5,0,5,4, 2,6,7,2,7,3, 0,2,3,0,3,1, 4,5,7,4,7,6]
function mesh(boxes){
  const points=new Float32Array(boxes.length*24),faces=new Uint32Array(boxes.length*36)
  boxes.forEach(({p,s,q},i)=>{
    for(let n=0;n<8;n++){
      out.set((n&1?.5:-.5)*s.x,(n&2?.5:-.5)*s.y,(n&4?.5:-.5)*s.z).applyQuaternion(q).add(p)
      points.set([out.x,out.y,out.z],i*24+n*3)
    }
    for(let k=0;k<36;k++)faces[i*36+k]=FACES[k]+i*8
  })
  return R.ColliderDesc.trimesh(points,faces)
}
// Shots, beams and the grapple find it. Nothing that moves is held up by it:
// pier-crush.js settles what it does to the city.
const FOUND=(64<<16)|1

const tubParts=color=>[piece('gondola',color,M.METAL),piece('gondolaTrim',WHITE,M.METAL)]

export class Wheel{
  constructor(arena,{x,z,ramp=22,course=x,seed=1}){
    this.arena=arena
    this.kind='falling'                   // the tools ask for damage() and leave it where it is
    this.ride=true
    this.active=true
    this.name='Brightwater Wheel'
    this.home=vec(x,0,z)
    this.course=course                    // the x of the street that it rolls along
    this.ramp=ramp
    this.s=vec(HALF*2+1,RIM*2,RIM*2)
    this.mass=MASS
    this.state='turning'
    this.angle=seed*.37
    this.lit=true                         // whether it has current, see pier-rides.js
    this.pace=1                           // the share of its speed: without current it runs out
    this.crank=false                      // whether a crew turns it by hand, see pier-riders.js
    this.frail=false                      // one hit takes it off its axle, see gifts-places.js
    this.roll=null
    this.p=vec(x,HUB,z)
    this.q=quat()
    this.level=quat()                     // how a gondola hangs
    this.count=0
    this.told=0
    this.paid=this.unpaid=false
    this.pieces=[]
    this.frame=withCloseUp([piece('wheelFrame',WHITE,M.METAL)],[model('wheelNave',WHITE,M.METAL),
      ...Array.from({length:WHEEL.arcs},(_,i)=>model('wheelBay',WHITE,M.METAL,{q:rot(i*ARC)}))])
    this.bulbs=LIGHTS.map((color,i)=>[piece('wheelBulbs',color,M.GLOW,{q:rot(i*TAU/BULBS/3)})])
    this.stars=LIGHTS.map(color=>[piece('wheelStar',color,M.GLOW)])
    this.tubs=Array.from({length:WHEEL.count},(_,i)=>({at:i/WHEEL.count*TAU,parts:null,color:FADED[i%FADED.length],
      swing:0,pace:0,on:true,p:vec(),q:quat()}))
    this.models=FADED.map(tubParts)
    for(const [i,tub] of this.tubs.entries())tub.parts=this.models[i%FADED.length]
    this.body=null
    if(arena.physics?.scene)this.embody()
    this.pose()
  }
  get loose(){return this.state!=='turning'}
  get gone(){return this.state==='wreck'}
  // Without current, with people in it who cannot get off.
  get stuck(){return !this.lit&&!this.loose&&this.pace<CRANK+.01&&this.tubs.some(o=>o.on&&!o.empty)}
  get velocity(){return this.roll?speed.set(-Math.sin(this.roll.heading),0,-Math.cos(this.roll.heading)).multiplyScalar(this.roll.speed):speed.set(0,0,0)}

  embody(){
    const ph=this.arena.physics
    this.body=ph.scene.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(this.p.x,this.p.y,this.p.z))
    this.collider=ph.scene.createCollider(mesh(skeleton()).setCollisionGroups(FOUND),this.body)
    ph.targets.set(this.collider.handle,this)
  }
  disembody(){
    if(!this.body)return
    const ph=this.arena.physics
    ph.targets.delete(this.collider.handle)
    ph.scene.removeRigidBody(this.body)
    this.body=this.collider=null
  }

  // Every tool that finds the wheel ends up here. A gondola that is hit falls,
  // and enough hits on the lattice tear the rim open.
  damage(p,radius=2,dir=null){
    if(this.gone)return
    let best=null,least=(radius+1.7)**2
    for(const tub of this.tubs)if(tub.on){
      const d=spot.copy(tub.p).setY(tub.p.y+TUB.floor*.6).distanceToSquared(p)
      if(d<least){least=d;best=tub}
    }
    if(best)this.shed(best,dir?out.copy(dir).multiplyScalar(5):null)
    if(this.frail)this.release()
    this.arena.emit('spark',p.clone(),1.4,UP)
  }
  // A blast near the wheel. The bearings are the business of the structure.
  blast(p,radius){
    if(this.gone||p.distanceToSquared(this.p)>(RIM+radius+4)**2)return
    for(const tub of this.tubs)if(tub.on&&tub.p.distanceToSquared(p)<(radius*.8+1.5)**2)
      this.shed(tub,out.subVectors(tub.p,p).setLength(7).setY(3))
    if(this.frail)this.release()
  }

  // Which way it leans when only one frame has given way: 0 for both.
  release(side=0){
    if(this.loose)return false
    const {arena}=this
    this.state='rolling'
    this.unpaid=!!arena.unpaid
    this.roll=new Roll({radius:RIM,half:HALF,mass:MASS,p:this.p,angle:this.angle,turning:TURNING*this.pace,ramp:this.ramp})
    this.roll.lean=.004*(side||1)
    this.roll.rate=side?side*.02:.003
    if(!this.paid&&!this.unpaid){
      this.paid=true
      arena.award(this.p,PRICE,'structure')
      arena.score?.destroy?.({kind:'structure',name:this.name})
    }
    arena.emit('steelBreak',this.p.clone(),9,UP,this)
    arena.emit('notice',this.p.clone(),1,null,{text:'The Ferris wheel is loose',sub:'It rolls north and crushes what is in its way',tone:'warn'})
    return true
  }

  step(dt,near,craft){
    if(this.gone)return
    this.count++
    if(!this.roll){
      const most=dt/RUNOUT
      this.pace+=clamp((this.lit?1:this.crank?CRANK:0)-this.pace,-most,most)
      this.angle+=TURNING*this.pace*dt
      if(near&&this.count%4===0){this.pose();this.follow()}
      return
    }
    const {arena}=this,before=arena.unpaid
    arena.unpaid=!!(before||this.unpaid)
    try{this.advance(dt,craft)}finally{arena.unpaid=before}
  }
  ground(){
    const {x,z}=this.roll.foot
    return onLand(x,z)?this.arena.streetHeight(this.roll.foot)??0:WATER-4
  }
  advance(dt,craft){
    const {arena,roll}=this,was=roll.phase
    if(was==='rest')return this.lean(dt)
    // It holds on to the middle of the street that lies ahead of it.
    roll.wanted=clamp((roll.foot.x-this.course)*.02,-.12,.12)
    roll.step(dt,this.ground())
    this.angle=roll.angle
    this.pose()
    if(was==='drop'&&roll.phase!=='drop')this.land()
    this.swing(dt)
    if(roll.phase!=='drop'){
      const halted=crush(arena,roll,this.count,craft)
      if(halted&&roll.phase==='topple'&&Math.abs(roll.rate)<.16){roll.phase='rest';roll.rate=0;roll.speed=0}
      this.push(craft,dt)
      this.sound(dt)
    }
    if(!this.wet&&this.roll.base<WATER){this.wet=true;arena.emit('splash',this.roll.foot.clone().setY(WATER),12)}
    if(roll.phase==='down')return this.breakUp()
    this.follow()
  }
  // It has come to rest against a house. When that gives way it falls on.
  lean(dt){
    this.swing(dt)
    if(this.count%20||resting(this.arena,this.roll))return
    this.roll.phase='topple'
    this.arena.emit('steelGroan',this.p.clone(),8,UP,this)
  }
  // The first blow on the street, straight onto its own station.
  land(){
    const {arena,roll}=this,p=roll.foot.clone().setY(roll.base+.3)
    // Without itself as the source: a big blow with a source means a falling house.
    arena.emit('impact',p.clone(),11,UP)
    arena.emit('dust',p.clone(),13,UP)
    arena.emit('steelGroan',this.p.clone(),10,UP,this)
    arena.shock(p.clone(),15,.42)
    for(const tub of this.tubs)tub.pace+=(arena.random()-.5)*2.4
  }
  sound(dt){
    const {arena,roll}=this
    this.told-=dt
    if(roll.clack>.6){
      arena.emit('steelGroan',this.p.clone(),clamp(roll.clack*2,2,9),UP,this)
      arena.emit('dust',roll.foot.clone(),clamp(1.5+roll.clack,2,6),UP)
    }else if(this.told<=0&&roll.speed>1){
      this.told=.42
      arena.emit('dust',roll.foot.clone().setY(roll.base+.2),2.2+roll.speed*.2,UP)
    }
  }
  // Whoever stands in its way is shoved aside and loses some armour.
  push(craft,dt){
    const {arena,roll}=this,eye=arena.viewer
    if(!eye||craft||eye.y-roll.base>4)return
    const s=Math.sin(roll.heading),c=Math.cos(roll.heading),x=eye.x-roll.foot.x,z=eye.z-roll.foot.z
    const along=-x*s-z*c,across=x*c-z*s
    if(along<-2||along>8||Math.abs(across)>HALF+.7)return
    const way=(Math.sign(across)||1)*9*dt
    arena.physics.move(eye,out.set(c*way,0,-s*way).clone())
    arena.response?.hurt?.({power:14,v:this.velocity.clone()})
  }

  pose(){
    const {p,q,level,roll,tubs}=this
    if(roll){
      p.copy(roll.p);q.copy(roll.q);level.copy(roll.frame)
    }else q.setFromAxisAngle(X,this.angle)
    for(let i=0;i<tubs.length;i++){
      const tub=tubs[i]
      if(!tub.on)continue
      const a=tub.at
      tub.p.set(0,Math.cos(a)*WHEEL.radius,Math.sin(a)*WHEEL.radius).applyQuaternion(q).add(p)
      tub.q.copy(level).multiply(hang.setFromAxisAngle(X,tub.swing))
    }
  }
  follow(){
    if(!this.body)return
    this.body.setNextKinematicTranslation(this.p)
    this.body.setNextKinematicRotation(this.q)
  }
  // The gondolas hang down, and outwards in the turn. Those that come under the
  // rim are torn off.
  swing(dt){
    const {roll,tubs}=this,turning=roll.speed/roll.radius,force=turning*turning*WHEEL.radius
    for(let i=0;i<tubs.length;i++){
      const tub=tubs[i]
      if(!tub.on)continue
      const a=tub.at+this.angle,goal=Math.atan2(force*Math.sin(a),9.81-force*Math.cos(a))
      tub.pace+=((goal-tub.swing)*5.2-tub.pace*.5)*dt
      tub.swing+=tub.pace*dt
      if(tub.p.y+TUB.floor<roll.base+.12)this.shed(tub)
    }
  }
  shed(tub,extra=null){
    const {arena}=this
    tub.on=false
    if(this.roll)this.roll.velocity(tub.p,speed)
    else speed.set(0,0,0)
    speed.multiplyScalar(.8)
    if(extra)speed.add(extra)
    speed.y=Math.max(speed.y,-6)
    const p=vec(0,-1.32,0).applyQuaternion(tub.q).add(tub.p)
    const o={kind:'rubble',ride:true,rubble:true,active:true,p,q:tub.q.clone(),s:vec(2.4,2.5,2.4),mass:TUB_MASS,
      parts:placed(tub.parts,vec(0,1.32,0)),
      hulls:[part(0,-.85,0,2.1,1,2.1,0),part(0,.95,0,2.5,.5,2.5,0)]}
    arena.addRubble(o,speed.clone(),false)
    o.body.setAngvel(arena.scatter(1.6),true)
    if(!this.unpaid)arena.award(p,60)
    arena.emit('steelBreak',p.clone(),2.4,UP,o)
  }

  // Ten arcs of the rims and the hub with the stubs of its spokes.
  breakUp(){
    const {arena,roll}=this
    slam(arena,roll)
    for(const tub of this.tubs)if(tub.on)this.shed(tub)
    this.state='wreck'
    this.disembody()
    const middle=20.94
    for(let i=0;i<WHEEL.arcs;i++){
      const a=(i+.5)*ARC,q=this.q.clone().multiply(rot(a)),p=vec(0,middle,0).applyQuaternion(q).add(this.p)
      p.y=Math.max(p.y,roll.base+1.4)
      this.piece(p,q,vec(5,2.6,15.2),ARC_MASS,[piece('wheelArc',STEEL,M.METAL,{at:vec(0,-middle,0)}),
        ...[-.2,.02,.23].map((b,k)=>part((k%2*2-1)*(HALF+.05),Math.cos(b)*24.4-middle,Math.sin(b)*24.4,.12,.3,.3,DEAD,M.PLAIN,rot(b)))],
        [-1,1].flatMap(s=>[-1,1].map(t=>part(s*WHEEL.half,Math.cos(.157)*23.6-middle,t*Math.sin(.157)*23.6,.5,1.9,7.6,0,0,rot(t*.157)))))
    }
    this.piece(this.p.clone(),this.q.clone(),vec(9,6,6),HUB_MASS,[piece('wheelHub',STEEL,M.METAL)],
      [part(0,0,0,6,3.4,3.4,0),part(0,0,0,11,1.1,1.1,0)])
    const n=14
    for(let i=0;i<n;i++){
      const a=i/n*TAU
      spot.set(this.p.x+Math.cos(a)*RIM,roll.base+.6,this.p.z+Math.sin(a)*RIM)
      arena.emit(this.wet?'splash':'dust',spot.clone(),7,UP)
      if(i%3===0)arena.emit('impact',spot.clone(),8,UP)
    }
    arena.shock(roll.p.clone().setY(roll.base+.5),RIM+6,.3)
    arena.emit('steelBreak',this.p.clone(),14,UP,this)
  }
  piece(p,q,s,mass,parts,hulls){
    const {arena,roll}=this
    roll.velocity(p,speed)
    // The street has already taken most of the blow.
    speed.multiplyScalar(.3)
    speed.y=Math.abs(speed.y)*.22
    const o={kind:'rubble',ride:true,rubble:true,active:true,p,q,s,mass,parts,hulls}
    arena.addRubble(o,speed.clone(),false)
    o.body.setAngvel(arena.scatter(.5),true)
    this.pieces.push(o)
  }

  // ---- Pictures

  draw(scene,view,cast,lit){
    if(this.gone)return
    const {eye}=scene,x=this.p.x-eye.x,y=this.p.y-eye.y,z=this.p.z-eye.z,far=x*x+y*y+z*z,shown=scene.visible(x,y,z,RIM+3)
    if(!shown&&!(cast&&far<240*240))return
    if(!this.roll){
      // Between two of its poses for the solver it turns on for the eye.
      this.pose()
    }
    const {p,q}=displayed(this,view),tag=scene.tracks.follow(this,p,q)*TAG
    if(shown){
      const near=scene.closeTo(far,RIM)
      placeMoving(scene,this.frame,p,q,tag,near)
      if(lit&&!this.loose){
        // The colours run round the rim, and the star changes now and then.
        const phase=Math.floor(this.arena.time*3)
        for(let i=0;i<3;i++)placeMoving(scene,this.bulbs[(i+phase)%3],p,spare.copy(q).multiply(turned.setFromAxisAngle(X,(i-(i+phase)%3)*TAU/BULBS/3)),0,near)
        scene.moving.place(scene.model(this.stars[Math.floor(this.arena.time/4)%3]),p,q,tag)
      }
    }
    if(cast&&far<240*240)scene.shadowObjects.place(scene.model(this.frame),p,q)
    for(let i=0;i<this.tubs.length;i++){
      const tub=this.tubs[i]
      if(!tub.on)continue
      if(shown)placeMoving(scene,tub.parts,tub.p,tub.q,scene.tracks.follow(tub,tub.p,tub.q)*TAG,scene.closeTo(tub.p.distanceToSquared(eye),2.5))
      if(cast&&far<150*150)scene.shadowObjects.place(scene.model(tub.parts),tub.p,tub.q)
    }
  }
}
