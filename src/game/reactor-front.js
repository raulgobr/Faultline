import {PITCH,clamp,vec} from './common.js'
import {AREAS,WATER,landAt,onLand} from './world.js'
import {blame} from './score.js'
import {bridgeBlast} from './bridge-damage.js'
import {boatBlast} from './boat-damage.js'
import {nearMiss} from './crowd-blast.js'
import {batter,burst,raze,standing} from './reactor-houses.js'
import {hurl,middleOf,outward,sweep,tip,wipe} from './reactor-things.js'
import {Bowl} from './reactor-bowl.js'
import {Blow} from './reactor-blow.js'
import {Surge} from './reactor-surge.js'

// The shock wave. All that it can reach is written down during the countdown, sorted
// by the distance from the core. Then every step works off what the wave has passed,
// for a few milliseconds and no longer. What is left waits for the next step: behind
// the wave everything lies in dust.
const RAZED=200                  // metres, inside nothing stays. All the rest of Dynamo Flats goes with it
const FLATS=AREAS.find(a=>a.id==='power')
const EDGE=FLATS.bottom*PITCH-6  // its last street is the first one of the Lantern Quarter
const HURT=450                   // metres up to which houses are torn
const FAR=720
const BLACK=210,SCORCHED=400,TILE=32  // metres of burnt ground, and the side of one piece of it
const COAL=1.2                   // heat at which nothing is left of what the ground was
const BUDGET=3.5                 // milliseconds of one step
const REST=3                     // steps from one house to the next
const TOWERS=26                  // houses far outside that lose their windows
const FIRES=16                   // places that burn afterwards
const DEADLY=[.96,.34]           // odds of people on razed ground, and at the rim of it
const MET=260                    // metres from the player within which people far outside notice
const CROWDED=150                // bodies in motion from which on the wave throws no more, but carries off
const CORNERS=[[.5,.5],[0,0],[1,0],[0,1],[1,1]]
const WAVES=[60,130,210,300,390,480,570,650]  // metres at which water is thrown up
const clock=()=>performance.now()
const at=vec(),way=vec()
const near=(a,b)=>a.d-b.d

export class Front{
  constructor(reactor){
    this.reactor=reactor
    this.arena=reactor.arena
    this.p=reactor.p.clone()
    this.unpaid=reactor.unpaid
    this.houses=[];this.steel=[];this.things=[];this.cars=[];this.soil=[]
    this.queues=[]
    this.stage=0
    this.turn=this.pause=0
    this.falls=this.flying=this.heaps=this.tipped=this.thrown=this.laid=this.burning=this.pushed=this.shells=0
    this.passed=0
    this.late=0                  // metres that the work is behind the wave, for the tests
    this.hit=a=>this.person(a)
    this.met=new Set()
  }
  far(o){return Math.hypot(o.x-this.p.x,o.z-this.p.z)}
  // Houses and structures know where they belong. Cars and lamps do not.
  razes(o,d){
    if(d<RAZED||o.area==='power')return true
    const {p}=o,{land}=FLATS
    return !!p&&!o.members&&p.x>land.left&&p.x<land.right&&p.z>land.top&&p.z<EDGE
  }
  force(d){return clamp((HURT-d)/(HURT-RAZED),0,1)}
  close(p,reach){
    const eye=this.arena.viewer
    return !!eye&&Math.hypot(p.x-eye.x,p.z-eye.z)<reach
  }
  get full(){return this.reactor.rest?.awake>=CROWDED}

