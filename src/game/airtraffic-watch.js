import {vec} from './common.js'
import {lighting} from './looks.js'
import {RUNWAYS} from './airfield-plan.js'
import {TYPES} from './airliner-types.js'
import {A,EXITS,departurePath,paceOf} from './airtraffic-plan.js'
import {inTheWay,onRunway,shuts} from './airtraffic-ground.js'
import {AIR} from './airtraffic-motion.js'
import {leave,stripOf} from './airtraffic-control.js'
import {follow} from './airtraffic-path.js'

// The eyes of the tower: what lies on the runways and taxiways, and whether anybody may
// fly at all. While one runway is blocked the other one serves for both. Lorries take
// the wrecks away as soon as nobody is shooting beside them.
const LOOK=.6                           // seconds between two looks
const FIELD={x:985,near:690,far:1425}   // metres, what belongs to the airport
const PATIENT=12                        // seconds that the only way to the stands may be shut
const HOLE=1.3                          // metres of a crater that stop a wheel
const SCRAP=.6                          // tonnes of a piece that stops one
const HEAVY=3                           // tonnes of a vehicle that breaks a landing gear
const FLAME=1.5                         // metres of a fire that holds up traffic
const CREW=75,ALONE=120                 // seconds until the lorries come, metres they keep away from the player
const VAN=150                           // seconds without a tower
const MEND=150                          // seconds until a hole is filled
const CALM=14                           // seconds without a reason before it opens again
const MELTS=new Set(['alarm','critical','blast'])
const ASHES=60                          // seconds after the explosion of the reactor
const GIVEUP=44                         // m/s up to which a run can still be given up
const STARS=4                           // of the response, from which the airspace is closed
const DEEP=.5                           // metres of water on the runway
const STORM=1500                        // metres to a tornado
const ON=.35                            // how dark it has to be for the lights to matter
// What the player reads about it. Of the reactor, the tornado and the fall of the tower
// others tell in the same moment, see reactor.js, tornado.js and command.js.
const REASONS={
  reactor:null,storm:null,tower:null,
  airspace:['Airspace closed','No new planes while you have four stars or more'],
  flood:['Airport closed','No flights until the water is gone'],
  dark:['Runway lights out','No planes land or take off in the dark'],
  runway:['Both runways blocked','No flights until trucks have cleared them'],
  taxiway:['Taxiway blocked','No flights until trucks have cleared it'],
  called:['Airport closed','Arriving planes turn away']
}
const spot={k:0}

const sizeOf=w=>Math.min(12,Math.max(w.s.x,w.s.z)*.4)
const inField=(x,z)=>Math.abs(x)<FIELD.x&&z>FIELD.near&&z<FIELD.far

export class Watch{
  constructor(traffic){
    Object.assign(this,{traffic,things:[],next:0,calm:0,until:0,called:null,alarm:false,announced:false,cab:null,silent:null,through:0,mended:new WeakSet(),litter:new WeakMap(),told:new Map(),holes:new Map()})
    traffic.lookout=plane=>this.lookout(plane)
  }
  event(kind){
    if(kind==='reactorAlarm'||kind==='reactorCritical')this.alarm=true
    // Whatever has just come down is seen at once.
    if(kind==='planeCrash'||kind==='excavate'||kind==='blast')this.next=Math.min(this.next,this.traffic.time+.15)
  }
  close(reason){
    if(reason==='meltdown'||reason==='reactor')this.alarm=true
    // Whether the control tower stands is seen from here, see mute().
    else if(reason!=='tower')this.called=reason in REASONS?reason:'called'
    this.next=0
  }
  open(){this.called=null}
  step(){
    const {traffic}=this
    if(traffic.time<this.next)return
    this.next=traffic.time+LOOK
    this.survey()
    this.decide()
    this.clear()
  }

