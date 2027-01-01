import {clamp} from './common.js'
import {leaveFriend,takeArm,part,hide} from './crowd-company.js'

// What a person is doing, as a small integer for the code that draws them.
// a.look is the point they are looking at. Never renumber these values.
export const MOOD={
  CALM:0,        // walks, or waits at a crossing
  STARTLED:1,    // stands still and looks up
  FILMING:2,     // stands and holds up a phone
  FLEEING:3,     // runs
  COUGHING:4,    // bent forward in thick dust, a sleeve over the mouth
  LIMPING:5,     // walks on, sparing one leg (a.limp from 0 to 1, a.limpSide)
  HELPING:6,     // bends down to a.partner and pulls them up
  WATCHING:7,    // stands behind a cordon with the others
  FALLEN:8,      // on the ground, getting up while a.down runs out
  SHELTERING:9,  // crouches in a doorway
  TREATING:10,   // responder kneels beside a.partner
  SEARCHING:11,  // responder lifts rubble at the edge of a ruin
  GUARDING:12,   // officer holds a cordon, facing away from the ruin
  TALKING:13,    // stands and talks with a.friend
  POINTING:14,   // stands and shows the others what has happened
  WORKING:15,    // stands at some work, with the hands of a.hands (see ATTITUDES)
  WAITING:16     // in line, on a seat or at a belt, see crowd-spots.js
}
const {CALM,STARTLED,FILMING,FLEEING,COUGHING,LIMPING,HELPING,WATCHING,FALLEN,SHELTERING,TALKING,POINTING}=MOOD
const sq=(x,z)=>x*x+z*z

// Everybody keeps one character for good. The golden ratio spreads the traits
// evenly over neighbours, without touching the random streams of the routes.
export const traitOf=id=>id*.6180339887%1
const FREEZES=.26,FILMS=.36,POINTS=.4,CLUMSY=.93
const CLOSE=18,SHOVED=2.1

// Everybody starts at a bang, less so from further away. It passes in under a
// second, whatever they do in the meantime, see crowd-fright.js.
export function startle(crowd,a){
  const {now}=crowd.clock
  if(now-a.jolt<1&&a.jolt)return
  const x=a.threat.x-a.p.x,z=a.threat.z-a.p.z,d=Math.sqrt(sq(x,z)),k=clamp(1.2-d/70,.3,1)/(d||1)
  a.jolt=now
  a.joltX=x*k
  a.joltZ=z*k
}

export function readMood(a,time){
  if(a.down>0)return FALLEN
  if(a.act)return a.act
  if(a.dusted>time)return COUGHING
  if(a.panic>0)return FLEEING
  return a.limp>0?LIMPING:CALM
}

// Stand still for a while and look at something.
export function begin(a,act,seconds,look){
  a.act=act
  a.wait=seconds
  if(!look)return
  a.look.copy(look)
  const d=Math.sqrt(sq(look.x-a.p.x,look.z-a.p.z))
  a.nod=-clamp(Math.atan2(look.y-a.p.y-1.5,d+1),-.1,.7)
}
export function interrupt(a){
  a.act=a.nod=a.wait=0
  a.spot=null
  // Their place is free for somebody else.
  if(a.stay){
    a.stay.who=null
    a.stay=null
  }
  if(a.friend)leaveFriend(a)
  if(!a.show)return
  a.show.watchers--
  a.show=null
}
// Rejoin the street from wherever this pause took place.
export function moveOn(crowd,a){
  const strayed=a.act===WATCHING||a.act===SHELTERING||!a.from,corner=a.stay?.group.node
  if(a.show)a.bored=crowd.time+120
  interrupt(a)
  if(corner){
    a.from=null
    a.dest=corner
    return
  }
  if(!strayed)return
  // On to the closest corner, or back to the one that they have left for this if there
  // is a wall in between.
  const left=a.from!==null&&a.from===a.dest?a.from:null,next=crowd.nearest(a.p)
  a.dest=left?.rest?.solids?.blocked(a.p.x,a.p.z,next.p.x,next.p.z,.35)?left:next
  a.from=null
}

// The first seconds after an alarm. Everyone close to the danger, or below
// something that is about to fall, runs. Further away some freeze and look
// up, and a few hold up a phone. Nobody falls for it twice in a row.
export function hesitate(crowd,a){
  const again=crowd.time<a.shaken,smoke=a.sight
  a.sight=false
  if(!smoke&&!a.dead)startle(crowd,a)
  a.shaken=crowd.time+40
  if(again||a.role!=='civilian'||a.crossing||a.exit||a.evacuating||a.indoor||a.airborne||a.injury||a.limp>0)return
  const d2=sq(a.p.x-a.threat.x,a.p.z-a.threat.z),t=a.trait
  if(d2<40**2&&t>CLUMSY)a.tripAt=crowd.time+.9+(t-CLUMSY)*24
  if(d2<CLOSE*CLOSE||crowd.danger.strip(a.p.x,a.p.z))return
  // Everybody stares at smoke for a moment, longer from further away.
  if(smoke){
    begin(a,STARTLED,.25+.45*(t*5%1)+Math.sqrt(d2)/400,a.threat)
    return
  }
  if(t>=FILMS){
    if(t<POINTS&&d2>35**2)begin(a,POINTING,1.6+(t-FILMS)*50,a.threat)
    else hide(crowd,a)
    return
  }
  if(t<FREEZES)begin(a,STARTLED,.85+t*4,a.threat)
  else if(d2>28**2)begin(a,FILMING,2.6+(t-FREEZES)*36,a.threat)
}

