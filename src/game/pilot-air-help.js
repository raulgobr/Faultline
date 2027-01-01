import {vec,clamp} from './common.js'
import {groundAt} from './world.js'
import {RUNWAYS} from './airfield-plan.js'
import {inputLabel} from './input-names.js'
import {LIFTOFF} from './pilot-air-jet.js'

// What somebody who has never flown has to know, at the moment when it matters: where
// an aircraft waits, how it leaves the ground, how it comes down again, and that one
// can get out of it on the way. hangar.js passes the cards and the marks on.
const NEAR=230,CLOSE=9      // metres within which a waiting one is marked. Closer than
                            // that the prompt says it all
// The mark must never be in the way. It leads for LEAD seconds at the start of a game
// and when an aircraft comes within BESIDE metres, on TIMES occasions altogether, and
// never again after the first flight. Nobody wants it with stars, next to a collapse
// or with a weapon at work.
const LEAD=20,BESIDE=60,LEFT=85,TIMES=3
const CALM=8                // seconds without a shot or a collapse
const AIM=60                // metres within which a weapon that points at something counts
const LEARNED=3             // seconds in the air that make a first flight
const LESSON=9              // seconds in the air that the first hints stay
const REMIND=7              // seconds after a landing
const ROTOR=.82             // of its speed carries the helicopter
const WHEELS=104,LOW=70     // m/s and metres below which the wheels of the jet come out
const HIGH=260,FAR=3000     // a jet further up or away than this is not about to land
const INSET=110             // metres from the end of the runway to where one aims
const WAITS={helicopter:'Helicopter',jet:'Fighter jet'}
const SHOTS=new Set(['shoot','auto','throw','meteor','well','blast','chargeSet','chargeBlow'])
const none={}

const spot=vec()
const rotorCard=(s,flown,since,knows)=>{
  const id='flight',title='Helicopter',key=inputLabel
  if(s.blades<4)return null
  if(s.down){
    if(since<REMIND)return {id,title:'Landed',text:`${key('KeyZ')} gets you out`,tone:'good'}
    if(knows)return null
    if(s.power<ROTOR)return {id,title,text:'The rotor spins up',bar:s.power/ROTOR}
    return flown<1?{id,title,text:`${key('Space')} lifts off`,tone:'good'}:null
  }
  return !knows&&flown<LESSON?{id,title,text:`${key('Move')} flies, ${key('Look').toLowerCase()} turns, ${key('KeyC')} sinks`}:null
}
const jetCard=(s,flown,since,knows)=>{
  const id='flight',key=inputLabel,{speed}=s
  if(s.ground){
    // After a landing it only starts again with the throttle open.
    if(since<Infinity&&s.power<.25)return speed>3?{id,title:'Landed',text:`Hold ${key('KeyS')} to brake`,bar:clamp(speed/LIFTOFF,0,1)}:
      since<REMIND*3?{id,title:'Landed',text:`${key('KeyZ')} gets you out`,tone:'good'}:null
    const fast=speed>=LIFTOFF
    return {id,title:'Take-off',text:fast?`${key('Space')} lifts off`:`Hold ${key('KeyW')} and ${key('ShiftLeft')}, straight ahead`,
      bar:clamp(speed/LIFTOFF,0,1),tone:fast?'good':'info'}
  }
  if(landing(s)){
    if(s.out>.85)return {id,title:'Landing',text:'Wheels out. Look at the start of the runway',tone:'good'}
    return {id,title:'Landing',text:speed>WHEELS?'Slow down until the wheels come out':`Below ${LOW} m the wheels come out`,
      bar:clamp(1-(speed-WHEELS)/100,0,1)}
  }
  return !knows&&flown<LESSON?{id,title:'Fighter jet',text:`${key('Look')} steers, ${key('KeyA')} and ${key('KeyD')} roll, ${key('KeyS')} slows down`}:null
}
// Whoever closes the throttle near the ground wants to come down.
const landing=s=>!s.ground&&s.power<.15&&s.height<HIGH