  // --- the list -----------------------------------------------------------------
  // One kind of thing in each step of the countdown.
  prepare(){
    const {arena}=this
    if(this.stage===0)for(const b of arena.city.towers){
      const d=Math.max(0,this.far(b)-Math.min(b.w,b.d)*.5)
      if(d<FAR&&b.rows.length)this.houses.push({d,o:b})
    }
    if(this.stage===1)for(const s of arena.structures.list){
      const d=this.far(middleOf(s,at))
      if(d<FAR)this.steel.push({d,o:s})
    }
    if(this.stage===2)for(const o of arena.objects){
      if(o.vehicle||o.military||o.rubble||o.active||!o.p)continue
      const d=this.far(o.p)
      if(d<FAR)this.things.push({d,o})
    }
    if(this.stage===3)this.patches()
    if(this.stage===4){this.houses.sort(near);this.steel.sort(near)}
    if(this.stage===5){this.things.sort(near);this.soil.sort(near)}
    if(this.stage===6&&!(this.surge??=new Surge(arena,this.p)).survey())return
    this.stage++
  }
  // Burnt ground in squares: a closed black field around the core that breaks up into
  // streaks towards the rim. The trees are felled by the forest, see forest-harm.js.
  patches(){
    const {p}=this
    for(let x=Math.floor((p.x-SCORCHED)/TILE)*TILE;x<p.x+SCORCHED;x+=TILE)
      for(let z=Math.floor((p.z-SCORCHED)/TILE)*TILE;z<p.z+SCORCHED;z+=TILE){
        const d=Math.hypot(x+TILE/2-p.x,z+TILE/2-p.z)
        if(d<SCORCHED+TILE*.7&&CORNERS.some(([u,v])=>onLand(x+u*TILE,z+v*TILE)))this.soil.push({d:Math.max(0,d-TILE*.7),o:[x,z]})
      }
    this.heat=(x,z)=>{
      const dx=x-p.x,dz=z-p.z,d=Math.sqrt(dx*dx+dz*dz),a=Math.atan2(dz,dx)
      const streak=.5*Math.sin(a*19+2.6*Math.sin(a*6+1))+.32*Math.sin(a*53+d*.011)+.36*Math.sin(x*.093+1.7*Math.sin(z*.041))*Math.sin(z*.117-x*.038)
      return clamp(1-(d-BLACK)/(SCORCHED-BLACK)+streak*clamp((d-90)/170,0,.62),0,COAL)*clamp((SCORCHED-d)/50,0,1)
    }
  }
  char([x,z]){this.arena.fx?.history?.char(x,z,x+TILE,z+TILE,this.heat)}
  begin(){
    const {arena,reactor}=this
    while(this.stage<7)this.prepare()
    for(const car of arena.cars){
      const d=this.far(car.p)
      if(d<FAR)this.cars.push({d,o:car})
    }
    this.cars.sort(near)
    this.pick()
    this.chain=arena.score.beginChain(this.unpaid)
    const queue=(list,most,work,rest=1)=>({list,most,work,rest,at:0})
    this.queues=[
      queue(this.cars,5,(o,d)=>hurl(this,o,this.force(d),this.razes(o,d))),
      queue(this.houses,1,(b,d)=>this.house(b,d),REST),
      queue(this.steel,1,(s,d)=>this.frame(s,d),2),
      queue(this.things,10,(o,d)=>sweep(this,o,this.force(d),this.razes(o,d))),
      queue(this.soil,3,o=>this.char(o))]
    // Their fall is over before it begins, see power-collapse.js.
    for(const shell of [...arena.plant?.shells??[],...arena.plant?.domes??[]])shell.standing=false
    this.bowl=new Bowl(arena,this.p)
    this.blow=new Blow(reactor)
    arena.crowd?.sleep.vacate(this.p,HURT)
  }
  // Only some of the towers across the water get new windows: those that the player
  // looks at, and the nearest.
  pick(){
    const {viewer}=this.arena,outside=this.houses.filter(h=>h.d>=HURT)
    if(outside.length<=TOWERS)return
    const worth=h=>h.d+(viewer?.7*Math.hypot(h.o.x-viewer.x,h.o.z-viewer.z):0)
    const kept=new Set(outside.sort((a,b)=>worth(a)-worth(b)).slice(0,TOWERS))
    this.houses=this.houses.filter(h=>h.d<HURT||kept.has(h))
  }

  // --- its way out ----------------------------------------------------------------
  // False once everything is done.
  step(dt){
    const {arena,reactor}=this
    return blame(arena,true,()=>{
      const from=clock(),{front}=reactor,{queues}=this
      this.blow.step(dt,front)
      this.bowl.step(front)
      if(this.turn%3===0)this.living(front)
      this.water(front)
      this.turn++
      let left=0
      for(let n=0;n<queues.length;n++){
        const q=queues[(this.turn+n)%queues.length],{list}=q
        let most=this.turn%q.rest?0:q.most
        while(q.at<list.length&&list[q.at].d<=front&&most-->0&&clock()-from<BUDGET){
          const {o,d}=list[q.at++]
          q.work(o,d)
        }
        if(q.at<list.length){
          left++
          this.late=Math.max(this.late,Math.min(front,FAR)-list[q.at].d)
        }
      }
      return left>0||front<FAR||!this.bowl.done||!this.blow.done
    })
  }
  house(b,d){
    if(!standing(b))return
    const {arena,p}=this
    if(this.razes(b,d))raze(this,b)
    else if(d<HURT){
      batter(this,b,this.force(d))
      if(this.fires(FIRES*.5)&&arena.random()<.5)arena.blaze?.ignite?.(b,at.set(b.x,b.base+Math.min(b.top-b.base,6),b.z).clone(),1)
    }else{
      if(burst(arena,b,p,.9-.6*(d-HURT)/(FAR-HURT))&&this.close(b,230))
        arena.emit('shatter',at.set(b.x,Math.min(b.top*.6,30),b.z).clone(),5,outward(p,b,way).clone().negate(),{glazing:1,brick:false})
    }
  }
  fires(most){return (this.lit=(this.lit??0)+1)<=most}
  frame(s,d){
    const {arena}=this
    if(s.def.role==='pylon'&&d>HURT)return
    if(this.razes(s,d))wipe(this,s)
    else if(d<HURT){
      const force=this.force(d)
      if(arena.random()<force*.7||!tip(this,s)&&arena.random()<force)wipe(this,s,18)
    }else if(s.height>9&&arena.random()<.16)tip(this,s)
  }

