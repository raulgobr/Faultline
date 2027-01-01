import {vec,quat} from '../common.js'
import {blame} from '../score.js'
import {MOOD,goTo,interrupt} from '../crowd-mood.js'
import {CRATE,SHELTER,TONGUE} from './quarry-plan.js'

// How the quarry and the rest of the city answer each other: workers who take cover when
// the siren sounds, a crate of charges for whoever finds it, and the face that an
// earthquake shakes down.
const DANGER=85                  // metres around the charges from which people leave
const COVER=34                   // seconds that they stay behind the shelter
const BEHIND=[[-1.2,3.1],[0,3],[1.2,3.1],[-.6,4],[.7,4.1],[-1.9,4.1],[2,4.2],[0,5],[-1.3,5.1],[1.4,5.2]]
const TAKE=2.3,GIFT=6            // metres from the crate, and how many charges lie in it
const SLABS=[5,15]               // of the face that a weak and a strong earthquake bring down
// What a row of charges, and the whole store, costs the wall of Stillwater Dam: in how many
// of its blocks the concrete cracks, and the share of their strength. A sound wall does not
// mind the rows at all, one that somebody has shot at loses a little more every time.
const ROW=[3,.2],STORE=[6,.5],HUGE=45,SOUND=.9
const turn=quat()

export class Crew{
  constructor(arena,rocks,store){
    Object.assign(this,{arena,rocks,crate:store?.ids.get('crate')??null,quake:null})
    turn.setFromAxisAngle(vec(0,1,0),SHELTER.yaw)
    this.spots=BEHIND.map(([x,z])=>vec(x,0,z).applyQuaternion(turn).add(vec(SHELTER.x,.24,SHELTER.z)))
    this.face=vec((TONGUE.x0+TONGUE.x1)/2,4,(TONGUE.z0+TONGUE.z1)/2)
  }
  // The siren: everybody in the pit goes behind the shelter and crouches there. They know
  // what comes, so the blast does not frighten them (`covered`, see crowd-escape.js).
  cover(p){
    const {crowd}=this.arena
    let n=0
    crowd?.nearby?.(p,DANGER,a=>{
      if(a.role!=='civilian'||a.covered>crowd.time||a.indoor||a.panic>0||a.down>0||a.partner||a.exit)return
      interrupt(a)
      goTo(a,this.spots[n++%this.spots.length],MOOD.SHELTERING,COVER,this.face)
      a.covered=crowd.time+COVER
    })
    return n
  }
  // Six more charges may be out at once from now on, see charges.js.
  take(eye){
    const {arena,crate}=this
    if(!crate?.standing||!arena.charges||Math.hypot(eye.x-CRATE.x,eye.z-CRATE.z)>TAKE||Math.abs(eye.y-CRATE.y)>3)return
    arena.structures.dismount(crate)
    arena.charges.extra=(arena.charges.extra??0)+GIFT
    arena.emit('chargeSet',vec(CRATE.x,1,CRATE.z),.5,vec(0,1,0))
    arena.emit('notice',vec(CRATE.x,1,CRATE.z),1,null,{text:'Six more charges',sub:`You can lay ${arena.charges.limit} now`,tone:'good'})
  }
  // The valley carries the shock to the dam.
  shock(size){
    const {arena}=this,dam=arena.reservoir?.broken?null:arena.reservoir?.dam
    if(!dam?.members)return
    const all=size>HUGE,blocks=dam.members.filter(m=>m.standing&&(all||m.hp<m.maxHp*SOUND)),[count,share]=all?STORE:ROW
    for(let i=0;i<count&&blocks.length;i++){
      const [m]=blocks.splice(Math.floor(arena.random()*blocks.length),1)
      arena.structures.strike(m,m.maxHp*share,m.p.clone())
    }
  }
  shake(force,seconds=12){
    const loose=this.rocks.flatMap(s=>s.members).filter(m=>m.standing&&m.id.includes('#')),{arena}=this
    const count=Math.min(loose.length,Math.round(SLABS[0]+(SLABS[1]-SLABS[0])*Math.min(1,force)))
    this.quake={left:count,at:arena.time+1.5,gap:Math.max(.25,seconds*.7/Math.max(1,count)),unpaid:!!arena.unpaid}
  }
  step(eye){
    if(eye)this.take(eye)
    const {quake,arena}=this
    if(!quake||arena.time<quake.at)return
    quake.at=arena.time+quake.gap*arena.range(.5,1.5)
    if(--quake.left<=0)this.quake=null
    const s=this.rocks[Math.floor(arena.random()*this.rocks.length)],m=s.members[Math.floor(arena.random()*s.members.length)]
    if(m.standing&&m.id.includes('#'))blame(arena,quake.unpaid,()=>arena.structures.strike(m,1e5,m.p.clone()))
  }
}
