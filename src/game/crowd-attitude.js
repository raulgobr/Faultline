import {clamp} from './common.js'
import {MOOD} from './crowd-mood.js'
import {smooth} from './crowd-gait.js'
import {TOW} from './crowd-haul.js'

// What the hands and the trunk are busy with while the legs stand or walk.
// Every attitude is one row of numbers, so easing from one into the next is
// the same sum for all of them. A hand is a weight, a place, the way its elbow
// points and a grip, all counted outwards from its own side of the body.
// Places move with the chest, `floor` ties them to the ground under the hips.
const HAND=14
export const GRIP=7,FACE=13,RIGHT=HAND
export const SQUAT=28,TILT=29,LEAN=30,TWIST=31,NOD=32,GAZE=33,SHRUG=34,KNEEL=35,FLOOR=36,PHONE=37
const SIZE=38
// A grip says where the fingers are drawn to from the line of the forearm,
// the longer the firmer, then where the palm faces, and 1 if place and grip
// are counted from the middle of the skull: they stay there when it turns.
const HANG=[0,0,0,-1,0,-.5,0],POCKET=[0,-1,.2,-1,0,0,0],BODY=[0,0,0,0,-.1,-1,0],FOLDED=[-.3,0,-.6,0,-.2,-1,0]
const HIP=[-.2,-.1,.9,-1,0,-.3,0],LOW=[-.3,-.6,0,0,0,-1,0],BACK=[-.2,-.5,.1,0,0,-1,0]
const SCREEN=[0,.5,.3,0,.5,-.85,0],EAR=[-.35,1.2,-.6,-1,0,-.15,1],LENS=[.1,.5,-.1,0,.1,-1,0]
const MOUTH=[-.2,.4,-.1,0,.1,-1,1],FIST=[-.7,.2,0,0,-.1,-1,1],BROW=[-1.1,-.5,.35,0,-1,.15,1],CROWN=[-.9,.2,-.2,-.3,-1,0,1]
const OVER=[-.5,.1,-.6,-.2,-1,0,1],AWAY=[0,1.2,-.2,0,.1,1,0],KNEE=[-.25,0,.6,0,-.7,-.7,0],DOWN=[0,.3,.7,0,-1,.1,0]
const OPEN=[.1,.1,.4,-.6,.8,-.1,0],POINTED=[0,0,0,-.5,-.85,0,0],BAR=[-.2,-.5,.2,-.3,-1,0,0]
const FREE=[0,.2,0,.05,.5,-1,-.5,...HANG]
function row(main,other,body={}){
  const q=new Float64Array(SIZE)
  // The left hand comes first. Most people do things with the right one.
  q.set(other||FREE,0)
  q.set(main||FREE,HAND)
  q[SQUAT]=body.squat||0;q[TILT]=body.tilt||0;q[LEAN]=body.lean||0;q[TWIST]=body.twist||0
  q[NOD]=body.nod||0;q[GAZE]=body.gaze||0;q[SHRUG]=body.shrug||0;q[KNEEL]=body.kneel||0
  q[FLOOR]=body.floor||0;q[PHONE]=body.phone||0
  return q
}
function mirror(q){
  const m=q.slice()
  m.set(q.subarray(HAND,2*HAND),0)
  m.set(q.subarray(0,HAND),HAND)
  m[LEAN]=-q[LEAN];m[TWIST]=-q[TWIST];m[GAZE]=-q[GAZE]
  return m
}
const rows=[row()],pace=[2.4]
// `quick`: how many of these changes fit into a second.
const add=(quick,main,other,body)=>{rows.push(row(main,other,body));pace.push(quick);return rows.length-1}
export const NONE=0
const CROSSED=add(1.5,[1,-.1,.335,.17,.9,-1,.25,...FOLDED],[1,-.085,.275,.2,.9,-1,.3,...FOLDED],{tilt:-.02})
const HIPS=add(1.5,[1,.17,.085,.02,1,.05,-.45,...HIP],[1,.17,.085,.02,1,.05,-.45,...HIP],{tilt:-.03})
const ONE_HIP=add(1.5,[1,.17,.085,.02,1,.05,-.45,...HIP],null,{lean:-.03})
const POCKETS=add(1.6,[1,.185,-.015,.07,.55,-.2,-1,...POCKET],[1,.185,-.015,.07,.55,-.2,-1,...POCKET],{shrug:.012,tilt:.02})
const ONE_POCKET=add(1.6,[1,.185,-.015,.07,.55,-.2,-1,...POCKET])
const CLASPED=add(1.5,[1,.035,.012,.185,.8,-.3,-.5,...LOW],[1,.02,0,.2,.8,-.3,-.5,...LOW])
const BEHIND=add(1.5,[1,.03,.045,-.16,.9,-.1,-.4,...BACK],[1,.04,.06,-.17,.9,-.1,-.4,...BACK],{tilt:-.04})
const READ=add(1.7,[1,.045,.34,.26,.5,-1,-.1,...SCREEN],null,{nod:.4,tilt:.03,phone:1})
const TYPE=add(1.7,[1,.045,.32,.26,.5,-1,-.1,...SCREEN],[1,.03,.315,.265,.5,-1,-.1,...SCREEN],{nod:.42,tilt:.04,phone:1})
const CALL=add(1.8,[1,.13,-.094,.035,.45,-1,.25,...EAR],null,{nod:.05,phone:1})
const STRAP=add(1.6,[1,.1,.39,.125,.55,-1,-.1,...LOW])
const FILM=add(2,[1,.05,.51,.34,.55,-1,.1,...LENS],null,{phone:1})
const FILM_BOTH=add(2,[1,.065,.52,.34,.7,-1,.1,...LENS],[1,.085,.47,.33,.7,-1,.1,...LENS],{phone:1})
const POINT=add(2.6,[1,.16,.48,.56,.5,-1,0,...POINTED],null,{twist:.1})
const SHADE=add(2.2,[1,.11,.06,.07,1,-.1,.2,...BROW],null)
const GASP=add(3,[1,.06,-.145,.105,.5,-1,.2,...MOUTH],[1,.055,-.16,.11,.5,-1,.2,...MOUTH],{shrug:.02})
const HEAD=add(2.6,[1,.1,.09,-.005,1,.1,.1,...CROWN],[1,.1,.09,-.005,1,.1,.1,...CROWN],{tilt:-.03})
const FREEZE=add(4,[1,.17,.33,.27,.5,-1,-.2,...AWAY],[1,.18,.3,.25,.5,-1,-.2,...AWAY],{shrug:.03,tilt:-.07,squat:.05})
const COUGH=add(2.6,[1,.055,-.1,.13,.6,-1,.3,...FIST],[1,.07,.17,.15,.7,-.6,-.4,...BODY],{tilt:.3,nod:.2,squat:.07})
const SLEEVE=add(2.6,[1,-.1,-.08,.145,.8,.25,.9,0,0,0,0,-.3,-1,1],null,{tilt:.16,nod:.12})
const WINDED=add(1.5,[1,.13,.53,.24,.7,.1,-.7,...KNEE],[1,.13,.53,.24,.7,.1,-.7,...KNEE],{squat:.3,tilt:.95,nod:-.45,floor:1})
const HELP=add(2.2,[1,.06,.62,.5,.6,-.6,-.5,...OPEN],[1,.1,.56,.48,.6,-.6,-.5,...OPEN],{squat:.35,tilt:.55,floor:1})
const TREAT=add(1.8,[1,.09,.36,.5,.6,-.3,-.6,...DOWN],[1,.1,.33,.47,.6,-.3,-.6,...DOWN],{squat:1,kneel:1,tilt:.33,floor:1})
// Down on one knee, with both hands on the leg that hurts, until help comes.
const REST_LEG=add(1.6,[1,-.06,.56,.33,.6,.1,-.7,...KNEE],[1,.13,.5,.37,.6,.1,-.7,...KNEE],{squat:1,kneel:1,tilt:.3,nod:-.1,floor:1})
const SEARCH=add(1.8,[1,.15,.24,.56,.6,-.2,-.6,...DOWN],[1,.17,.2,.52,.6,-.2,-.6,...DOWN],{squat:1,kneel:1,tilt:.42,floor:1})
const BELT=add(1.6,[1,.135,.06,.115,.8,-.1,-.8,...LOW],[1,.135,.06,.115,.8,-.1,-.8,...LOW],{tilt:-.03})
const HALT=add(2.4,[1,.2,.47,.46,.5,-1,-.1,...AWAY],[1,.135,.06,.115,.8,-.1,-.8,...LOW])
const CROUCH=add(3,[1,.055,.1,.02,.9,.3,.7,...OVER],[1,.055,.09,.01,.9,.3,.7,...OVER],{squat:1.15,tilt:.3,nod:.35})
const HUDDLE=add(2.4,[1,-.03,.27,.31,.9,-.4,.4,...BODY],[1,-.02,.22,.33,.9,-.4,.4,...BODY],{squat:1.2,tilt:.25,nod:.1})
const TALK=add(2,[1,.13,.24,.22,.6,-1,-.4,...OPEN],[1,.14,.17,.2,.6,-1,-.4,...OPEN])
const TALK_ONE=add(2,[1,.13,.26,.23,.6,-1,-.4,...OPEN],[1,.185,-.015,.07,.55,-.2,-1,...POCKET])
// Both arms up, with a lit wand in each hand, and both hands at something overhead.
const STICK=[0,1.2,.1,-.2,0,-1,0]
const MARSHAL=add(2.4,[1,.3,.72,.1,1,-.35,-.1,...STICK],[1,.3,.72,.1,1,-.35,-.1,...STICK],{tilt:-.03})
const REACH=add(1.8,[1,.05,.78,.26,.8,-.5,0,0,1,0,0,0,1,0],[1,.05,.7,.24,.8,-.5,0,0,1,0,0,0,1,0],{tilt:-.06,nod:-.5})
// One arm up, from side to side. `a.wave` says how far it has come up from the lap.
const WAVE=add(2.4,[1,.3,.84,.12,1,-.35,-.1,...AWAY],null)
// Holds up somebody who limps, and the arm of the one who is held. The near
// hand is round their waist, the far one keeps their hand on the shoulder.
const CARRY=add(1.8,[1,-.1,.49,.22,.5,-1,-.2,...BODY],[1,.5,.14,-.13,.3,-.6,-1,.3,0,.4,0,0,1,0],{lean:-.06})
const HELD=add(1.8,[1,.42,.47,.05,.3,-.7,-1,0,-.8,.6,-.3,-.5,-.8,0],[1,.04,.12,.16,.7,-.6,-.4,...BODY],{lean:.1,tilt:.08,nod:.12})
// Both hands on the bars of a stretcher in front, and one on a bar behind.
const PUSH=add(2.4,[1,.25,0,.28,.5,-.4,-1,...BAR],[1,.25,0,.28,.5,-.4,-1,...BAR],{tilt:.15})
// A fist before the chest around the stick of an umbrella.
const UMBRELLA=add(3,[1,.1,.26,.2,.6,-1,-.2,-.1,.5,.25,-1,0,-.1,0],null,{tilt:.05,nod:.06})
const PULL=add(2.4,[1,.25,-.22,-.28,.4,-.2,-1,...BAR],null,{tilt:.05})
// A bag in the hand hangs straight down beside the leg, and one hand holds what
// lies on the shoulder.
const CARRY_BAG=add(1.8,[1,.2,-.17,.03,.3,-.2,-1,...HANG],null,{lean:-.02})
const SHOULDER=add(1.8,[1,.13,.43,.29,.7,-1,.1,...LOW],null,{tilt:.03})
// By the numbers in crowd-haul.js, from -1 on.
const TOWS=[PULL,NONE,PUSH,CARRY_BAG,SHOULDER]
const LEFT=rows.map(mirror)
export const REST=rows[NONE]
// Which hand does it is a matter of habit. Two who walk arm in arm use the one
// on the side of the other: these rows have the patient on the left.
const table=(a,who,id)=>(id===CARRY?a.grip>0:id===HELD?!(a.grip>0):who.hand<0)?rows:LEFT
export const ATTITUDES={PUSH,PULL,CROSSED,HIPS,POCKETS,READ,CALL,FILM,FILM_BOTH,POINT,GASP,FREEZE,COUGH,SLEEVE,WINDED,HELP,TREAT,SEARCH,HALT,CROUCH,TALK,CARRY,HELD,TYPE,MARSHAL,REACH}

