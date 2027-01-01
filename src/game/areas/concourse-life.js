import {MAT as M,TAU,clamp,part,rot,vec} from '../common.js'
import {stand} from './concourse-shapes.js'
import {DECK,LINE,PIER} from './concourse-plan.js'
import {FLIGHT,LOOP,PACE,TREAD,WALK} from './concourse-ways.js'
import {flightsOn} from './concourse-boards.js'
import {blame} from '../score.js'
import {crushCar} from '../tank-ram.js'

// What moves in the terminal: stairs and walkways that carry the player, belts with
// bags, words on the boards, and the alarm. The builder leaves a plan at
// `city.concourse`. Nothing is done while the player is far away, and all of it stands
// still and dark without power.
const NEAR=150,SHOW=95,WORDS=130,CLOSE=24,SPIN_UP=1.6
const ALARM=75                     // seconds that people are asked to leave
const HOLDS=34                     // seconds that a roof stands the heat of a shop below it
const FLOORS=/^(deck|floor|run|drive|slab|platform)\d*$/
const DROP=.43                     // seconds until a floor of the car park meets the cars below it
const PANES=/^(pane|view|glass|upper|doors)/
const near=(o,eye,r)=>(o.x-eye.x)**2+(o.z-eye.z)**2<r*r
const SHOTS=new Set(['shoot','auto','shotgun','blast'])
const BESIDE=70                    // metres from the line of the hall where everybody hears a shot
const BAGS=[0x23394d,0x7c2f28,0x2f5c46,0x1d1e20,0x8a6b3f,0x57606a,0xa8562c]

// Where a bag is after `s` metres on the loop: x, z and the way it looks.
export const ROUND=4*LOOP.half+TAU*LOOP.r
export function onLoop(s,out){
  const {half,r}=LOOP,line=2*half,arc=Math.PI*r
  s=(s%ROUND+ROUND)%ROUND
  if(s<line)return out.set(s-half,r,0)
  s-=line
  if(s<arc)return out.set(half+Math.sin(s/r)*r,Math.cos(s/r)*r,-s/r)
  s-=arc
  if(s<line)return out.set(half-s,-r,Math.PI)
  s-=line
  return out.set(-half-Math.sin(s/r)*r,-Math.cos(s/r)*r,Math.PI-s/r)
}

export function createConcourse(arena,player){
  const plan=arena.city?.concourse
  if(!plan)return null
  return new Concourse(arena,player,plan)
}
class Concourse{
  constructor(arena,player,plan){
    Object.assign(this,{name:'concourse',arena,player,plan,way:{stair:0,walk:0,bags:0},drive:1,alarm:0,soon:0,below:[]})
    // Every moving thing with the member that carries it.
    const member=(def,id)=>arena.structures?.list.find(s=>s.def===def)?.ids.get(id)??null
    this.stairs=plan.stairs.map(o=>({...o,member:member(o.def,o.id),parts:[stand('cncTreads',o.x,o.y,o.z,0xffffff)],home:null}))
    for(const o of this.stairs)o.home=o.parts[0].p.clone()
    this.walks=plan.walks.map(o=>({...o,member:member(o.def,o.id),parts:[stand('cncPallets',o.x+o.way*WALK.aside,o.y,o.z,0xffffff)],home:0}))
    for(const o of this.walks)o.home=o.parts[0].p.z
    this.boards=plan.boards.map((o,n)=>({...o,member:member(o.def,o.id),rows:flightsOn(o,n)}))
    this.belts=plan.belts.map((o,n)=>({...o,bags:BAGS.concat(BAGS).slice(0,11).map((color,i)=>({at:(i+.3*((i*7+n)%5))*ROUND/11.6,
      part:part(0,0,0,.42+.05*(i%3),.28+.03*(i%2),.68+.04*(i%4),BAGS[(i*3+n)%BAGS.length],M.PLAIN,rot(0,0),'rampBag')}))}))
    this.spot=vec()
    this.step_=vec()
  }
  lit(o){return this.arena.power?.lit(o.x,o.z)??true}
  stands(o){return !o.member||o.member.standing}

