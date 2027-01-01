import {PITCH,vec} from './common.js'
import {CENTRAL,areaAt,landAt} from './world.js'
import {blockAt,shutBlock} from './street-graph.js'

// The hunt lives on the same lines as the city. Five hearts feed it, and what is destroyed
// there is missing from every later wave for the rest of the run, also with stars that are
// held. What is in the street or in the air by then goes on, and the first police car always
// comes. Where there are no such places everything is as ever. That a heart is dead is told
// by districts.js. What the hunt loses with it is here, see loss().
export const SHARE=.6            // of the tanks of Cinder Point that have to go
export const LONGER=10           // seconds that every star lasts longer without the fort
export const SOONER=1.5          // times as fast they lose somebody in a block without current
export const HIDDEN=2            // and in a district that has fallen
export const DRY=120             // seconds after the refinery until the petrol stations are dry
const RATIONED=1/1.3             // pace of the army on its way then, for 30 % more time
const ABLAZE=12                  // bays of a house that burn, and nobody drives past it
const HEAT=12                    // metres around the middle of the street in front of it then
const LOOK=.5                    // seconds between two looks
const COLLECT=3                  // seconds in which the rest of a raid joins the same line
const ROOM=34                    // letters that fit under the stars

// What stands at the fort: how it is called, and the most that a wave is short of once all
// of it has burned there.
const ARMY={tank:{words:'tanks',most:3},truck:{words:'trucks',most:3},helicopter:{words:'helicopters',most:4},fighter:{words:'jets',most:2}}
// The unit that a star is named after, see `labels` in response.js.
const NAMED={2:'patrol',3:'helicopter',4:'tank',5:'truck',6:'fighter'}
const and=new Intl.ListFormat('en-GB')

const HUNTERS=new Set(['patrol','apc','tank','truck'])
const none=()=>0,half=n=>Math.floor(n/2),most=n=>Math.ceil(n/2),single=n=>Math.min(n,1)
// `left` tells how many of a kind still come, `why` stands under the stars, and `sub` is what
// the hunt has to do without. See below for `find`.
const HEARTS=[
  {id:'command',name:'Fort Calder',feeds:'Radar, dome and mast call tanks and helicopters',find:fort,
    left:{tank:none,helicopter:none},why:'Fort Calder is down',sub:'No more tanks or helicopters'},
  {id:'fuel',name:'Cinder Point',feeds:'Fuels tanks, trucks and jets',find:refinery,
    left:{tank:half,apc:most,truck:most,fighter:single},why:'the refinery burns',sub:'Half as many tanks come, and late'},
  {id:'power',name:'Dynamo Flats',feeds:'Powers the street cameras',find:station,
    left:{},sub:'In dark streets they lose you sooner'}
]
// The dam, and the four bridges to the island. Both hold or are gone, and everybody can see
// which. So they have no mark of their own on the map.
const WORKS={
  water:{gone:({reservoir})=>!!reservoir?.broken,sub:'Police and army cannot pass a burning house'},
  roads:{gone:({bridges})=>!!bridges?.length&&bridges.every(b=>b.roadOpen===false),sub:'Police and army come by boat, and boats sink'}
}

const flames=(x,z)=>({p:{x,z},a:{kind:'fire'},radius:HEAT,x:HEAT,z:HEAT,bottom:0})

// Where each of them is, and how much of what has to go is gone, which is 1 when it is dead.
const middle=list=>list.reduce((p,a)=>p.add(a.p),vec()).divideScalar(list.length)
const AERIALS={'Search radar':'dish','Radome':'ball','Radio mast':'m5'}
function fort({structures:{list}}){
  const all=Object.keys(AERIALS).map(name=>list.find(s=>s.area==='fort'&&s.name===name))
  if(!all.every(Boolean))return null
  const tops=all.map(s=>s.ids.get(AERIALS[s.name]))
  return {p:middle(all),lost:()=>tops.filter(m=>!m.standing).length/tops.length}
}
function refinery({refinery:works}){
  const vessels=works?.vessels
  if(!vessels?.length)return null
  return {p:middle(vessels),lost:()=>works.gone/(vessels.length*SHARE)}
}
function station({plant}){
  return plant?{p:middle(plant.yard),lost:()=>plant.live?plant.share:1}:null
}

