import {limit,finite,nearest} from './audio-space.js'
import {PAINTED} from './audio-engines.js'
import {aircraft} from './audio-wings.js'

// What a motor does: the vehicle that the player drives, the heaviest one
// nearby, and whatever sails past. The recordings are in audio-engines.js.
// Everything here reads the simulation and never changes it.

// Speeds in metres a second at which each gear reaches the highest revs.
const engines={
  petrol:{texture:'petrol',idle:820,top:5700,ratios:[9.5,16,24,34,46],hz:400,level:.17,road:1},
  van:{texture:'diesel',idle:760,top:3600,ratios:[6,10.5,16.5,24,33],hz:240,level:.13,road:1},
  lorry:{texture:'diesel',idle:600,top:2250,ratios:[3.4,5.6,8.8,13,19,27],hz:180,level:.24,road:1.3},
  armour:{texture:'diesel',idle:720,top:2400,ratios:[4.2,7.6,12,20],hz:160,level:.23,road:.6,whine:.02},
  tank:{texture:'diesel',idle:700,top:2350,ratios:[4,7.8,15.5],hz:150,level:.24,tracks:.24,whine:.03},
  // The giants of the quarry: one on wheels as high as a man, one on tracks.
  giant:{texture:'diesel',idle:470,top:1750,ratios:[2.8,4.6,7.2,11,16],hz:130,level:.3,road:1.7},
  crawler:{texture:'diesel',idle:620,top:2000,ratios:[2.4,4.2,7.5],hz:140,level:.26,tracks:.26}
}
const kinds={tank:'tank',apc:'armour',truck:'lorry',engine:'lorry',tanker:'lorry',coach:'lorry',bus:'lorry',logger:'lorry',tipper:'lorry',straw:'lorry',tractor:'lorry',combine:'lorry',groomer:'lorry',camper:'van',ambulance:'van',works:'van',van:'van',
  lorry:'lorry',armytruck:'lorry',schoolbus:'lorry',harvester:'lorry',dumper:'giant',dozer:'crawler',
  apronbus:'lorry',crashtender:'lorry',fueller:'lorry',catering:'lorry',deicer:'lorry',highloader:'lorry',pushback:'lorry',towtug:'van',beltloader:'van',airstairs:'van',service:'van'}
export const engineOf=obj=>engines[kinds[obj?.kind]??'petrol']
// The longer a hull, the larger and slower its cylinders. Screws have no
// gears: the revs follow the lever.
export function marine(obj){
  const long=finite(obj?.s?.x,20)
  if(long<11)return {texture:'petrol',idle:760,top:4300,hz:210,level:.14,wash:.12,fast:16}
  const slow=limit((40/long)**.42,.55,1.25)
  return {texture:'diesel',idle:430*slow,top:1250*slow,hz:120,level:.24,wash:.09,fast:limit(15-long*.06,7,14)}
}
export const afloat=obj=>obj?.kind==='boat'||obj?.kind==='ship'||obj?.kind==='landing'
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)
const SHIFT=.34

// Speed and throttle in, revs and load out. A gear is held until the engine
// runs too fast or too slow for it, later with the foot down.
export class Gearbox{
  constructor(){this.reset()}
  reset(){this.gear=0;this.revs=0;this.load=0;this.wait=0}
  step({idle,top,ratios},speed,throttle,dt){
    const v=Math.abs(finite(speed)),pull=limit(Math.abs(finite(throttle)),0,1),at=gear=>top*v/ratios[gear]
    this.wait=Math.max(0,this.wait-dt)
    if(!this.wait){
      const before=this.gear
      while(this.gear<ratios.length-1&&at(this.gear)>top*(.62+.31*pull))this.gear++
      while(this.gear>0&&at(this.gear)<top*(.27+.19*pull)&&at(this.gear-1)<top*(.6+.3*pull))this.gear--
      if(this.gear!==before)this.wait=SHIFT
    }
    // The clutch slips while a vehicle pulls away.
    const goal=Math.max(idle,at(this.gear),idle+(top-idle)*.36*pull*(1-limit(v/ratios[0],0,1)))
    this.revs=ease(this.revs||idle,Math.min(goal,top*1.06),dt,goal>this.revs?.17:.26)
    this.load=ease(this.load,this.wait>SHIFT*.4?0:pull,dt,.08)
  }
  // The lever of a boat sets the revs, and the hull follows much later.
  steer({idle,top,fast},speed,throttle,dt){
    const pull=limit(Math.abs(finite(throttle)),0,1),way=limit(Math.abs(finite(speed))/fast,0,1)
    const goal=idle+(top-idle)*Math.max(pull*(.72+.28*way),way*.55)
    this.revs=ease(this.revs||idle,goal,dt,.55)
    this.load=ease(this.load,pull,dt,.3)
  }
}
const turning=(spec,revs)=>revs/PAINTED[spec.texture]
// Metres a second at which the tracks were painted.
const LAID=6

