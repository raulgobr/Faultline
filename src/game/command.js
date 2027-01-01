import {RUNWAYS} from './airfield-plan.js'
import {isBroken} from './airtraffic-ground.js'

// What the hunt hears from others, and what its aircraft live on.
//
// The radar dome of Fort Calder and the control tower of the airport guide the aircraft of
// the army. Each is worth half. Without them helicopters take off later and have to come
// closer to find a player who hides. Jets need more than that: a tower and a whole runway.
// Without either of them they come once more, from far away and for a single pass, and then
// never again. Helicopters refuel at Breakwater Field. The Needle of Meridian carries the
// radio, without which everybody knows only what he sees himself, and the television mast of
// Fernhill carries the reports of the people. Soldiers load up at the two supply posts of
// army-post.js.
//
// Each of these goes with its own steel or with its whole district, and nobody builds it up
// again in the same run. Where there are no such places everything is as ever. What all of
// Fort Calder is worth is in lifelines.js.
//   .radio       false once the police and the army have no radio any more
//   .jets        false once no jet comes any more
//   .keen        share of its range from which an aircraft finds a player who hides
//   .late(kind,t)   whether the aircraft that is wanted now is still on the ground
//   .launch()    a jet takes off: whether it has only one pass, see sortie.js
export const DELAY=40            // seconds later without both
export const LATER=10            // seconds that each next star takes longer without the mast
export const FUEL=60             // seconds that a helicopter stays without Breakwater Field
const NARROW=.5                  // share of the range in a search that goes with both
const LOOK=.5                    // seconds between two looks
const LAPSED=12                  // seconds without a call until the next is a new one
const FORMATION=14               // seconds in which the others of the last jets follow
const ALONE=20                   // seconds from one helicopter to the next without the field
const TRUCKS=5,EMPTY=30          // stars from which trucks come, seconds that one of them waits for each lost post
const ONCE='F-16s come once more, then never again'

const named=(list,name)=>list.find(s=>s.name===name)
// The dome is one of the three aerials of the fort. Only the end of all of them is in the
// news. The tower is the new one of the airport, or the old one where that is missing.
const POSTS=[
  {id:'dome',home:'fort',guides:true,part:list=>named(list,'Radome')?.ids.get('ball')},
  {id:'tower',home:'cargo',guides:true,part:(list,city)=>(list.find(s=>s.def===city?.flightTower)??named(list,'Control tower'))?.ids.get('cab')},
  {id:'needle',home:'meridian',part:list=>named(list,'The Needle')?.ids.get('mast6'),
    text:'The police radio is dead',sub:'Out of sight, they lose you at once'},
  {id:'mast',home:'hills',part:list=>named(list,'Television mast')?.ids.get('mast8'),
    text:'Television is off the air',sub:`Each next star takes ${LATER} seconds longer`}
]
const GUIDES=POSTS.filter(a=>a.guides).length

export class Command{
  constructor(arena){
    this.arena=arena
    this.posts=null
    this.lost=0                  // 0 to 1
    this.look=0
    this.calls={}
    this.last=false              // jets have no runway or no tower, each has one pass
    this.until=Infinity          // when the last of them has taken off
    this.dry=false               // no fuel for helicopters, and that has been told
    this.due=0                   // the next star, with what the mast has added to it
    this.wait=0                  // seconds that the next truck still has to wait
  }
  step(){
    const {arena}=this,{structures,city,time}=arena
    this.hold(arena.response)
    if(time<this.look)return
    this.look=time+LOOK
    // The structures of a run are built after the response.
    if(!this.posts){
      if(!structures?.list)return
      this.posts=POSTS.map(a=>({...a,part:a.part(structures.list,city),down:false})).filter(a=>a.part)
    }
    for(const post of this.posts)if(!post.down&&(!post.part.standing||this.fallen(post.home)))this.lose(post)
    if(!this.last){
      const text=this.fallen('airfield')?'The Runways are closed':this.broken()?'Both runways are broken':''
      if(text)this.ground(text)
    }
    if(this.fallen('airport'))this.refuel(time)
    for(const post of arena.supplies??[])if(!post.down&&!post.goods.size)this.empty(post)
    if(this.wait)this.holdTruck(time)
  }
  fallen(id){return !!this.arena.districts?.of(id)?.down}
  down(id){return !!this.posts?.find(a=>a.id===id)?.down}
  tell(text,sub){this.arena.emit('notice',this.arena.response.player.eye.clone(),1,null,{text,sub})}
  lose(post){
    post.down=true
    if(post.guides)this.lost=Math.min(1,this.lost+1/GUIDES)
    if(post.id==='tower')this.ground('The control tower is silent','Helicopters start late and search half blind')
    else if(post.text)this.tell(post.text,post.sub)
  }

  // ---- the radio and the reports ----
  get radio(){return !this.down('needle')}
  // Nobody hears where somebody who got away was seen, see search() in response.js.
  get silent(){return !this.radio}
  // The response works out the time of the next star anew with every report.
  hold(response){
    if(this.down('mast')&&response.level&&response.advance!==this.due)this.due=response.advance+=LATER
  }

  // ---- jets ----
  get jets(){return this.arena.time<=this.until}
  broken(){
    const holes=this.arena.craters?.list
    return !!holes?.length&&RUNWAYS.every(r=>isBroken(r,holes))
  }
  // Those in the air finish their pass. `also` is what helicopters lose with it. What would
  // not come anyway is no news.
  ground(text,also){
    const {units,lines}=this.arena.response
    const sub=!this.last&&lines.left('fighter',Infinity)>0?ONCE:also&&lines.left('helicopter',Infinity)>0?also:''
    this.last=true
    for(const u of units)if(u.kind==='fighter')u.last=true
    if(sub)this.tell(text,sub)
  }
  launch(){
    if(this.last)this.until=Math.min(this.until,this.arena.time+FORMATION)
    return this.last
  }

  // ---- helicopters ----
  refuel(t){
    const {response}=this.arena,{units,reserve}=response
    if(!this.dry){
      this.dry=true
      if(response.lines.left('helicopter',Infinity)>0)this.tell('Helicopters cannot refuel',`They fly home after ${FUEL} seconds`)
    }
    for(const u of units){
      if(u.kind!=='helicopter'||!(u.hp>0)||u.leaving||u.failing||!(u.age>FUEL))continue
      response.depart(u)
      reserve.helicopter=Math.max(reserve.helicopter??0,t+ALONE)
    }
  }

  // ---- trucks ----
  empty(post){
    post.down=true
    this.wait+=EMPTY
    if(this.arena.response.lines.left('truck',Infinity)>0)this.tell('Supply post destroyed',`The next army truck comes ${EMPTY} seconds later`)
  }
  // The wait begins once a truck is wanted.
  holdTruck(t){
    const {reserve,level}=this.arena.response
    reserve.truck=level<TRUCKS?t+this.wait:Math.max(reserve.truck??0,t)+this.wait
    if(level>=TRUCKS)this.wait=0
  }

  // Whether the aircraft that is wanted now is still on the ground. After that the
  // whole wave comes, and for one that was shot down the wait begins again.
  late(kind,t){
    if(kind==='fighter'&&!this.jets)return true
    if(!this.lost)return false
    const call=this.calls[kind]??={since:t,last:t}
    if(t-call.last>LAPSED)call.since=t
    call.last=t
    return t-call.since<DELAY*this.lost
  }
  get keen(){return 1-NARROW*this.lost}
}
