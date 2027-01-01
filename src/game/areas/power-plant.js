import {vec,rot,ID,TAU} from '../common.js'
import {blame} from '../score.js'
import {Lines} from './power-wires.js'
import {Shell} from './power-collapse.js'
import {coolingWater} from './power-cooling.js'
import {VAULT} from './reactor-building.js'
import {HUB,rotorParts} from './power-machines.js'
import {BLADE} from './power-shapes.js'
import {STEPS,YARD} from './power-lines.js'
import {crack,redLamps} from './reactor-signs.js'

// Dynamo Flats while it runs, and what the city loses with it: turning rotors,
// hanging wires, the fall of the cooling towers and the domes, and the current.
// Builders of the station are in power.js, this is the system `arena.plant`. What
// happens in the reactors when nothing cools them any more is in ../reactor.js.
//
//   .live                    the station feeds the city
//   .share                   how close it is to its end, from 0 to 1
//   .source                  its place in the power grid, see ../power.js. It is
//                            over with the first cut of the whole city, by whomever
//   .shells .lines .rotors   the moving parts
//   .domes                   the two reactor buildings as shells: `standing`, `s`
//   .pumps .diesels .fuel    structures, see works() for what still runs
//   .lamps                   the red lamps that turn while there is an alarm
//   .control                 the building from which all of it is run
//
// Each of the four transformers in the switchyard feeds a part of the city.
// Without one of them its part is dark for a while. Without three of them, or
// without the halls, the domes or the step-up transformers, all of it is.
const REGIONS=[[640,0,190],[640,336,170],[90,0,150],[56,-600,170]]
const REPAIR=80                  // seconds until the others have taken over
const TURN=1.25                  // rad/s of a rotor
const SHOCK=[.12,.55],JUMP=19,CATCH=.62   // seconds, metres and odds of an arc to the next switch
const FAR=1500                   // metres, a rotor is seen over the whole bay
const DEEP=2,SOAK=.5             // metres of water that end a motor, seconds between two looks
const spinner=rotorParts(),NONE=[],water=coolingWater()
// A girder or a switch as it was built. What a cut leaves standing of it is a member
// as well, and carries nothing any more.
const intact=(m,kind)=>m.standing&&!m.cuts&&m.id.startsWith(kind)
// Whether a pump set or a diesel runs. One that a flood has reached never does again.
const runs=s=>!s.drowned&&!!(s.ids.get('motors')??s.ids.get('engine'))?.standing

export function createPlant(arena){
  if(!arena.structures?.list||!arena.city.areas?.some(a=>a.id==='power'))return null
  return new Plant(arena)
}

export class Plant{
  constructor(arena){
    this.name='plant'
    this.arena=arena
    const own=arena.structures.list.filter(s=>s.area==='power'),keyed=new Map(own.map(s=>[s.def.key,s]))
    this.find=key=>keyed.get(key)
    this.lines=new Lines(this.find)
    this.shells=own.filter(s=>s.def.role==='cooling').map((s,i)=>new Shell(s,i))
    this.domes=own.filter(s=>s.def.role==='dome').map((s,i)=>new Shell(s,i,VAULT))
    this.pumps=own.filter(s=>s.def.role==='pump')
    this.diesels=own.filter(s=>s.def.role==='diesel')
    this.fuel=keyed.get('fuel')
    this.vent=keyed.get('vent')
    this.rotors=own.filter(s=>s.def.role==='wind').map((s,i)=>this.blades({s,m:s.ids.get('rotor'),angle:i*.9,speed:TURN*(1-.07*i)}))
    this.yard=own.filter(s=>s.def.role==='yard'&&s.def.key!=='entry')
    this.bank=keyed.get('bank')
    this.steps=keyed.get('steps')
    this.halls=arena.city.towers.filter(b=>b.name==='TURBINE HALL'&&b.area==='power')
    this.full=new Map(this.halls.map(b=>[b,b.rows.length]))
    const {towers}=arena.city
    this.lamps=redLamps(this.domes,towers.filter(b=>b.area==='power'&&b.redLamp))
    this.control=towers.find(b=>b.area==='power'&&b.works==='control')??null
    this.tested=0
    this.lost=REGIONS.map(()=>false)
    this.arcs=[]
    this.soaked=0
    for(const s of own)for(const m of s.members)if(m.parts.some(a=>a.water))this.drains(m)
    this.seen=-1
    this.share=0
    this.live=true
    // The only station of the grid. The missions find it there as well.
    this.source=arena.power?.feed('station',vec(YARD.x,6,YARD.rows[1]),[],this)??null
  }