// What is on the roof of whoever has right of way, see car-horn.js.
const SIRENS={patrol:{texture:'siren',hz:943,q:.52,pitch:1},engine:{texture:'siren',hz:943,q:.52,pitch:.83},ambulance:{texture:'hilo',hz:1050,q:.45,pitch:1},crashtender:{texture:'siren',hz:943,q:.52,pitch:.78}}

const OWN=['own engine','own hull','own tracks','own whine','own road','own wash','own siren']
// The vehicle under the player. It sounds right at the ear, from all around.
export class Drive{
  constructor(){this.box=new Gearbox();this.reset()}
  reset(){
    this.box.reset()
    this.craft=this.spec=this.time=this.called=null
  }
  step(loops,player,t,dt=limit(t-(this.time??t),0,.25)){
    this.time=t
    const craft=player?.craft
    // What flies has an engine of its own kind, see audio-wings.js.
    if(!craft?.obj||!(finite(craft.hp,1)>0)||craft.obj.stalled||aircraft(craft.obj))return this.stop(loops)
    if(craft!==this.craft){
      // Another engine, so none of the old recordings goes on.
      for(const name of OWN)loops.leave(name)
      this.box.reset()
      this.craft=craft
      this.since=t
      this.spec=afloat(craft.obj)?marine(craft.obj):engineOf(craft.obj)
    }
    const {box,spec}=this,speed=Math.abs(finite(craft.speed))
    if(spec.wash)box.steer(spec,speed,craft.throttle,dt)
    else box.step(spec,speed,craft.throttle,dt)
    this.sound(loops,spec,speed,limit((t-this.since-.15)/.8,0,1))
    this.call(loops,craft,t)
  }
  // It is loud when it starts. Whoever sits below it soon gets used to it.
  call(loops,craft,t){
    const siren=craft.siren?SIRENS[craft.obj.kind]:null
    if(!siren)this.called=null
    this.called??=siren?t:null
    if(siren||loops.live.has('own siren'))loops.set('own siren',{...siren,level:siren?.058+.052*Math.exp((this.called-t)/5):0,smooth:.05,send:.3})
  }
  sound(loops,spec,speed,started){
    const {revs,load}=this.box,high=limit((revs-spec.idle)/(spec.top-spec.idle),0,1)
    const power=started*(.42+.3*high+.42*load),glide=.05
    loops.set('own engine',{texture:spec.texture,hz:spec.hz*(1+.9*high),q:.16,level:spec.level*power,pitch:turning(spec,revs),smooth:.06,glide,solid:true})
    // Sheet metal and deck plates hum along, deeper than the exhaust.
    loops.set('own hull',{texture:'bass',hz:62+34*high,q:.5,level:spec.level*started*(.2+.24*load+.1*high),smooth:.1,solid:true})
    if(spec.tracks)loops.set('own tracks',{texture:'tracks',hz:900,q:.12,level:spec.tracks*limit(speed/9,0,1)**.7,pitch:limit(speed/LAID,.25,2.1),smooth:.07,glide,solid:true})
    if(spec.whine)loops.set('own whine',{texture:'whine',hz:1100,q:.7,level:spec.whine*(.15+.85*load)*started*limit(speed/3,.2,1),pitch:.22+.5*high,smooth:.1,glide})
    if(spec.road)loops.set('own road',{texture:'air',hz:420+16*speed,q:.5,level:.05*spec.road*limit(speed/24,0,1.2)**1.3,smooth:.12})
    if(spec.wash){
      const way=limit(speed/spec.fast,0,1.2)
      loops.set('own wash',{texture:'wash',hz:640+520*way,q:.3,level:spec.wash*(.12+way**1.2),pitch:.8+.35*way,smooth:.25})
    }
  }
  stop(loops){
    if(this.craft)this.reset()
    loops.hush(OWN,.16)
  }
}

