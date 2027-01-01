import {vec,clamp} from './common.js'
import {RESERVOIR} from './terrain.js'
import {FARM_ROAD,dropLake,setLake} from './world.js'
import {AXIS,CREST,LEVEL,ROWS,SIDE,STEP,angleAt,blocks,inWorldOf,innerRadius} from './reservoir-plan.js'
import {damCode} from './reservoir-shapes.js'
import {ReservoirField} from './reservoir-field.js'
import {Front} from './reservoir-front.js'
import {Breach} from './reservoir-breach.js'
import {Waters} from './reservoir-float.js'
import {Wave} from './reservoir-wave.js'
import {Gates} from './reservoir-gates.js'
import {PowerHouse} from './reservoir-power.js'

// Stillwater Dam and its lake as something that goes on. The wall is a structure
// (reservoir-wall.js): it takes shots and blasts like any other, and this looks on.
//   whole     nothing happens and nothing is calculated
//   cracked   too much has been taken out of it: water shoots through the cracks and
//             the siren in the valley gives everybody a few seconds
//   breaking  the middle bursts, block after block (reservoir-breach.js)
//   running   the lake runs out down the valley (reservoir-field.js, -wave.js)
//   empty     mud, a wide brook, and no power from the turbines
// The contract with all others: arena.reservoir={level,broken,depthAt(x,z)}. It is broken
// from the moment the wall bursts, and for good.
const SHUT=CREST+1.6
const LOOK=.25                  // seconds between two looks at the wall
const ENOUGH=6,GONE=2           // blocks' worth of damage, or blocks missing, that it stands
const WARNING=9                 // seconds from the first crack to the breach
const HOLED=3.5                 // and if the lake already shoots through a hole
const WANTED=360                // with the 75 for a structure that makes three stars
const HEARD=1500                // metres from the wall within which it is told
// Where nobody drives any more: the farm road by the channel and the edge of Goldfield.
const SHUT_ROAD=[[470,-1008,112],[604,-1020,84],[742,-1008,92]],SHUT_FOR=240,MOUTH=vec(484,0,-1060)
// What the wave leaves of that road: holes of this size, a moment after the front.
const TORN=[500,530,561],HOLE=22,AFTER=1.2,ROAD=(FARM_ROAD.top+FARM_ROAD.bottom)/2

export class Reservoir{
  constructor(arena,player,dam){
    Object.assign(this,{name:'reservoir',arena,player,dam})
    this.field=new ReservoirField()
    this.breach=new Breach(this)
    this.waters=new Waters(this)
    this.wave=new Wave(this)
    this.gates=new Gates(this)
    this.power=new PowerHouse(this)
    this.state='whole'
    this.flooded=false
    this.torn=0                 // holes in the farm road so far
    this.clock=this.time=this.hurt=0
    this.sills=new Float32Array(2*SIDE+1).fill(SHUT)
    this.sill=k=>this.sills[k+SIDE]
    // The blocks of the arch with their members, and what of it the picture shows.
    this.blocks=blocks().map(b=>({...b,m:dam.ids.get(b.id),shown:0}))
    this.worst=this.blocks[0]
    this.jets=[]                // where water comes through: {p,dir,size,k,row}
    // Who broke the wall: what the lake does afterwards is the doing of the same one.
    this.unpaid=false
    this.surface=(x,z)=>this.field.levelAt(x,z)
    setLake(this.surface)
  }
  get level(){return this.field.level}
  get broken(){return this.flooded}
  depthAt(x,z){return this.field.depthAt(x,z)}
  // Whether the player is near enough to be told about it.
  get near(){
    const eye=this.arena.viewer,{dam}=RESERVOIR
    return !!eye&&Math.hypot(eye.x-dam.x,eye.z-dam.z)<HEARD
  }

  step(dt){
    this.time+=dt
    this.clock+=dt
    if(this.clock>LOOK){
      this.clock=0
      this.inspect()
    }
    this.power.step(dt)
    if(this.state!=='whole')return this.fail(dt)
    this.gates.step(dt)
    this.waters.step(dt)
  }
  // All that follows from the first crack on is the doing of whoever broke the wall.
  fail(dt){
    const {arena,breach}=this,before=arena.unpaid
    arena.unpaid=!!before||this.unpaid
    try{
      if(this.state==='cracked'||this.state==='breaking'||breach.flying.length)breach.step(dt)
      if(this.state==='cracked')this.front.prepare()
      if(this.field.awake)this.run(dt)
      this.waters.step(dt)
    }finally{arena.unpaid=before}
  }
  run(dt){
    const {field,wave}=this
    field.front.step(dt)
    field.step(dt)
    wave.step(dt)
    this.tear()
    if(this.state!=='running'||!wave.over)return
    // The water stands still now, and so does everything here.
    this.state='empty'
    field.sleep()
    wave.settle()
    this.waters.end()
  }

  // The farm road goes with the wave, and nobody builds it again.
  tear(){
    const {arena,field:{front},torn}=this
    if(torn===TORN.length||!(front.since(TORN[torn],ROAD)>AFTER))return
    const p=vec(TORN[this.torn++],0,ROAD)
    const bowl=arena.craters?.hit(p,HOLE)
    if(bowl)arena.excavate?.(bowl,p)
    arena.country?.shut('farm',p)
  }

