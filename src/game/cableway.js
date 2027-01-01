import {vec,UP} from './common.js'
import {blame} from './score.js'
import {RAISED,STATIONS,supportsOf} from './cableway-line.js'
import {CRAWL,Cabin,MASS} from './cableway-cabin.js'
import {Ropes} from './cableway-ropes.js'
import {Rider} from './cableway-ride.js'
import {HOLDERS} from './cableway-build.js'
import {cabinParts,drawCabin,wreckHulls} from './cableway-models.js'
import {crash,settle} from './cableway-fall.js'
import {Glider} from './cableway-glider.js'
import {Summit} from './cableway-dome.js'
import {SUMMIT} from './cableway-summit.js'
import {Avalanche} from './cableway-avalanche.js'
import {Rescue} from './cableway-rescue.js'
import {DUCKS,Guests,alight,arrive,ridersInView} from './cableway-riders.js'
import {SPEED} from './reactor.js'
import {lighting} from './looks.js'

// The cable cars from Highmoor to the summit. A system of systems.js: arena.cableway.
//
// For the builder of Highmoor: the valley station stands at STATIONS[0] of
// cableway-line.js, (57,-1589), at the northern edge of the village and at the end of
// Chapel Lane. It is 20 m wide and 20 m long, turned by 11 degrees, with its stairs
// towards Summit Road. It and 20 metres around it are built by cableway-build.js.
//
// Each cabin has a track and a drive of its own, so one can stop while the other goes
// on. They take turns: a cabin leaves the end of the line when the other one leaves
// the station halfway, and so they pass each other in the air.
//   cabins   [west,east], see cableway-cabin.js      ropes   see cableway-ropes.js
//   halt     why nothing runs as it should: null,'storm','power','fire','alarm' or 'broken'
//   ride     the player in a cabin, see cableway-ride.js
//   bound    helicopters that fly to people who hang here, see cableway-rescue.js
const STORM=.32,CALM=.18                  // of arena.weather.storm
const PATIENCE=13,PAUSE=8                 // seconds until the emergency drive takes over
const DARK=170                            // the same without power, if the player is not in a cabin
const WATCH=15                            // steps between two looks at the towers
const HOT=.32,BURNS=75                    // heat of a wood under a rope, seconds that it bears it
const BOLT=9.65
// The current comes from the village: the station stands on a block just outside of it.
const MAINS={x:STATIONS[0].x,z:STATIONS[0].z+30}

class Line{
  constructor(arena,player){
    this.name='cableway'
    this.arena=arena
    this.player=player
    this.tick=0
    this.wind=vec()
    this.windy=false
    this.halt=null
    this.since=0
    this.ropes=new Ropes(this)
    this.cabins=[new Cabin(this,-1,2),new Cabin(this,1,0)]
    this.cabins[0].since=-1
    this.holders=HOLDERS.map(h=>arena.structures?.list.find(s=>s.name===h.name)?.ids.get(h.id)??null)
    this.lost=HOLDERS.map(()=>false)
    this.wave=null                  // {at,p} of a blast of the reactor that is on its way
    this.ride=new Rider(this,player)
    this.glider=new Glider(this,player)
    this.summit=new Summit(this)
    this.guests=new Guests(this)
    this.snow=new Avalanche(this)
    this.rescue=new Rescue(this)
    this.night=false
  }