  step(dt){
    for(let i=0;i<this.shells.length;i++)this.shells[i].step(this)
    for(let i=0;i<this.domes.length;i++)this.domes[i].step(this)
    this.lines.step(this,dt)
    if(this.arcs.length)this.jump()
    const {flood}=this.arena
    // Nobody answers for what a flood does, see flood-damage.js.
    if(flood?.active&&(this.soaked-=dt)<0)blame(this.arena,true,()=>this.drown(flood))
    // A blast has done its harm by the next step.
    if(this.tested&&!--this.tested)for(const dome of this.domes)if(dome.standing)crack(dome)
    const now=this.pulse()
    if(now===this.seen)return
    this.seen=now
    if(this.live)this.audit()
  }
  // One number that changes whenever something of the station is lost.
  pulse(){
    let sum=this.bank.revision+this.steps.revision+(this.source?.alive===false?.5:0)
    for(let i=0;i<this.yard.length;i++)sum+=this.yard[i].revision
    for(let i=0;i<this.halls.length;i++)sum-=this.halls[i].rows.length
    for(let i=0;i<this.domes.length;i++)sum+=this.domes[i].s.revision
    return sum
  }
  // A reactor makes steam as long as its vessel and one of its steam generators stand.
  steams(dome){
    const {ids}=dome.s,up=id=>!!ids.get(id)?.standing
    return up('vessel')&&(up('steam0')||up('steam1'))
  }
  // How many of a kind still run. `kind` is 'pumps' or 'diesels'.
  works(kind){return this[kind].reduce((n,s)=>n+(runs(s)?1:0),0)}
  // Salt water in the motors and the switchyard: what it reaches is lost for good, and
  // without pumps or current the cores heat up as after any other attack.
  drown(flood){
    this.soaked=SOAK
    for(const s of [...this.pumps,...this.diesels]){
      const deep=runs(s)?flood.depthAt(s.p.x,s.p.z):0
      if(deep<DEEP)continue
      s.drowned=s.unpaid=true
      this.arena.emit('transformerBlow',vec(s.p.x,deep+.6,s.p.z),2,null,this)
    }
    if(this.live&&flood.depthAt(YARD.x,YARD.rows[1])>DEEP)this.fail()
  }
  audit(){
    if(this.source?.alive===false)return this.fail()
    const {arena,bank,steps}=this,up=(s,id)=>!!s.ids.get(id)?.standing,whole=b=>b.rows.length>this.full.get(b)*.6
    let left=0
    REGIONS.forEach(([x,z,r],i)=>{
      if(up(bank,'tank#'+i)){left++;return}
      if(this.lost[i])return
      this.lost[i]=true
      const p=bank.ids.get('tank#'+i).p
      arena.emit('transformerBlow',p.clone(),4,null,this)
      arena.power?.cut(x,z,r,REPAIR)
    })
    const girders=this.yard.reduce((n,s)=>n+s.members.reduce((k,m)=>k+(intact(m,'beam')?1:0),0),0)
    const fed=STEPS.filter((z,i)=>up(steps,'tank#'+i)).length
    // Each of these is enough for its end: no more than one transformer, no step-up
    // transformer, too few girders, one hall, and no reactor that makes steam.
    const lost=(all,now,last=0)=>(all-now)/(all-last),beams=YARD.bays*YARD.rows.length,{halls,domes}=this
    this.share=Math.min(1,Math.max(lost(REGIONS.length,left,1),lost(STEPS.length,fed),lost(beams,girders,beams*.45),
      lost(halls.length,halls.filter(whole).length,1),lost(domes.length,domes.filter(d=>this.steams(d)).length)))
    if(this.share===1)this.fail()
  }
  // The city loses its light. The blocks with a generator of their own keep it.
  // If somebody else has cut the whole city, the bang and the outage are his. What it
  // means for the hunt is told by lifelines.js.
  fail(){
    const {arena,source}=this,p=vec(YARD.x,6,YARD.rows[1])
    this.live=false
    if(source?.alive){
      arena.emit('transformerBlow',p,6,null,this)
      arena.power.cut(p.x,p.z,Infinity)
    }
  }