  step(dt){
    const eye=this.arena.viewer??this.player?.eye
    if(this.alarm>0)this.alarm=Math.max(0,this.alarm-dt)
    if(this.arena.timber?.list.length)this.scorch(dt)
    if(this.below.length)this.flatten()
    if(!eye||!near(this.plan,eye,this.plan.reach+NEAR))return
    // Everything hangs on the same cable: it slows down and stops when that is dead.
    const go=this.lit(this.plan)&&!this.alarm?1:0
    this.drive+=Math.max(-dt/SPIN_UP,Math.min(dt/SPIN_UP,go-this.drive))
    const {way,drive}=this
    way.stair=(way.stair+PACE.stair*drive*dt)%(Math.hypot(FLIGHT.run,DECK)/TREAD.count)
    way.walk=(way.walk+PACE.walk*drive*dt)%(PIER.long/TREAD.pallets)
    way.bags=(way.bags+PACE.bags*drive*dt)%ROUND
    if(drive>0)this.carry(dt*drive)
  }
  // A shop that burns eats into the roof above it, until that comes down as well.
  scorch(dt){
    if((this.soon-=dt)>0)return
    this.soon=1
    for(const {m,heat,unpaid} of this.arena.timber.list){
      const s=m.structure
      if(heat<.6||s.area!==this.plan.area)continue
      const above=s.members.find(a=>a.standing&&a.id.startsWith('roof')&&Math.abs(a.p.x-m.p.x)<a.s.x*.5+1&&Math.abs(a.p.z-m.p.z)<a.s.z*.5)
      if(above)blame(this.arena,unpaid,()=>this.arena.structures.strike(above,above.maxHp/HOLDS,above.p.clone(),null))
    }
  }
  // Whoever stands on a belt goes with it.
  carry(dt){
    const {player,arena,step_}=this,eye=player?.eye
    if(!eye||player.flying||!player.grounded||player.craft||!arena.physics)return
    const feet=eye.y-1.64
    for(const o of this.walks)if(Math.abs(eye.z-o.z)<PIER.long*.5&&Math.abs(eye.x-o.x-o.way*WALK.aside)<WALK.belt*.5&&Math.abs(feet-o.y)<.4&&this.stands(o)){
      arena.physics.move(eye,step_.set(0,0,-o.way*PACE.walk*dt))
      return
    }
    const {run}=FLIGHT,long=Math.hypot(run,DECK)
    for(const o of this.stairs){
      const z=eye.z-o.z
      if(z<-FLIGHT.flat||z>run+.2||Math.abs(eye.x-o.x)>FLIGHT.belt*.5+.05||Math.abs(feet-o.y-Math.max(0,z)*DECK/run)>.7||!this.stands(o))continue
      const v=o.way*PACE.stair*dt/long
      arena.physics.move(eye,step_.set(0,z>0?DECK*v+(o.way>0?.004:0):0,run*v))
      return
    }
  }

