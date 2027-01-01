import {clamp,vec} from '../common.js'
import {blame} from '../score.js'
import {gapTo,strike} from '../steelwork-damage.js'
import {COOLER,Foam} from './cargo-foam.js'
import {GONE,Works} from './refinery-fire.js'
import {vesselsOf} from './refinery-vessels.js'
import {FARM} from './cargo-plan.js'

// The fuel farm of the large airport. Its tanks go up one after another like those at
// Cinder Point. What was in them runs over the wall and north, burning, to the apron:
// whatever stands on its way catches fire, and the planes there carry fuel of their own.
const HOME={name:'fuelfarm',area:'cargo',title:'FUEL FARM',alarm:'Fire at the fuel farm',holds:p=>p.x<-380&&p.x>-780&&p.z>740&&p.z<960}
const APRON=742                  // the fuel stops at the gates of the halls
const SPEED=[2.6,4.4],STEP=6.4   // metres a second, and between two pools
const BURNS=[26,38]              // seconds that one pool burns
const MOST=4                     // streams at a time
const LICK=.34,REACH=7.5         // of the strength of a tank that one pool takes, and how far
const WINGS=40,SCORCH=20          // metres from the middle of a plane to its ends, damage that wakes it
const DIES=16,DOSE=.9             // a pool under foam has seconds left, and each dose takes one
const OPEN={state:GONE,near:[]}   // burns on the ground, see refinery-effects.js
const point=vec(),away=vec()

export function createFuelFarm(arena){
  if(!arena.structures?.list||!arena.city.areas?.some(a=>a.id==='cargo'))return null
  const vessels=vesselsOf(arena.structures.list,'cargo')
  return vessels.length?new FuelFarm(arena,vessels):null
}

export class FuelFarm extends Works{
  constructor(arena,vessels){
    super(arena,vessels,HOME)
    this.streams=[]
    this.last=0
    this.foam=new Foam(arena,this)
  }
  step(){
    super.step()
    if(this.alight.length||this.foam.flows)this.foam.step(this.arena.time)
    if(this.streams.length)this.run()
  }
  heat(v,amount,unpaid){super.heat(v,this.foam.flows?amount*COOLER:amount,unpaid)}
  // Foam from a tender of the fire brigade, with the player at its wheel or without him:
  // pools go out, and the fuel does not run on through them.
  douse(at,r){
    const now=this.arena.time
    for(const pool of this.pools)if(pool.until<Infinity&&Math.hypot(pool.p.x-at.x,pool.p.z-at.z)<r+pool.r*.7)pool.until=Math.max(now,Math.min(pool.until,now+DIES)-DOSE)
    for(const s of this.streams)if(Math.hypot(s.x-at.x,s.z-at.z)<r+4)s.speed-=DOSE
  }
  goUp(v,now){
    super.goUp(v,now)
    if(this.streams.length>=MOST)return
    const {arena}=this,first=!this.streams.length
    this.last=first?now:this.last
    // To the middle of the field, where the lanes meet.
    this.streams.push({x:v.p.x+arena.range(-7,7),z:FARM.z-FARM.gap/2-15,way:0,speed:arena.range(...SPEED),bend:arena.range(-.5,.5),phase:arena.range(0,6),unpaid:v.unpaid})
    if(first)arena.emit('notice',v.p,1,null,{text:'Burning fuel leaks out',sub:'It runs to the planes and lights what it meets',tone:'warn'})
  }
  // A few metres a second, in bends. Every few metres it leaves a pool that burns on.
  run(){
    const {arena}=this,now=arena.time,dt=Math.min(.1,now-this.last)
    this.last=now
    let n=0
    for(const s of this.streams){
      const far=s.speed*dt
      s.way+=far
      s.z-=far
      s.x+=far*(s.bend+Math.sin(s.way*.09+s.phase)*.6)
      s.speed*=1-.012*dt
      if(s.way>=(s.next??=0)){
        s.next=s.way+STEP
        this.wet(s,now)
      }
      if(s.z>APRON&&s.speed>.3&&!this.stopped(s))this.streams[n++]=s
    }
    this.streams.length=n
  }
  // A crater swallows it.
  stopped(s){return (this.arena.craters?.heightAt(s.x,s.z)??0)<-.8}
  wet(s,now){
    const {arena}=this,r=arena.range(2.6,4.2),p=vec(s.x,.3,s.z)
    this.pools.push({p,r,power:.72,since:now,until:now+arena.range(...BURNS),vessel:OPEN})
    blame(arena,s.unpaid,()=>{
      arena.emit('fire',p.clone(),r*.5)
      arena.emit('ignite',p.clone(),r)
      this.lick(p,r)
    })
  }
  // Vehicles catch fire, and the tanks in the wings of whatever plane stands there.
  lick(p,r){
    const {arena}=this
    for(const car of arena.cars)if(!car.wrecked&&car.body&&Math.hypot(car.p.x-p.x,car.p.z-p.z)<r+car.s.x*.5+1)arena.ignite(car,arena.range(1.2,3))
    for(const s of arena.structures.near(p,r+REACH))for(const m of s.members){
      if(!m.fuel||!m.standing||m.doomed)continue
      const gap=gapTo(m,p,point)
      if(gap>REACH)continue
      away.copy(point).sub(p).setY(.2).normalize()
      strike(arena.structures,m,m.maxHp*LICK*clamp(1.3-gap/REACH,.3,1),point.clone(),away.clone(),away.clone().negate())
    }
    // A plane of the traffic that stands over it becomes such a structure first.
    const air=arena.airtraffic
    for(const plane of air?.near(p,r+REACH+WINGS)??[])if(air.damage.gap(plane,p)<REACH)air.damage.harm(plane,SCORCH,p.clone(),null)
  }
  hud(){return this.streams.length&&!this.alight.length?{id:this.name,title:HOME.title,text:'Burning fuel runs to the apron',bar:this.gone/this.vessels.length,tone:'bad'}:super.hud()}
  dispose(){
    this.streams.length=0
    super.dispose()
  }
}
