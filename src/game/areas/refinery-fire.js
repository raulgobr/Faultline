import {UP,vec} from '../common.js'
import {blame} from '../score.js'
import {REACH,fittings,vesselsOf} from './refinery-vessels.js'
import {leaveRuin,tearOpen} from './refinery-burst.js'

// The fire at Cinder Point. Every vessel that holds oil or gas is cold, burns,
// boils over or is gone. One that breaks burns for a few seconds and then goes
// up. Its heat reaches the vessels around it, the near ones first, and so the
// fire walks through the tank farm. All of them wait in one line: between two
// explosions there is always time to look, to run, and for the solver to rest.
export const COLD=0,BURNING=1,BOILING=2,GONE=3
export const PAUSE=[1.05,2.3]    // seconds between two explosions
export const MOST=7              // vessels that burn at a time and are not gone yet
const FUSE=[1.7,4.4],HIT=[.5,1.2] // seconds from the first flame to the boiling, after heat or after a hit
const BOIL=[1,1.5]
const POOL=58                    // seconds that the floor of a bund burns on
const LOOK=.2                    // seconds between two looks at the vessels
const BRAND=[42,120],LUCK=.36    // a burning scrap flies this far, and how often one does
const centre=vec(),weigh=pool=>pool.r*pool.power+pool.since*.35
// The same chain burns in every place that holds fuel, see cargo-fire.js for the airport.
const HOME={name:'refinery',area:'refinery',title:'CINDER POINT',alarm:'FIRE AT CINDER POINT',holds:p=>p.x<-400&&p.z>150&&p.z<560}

export function createRefinery(arena){
  if(!arena.structures?.list||!arena.city.areas?.some(a=>a.id==='refinery'))return null
  const vessels=vesselsOf(arena.structures.list)
  return vessels.length?new Works(arena,vessels):null
}