// Something else every few seconds, the same for everyone who looks.
export function chance(n){
  n=Math.imul(n^n>>>15,0x2c1b3c6d)
  n=Math.imul(n^n>>>12,0x297a2d39)
  return ((n^n>>>15)>>>0)/4294967296
}
const from=(list,x)=>list[Math.min(list.length-1,x*list.length|0)]
const WAIT=[NONE,NONE,NONE,CROSSED,CROSSED,HIPS,ONE_HIP,POCKETS,POCKETS,ONE_POCKET,CLASPED,BEHIND,READ,READ,TYPE,CALL]
const LISTEN=[NONE,CROSSED,CROSSED,ONE_POCKET,ONE_HIP,CLASPED,POCKETS]
// On a seat: the hands in the lap, or a phone.
const SEATED=[NONE,NONE,NONE,CROSSED,READ,READ,TYPE,CALL]
const AUDIENCE=[CROSSED,CROSSED,HIPS,FILM,FILM_BOTH,FILM,GASP,POINT,HEAD,SHADE,CALL,NONE]
const SHOCK=[FREEZE,FREEZE,GASP,GASP,HEAD,SHADE,POINT]
const SHIFT=8.5
const slot=(who,now,scale=1)=>chance((Math.floor(now/SHIFT*scale+who.habit*9)*7919+who.seed*4096)|0)
// How long a turn to speak lasts. Two people who talk take it by turns.
const TURN=3.4
export const speaks=(a,now)=>(Math.floor(now/TURN)+(a.friend&&a.friend.id<a.id?1:0))%2===0

