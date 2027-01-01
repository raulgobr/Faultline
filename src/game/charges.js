import {H,clamp,vec,quat} from './common.js'
import {WATER,onLand} from './world.js'
import {gravity} from './gravity.js'
import {displayed} from './motion.js'
import {TAG} from './tracks.js'
import {carrierOf,follow,normalOf,poseOn,stick} from './charges-hold.js'
import {blow} from './charges-cut.js'
import {Demolition} from './charges-clean.js'
import {forecast,heading} from './charges-plan.js'
import {Hint} from './charges-hint.js'
import {placedParts} from './charges-model.js'
import {inputLabel,padShown} from './input-names.js'

// Demolition charges. A click sticks one on whatever is under the crosshair within
// reach, or throws it. A right click sets them off from the bottom up, or in the order
// they were laid once the last upgrade is there, and holding it sets off all of them at
// once. What they stick to is in charges-hold.js, what they do in charges-cut.js, and
// what will become of a house in charges-plan.js.
//   .trigger(held)   what the right button and the old Y do. False if none is out.
//   .held            whether the button is still down, see simulate() in main.js
export const SLOT=9
export const LIMIT=6
const REACH=4.5                 // metres of an arm and a step
const SPEED=14.5,LOFT=2.2       // of a throw, metres a second. It gets 27 m at best
const GAP=.35                   // seconds between two of a sequence
const BEEP=.17                  // seconds that a charge beeps before it goes off
const PINCH=.19                 // metres beside a charge at which a click still takes it
const LOST=12                   // seconds after which nobody looks for a thrown one
const CHECK=15                  // steps between two looks at the ground under it
const SET_OFF=.55               // metres at which a round sets one off
const FAR=70                    // metres at which one is still drawn
const dir=vec(),spot=vec(),lean=quat()

export function createCharges(arena,player){return new Charges(arena,player)}

export class Charges{
  constructor(arena,player){
    this.name='charges'
    this.arena=arena
    this.player=player??null
    this.list=[]
    this.run=null
    this.pending=[]        // demolitions that have not settled yet, see charges-clean.js
    this.held=false
    this.laid=0            // numbers them in the order of setting
    this.ticks=0
    this.plan=null
    this.aimed=null
    this.stale=false
    this.hint=new Hint(arena)
    this.placedAt=this.thrownAt=this.takenAt=this.pressedAt=this.refusedAt=-9
  }
  // `extra` is what somebody found, in the crate of the quarry for example.
  get limit(){return (this.arena.perks?.charges??LIMIT)+(this.extra??0)}
  get inHand(){return this.player?.weapon===SLOT&&!this.player.craft}

  // One click with the tool in hand.
  use(origin,way){
    const {arena,list}=this
    if(this.player?.craft)return
    const hit=arena.physics.ray(origin,way,REACH,null,true)
    if(this.takeBack(origin,way,hit?.dist??REACH))return
    if(this.run||list.length>=this.limit){
      this.refusedAt=arena.time
      return
    }
    const c={p:origin.clone(),q:quat(),v:vec(),hold:null,born:arena.time,due:Infinity,counted:false,n:this.laid++}
    list.push(c)
    this.stale=true
    if(hit){
      this.placedAt=arena.time
      return this.set(c,hit,way)
    }
    // It leaves the left hand, so that it does not start in the eye.
    c.p.addScaledVector(way,.5).y-=.16
    c.v.copy(way).multiplyScalar(SPEED).y+=LOFT
    this.thrownAt=arena.time
  }
  set(c,hit,way){
    stick(c,hit,way)
    this.stale=true
    // One that dropped with the rubble and holds again is not a new one: a
    // mission counts them.
    if(!c.counted)this.arena.emit('chargeSet',c.p.clone(),1,normalOf(c,vec()),hit.obj)
    c.counted=true
  }
  // The charge under the crosshair, if nothing hides it.
  aimedAt(origin,way,sight){
    let best=null,least=PINCH
    for(const c of this.list){
      if(!c.hold)continue
      // Trains have moved on since the last look at it.
      const carrier=carrierOf(c.hold)
      if(carrier)poseOn(c.hold,carrier,c.p,c.q)
      spot.subVectors(c.p,origin)
      const along=spot.dot(way)
      if(along<0||along>sight+.12)continue
      const beside=spot.addScaledVector(way,-along).length()
      if(beside<least){least=beside;best=c}
    }
    return best
  }
  // A click on a charge takes it back into the bag.
  takeBack(origin,way,sight){
    const best=this.run?null:this.aimedAt(origin,way,sight)
    if(!best)return false
    this.list.splice(this.list.indexOf(best),1)
    this.stale=true
    this.takenAt=this.arena.time
    // Half the size says that it is back in the bag. Missions count on that, see
    // `charges` in missions-goals.js.
    this.arena.emit('chargeSet',best.p.clone(),.5,normalOf(best,vec()))
    return true
  }

