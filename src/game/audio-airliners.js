import {TAU,limit,finite,random,spread,carry,nearest,afar} from './audio-space.js'
import {Lead,layer} from './audio-flight.js'
import {WHINE} from './audio-textures.js'
import {craftOf} from './audio-airfield.js'
import {NATURE,groundAt} from './world.js'
import {PIERS} from './airfield-plan.js'

// Airliners that whine at the gate, roar down the runway and brake with their
// engines after landing, propeller planes, and what goes on below them on the
// apron and in the halls. Aircraft are heard late, from where they were when
// the sound left them, by the trails of audio-flight.js. How much thrust an
// engine gives follows from what its plane does, unless its plane tells.

// What a plane says with one word about its engines, if it does not tell their
// thrust (`pose.spool`). Everything else follows from how it moves.
const FULL=1,GLIDE=.42,TAXI=.2,REVERSE=.74,IDLE=.13
const WORDS=[[/crash|lost|wreck|burn|dock|park|board/i,0],[/take.?off|depart|climb|go.?around|escape/i,FULL],[/approach|final|land|flare|touch|roll.?out/i,GLIDE]]
const known=new Map()
function word(state){
  if(typeof state!=='string')return undefined
  if(!known.has(state)){
    if(known.size>64)known.clear()
    known.set(state,WORDS.find(([name])=>name.test(state))?.[1])
  }
  return known.get(state)
}
// Thrust, 0 to 1, of a plane with `speed` metres a second that gains `gain` of
// them every second and `climb` metres of height.
export function thrust({air,speed,gain,climb,state}){
  const told=word(state)
  if(told===0||told===FULL)return told
  if(air)return limit((told??.52)+.055*climb,.3,1)
  if(speed>24)return gain>.35&&told!==GLIDE?FULL:gain<-.5||told===GLIDE?REVERSE:TAXI
  return speed>.4?TAXI:/dock|gate|stand|turn|park|board/i.test(state??'')?0:IDLE
}

const EARSHOT=1900                // metres at which the last of a jet is gone
const LOOK=.4                     // seconds between two choices of whom to follow
const PAST=5                      // seconds of flight assumed before the first look
const HIGH=3                      // metres above the ground from which a plane flies
const APRON=170                   // metres at which a parked plane is still heard
const ALARM=80                    // seconds of klaxon after a crash
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)
const soft=x=>{const a=limit(x,0,1);return a*a*(3-2*a)}
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})
// Loudspeakers and the horns on the roofs.
const TERMINALS=[{x:610,z:668,w:560,d:66},...PIERS.map(p=>({x:p.x,z:(p.z0+p.z1)*.5,w:p.half*2,d:p.z1-p.z0}))]
const HORNS=[{x:56,y:16,z:600},{x:610,y:20,z:690},{x:-560,y:14,z:700},{x:0,y:10,z:940}]
const NAMES=['gate whine','gate wind','back up','crash alarm'],FOAM=['foam cannon']

// Turbofans: the roar carries, the jet itself is heard from behind, the fan from
// ahead, and the buzz saw only at full power.
const ROAR=1.7,JET=1.5,BUZZ=.62,FANWHINE=.42
function turbofan(trail){
  const {now,from,facing,gain,source}=trail,power=now[10],reverse=now[11],air=now[12],{loud}=source.craft
  const rear=soft((.45-facing)/1.25),front=soft((facing+.4)/1.25)
  const near=spread(from.distance)*gain*loud,low=carry(from.distance)*Math.sqrt(gain)*loud
  trail.roar=ROAR*low*(.03+.97*power**1.8)*(.7+.3*rear)*(1+.35*reverse)
  // Flaps and wheels in the wind are as loud as an engine that only glides.
  trail.jet=JET*near*(power**1.6*(.35+.65*rear)+.3*air*(1-power)+.5*reverse)
  trail.buzz=BUZZ*near*soft((power-.72)/.28)*(1-reverse)*(.15+.85*front)
  trail.whine=FANWHINE*near*(.18+.82*front)*(.45+.55*power)
  trail.loud=trail.roar+trail.jet+trail.buzz+trail.whine
}
const BEAT=1.15,WASH=.5
function propellers(trail){
  const {now,from,gain,source}=trail,power=now[10],{loud}=source.craft
  const near=spread(from.distance)*gain*loud,low=carry(from.distance)*Math.sqrt(gain)*loud
  trail.beat=BEAT*(.55*low+.45*near)*(.3+.7*power)
  trail.wash=WASH*near*(.25+.75*power)
  trail.loud=trail.beat+trail.wash
}

