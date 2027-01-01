import {vec,PITCH,seeded} from './common.js'
import {onLand,WATER} from './world.js'
import {above} from './terrain-contact.js'
import {buildGoliath,joints} from './boss-model.js'
import {advanceWalk,follow,hang,poseHull,standAt,stampAt,PACE} from './boss-walk.js'
import {Route} from './boss-route.js'
import {crush,press,tread} from './boss-crush.js'
import {advanceGuns,createGuns,poseGuns} from './boss-guns.js'
import {advanceSlug,slam} from './boss-shots.js'
import {mend,struck,ventAt,KNEE,STORE,TOUGH} from './boss-armor.js'
import {boxNear,createBlows,shock} from './boss-blows.js'
import {advanceFall,fallDirection,flicker} from './boss-fall.js'
import {SAFE} from './reactor.js'
import {inView} from './spawn-sight.js'

// Goliath, the last thing that the city has: a walking gun platform that it keeps on the
// floor of its harbour for a day like this. Not a unit like the others, but a system of its
// own. While there is none, a step costs one comparison.
//
//   arena.boss.state     'away','rising','hunt','leaving','falling','wreck'
//   arena.boss.p, hp, maxHp, title   hp is 0 as long as there is none
//   arena.boss.mark      what a lock holds on to: his weakest place at the moment
//   arena.boss.box       the transformer that could blow up next to him now, or null
//   arena.boss.summon(quiet)  brings him at once, and says so unless `quiet`
//
// In a run only the last act calls him, see ending.js. In the sandbox its button does, and
// seven stars for as long as they last.
export const LEVEL=7
const AGAIN=420,REGROUP=120       // seconds until the next one, and until it comes back
const RISING=6.5,DEPTH=19         // seconds and metres
const PLAN=1.2                    // seconds between two looks at the map
const STAND=62,FOLLOW=84,UNDER=24,CLEAR=48 // metres to the player: stop, go on, step back
const LOST=14                     // seconds without a seventh star until it goes home
const PROVOKED=30
const FAR=260                     // metres from which nobody misses one that cannot walk home
const STAMPS=[8,13],STAMPING=33   // seconds between two stamps, and how close
const DETAIL=[135,150]            // metres
const LEFT=4                      // stars that are left afterwards
const BOXES=.5                    // seconds between two looks for a transformer beside him
const NAMES={cabinet:'Power box',substation:'Substation'}
const HINTS={cabinet:'Blow up the power box next to him',substation:'Blow up the substation next to him'}
const PRICE=12000
const NOTHING=vec(0,-90,0)

