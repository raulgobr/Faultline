import {PITCH,clamp,vec} from './common.js'
import {stretches} from './street-net.js'
import {onLand} from './world.js'

// The last half minute before the core goes up. Whoever is near runs, drivers turn
// round, police and army pull out, aircraft are sent away and the animals bolt. The
// work is spread over the seconds: every beat somebody else hears of it.
const BEAT=.15               // seconds
const ALL=430                // metres that are cleared
const ROAD=240,SHUT=55       // metres of streets that nobody turns into, and for how long
const HOME=260,BY=220        // metres from the core and from the player within which drivers turn round
const GONE=150               // metres from the player at which people simply get away
const WAYS=16                // directions in which a safe place is looked for
const CALLED=11              // seconds that a report of a fire keeps the engines there
const herds=['wildlife','livestock','birds','sealife']
const safe=vec()

// The street that comes closest to the core. A hose needs no more than that, the
// plant has pipes of its own, and no engine gets in between the domes.
export function kerbOf({x,z}){
  const kerb=vec(x,.4,z)
  let least=Infinity
  for(const {axis,line,low,high} of stretches){
    const across=line*PITCH,along=clamp(axis?x:z,low,high),d=Math.hypot((axis?along:across)-x,(axis?across:along)-z)
    if(d<least){least=d;kerb.set(axis?along:across,.4,axis?across:along)}
  }
  return kerb
}

export class Escape{
  constructor(reactor){
    this.reactor=reactor
    this.arena=reactor.arena
    this.wait=this.turn=0
    this.reach=0
    this.running=false
    this.safe=vec()
    this.known=false
    this.warn=a=>this.flee(a)
  }
  // The station asks for engines as if it were burning, and its own people leave.
  call(){
    const {arena,reactor}=this,{response}=arena
    const p=this.kerb??=kerbOf(reactor.p)
    response.fireSite=p.clone()
    response.urgent={life:1,p,until:arena.time+CALLED}
    response.fireReport=true
    response.alarm=Math.max(response.alarm??0,arena.time+CALLED)
  }
  empty(heat){
    this.reach=50+190*heat
    this.arena.crowd?.nearby?.(this.reactor.p,this.reach,this.warn)
  }
  // Those whom the player cannot see have a way out that nobody has to walk.
  flee(a){
    if(a.role!=='civilian'||a.indoor||a.dead||a.panic>4)return
    const {crowd,viewer}=this.arena
    crowd.alarm(a,this.reactor.p)
    if(viewer&&!(a.transient<Infinity)&&Math.hypot(a.p.x-viewer.x,a.p.z-viewer.z)>GONE)a.transient=crowd.time+3+14*(a.trait??.5)
  }

  begin(){
    const {arena}=this
    this.running=true
    this.wait=this.turn=0
    arena.airtraffic?.divert?.('reactor')
    arena.alarm?.shut?.(this.reactor.p,ROAD,SHUT)
    this.recall()
  }
  step(dt){
    if((this.wait-=dt)>0)return
    this.wait=BEAT
    const {arena,reactor:{p}}=this,turn=this.turn++%5
    if(turn===0){
      this.reach=ALL
      arena.crowd?.nearby?.(p,ALL,this.warn)
    }else if(turn===1)this.drivers()
    else if(turn===2)this.recall()
    else if(turn===3)for(const key of herds)arena[key]?.scare?.(p,ALL)
    else this.way()
  }
  drivers(){
    const {arena,reactor:{p}}=this,{alarm,cars,viewer}=arena
    if(!alarm?.startle)return
    for(let i=0;i<cars.length;i++){
      const car=cars[i]
      if(car.active||!car.speed||car.abandoned||car.nerve)continue
      const d=Math.hypot(car.p.x-p.x,car.p.z-p.z)
      if(d<HOME||d<ALL&&viewer&&Math.hypot(car.p.x-viewer.x,car.p.z-viewer.z)<BY)alarm.startle(car,p,d/ALL*.4,d)
    }
  }
  // Nobody waits for the order twice.
  recall(){
    const {arena,reactor:{p}}=this,{response}=arena
    for(const u of response?.units??[]){
      if(u.hp<=0||u.leaving||u.failing||u.aboard||Math.hypot(u.p.x-p.x,u.p.z-p.z)>ALL*1.3)continue
      if(u.kind==='helicopter'){response.depart(u);continue}
      u.leaving=true
      u.fired=0
      if(u.kind==='fighter')u.phase='home'
      else u.recalled=true
    }
  }
  // The nearest dry place outside the circle, for the mark on the screen.
  way(){
    const {reactor}=this,{p}=reactor,eye=reactor.player?.eye,r=reactor.reach+12
    this.known=false
    if(!eye||reactor.distance(eye)>=reactor.reach)return
    let best=Infinity
    const home=Math.atan2(eye.x-p.x,eye.z-p.z)
    for(let i=0;i<WAYS;i++){
      const a=home+i*Math.PI*2/WAYS
      safe.set(p.x+Math.sin(a)*r,4,p.z+Math.cos(a)*r)
      const d=Math.hypot(safe.x-eye.x,safe.z-eye.z)+(onLand(safe.x,safe.z)?0:160)
      if(d<best){best=d;this.safe.copy(safe);this.known=true}
    }
  }
  marks(add){if(this.known)add(this.safe,'Safe distance','good')}
  end(){
    this.running=this.known=false
  }
}