export class Works{
  constructor(arena,vessels,home=HOME){
    this.name=home.name
    this.home=home
    this.arena=arena
    this.vessels=vessels
    this.alight=[]                 // vessels that burn or boil
    this.pools=[]                  // fires that are drawn, see refinery-effects.js
    this.columns=[null,null,null]  // the three of them that send up the black smoke
    this.brands=[]
    this.jobs=[]                   // the rest of an explosion, one piece a step
    this.next=0                    // when the next one may go up
    this.look=0
    this.gone=0
    this.of=new Map(vessels.flatMap(v=>v.shell.map(m=>[m,v])))
    this.clock={flare:0,halo:0,wisp:0,steam:0,vent:0,flame:0,cloud:0,puff:0}   // of refinery-effects.js
    Object.assign(this,fittings(arena.structures.list,home.area))
  }
  step(){
    const {arena}=this,now=arena.time
    if(this.jobs.length)this.jobs.shift()()
    if(now>=this.look){
      this.look=now+LOOK
      this.watch()
      if(this.alight.length)this.follow()
      if(this.pools.length)this.warm()
      if(this.brands.length)this.land(now)
    }
    if(this.alight.length)this.burn(now)
  }
  // Whether a point lies within the works.
  holds(p){return this.home.holds(p)}
  // The structures say when a member breaks. Whatever they miss is seen here.
  event(kind,p,size,dir,obj){
    if(kind==='steelBreak'&&obj&&this.of.has(obj))this.breach(this.of.get(obj))
    else if(kind==='ignite'&&p)this.touch(p,size)
  }
  watch(){
    for(const v of this.vessels){
      if(v.state!==COLD)continue
      let whole=true
      for(let i=0;i<v.shell.length&&whole;i++)whole=v.shell[i].standing
      if(!whole)this.breach(v)
    }
  }
  // A sphere without its legs rolls away, and its fire goes with it.
  follow(){
    for(const v of this.alight){
      const w=v.kind==='oil'?null:v.m.wreck
      if(!w?.body)continue
      v.fire.copy(w.p)
      v.p.set(w.p.x,v.p.y,w.p.z)
    }
  }
  breach(v){
    if(v.state===COLD)this.light(v,HIT)
  }
  // Something burns beside a vessel.
  touch(p,size){
    for(const v of this.vessels)if(v.state===COLD&&Math.hypot(p.x-v.p.x,p.z-v.p.z)<v.r+2+size*.5&&p.y<v.top+3)this.heat(v,.5,!!this.arena.unpaid)
  }
  light(v,fuse,unpaid=!!this.arena.unpaid){
    const {arena}=this,now=arena.time
    if(!this.alight.length&&!this.pools.length)arena.emit('notice',v.p,1,null,{text:this.home.alarm,sub:'It spreads from tank to tank',tone:'bad'})
    Object.assign(v,{state:BURNING,since:now,due:now+arena.range(...fuse),unpaid})
    this.alight.push(v)
    v.pool={p:v.fire,r:v.r*.62,power:.5,since:now,until:Infinity,vessel:v}
    this.pools.push(v.pool)
    arena.emit('blazeRoar',v.fire.clone(),v.r,UP,v)
  }
  heat(v,amount,unpaid){
    if(v.state!==COLD)return
    v.heat+=amount
    if(v.heat>=1&&this.alight.length<MOST)this.light(v,FUSE,unpaid)
  }
  // Heat of everything that burns goes to its neighbours.
  warm(){
    const now=this.arena.time
    let n=0
    for(const pool of this.pools){
      if(now>pool.until)continue
      this.pools[n++]=pool
      const v=pool.vessel
      if(v)for(const {to,rate} of v.near)if(to.state===COLD)this.heat(to,rate*pool.power*LOOK,v.unpaid)
    }
    this.pools.length=n
    this.choose()
  }
  // The largest fires that began last. One column that holds together says more
  // than a puff here and there.
  choose(){
    const {columns,pools}=this
    columns.fill(null)
    for(const pool of pools){
      let last=pool
      for(let i=0;i<columns.length&&last;i++)if(!columns[i]||weigh(last)>weigh(columns[i])){
        const other=columns[i]
        columns[i]=last
        last=other
      }
    }
  }
  burn(now){
    let n=0
    for(const v of this.alight){
      if(v.state===BURNING&&now>=v.due&&now>=this.next){
        v.state=BOILING
        v.due=now+this.arena.range(...BOIL)
        v.pool.power=1.25
        this.next=now+this.arena.range(...PAUSE)
        this.arena.emit('steelGroan',v.fire.clone(),v.r*.5,UP,v)
      }else if(v.state===BOILING&&now>=v.due)this.goUp(v,now)
      if(v.state!==GONE)this.alight[n++]=v
    }
    this.alight.length=n
  }
  // One explosion, in pieces of work for one step each.
  goUp(v,now){
    const {arena}=this
    v.state=GONE
    this.gone++
    Object.assign(v.pool,{power:1,since:now,until:now+POOL*(.7+.3*Math.min(1,v.r/16)),r:v.r,p:v.p})
    const work=[()=>this.burst(v),()=>tearOpen(arena,v),()=>this.wave(v),()=>leaveRuin(arena,v),()=>this.scatter(v)]
    this.jobs.push(...work.map(job=>()=>blame(arena,v.unpaid,job)))
  }
  burst(v){
    const {arena}=this,p=v.p.clone().setY(v.p.y+Math.min(6,v.top*.4))
    arena.award(p,v.points,'structure')
    arena.emit('tankRupture',p.clone(),v.fuel,UP,v)
    arena.emit('petrolBlast',p,v.ball,UP,v)
    arena.crowd?.impact?.(p,v.fuel*1.3,15,v)
  }
  wave(v){
    this.arena.blast(centre.copy(v.p).setY(v.p.y+Math.min(5,v.top*.35)).clone(),v.fuel)
  }
  // The pressure reaches the neighbours at once, a burning scrap a moment later.
  scatter(v){
    const {arena}=this,now=arena.time
    for(const {to,gap} of v.near)this.heat(to,.42*(1-gap/REACH),v.unpaid)
    if(v.r<4||arena.random()>LUCK)return
    const far=this.vessels.filter(o=>o.state===COLD&&o.p.distanceTo(v.p)>BRAND[0]&&o.p.distanceTo(v.p)<BRAND[1])
    if(!far.length)return
    const to=far[Math.floor(arena.random()*far.length)],time=1.6+to.p.distanceTo(v.p)*.022
    this.brands.push({from:v.fire.clone(),to,since:now,due:now+time,unpaid:v.unpaid})
  }
  land(now){
    this.brands=this.brands.filter(b=>{
      if(now<b.due)return true
      blame(this.arena,b.unpaid,()=>{
        this.arena.emit('fire',b.to.p.clone(),2.4)
        this.heat(b.to,1,b.unpaid)
      })
      return false
    })
  }
  hud(){
    if(!this.alight.length&&!this.brands.length)return null
    return {id:this.name,title:this.home.title,text:`${this.gone} of ${this.vessels.length} tanks gone, ${this.alight.length} on fire`,bar:this.gone/this.vessels.length,tone:'bad'}
  }
  dispose(){
    this.of.clear()
    this.alight.length=this.pools.length=this.jobs.length=this.brands.length=0
  }
}
