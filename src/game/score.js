import { BASE, CALMER, CAUSE, CHAIN, CLEAN, EMPTY, OUT, PLAN, SERIES, WORK } from './pay.js'

export const DESTRUCTION={
  tower:'Buildings',floors:'Floors lost',bridge:'Bridges',helicopter:'Helicopters',fighter:'F-16s',tank:'Tanks',
  patrol:'Police cars',apc:'Armored carriers',engine:'Fire engines',tanker:'Fuel tankers',boat:'Boats',traffic:'Civilian cars',
  truck:'Army trucks',ambulance:'Ambulances',works:'Repair vans',landing:'Landing craft',petrol:'Petrol stations',
  structure:'Structures',crane:'Cranes',tankfarm:'Fuel tanks',train:'Train cars',aircraft:'Aircraft',boss:'Goliath',reactor:'Reactor'
}
export const FATALITIES={
  civilian:'Civilians',officer:'Police officers',trooper:'Soldiers',firefighter:'Firefighters',medic:'Paramedics'
}
// What happens in `work` is the doing of the city's own forces, if `unpaid`. It
// gives the player neither points nor stars. `deed` is what is at work, because that
// decides what it pays: one of the DEEDS in pay.js, or the chain of a collapse that
// is still running. It is null for what the player does with any other tool.
export function blame(arena,unpaid,work,deed=arena.deed){
  const before=arena.unpaid,other=arena.deed
  arena.unpaid=!!(before||unpaid)
  arena.deed=deed
  try{return work()}finally{
    arena.unpaid=before
    arena.deed=other
  }
}
// The same for all that follows, until the next call. Whoever started a chain of
// damage is paid for everything in it. Nobody is for what the missiles of the city's
// own forces have started.
export function charge(arena,chain){
  arena.unpaid=!!chain?.unpaid
  arena.deed=chain??null
}
// A thing remembers what has dented it or set it in motion, for as long as it may still
// fly, roll or burn from that. What it does later is the work of whoever moves it then.
const MEMORY=20           // seconds
export function remember(arena,obj,deed=arena.deed){
  obj.deed=deed
  obj.deedUntil=arena.time+MEMORY
}
// A block that falls is its own chain. The vehicle of the player does what he does.
export function deedOf(arena,obj){
  if(obj===arena.physics.driven)return null
  if(obj.deed===undefined)return obj.chain??null
  return arena.time<obj.deedUntil?obj.deed:null
}
// Whether nobody is to blame that `fast` runs into `slow`. As long as nobody has
// touched a thing, its `unpaid` is undefined. A driver who sees the other thing
// too late is the doing of whoever left that there, and rubble belongs to the
// last house that fell on the heap. While a disaster rages the rest is its doing.
export function nobodys(arena,fast,slow){
  if(fast.unpaid)return true
  if(fast.active&&fast.unpaid===false||fast===arena.physics.driven)return false
  return !!(slow.unpaid??slow.latest?.chain?.unpaid??arena.disasters?.upsets)
}
// By its place in the chain, and more if that was planned or if nobody was inside. A building
// that still stands has no place, and everything else has none either.
const rank=(own,cause)=>own?.place?CHAIN[Math.min(own.place,CHAIN.length)-1]*(PLAN[cause]??1)*(own.empty?EMPTY:1):1
const personnel={patrol:'officer',apc:'trooper',engine:'firefighter',truck:'trooper',ambulance:'medic',civilian:'civilian'}