  // --- the living -------------------------------------------------------------------
  // Everybody whom the wave has passed since the last look.
  living(front){
    const {arena,p}=this,{crowd,response}=arena,from=this.passed
    this.passed=Math.min(front,FAR)
    if(this.passed<=from)return
    crowd?.nearby?.(p,this.passed,this.hit)
    for(const u of [...response?.units??[]])if(u.hp>0&&!u.aboard&&!this.met.has(u)){
      const d=this.far(u.p)
      if(d>front)continue
      this.met.add(u)
      outward(p,u.p,way)
      if(u.kind==='helicopter'){
        if(d<FAR*.8&&!u.failing)response.loseControl(u,way.clone())
      }else if(d<HURT&&u.kind!=='fighter')response.damage(u,u.p.clone(),d<RAZED?Infinity:220*this.force(d)+18,way.clone())
    }
    this.planes(front)
  }
  // Airliners within half of its reach come down, the others lose an engine.
  planes(front){
    const {airtraffic}=this.arena
    for(const plane of [...airtraffic?.planes??[]]){
      const d=this.far(plane.p)
      if(d>front||d>FAR||this.met.has(plane))continue
      this.met.add(plane)
      airtraffic.damage.harm(plane,airtraffic.full(plane)*1.9*(1-d/FAR),this.p.clone(),outward(this.p,plane.p,way).clone())
    }
  }
  person(a){
    if(a.dead||this.met.has(a))return
    const {arena,p}=this,d=this.far(a.p)
    if(d>this.passed)return
    this.met.add(a)
    if(d>HURT&&!this.close(a.p,MET))return
    outward(p,a.p,way)
    if(d<HURT&&arena.random()<(d<RAZED?DEADLY[0]:DEADLY[1]*this.force(d))&&!(a.indoor&&d>RAZED)){
      arena.crowd.kill(a,way.clone().setY(.35).normalize(),4+7*this.force(d))
      return
    }
    // The rest is swept off its feet, the farther away the more gently.
    nearMiss(arena.crowd,a,p,way.clone(),clamp((d-RAZED)/(FAR-RAZED),.05,.98))
  }
  // Water is thrown up where the wave runs over it, and boats and bridges are struck.
  water(front){
    const {arena,p}=this
    while(this.splashed<WAVES.length&&WAVES[this.splashed]<=front){
      const r=WAVES[this.splashed++],n=4+Math.round(r/110),turn=arena.range(0,6.28)
      for(let i=0;i<n;i++){
        const a=turn+i/n*Math.PI*2
        at.set(p.x+Math.sin(a)*r,WATER,p.z+Math.cos(a)*r)
        if(!onLand(at.x,at.z))arena.emit('splash',at.clone(),clamp(15-r*.013,5,14))
      }
      this.rock(r)
      this.burn(r)
    }
  }
  splashed=0
  rock(r){
    const {arena,p}=this,force=clamp(1-r/FAR,.06,1)
    for(const boat of [...arena.boats??[],...arena.landings??[]]){
      const d=this.far(boat.p)
      if(!boat.afloat||d>r||this.met.has(boat))continue
      this.met.add(boat)
      outward(p,boat.p,way)
      if(d<HURT)boatBlast(arena,at.copy(boat.p).addScaledVector(way,-(boat.s?.z??6)*.5-2).clone(),5+9*force)
      if(boat.spin){boat.spin.x+=way.z*force*.9;boat.spin.z-=way.x*force*.9}
      if(boat.push)boat.push.addScaledVector(way,7*force)
    }
    for(const b of arena.bridges??[])if(b.origin&&!this.met.has(b)){
      const u=b.deck?.reduce((best,c)=>this.far(c.p)<this.far(best.p)?c:best)
      if(!u||this.far(u.p)>Math.min(r,HURT))continue
      this.met.add(b)
      bridgeBlast(arena,u.p.clone(),9+7*force)
    }
  }
  // Flames in the ruins. The woods on the far shores are lit by the flash itself, see
  // wildfire-causes.js.
  burn(r){
    const {arena,p}=this
    for(let i=0;i<3;i++){
      const a=arena.range(0,6.28)
      at.set(p.x+Math.sin(a)*r,0,p.z+Math.cos(a)*r)
      const land=landAt(at.x,at.z)
      if(land&&!land.natural&&r<HURT&&this.fires(FIRES))arena.emit('fire',at.setY(.4).clone(),arena.range(2.4,4.6))
    }
  }
  dispose(){
    this.queues.length=this.houses.length=this.steel.length=this.things.length=this.cars.length=this.soil.length=0
    this.met.clear()
    this.bowl?.dispose()
    this.blow?.dispose()
    this.arena=this.reactor=this.bowl=this.blow=null
  }
}
