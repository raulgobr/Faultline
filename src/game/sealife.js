import {vec} from './common.js'
import {Raft,GONE} from './sealife-fowl.js'
import {Pod,FAR} from './sealife-dolphins.js'
import {Fish} from './sealife-fish.js'
import {Drift} from './sealife-drift.js'
import {Whale} from './sealife-whale.js'
import {Seals} from './sealife-seals.js'
import {drawSealife} from './sealife-view.js'
import {openWater,places,surfaceAt} from './sealife-waters.js'
import {watch} from './sealife-fright.js'

// Dolphins and fish in the bay, ducks and swans on the lakes and along the shores, a
// whale far out, and seals on the beach at the pier.
// A system of systems.js: arena.sealife. Only who lives near the player exists.
//   scare(p,reach)   for everybody who makes a noise that is no event
//   pods             who can be heard, see audio-animals.js
//   wakes            what the water shows of them, see src/render/materials/sealife.js
const LOOK=.4                         // seconds between two looks at who is near
const WAKES=16
const near={duck:165,swan:245},BEHIND=45
const CALM=70                         // seconds until somebody who has left comes back
// Metres in which a noise is heard. The second number goes with its size.
const noises={blast:[95,6],impact:[30,4],meteor:[240,0],petrolBlast:[250,0],gasBurst:[130,5],tankRupture:[250,0],chargeBlow:[170,0],quarryBlast:[220,0],
  collapse:[150,1],slabLand:[40,2],steelBreak:[70,1],bossStep:[80,0],bossFall:[250,0],shoot:[58,0],auto:[62,0],rifle:[62,0],shotgun:[85,0],tankShot:[130,0],cannon:[110,0],
  rocketFire:[85,0],missileLaunch:[90,0],sonicBoom:[350,0],planeCrash:[320,0],quakeStart:[900,0],lightning:[150,0],treeFall:[35,0],trainHorn:[45,0],horn:[32,2],
  damCrack:[200,0],damBreak:[500,0],waterDrop:[60,0],cableSnap:[90,0]}
// What a blast is to an animal, in metres of the blast.
const blasts={blast:1,petrolBlast:16,gasBurst:7,chargeBlow:8,planeCrash:22}
const HEAVY=4.4                       // metres of a splash that is a blast in the water
const DEAD=1100,HUSH=240              // of the reactor: metres without life, seconds

export class Sealife{
  constructor(arena,player){
    Object.assign(this,{name:'sealife',arena,player,time:0,due:0,turn:0,places:places(),rafts:[],pods:[],drawn:0})
    this.pod=new Pod(this)
    this.fish=new Fish(this)
    this.drift=new Drift(this)
    this.whale=new Whale(this)
    this.seals=new Seals(this)
    this.wakes={paddles:new Float32Array(WAKES*4),hulls:new Float32Array(WAKES*2),count:0,shoal:new Float32Array(4)}
    this.heard='';this.heardAt=-9
  }
  get eye(){return this.player?.eye??this.arena.viewer}
  get awake(){return this.rafts.length>0||this.pod.state!==FAR||this.whale.alive||this.seals.alive}
  beyond(x,z,far){const {eye}=this;return !eye||(x-eye.x)**2+(z-eye.z)**2>far*far}
  splash(x,z,level,size){
    if(!this.beyond(x,z,200))this.arena.emit?.('splash',vec(x,level,z),size)
  }

  step(dt){
    const {eye,rafts}=this
    if(!eye)return
    this.time+=dt
    if((this.due-=dt)<=0){this.due=LOOK;this.look(eye)}
    for(let i=0;i<rafts.length;i++)rafts[i].step(dt)
    this.pod.step(dt,eye)
    this.fish.step(dt,eye)
    this.drift.step(dt)
    this.whale.step(dt,eye)
    this.seals.step(dt,eye)
  }
  // Who is near, and who comes too close to them.
  look(eye){
    const {rafts,pods}=this
    for(const home of this.places){
      if(home.fresh&&this.arena[home.fresh]?.broken)home.shut=true
      if(home.raft||home.shut)continue
      const d=near[home.crew.kind]
      if((home.x-eye.x)**2+(home.z-eye.z)**2<d*d&&this.time>=home.quiet&&this.settle(home))rafts.push(home.raft)
    }
    for(let i=rafts.length-1;i>=0;i--){
      const raft=rafts[i]
      if(!raft.left)this.retire(raft,CALM+60*this.arena.random())
      else if(!raft.aloft&&this.beyond(raft.x,raft.z,near[raft.kind]+BEHIND))this.retire(raft,0)
      else watch(this,raft,eye)
    }
    pods.length=0
    for(const raft of rafts)pods.push(raft)
    if(this.pod.state!==FAR)pods.push(this.pod)
    if(this.seals.alive&&this.seals.members.some(m=>!m.dead))pods.push(this.seals)
  }
  // Nobody sees them come: a place in front of the player fills only from afar.
  settle(home){
    if(!openWater(home.x,home.z,4))return false
    if(this.time>3&&home.quiet>0&&!this.beyond(home.x,home.z,45))return false
    home.raft=home.kept??=new Raft(this,home)
    home.raft.wake()
    return true
  }
  retire(raft,seconds){
    raft.alive=false
    raft.home.raft=null
    raft.home.quiet=this.time+seconds
    this.rafts.splice(this.rafts.indexOf(raft),1)
  }

