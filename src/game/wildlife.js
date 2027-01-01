import {seeded,vec} from './common.js'
import {NATURE} from './world.js'
import {lighting} from './looks.js'
import {NAMES} from './wildlife-kinds.js'
import {Herd} from './wildlife-herd.js'
import {landUnder,placeNear} from './wildlife-land.js'
import {Bodies} from './wildlife-body.js'
import {Mind} from './wildlife-mind.js'
import {NATURES,settle} from './wildlife-homes.js'
import {knock,tumble} from './wildlife-fall.js'
import {Harm} from './wildlife-harm.js'

// Deer, boars, foxes, hares, bears and wolves of the open country.
// A system of systems.js: arena.wildlife. It finds its way with arena.forest and
// runs from arena.wildfire, where there are any.
//   scare(p,reach)      all animals within `reach` metres run away from p
//   room(car,fx,fz)     metres until an animal stands in the way of a car
//   near(x,z,r)         the living animal nearest to a place, or null
// It emits `animalFlee` (p, number of animals, null, {species,tribe,why,yaw}) when a
// group takes to flight, `animalCall` (p, 1, null, {species,tribe,voice,pitch}) when
// one of them speaks, and `howl` when a wolf begins.
//
// About 120 animals exist as records. Only groups near the player live from step
// to step. The others stay where they are and now and then turn up elsewhere,
// which nobody can see. With the player in the city nothing happens at all.
const AWAKE=250,SHOWN=350      // metres to the middle of a group
const HALF=110                 // farther than this a group is moved every third step
const SORT=.5                  // seconds between two looks at who is near
const STEP=1/60
const ELSEWHERE=7              // seconds between two groups that move on unseen

