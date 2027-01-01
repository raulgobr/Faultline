import {vec} from '../common.js'
import {cellAt,cellsAround} from '../power.js'
import {blame} from '../score.js'
import {Belt} from './cargo-belt.js'
import {Shift} from './cargo-crew.js'
import {GENERATOR} from './cargo-yard.js'
import {STAND,TOWER} from './cargo-plan.js'

// What runs by itself in Cargo City: the generator behind the tower, which starts when
// the power fails and gives the tower its light back, the engine on the test stand,
// which runs up now and then and blows away whatever stands behind it, the belts of the
// air mail hall (cargo-belt.js) and the people at their work (cargo-crew.js).
const CRANK=[2.6,4]              // seconds from the dark to the first light
const WARM=6                     // and until it runs smoothly
const BLOCKS=70                  // metres around the tower that it feeds
const RUNS=[16,24],RESTS=[35,70] // seconds
const JET=34,WIDE=5.5            // metres behind the engine, and to each side at its end
const LOOK=.25                   // seconds between two looks at what stands there
const HEARD=450                  // metres to the player from which the engine is tested

export function createCargoWorks(arena){
  const list=arena.structures?.list??[],set=arena.objects?.find(o=>o.generator),stand=list.find(s=>s.def?.engine)
  const named=name=>list.find(s=>s.name===name)
  return set||stand?new CargoWorks(arena,{set,stand,sorter:named('Parcel sorter')}):null
}

// How hard the jet blows at a point: a cone that opens to the south.
function strength(mouth,p){
  const along=p.z-mouth.z
  return along<0||along>JET||p.y>7||Math.abs(p.x-mouth.x)>1.2+WIDE*along/JET?0:1-along/JET
}

class CargoWorks{
  constructor(arena,{set,stand,sorter}){
    this.name='cargoworks'
    this.arena=arena
    this.look=0
    this.clock={smoke:0,jet:0}   // of cargo-effects.js
    this.generator=set?{set,p:set.p.clone(),runs:false,since:0,due:Infinity,level:0,lost:false,cells:cellsAround(TOWER.x,TOWER.z,BLOCKS).slice()}:null
    this.engine=stand?{m:stand.members.find(m=>m.id==='engine'),mouth:vec(STAND.x,2.9,STAND.z+4),level:0,runs:false,due:arena.time+12,look:0,behind:[]}:null
    this.belt=sorter?new Belt(arena,sorter):null
    this.shift=new Shift(arena)
    this.supply()
  }
  // Two transformers bring the power of the city to this side of the airport.
  supply(){
    const {arena}=this,units=arena.objects?.filter(o=>o.supply)??[]
    if(!units.length||!arena.power?.feed)return
    const p=units[0].p.clone(),source=arena.power.feed('substation',p,cellsAround(TOWER.x-90,TOWER.z+40,150))
    source.name='Cargo City'
    source.units=units
    for(const o of units)o.uprooted=()=>{
      source.p.copy(o.p)
      arena.power.lose(source)
    }
  }
  step(dt){
    const {arena}=this,now=arena.time
    if(now>=this.look){
      this.look=now+.5
      if(this.generator)this.check(this.generator,now)
      this.shift.look(now)
    }
    if(this.generator)this.turn(this.generator,dt)
    if(this.engine)this.test(this.engine,now,dt)
    this.belt?.step(dt)
  }
  draw(scene){this.belt?.draw(scene)}
  event(kind){if(kind==='powerDown')this.look=0}
  turn(g,dt){
    if(g.runs)g.level+=(1-g.level)*Math.min(1,dt/WARM*2.4)
    else if(g.level>0)g.level=Math.max(0,g.level-dt*.5)
  }
  check(g,now){
    const {power}=this.arena,{set}=g
    if(!power)return
    if(!g.lost&&(!this.arena.objects.includes(set)||set.p.distanceToSquared(g.p)>1||Math.abs(set.q.x)+Math.abs(set.q.z)>.4))g.lost=true
    const faulty=power.faults[cellAt(TOWER.x,TOWER.z)]>0
    if(g.lost||!faulty)return g.runs||g.due<Infinity?this.halt(g):undefined
    if(!power.lit(TOWER.x,TOWER.z)){
      if(g.runs)this.light(g)     // another line failed while it ran
      else if(g.due===Infinity){
        g.due=now+this.arena.range(...CRANK)
        this.arena.emit('notice',g.p,1,null,{text:'EMERGENCY GENERATOR',sub:'The tower gets its own power'})
      }else if(now>=g.due){
        g.runs=true
        g.since=now
        this.light(g)
      }
    }
  }
  light(g){
    const {power}=this.arena,dark=g.cells.filter(c=>!power.cells[c])
    for(const c of dark)power.cells[c]=1
    if(!dark.length)return
    power.rewire(dark)
    this.arena.emit('powerUp',vec(TOWER.x,0,TOWER.z),dark.length,null,g)
  }
  halt(g){
    const {power}=this.arena,ran=g.runs
    g.runs=false
    g.due=Infinity
    const dark=ran?g.cells.filter(c=>power.faults[c]>0&&power.cells[c]):[]
    if(!dark.length)return
    for(const c of dark)power.cells[c]=0
    power.rewire(dark)
    this.arena.emit('powerDown',vec(TOWER.x,0,TOWER.z),dark.length,null,g)
  }

  test(e,now,dt){
    if(!e.m.standing){
      e.runs=false
      e.level=0
      return
    }
    if(now>=e.due){
      const eye=this.arena.viewer
      e.runs=!e.runs&&!!eye&&Math.hypot(eye.x-e.mouth.x,eye.z-e.mouth.z)<HEARD
      e.due=now+this.arena.range(...(e.runs?RUNS:RESTS))
    }
    e.level+=((e.runs?1:0)-e.level)*Math.min(1,dt/(e.runs?3.2:2.2))
    if(!e.runs&&e.level<.02)e.level=0
    if(e.level>.35)this.blow(e,dt)
  }
  // The jet pushes cars, crates and carts away, further and further. Nobody gets points
  // for that.
  blow(e,dt){
    const {arena}=this,{mouth,behind}=e,now=arena.time
    if(now>=e.look){
      e.look=now+LOOK
      behind.length=0
      // What stands has no body until it is freed.
      for(const o of arena.objects)if((o.body||o.collider)&&o.kind!=='tower'&&o.mass<30&&strength(mouth,o.p)>0)behind.push(o)
      if(behind.length)blame(arena,true,()=>{for(const o of behind)arena.activate(o)})
    }
    // Whoever gives a push is to blame for it, see kick() in arena.js.
    if(behind.length)blame(arena,true,()=>{
      for(const o of behind){
        const k=o.body?strength(mouth,o.p):0
        if(k<=0)continue
        const push=Math.min(o.mass*26,70)*e.level*k*dt
        arena.kick(o,vec(0,push*.2,push),o.p)
      }
    })
  }
  dispose(){
    for(const s of this.arena.power?.sources??[])if(s.name==='Cargo City')for(const o of s.units)o.uprooted=null
    this.shift.dispose()
    this.generator=this.engine=this.belt=null
  }
}
