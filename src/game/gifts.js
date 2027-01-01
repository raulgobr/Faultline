import {STARTS,beginAt} from './gifts-starts.js'
import {HANDOUTS,lightPump,service} from './gifts-places.js'

// What a district that fell in an earlier run gives in every later one, `arena.gifts`:
//   .has(id)     whether this run has the gift of that district, from career.fallen
//   .start(id)   puts the player where he wants to begin, see gifts-starts.js
// The city is built before the career is known. So whatever has a place in it comes with
// the first steps of the run, one thing in each, see gifts-places.js. What falls now gives
// its gift from the next run on. The free sandbox has all of them and earns none.
//
// Asked elsewhere: power in render/post-exposure.js, oldtown in street-graph.js, refinery
// in autocannon.js, pinewood and goldfield by the map, which draws windOf().
const LOOK=.5             // seconds between two looks at what is near
export const GIFTS=[
  {id:'central',text:'you can start on a roof of the island'},
  {id:'north',text:'you can start in Northbank with charges in hand'},
  {id:'fort',text:'a helicopter waits for you at the plaza'},
  {id:'docks',text:'one container in twelve holds armor'},
  {id:'refinery',text:'one round blows up any car or petrol station'},
  {id:'power',text:'your mask lets you see in the dark'},
  {id:'oldtown',text:'tanks and trucks stay out of its lanes'},
  {id:'pier',text:'the wheel is loose: one hit and it rolls'},
  {id:'airport',text:'you can land at the airport to rearm and repair'},
  {id:'concourse',text:'a helicopter waits beside the terminal'},
  {id:'cargo',text:'one of its containers holds supplies'},
  {id:'airfield',text:'an armed F-16 stands ready for you'},
  {id:'meridian',text:'you can start on the deck of the Needle'},
  {id:'hills',text:'you can start in Fernhill, far from the police'},
  {id:'pinewood',text:'the map shows the wind'},
  {id:'highmoor',text:'you can start on the summit'},
  {id:'goldfield',text:'the map shows where smoke drifts'},
  {id:'quarry',text:'you carry three more charges'}
]
const textOf=id=>GIFTS.find(gift=>gift.id===id)?.text??''
// A sentence for the career page.
export const giftText=id=>textOf(id).replace(/^./,c=>c.toUpperCase())
// Where a run may begin: the plaza first, then what has fallen. The sandbox has them all.
export const startsOf=(career,mode='free')=>STARTS.filter(({id,spot})=>!spot||mode==='sandbox'||career?.fallen?.[id]>0)
  .map(({id,name})=>({id,name}))
// The wind over the roofs in metres a second and the way that it blows, or null.
export function windOf(arena){
  const wind=arena?.weather?.wind
  return wind?{x:wind.x,z:wind.z,strength:Math.hypot(wind.x,wind.z)}:null
}

export class Gifts{
  constructor(arena,player){
    this.name='gifts'
    this.arena=arena
    this.player=player
    this.whose=null         // the career that the gifts are for, or 'sandbox'
    this.open=new Set()
    this.due=[]             // what still has to get its place
    this.places=[]          // {p,text,far,obj,gone}, what the screen points at from `far` metres
    this.shown=[]
    this.served=false       // the aircraft has been seen to since it landed
    this.next=0
  }
  // Until somebody plays in this city nobody knows what he gets.
  meet(){
    const {career,score}=this.arena,whose=score?.mode==='sandbox'?'sandbox':career??null
    if(whose===this.whose)return
    this.whose=whose
    this.open=new Set(GIFTS.filter(({id})=>whose==='sandbox'||whose?.fallen?.[id]>0).map(({id})=>id))
    this.due=HANDOUTS.filter(({id})=>this.open.has(id))
  }
  has(id){
    this.meet()
    return this.open.has(id)
  }
  start(id){
    const start=STARTS.find(a=>a.id===id)
    return !!start&&(!start.spot||this.has(id)&&beginAt(this.arena,this.player,start))
  }

  step(){
    this.meet()
    if(this.due.length)return this.due.shift().give(this)
    if(this.arena.time<this.next)return
    this.next=this.arena.time+LOOK
    service(this)
    this.point()
  }
  // Something to find, pointed at from so many metres.
  place(p,text,far,obj=null){
    const place={p,text,far,obj,gone:false}
    this.places.push(place)
    return place
  }
  // The nearest of each kind. Whoever has sat in his aircraft knows where it is.
  point(){
    const {player,places,shown}=this,{eye,craft}=player,near=new Map()
    for(const o of places){
      if(o.obj&&(o.obj===craft?.obj||!o.obj.body||o.obj.hp<=0))o.gone=true
      const d=o.gone||craft?.wings?Infinity:o.p.distanceTo(eye)
      if(d<o.far&&d<(near.get(o.text)?.d??Infinity))near.set(o.text,{o,d})
    }
    shown.length=0
    for(const {o} of near.values())shown.push(o)
  }
  marks(add){
    for(const o of this.shown)if(!o.gone)add(o.p,o.text,'good')
  }
  tell(p,text,sub){this.arena.emit('notice',p.clone(),1,null,{text,sub,tone:'good'})}

  event(kind,p,size,dir,obj){
    if(kind==='districtDown')this.earn(p,obj)
    else if(kind==='petrolBurn'&&obj?.station&&this.has('refinery'))lightPump(this.arena,obj.station)
  }
  // The first time ever it is worth a line.
  earn(p,district){
    const {career,score}=this.arena
    if(!district||!career?.fell||score?.mode==='sandbox')return
    const first=!(career.fallen?.[district.id]>0),text=textOf(district.id)
    career.fell(district.id)
    if(first&&text)this.tell(p,district.name,'From the next run on '+text)
  }
  dispose(){
    this.due.length=this.places.length=this.shown.length=0
  }
}

export function createGifts(arena,player){
  return player?new Gifts(arena,player):null
}
