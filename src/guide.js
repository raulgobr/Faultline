import {UPGRADES} from './game/upgrades.js'

// What the player is told unasked. Three hints, each once in a run and only as the answer
// to what he has just done: he goes into a building, he has much to lose, or he has made
// so many points safe that they buy something. It looks around four times a second and
// does nothing in between. Its hints are notes for the line of hud-news.js.
const LOOK=.25
const KEEPING=300         // points in the haul before it is said how to keep them
const JUST=4              // seconds after the haul became safe
const FIRST=Math.min(...UPGRADES.map(u=>u.prices[0])) // points for the cheapest upgrade

const hint=(text,more)=>({kind:'hint',text,...more})
const isEmpty=record=>{
  for(const _ in record)return false
  return true
}

export class Guide{
  constructor(){this.start(null)}
  start(arena){
    this.arena=arena
    this.last=-Infinity
    this.indoors=this.taught=this.rich=false // told about the stairs, the haul and upgrades
  }
  // `now` in seconds. Returns a hint, mostly none.
  look(arena,player,now){
    if(arena!==this.arena)this.start(arena)
    const passed=now-this.last
    if(passed>=0&&passed<LOOK)return null
    this.last=now
    return this.stairs(arena)??this.teach(arena)??this.offer(arena)
  }
  // Said once, at the bottom of the first ones.
  stairs({inside}){
    if(this.indoors||inside?.floor!==0)return null
    this.indoors=true
    return hint('The stairs lead up to the roof')
  }
  // Whoever has got away with a haul knows how.
  teach({haul}){
    if(haul?.last?.kind==='safe')this.taught=true
    if(this.taught||!haul?.hunted||haul.worth<KEEPING)return null
    this.taught=true
    return hint('Get out of sight until the stars are gone',{sub:'Then the haul is yours'})
  }
  // Whoever has bought something knows the way.
  offer({career,haul,time}){
    const {last}=haul??{}
    if(this.rich||!career||last?.kind!=='safe'||time-last.at>JUST||career.points<FIRST)return null
    this.rich=true
    return isEmpty(career.owned)?hint('These points buy your first upgrade',{key:'Tab'}):null
  }
}
