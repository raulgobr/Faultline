import {vec,quat,TAU} from '../common.js'
import {stone} from './quarry-models.js'
import {Falls} from './quarry-falls.js'
import {Blasting,WARN} from './quarry-blast.js'
import {Haul} from './quarry-haul.js'
import {CYCLE,FULL,PIECES,TIPS,drawn,frames,poseAt,setFrames} from './quarry-digger.js'
import {Crew} from './quarry-crew.js'
import {crush} from './quarry-crush.js'
import {Heaps} from './quarry-heaps.js'
import {heading} from './quarry-plant.js'
import {blame} from '../score.js'
import {KILN_TILT,kilnAt,lengthOfKiln} from './quarry-cement.js'
import {DIGGER,PIT,middle} from './quarry-plan.js'

// Greyrock Quarry at work, `arena.quarry`: the excavator that loads the trucks, the
// belts, the blasts and everything that falls. The builder of the district is in
// quarry.js. While the player is far away nothing of it moves, and a step costs a
// few comparisons.
//   .digger .haul .blasting .falls     its parts, each in a file of its own
//   .running                           there is current, and nobody has sounded the siren
//   .busy                              the player is near enough for all of it to move
const NEAR=460,FAR=520            // metres around the pit
const PIECE=3                     // metres of stones that one model shows on a belt
const SPEED=1.9                   // m/s of the belts
const TOLD=240                    // metres from the pit within which the countdown shows
const FAINT=900                   // metres from the pit at which its small things are still seen
const SIGHT=230                   // metres at which stones on a belt are still seen
const TONES=[0x9a958b,0xa49e92,0x8e897f,0xb9ab8c]
const TURN=.32                    // rad/s of the kiln
const LEGS=/^(leg|foot)\d/         // ids of what may be a concrete leg, see quarry-crush.js
const NONE=[],at=vec(),turn=quat(),roll=quat(),Z=vec(0,0,1)

export function createQuarry(arena,player){
  if(!arena.structures?.list||!arena.city.quarry)return null
  return new Quarry(arena,player)
}

export class Quarry{
  constructor(arena,player){
    this.name='quarry'
    this.arena=arena
    this.player=player??null
    const own=arena.structures.list.filter(s=>s.area==='quarry'),by=role=>own.filter(s=>s.def.role===role)
    this.middle=middle(PIT)
    this.falls=new Falls(arena,by('rock'))
    this.blasting=new Blasting(arena,by('rock'),this.falls,this.middle)
    this.haul=new Haul(arena)
    this.heaps=new Heaps(arena,by('heap')[0])
    this.crew=new Crew(arena,by('rock'),by('store')[0])
    this.digger=this.excavator(by('digger')[0])
    this.kiln=this.turning(by('kiln')[0])
    this.belts=this.lines(by('belt'))
    // What the effects ask for: see quarry-effects.js.
    this.seen={stack:by('chimney')[0]?.members.at(-1),drill:by('drill')[0]?.members[0]}
    this.burst=[]           // legs that were shot away since the last step
    this.busy=false
    this.away=Infinity
    this.shift=0
  }
  get running(){return !this.halted&&this.arena.power?.lit(this.middle.x,this.middle.z)!==false}
  get halted(){return this.blasting.state==='warn'||this.blasting.state==='fire'}

