import {vec} from './common.js'
import {areaAt} from './world.js'
import {COLD} from './areas/refinery-fire.js'

// The hunt lives on the same lines as the city. Three hearts of the old city feed it, and
// what is destroyed there is missing from every later wave for the rest of the run, also
// with stars that are held and in a time attack. What is in the street or in the air by
// then goes on, and the first police car always comes. Where there are no such places
// everything is as ever.
export const SHARE=.6            // of the tanks of Cinder Point that have to go
export const LONGER=10           // seconds that every star lasts longer without the fort
export const SOONER=1.5          // times as fast they lose somebody in a block without current
export const DRY=120             // seconds after the refinery until the petrol stations are dry
const RATIONED=1/1.3             // pace of the army on its way then, for 30 % more time
const LOOK=.5                    // seconds between two looks
const COLLECT=3                  // seconds in which the rest of a raid joins the same line
const ROOM=34                    // letters that fit under the stars

// What stands at the fort: how it is called, and the most that a wave is short of once all
// of it has burned there.
const ARMY={tank:{words:'tanks',most:3},truck:{words:'trucks',most:3},helicopter:{words:'helicopters',most:4},fighter:{words:'jets',most:2}}
// The unit that a star is named after, see `labels` in response.js.
const NAMED={3:'helicopter',4:'tank',5:'truck',6:'fighter'}
const and=new Intl.ListFormat('en-GB')

const none=()=>0,half=n=>Math.floor(n/2),most=n=>Math.ceil(n/2),single=n=>Math.min(n,1)
// `left` tells how many of a kind still come, and `why` stands under the stars. See below
// for `find`.
const HEARTS=[
  {id:'command',name:'Fort Calder',feeds:'Radar, dome and mast call tanks and helicopters',find:fort,
    left:{tank:none,helicopter:none},why:'Fort Calder is down',
    text:'Fort Calder is silent',sub:'No more tanks or helicopters'},
  {id:'fuel',name:'Cinder Point',feeds:'Fuels tanks, trucks and jets',find:refinery,
    left:{tank:half,apc:most,truck:most,fighter:single},why:'the refinery burns',
    text:'Cinder Point burns',sub:'Half as many tanks come, and late'},
  {id:'power',name:'Dynamo Flats',feeds:'Powers the street cameras',find:station,
    left:{},
    text:'Dynamo Flats is dead',sub:'In dark streets they lose you sooner'}
]

// Where each of them is, how much of what has to go is gone, which is 1 when it is dead,
// and everything there that remembers whose doing that was.
const middle=list=>list.reduce((p,a)=>p.add(a.p),vec()).divideScalar(list.length)
const AERIALS={'Search radar':'dish','Radome':'ball','Radio mast':'m5'}
function fort({structures:{list}}){
  const all=Object.keys(AERIALS).map(name=>list.find(s=>s.area==='fort'&&s.name===name))
  if(!all.every(Boolean))return null
  const tops=all.map(s=>s.ids.get(AERIALS[s.name]))
  return {p:middle(all),lost:()=>tops.filter(m=>!m.standing).length/tops.length,hit:()=>all}
}
function refinery({refinery:works}){
  const vessels=works?.vessels
  if(!vessels?.length)return null
  return {p:middle(vessels),lost:()=>works.gone/(vessels.length*SHARE),hit:()=>vessels.filter(v=>v.state!==COLD)}
}
function station({plant,reactor}){
  if(!plant)return null
  const {yard,bank,steps,halls,domes}=plant
  // Whoever lets a reactor go up answers for all of the station.
  return {p:middle(yard),lost:()=>plant.live?plant.share:1,
    hit:()=>reactor&&!reactor.armed?[reactor]:[...yard,bank,steps,...halls,...domes.map(d=>d.s)]}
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
    for(const {area,kind} of arena.city?.parked??[]){
      const as=kind==='jet'?'fighter':kind
      if(area==='fort'&&ARMY[as])(this.parked[as]??={all:0,gone:0}).all++
    }
  }
  // Whether this heart is dead: 'command', 'fuel' or 'power'. None of them ever recovers.
  dead(id){return this.hearts.some(h=>h.id===id&&h.dead)}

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
    this.tell(heart.text,heart.sub,heart.hit().some(a=>a.unpaid===false)?'good':'info')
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
    return left
  }
  // Why a star brings none or fewer of the unit that it is named after, or ''. Those who
  // are in the street already count, or the line would deny what everybody sees.
  cause(stars,counts){
    const kind=NAMED[stars],all=counts[kind],few=this.left(kind,all)
    if(!kind||few===all)return ''
    const left=Math.max(few,this.arena.response.units.filter(u=>u.kind===kind&&u.hp>0&&!u.leaving).length)
    if(left>=all)return ''
    // A heart answers only for what its own rule takes away.
    const heart=this.hearts.find(h=>h.dead&&h.left[kind]?.(all)===few)
    const text=`${left?'Few':'No'} ${ARMY[kind].words}: ${heart?.why??'lost at the fort'}`
    return text.length>ROOM?text.replace('Fort Calder','the fort'):text
  }
  // Share of its pace at which one of them drives on its way.
  pace(kind){return this.hearts.some(h=>h.id==='fuel'&&h.dead&&h.left[kind])?RATIONED:1}
  // How many times as fast they lose somebody at this place. No camera works in a block
  // without current, whoever has cut it off.
  haste({x,z}){return this.arena.power?.lit(x,z)===false?SOONER:1}
}
