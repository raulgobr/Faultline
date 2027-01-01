import {vec,quat,part,clamp,UP,TAU,MAT as M} from '../common.js'
import {halfExtent} from '../physics.js'
import {blame} from '../score.js'
import {deposit} from '../ruins.js'
import {giveWay} from '../steelwork-fall.js'
import {tell} from '../steelwork-damage.js'
import {SHELL,shellRadius} from './power-shapes.js'
import {legId,plateId,plateAngle} from './power-cooling.js'

// How a cooling tower comes down. A few missing legs leave an arch that holds.
// When a third of them is gone, or four in a row, the shell buckles over the
// gap. The failure runs round the foot both ways, the legs go with it, and what
// stood above sinks behind it: plates that lean in over the basin and slide
// behind each other. The lower ones are crushed to a heap that stays, some of
// the crown lie on it in one piece.
const {columns,rings}=SHELL,TIERS=rings.length-1
const every=(n,make)=>Array.from({length:n},(_,k)=>make(k))
// What such a building is made of, from the ground up: `feet` are what fails first,
// `tiers` the rings of plates above them, each a list of {id,angle}. `legs`, `row` and
// `torn` are how many may go before all of it does: feet, feet in a row, plates of one
// ring. `slab` is how much of a plate ends up in the heap, metres of its thickness.
// The reactor buildings have a form of their own, see reactor-building.js.
const TOWER={legs:5,row:4,torn:5,slab:.22,thin:.5,foot:shellRadius(rings[0]),eaves:rings[0]+3,look:{index:900,style:2,shade:0xaaa497,rubbleColor:0x9d978a,residential:false},
  feet:every(columns,k=>({id:legId(k),angle:k/columns*TAU})),
  tiers:every(TIERS,ring=>every(columns,k=>({id:plateId(ring,k),angle:plateAngle(ring,k)})))}
const WARNING=.75,ROUND=1.45,LOOSE=.1   // seconds
// Bending concrete and the air inside take a little of the speed.
const DRAG=.84
const ALIVE=11                      // seconds until the last plate counts as landed
const BEAT=.24                      // seconds between two clouds from the foot
const CRUSHED=3                     // plates that may break in one step
const LIE=quat().setFromAxisAngle(vec(1),TAU/4)
const FREE={unpaid:true}            // whose heap it is after an earthquake, see score.js
const away=(a,b)=>Math.abs(((a-b)%TAU+TAU*1.5)%TAU-Math.PI)/Math.PI
const speed=vec(),turn=vec(),inward=vec(),side=vec(),pose=quat()

const missing=(s,list)=>list.map(({id})=>!s.ids.get(id)?.standing)
const lost=list=>list.reduce((n,gone)=>n+gone,0)
function longestRun(gone){
  let best=0,run=0
  for(let k=0;k<gone.length*2;k++){
    run=gone[k%gone.length]?run+1:0
    best=Math.max(best,run)
  }
  return Math.min(best,gone.length)
}
// The direction of the gap that brings the tower down, or null while it holds.
export function breach(s,form=TOWER){
  let list=form.feet,gone=missing(s,list)
  if(lost(gone)<form.legs&&longestRun(gone)<form.row){
    gone=null
    // Without its crown the rest is low enough to stand.
    for(const tier of form.tiers.slice(0,-1)){
      const torn=missing(s,tier)
      if(lost(torn)<form.torn||gone)continue
      gone=torn
      list=tier
    }
    if(!gone)return null
  }
  const way=vec()
  gone.forEach((g,k)=>{if(g)way.add(side.set(Math.sin(list[k].angle),0,Math.cos(list[k].angle)))})
  return way.lengthSq()>.01?way.normalize():vec(1)
}