  scare(p,reach=60){return this.alarm(p.x,p.z,reach)}
  alarm(x,z,reach){
    const {rafts,pod}=this
    let many=0
    for(let i=0;i<rafts.length;i++){
      const raft=rafts[i]
      if(hypot(raft.x-x,raft.z-z)<reach)many+=this.startle(raft,x,z)
    }
    // Water carries a noise further than air.
    if(pod.state!==FAR&&hypot(pod.x-x,pod.z-z)<reach*1.25)many+=pod.scare(x,z)
    return many+this.seals.scare(x,z,reach)+(reach>90?this.whale.scare(x,z):0)
  }
  startle(raft,x,z,far=false){
    const up=raft.rise(x,z,far)
    if(up)this.arena.emit?.('birdsRise',vec(raft.members[0].x,raft.level+1,raft.members[0].z),up,null,raft)
    return up
  }
  event(kind,p,size=1){
    if(!p||!this.awake&&kind!=='splash'&&!blasts[kind]&&kind!=='reactorBlast')return
    if(kind==='splash'){
      // Their own splashes are small.
      if(size>=HEAVY)this.burst(p,size*.9,true)
      return
    }
    if(kind==='reactorBlast')return this.hush(p)
    if(blasts[kind])this.burst(p,blasts[kind]*(kind==='blast'?size:1),false)
    const n=noises[kind]
    // A burst of fire is one noise.
    if(!n||kind===this.heard&&this.time-this.heardAt<.25)return
    this.heard=kind;this.heardAt=this.time
    this.alarm(p.x,p.z,n[0]+n[1]*min(40,size||0))
  }
  // Who is within r metres of it does not live on. The fish come up later.
  burst(p,r,wet){
    const {rafts,pod,drift}=this
    for(let i=0;i<rafts.length;i++){
      const raft=rafts[i]
      if(hypot(raft.x-p.x,raft.z-p.z)>r+60)continue
      for(const m of raft.members)if(m.state!==GONE&&hypot(m.x-p.x,m.y-p.y,m.z-p.z)<r*.85){
        raft.lose(m)
        drift.add(m.rest,m.x,m.y,m.z,this.thrown(m,p))
      }
    }
    if(pod.state!==FAR)for(let i=0;i<pod.count;i++){
      const m=pod.members[i]
      if(m.dead||hypot(m.x-p.x,m.y-p.y,m.z-p.z)>r*.6)continue
      pod.lose(m)
      drift.add('dolphin',m.x,m.y,m.z,this.thrown(m,p,.3))
    }
    if(this.seals.alive)for(const m of this.seals.members)if(!m.dead&&hypot(m.x-p.x,m.y-p.y,m.z-p.z)<r*.6){
      m.dead=true
      drift.add('seal',m.x-3,m.y+.4,m.z,this.thrown(m,p,.5))
    }
    if(!openWater(p.x,p.z,.5)||this.beyond(p.x,p.z,220))return
    const level=surfaceAt(this.arena,p.x,p.z)
    if(wet||p.y-level<r*.4)this.fish.stun(p.x,p.z,r)
    if(wet)this.alarm(p.x,p.z,45+r*9)
  }
  thrown(m,p,share=1){
    const d=hypot(m.x-p.x,m.z-p.z)||1,v=3.2*share
    return {size:m.size,one:m.one,yaw:m.yaw,shade:m.shade,vx:(m.x-p.x)/d*v,vz:(m.z-p.z)/d*v,vy:2.4*share}
  }
  // The reactor: nobody near it lives, and for minutes there is nobody anywhere.
  hush(p){
    for(const raft of this.rafts.slice()){
      if(hypot(raft.x-p.x,raft.z-p.z)<DEAD)this.retire(raft,1e9)
      else this.startle(raft,p.x,p.z,true)
    }
    for(const home of this.places)home.quiet=Math.max(home.quiet,this.time+(hypot(home.x-p.x,home.z-p.z)<DEAD?1e9:HUSH))
    this.pod.leave(HUSH*2)
    this.whale.leave(HUSH*2)
    this.seals.scare(p.x,p.z,1e9)
  }
  draw(scene,view){this.drawn=drawSealife(this,scene,view)}
  dispose(){
    for(const raft of this.rafts.slice())this.retire(raft,0)
    this.pod.leave(0)
    this.whale.leave(0)
    this.drift.clear()
    this.pods.length=0
  }
}
const {min,hypot}=Math
export function createSealife(arena,player){return new Sealife(arena,player)}
