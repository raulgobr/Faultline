import {UPGRADES} from './game/upgrades.js'
import {THICK,dustAt} from './game/visibility.js'
export {dustAt}

// What the HUD tells the player unasked: which vehicle can be entered here, that
// a mask helps in thick dust, where the stairs of a building lead, that missions
// and upgrades exist, how the haul becomes safe, and what has changed for good in
// the city. It looks around four times a second and does nothing in between.
const LOOK=.25
const STIFLED=2           // seconds in it before the mask is mentioned
const SHOWN=5,PAUSE=20    // seconds on screen, and before it may come back
const TIMES=2             // hints in one run
const SETTLED=75          // seconds of looking around before missions are mentioned
const KEEPING=300         // points in the haul before it is said how to keep them
const READ=5              // seconds that a line of news has for itself
const FIRST=Math.min(...UPGRADES.map(u=>u.prices[0])) // points for the cheapest upgrade
const none=[]

function allBridgesDown(arena){
  const list=arena.bridges??arena.city?.bridges??none
  return list.length>0&&list.every(b=>!b.roadOpen)
}
const isEmpty=record=>{
  for(const _ in record)return false
  return true
}
const burntStations=arena=>(arena.petrol??none).reduce((n,s)=>n+(s.alive===false),0)

export class Guide{
  // `nearest(arena,player)` finds the vehicle that Z would enter, see pilot.js.
  constructor(nearest){
    this.nearest=nearest
    this.start(null)
  }
  start(arena){
    this.arena=arena
    this.last=-Infinity
    this.near=null         // {name,dist,handler,obj} or null
    this.tip=false         // time to mention the mask
    this.breath=this.told=0
    this.until=this.again=-Infinity
    this.indoors=false
    this.began=null        // when the player started to look around
    this.rich=this.idle=this.taught=false // told about upgrades, missions and the haul
    this.quiet=-Infinity   // until then the last line is being read
    this.stranded=!!arena&&allBridgesDown(arena)
    this.burnt=arena?burntStations(arena):0
  }
  // `now` in seconds. Returns a line of news, mostly none.
  look(arena,player,now){
    if(arena!==this.arena)this.start(arena)
    const passed=now-this.last
    if(passed>=0&&passed<LOOK)return ''
    this.last=now
    this.near=player.craft?null:this.nearest(arena,player)
    this.breathe(arena,player,now,passed<Infinity?Math.min(passed,2*LOOK):0)
    const line=this.news(arena)||this.offer(arena,now)||this.teach(arena,now)
    if(line)this.quiet=now+READ
    return line
  }
  // Whoever has got away with a haul knows how. A time attack has none.
  teach({haul,score},now){
    if(haul?.last?.kind==='safe')this.taught=true
    if(this.taught||!haul?.hunted||haul.worth<KEEPING||score?.mode==='rush')return ''
    if(this.tip||now<this.quiet)return ''
    this.taught=true
    return 'Get out of sight until the stars are gone, and the haul is yours'
  }
  // Whoever has bought something or finished a mission knows the way. Nobody has
  // the time for either while the clock of a time attack runs.
  offer({career,missions,score},now){
    this.began??=now
    if(!career||score?.mode==='rush')return ''
    if(!this.rich&&career.points>=FIRST){
      this.rich=true
      if(isEmpty(career.owned))return 'Enough points for an upgrade: press I or pause'
    }
    if(!this.idle&&now-this.began>SETTLED){
      this.idle=true
      if(isEmpty(career.missions)&&missions&&!missions.run)return 'Missions are waiting: press O or pause'
    }
    return ''
  }
  breathe(arena,player,now,passed){
    // Whoever has found the key needs no hint.
    if(player.mask)this.told=TIMES
    const choking=!player.mask&&!player.vanished&&!arena.inside&&dustAt(arena,player.eye)>THICK
    this.breath=choking?this.breath+passed:0
    if(this.tip)this.tip=choking&&now<this.until
    else if(this.breath>=STIFLED&&this.told<TIMES&&now>=this.again){
      this.tip=true
      this.told++
      this.until=now+SHOWN
      this.again=now+SHOWN+PAUSE
    }
  }
  news(arena){
    if(!this.stranded&&allBridgesDown(arena)){
      this.stranded=true
      return 'All bridges down: the army lands by boat'
    }
    const burnt=burntStations(arena),more=burnt>this.burnt
    this.burnt=burnt
    if(more)return 'Petrol station destroyed'
    // Said once, at the bottom of the first stairs.
    if(this.indoors||arena.inside?.floor!==0)return ''
    this.indoors=true
    return 'The stairs lead up to the roof'
  }
}