function busy(a,who,now){
  switch(a.act){
    case MOOD.STARTLED:return from(SHOCK,who.habit)
    case MOOD.FILMING:return who.beat>1.02?FILM_BOTH:FILM
    case MOOD.HELPING:return HELP
    case MOOD.TREATING:return TREAT
    case MOOD.SEARCHING:return SEARCH
    case MOOD.FALLEN:return REST_LEG
    case MOOD.WATCHING:return from(AUDIENCE,slot(who,now))
    case MOOD.GUARDING:return slot(who,now,1.7)<.3?HALT:BELT
    case MOOD.SHELTERING:return who.beat>1?CROUCH:HUDDLE
    case MOOD.TALKING:return speaks(a,now)?who.habit<.4?TALK_ONE:TALK:from(LISTEN,who.habit)
    case MOOD.POINTING:return POINT
    case MOOD.WAITING:return from(WAIT,slot(who,now))
    case MOOD.WORKING:return a.hands||NONE
  }
  return NONE
}
// Things that people do on the way. They keep them up for their whole walk.
function habit(who,style){
  const h=who.habit
  if(style.bag&&h>.55)return STRAP
  return h<.07?READ:h<.12?CALL:h<.21?POCKETS:h<.32?ONE_POCKET:NONE
}
function choose(a,pose,who,now,wind){
  if(a.airborne||a.injury||a.down>0)return NONE
  if(a.wave)return WAVE
  if(a.seated)return a.act===MOOD.WAITING&&a.lap?from(SEATED,slot(who,now,.5)):NONE
  if(a.escort)return a.limp>0?HELD:CARRY
  if(a.figure?.brolly>.4)return UMBRELLA
  if(a.act)return busy(a,who,now)
  // A case stands beside whoever stops, and leaves the hands free.
  if(a.tow&&(a.tow!==TOW.PULL||!a.style.haul||pose.speed>.35))return TOWS[a.tow+1]
  const {speed}=pose
  if(a.mood===MOOD.COUGHING)return speed>1.1||who.habit>.6?SLEEVE:COUGH
  if(a.phone)return CALL
  if(a.talking)return speed>.5?NONE:TALK_ONE
  if(a.role!=='civilian')return NONE
  if(a.panic>0)return speed<.5?FREEZE:NONE
  if(speed>1.9)return NONE
  if(speed>.5)return habit(who,a.style)
  if(wind>.45)return who.habit<.6?WINDED:HIPS
  // Behind glass nobody remembers what they did before, so it never changes.
  if(a.wait===undefined)return from(WAIT,who.habit)
  return a.wait>0||a.signalWait?from(WAIT,slot(who,now)):NONE
}