export class Lifelines{
  constructor(arena){
    this.arena=arena
    // The rows of HEARTS that this city has, for the map with {p,dead,share} as well.
    this.hearts=[]
    this.found=false
    this.look=0
    this.dryAt=Infinity
    this.parked={}               // {all,gone} of each kind at the fort
    this.raid=null               // {kinds,until,mine}, first losses there that are not told yet
    this.daring=null             // the police car that no fire stops, see dare()
    for(const {area,kind} of arena.city?.parked??[]){
      const as=kind==='jet'?'fighter':kind
      if(area==='fort'&&ARMY[as])(this.parked[as]??={all:0,gone:0}).all++
    }
  }
  // Whether this heart is dead: 'command', 'fuel', 'power', 'water' or 'roads'. None of them
  // ever recovers.
  dead(id){return this.hearts.some(h=>h.id===id&&h.dead)||!!WORKS[id]?.gone(this.arena)}
  // What the hunt has to do without once it is, in a few words.
  loss(id){return (HEARTS.find(h=>h.id===id)??WORKS[id])?.sub??''}

  step(){
    const {arena}=this,{time}=arena
    if(time<this.look)return
    this.look=time+LOOK
    // The structures of a run are built after the response.
    if(!this.found&&arena.structures?.list){
      this.found=true
      this.hearts=HEARTS.map(row=>({row,place:row.find(arena)})).filter(a=>a.place)
        .map(({row,place})=>({...row,...place,dead:false,share:0}))
    }
    for(const heart of this.hearts)if(!heart.dead){
      heart.share=Math.min(1,heart.lost())
      if(heart.share===1)this.die(heart)
    }
    if(time>=this.raid?.until)this.tellFewer()
    if(time>=this.dryAt)this.runDry()
  }
  tell(text,sub,tone){this.arena.emit('notice',this.arena.response.player.eye.clone(),1,null,{text,sub,tone})}
  die(heart){
    const {arena}=this
    heart.dead=true
    if(heart.id==='fuel')this.dryAt=arena.time+DRY
    if(heart.id!=='command')return
    // The present star lasts longer as well, and the beeps before the next one begin anew.
    arena.response.warning=0
    arena.response.schedule()
  }
  // One that leaks already has petrol left for its own end.
  runDry(){
    const stations=(this.arena.petrol??[]).filter(a=>a.alive&&a.due===Infinity)
    this.dryAt=Infinity
    for(const a of stations)a.dry=true
    if(stations.length)this.tell('Petrol stations are dry','They burn, but they do not blow up any more','info')
  }

  // Somebody has destroyed a parked vehicle, see damage() in response-losses.js.
  lose({kind,p}){
    const {time,unpaid}=this.arena,stand=this.parked[kind]
    if(!stand||areaAt(p.x,p.z)?.id!=='fort'||stand.gone++)return
    this.raid??={kinds:[],until:time+COLLECT,mine:false}
    this.raid.kinds.push(kind)
    this.raid.mine||=!unpaid
  }
  // One line for each raid, and what a dead fort does not send anyway is no news.
  tellFewer(){
    const {kinds,mine}=this.raid,words=kinds.filter(kind=>this.left(kind,Infinity)).map(kind=>ARMY[kind].words)
    this.raid=null
    if(words.length)this.tell('Fort Calder',`Fewer ${and.format(words)} from now on`,mine?'good':'info')
  }