// Others on the road and on the water. One of each kind is heard at a time,
// the nearest, as with the sirens.
const heavy=u=>u.hp>0&&!u.wrecked&&!!kinds[u.kind]
// On the deck of a landing craft a vehicle moves, but not by itself.
const pace=o=>o?.stopped||o?.aboard?0:Math.hypot(finite(o?.v?.x),finite(o?.v?.z))
const HISSES={truck:true,engine:true,apc:true}
// Seconds after which the recording of the chain has to start again.
const LINKS=1.3

export class Convoy{
  constructor(){this.box=new Gearbox();this.reset()}
  reset(){
    this.box.reset()
    this.unit=this.vessel=this.time=null
    this.hull=marine(null)
    this.rolled=false
    this.link=0
    this.ramps=new WeakMap()
  }
  // Where the sounds come from. The caller hides them behind buildings.
  find(ear,arena,t){
    const own=arena?.response?.player?.craft?.obj,units=arena?.response?.units
    const road=nearest(ear,units,u=>heavy(u)&&u!==own,46)
    const craft=nearest(ear,arena?.landings,c=>c.hp>0&&c!==own,70)
    const boat=nearest(ear,arena?.boats,b=>b.engine!==false&&b.hp>0&&b!==own,48)
    this.chain(ear,arena?.landings,t)
    if(road.best!==this.unit){
      this.unit=road.best??null
      this.box.reset()
      this.rolled=false
    }
    this.brake(ear,this.unit)
    const dt=limit(t-(this.time??t),0,.25)
    this.time=t
    if(this.unit){
      const speed=pace(this.unit)
      this.box.step(engineOf(this.unit),speed,speed>.5?.55:0,dt)
    }
    return {road,vessel:craft.level>=boat.level?craft:boat}
  }
  // Air escapes from the brakes once a heavy truck has come to rest.
  brake(ear,u){
    if(!u||!HISSES[u.kind])return
    const speed=pace(u)
    if(speed>3)this.rolled=true
    else if(this.rolled&&speed<.4){
      this.rolled=false
      ear.play('airBrake',u.p)
    }
  }
  // The ramp of a landing craft hangs on chains that run while it moves.
  chain(ear,landings,t){
    if(landings)for(const c of landings){
      const now=finite(c.ramp),before=this.ramps.get(c)??now
      if(now===before&&this.ramps.has(c))continue
      this.ramps.set(c,now)
      if(now===before||t<this.link)continue
      this.link=t+LINKS
      ear.play('rampChain',c.gate?.p??c.p)
    }
  }
  sound(loops,{road,vessel}){
    const spec=engineOf(road.best),speed=pace(road.best),{revs,load}=this.box
    const high=limit((revs-spec.idle)/(spec.top-spec.idle),0,1)
    loops.set('heavy engine',{texture:spec.texture,hz:spec.hz*(1+.9*high),q:.16,level:road.best?spec.level*(.5+.3*high+.35*load):0,
      pitch:turning(spec,revs||spec.idle),smooth:.12,from:road,send:.2})
    loops.set('heavy tracks',{texture:'tracks',hz:900,q:.12,level:finite(spec.tracks)*limit(speed/8,0,1)**.7,pitch:limit(speed/LAID,.3,1.8),
      smooth:.12,from:road,send:.2})
    if(vessel.best!==this.vessel){
      loops.leave('vessel engine')
      this.vessel=vessel.best
      this.hull=marine(vessel.best)
    }
    // A landing craft holds itself against the quay with its engine. Others
    // are moored and switch theirs off.
    const {hull}=this,way=limit(pace(vessel.best)/hull.fast,0,1),landing=vessel.best?.ramp!==undefined
    loops.set('vessel engine',{texture:hull.texture,hz:hull.hz,q:.16,level:hull.level*(landing?.75+.75*way:.7*way**.5),
      pitch:turning(hull,hull.idle+(hull.top-hull.idle)*(.2+.8*way)),smooth:.2,from:vessel,send:.15})
    loops.set('vessel wash',{texture:'wash',hz:900,q:.3,level:hull.wash*(landing?1.4:1)*way,smooth:.25,from:vessel})
  }
}