  action(key,player,ui){
    if(key!=='KeyY')return false
    if(!this.trigger())ui?.notify?.('No charges placed')
    return true
  }
  trigger(held=false){
    if(!this.list.length)return false
    if(!this.run)this.fire()
    this.held=held
    return true
  }
  fire(){
    const {arena}=this
    this.pressedAt=arena.time
    this.held=false
    this.arrange()
    const work=this.demolition()
    this.run={at:arena.time+GAP,beeped:false,opening:true,gap:GAP,shot:0,all:this.list.length,work,chain:work.chain}
    this.beep(this.list[0])
  }
  // Bottom up. Whoever may choose gets the order in which he laid them.
  arrange(){
    const chosen=!!this.arena.perks?.order
    this.list.sort((a,b)=>(chosen?0:storey(a)-storey(b))||a.n-b.n)
  }
  demolition(){
    const {arena}=this,work=new Demolition(arena,arena.score.beginChain(!!arena.unpaid,'charge'))
    this.pending.push(work)
    return work
  }
  beep(c){
    this.run.beeped=true
    this.arena.emit('chargeBeep',c.p.clone(),1,normalOf(c,vec()))
  }

  step(){
    const {arena,list}=this
    this.ticks++
    if(this.inHand&&this.ticks%8===0){
      const {eye,dir:way}=this.player
      this.hint.look(this.player)
      this.aimed=list.length?this.aimedAt(eye,way,Math.min(REACH,this.hint.sight)):null
    }
    if(list.length)for(let i=list.length-1;i>=0;i--)this.advance(list[i],i)
    if(this.run)this.sequence()
    if(this.pending.length)this.judge()
    if(!this.stale)return
    this.stale=false
    // The numbers on them show the order. It does not change any more once it has begun.
    if(!this.run)this.arrange()
    this.plan=this.outlook()
  }
  advance(c,i){
    const {arena}=this
    if(c.due<=arena.time){
      this.list.splice(i,1)
      this.stale=true
      return this.blow(c,0,this.demolition())
    }
    if(!c.hold)return this.fly(c,i)
    if(follow(arena,c,(this.ticks+i)%CHECK===0))return
    // Nothing is left of what it stuck to. It drops with the rubble.
    const carrier=carrierOf(c.hold),v=carrier?.body?.linvel()
    normalOf(c,c.v)
    if(v)c.v.add(v)
    c.hold=null
    c.born=arena.time
    this.stale=true
  }
  fly(c,i){
    const {arena}=this,dt=1/60
    c.v.y-=gravity*dt
    const reach=c.v.length()*dt
    dir.copy(c.v).normalize()
    const hit=arena.physics.ray(c.p,dir,reach+.04,null,true)
    // Chips are no place to stick to.
    if(hit&&!(hit.obj.rubble&&hit.obj.mass<.08))return this.set(c,hit,dir.clone())
    c.p.addScaledVector(c.v,dt)
    c.q.multiply(lean.set(.07,.05,.02,1).normalize())
    const drowned=c.p.y<WATER&&!onLand(c.p.x,c.p.z)
    if(drowned)arena.emit('splash',c.p.clone().setY(WATER),.4)
    if(!drowned&&c.p.y>-14&&arena.time-c.born<LOST)return
    this.list.splice(i,1)
    this.stale=true
  }

  sequence(){
    const {arena,list,run}=this,{time}=arena
    if(!list.length){
      this.run=null
      return
    }
    if(!run.beeped&&time>=run.at-BEEP)this.beep(list[0])
    if(time+1e-6<run.at)return
    // Whoever still holds the button by now wants all of them at once. One in
    // each step looks and sounds like one blast, and spreads the work.
    if(run.opening&&this.held)run.gap=1/60
    run.opening=false
    const c=list.shift(),{gap}=run
    run.at+=gap
    run.shot++
    run.beeped=gap<BEEP
    this.stale=true
    this.blow(c,this.lastIn(c.hold?.house),run.work)
  }
  blow(c,later,work){
    work.add(c.hold?.house)
    blow(this.arena,c,later,work.chain)
  }
  judge(){
    this.pending=this.pending.filter(work=>{
      if(work===this.run?.work||!work.settled())return true
      work.reward()
      return false
    })
  }
  // When the last charge that is still to come in this house goes off.
  lastIn(house){
    const {list,run}=this
    if(!house)return 0
    for(let i=list.length-1;i>=0;i--)if(list[i].hold?.house===house&&!list[i].hold.block)return run.at+i*run.gap+.02
    return 0
  }