export class Airfield{
  constructor(){
    this.jets=new Lead(4,.06,{
      'liner roar':layer({texture:'roar',q:.16,send:.2}),
      'liner jet':layer({texture:'air',q:.24,send:.15}),
      'liner buzz':layer({texture:'fanbuzz',q:.2,send:.1}),
      'liner whine':layer({texture:'whine',q:.5,send:.05})})
    this.props=new Lead(3,.05,{
      'prop beat':layer({texture:'propeller',q:.12,send:.15}),
      'prop wash':layer({texture:'air',q:.4})})
    this.gate=spot();this.horn=spot();this.hose=spot();this.speaker={x:0,y:0,z:0}
    this.planes=new Map()
    this.sky=[]
    this.rear=[]
    this.alarm=-Infinity
    this.reset()
  }
  reset(){
    this.time=null
    this.clock=0
    this.look=0
    this.call=null
    this.jets.reset()
    this.props.reset()
    this.planes.clear()
  }
  notice(kind,t){if(kind==='planeCrash'||kind==='terminalAlarm')this.alarm=t+ALARM}
  // Everything with an engine that belongs to no army.
  gather(arena){
    const {sky}=this
    sky.length=0
    const planes=arena.airtraffic?.planes,bombers=arena.wildfire?.watch?.air?.fleet,kite=arena.flights?.plane
    if(planes)for(const plane of planes)if(plane?.p)sky.push(plane)
    if(bombers)for(const b of bombers)if(b.out&&b.craft?.p)sky.push(b.craft)
    if(kite?.p)sky.push(kite)
    return sky
  }
  // How it moves, measured. Nobody has to keep a speed in a certain form.
  measure(plane,dt){
    let record=this.planes.get(plane)
    const {x,y,z}=plane.p
    if(!record){
      const craft=craftOf(plane)
      record={plane,craft,p:plane.p,q:plane.q,v:{x:0,y:0,z:0},x,y,z,speed:finite(plane.speed),gain:0,power:null,reverse:0,air:0,level:0,far:0,seen:0}
      this.planes.set(plane,record)
    }else if(dt>.004){
      const {v}=record,k=1-Math.exp(-dt/.12),jump=Math.abs(x-record.x)+Math.abs(z-record.z)>60
      if(!jump){
        v.x+=((x-record.x)/dt-v.x)*k
        v.y+=((y-record.y)/dt-v.y)*k
        v.z+=((z-record.z)/dt-v.z)*k
        const speed=Math.hypot(v.x,v.z)
        record.gain=ease(record.gain,limit((speed-record.speed)/dt,-12,12),dt,.5)
        record.speed=speed
      }
      record.x=x;record.y=y;record.z=z
    }
    record.seen++
    record.p=plane.p
    record.q=plane.q
    return record
  }
  step(ear,loops,arena,player,t){
    const list=arena?this.gather(arena):null,dt=limit(t-(this.time??t),0,.25)
    this.time=t
    this.clock+=dt*ear.voices.rate
    if(list?.length||this.planes.size||this.trailing())this.follow(ear,loops,list??[],player,dt,t)
    else this.quiet(loops)
    this.foam(ear,loops,arena)
    this.ground(ear,loops,arena,t)
  }
  // What a plane sent out before it left is still on its way.
  trailing(){return this.jets.trails.some(underway)||this.props.trails.some(underway)}
  quiet(loops){
    this.jets.follow(loops,null)
    this.props.follow(loops,null)
  }
  follow(ear,loops,list,player,dt,t){
    const {eye}=ear,own=player?.craft?.obj
    for(const plane of list){
      const dx=plane.p.x-eye.x,dz=plane.p.z-eye.z,far=Math.hypot(dx,plane.p.y-eye.y,dz)
      if(!(far<EARSHOT)||plane===own){this.planes.delete(plane);continue}
      const record=this.measure(plane,dt),floor=plane.p.z<NATURE.bottom?groundAt(plane.p.x,plane.p.z):0
      const flies=plane.p.y-floor>HIGH?1:0,spool=plane.pose?.spool
      const wanted=Number.isFinite(spool)?spool:thrust({air:flies,speed:record.speed,gain:record.gain,climb:record.v.y,state:plane.state})
      // An engine needs some seconds to come up, and less to go down.
      record.power=record.power===null?wanted:ease(record.power,wanted,dt,wanted>record.power?1.5:.8)
      record.reverse=ease(record.reverse,finite(plane.pose?.reverse,wanted===REVERSE&&!flies?1:0),dt,.7)
      record.air=ease(record.air,flies*limit(record.speed/80,0,1.2),dt,.5)
      record.far=far
    }
    for(const plane of this.planes.keys())if(!list.includes(plane))this.planes.delete(plane)
    if(t>=this.look){this.look=t+LOOK;this.choose()}
    this.trail(ear,loops,this.jets,turbofan,'fan',t)
    this.trail(ear,loops,this.props,propellers,'prop',t)
  }
  // The loudest of them get the trails.
  choose(){
    for(const record of this.planes.values()){
      const {craft,power,far}=record
      // The first looks at it still have no speed.
      if(power<.1||record.seen<4)continue
      const lead=craft.prop?this.props:this.jets,score=craft.loud*(.2+power)/(1+far/200)
      record.score=score
      if(lead.trails.some(a=>a.source?.plane===record.plane))continue
      let free=lead.trails.find(a=>!a.source)
      if(!free){
        free=lead.trails.reduce((a,b)=>finite(a.source.score)<finite(b.source.score)?a:b)
        if(!(score>finite(free.source.score)*1.6)||free===lead.lead)continue
      }
      free.begin(record)
    }
  }
  trail(ear,loops,lead,measure,kind,t){
    for(const trail of lead.trails){
      const {source}=trail
      if(!source||trail.over)continue
      // Gone, out of reach or parked: what is on its way still arrives.
      if(this.planes.get(source.plane)!==source||source.power<.06){trail.over=true;continue}
      trail.add(this.clock,PAST,source.power,source.reverse,source.air)
    }
    const best=lead.follow(loops,lead.choose(ear,this.clock+lead.ahead*ear.voices.rate,t,measure))
    if(!best)return
    this[kind](best,lead.layers)
    lead.tail=.6
    lead.play(loops,lead.glide)
  }
  fan({now,from,source,roar,jet,buzz,whine},layers){
    const power=now[10],reverse=now[11],{pitch}=source.craft,bend=from.rate
    Object.assign(layers['liner roar'],{level:roar,hz:(130+90*reverse)*bend,pitch:(.74+.2*power)*pitch})
    Object.assign(layers['liner jet'],{level:jet,hz:(430+420*power+260*reverse)*bend})
    Object.assign(layers['liner buzz'],{level:buzz,hz:900*bend,pitch:(.55+.5*power)*pitch})
    Object.assign(layers['liner whine'],{level:whine,hz:WHINE*(1+.4*power)*pitch*bend,pitch:(.95+.6*power)*pitch})
  }
  prop({now,from,source,beat,wash},layers){
    const power=now[10],{pitch}=source.craft,bend=from.rate
    Object.assign(layers['prop beat'],{level:beat,hz:260*bend,pitch:(.62+.42*power)*pitch})
    Object.assign(layers['prop wash'],{level:wash,hz:(520+300*power)*bend})
  }
  // The foam cannon of a crash tender, which the player may drive into the city.
  foam(ear,loops,arena){
    const jets=arena?.ramp?.brigade?.jets
    if(!jets?.length)return loops.hush(FOAM,.15)
    const {eye}=ear,far=t=>(t.nozzle.x-eye.x)**2+(t.nozzle.z-eye.z)**2
    let best=jets[0]
    for(const t of jets)if(far(t)<far(best))best=t
    afar(ear,best.nozzle,11,this.hose)
    loops.set('foam cannon',{texture:'air',hz:1350,q:.2,level:.3,pitch:.92,smooth:.08,from:this.hose,solid:true,send:.15})
  }
  // What stands and drives on the apron, the loudspeakers and the horns.
  ground(ear,loops,arena,t){
    const {eye}=ear
    if(!arena||eye.z<330||eye.y>420){if(this.near)loops.hush(NAMES,.4);this.near=false;return}
    this.near=true
    this.parked(ear,loops)
    this.backing(ear,loops,arena)
    this.speak(ear,arena,t)
    const horn=HORNS.reduce((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)<Math.hypot(b.x-eye.x,b.z-eye.z)?a:b)
    if(t<this.alarm)afar(ear,horn,14,this.horn)
    loops.set('crash alarm',{texture:'klaxon',hz:900,q:.14,level:t<this.alarm?.4*Math.max(.25,this.horn.level):0,smooth:.05,from:this.horn,solid:true,send:.4})
  }
  parked(ear,loops){
    let best=null,near=APRON
    for(const record of this.planes.values()){
      if(record.power>=.3||record.air>.1||record.craft.prop&&record.power<.1)continue
      if(record.far<near){near=record.far;best=record}
    }
    if(best)afar(ear,best.p,12,this.gate)
    const {gate}=this,runs=best?limit(.4+3*finite(best.power),.4,1)*best.craft.loud**.5*(1-near/APRON)**.5:0,pitch=best?.craft.pitch??1
    loops.set('gate whine',{texture:'jetidle',hz:2300*pitch,q:.16,level:.45*runs*gate.high,pitch:(.86+.5*finite(best?.power))*pitch,smooth:.35,from:gate})
    loops.set('gate wind',{texture:'jetidle',hz:320,q:.2,level:.32*runs*gate.level*(.4+.6*gate.high),pitch:.55,smooth:.4,from:gate})
  }
  // Whoever drives backwards on the apron: see ramp-fleet.js.
  backing(ear,loops,arena){
    const units=arena.ramp?.fleet?.units,{rear}=this
    rear.length=0
    if(units)for(const u of units)if(u.v>.25&&u.goal<u.s&&u.car?.p)rear.push(u.car)
    if(!rear.length&&!loops.live.has('back up'))return
    loops.set('back up',{texture:'beeper',hz:1300,q:.3,level:.17,smooth:.04,from:nearest(ear,rear,any,34),send:.15})
  }
  speak(ear,arena,t){
    const {eye}=ear,{speaker}=this
    let share=0
    for(const hall of TERMINALS){
      const dx=Math.max(0,Math.abs(eye.x-hall.x)-hall.w*.5),dz=Math.max(0,Math.abs(eye.z-hall.z)-hall.d*.5),out=Math.hypot(dx,dz)
      share=Math.max(share,1/(1+(out/22)**2))
    }
    // While the hall is cleared the voice has only one thing to say.
    const leave=finite(arena.concourse?.alarm)>0
    if(leave!==this.leave){this.leave=leave;this.call=null}
    if(eye.y>34||share<.12||t<this.alarm&&!leave){this.call=null;return}
    this.call??=t+(leave?random(7,9):random(3,10))
    if(t<this.call)return
    this.call=t+(leave?random(11,16):random(24,52))
    if(arena.power?.lit&&!arena.power.lit(eye.x,eye.z))return
    const a=random(0,TAU)
    speaker.x=eye.x+Math.cos(a)*9;speaker.y=eye.y+4;speaker.z=eye.z+Math.sin(a)*9
    ear.play(leave?'terminalAlarm':'flightCall',speaker,share)
  }
}
const underway=trail=>!!trail.source
const any=()=>true
