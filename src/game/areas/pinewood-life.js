import {ID,MAT as M,TAU,part,rot,vec} from '../common.js'
import {pine} from './pinewood-models.js'
import {BELT,FLOOR,HALL,LINE,SAW_AT} from './pinewood-plan.js'
import {blastYard} from './pinewood-logs.js'
import {Alarm} from './pinewood-alarm.js'
import {Harvester} from './pinewood-harvester.js'

// What moves in the mill: the carriage that carries a log past the band saw and
// comes back, the two wheels of the saw, and the boards that ride away on the
// rollers. It runs as long as the city has power and the saw stands, and it
// takes some seconds to run out. One picture of it is a handful of models.
const FAR=260,SHADE=90            // metres from which it is not drawn, and has no shadow
const PASS=5.4,BACK=2.6,CYCLE=PASS+BACK,CUTS=5   // seconds, passes until the log is used up
const FROM=SAW_AT-4.4,TO=SAW_AT+2.7,BLADE=SAW_AT-.65
const SPIN=9,RIDE=1.7             // turns of the wheels in rad/s, metres a second on the rollers
const WHEELS=[.62,3.02],WAY=(BELT.to-BELT.from+1)/RIDE
const lie=rot(0,0,TAU/4)
const boards=[0xd9b37c,0xe0bd8a,0xcfa66d]

// The carriage with what is left of its log after `n` cuts. The cut face is flat.
function loaded(n){
  const parts=[pine('pineCarriage',0,0,0,0x7d3a2c,M.METAL)],thick=1.15-.17*n,r=.25*1.15
  const log=pine('pineLogA',0,.74+r,.66-r*thick/1.15-.02,0x7a5a42,M.BARK,lie)
  log.s.x*=1.15
  log.s.z*=thick
  parts.push(log)
  if(n)parts.push(part(0,.74+r,.66-2*r*thick/1.15-.01,5.9,r*1.55,.05,0xd9b37c,M.WOOD))
  return parts
}
const full=Array.from({length:CUTS},(_,n)=>loaded(n))
const wheel=[pine('pineBandWheel',0,0,0,0x7f2d22,M.METAL)]
const plankOf=color=>[part(0,0,0,5.4,.045,.3,color,M.WOOD)]
const cut=boards.map(plankOf)

export class SawLine{
  constructor(arena,mill){
    this.arena=arena
    this.mill=mill
    this.saw=mill.ids.get('saw')
    this.rails=mill.ids.get('rails')
    this.belts=mill.members.filter(m=>m.id.startsWith('belt'))
    this.t=2+CYCLE*7
    this.speed=1
    this.turn=0
    this.look=0
    this.power=true
    this.p=vec()
    this.q=rot(0,0,0)
  }
  get running(){return this.speed>.05}
  get cutting(){const t=this.t%CYCLE;return this.speed>.4&&t>1.1&&t<PASS-.6}
  step(dt){
    if((this.look-=dt)<=0){
      this.look=.5
      const {power}=this.arena
      this.power=power?.lit?!!power.lit(HALL.x,HALL.z):true
    }
    if(!this.saw.standing||!this.rails.standing)return this.stop()
    const want=this.power?1:0
    if(!want&&!this.speed)return
    this.speed+=Math.max(-dt/4,Math.min(dt/3,want-this.speed))
    this.t+=dt*this.speed
    this.turn=(this.turn+dt*SPIN*this.speed)%TAU
  }
  // The carriage loses its rails or its saw and becomes a thing like any other.
  stop(){
    if(this.done)return
    this.done=true
    this.speed=0
    const {arena}=this,x=this.carriageAt(),parts=full[this.cuts()].map(a=>({...a,p:a.p.clone().add(vec(0,-.7,-.6))}))
    const o={kind:'carriage',p:vec(x,FLOOR+.86,LINE+.6),q:ID.clone(),s:vec(5.6,1.3,1.1),parts,mass:1.9}
    arena.objects.push(o)
    arena.physics.mount(o)
    arena.activate(o)
  }
  cuts(){return Math.floor(this.t/CYCLE)%CUTS}
  carriageAt(){
    const t=this.t%CYCLE,ease=a=>a*a*(3-2*a)
    return t<PASS?FROM+(TO-FROM)*(t/PASS):TO+(FROM-TO)*ease((t-PASS)/BACK)
  }
  draw(scene,view,castShadows){
    const {eye,moving,shadowObjects}=scene,{p,q}=this
    const dx=SAW_AT-eye.x,dz=LINE-eye.z,d=dx*dx+dz*dz
    if(d>FAR*FAR||this.done)return
    const shadows=castShadows&&d<SHADE*SHADE,visible=scene.visible(dx+8,-eye.y+1,dz,30)
    const put=(parts,x,y,z)=>{
      p.set(x,y,z)
      const model=scene.model(parts)
      if(shadows)shadowObjects.place(model,p,q)
      if(visible)moving.place(model,p,q)
    }
    q.identity()
    put(full[this.cuts()],this.carriageAt(),FLOOR+.17,LINE)
    this.ride(put)
    q.setFromAxisAngle(Z,-this.turn)
    for(let i=0;i<2;i++)put(wheel,SAW_AT,FLOOR+WHEELS[i],LINE)
  }
  // A board for every pass of the last half minute.
  ride(put){
    const first=Math.floor(this.t/CYCLE)
    for(let n=first;n>first-5&&n>=0;n--){
      const age=this.t-n*CYCLE-PASS*.8,x=BELT.from-1+age*RIDE
      if(age<0||age>WAY||!this.carried(x))continue
      put(cut[n%3],x,FLOOR+BELT.y,BELT.z)
    }
  }
  carried(x){
    for(const m of this.belts)if(!m.standing&&Math.abs(m.p.x-x)<3.2)return false
    return true
  }
}
const Z=vec(0,0,1)

class Pinewood{
  constructor(arena,player){
    this.name='pinewood'
    this.arena=arena
    const {city,structures}=arena,find=role=>structures?.list.find(s=>s.def.role===role)
    const mill=find('sawmill')
    this.line=mill?new SawLine(arena,mill):null
    this.alarm=new Alarm(arena,player)
    this.harvester=new Harvester(arena,player)
    // What pinewood-effects.js looks at: the burner, the chimneys, the camp fire.
    this.cone=find('burner')?.ids.get('cone')
    this.hearths=(city.hearths??[]).map(h=>({...h,s:structures.list.find(s=>s.def===h.s)})).filter(h=>h.s)
    this.fire=city.props.find(o=>o.camp)
    if(this.fire)this.fire.uprooted=o=>this.alarm.scattered(o)
  }
  step(dt){
    this.line?.step(dt)
    this.alarm.step(dt)
    this.harvester.step(dt)
  }
  event(kind,p,size,dir,obj){
    if(kind==='blast')blastYard(this.arena,p,size)
    else if(kind==='tankRupture'&&obj?.burst==='dust')this.arena.emit('sawdustBlast',p,size)
  }
  draw(scene,view,castShadows){this.line?.draw(scene,view,castShadows)}
  marks(add){this.alarm.marks(add)}
  dispose(){this.arena=this.line=this.alarm=null}
}
export const createPinewood=(arena,player)=>arena.city?.logs?new Pinewood(arena,player):null