export function makeLessons(arena,player){
  const flown={helicopter:0,jet:0}
  let craft=null,knows=false,aloft=false,landed=-Infinity
  let next=null,until=null,close=false,counted=false,loud=-Infinity,aimed=0
  // Kept with the career, so that nobody is led there again in the next game.
  let own=none
  const known=()=>arena.career?.change?arena.career.flights??none:own
  function note(part){
    const {career}=arena
    if(career?.change)career.change(record=>{record.flights={...record.flights,...part(record.flights??none)}})
    else own={...own,...part(own)}
  }
  // The free sandbox leads nobody anywhere, and knows no career that tells who has flown.
  const busy=()=>!!(arena.response?.level||arena.held||arena.beam||arena.melee||player.seek?.found||player.slow||player.cleanView||
    arena.falling.length||arena.time<Math.max(loud,arena.unsettled??-Infinity)+CALM||
    arena.missions?.run||arena.disasters?.active||arena.score?.mode==='sandbox')
  // Something close has been in the sights for longer than a glance, and not `u` itself.
  function aiming(u){
    const hit=arena.physics.ray(player.eye,player.dir,AIM,null,true)
    aimed=hit&&hit.obj!==u&&hit.obj.kind!=='ground'?aimed+1:0
    return aimed>1
  }
  // The end of a runway that is closest to the jet, and the way along it.
  function runway(p){
    if(!arena.city.areas?.some(a=>a.id==='airfield'))return null
    let least=FAR,found=false
    for(const {z,x0,x1} of RUNWAYS)for(const [x,way] of [[x0,1],[x1,-1]]){
      const d=Math.hypot(x-p.x,z-p.z)
      if(d>=least)continue
      least=d
      found=true
      spot.set(x+way*INSET,1,z)
    }
    return found?spot:null
  }
  return {
    step(dt){
      if(player.craft!==craft){
        craft=player.craft
        aloft=false
        landed=-Infinity
        knows=!!craft?.wings&&!!known()[craft.wings]
      }
      if(!craft?.wings)return
      const {wings,flight:s}=craft,up=wings==='jet'?!s.ground:!s.down
      if(up){
        flown[wings]+=dt
        if(flown[wings]>LEARNED&&!known()[wings])note(()=>({[wings]:1}))
      }else if(aloft)landed=arena.time
      aloft=up
    },
    // Twice a second: whether to point one out, and which.
    look(stands){
      next=null
      const {led=0,helicopter,jet}=known(),now=arena.time
      if(player.craft||player.vanished||helicopter||jet)return
      let u=null,least=NEAR*NEAR
      for(const {entry} of stands){
        const d=entry?.obj.body?entry.obj.p.distanceToSquared(player.eye):Infinity
        if(d<least){least=d;u=entry.obj}
      }
      const comes=!close&&least<BESIDE*BESIDE
      close=least<(close?LEFT*LEFT:BESIDE*BESIDE)
      if(until===null||comes){
        // Whoever follows the mark is still on the same occasion.
        if(!(now<until))counted=false
        until=now+LEAD
      }
      if(!u||least<CLOSE*CLOSE||now>until||!counted&&led>=TIMES||busy()||aiming(u))return
      if(!counted){
        counted=true
        note(was=>({led:(was.led??0)+1}))
      }
      next=u
    },
    heard(kind){if(SHOTS.has(kind))loud=arena.time},
    card(){
      const c=player.craft
      if(!c?.wings)return null
      return (c.wings==='jet'?jetCard:rotorCard)(c.flight,flown[c.wings],arena.time-landed,knows)
    },
    marks(add){
      const c=player.craft
      if(c){
        if(c.wings!=='jet'||!landing(c.flight))return
        const p=runway(c.obj.p)
        if(p)add(p,'Runway','good')
        return
      }
      if(next?.body)add(spot.copy(next.p).setY(next.p.y+2.4),WAITS[next.kind==='fighter'?'jet':'helicopter'],'info')
    },
    // Out of it in the air, on purpose or not.
    out(name,lost){
      if(player.eye.y-groundAt(player.eye.x,player.eye.z)<14)return
      arena.emit('notice',player.eye.clone(),1,null,{text:lost?name+' lost':'Bailed out',
        sub:`You glide down, ${inputLabel('Space')} flies on`,tone:lost?'bad':'info'})
    }
  }
}