// What one person does right now. `q` is a row as above. `share` is how far
// the present attitude has replaced the one before.
// The others go from 0 to 1: how far the knees give after a landing, how far
// the legs hang in the air and the arms fly up, how much a leg is spared, and
// fear.
// `most` and `least` say how high and how low the hips can be by now, `m` is
// the memory that knows it.
export const poise={q:rows[0],id:0,share:1,wind:0,give:0,air:0,fling:0,limp:0,fear:0,nod:0,most:9,least:-9,m:null}
// Metres per second that a body can rise and sink at.
const RISE=1.3,SINK=1.2
const give=a=>a.injury||!a.recover?0:Math.min(1,a.recover/.48)
const spared=a=>a.injury||a.down>0||!a.limp?0:a.limp*.8
// The same without a memory: for somebody behind glass, or so far away that
// only raised arms can be seen.
export function glimpse(a,pose,who,now,far=false){
  const id=far&&!a.act?NONE:choose(a,pose,who,now,0)
  poise.id=id
  poise.q=table(a,who,id)[id]
  poise.share=1
  poise.wind=0
  poise.give=give(a)
  poise.air=poise.fling=a.airborne?1:0
  poise.limp=spared(a)
  poise.fear=a.panic>0?1:0
  poise.nod=a.nod||0
  poise.most=9
  poise.least=-9
  poise.m=null
  return poise
}
export function attitude(a,pose,who,now){
  const m=a.motion
  if(!m)return glimpse(a,pose,who,now)
  const dt=now-m.at,known=m.at>=0&&dt>=0&&dt<.7
  if(dt||!known){
    m.at=now
    if(known){
      m.most=m.hip+RISE*dt
      m.least=m.hip-SINK*dt
      live(m,a,pose,who,now,dt)
    }else{
      m.most=9
      m.least=-9
      m.id=m.last=choose(a,pose,who,now,0)
      m.eased=1
      m.wind=0
      m.give=give(a)
      m.air=m.fling=a.airborne?1:0
      m.limp=spared(a)
      m.fear=a.panic>0?1:0
      m.nod=a.nod||0
    }
  }
  const s=m.eased<1?smooth(m.eased):1
  poise.id=m.id
  poise.share=s
  poise.wind=m.wind
  poise.give=smooth(m.give)
  poise.air=smooth(m.air)
  poise.fling=smooth(m.fling)
  poise.limp=m.limp
  poise.fear=m.fear
  poise.nod=m.nod
  poise.most=m.most
  poise.least=m.least
  poise.m=m
  poise.q=s<1?m.blend:table(a,who,m.id)[m.id]
  return poise
}
const towards=(from,to,most)=>from===to?to:from<to?Math.min(to,from+most):Math.max(to,from-most)
function live(m,a,pose,who,now,dt){
  // Out of breath after a run, and for a good while after it.
  m.wind=clamp(m.wind+dt*(pose.speed>2.6?.16:-.045),0,1)
  m.give=towards(m.give,give(a),dt*5)
  m.air=towards(m.air,a.airborne?1:0,dt*6)
  m.fling=towards(m.fling,a.airborne?1:0,dt*2.9)
  m.limp=towards(m.limp,spared(a),dt*1.6)
  m.fear=towards(m.fear,a.panic>0?1:0,dt*2.5)
  m.nod=towards(m.nod,a.nod||0,dt*3)
  const id=choose(a,pose,who,now,m.wind)
  if(id!==m.id)leave(m,id,table(a,who,m.id)[m.id])
  if(m.eased<1){
    m.eased=Math.min(1,m.eased+dt*Math.max(pace[id],pace[m.last]*.8))
    blend(m,table(a,who,id)[id])
  }
}
// Start from wherever the hands are by now, also in the middle of a change.
function leave(m,id,held){
  m.from??=new Float64Array(SIZE)
  m.blend??=new Float64Array(SIZE)
  m.from.set(m.eased<1?m.blend:held)
  m.last=m.id
  m.id=id
  m.eased=0
}
// How high the skull is above the hips, and the arc of a hand, for a metre up.
const SKULL=.7,ARC=1.2
function blend({from,blend:q,eased},to){
  const s=smooth(eased)
  for(let i=0;i<SIZE;i++)q[i]=from[i]+(to[i]-from[i])*s
  for(let h=0;h<=HAND;h+=HAND){
    const base=from[h]?to[h]?null:from:to
    // A free hand has no place of its own. It comes from, or goes to, its
    // swing. Otherwise a hand that goes up or down keeps clear of the body:
    // close to the shoulder the elbow would have to whip round.
    if(base)for(let i=1;i<HAND;i++)q[h+i]=base[h+i]
    else q[h+3]+=ARC*s*(1-s)*Math.abs(to[h+2]-from[h+2]+SKULL*(to[h+FACE]-from[h+FACE]))
  }
}

