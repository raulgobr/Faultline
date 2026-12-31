import {vec,clamp} from './common.js'
import {inputLabel} from './input-names.js'
import {LIFTOFF} from './pilot-air-jet.js'

// What somebody who has never flown has to know, at the moment when it matters: where
// an aircraft waits, how it leaves the ground, how it comes down again, and that one
// can get out of it on the way. hangar.js passes the cards and the marks on.
const NEAR=230,CLOSE=9      // metres within which a waiting one is marked. Closer than
                            // that the prompt says it all
const TOLD=40               // seconds for which it is, in one run
const LESSON=9              // seconds in the air that the first hints stay
const REMIND=7              // seconds after a landing
const ROTOR=.82             // of its speed carries the helicopter
const WHEELS=104,LOW=70     // m/s and metres below which the wheels of the jet come out
const HIGH=260,FAR=3000     // a jet further up or away than this is not about to land
const INSET=110             // metres from the end of the runway to where one aims
const WAITS={helicopter:'Helicopter',jet:'Fighter jet'}

const spot=vec()
const rotorCard=(s,flown,since)=>{
  const id='flight',title='Helicopter',key=inputLabel
  if(s.blades<4)return null
  if(s.down){
    if(since<REMIND)return {id,title:'Landed',text:`${key('KeyZ')} gets you out`,tone:'good'}
    if(s.power<ROTOR)return {id,title,text:'The rotor spins up',bar:s.power/ROTOR}
    return flown<1?{id,title,text:`${key('Space')} lifts off`,tone:'good'}:null
  }
  return flown<LESSON?{id,title,text:`${key('Move')} flies, ${key('Look').toLowerCase()} turns, ${key('KeyC')} sinks`}:null
}
const jetCard=(s,flown,since)=>{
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
  return flown<LESSON?{id,title:'Fighter jet',text:`${key('Look')} steers, ${key('KeyA')} and ${key('KeyD')} roll, ${key('KeyS')} slows down`}:null
}
// Whoever closes the throttle near the ground wants to come down.
const landing=s=>!s.ground&&s.power<.15&&s.height<HIGH

export function makeLessons(arena,player){
  const flown={helicopter:0,jet:0},told={helicopter:0,jet:0},next={helicopter:null,jet:null}
  let craft=null,aloft=false,landed=-Infinity
  // The end of a runway that is closest to the jet, and the way along it.
  function runway(p){
    let near=null,far=null,least=FAR,most=0
    for(const a of arena.city.places??[])if(a.kind==='runway'){
      const d=Math.hypot(a.x-p.x,a.z-p.z)
      if(d<least){least=d;near=a}
      if(d>most){most=d;far=a}
    }
    if(!near)return null
    const length=Math.hypot(far.x-near.x,far.z-near.z),in_=length>2*INSET?INSET/length:0
    return spot.set(near.x+(far.x-near.x)*in_,1,near.z+(far.z-near.z)*in_)
  }
  return {
    flown,
    step(dt){
      if(player.craft!==craft){
        craft=player.craft
        aloft=false
        landed=-Infinity
      }
      if(!craft?.wings)return
      const {wings,flight:s}=craft,up=wings==='jet'?!s.ground:!s.down
      if(up)flown[wings]+=dt
      else if(aloft)landed=arena.time
      aloft=up
    },
    // Twice a second: which of them to point out.
    look(stands,passed){
      for(const kind in next){
        next[kind]=null
        if(player.craft||player.vanished||flown[kind]>0||told[kind]>TOLD)continue
        let least=NEAR*NEAR
        for(const {kind:other,entry} of stands){
          const u=other===kind?entry?.obj:null,d=u?.body?u.p.distanceToSquared(player.eye):Infinity
          if(d<least){least=d;next[kind]=u}
        }
        if(next[kind])told[kind]+=passed
        if(least<CLOSE*CLOSE)next[kind]=null
      }
    },
    card(){
      const c=player.craft
      if(!c?.wings)return null
      return (c.wings==='jet'?jetCard:rotorCard)(c.flight,flown[c.wings],arena.time-landed)
    },
    marks(add){
      const c=player.craft
      if(c){
        if(c.wings!=='jet'||!landing(c.flight))return
        const p=runway(c.obj.p)
        if(p)add(p,'Runway','good')
        return
      }
      for(const kind in next){
        const u=next[kind]
        if(u?.body)add(spot.copy(u.p).setY(u.p.y+2.4),WAITS[kind],'info')
      }
    },
    // Out of it in the air, on purpose or not.
    out(name,lost){
      if(player.eye.y<14)return
      arena.emit('notice',player.eye.clone(),1,null,{text:lost?name+' lost':'Bailed out',
        sub:`You glide down. ${inputLabel('Space')} flies on`,tone:lost?'bad':'info'})
    }
  }
}