  // What the wall has lost. A few blocks' worth is nothing to it, then it cracks.
  inspect(){
    let hurt=0,gone=0,worst=0,changed=false
    for(const b of this.blocks){
      const {m}=b,share=m.standing?1-m.hp/m.maxHp:1
      hurt+=share
      if(!m.standing)gone++
      else if(share-b.shown>.06){
        b.shown=share
        m.parts[0].param=damCode(b.row,b.k,share)
        changed=true
      }
      if(share>worst&&Math.abs(b.k)<SIDE-2){worst=share;this.worst=b}
    }
    this.hurt=hurt
    if(changed)this.dam.revision++
    if(gone!==this.gone){
      this.gone=gone
      this.look()
      if(this.field.awake)this.field.open(this.sill)
    }
    // A hole below the surface is the end of it: the lake shoots through.
    const hole=gone?this.blocks.find(b=>!b.m.standing&&ROWS[b.row]<this.level-1):null
    if(this.state==='whole'&&(hole||hurt>=ENOUGH||gone>=GONE))this.crack()
    else if(this.state==='whole'&&hurt>.8)this.breach.leak()
    if(hole&&this.state==='cracked')this.breach.pour(HOLED)
  }
  // The wall as the water sees it: in every column the lowest place where a block is
  // missing.
  look(){
    this.sills.fill(SHUT)
    for(const {m,k,row} of this.blocks)if(!m.standing)this.sills[k+SIDE]=Math.min(this.sills[k+SIDE],ROWS[row])
  }

  crack(){
    if(this.state!=='whole')return
    const {arena}=this,p=this.faceOf(this.worst)
    this.state='cracked'
    this.unpaid=!!(arena.unpaid||this.dam.unpaid)
    this.left=WARNING
    this.breach.begin()
    this.front=new Front(this.field,clamp(this.worst.k,-2,2))
    arena.emit('damCrack',p,1,vec(0,0,1),this.dam)
    this.closeRoad()
    if(!this.near)return
    arena.emit('floodWarning',vec(RESERVOIR.dam.x,20,RESERVOIR.dam.z+60),1)
    arena.emit('notice',p.clone(),1,null,{text:'Dam cracking',sub:'It breaks in seconds: get out of the valley',tone:'bad'})
  }
  // Whoever drives on the farm road hears the sirens, and nobody else turns into it.
  closeRoad(){
    const {alarm,cars}=this.arena
    if(!alarm?.shut)return
    for(const [x,z,r] of SHUT_ROAD){
      alarm.shut(mark.set(x,0,z),r,SHUT_FOR)
      for(const car of cars??[]){
        const d=Math.hypot(car.p.x-x,car.p.z-z)
        if(d<r&&!car.active&&car.speed&&!car.abandoned)alarm.startle(car,MOUTH,.3*d/r,d)
      }
    }
  }
  // From here on the water runs by itself.
  burst(){
    const {arena,dam}=this
    this.state='breaking'
    this.flooded=true
    this.field.wake()
    this.field.front=this.front.finish()
    this.wave.begin(this.field.front)
    this.waters.begin()
    arena.emit('damBreak',vec(AXIS.x,16,AXIS.z-innerRadius(12)),1,vec(0,0,1),dam)
    if(this.near)arena.emit('notice',vec(AXIS.x,20,AXIS.z-60),1,null,{text:'The dam has broken',sub:'The wave takes the farm road: get to high ground',tone:'bad'})
    if(dam.down)return
    dam.down=true
    if(arena.unpaid)return
    arena.award(vec(AXIS.x,24,AXIS.z-64),2500,'structure')
    arena.score.destroy(dam)
    arena.response?.report(WANTED)
  }
  // The middle of a block on the side of the valley.
  faceOf({k,row},out=vec()){
    const y=(ROWS[row]+ROWS[row+1])/2
    return inWorldOf(k*STEP,innerRadius(Math.max(0,y))-.3,y,out)
  }

  event(kind,p,size){
    // A blow that reaches the wall is looked at at once and not in a quarter second.
    if(kind==='steelBreak'&&Math.abs(angleAt(p.x,p.z))<1)this.clock=LOOK
    this.wave.event(kind,p,size)
  }
  draw(scene,view,castShadows){this.wave.draw(scene,view,castShadows)}
  hud(){
    if(!this.near)return null
    const card={id:'dam',title:'STILLWATER DAM',tone:'bad'}
    if(this.state==='cracked')return {...card,text:'The wall is cracking',bar:clamp(this.left/WARNING,0,1),timer:Math.max(0,Math.ceil(this.left))}
    if(this.state!=='breaking'&&this.state!=='running')return null
    const away=this.wave.ahead
    return away<Infinity?{...card,text:`The wave is here in ${Math.ceil(away)} s`,bar:this.wave.left}:null
  }
  dispose(){
    dropLake(this.surface)
    this.waters.dispose()
    this.wave.dispose()
    this.power.dispose()
    this.arena=this.player=this.dam=null
    this.blocks.length=0
  }
}
const mark=vec()

export function createReservoir(arena,player){
  const dam=arena.structures?.list.find(s=>s.def.role==='dam')
  return dam?new Reservoir(arena,player,dam):null
}
export {LEVEL}
