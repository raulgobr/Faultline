import {MAT,UP,clamp,vec} from './common.js'
import {blame} from './score.js'
import {breakUp,divide,giveWay} from './steelwork-fall.js'
import {gapTo,strike,tell} from './steelwork-damage.js'
import {isPainted} from './airliner-types.js'
import {CHARRED} from './finishes.js'

// Members with fuel in them. A leak burns like a torch and eats its way on. When the
// member breaks it goes up, and the blast reaches the next one: where tanks stand close
// together they follow one after another.

const LEAKS=.62          // share of its strength from which on a member burns
const EATS=.07           // of its strength a second
const FUSE=[.1,.5]       // seconds until the vapour catches
const MOST=8             // torches at a time
const toss=vec()

export function burning(sys,m,p,n){
  const {arena}=sys
  if(m.torch||m.doomed||m.hp>m.maxHp*LEAKS||sys.torches.length>=MOST)return
  const dir=n.clone().addScaledVector(UP,.5).normalize(),jet={p:p.clone().addScaledVector(n,.15),dir,out:false}
  m.torch={m,jet,bite:arena.time+.5,unpaid:!!arena.unpaid}
  sys.torches.push(m.torch)
  arena.emit('petrolBurn',jet.p.clone(),clamp(m.fuel*.4,3,7),dir,jet)
  const street=jet.p.clone()
  street.y=Math.max(arena.streetHeight(street),m.structure.p.y)+.1
  if(jet.p.y-street.y<14)arena.emit('fire',street,clamp(m.fuel*.12,1.2,2.6))
}
// The member has broken. `wreck` if it was already falling.
export function rupture(sys,m,p,delay=sys.arena.range(...FUSE)){
  if(m.doomed)return
  m.doomed=true
  sys.fuses.push({m,p:p.clone(),at:sys.arena.time+delay,unpaid:!!sys.arena.unpaid})
}
export function advanceFires(sys){
  const {arena,fuses,torches}=sys
  for(let i=torches.length-1;i>=0;i--){
    const t=torches[i],{m}=t
    if(m.standing&&!m.doomed){
      if(arena.time<t.bite)continue
      t.bite=arena.time+.5
      m.hp-=m.maxHp*EATS*.5
      if(m.hp<=0)blame(arena,t.unpaid,()=>rupture(sys,m,t.jet.p,.05))
      continue
    }
    if(m.doomed&&m.standing)continue
    t.jet.out=true
    m.torch=null
    torches.splice(i,1)
  }
  for(let i=fuses.length-1;i>=0;i--)if(arena.time>=fuses[i].at){
    const [f]=fuses.splice(i,1)
    blame(arena,f.unpaid,()=>explode(sys,f))
    // One after the other. The next blast can wait for the next step.
    break
  }
}

const black=color=>((color>>16&255)*.3|0)<<16|((color>>8&255)*.27|0)<<8|((color&255)*.26|0)
// The paint of an airliner has colours of its own, so it is told that it has burnt.
const charred=a=>({...a,parts:a.parts.map(b=>b.mat===MAT.GLOW||b.mat===MAT.GLASS?{...b,mat:MAT.PLAIN,color:0x141210}:{...b,color:black(b.color),...isPainted(b)&&{coverage:CHARRED}})})

function explode(sys,{m,p}){
  const {arena}=sys,s=m.structure,{fuel}=m,stood=m.standing,fallen=!stood&&m.wreck?.body?m.wreck:null
  const at=(stood?m.p:p).clone(),ground=arena.streetHeight(at)
  if(stood)at.y=Math.max(ground+1,at.y-m.s.y*.2)
  m.fuel=0
  arena.emit('tankRupture',at.clone(),fuel,UP,m)
  arena.emit('petrolBlast',at.clone(),clamp(fuel*.85,6,22),UP,m)
  let flying=[]
  if(stood){
    // The lower part of the shell stays, torn open and black. The rest leaves.
    const low=m.axis.y>.8&&m.long>3?m.long*arena.range(.24,.42):0
    flying=giveWay(sys,s,{p:at},divide(sys,m,low,low?low+.4:0,charred))
    tell(sys,s)
  }else if(fallen)breakUp(sys,fallen,at,3)
  arena.blast(at.clone(),fuel,null,null,m)
  heat(sys,m,at,fuel)
  for(const w of flying)if(w.body)lift(arena,w,fuel)
  if(at.y-ground<3&&!m.stump){
    const bowl=arena.craters?.hit(at.clone().setY(ground),clamp(fuel*.7,5,13))
    if(bowl)arena.excavate(bowl,at)
  }
  arena.emit('ignite',at.clone(),fuel*.5)
}
// The tanks around it. Close ones are done for within seconds, others may burn for a
// while, and those further away are only black on one side.
function heat(sys,m,p,fuel){
  const reach=fuel*1.25,size=Math.min(m.s.x,m.s.z)*.5,point=vec()
  for(const s of sys.near(p,reach+size))for(const o of s.members){
    if(!o.fuel||!o.standing||o.doomed)continue
    const gap=Math.max(0,gapTo(o,p,point)-size)
    if(gap>=reach)continue
    const away=point.clone().sub(p).normalize()
    strike(sys,o,o.maxHp*clamp(.88-.8*gap/reach,0,.8)*clamp(fuel/o.fuel,.4,1.2),point.clone(),away,away.clone().negate())
  }
}
// The roof of a tank goes up like a lid and turns over in the air.
function lift(arena,w,fuel){
  const {body}=w
  w.hinge=null
  body.setGravityScale(1,true)
  const up=clamp(5+fuel*.6,7,17)*Math.min(1,(60/w.mass)**.3)
  toss.copy(arena.scatter(1)).setY(0).setLength(up*arena.range(.12,.4)).setY(up)
  body.setLinvel(toss,true)
  toss.copy(arena.scatter(arena.range(.5,1.5)))
  toss.y*=.3
  body.setAngvel(toss,true)
}
