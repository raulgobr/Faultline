import {vec,clamp} from './common.js'
import {groundAt} from './world.js'

// The one thing that the screen asks the player to do, `arena.goal`:
//   .card        null or {title,text,lamps,bar,timer,tone}. `lamps` are the lines of the
//                district that it is about, each {id,state} as in districts.js
//   .about       'act', 'operation', 'target', 'fallen', 'district' or ''
// In this order: the last act, a running operation, the first target, the district in which
// the player is or that is nearest to him. marks(add) shows the place.
const LOOK=.5             // seconds between two looks
const STAY=1.5            // seconds in another district before the goal follows
const TOLD=6              // seconds that a district which has just fallen is on the screen
const ABOVE=18            // metres from the ground to the mark of a district
const OPEN=.45            // of the vents of Goliath, from there on a hit counts
const BOXES={cabinet:'power box',substation:'substation'} // what stands beside him, `boss.box`

const more=n=>`Cut ${n} more line${n===1?'':'s'}.`
// How far it is to a district, 0 inside.
const gap=({left,right,top,bottom},p)=>Math.hypot(p.x-clamp(p.x,left,right),p.z-clamp(p.z,top,bottom))

export class Goal{
  constructor(arena,player){
    this.name='goal'
    this.arena=arena
    this.player=player
    this.card=null
    this.about=''
    this.district=null     // the one that is asked for
    this.other=null        // the one in which the player is meanwhile, and since when
    this.since=0
    this.fallen=null       // the latest that fell, and until when that is told
    this.until=-Infinity
    this.due=0
    this.p=vec()           // the middle of the district
  }
  // Only a player who stays in the next district wants to go on there. Whoever flies over
  // it keeps his goal.
  settle(){
    const {arena:{districts,time},player:{eye}}=this,here=districts.at(eye.x,eye.z)
    if(this.district?.down)this.district=null
    if(here&&!here.down&&here!==this.district){
      if(here!==this.other){this.other=here;this.since=time}
      if(!this.district||time-this.since>=STAY)this.district=here
    }else this.other=null
    if(this.district)return
    let least=Infinity
    for(const d of districts.list){
      const far=d.down?Infinity:gap(d.box,eye)
      if(far<least){least=far;this.district=d}
    }
  }
  place({left,right,top,bottom}){
    const x=(left+right)/2,z=(top+bottom)/2
    this.p.set(x,groundAt(x,z)+ABOVE,z)
  }
  // Whatever can be done to him right now comes first.
  act(){
    const {boss,ending}=this.arena
    const card=text=>({title:'Goliath',text,tone:'bad',bar:boss?.maxHp?Math.max(0,boss.hp/boss.maxHp):undefined})
    if(ending.goliath)return card(boss?.state==='falling'?'He goes down. Stay clear of him.':'He is down. Get away from the reactor.')
    if(!boss?.alive)return card('He comes out of the harbor. Wait for him among the towers.')
    if(boss.stunned||boss.guns?.vents>OPEN)return card('His vents are open. Hit them.')
    if(boss.box?.alive)return card(`Blow up the ${BOXES[boss.box.kind]??'transformer'} beside him. That stops him.`)
    return card(boss.broken>1?'He cannot walk. Drop a tower on his head.':'Drop a tower on his head, or shoot his knees.')
  }
  operation(){
    const {missions,districts}=this.arena,card=missions?.run&&missions.hud?.()
    return card?{...card,lamps:districts?.of(missions.run.mission?.district)?.lines}:null
  }
  // What to do with a district that still stands.
  ask(d){return {title:d.name,text:`${more(this.arena.districts.left(d))} Hit ${d.weak}.`,lamps:d.lines}}
  find(){
    const {arena}=this,{districts,firstTarget,ending,time}=arena
    if(ending?.state==='act')return ['act',this.act()]
    const job=this.operation()
    if(job)return ['operation',job]
    if(firstTarget?.active){
      const d=districts?.of('central')
      return ['target',{title:d?.name??'Breakwater',text:firstTarget.line,lamps:d?.lines,tone:'warn'}]
    }
    if(!districts||ending?.state==='over')return ['',null]
    if(time<this.until)return ['fallen',{title:this.fallen.name,lamps:this.fallen.lines,tone:'good',
      text:`Fallen. ${districts.down} of ${districts.list.length} down.`}]
    this.settle()
    if(!this.district)return ['',null]
    this.place(this.district.box)
    return ['district',this.ask(this.district)]
  }
  step(){
    const {time}=this.arena
    if(time<this.due)return
    this.due=time+LOOK
    ;[this.about,this.card]=this.find()
  }
  event(kind,p,size,dir,obj){
    if(kind==='districtDown'&&obj?.name){
      this.fallen=obj
      this.until=this.arena.time+TOLD
    }else if(kind!=='lineCut'&&kind!=='lineBack')return
    // The lamp goes out in the moment when the line goes.
    this.due=0
  }
  // Everything else that can be the goal has marks of its own. A district has one only as
  // long as the player is not there.
  marks(add){
    const {about,district}=this
    if(about==='district'&&gap(district.box,this.player.eye))add(this.p,district.name,'info')
  }
  dispose(){this.arena=this.player=this.district=this.other=this.fallen=this.card=null}
}

export function createGoal(arena,player){
  return player?new Goal(arena,player):null
}