  // What breaks in the yard while there is current short-circuits, and now and
  // then the arc goes on to the next switch.
  event(kind,p,size,dir,obj){
    if(kind==='blast'&&this.domes.some(d=>d.standing&&Math.hypot(p.x-d.s.p.x,p.z-d.s.p.z)<d.s.radius+size*2))this.tested=2
    if(kind!=='steelBreak'||!obj?.structure)return
    if(obj.structure?.def?.role!=='yard'||!this.live||!obj.id?.startsWith('switch'))return
    const {arena}=this
    arena.emit('transformerBlow',p.clone(),1.8,null,this)
    if(this.arcs.length<6&&arena.random()<CATCH)
      this.arcs.push({p:p.clone(),at:arena.time+SHOCK[0]+arena.random()*(SHOCK[1]-SHOCK[0]),unpaid:!!arena.unpaid})
  }
  jump(){
    const {arena,arcs}=this
    for(let i=arcs.length;i--;){
      const a=arcs[i]
      if(arena.time<a.at)continue
      arcs.splice(i,1)
      let next=null,least=JUMP
      for(const s of this.yard)for(const m of s.members){
        const d=intact(m,'switch')?m.p.distanceTo(a.p):Infinity
        if(d<least){least=d;next=m}
      }
      if(next)blame(arena,a.unpaid,()=>arena.structures.strike(next,next.hp+1,next.p.clone(),null))
    }
  }
  spark(p,size){if(this.live)this.arena.emit('transformerBlow',p.clone(),size,null,this)}

  // --- wind turbines ---------------------------------------------------------
  // The rotor is drawn here while it turns. Once it has lost its hold, through a hit on
  // the tower as well as on itself, its member has the blades as they stood then.
  blades(r){
    let parts=null
    const still=()=>{
      const q=rot(0,0,this.angle(r))
      return spinner.map(a=>({...a,p:a.p.clone().applyQuaternion(q).add(vec(0,HUB.y,HUB.z)),q:q.clone().multiply(a.q)}))
    }
    Object.defineProperty(r.m,'parts',{enumerable:true,get:()=>r.m.standing?NONE:parts??=still(),set(list){parts=list}})
    return r
  }
  angle(r){return (r.angle+this.arena.time*r.speed)%TAU}
  // A basin that breaks runs dry: what falls of it and what lies there has no water.
  drains(m){
    let full=m.parts,dry=null
    Object.defineProperty(m,'parts',{enumerable:true,get:()=>m.standing?full:dry??=full.filter(a=>!a.water),set(list){full=list;dry=null}})
  }
  draw(scene,view,castShadows){
    this.lines.draw(scene)
    const {eye,moving,shadowObjects}=scene
    for(let i=0;i<this.shells.length;i++){
      const shell=this.shells[i],{p}=shell.s
      if((shell.standing||shell.busy)&&scene.visible(p.x-eye.x,p.y-eye.y,p.z-eye.z,shell.s.radius))moving.place(scene.model(water),p,ID)
    }
    for(let i=0;i<this.rotors.length;i++){
      const r=this.rotors[i]
      if(!r.m.standing)continue
      r.p??=vec(0,HUB.y,HUB.z).applyQuaternion(r.s.q).add(r.s.p)
      const dx=r.p.x-eye.x,dy=r.p.y-eye.y,dz=r.p.z-eye.z,d=dx*dx+dy*dy+dz*dz
      if(d>FAR*FAR)continue
      r.q=(r.q??r.s.q.clone()).copy(r.s.q).multiply(turnZ.setFromAxisAngle(Z,this.angle(r)))
      const model=scene.model(spinner)
      if(castShadows&&d<200*200)shadowObjects.place(model,r.p,r.q)
      if(scene.visible(dx,dy,dz,BLADE+2))moving.place(model,r.p,r.q)
    }
  }
  dispose(){this.arena=null}
}
const Z=vec(0,0,1),turnZ=rot(0,0,0)