  step(dt){
    const {eye}=this.player??{}
    if(eye){
      this.falls.eye=eye
      this.away=Math.hypot(eye.x-this.middle.x,eye.z-this.middle.z)
      this.busy=this.away<(this.busy?FAR:NEAR)
    }
    while(this.burst.length)crush(this.arena,this.burst.pop())
    this.falls.step(dt)
    this.heaps.step(eye)
    this.crew.step(this.busy?eye:null)
    if(this.blasting.store)this.blasting.chain()
    if(!this.busy)return
    this.blasting.step(dt,true)
    const running=this.running
    this.haul.step(dt,running,this.player)
    this.dig(dt,running)
    if(running){
      this.shift=(this.shift+SPEED*dt)%PIECE
      this.spin=(this.spin+TURN*dt)%TAU
    }
  }
  event(kind,p,size,dir,obj){
    if(kind==='blast')this.heaps.event(p,size)
    // Steel legs have a joint, and stairs that come off as easily are no legs.
    if(kind==='steelBreak'&&obj?.joint===0&&LEGS.test(obj.id)&&obj.structure?.area==='quarry')this.burst.push(obj)
    // Pale dust, not the black one of coal that `burst` knows by itself.
    if(kind==='steelBreak'&&obj?.burst==='cement')this.arena.emit('quarryDust',p,size,null,obj)
    if(kind==='blast'||kind==='steelBreak')this.blasting.event(kind,p,size,obj)
    else if(kind==='quarryBlast')blame(this.arena,!this.blasting.paid,()=>this.crew.shock(size))
    else if(kind==='quarryHorn'&&size===1)this.crew.cover(this.blasting.centre())
    else if(kind==='quakeStart')this.crew.shake(size,obj?.seconds)
  }

  // --- the excavator ---------------------------------------------------------------
  // Its members have no parts while they stand: they are drawn here, in the pose of the
  // moment. Once one has lost its hold, it falls the way it stood just then.
  excavator(s){
    if(!s)return null
    const f=setFrames(frames(),poseAt(0)),d={s,f,t:0,full:false,world:frames(),models:{}}
    for(const id of PIECES){
      const m=s.ids.get(id)
      let parts=null
      d.models[id]=drawn(id)
      const still=()=>d.models[id].map(a=>({...a,p:a.p.clone().applyQuaternion(f[id].q).add(f[id].p),q:f[id].q.clone().multiply(a.q)}))
      Object.defineProperty(m,'parts',{enumerable:true,get:()=>m.standing?NONE:parts??=still(),set(list){parts=list}})
    }
    d.scoop=[stone('qrMuckB',0x8f8a80,{y:-1.1,z:-.6,k:[.1,.18,.12]})]
    this.settle(d)
    s.revision++
    return d
  }
  // From the frame of the machine into the world.
  settle(d){
    const {s,f,world}=d
    for(const id of PIECES){
      world[id].p.copy(f[id].p).applyQuaternion(s.q).add(s.p)
      world[id].q.copy(s.q).multiply(f[id].q)
    }
  }
  dig(dt,running){
    const d=this.digger
    if(!d||!running||!d.s.ids.get('house').standing||!d.s.ids.get('boom').standing)return
    const next=d.t+dt,truck=this.haul.loading()
    // It waits with a full bucket until a truck stands beside it.
    if(d.t<TIPS[0]-2&&next>=TIPS[0]-2&&!truck)return
    if(d.t<TIPS[0]&&next>=TIPS[0]&&d.s.ids.get('bucket').standing){
      if(truck)this.haul.fill(truck)
      this.arena.emit('quarryTip',d.world.bucket.p.clone(),3,null,d.s)
    }
    d.t=next%CYCLE
    d.full=d.t>FULL[0]&&d.t<FULL[1]
    setFrames(d.f,poseAt(d.t))
    this.settle(d)
  }

  // --- the kiln --------------------------------------------------------------------
  // Like the excavator: its lengths are drawn here for as long as they turn.
  turning(s){
    if(!s)return null
    this.spin=0
    const list=s.members.filter(m=>/^kiln/.test(m.id)).map((m,i)=>{
      const model=lengthOfKiln(i),p=kilnAt(i),own=p.clone().sub(s.p)
      let parts=null
      const still=()=>{
        const q=KILN_TILT.clone().multiply(roll.setFromAxisAngle(Z,this.spin))
        return model.map(a=>({...a,p:a.p.clone().applyQuaternion(q).add(own),q:q.clone().multiply(a.q)}))
      }
      Object.defineProperty(m,'parts',{enumerable:true,get:()=>m.standing&&!m.cuts?NONE:parts??=still(),set(list){parts=list}})
      return {m,p,model}
    })
    s.revision++
    return list
  }