// Life in an attitude that is held: gestures, coughs, work of the hands. Adds
// to the place of one hand (s is its side) in the frame of the chest.
const wave=x=>Math.sin(x)
export function gesture(out,s,a,who,now){
  const {id,share}=poise,main=s===who.hand,t=now*who.beat+who.seed
  if(id===FILM||id===FILM_BOTH||id===POINT){
    // Follow what they look at, up a building or along the street.
    const e=clamp(-(a.nod||0),-.2,.95),reach=(id===POINT?.56:.36)*share
    if(id!==POINT||main){
      out.y+=reach*Math.sin(e)+.004*wave(t*3.1)
      out.z-=reach*(1-Math.cos(e))
      out.x+=.004*wave(t*2.3)
    }
  }else if(id===TALK||id===TALK_ONE){
    if(id===TALK_ONE&&!main)return
    const k=share*(main?1:.7),beat=main?t*3.3:t*3.3+1.1
    out.y+=k*(.06*wave(beat)+.05*wave(t*1.3))
    out.z+=k*.05*wave(beat*.7+.6)
    out.x+=k*s*.05*wave(beat*.55)
  }else if(id===TREAT||id===SEARCH){
    const k=share*(id===SEARCH?.11:.05),turn=t*2.6+(main?0:Math.PI)
    out.y+=k*.7*wave(turn)
    out.z+=k*wave(turn+1.3)
    out.x+=k*.5*wave(turn*.6)
  }else if(id===MARSHAL){
    // From above the head out to the side, and back.
    const k=share*(.5-.5*Math.cos(now*3.6))
    out.x+=s*.2*k
    out.y-=.34*k
  }else if(id===WAVE&&main){
    out.x+=s*.13*a.wave*wave(t*5.2)
    out.y-=.62*(1-a.wave)
  }else if(id===HALT&&main)out.z+=.03*share*wave(t*4.2)
}
// Three or four coughs in a row, then a breath. From 0 to 1.
export function cough(who,now){
  const {id,share}=poise
  if(id!==COUGH&&id!==SLEEVE)return 0
  const t=(now*who.beat+who.seed)%2.9
  return t<1.5?share*Math.max(0,wave(t*4*Math.PI))*(1-t*.4):0
}