  // ---- what lies about ----
  survey(){
    const {traffic}=this,{arena}=traffic,{things}=this,{viewer}=arena
    things.length=0
    const add=(x,z,r,hard=true)=>{if(inField(x,z))things.push({x,z,r,hard})}
    if(arena.structures)for(const w of arena.structures.wrecks)if(w.mass>SCRAP&&w.p.y<20)add(w.p.x,w.p.z,sizeOf(w))
    for(const w of traffic.damage.wrecks)if(w.structure&&!w.structure.down&&!w.spot)add(w.structure.p.x,w.structure.p.z,TYPES[w.type].long*.5)
    if(arena.craters?.list)for(const c of arena.craters.list)if(c.radius>HOLE&&!this.mended.has(c))add(c.x,c.z,c.radius)
    // Police cars and tanks, and whatever somebody has left there.
    for(const list of [arena.response?.units,arena.garage])if(list)for(const u of list){
      const o=u.obj??u
      if(o.p?.y<8)add(o.p.x,o.p.z,Math.max(o.s.x,o.s.z)*.5,o.mass>HEAVY)
    }
    // Burning fuel: nobody rolls into it, and nobody has to clear it away.
    if(arena.fx?.fires)for(const f of arena.fx.fires)if(f.life>0&&f.r>FLAME&&f.p.y<3)add(f.p.x,f.p.z,f.r,false)
    if(viewer&&viewer.y<9)add(viewer.x,viewer.z,2.2,false)
    for(const strip of traffic.strips){
      strip.blocks.length=0
      for(const o of things)if(onRunway(strip.runway,o.x,o.z,o.r))strip.blocks.push(o.x)
    }
    traffic.shut.clear()
    for(const o of things)if(o.hard)shuts(o.x,o.z,o.r,traffic.shut)
  }
  reason(){
    const {traffic}=this,{arena}=traffic,{disasters,reactor}=arena
    // The reactor tells by itself when it is under control again, and when it is all over.
    if(MELTS.has(reactor?.state)){this.alarm=true;this.until=traffic.time+(reactor.state==='blast'?ASHES:0)}
    else if(reactor&&traffic.time>=this.until)this.alarm=false
    if(this.alarm)return 'reactor'
    if((arena.response?.level??0)>=STARS)return 'airspace'
    if(arena.flood?.active&&RUNWAYS.some(r=>arena.flood.depthAt(0,r.z)>DEEP))return 'flood'
    const storm=disasters?.active
    if(storm?.kind==='tornado'&&storm.p&&Math.hypot(storm.p.x,storm.p.z-1100)<STORM)return 'storm'
    // The emergency power of the field keeps the runways lit, see airfield.js.
    const lit=arena.airfield?arena.airfield.power[0]>.1:!arena.power?.lit||arena.power.lit(0,RUNWAYS[0].z)
    if(!lit&&arena.look&&lighting(arena.look).night>ON)return 'dark'
    if(traffic.strips.every(s=>s.blocks.length))return 'runway'
    // Without taxiway A, or without any crossing, nobody gets from the runways to the stands.
    const {shut}=traffic
    if(!shut.has('A')&&!EXITS.every(x=>shut.has(x)))this.through=traffic.time
    else if(traffic.time-this.through>PATIENT)return 'taxiway'
    return this.mute()?'tower':this.called
  }
  // The control tower has fallen, and nobody has taken over yet in a van beside the runway.
  mute(){
    const {arena,time}=this.traffic,def=arena.city?.flightTower
    if(!def||!arena.structures)return false
    this.cab??=arena.structures.list.find(s=>s.def===def)?.ids?.get('cab')
    if(!this.cab||this.cab.standing)return false
    this.silent??=time
    return time-this.silent<VAN
  }
  decide(){
    const {traffic}=this,reason=this.reason()
    if(reason){
      this.calm=traffic.time+CALM
      if(reason!==traffic.closed){
        traffic.closed=reason
        if(REASONS[reason]){this.say(reason,...REASONS[reason],'warn');this.announced=true}
      }
    }else if(traffic.closed&&traffic.time>this.calm){
      traffic.closed=null
      // Nobody has to read of an end whose beginning was not told here.
      if(this.announced)this.say('open','Airport open again','Planes land and take off','info')
      this.announced=false
    }
    if(!traffic.closed)for(const strip of traffic.strips)if(strip.blocks.length&&!strip.shut)
      this.say(strip.id,`Runway ${strip.runway.names.join('/')} blocked`,'All planes use the other one for now','warn')
    for(const strip of traffic.strips)strip.shut=strip.blocks.length>0
    if(traffic.closed)this.divert()
    this.swap()
  }
  // Only for somebody who is near enough to care, and not again and again.
  say(key,text,sub,tone){
    const {traffic}=this,{arena}=traffic,{viewer}=arena
    if(!viewer||traffic.time<(this.told.get(key)??0)||(key!=='airspace'&&Math.hypot(viewer.x,viewer.z-1000)>1500))return
    this.told.set(key,traffic.time+60)
    arena.emit('notice',vec(0,2,A),1,null,{text,sub,tone})
  }
  // Whoever is still far out turns away, whoever is about to land does so.
  divert(){
    const {traffic}=this
    for(const plane of traffic.planes)if((plane.state==='approach'||plane.state==='around')&&!plane.cleared&&(plane.path.touch-plane.s>1300||traffic.closed!=='airspace'&&traffic.closed!=='reactor'))leave(traffic,plane)
  }
  // Those that wait for a blocked runway go to the other one.
  swap(){
    const {traffic}=this
    for(const plane of traffic.planes){
      const {path,state}=plane
      if(traffic.closed==='reactor')plane.rush=true
      if(path&&plane.stand)traffic.reroute(plane)
      if(!path?.runway)continue
      // Back to its own runway as well, as soon as that is free again. Only when everybody
      // flees both are in use.
      const blocked=stripOf(traffic,path.runway).blocks.length>0,runway=blocked||traffic.closed!=='reactor'?traffic.departs():path.runway
      // Up to the line in front of the first runway both ways are the same.
      if((state==='pushback'||state==='starting'||state==='taxiout'&&plane.next<2)&&path.runway!==runway){
        plane.path=departurePath(plane.type,plane.stand,runway,traffic.ways++)
        plane.saw=-1
      }
      if((state==='lineup'||state==='takeoff'&&plane.v<GIVEUP)&&stripOf(traffic,path.runway).blocks.some(x=>x>plane.p.x+30))traffic.abort(plane)
    }
  }