export class Score {
  constructor(mode='free'){
    this.mode=mode            // 'free' for a run, or 'sandbox', which counts but pays nothing
    this.total=0
    this.counts=Object.fromEntries(Object.keys(DESTRUCTION).map(key=>[key,0]))
    this.fatalities=Object.fromEntries(Object.keys(FATALITIES).map(key=>[key,0]))
    this.counted=new WeakSet()
    this.lostFloors=new WeakMap()
    this.opened=new WeakMap() // whether nobody was in a building when its first floor went
    this.safe=new WeakSet()
    this.evacuated=0
    this.saved=new WeakSet()
    this.rescued=0
    this.displaced=0
    this.trapped=0
    this.injured=0
    this.treating=new WeakSet()
    this.chain=null
    this.chainTime=0
    this.bestChain=0
    this.sequence=0
    this.links=new WeakMap()
    this.series=new WeakSet()
    this.floors=0
    this.collapses=0
    this.vehicles=0
    this.progress=0
    this.multiplier=1
    this.peak=1
    this.comboTime=0
    this.ended=false          // by ending.js
  }
  // Keep the cause on physical fragments, independent of the combo clock.
  // Weak membership avoids retaining buildings in a saved results screen.
  // Nobody is paid for a building that a missile of the F-16s has brought down.
  beginChain(unpaid=false,cause=''){
    const chain={id:++this.sequence,buildings:0,floors:0,points:0,unpaid:!!unpaid,cause}
    this.links.set(chain,new WeakMap())
    return chain
  }
  // What a chain has paid for a building, and its place among those that have lost a
  // floor in it.
  member(chain,building){
    const members=this.links.get(chain)
    if(!members||!building)return null
    if(!members.has(building))members.set(building,{place:0,points:0})
    return members.get(building)
  }
  // Whether this building has lost a floor in that chain.
  lost(chain,building){return !!this.links.get(chain)?.get(building)?.place}
  // Asked once for each building, by isEmpty() from vacancy.js. Whoever comes back later
  // for the rest of it finds it as it was then.
  empty(building){
    if(!this.opened.has(building))this.opened.set(building,!!this.isEmpty?.(building))
    return this.opened.get(building)
  }
  // `from` is the building, or the car or train that somebody has left. Only a building pays.
  evacuate(person,from){
    if(this.ended||!person||person.dead||this.safe.has(person))return false
    this.safe.add(person)
    this.evacuated++
    if(from?.kind==='tower')this.total+=OUT
    this.onEvacuated?.(person)
    return true
  }
  // Somebody in an ambulance. Whoever dies on the way was not rescued.
  rescue(person){
    if(this.ended||!person||person.dead||this.saved.has(person))return false
    this.saved.add(person)
    this.recovered(person)
    this.rescued++
    this.onRescued?.(1)
    return true
  }
  destroy(object,floors=0,chain){
    if(this.ended||!object)return
    let share=1
    if(object.kind==='tower'&&floors>0){
      // The same structure can shear several times. Use the actual change
      // in height so duplicate notifications cannot add phantom floors.
      if(object.rows && Number.isInteger(object.floorsAtStart)){
        const lost=object.floorsAtStart-object.rows.length
        floors=lost-(this.lostFloors.get(object)??0)
        if(floors<=0)return
        this.lostFloors.set(object,lost)
      }
      const empty=this.empty(object)
      if(chain?.unpaid)return
      if(empty)share=CALMER
      this.floors+=floors
      this.counts.floors+=floors
      const own=this.member(chain,object)
      if(own){
        chain.floors+=floors
        if(!own.place){
          own.place=++chain.buildings
          own.empty=empty
          // Its wounds until now were paid like those of any other building.
          this.pay(chain,Math.round(own.points*(rank(own,chain.cause)-1)))
          if(empty)this.onEmpty?.(object)
        }
        if(chain.buildings>=2){
          this.chain=chain
          this.bestChain=Math.max(this.bestChain,chain.buildings)
          this.chainTime=4.5
        }
      }
      this.onDestroyed?.('floors',floors)
      this.onIncident?.('floors',floors,share)
    }
    if(this.counted.has(object))return
    const key=Object.hasOwn(DESTRUCTION,object.kind)?object.kind:object.vehicle?'traffic':null
    if(!key)return
    this.counted.add(object)
    this.counts[key]++
    this.onDestroyed?.(key,1)
    this.onIncident?.(key,1,share)
  }
  hurt(person){
    if(!this.ended&&!this.treating.has(person)){
      this.treating.add(person)
      this.injured++
      this.onHurt?.(person)
    }
  }
  recovered(person){
    if(!this.ended&&this.treating.delete(person))this.injured--
  }
  // Someone run over by a responder is nobody's score and raises no alarm.
  excuse(person){
    this.recovered(person)
    this.counted.add(person)
  }
  casualty(person){
    if(this.ended||!person||this.counted.has(person))return
    this.recovered(person)
    if(this.saved.delete(person)){
      this.rescued--
      this.onRescued?.(-1)
    }
    const key=personnel[person.occupation??person.role]
    if(!key)return
    this.counted.add(person)
    this.fatalities[key]++
    this.onCasualty?.(key,1)
    this.onIncident?.(key,1)
  }
  // One collapse is one hit. What it crushes on its way belongs to it, and a building
  // counts once in a series, however often it is hit.
  isStep(event,deed,building){
    if(deed?.buildings&&event!=='collapse')return false
    if(!building)return true
    if(this.series.has(building))return false
    this.series.add(building)
    return true
  }
  pay(deed,points,own=null){
    this.total+=points
    if(this.links.has(deed))deed.points+=points
    if(own)own.points+=points
  }
  // `deed` as in blame(), `building` if the award is for one. Returns how large the hit
  // is for the city. That knows no prices: the stars ask for the damage alone.
  add(value,event='hit',deed=null,building=null){
    if(this.ended||value<=0)return 0
    if(event==='vehicle')this.vehicles++
    if(event==='collapse')this.collapses++
    const {chip,per,gain,most}=SERIES
    // Chips and breakaway props contribute a part of a step.
    if(this.isStep(event,deed,building))this.progress+=event==='hit'&&value<100?chip:1
    this.multiplier=Math.min(most,1+gain*Math.floor(this.progress/per))
    this.peak=Math.max(this.peak,this.multiplier)
    const own=this.member(deed,building),{cause}=deed??{},series=Math.max(this.multiplier,WORK[cause]??1)
    this.pay(deed,Math.round(value*BASE*(CAUSE[cause]??1)*rank(own,cause)*series),own)
    this.comboTime=3.5
    return value*this.multiplier
  }
  // Pays for everything in a chain once more, without a step and without a hit.
  payAgain(chain){
    if(this.ended)return 0
    const points=Math.round(chain.points*CLEAN)
    this.total+=points
    return points
  }
  tick(seconds){
    this.chainTime=Math.max(0,this.chainTime-seconds)
    this.comboTime=Math.max(0,this.comboTime-seconds)
    if(this.comboTime<1e-8){
      this.comboTime=0
      this.progress=0
      this.multiplier=1
      this.series=new WeakSet()
    }
  }
}