export class Shell{
  constructor(structure,index=0,form=TOWER){
    this.s=structure
    this.form=form
    this.revision=structure.revision
    this.standing=true
    this.busy=false
    this.feet=[]          // legs and lowest plates in the order in which they fail
    this.up=[]            // plates that have not come loose yet
    this.flying=[]
    // What a heap wants to know about the building it comes from, see ruins.js.
    this.origin={...form.look,index:form.look.index+index}
  }
  // Costs one comparison while nothing happens.
  step(plant){
    if(this.busy)return this.fall(plant.arena)
    if(!this.standing||this.s.revision===this.revision)return
    this.revision=this.s.revision
    const way=breach(this.s,this.form)
    if(way)this.begin(plant.arena,way)
  }
  begin(arena,way){
    const {s,form}=this,from=Math.atan2(way.x,way.z),{time}=arena
    Object.assign(this,{way,standing:false,busy:true,until:time+ALIVE,beat:time,volume:0,most:0,revision:-1})
    for(const {id,angle} of new Set([...form.feet,...form.tiers[0]])){
      const m=s.ids.get(id)
      if(m.standing)this.feet.push({m,at:time+WARNING+away(angle,from)*ROUND+arena.random()*LOOSE})
    }
    this.feet.sort((a,b)=>a.at-b.at)
    form.tiers.forEach((tier,ring)=>{for(const {id,angle} of tier){
      const m=s.ids.get(id)
      if(m.standing||m.wreck)this.up.push({m,ring,angle})
    }})
    const p=s.p.clone().addScaledVector(way,form.foot).setY(form.eaves)
    arena.emit('creak',p,9,way)
    arena.emit('steelGroan',p.clone(),10,way,s)
  }
  fall(arena){
    const {s,feet,flying}=this
    let n=0
    while(n<feet.length&&feet[n].at<=arena.time){
      const {m}=feet[n++]
      m.on=[]
      m.footed=false
    }
    if(n){
      feet.splice(0,n)
      blame(arena,s.unpaid,()=>{
        giveWay(arena.structures,s,{})
        tell(arena.structures,s)
      })
    }
    if(s.revision!==this.revision){
      this.revision=s.revision
      this.loosen(arena)
    }
    let crushed=0
    for(let i=flying.length;i--&&crushed<CRUSHED;){
      const f=flying[i]
      // Others may have been quicker: a hit has split the plate, and the pieces
      // fall on by themselves, a heap has taken it in, or it had to make room.
      if(!f.w.body||!arena.active.has(f.w)){flying.splice(i,1);continue}
      if(!down(arena,f))continue
      flying.splice(i,1)
      crushed++
      this.land(arena,f)
    }
    if(this.volume&&arena.time>=this.beat)this.cloud(arena)
    if(arena.time>this.until||!feet.length&&!this.up.length&&!flying.length&&!this.volume)this.busy=false
  }
  // Plates that have just lost their hold get the way of a shell that folds in:
  // the higher the more, every other one quicker than its neighbours.
  loosen(arena){
    this.up=this.up.filter(({m,ring,angle})=>{
      if(m.standing)return true
      const w=m.wreck,body=w?.body
      if(!body)return false
      const lead=Math.round(angle/TAU*columns*2)%4<2?1:.45,tip=(.05+.045*ring)*lead
      inward.set(-Math.sin(angle),0,-Math.cos(angle))
      side.set(Math.cos(angle),0,-Math.sin(angle))
      speed.copy(inward).multiplyScalar((.9+.35*ring)*lead).addScaledVector(this.way,.3+.35*ring)
      speed.y=-.6
      turn.copy(side).multiplyScalar(-tip).addScaledVector(UP,(arena.random()-.5)*.1).add(arena.scatter(.03))
      body.setLinvel(speed,true)
      body.setAngvel(turn,true)
      body.setGravityScale(DRAG,true)
      this.flying.push({w,m,ring,born:arena.time})
      return false
    })
  }
  land(arena,{w,m,ring}){
    const {s,form}=this,shape=m.shapes[0],v=w.body.linvel(),fast=Math.hypot(v.x,v.y,v.z)
    const volume=shape.s.x*2*shape.s.y*form.slab,whole=ring>2&&arena.random()<.5
    this.volume+=volume
    this.most=Math.max(this.most,fast)
    w.body.setGravityScale(1,true)
    deposit(arena,w.p.clone().setY(.3),volume*(whole?.45:.9),this.origin,null,s.unpaid?FREE:null)
    // The heap that has just grown may have taken the plate in, and its body.
    if(!whole&&w.body)shatter(arena,s,w,shape,m.parts[0].color,v,form.thin)
  }
  // The air below the shell leaves through the legs and takes the dust along.
  cloud(arena){
    const wide=2*this.form.foot,{p}=this.s
    arena.emit('crushFront',vec(p.x,4,p.z),wide*.5,this.way.clone().multiplyScalar(4),
      {width:wide,depth:wide,storeys:1,volume:this.volume,speed:Math.max(9,this.most)})
    this.beat=arena.time+BEAT
    this.volume=this.most=0
  }
}
// On the heap, or wedged between others.
function down(arena,{w,m,born}){
  const {p}=w,age=arena.time-born
  if(age<.3||p.y>15)return false
  const v=w.body.linvel(),{s,q}=m.shapes[0]
  return p.y-halfExtent(s,pose.multiplyQuaternions(w.q,q),UP)<2||age>1.4&&v.x*v.x+v.y*v.y+v.z*v.z<6
}
// Slabs of a few metres are left of a plate that came down with the speed `v`. The
// budget for rubble looks after them.
function shatter(arena,s,w,shape,color,v,thin){
  const q=quat().multiplyQuaternions(w.q,shape.q),at=w.p.clone(),wide=shape.s.x*1.5,high=shape.s.y
  arena.structures.discard(w)
  for(const k of arena.rubble.size>130?[0]:[-1,1]){
    const size=vec(wide*(.7+.45*arena.random()),thin,high*(.26+.16*arena.random()))
    const p=vec((arena.random()-.5)*wide*.5,k*high*.25,0).applyQuaternion(q).add(at)
    p.y=Math.max(p.y,.6)
    arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p,q:q.clone().multiply(LIE),s:size,mass:size.x*size.z*.6,
      parts:[part(0,0,0,size.x,size.y,size.z,color,M.CONCRETE,undefined,k>0?'slabA':'slabB')],
      originTower:s,breakUntil:arena.time+.4,unpaid:w.unpaid},arena.scatter(1.4).add(speed.set(v.x*.35,clamp(v.y*.2,-4,0),v.z*.35)),false)
  }
}