  // A shot beside it, a plane that comes down, or a roof: everybody out. And once Breakwater
  // International has fallen nobody has a flight to wait for.
  event(kind,p,size,dir,obj){
    if(kind==='districtDown'?obj?.id===this.plan.area:SHOTS.has(kind)&&this.hears(p))this.warn()
    if(kind==='steelGroan'&&obj?.members&&obj.structure?.area===this.plan.area)this.spill(obj)
    if(kind==='steelBreak'&&obj?.structure?.area===this.plan.area&&PANES.test(obj.id??''))this.rain(obj,p,dir)
    if(kind==='planeCrash'&&p&&near(this.plan,p,900))this.warn()
    else if(kind==='timberFire'&&obj?.structure?.area===this.plan.area)this.warn()
    else if(kind==='steelBreak'&&obj?.structure?.area===this.plan.area&&/^(trunk|crown|roof|deck)/.test(obj.id??''))this.warn()
  }
  // A wall of glass comes down in shards over its whole height.
  rain({p:place,s,standing},hit,dir){
    const {arena}=this,high=s.y>5?2:1,p=standing?place:hit
    for(let i=0;i<high;i++)arena.emit('shatter',vec(p.x,p.y+(i-(high-1)/2)*s.y*.5,p.z),clamp(s.y*.45,2,6),(dir??UP).clone(),{glazing:1,brick:false})
  }
  // What stood on a floor goes down with it: seats, desks, plants and parked cars. They
  // belong to nobody's structure and would hang in the air.
  spill(piece){
    const {arena}=this,floors=piece.members.filter(m=>FLOORS.test(m.id))
    if(!floors.length)return
    const on=(o,m)=>{
      const up=o.p.y-(o.s?.y??0)*.5-m.p.y
      return Math.abs(o.p.x-m.p.x)<m.s.x*.5&&Math.abs(o.p.z-m.p.z)<m.s.z*.5&&up>-m.s.y*.5&&up<m.s.y*.5+.4
    }
    // On a far shore some of it may still wait for its collider, see mounting.js.
    arena.physics.mounting?.reach(piece.p,40)
    blame(arena,piece.unpaid,()=>{
      for(const o of arena.objects.slice())
        if(!o.active&&o.kind!=='structure'&&(o.collider||o.colliders)&&floors.some(m=>on(o,m)))arena.activate(o)
    })
    const low=floors.find(m=>m.id.startsWith('floor'))
    if(low)this.below.push({p:low.p.clone(),s:low.s.clone(),at:arena.time+DROP,unpaid:piece.unpaid})
  }
  // The first car that a falling floor meets breaks it, and the others would carry the
  // pieces like so many posts. They all go flat at once.
  flatten(){
    const {arena,below}=this,[{p,s,at,unpaid}]=below,foot=p.y-s.y*.5
    if(arena.time<at)return
    below.shift()
    blame(arena,unpaid,()=>{
      for(const o of arena.objects.slice())
        if(o.vehicle&&Math.abs(o.p.x-p.x)<s.x*.5&&Math.abs(o.p.z-p.z)<s.z*.5&&o.p.y<foot&&o.p.y>foot-3.2)crushCar(arena,o)
    })
  }
  hears(p){return !!p&&Math.abs(p.z-LINE)<BESIDE&&Math.abs(p.x-this.plan.x)<this.plan.reach}
  warn(){
    const quiet=this.alarm<=0
    this.alarm=ALARM
    if(quiet)this.arena.emit('terminalAlarm',vec(this.plan.x,8,this.plan.z),3,null,this.plan)
  }

  draw(scene){
    const {eye}=scene,{way,arena}=this
    if(!near(this.plan,eye,this.plan.reach+NEAR))return
    const shown=(o,r,far)=>near(o,eye,far)&&scene.visible(o.x-eye.x,o.y+1-eye.y,o.z-eye.z,r)&&this.stands(o)
    const into=(o,r)=>near(o,eye,CLOSE+r)?scene.moving.close:scene.moving
    const {run}=FLIGHT,long=Math.hypot(run,DECK)
    for(const o of this.stairs)if(shown(o,15,SHOW)){
      const t=(o.way>0?way.stair:-way.stair)/long,{p}=o.parts[0]
      p.set(o.home.x,o.home.y+DECK*t,o.home.z+run*t)
      into(o,12).parts(o.parts)
    }
    for(const o of this.walks)if(shown(o,8,SHOW)){
      o.parts[0].p.z=o.home-o.way*way.walk
      into(o,7).parts(o.parts)
    }
    for(const o of this.belts)if(near(o,eye,60)&&scene.visible(o.x-eye.x,o.y+1-eye.y,o.z-eye.z,9)&&!o.prop?.loose)this.bags(o,into(o,7))
    const closed=this.alarm>0||!!arena.airtraffic?.closed
    for(const o of this.boards)if(shown(o,7,WORDS))scene.moving.parts(o.rows.list(arena,closed))
  }
  bags(o,batch){
    const {spot,way}=this
    for(const {at,part:a} of o.bags){
      onLoop(at+way.bags,spot)
      a.p.set(o.x+spot.x,o.y+.5+a.s.y*.5,o.z+spot.y)
      a.q.setFromAxisAngle(UP,-spot.z+TAU/4)
    }
    o.parts??=o.bags.map(b=>b.part)
    batch.parts(o.parts)
  }
}
const UP=vec(0,1)