  get bound(){return this.rescue.bound}
  // ---- the service
  // Whether a cabin in a station closes its doors now.
  mayLeave(cabin){
    if(this.halt||this.blocked(cabin,cabin.at===1?1+cabin.dir:1))return false
    if(cabin.called||cabin.at===1)return true
    const other=this.cabins[cabin.side<0?1:0]
    if(!other.hanging||other.state==='stuck')return true
    if(other.state==='dock')return other.at!==1&&cabin.since<other.since
    return other.goal===cabin.at
  }
  call(cabin){
    if(cabin.state!=='dock'||cabin.called)return
    cabin.called=true
    cabin.wait=Math.min(cabin.wait,3.5)
  }
  // The highest speed that the drive of a cabin allows now.
  paceOf(cabin){
    if(this.blocked(cabin,cabin.goal)){
      const back=cabin.goal-cabin.dir
      if(this.blocked(cabin,back)){cabin.loose(0);return 0}
      cabin.goal=back
      cabin.dir=-cabin.dir
      cabin.v=0
    }
    const waited=this.arena.time-this.since
    if(this.halt==='storm')return 5
    if(this.halt==='power')return waited<(this.ride.cabin||this.ride.roof?PATIENCE:DARK)?0:CRAWL
    if(this.halt==='broken')return waited<PAUSE?0:CRAWL
    // Away from a fire as fast as it can.
    return Infinity
  }
  // Is a rope between a cabin and a station torn?
  blocked(cabin,station){
    const from=cabin.span(),to=station*3
    for(let k=Math.min(from,to);k<=Math.max(from,to);k++){
      if(this.ropes.broken(cabin.side,k)||this.ropes.broken(cabin.side,k,'haul'))return true
    }
    return false
  }
  arrived(cabin){
    this.arena.emit('cableStop',cabin.p.clone(),1,null,cabin)
    arrive(this,cabin)
  }
  reasonNow(){
    const {arena}=this
    if(this.halt==='broken')return 'broken'
    if(arena.power&&!arena.power.lit(MAINS.x,MAINS.z))return 'power'
    if(arena.disasters?.active||arena.reactor&&['critical','blast'].includes(arena.reactor.state))return 'alarm'
    const storm=arena.weather?.storm??0
    if(storm>(this.halt==='storm'?CALM:STORM))return 'storm'
    return this.burning?'fire':null
  }
  stop(why){
    if(this.halt===why)return
    this.halt=why
    this.since=this.arena.time
    // Whoever sits in a cabin at the platform gets out again and runs.
    if(why==='alarm'||why==='fire')for(const c of this.cabins)if(c.station)arrive(this,c)
  }

  step(dt){
    const {arena}=this,eye=arena.viewer
    this.tick++
    if(this.tick%WATCH===1)this.watch(eye)
    const weather=arena.weather
    if(weather?.wind){this.wind.copy(weather.wind).multiplyScalar(1.25);this.windy=weather.storm>.02}
    for(let i=0;i<this.cabins.length;i++){
      const c=this.cabins[i]
      if(c.hanging){
        c.step(dt)
        if(c.leaving>0&&c.station)alight(this,c)
      }
      else if(c.state==='fall')crash(this,c,dt)
      else settle(this,c)
    }
    this.ropes.step(dt)
    this.ride.step(dt)
    this.summit.step(dt)
    this.snow.step(dt)
    this.rescue.step(dt)
    if(eye&&eye.y>SUMMIT.y-3)this.glider.watch()
  }
  // Several times a second: what holds the ropes, and whether anything runs at all.
  watch(eye){
    this.holders.forEach((m,i)=>{if(m&&!m.standing&&!this.lost[i])this.give(i,m)})
    this.scorch()
    this.shaken()
    this.snow.watch()
    this.stop(this.reasonNow())
    this.summit.watch(eye,this.night)
    this.rescue.watch(eye)
    // Whoever waits on a platform calls the cabin that stands there.
    if(eye)for(const c of this.cabins)if(c.station&&c.p.distanceToSquared(eye)<150)this.call(c)
  }
  // A fire in the wood under the ropes takes them in the end.
  scorch(){
    const heat=this.arena.wildfire?.heat
    this.burning=false
    if(!heat||this.halt==='broken')return
    for(const s of this.ropes.spans)if(s.free&&s.side>0&&!s.torn.track){
      const {track,knots}=s,i=knots[(this.tick/WATCH*5|0)%knots.length]
      if(this.arena.wildfire.heat(track.x[i],track.z[i])>=HOT)s.hot=this.arena.time+3
      if(!(s.hot>this.arena.time))continue
      this.burning=true
      s.heated=(s.heated??0)+WATCH/60
      if(s.heated>BURNS){s.heated=0;this.snap(s,'track',i,UP)}
    }
  }
  // The pressure wave of the great blast reaches the mountain eight seconds later.
  shaken(){
    const {wave}=this
    if(!wave)return
    const a=STATIONS[1],dir=vec(a.x-wave.p.x,0,a.z-wave.p.z)
    if((this.arena.time-wave.at)*SPEED<dir.length())return
    this.wave=null
    dir.normalize()
    for(const c of this.cabins)if(c.hanging)c.kick(dir,1)
    blame(this.arena,wave.unpaid,()=>{
      this.snow.tremble()
      for(const [side,k] of [[1,2],[-1,5]]){const s=this.ropes.find(side,k);if(!s.torn.track)this.snap(s,'track',s.knots[s.knots.length>>1],dir)}
    })
  }