  // A round or a blast close by sets a charge off. It waits for the next step:
  // whoever reports the hit is still in the middle of it.
  event(kind,p,size){
    const {list,arena}=this
    if(!list.length||!p)return
    const near=kind==='blast'?size*.5+.4:kind==='spark'||kind==='pierce'?SET_OFF:0
    if(!near)return
    for(const c of list)if(c.due===Infinity&&c.p.distanceToSquared(p)<near*near)c.due=arena.time+(kind==='blast'?.06:0)
  }

  // Which house the charges bring down, and to which side.
  outlook(){
    let best=null
    const houses=new Map()
    for(const {hold} of this.list)if(hold?.house&&!hold.block){
      const holds=houses.get(hold.house)??[]
      holds.push(hold)
      houses.set(hold.house,holds)
    }
    for(const [house,holds] of houses){
      const plan=forecast(house,holds)
      if(!best||plan.share>best.share)best=plan
    }
    return best
  }

  // The card says all that he has to know: where, what will happen, which button.
  hud(){
    const {list,limit,run,arena}=this,n=list.length
    if(run)return {id:'charges',title:`Charge ${Math.min(run.shot+1,run.all)} of ${run.all}`,text:'Stand clear',bar:run.shot/run.all,tone:'warn'}
    if(!n&&!this.inHand)return null
    // The right button of the mouse, and on a gamepad what stands for it.
    const key=padShown()?inputLabel('Second'):'Right click',click=inputLabel('Fire'),title=`Charges ${n}/${limit}`
    if(!n)return {id:'charges',title,text:`${click} on a column. Red ones carry the most.`,tone:'info'}
    // The right button does this only while they are in hand.
    if(!this.inHand)return this.outcome({id:'charges',title,text:`Take the charges in hand. ${key} sets them off.`,tone:'warn'})
    if(arena.time-this.refusedAt<1.2)return {id:'charges',title,text:`All are out. ${key} sets them off.`,tone:'bad'}
    const how=list.includes(this.aimed)?`${key} sets them off. ${click} takes this one back.`:n<2?`${key} sets it off.`:
      `${key} sets them off ${arena.perks?.order?'in your order':'from the bottom up'}. Hold it for all at once.`
    return this.outcome({id:'charges',title,text:how,tone:'warn'})
  }
  outcome(card){
    const {plan}=this
    if(!plan)return card
    const falls=heading(plan),what=!falls?'The building will stand':falls==='straight down'?'Comes straight down':`Falls ${falls}`
    return {...card,text:`${what}. ${card.text}`,bar:clamp(plan.share,0,1),tone:falls?'good':'warn'}
  }
  // The place in the sequence. It stays the same while they go off.
  numberOf(i){return i+1+(this.run?.shot??0)}
  marks(add){
    if(!this.inHand&&!this.run)return
    for(let i=0;i<this.list.length;i++)add(this.list[i].p,String(this.numberOf(i)),'warn')
  }

  draw(scene,view,castShadows){
    const {eye,moving,shadowObjects,tracks}=scene
    if(this.inHand)this.hint.draw(scene)
    for(let i=0;i<this.list.length;i++){
      const c=this.list[i],carrier=c.hold&&carrierOf(c.hold)
      if(carrier)poseOn(c.hold,displayed(carrier,view),spot,lean)
      else{spot.copy(c.p);lean.copy(c.q)}
      if(carrier?.rail)trail(carrier,view,spot)
      const dx=spot.x-eye.x,dy=spot.y-eye.y,dz=spot.z-eye.z
      if(dx*dx+dy*dy+dz*dz>FAR*FAR||!scene.visible(dx,dy,dz,.3))continue
      const model=scene.model(placedParts(this.numberOf(i),this.lit(c,i)))
      moving.place(model,spot,lean,tracks.follow(c,spot,lean)*TAG)
      if(castShadows)shadowObjects.place(model,spot,lean)
    }
  }
  // The lamp blinks slowly, and burns while the charge beeps.
  lit(c,i){
    const {run,arena}=this
    if(run&&i===0&&run.beeped)return true
    return (arena.time*1.1+i*.13)%1<.16
  }
  dispose(){
    this.list.length=this.pending.length=0
    this.run=this.plan=this.aimed=this.player=this.arena=null
    this.hint.dispose()
  }
}
// Two that hang side by side are on the same level, whichever is a little higher.
const storey=c=>Math.floor((c.p.y-.2)/H)
// Cars on the rails are drawn where they were a moment ago, see `draw` in
// train.js. Forward is -z.
function trail(car,view,at){
  const late=view.alpha==null||view.resetMotion?0:(1-view.alpha)/60
  const rake=late&&car.rail.rakes.find(a=>a.cars.includes(car))
  if(rake?.v)at.addScaledVector(dir.set(0,0,1).applyQuaternion(car.q),rake.v*late)
}