  // ---- what is in the way of one ----
  lookout(plane){
    if(!this.things.length||AIR.has(plane.state))return Infinity
    const {path}=plane,t=TYPES[plane.type],half=t.long*.5
    if(plane.saw===this.next)return plane.sight
    plane.saw=this.next
    // What lies closer than it can stop is not seen in time.
    const brake=plane.state==='landed'&&plane.v>20?plane.v**2/(2*paceOf(plane.type).stop):0,far=half+Math.max(100,brake+60)
    let sight=Infinity
    for(const o of this.things){
      if((o.x-plane.p.x)**2+(o.z-plane.p.z)**2>(far+60)**2)continue
      spot.k=plane.k
      for(let d=half*.6;d<far;d+=9){
        follow(path,plane.s+d,spot)
        const reach=o.r+(o.hard?t.gear.track+3:t.r+3)
        if((spot.x-o.x)**2+(spot.z-o.z)**2<reach*reach){sight=Math.min(sight,plane.s+Math.max(0,d-half-7));break}
      }
    }
    return plane.sight=sight-plane.s<brake*.85?Infinity:sight
  }
  // A wheel that meets something at speed. Asked for those on the runways.
  meets(plane){
    const half=TYPES[plane.type].long*.5
    for(const o of this.things)if(o.hard&&Math.abs(o.z-plane.p.z)<o.r+6&&o.x>plane.p.x-half&&o.x-o.r<plane.p.x+half*.8)return o
    return null
  }

  // ---- tidying up ----
  clear(){
    const {traffic}=this,{arena}=traffic,{viewer}=arena,quiet=(p,since,wait)=>traffic.time-since>wait&&(!viewer||(viewer.x-p.x)**2+(viewer.z-p.z)**2>ALONE*ALONE)
    const busy=(arena.response?.level??0)>=STARS||this.alarm
    if(busy)return
    for(const w of traffic.damage.wrecks)if(quiet(w.p,w.since,CREW)){traffic.damage.clear(w);break}
    // A wing that came off, or a piece of a pier, if it is in somebody's way: one at a time.
    for(const w of arena.structures?.wrecks??[]){
      if(w.mass<=SCRAP||!inField(w.p.x,w.p.z)||!inTheWay(w.p.x,w.p.z,sizeOf(w)))continue
      if(!this.litter.has(w))this.litter.set(w,traffic.time)
      else if(quiet(w.p,this.litter.get(w),CREW)){arena.structures.discard(w);break}
    }
    for(const c of arena.craters?.list??[]){
      if(this.mended.has(c)||c.radius<HOLE)continue
      if(!this.holes.has(c))this.holes.set(c,traffic.time)
      if(quiet(c,this.holes.get(c),MEND)){this.mended.add(c);this.holes.delete(c)}
    }
  }
}