const HELP_WITHIN=8,MAX_FALLEN=12
export function trip(crowd,a,seconds){
  if(a.down>0||a.dead||a.indoor||a.airborne||a.injury||a.role!=='civilian'||crowd.fallen.length>=MAX_FALLEN)return false
  letGo(a)
  part(a)
  interrupt(a)
  a.down=seconds
  a.fell=crowd.clock.now
  a.tripAt=a.due=0
  a.v.multiplyScalar(.4)
  crowd.fallen.push(a)
  return true
}
export function letGo(a){
  const b=a.partner
  if(!b)return
  a.partner=null
  if(b.partner!==a)return
  b.partner=null
  interrupt(b)
}
// Someone died or left. Nobody holds on to them or counts them any more.
export function forget(crowd,a){
  letGo(a)
  part(a)
  interrupt(a)
  const i=crowd.fallen.indexOf(a)
  if(i<0)return
  a.down=0
  crowd.fallen.splice(i,1)
}
// Getting up takes a moment, and less with a hand from somebody else.
export function rise(crowd,a,dt){
  const mate=a.partner,helped=mate?.act===HELPING
  a.down-=dt*(helped?2.4:1)
  a.recover=Math.max(a.recover,.48)
  if(a.down>0)return
  forget(crowd,a)
  if(a.trait*7%1>=.4)return
  limp(crowd,a,.5,35)
  // Whoever has pulled them up lends them an arm for the way.
  if(helped&&mate.role==='civilian')takeArm(mate,a)
}
export function limp(crowd,a,amount,seconds){
  a.limp=Math.max(a.limp,amount)
  a.limpUntil=Math.max(a.limpUntil,crowd.time+seconds)
  a.limpSide=a.injury?.side??a.limpSide
}

// One in five stops for someone on the ground nearby.
function noticeFallen(crowd,a){
  for(const b of crowd.fallen){
    if(b===a||b.partner||b.down<.7||sq(a.p.x-b.p.x,a.p.z-b.p.z)>HELP_WITHIN**2)continue
    a.partner=b
    b.partner=a
    a.spot=b.p
    return
  }
}
function assist(a){
  const b=a.partner,x=b.p.x-a.p.x,z=b.p.z-a.p.z
  if(b.down<=0||b.dead){
    letGo(a)
    interrupt(a)
    return
  }
  if(x*x+z*z<1.1)begin(a,HELPING,.4,b.p)
}

// Everything that can hold up a civilian on foot. Returns how fast they still
// move, as a share of their normal pace.
export function burden(crowd,a){
  const {time}=crowd
  if(a.act&&a.wait<=0&&!a.partner)moveOn(crowd,a)
  // Whoever is carried along by the others stops gaping and runs with them.
  else if(a.act&&a.panic>0&&a.speed>SHOVED&&!a.partner)interrupt(a)
  // A patient holds still for the medic. Anyone else with a partner helps.
  if(a.partner){if(a.act!==FALLEN)assist(a)}
  else if(a.panic>0&&!a.act){
    if(a.tripAt&&time>=a.tripAt){
      a.tripAt=0
      if(a.speed>3)trip(crowd,a,1.7+a.trait*1.4)
    }
    if(crowd.fallen.length&&a.trait>.78&&!a.crossing&&!a.exit&&!a.strip&&!a.escort)noticeFallen(crowd,a)
  }else if(crowd.fallen.length&&a.trait>.5&&!a.act&&!a.spot&&!a.crossing&&!a.exit&&!a.evacuating&&!a.escort&&a.limp<=0)noticeFallen(crowd,a)
  let pace=1
  if(a.limp>0){
    if(time>=a.limpUntil)a.limp=0
    else pace-=(a.escort?.3:.55)*a.limp
  }
  if(a.dusted>time){
    pace*=.45
    a.recover=Math.max(a.recover,.15)
  }
  return pace
}
// Begin the pause that was planned for the place that was just reached.
export function arrive(a){
  if(a.partner||sq(a.spot.x-a.p.x,a.spot.z-a.p.z)>.3)return
  a.spot=null
  begin(a,a.spotAct,a.spotFor,a.spotLook)
}
export function goTo(a,spot,act,seconds,look=null){
  a.spot=spot
  a.spotAct=act
  a.spotFor=seconds
  a.spotLook=look
}
