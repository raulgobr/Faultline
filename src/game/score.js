import { RUN_TIME } from './common.js'

export const DESTRUCTION={
  tower:'Buildings',floors:'Floors lost',bridge:'Bridges',helicopter:'Helicopters',fighter:'F-16s',tank:'Tanks',
  patrol:'Police cars',apc:'Armored carriers',engine:'Fire engines',tanker:'Fuel tankers',boat:'Boats',traffic:'Civilian cars',
  truck:'Army trucks',ambulance:'Ambulances',landing:'Landing craft',petrol:'Petrol stations',
  structure:'Structures',crane:'Cranes',tankfarm:'Fuel tanks',train:'Train cars',aircraft:'Aircraft',boss:'Goliath',reactor:'Reactor'
}
export const FATALITIES={
  civilian:'Civilians',officer:'Police officers',trooper:'Soldiers',firefighter:'Firefighters',medic:'Paramedics'
}
// What happens in `work` is the doing of the city's own forces, if `unpaid`. It
// gives the player neither points nor stars.
export function blame(arena,unpaid,work){
  const before=arena.unpaid
  arena.unpaid=!!(before||unpaid)
  try{return work()}finally{arena.unpaid=before}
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
const personnel={patrol:'officer',apc:'trooper',engine:'firefighter',truck:'trooper',ambulance:'medic',civilian:'civilian'}

export class Score {
  constructor(mode='free'){
    this.mode=mode
    this.left=RUN_TIME
    this.total=0
    this.counts=Object.fromEntries(Object.keys(DESTRUCTION).map(key=>[key,0]))
    this.fatalities=Object.fromEntries(Object.keys(FATALITIES).map(key=>[key,0]))
    this.counted=new WeakSet()
    this.lostFloors=new WeakMap()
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
    this.chains=0
    this.bestChain=0
    this.sequence=0
    this.links=new WeakMap()
    this.floors=0
    this.collapses=0
    this.vehicles=0
    this.hits=0
    this.progress=0
    this.multiplier=1
    this.peak=1
    this.comboTime=0
    this.ended=false
  }
  // Keep the cause on physical fragments, independent of the combo clock.
  // Weak membership avoids retaining buildings in a saved results screen.
  // Nobody is paid for a building that a missile of the F-16s has brought down.
  beginChain(unpaid=false){
    const chain={id:++this.sequence,buildings:0,floors:0,points:0,unpaid:!!unpaid}
    this.links.set(chain,new WeakSet())
    return chain
  }
  evacuate(person){
    if(this.ended||!person||person.dead||this.safe.has(person))return false
    this.safe.add(person)
    this.evacuated++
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
    if(object.kind==='tower'&&floors>0){
      // The same structure can shear several times. Use the actual change
      // in height so duplicate notifications cannot add phantom floors.
      if(object.rows && Number.isInteger(object.floorsAtStart)){
        const lost=object.floorsAtStart-object.rows.length
        floors=lost-(this.lostFloors.get(object)??0)
        if(floors<=0)return
        this.lostFloors.set(object,lost)
      }
      if(chain?.unpaid)return
      this.floors+=floors
      this.counts.floors+=floors
      const members=this.links.get(chain)
      if(members){
        chain.floors+=floors
        if(!members.has(object)){
          members.add(object)
          if(++chain.buildings===2)this.chains++
        }
        if(chain.buildings>=2){
          this.chain=chain
          this.bestChain=Math.max(this.bestChain,chain.buildings)
          this.chainTime=4.5
        }
      }
      this.onDestroyed?.('floors',floors)
      this.onIncident?.('floors',floors)
    }
    if(this.counted.has(object))return
    const key=Object.hasOwn(DESTRUCTION,object.kind)?object.kind:object.vehicle?'traffic':null
    if(!key)return
    this.counted.add(object)
    this.counts[key]++
    this.onDestroyed?.(key,1)
    this.onIncident?.(key,1)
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
  add(value, event='hit',chain){
    if(this.ended || value<=0)return
    if(event==='vehicle')this.vehicles++
    if(event==='collapse')this.collapses++
    // Chips and breakaway props contribute a quarter step. A newly lost
    // load-bearing bay advances a full step even at the low interior rate.
    this.progress+=event==='hit'&&value<100?.25:1
    this.multiplier=Math.min(8,1+Math.floor(this.progress/3))
    this.peak=Math.max(this.peak,this.multiplier)
    const points=Math.round(value*this.multiplier)
    this.total+=points
    if(event==='collapse'&&this.links.has(chain))chain.points+=points
    this.comboTime=3.5
    this.hits++
  }
  tick(seconds){
    this.chainTime=Math.max(0,this.chainTime-seconds)
    if(this.mode==='rush'){
      this.left=Math.max(0,this.left-seconds)
      // Repeated fixed-frame subtraction can leave picoseconds on the clock.
      if(this.left<1e-8)this.left=0
      this.ended=this.left===0
    }
    this.comboTime=Math.max(0,this.comboTime-seconds)
    if(this.comboTime<1e-8){
      this.comboTime=0
      this.hits=0
      this.progress=0
      this.multiplier=1
    }
  }
}
