import {UP,clamp,vec} from './common.js'
import {sectionContact} from './section-contact.js'
import {strike,struck,tell} from './steelwork-damage.js'
import {giveWay} from './steelwork-fall.js'
import {AXES,reachOf} from './steelwork-model.js'
import {blame} from './score.js'

// What reaches a structure without the solver: buildings that fall on it, tanks that
// push, the ground that goes from under its feet, an earthquake.

const PAUSE=.08         // seconds between two looks of one falling block
const SINKS=.55         // metres that the ground under a foot may drop
const still=vec(),foot=vec()

// Falling buildings are kinematic for the solver and would pass through whatever
// stands still. Few houses fall at a time, and few structures stand near one.
export function under(sys,s){
  const {arena}=sys,{p,frame}=s
  if(arena.time<(s.steelAt??0))return
  for(const t of sys.list){
    if(Math.abs(p.x-t.p.x)>frame.x+t.radius||Math.abs(p.z-t.p.z)>frame.z+t.radius||p.y+frame.low.y>t.p.y+t.height)continue
    s.steelAt=arena.time+PAUSE
    let hits=0
    for(const m of t.members.slice()){
      if(!m.standing||hits>2)continue
      const r=m.s.length()*.5+.3
      if(Math.abs(p.x-m.p.x)>r+frame.x||Math.abs(p.z-m.p.z)>r+frame.z||Math.abs(p.y-m.p.y)>r+frame.y)continue
      const hit=sectionContact(s,{p:m.p,q:m.q,s:m.s,hulls:m.hulls,axis:UP,spin:0,velocity:still,
        frame:{low:vec(-r,-r,-r),high:vec(r,r,r),basis:AXES.map(n=>n.clone().applyQuaternion(m.q))}})
      if(!hit||hit.closing<1)continue
      hits++
      // Steel bends under a house, and takes a little of its speed.
      blame(arena,s.chain?.unpaid,()=>strike(sys,m,60+hit.closing*30,hit.at.clone(),hit.normal.clone().negate(),hit.normal.clone()))
      s.velocity.addScaledVector(hit.normal,hit.closing*clamp(m.mass/600,.01,.2))
    }
  }
}

// A tank that leans on a member with its engine. The solver reports only the first
// moment of a contact.
export function press(sys,m,unit){
  const {arena}=sys
  if(m.rubble||!m.standing||arena.time<(m.pressedAt??0))return
  m.pressedAt=arena.time+.25
  const speed=unit.v?.length?.()??0,at=foot.copy(m.p).setY(clamp(unit.p.y,m.p.y-m.s.y*.5,m.p.y+m.s.y*.5)).clone()
  const dir=at.clone().sub(unit.p).setY(0).normalize()
  arena.emit('creak',at.clone(),2,dir)
  // The engine alone bends a post, not the foot of a chimney. What is as heavy as the
  // tank also stops it, and takes the rest of the blow from the solver, see struck().
  const light=Math.min(1,unit.mass*.5/m.mass)
  strike(sys,m,(light<1?0:14)+speed*9*light,at,dir)
}

// A crater under the feet. A foot holds as long as half of it has ground.
export function undermine(sys,p,radius){
  const {arena}=sys
  for(const s of sys.list){
    if((s.p.x-p.x)**2+(s.p.z-p.z)**2>(s.radius+radius+2)**2)continue
    let lost=false
    for(const m of s.members){
      if(!m.standing||m.on.length||!m.footed)continue
      const low=m.c.y-reachOf(m.box,UP),x=reachOf(m.box,AXES[0])*.7,z=reachOf(m.box,AXES[2])*.7
      if(low>1.2)continue
      let gone=0
      for(const [i,j] of [[0,0],[-1,-1],[1,-1],[-1,1],[1,1]]){
        foot.set(m.c.x+i*x,low,m.c.z+j*z).applyQuaternion(s.q).add(s.p)
        if(foot.y-arena.streetHeight(foot)>SINKS)gone++
      }
      if(gone<3)continue
      m.footed=false
      lost=true
    }
    if(!lost)continue
    s.unpaid=!!arena.unpaid
    giveWay(sys,s,{p:p.clone()})
    tell(sys,s)
  }
}

// An earthquake loosens bolts. `power` from 0 to 1.
export function shake(sys,s,power){
  const {arena}=sys,live=s.members.filter(m=>m.standing)
  for(let i=0,n=1+Math.floor(live.length*.12);i<n&&live.length;i++){
    const m=live[Math.floor(arena.random()*live.length)]
    if(m.standing)strike(sys,m,m.maxHp*power*arena.range(.12,.5),m.p.clone(),null)
  }
}

// A ship or anything else that comes with a mass and a speed of its own.
export function ram(sys,m,other,p,normal,speed){
  struck(sys,m,other,p,normal,speed,.5*other.mass*speed*speed)
}
