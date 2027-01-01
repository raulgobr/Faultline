import {clamp} from './common.js'
import {AUTO,lighting} from './looks.js'

// The time of day and the weather of a run. It begins in clear daylight and stays there
// for five minutes, then evening comes, night, a morning after rain and the next day. Now
// and then a thunderstorm moves in between, at most one in such a round. The clock is that
// of the simulation. It stands still in time attack, where everybody has the same light,
// and while the player has chosen a look.
//
//   follow(choice)  what the player has chosen: one of the looks holds the time, 'auto'
//                   lets it run. Returns {look,light}
//   at(seconds)     puts the clock there, so many seconds after the beginning
//   look            where the plan is, one of the five
//
// It sets `arena.look`, and `arena.light`: the numbers of this moment while one look turns
// into the next, or else null. Whoever draws or plays something asks lightOf() in looks.js.
const LASTS={day:300,gold:150,night:240,rain:150,storm:120} // seconds from one change to the next
const AFTER={day:'gold',gold:'night',night:'rain',rain:'day'}
export const CHANGE=45          // seconds from one look to the next
const STORMS=.6                 // share of the rounds that have a thunderstorm
const EARLY=1/3                 // share of them in which it comes before the evening, not before the morning
const HIDDEN=.06                // share of a change, before and after its middle, without any sun
const LEAP=.25                  // seconds at a time when the clock is put somewhere

const mix=(a,b,t)=>a+(b-a)*t
const ease=t=>{const x=clamp(t,0,1);return x*x*(3-2*x)}

// The light on the way from one look to another. The suns of two looks stand far apart.
// So the first hides behind a cloud, and the other one comes out. `sunny` is how much of
// either gets through.
export function between(from,to,share){
  const own=share<.5?from:to,sunny=ease((Math.abs(share-.5)-HIDDEN)/(.5-HIDDEN))
  const climate=from.climate.map((v,i)=>i<3?mix(v,to.climate[i],share):own.climate[3]*sunny)
  return {id:own.id,name:own.name,sun:own.sun,climate,night:mix(from.night,to.night,share),storm:mix(from.storm,to.storm,share),
    from,to,share,sunny}
}

// What a change means for the hunt, in the numbers of visibility.js and of the helicopters.
// Nothing about evening: they see as far as by day.
function newsOf(from,to,grounded){
  if(to==='night')return ['Night falls','In the dark they see you about half as far']
  if(to==='storm')return ['A storm comes in',grounded?'In the rain they see you about half as far':'Helicopters stay on the ground']
  if(from==='storm')return ['The storm is over',grounded?'They see you from farther away again':'Helicopters can take off again']
  if(from==='night')return ['Day breaks','The dark no longer hides you']
  return to==='day'?['The mist lifts','They see you from farther away again']:null
}

export class Daytime{
  constructor(arena,player){
    Object.assign(this,{name:'daytime',arena,player,auto:false})
    this.begin()
  }
  begin(){Object.assign(this,{look:'day',light:null,from:null,to:null,age:0,left:LASTS.day,stormAfter:null,then:null})}
  at(seconds){
    this.begin()
    for(let t=0;t<seconds;t+=LEAP)this.advance(Math.min(LEAP,seconds-t))
  }
  follow(choice){
    const {arena}=this
    this.auto=choice===AUTO
    arena.look=this.auto?this.look:lighting(choice).id
    arena.light=this.auto?this.light:null
    return {look:arena.look,light:arena.light}
  }
  step(dt){
    if(!this.auto||this.arena.score?.mode==='rush')return
    const {look}=this
    this.advance(dt)
    this.follow(AUTO)
    if(this.look!==look)this.tell(look)
  }
  advance(dt){
    if(this.to)return this.turn(dt)
    this.left-=dt
    if(this.left<=0)Object.assign(this,{from:lighting(this.look),to:lighting(this.next()),age:0})
  }
  // The dice for the thunderstorm fall once in a round, at the end of the day.
  next(){
    const {look}=this
    if(look==='storm')return this.then
    if(look==='day'){
      const dice=this.arena.random()/STORMS
      this.stormAfter=dice<EARLY?'day':dice<1?'night':null
    }
    if(this.stormAfter!==look)return AFTER[look]
    this.stormAfter=null
    this.then=AFTER[look]
    return 'storm'
  }
  turn(dt){
    this.age+=dt
    this.light=between(this.from,this.to,ease(this.age/CHANGE))
    this.look=this.light.id
    if(this.age<CHANGE)return
    this.light=this.to=null
    this.left=LASTS[this.look]-CHANGE
  }
  tell(from){
    const {arena,player}=this,{response}=arena,news=newsOf(from,this.look,!!response?.lines?.dead('command'))
    // Without any police nobody has to know how far they see.
    if(news&&response?.fixed!==0)arena.emit('notice',player.eye.clone(),1,null,{text:news[0],sub:news[1],tone:'info'})
  }
}
export const createDaytime=(arena,player)=>new Daytime(arena,player)