  // ---- the ropes
  // The entry at which a cabin hangs on this span, or -1.
  loadOf(span){
    for(let i=0;i<this.cabins.length;i++){
      const c=this.cabins[i]
      if(c.hanging&&c.side===span.side&&c.hint>=span.track.spans[span.k].from&&c.hint<span.track.spans[span.k].to)return c.hint
    }
    return -1
  }
  snap(span,kind,i,dir=null){
    const held=[!this.lost[span.k],!this.lost[span.k+1]],p=span.tear(kind,i,held)
    if(!p)return
    const {arena}=this
    this.ropes.moving++
    if(kind==='track')this.ropes.drop(span)
    arena.emit('cableSnap',p.clone(),kind==='track'?3:1.6,dir??UP,span)
    arena.emit('spark',p.clone(),2.4,UP)
    arena.award(p,kind==='track'?900:350,'structure')
    this.halt=null
    this.stop('broken')
    for(const c of this.cabins)if(c.side===span.side&&c.hanging){
      if(kind==='track'&&c.span()===span.k)this.drop(c,'rope')
      else{c.kick(dir??UP,.25);if(kind==='haul')c.loose()}
    }
    // The haul rope lies in the same grooves and goes with the other.
    if(kind==='track'&&!span.torn.haul)this.snap(span,'haul',i,dir)
  }
  // A tower or the end of a station has gone, and takes along what hung on it.
  give(i,member){
    this.lost[i]=true
    blame(this.arena,!!member.structure.unpaid,()=>{
      for(const side of [-1,1])for(const [k,end] of [[i-1,1],[i,0]]){
        const s=this.ropes.find(side,k)
        if(!s?.free)continue
        s.release(end)
        if(!s.torn.track)this.snap(s,'track',end?s.knots.at(-1)-4:s.knots[0]+4,null)
      }
      const at=supportsOf()[i]
      for(const c of this.cabins)if(c.hanging&&Math.hypot(c.pivot.x-at.x,c.pivot.z-at.z)<14)this.drop(c,'tower')
    })
  }

  // ---- a cabin comes off
  drop(cabin,why){
    if(!cabin.hanging)return
    const {arena}=this,velocity=cabin.velocity.clone()
    arena.physics.remove(cabin)
    const o={kind:'rubble',ride:true,rubble:true,active:true,p:cabin.p.clone(),q:cabin.q.clone(),s:vec(2.7,2.9,4.8),mass:MASS,
      parts:cabinParts(cabin.side,true),hulls:wreckHulls()}
    cabin.state='fall'
    cabin.wreck=o
    cabin.why=why
    arena.addRubble(o,velocity,false)
    o.body.setAngvel(vec(cabin.pitching,0,cabin.rolling).applyQuaternion(cabin.q).add(arena.scatter(.35)),true)
    o.body.enableCcd(true)
    cabin.before=velocity.clone()
    arena.emit('steelBreak',cabin.pivot.clone(),5,UP,o)
    if(!arena.unpaid)arena.score?.destroy?.({kind:'structure',name:cabin.name})
    arena.award(cabin.p,1500,'structure')
    this.halt=null
    this.stop('broken')
  }