// One of them. Its fields up to `soot` are what pose() reads, see wildlife-pose.js,
// then comes how it lies when it was hit, then what it is about to do.
class Animal{
  constructor(name,x,y,z,seed){
    Object.assign(this,{kind:NAMES.indexOf(name),species:name,x,y,z,yaw:0,tilt:0,lean:0,speed:0,phase:seed*7,size:.94+.12*seed,seed,down:0,sip:0,alert:0,lie:0,limp:0,shuffle:0,rise:0,
      hand:seed>.5?1:-1,look:0,nod:0,ears:0,earL:0,earR:0,tail:0,wag:0,chew:0,bend:0,swing:0,breath:seed*9,hover:0,blink:0,soot:0,row:-1,shownIn:-9,d2:0,back:0,
      pivot:0,vx:0,vy:0,vz:0,roll:0,spin:0,side:1,dead:false,rests:false,hurt:0,
      mood:'graze',want:0,aim:0,goal:0,fear:0,busy:0,start:0,tick:Math.floor(seed*6),push:0,settled:0,
      duel:null,ready:false,toX:x,toZ:z,lookX:x,lookZ:z,earAt:0,earTo:0,earFrom:0,wagAt:0,wagging:0,blinkAt:0,place:vec()})
  }
  // For whoever asks the animals of all systems where they are.
  get p(){return this.place.set(this.x,this.y,this.z)}
}
export const newAnimal=(name,x,z,seed=.5,y=0)=>new Animal(name,x,y,z,seed)
class Wildlife{
  constructor(arena,player){
    this.name='wildlife'
    this.arena=arena
    this.player=player
    this.rng=seeded(4071)
    this.land=landUnder(arena)
    this.ground=this.land.height
    this.bodies=new Bodies(arena,this.land,this.rng)
    this.mind=new Mind(this)
    this.harm=new Harm(this)
    this.herd=new Herd()
    this.animals=[]
    this.groups=[]
    this.awake=[]
    this.time=this.sorted=this.moved=this.tick=0
    this.asleep=true
    this.next=0
    this.night=0
    // Whoever drives looks out for them, see player-traffic.js.
    ;(player.herds??=[]).push(this)
    for(const {tribe,kinds,home,like} of settle(this.land,this.rng))this.found(tribe,kinds,home,like)
  }
  // A new group around its home.
  found(tribe,kinds,home,like=null){
    const {rng,land}=this,nature=NATURES[tribe]
    const g={tribe,nature,home,like,members:[],x:home.x,z:home.z,alive:kinds.length,state:'calm',task:'graze',till:20+rng()*60,spot:{x:home.x,z:home.z},pace:1,
      danger:{x:0,z:0},heading:0,until:0,used:0,cried:-9,why:'',own:false,next:rng()*.5,reach:Infinity,charge:0,burning:0,howl:8+rng()*60,sing:0,bold:undefined,chase:0,warned:0,
      tired:0,hand:rng()<.5?1:-1,near:Infinity,stepped:0,tidy:false}
    for(const entry of kinds){
      const [name,size=1]=entry.split(' '),p=placeNear(land,home.x,home.z,nature.spread,rng)??home,a=newAnimal(name,p.x,p.z,rng(),land.height(p.x,p.z))
      a.size*=size
      a.yaw=a.aim=a.goal=rng()*6.283-3.1416
      g.members.push(a)
      this.animals.push(a)
    }
    this.groups.push(g)
    return g
  }
  // One animal on its own, for pictures and tests.
  add(name,x,z,more){
    const a=Object.assign(newAnimal(name,x,z,more?.seed,this.land.height(x,z)),more)
    a.aim=a.goal=a.yaw
    this.animals.push(a)
    return a
  }
  // Nobody out here: the whole system rests.
  get far(){return this.player.eye.z>NATURE.bottom+SHOWN}
  step(dt){
    this.time+=dt
    if(this.staged)return
    if(this.far){if(!this.asleep)this.rest();return}
    if(this.time>=this.sorted)this.sort()
    if(!this.awake.length){this.elsewhere();return}
    this.asleep=false
    const {mind,bodies,time}=this
    this.tick++
    bodies.time=time
    mind.listen()
    for(let i=0;i<this.awake.length;i++){
      const g=this.awake[i],slow=g.near>HALF
      if(slow&&(this.tick+i)%3)continue
      if(time>=g.next)mind.think(g)
      const t=slow?dt*3:dt
      g.stepped=this.tick
      g.tired=g.state==='flee'?g.tired+t:Math.max(0,g.tired-t*.5)
      for(const a of g.members)if(a.dead)tumble(a,this.land,t);else bodies.step(a,g,t)
    }
    this.harm.step(dt)
    this.elsewhere()
  }
  rest(){
    this.asleep=true
    this.awake.length=0
  }
  // Which groups are near enough to live. Who fell long ago is replaced by another
  // animal as soon as nobody looks.
  sort(){
    const {eye}=this.player,{awake}=this
    this.sorted=this.time+SORT
    this.night=lighting(this.arena.look).night??0
    awake.length=0
    for(const g of this.groups){
      const d=Math.hypot(g.x-eye.x,g.z-eye.z)
      g.near=Math.max(0,d-g.nature.spread)
      if(g.near>=AWAKE)continue
      awake.push(g)
      if(!g.tidy)this.tidy(g)
    }
  }
  // The boulders came into the country after the animals. Who stands in one moves
  // as soon as the group wakes, when nobody is near enough to see it.
  tidy(g){
    const {land,rng}=this
    g.tidy=true
    for(const a of g.members)if(!a.dead&&!land.clear(a.x,a.z)){
      const p=placeNear(land,g.x,g.z,g.nature.spread,rng)
      if(p)Object.assign(a,{x:p.x,z:p.z,y:land.height(p.x,p.z),settled:0})
    }
  }
  // A group that nobody can see turns up at another place around its home.
  elsewhere(){
    if(this.time<this.moved)return
    this.moved=this.time+ELSEWHERE
    const g=this.groups[this.next=(this.next+1)%Math.max(1,this.groups.length)]
    if(!g||g.near<SHOWN+60)return
    const {land,rng}=this,to=placeNear(land,g.home.x,g.home.z,g.home.reach,rng,g.like)
    if(!to)return
    g.duel=null;g.x=to.x;g.z=to.z;g.spot=to;g.state='calm';g.task='graze';g.till=this.time+30+rng()*60;g.alive=g.members.length
    for(const a of g.members){
      const p=placeNear(land,to.x,to.z,g.nature.spread,rng)??to
      Object.assign(a,{x:p.x,z:p.z,y:land.height(p.x,p.z),yaw:rng()*6.283-3.1416,speed:0,want:0,mood:'graze',dead:false,rests:false,limp:0,pivot:0,lean:0,tilt:0,hover:0,vy:0,swing:0,busy:0,fear:0,rise:0,duel:null,lie:0,settled:0})
      a.aim=a.goal=a.yaw
    }
  }
  scare(p,reach,why='noise'){
    if(this.far)return
    for(const g of this.awake){
      const d=Math.hypot(g.x-p.x,g.z-p.z)
      if(d<reach+g.nature.spread&&g.alive)this.mind.scatter(g,p.x,p.z,7+5*this.rng(),why)
    }
  }
  near(x,z,r){
    let best=null,least=r*r
    for(const g of this.awake)for(const a of g.members){
      const d=(a.x-x)**2+(a.z-z)**2
      if(!a.dead&&d<least){least=d;best=a}
    }
    return best
  }
  room(car,fx,fz){return this.awake.length?this.harm.room(car,fx,fz):Infinity}
  event(kind,p,size,dir,obj){if(this.awake.length)this.harm.event(kind,p,size,dir,obj)}
  cry(kind,x,y,z,size,obj){this.arena.emit(kind,vec(x,y,z),size,null,obj)}
  // The bear strikes once and lets go.
  paw(a){this.harm.paw(a)}
  knock(a,vx,vy,vz){knock(a,vx,vy,vz)}
  draw(scene,view){
    if(this.far&&!this.staged){scene.beasts=null;return}
    const {herd}=this
    herd.begin(scene.close>20?2:scene.close>12?1:0)
    if(this.staged)for(const a of this.animals)this.show(scene,a,0)
    else for(const g of this.groups)if(g.near<SHOWN){
      const back=g.near>AWAKE?0:((g.near>HALF?3-(this.tick-g.stepped):1)-(view?.alpha??1))*STEP
      for(const a of g.members)this.show(scene,a,Math.max(0,back))
    }
    scene.beasts=herd.finish(this.ground)
  }
  show(scene,a,back){
    const {eye}=scene,dx=a.x-eye.x,dy=a.y+.6-eye.y,dz=a.z-eye.z,d2=dx*dx+dy*dy+dz*dz
    // Shadows of those behind the player still fall into the picture.
    if(d2<900||scene.visible(dx,dy,dz,2.4))this.herd.add(a,d2,back)
  }
  dispose(){
    this.player.herds=this.player.herds.filter(a=>a!==this)
    this.animals.length=this.groups.length=this.awake.length=0
    this.arena=this.player=null
  }
}
export function createWildlife(arena,player){
  return player&&arena.city?new Wildlife(arena,player):null
}
