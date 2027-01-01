import {LAST_ACT} from './districts-list.js'
import {SHARE} from './pay.js'

// How a run ends, `arena.ending`:
//   .state       'city', 'act' from the ninth fallen district on, or 'over'
//   .goliath     he has fallen, .reactor the core has blown up
//   .factor      1, 2 for one of them, 3 for both. It counts for the whole haul
//   .result      null or what the last page shows: {how,factor,points,districts,buildings,
//                floors,chain,bridges,army,out,best,seconds,city}. `how` is 'goliath', 'reactor'
//                or 'both', `city` the number of the city in this tour
// At the end it sets score.ended, and main.js opens the page.
//
// The player brings about both ends himself. With the ninth district Goliath comes, who
// falls by what the city drops on him (boss-blows.js). The reactor goes up at any time, once
// its current and its two diesel engines are gone (reactor-cooling.js). In the sandbox there
// is no end.
const SILENCE=4          // seconds between the ninth district and Goliath
const AGAIN=1            // seconds until he is called again, if he found no way to the player
const WAIT=26            // seconds that one end waits for the other, a countdown and a little more
const REST=1             // second of quiet after the last explosion. The page waits three more, see main.js
const WAVE=8             // and seconds after the blast, while its wave runs over the city
const LONGEST=16         // seconds of his fall that are shown at most
const ARMY=['helicopter','fighter','tank','apc','truck','landing']
const NEWS={goliath:['Goliath falls','Your haul is safe and counts double'],
  reactor:['The reactor is gone','Your haul is safe and counts double'],
  both:['Goliath and the reactor are gone','Your haul is safe and counts three times']}

export class Ending{
  constructor(arena,player){
    Object.assign(this,{name:'ending',arena,player,state:'city',goliath:false,reactor:false,result:null,
      callAt:Infinity,since:0,overAt:0,endAt:0,best:0,last:null})
  }
  get factor(){return 1+this.goliath+this.reactor}
  get how(){return this.factor===3?'both':this.goliath?'goliath':'reactor'}
  get free(){return this.arena.score.mode!=='sandbox'}

  event(kind,p,size){
    if(this.state==='over'||!this.free)return
    if(kind==='districtDown')this.begin()
    else if(kind==='bossFall'&&size===1)this.reach('goliath')
    else if(kind==='reactorBlast')this.reach('reactor')
  }
  // The city has nothing else left to send.
  begin(){
    const {arena}=this
    if(this.state!=='city'||!(arena.districts?.down>=LAST_ACT))return
    this.state='act'
    this.callAt=arena.time+SILENCE
  }
  // What the fall or the blast pays comes after its event, and the haul counts it a step
  // later. So the run goes on until then.
  reach(what){
    if(!this.goliath&&!this.reactor)this.since=this.arena.time
    this[what]=true
  }

  step(){
    if(!this.free)return
    const {arena,player}=this,t=arena.time
    this.watch()
    // Whoever has just been hit cannot be hurt, see hurt() in response-fire.js. So nobody is
    // stopped any more, and half a haul is not lost in the last seconds.
    if(this.factor>1&&arena.response)arena.response.lastHurt=t
    if(this.state==='over')return this.close(t)
    if(t>=this.callAt&&!(player?.arrival>0))this.call(t)
    if(this.factor>1&&t>this.since&&!this.waits(t))this.finish(t)
  }
  call(t){
    const {arena}=this,{boss}=arena
    this.callAt=boss?.alive||boss?.summon(true)?Infinity:t+AGAIN
    if(this.callAt===Infinity)this.tell('The city has nothing else left','Goliath rises from the harbor','bad')
  }
  // Whether the other end is about to happen as well: the core counts down, or the blast is
  // on its way to him, see expose() in boss.js.
  waits(t){
    const {boss,reactor}=this.arena
    if(t-this.since>WAIT||this.factor===3)return false
    return this.goliath?reactor?.state==='critical':!!boss?.alive&&boss.doom<Infinity
  }

  finish(t){
    const {arena,factor}=this,{emit,haul}=arena,open=haul?.worth??0
    this.state='over'
    this.overAt=t
    this.endAt=t+(this.reactor?WAVE:REST)
    this.tell(...NEWS[this.how],'good')
    // Nothing else is said from now on.
    arena.emit=(kind,...rest)=>{if(kind!=='notice')emit(kind,...rest)}
    haul?.finish?.(factor)
    this.best=Math.max(this.best,Math.floor(open*factor))
    this.result=this.sum()
  }
  // The player sees the fall to its end: a few seconds after it the magazines go up.
  close(t){
    const {boss,response,score}=this.arena
    // And nobody else is sent.
    if(response)response.dispatch=response.advance=Infinity
    if(boss?.state==='falling'&&t<this.overAt+LONGEST)this.endAt=Math.max(this.endAt,t+REST)
    if(t>=this.endAt)score.ended=true
  }

  // The largest haul of one hunt is a record of the career.
  watch(){
    const last=this.arena.haul?.last
    if(last===this.last)return
    this.last=last
    if(last?.kind==='safe')this.best=Math.max(this.best,last.points)
  }
  sum(){
    const {arena,factor}=this,{score,haul,districts}=arena,{counts}=score
    return {how:this.how,factor,
      points:haul?haul.safe:Math.floor(score.total*SHARE*factor),
      districts:districts?.down??0,buildings:counts.tower,floors:score.floors,chain:score.bestChain,bridges:counts.bridge,
      army:ARMY.reduce((n,kind)=>n+counts[kind],0),out:score.evacuated,best:this.best,
      seconds:Math.round(arena.time),city:arena.tour??1}
  }
  tell(text,sub,tone){this.arena.emit('notice',this.player?.eye?.clone(),1,null,{text,sub,tone})}
  dispose(){this.arena=this.player=null}
}

export function createEnding(arena,player){
  return new Ending(arena,player)
}