  event(kind,p,size,dir){
    if(kind==='blast'&&p){
      if(Math.hypot(p.x-10,p.z+1750)>380)return
      const reach=size*.55
      this.ropes.strike(p,reach,100*size/BOLT,dir)
      for(const c of this.cabins){
        c.blast(p,size)
        if(c.p.distanceTo(p)<size*4+14)c.scared=this.arena.time+DUCKS
      }
      this.guests.hear(p,size)
      this.snow.blast(p,size)
    }else if(kind==='reactorBlast'&&p)this.wave={at:this.arena.time,p:p.clone(),unpaid:!!this.arena.reactor?.unpaid}
    else if(kind==='quakeStart')this.snow.tremble()
    else if(kind==='arrival'&&p){
      this.ride.jumped(p)
      this.glider.jumped(p)
    }else if(kind==='wellPulse'&&p){
      for(const c of this.cabins)if(c.hanging&&c.p.distanceToSquared(p)<400){
        c.kick(vec().subVectors(p,c.p).normalize(),.34)
        c.hurt(34,p)
      }
      this.ropes.strike(p,7,38)
    }
  }

  // ---- what the player sees
  view(view){this.ride.view(view)}
  people(view,forward,dt){return ridersInView(this,view,forward,dt)}
  walk(player,dt,input){return this.ride.walk(player,dt,input)||this.glider.fly(player,dt,input)}
  draw(scene,view,cast){
    this.night=lighting(view?.look).night>.35
    this.ropes.draw(scene)
    this.summit.draw(scene,cast)
    this.glider.draw(scene,cast)
    this.snow.draw(scene,cast)
    for(const c of this.cabins)if(c.hanging)drawCabin(this,c,scene,view,cast)
  }
  hud(){
    const wing=this.glider.hud()
    if(wing)return wing
    const cabin=this.ride.cabin??this.ride.roof,eye=this.player?.eye
    if(cabin?.state==='fall')return {id:'cableway',title:'Highmoor Cableway',text:'The cabin is falling',tone:'bad'}
    const beside=!cabin&&eye&&STATIONS.some(a=>Math.hypot(a.x-eye.x,a.z-eye.z)<16&&Math.abs(eye.y-a.y-RAISED*.5)<9)
    if(!cabin&&!beside)return null
    const card=(text,tone='info')=>({id:'cableway',title:'Highmoor Cableway',text,tone})
    const why={storm:'Service suspended: storm',power:'No power. The emergency drive starts soon',fire:'Service suspended: fire below the line',
      alarm:'Service suspended: alarm',broken:'Service suspended: rope torn'}[this.halt]
    if(cabin?.state==='stuck')return card('The brake on the rope holds. Jump with Space','warn')
    if(why)return card(this.halt==='power'&&this.arena.time-this.since>PATIENCE?'No power. Emergency drive':why,'warn')
    if(!cabin)return card(this.cabins.some(c=>c.station&&Math.hypot(c.p.x-eye.x,c.p.z-eye.z)<16)?'Step in. The doors close when you are inside':'The next cabin is on its way')
    return null
  }
  marks(add){for(const c of this.cabins)if(c.state==='fall')add(c.wreck.p,'CABIN','warn')}
  dispose(){
    this.ropes.dispose()
    this.rescue.dispose()
    for(const c of this.cabins)if(c.body&&c.hanging)this.arena.physics.remove(c)
    this.arena=this.player=null
  }
}
export function createCableway(arena,player){
  if(!arena.city?.areas?.some(a=>a.id==='highmoor'))return null
  return new Line(arena,player)
}