  // How many of a kind come where the difficulty asks for `n`.
  left(kind,n){
    const stand=this.parked[kind]
    let left=stand?Math.max(0,n-Math.min(ARMY[kind].most,Math.ceil(stand.gone*ARMY[kind].most/stand.all))):n
    for(const heart of this.hearts)if(heart.dead)left=heart.left[kind]?.(left)??left
    if(kind==='helicopter')return Math.max(0,left-this.rescuers)
    return kind==='patrol'&&this.cutOff?single(left):left
  }
  // Helicopters that have to fly to people who are stuck, see cableway.js.
  get rescuers(){return this.arena.cableway?.bound??0}
  // The player is on the island, and no bridge leads there any more. Police cars that are
  // there already go on. If there is none, one comes by boat.
  get cutOff(){
    const at=this.arena.response?.lastKnown
    return !!at&&this.dead('roads')&&landAt(at.x,at.z)===CENTRAL
  }
  // Without the dam a house that is well alight burns on, and police and army cannot drive past
  // it. These are the houses that stop this unit.
  walls(unit){
    if(!HUNTERS.has(unit.kind)||unit===this.daring||!this.dead('water'))return []
    return (this.arena.blaze?.fires??[]).filter(fire=>fire.count>=ABLAZE)
  }
  // For the long way, in blocks. Called by lookAtStreets() in street-graph.js.
  closeStreets(unit){
    for(const {b:{x,z}} of this.walls(unit))for(const side of [0,1]){
      shutBlock(blockAt(0,Math.floor(x/PITCH)+side,z))
      shutBlock(blockAt(1,Math.floor(z/PITCH)+side,x))
    }
  }
  // For the last street, where a vehicle may stop in front of the fire. There it is an
  // obstacle like a crater. Called by search() in corridor.js.
  heat(unit,near,reach,into){
    for(const {b:{x,z}} of this.walls(unit)){
      if(Math.abs(x-near.x)>reach+PITCH||Math.abs(z-near.z)>reach+PITCH)continue
      for(const side of [0,1])into.push(flames((Math.floor(x/PITCH)+side)*PITCH,z),flames(x,(Math.floor(z/PITCH)+side)*PITCH))
    }
  }
  // The first police car comes in any case. Where fires leave it no way, it drives past them.
  dare(unit){
    if(!this.walls(unit).length||unit.kind!=='patrol'||
      this.arena.response.units.some(u=>u.kind==='patrol'&&u.hp>0&&!u.leaving))return false
    this.daring=unit
    return true
  }
  // Why a star brings none or fewer of the unit that it is named after, or ''. Those who
  // are in the street already count, or the line would deny what everybody sees.
  cause(stars,counts){
    const kind=NAMED[stars],all=counts[kind],few=this.left(kind,all)
    if(!kind||few===all)return ''
    const left=Math.max(few,this.arena.response.units.filter(u=>u.kind===kind&&u.hp>0&&!u.leaving).length)
    if(left>=all)return ''
    // A heart answers only for what its own rule takes away.
    const heart=this.hearts.find(h=>h.dead&&h.left[kind]?.(all)===few),police=kind==='patrol'
    const why=heart?.why??(police?'bridges are down':kind==='helicopter'&&this.rescuers?'out on a rescue':'lost at the fort')
    const text=`${left?'Few':'No'} ${police?'police cars':ARMY[kind].words}: ${why}`
    return text.length>ROOM?text.replace('Fort Calder','the fort'):text
  }
  // Share of its pace at which one of them drives on its way.
  pace(kind){return this.hearts.some(h=>h.id==='fuel'&&h.dead&&h.left[kind])?RATIONED:1}
  // How many times as fast they lose somebody at this place. Nobody is left to ask in a
  // district that has fallen, and no camera works in a block without current, whoever has cut
  // it off. An upgrade counts everywhere.
  haste(p){
    const {districts,power,perks}=this.arena
    return (districts?.hides(p)?HIDDEN:power?.lit(p.x,p.z)===false?SOONER:1)/(perks?.escape??1)
  }
}