class Goliath{
  constructor(arena,player){
    Object.assign(this,{name:'boss',title:'Goliath',arena,player,state:'away',p:vec(0,-90,0),hp:0,maxHp:TOUGH,
      model:null,route:null,random:seeded(0x601a7),readyAt:0,slug:null,towers:[],joints:[],fall:null,box:null})
    this.mark={kind:'boss',boss:this,p:vec(),v:vec(),s:vec(3,3,3),q:null,hp:0,maxHp:TOUGH}
  }
  get alive(){return this.state==='rising'||this.state==='hunt'||this.state==='leaving'}
  get stunned(){return this.arena.time<this.stunnedUntil}
  get ready(){return this.state==='away'&&this.arena.time>=this.readyAt}
  // Whether it may fight: it sees the same player as everybody else.
  get engaged(){
    const {response,score}=this.arena
    return this.state==='hunt'&&!this.stunned&&!!response&&!response.hidden&&!(this.player.arrival>0)&&!score.ended
  }
  // Its searching light counts as a witness, see sighted() in response.js.
  get watching(){return this.engaged&&!!this.guns?.sees}
  // What X and the rings hold on to. Nobody aims at something under the water.
  get target(){return this.alive&&this.mark.p.y>WATER?this.mark:null}
  get wanted(){
    const {response,rules}=this.arena
    return rules?.stars===LEVEL||response?.level>=LEVEL
  }
  // Nothing sends him home once the last act has begun. Called by hand, without seven
  // stars, he stays as well, unless his prey hides.
  get stays(){
    const {ending,response}=this.arena
    return ending?.state==='act'||this.wanted||this.called&&!response?.hidden
  }
  summon(quiet=false){
    if(this.state!=='away')return false
    const {arena,player}=this,t=arena.time
    this.route??=new Route()
    this.route.plan(player.eye)
    const from=this.route.landing(player.eye)
    if(!from)return false
    this.model=buildGoliath(this)
    Object.assign(this,{state:'rising',bornAt:t,maxHp:TOUGH,hp:TOUGH,store:STORE,broken:0,blast:{at:-1,p:vec(),size:9.6,done:0},
      tipAt:0,hitAt:-Infinity,ventedAt:-Infinity,provokedUntil:0,stunnedUntil:0,arcAt:0,calmSince:t,planAt:0,stamping:-1,stampAt:t+14,retreat:false,
      prints:[],strides:0,bites:0,biteAt:0,gnawed:0,turn:0,surveyAt:0,sweepAt:0,steelAt:0,rammedAt:0,near:null,fall:null,goal:player.eye.clone(),
      goneAt:0,called:!this.wanted,blows:createBlows(),box:null,boxAt:0,doom:Infinity})
    for(const leg of this.model.legs)leg.hp=KNEE
    const next=this.route.next[from.node],to=next<0?player.eye:this.route.place(next,vec())
    standAt(this,from.x,from.z,Math.atan2(from.x-to.x,from.z-to.z))
    this.walk.sunk=DEPTH
    poseHull(this)
    this.guns=createGuns(t)
    this.guns.known.copy(player.eye)
    poseGuns(this)
    for(const o of this.model.bodies){
      o.hp=o.maxHp=1
      arena.objects.push(o)
      arena.physics.attach(o,true)
    }
    this.place()
    arena.emit('bossArrive',vec(from.x,WATER,from.z),1,null,this)
    if(!quiet)arena.emit('notice',player.eye.clone(),1,null,{text:'Goliath',sub:'He rises from the harbor and comes for you',tone:'bad'})
    return true
  }
  step(dt){
    if(this.state==='away'){
      const {score,response}=this.arena
      if(score.mode==='sandbox'&&this.wanted&&this.ready&&!response?.hidden&&!(this.player.arrival>0))this.summon()
      return
    }
    const {arena}=this,before=arena.unpaid
    // Whatever it breaks is its own doing and pays nobody.
    arena.unpaid=true
    try{this.live(dt)}finally{arena.unpaid=before}
  }
  live(dt){
    const {arena}=this,t=arena.time
    if(this.state==='wreck')return advanceFall(this,dt)
    mend(this,dt)
    // The blast of the reactor has come as far as him.
    if(this.alive&&arena.reactor?.front>=this.doom)this.die(this.p,null)
    this.busy=true
    advanceSlug(this,dt)
    if(this.state==='rising')this.rise(t)
    else if(this.state!=='falling')this.march(dt,t)
    if(this.state==='away')return
    if(this.state==='falling'){
      if(!this.fall.tipped){
        flicker(this,t)
        advanceWalk(this,dt,this.walk.yaw,0)
        this.droop(dt)
      }
      advanceFall(this,dt)
      this.busy=false
      this.place()
      return
    }
    advanceGuns(this,dt)
    poseGuns(this)
    follow(this,dt)
    if(this.state!=='rising')crush(this)
    if(this.stunned)this.arcs(t)
    if(t>=this.boxAt){
      this.boxAt=t+BOXES
      this.box=this.state==='rising'?null:boxNear(this)
    }
    this.busy=false
    this.place()
    this.detail()
  }
  rise(t){
    const {walk:w}=this,share=Math.min(1,(t-this.bornAt)/RISING)
    w.sunk=DEPTH*(1-share*share*(3-2*share))
    poseHull(this)
    if(t>=(this.foamAt??0)&&share<.92){
      this.foamAt=t+.36
      const a=this.random()*Math.PI*2
      this.arena.emit('splash',vec(w.at.x+Math.sin(a)*7,WATER,w.at.z+Math.cos(a)*9),8.5)
    }
    if(share>=1){this.foamAt=0;this.state='hunt'}
  }
  // Where it goes: up to the player, a little back if they are under its bow.
  march(dt,t){
    const {walk:w,guns:g,arena,player}=this
    if(this.state==='leaving'?this.leave(t):this.calm(t))return
    const dx=g.known.x-w.at.x,dz=g.known.z-w.at.z,d=Math.hypot(dx,dz)
    if(this.state==='hunt'&&t>=this.planAt){
      this.planAt=t+PLAN
      this.retreat=d<(this.retreat?CLEAR:UNDER)&&player.eye.y-w.y>-6
      if(this.retreat)this.goal.set(w.at.x-Math.sin(w.yaw)*PITCH*2,0,w.at.z-Math.cos(w.yaw)*PITCH*2)
      else this.goal.copy(g.known)
      if(this.route.plan(this.goal))this.route.enter(w.at)
    }
    this.standing=this.state==='hunt'&&!this.retreat&&g.sees&&d<(this.standing?FOLLOW:STAND)&&onLand(w.at.x,w.at.z)
    this.stamp(t,d)
    const next=this.route.toward(w.at),off=next?Math.hypot(next.x-w.at.x,next.z-w.at.z):0
    const halt=this.standing||this.stamping>=0||off<1.5||this.stunned
    // It comes to a halt while the great gun winds up, for the shot has to sit.
    const pace=halt?0:g.held?PACE*.3:PACE
    advanceWalk(this,dt,halt||!next?w.yaw:Math.atan2(w.at.x-next.x,w.at.z-next.z),pace)
  }
  calm(t){
    if(this.stays||t<this.provokedUntil)this.calmSince=t
    if(t-this.calmSince<LOST)return false
    this.state='leaving'
    const {at}=this.walk,home=this.route.landing(at,true)
    if(home)this.goal.set(home.x,0,home.z)
    this.route.plan(this.goal)
    this.route.enter(at)
    return false
  }
  // It turns round when it is needed again, but nothing stops it once it sinks.
  // On its knees it cannot walk there. Then it is gone when nobody is around.
  leave(t){
    if(this.goneAt)return this.home(t)
    if(this.stays){this.state='hunt';this.planAt=0;return false}
    if(!this.walk.kneeling)return this.home(t)
    const {p,arena,player}=this
    if(p.distanceToSquared(player.eye)<FAR*FAR||inView(arena,p,p.y,this.model.hull))return false
    this.withdraw(REGROUP)
    return true
  }
  // Back in deep water it sinks, and nothing is left of it for a while.
  home(t){
    const {walk:w}=this
    if(!this.goneAt&&Math.hypot(w.at.x-this.goal.x,w.at.z-this.goal.z)<PITCH*.4&&!onLand(w.at.x,w.at.z,-12))this.goneAt=t
    if(!this.goneAt)return false
    const share=(t-this.goneAt)/RISING
    w.sunk=DEPTH*Math.min(1,share*share)
    poseHull(this)
    if(share>=1)this.withdraw(REGROUP)
    return true
  }
  provoke(){
    this.provokedUntil=this.arena.time+PROVOKED
    if(this.state==='leaving'&&!this.goneAt){this.state='hunt';this.planAt=0}
    if(this.arena.response)this.arena.response.coolAt=Math.max(this.arena.response.coolAt||0,this.arena.time+17)
  }
  // Whoever hides between its feet learns why that is no good idea.
  stamp(t,d){
    const {walk:w,model:{legs},player,random}=this
    if(this.stamping>=0){
      if(legs[this.stamping].planted){this.stamping=-1;this.stampAt=t+STAMPS[0]+random()*(STAMPS[1]-STAMPS[0])}
      return
    }
    if(t<this.stampAt||!this.engaged||w.kneeling||d>STAMPING||above(player.eye)>14||this.guns.charge)return
    if(legs.some(a=>!a.planted))return
    let best=-1,least=Infinity
    legs.forEach((leg,i)=>{
      const e=leg.broken?Infinity:Math.hypot(leg.ground.x-player.eye.x,leg.ground.z-player.eye.z)
      if(e<least){least=e;best=i}
    })
    if(best<0)return
    const foot=legs[best].ground,share=Math.min(1,4.5/Math.max(least,.1))
    stampAt(this,best,vec(foot.x+(player.eye.x-foot.x)*share,0,foot.z+(player.eye.z-foot.z)*share))
    this.stamping=best
    this.arena.emit('steelGroan',legs[best].knee.clone(),2,null,legs[best].shin)
  }
  press(leg){press(this,leg)}
  tread(leg){
    if(leg.stamp)slam(this,leg.ground)
    tread(this,leg)
  }
  // The feet of others have to be somewhere as well.
  occupied(x,z){
    for(const u of this.arena.response?.units??[])if(u.p&&u.hp>0&&above(u.p)<4&&(u.p.x-x)**2+(u.p.z-z)**2<17)return true
    return false
  }
  // Damage of every kind, see boss-armor.js.
  struck(o,p,amount,dir,share,forced){return struck(this,o,p,amount,dir,forced)}
  event(kind,p,size){
    if(kind==='transformerBlow')shock(this,p,size)
    else if(kind==='reactorBlast')this.expose(p)
    if(kind!=='blast'||!this.model)return
    const {blast}=this
    blast.at=this.arena.time
    blast.p.copy(p)
    blast.size=size
    blast.done=0
  }
  // Within 400 metres of the reactor he does not outlive its blast.
  expose(p){
    const far=Math.hypot(p.x-this.p.x,p.z-this.p.z)
    if(this.alive&&far<SAFE)this.doom=far
  }
  // He stands there with open radiators and does not see or fire.
  stun(seconds){
    this.stunnedUntil=Math.max(this.stunnedUntil,this.arena.time+seconds)
    this.guns.cooledAt=Math.max(this.guns.cooledAt,this.stunnedUntil)
  }
  // Arcs run over its steel until its own current is back.
  arcs(t){
    if(t<this.arcAt)return
    this.arcAt=t+.28
    const {random,model:{hull}}=this,at=vec((random()-.5)*hull.s.x,(random()-.3)*hull.s.y,(random()-.5)*hull.s.z)
    this.arena.emit('spark',at.applyQuaternion(hull.q).add(hull.p),2.6)
  }
  kneel(){
    this.walk.kneeling=true
    this.walk.ride=7.4
    this.arena.emit('steelGroan',this.p.clone(),4,null,this.model.hull)
  }
  // The rest of the city pays again from here on.
  paid(work){
    const {arena}=this,before=arena.unpaid
    arena.unpaid=false
    try{return work()}finally{arena.unpaid=before}
  }
  die(p,dir){
    const {arena,walk:w}=this,t=arena.time
    this.hp=0
    this.state='falling'
    this.slug=null
    this.stamping=-1
    this.fall={at:t,dir:vec(),tipped:false,burst:false,looseAt:0,landedAt:0,sparkAt:0,tearAt:0,tears:0,probe:0}
    this.fall.dir.copy(fallDirection(this))
    w.kneeling=true
    w.ride=9.4
    // The legs on that side give way first.
    const c=Math.cos(w.yaw),s=Math.sin(w.yaw),{x,z}=this.fall.dir
    w.lean=[(x*c-z*s)*.24,(x*s+z*c)*.2]
    this.paid(()=>{
      // Every machine counts, so every one needs an object of its own.
      arena.score.destroy({kind:'boss'})
      arena.award(this.p,PRICE,'boss')
    })
    arena.emit('bossFall',this.p.clone(),1,null,this)
    arena.response?.stoodDown?.(LEFT)
    this.readyAt=t+AGAIN
  }
  droop(dt){
    const {guns:g}=this
    g.pitch=Math.max(-.34,g.pitch-dt*.16)
    g.nod=Math.max(-.7,g.nod-dt*.3)
    g.vents=Math.min(1,g.vents+dt*.3)
    poseGuns(this)
    follow(this,dt)
  }
  // The wreck stays. Only the machine is forgotten.
  leaveWreck(){
    this.state='away'
    this.model=this.wreck=this.apart=this.guns=this.walk=this.fall=this.box=null
    this.joints.length=this.towers.length=0
    this.hp=this.mark.hp=0
    this.p.copy(NOTHING)
  }
  withdraw(pause){
    const {arena}=this
    for(const o of this.model?.bodies??[])arena.remove(o)
    this.readyAt=arena.time+pause
    this.goneAt=0
    this.slug=null
    this.leaveWreck()
  }
  // Where it is, and where it is weakest.
  place(){
    const {model,mark,guns:g,p}=this
    if(!model)return
    p.copy(model.hull.p)
    mark.hp=this.hp
    mark.v.copy(model.hull.v??NOTHING).setY(0)
    if(this.state==='falling')return
    const {eye}=this.player
    if(g.vents>.45){
      const [a,b]=model.wings
      ventAt(a.p.distanceToSquared(eye)<b.p.distanceToSquared(eye)?a:b,mark.p)
      mark.s.set(2.6,2.6,2.6)
      return
    }
    let best=null,least=(this.broken?60:110)**2
    for(const leg of model.legs)if(!leg.broken&&leg.knee.y>WATER+1){
      const d=leg.knee.distanceToSquared(eye)
      if(d<least){least=d;best=leg}
    }
    if(best)mark.p.copy(best.knee)
    else hang(model.deck,joints.trunnion,mark.p)
    mark.s.set(2.8,2.8,2.8)
  }
  detail(){
    const d=this.p.distanceTo(this.player.eye),near=d<(this.near?DETAIL[1]:DETAIL[0])
    if(near===this.near)return
    this.near=near
    for(const o of this.model.bodies)o.parts=near?o.full:o.distant
  }
  hud(){
    if(!this.alive&&this.state!=='falling')return null
    const {guns:g}=this
    // What hurts him most at the moment.
    const text=this.state==='falling'?'Going down':this.state==='rising'?'Rising from the harbor':
      this.stunned?'Stunned. His cooling vents are open':
      this.state==='leaving'&&!this.walk.kneeling?'Withdrawing to the harbor':g?.charge?'Charging. His cooling vents are open':
      g?.vents>.45?'His cooling vents are open':this.box?HINTS[this.box.kind]:'Bring a tower down on him'
    return {id:'boss',title:this.title,text,bar:Math.max(0,this.hp/this.maxHp),tone:'bad'}
  }
  marks(add){
    if(!this.alive)return
    add(this.p,this.title,'bad')
    if(this.box?.alive)add(this.box.p,NAMES[this.box.kind],'good')
  }
  dispose(){
    this.withdraw(Infinity)
    this.player=null
  }
}

export function createBoss(arena,player){return new Goliath(arena,player)}