  // --- belts -----------------------------------------------------------------------
  // A belt carries stones for as long as all of its fields stand.
  lines(list){
    const keyed=new Map(list.map(s=>[s.def.key,s]))
    return this.arena.city.quarry.belts.filter(b=>keyed.has(b.key)).map(({key,a,b,look})=>{
      const {long,q}=heading(a,b),way=b.clone().sub(a).normalize()
      return {s:keyed.get(key),a:a.clone().setY(a.y+.36),way,long,q,middle:a.clone().lerp(b,.5),parts:[stone('qrStones',TONES[look??0],{})],revision:-1,whole:true}
    })
  }
  stones(scene){
    const {eye,moving}=scene
    for(let i=0;i<this.belts.length;i++){
      const b=this.belts[i]
      if(b.revision!==b.s.revision){
        b.revision=b.s.revision
        b.whole=b.s.members.every(m=>m.standing)
      }
      if(!b.whole||b.middle.distanceTo(eye)>SIGHT+b.long*.5||!scene.visible(b.middle.x-eye.x,b.middle.y-eye.y,b.middle.z-eye.z,b.long*.5+2))continue
      const model=scene.model(b.parts)
      for(let d=this.shift+PIECE*.5;d<b.long-PIECE*.4;d+=PIECE)moving.place(model,at.copy(b.a).addScaledVector(b.way,d),b.q)
    }
  }

  draw(scene,view,castShadows){
    const {eye,moving,shadowObjects}=scene,d=this.digger
    // The kiln and the excavator are drawn nowhere else, so they show from any distance.
    if(!this.player||this.away<FAINT){
      this.falls.draw(scene)
      this.heaps.draw(scene)
      this.blasting.draw(scene)
      this.stones(scene)
    }
    turn.copy(KILN_TILT).multiply(roll.setFromAxisAngle(Z,this.spin))
    if(this.kiln)for(let i=0;i<this.kiln.length;i++){
      const {m,p,model}=this.kiln[i],dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z
      if(!m.standing||m.cuts)continue
      if(castShadows&&dx*dx+dz*dz<200*200)shadowObjects.place(scene.model(model),p,turn)
      if(scene.visible(dx,dy,dz,8.5))moving.place(scene.model(model),p,turn)
    }
    if(!d)return
    const x=DIGGER.x-eye.x,z=DIGGER.z-eye.z,far=x*x+z*z,seen=scene.visible(x,4-eye.y,z,15)
    for(const id of PIECES){
      const m=d.s.ids.get(id)
      if(!m.standing||m.cuts)continue
      const {p,q}=d.world[id],model=scene.model(d.models[id])
      if(castShadows&&far<200*200)shadowObjects.place(model,p,q)
      if(seen)moving.place(model,p,q)
      if(id==='bucket'&&d.full&&seen)moving.place(scene.model(d.scoop),p,turn.copy(q))
    }
  }
  // The countdown, for whoever is in the pit.
  hud(){
    const {state,left}=this.blasting
    if(state!=='warn'||this.away>TOLD)return null
    return {id:'quarry',title:'GREYROCK QUARRY',tone:left<5?'bad':'warn',text:'Blasting. Keep clear of the marked rock',bar:Math.min(1,left/WARN),timer:Math.max(0,Math.ceil(left))}
  }
  marks(add){
    // The siren waits while the player is far away, so nobody is told there.
    if(this.blasting.state==='warn'&&this.away<=TOLD)add(this.blasting.centre(),'Blast in '+Math.max(1,Math.ceil(this.blasting.left))+' s','warn')
  }
  dispose(){this.arena=this.player=null}
}
