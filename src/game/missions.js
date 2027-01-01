import {missionOf} from './missions-list.js'
import {absent} from './missions-targets.js'
import {MEDALS,Toll,allowance,medalOf,wanting} from './missions-medals.js'
import {Offers,placesOf} from './missions-offers.js'

// The operations: jobs with goals and a medal, in the city as it is. One runs at a time,
// in the middle of the hunt. It moves nobody, changes no stars and takes no tool away, and
// afterwards play simply goes on. Where they wait for the player is in missions-offers.js,
// what there is to do in missions-list.js, how it is measured in missions-goals.js and what
// it was worth in missions-medals.js.
const LOOK=.1              // seconds between two looks at the goals
// What was to be spared counts as spared, and who was hurt is known, once nothing has been
// falling for so many seconds, or after the longer time.
const CALM=2.4,LONGEST=14
const SHARE=[0,1,1.5,2]    // of the reward, by medal
const LINES=4              // on the card
// Whoever gets nowhere and stays this far from all of its places for so many seconds has
// other plans.
const FAR=400,GONE_FOR=60
export {MEDALS}
export const READY='ready',RUNNING='running',CLOSED='closed'

export class Missions{
  constructor(arena,player){
    this.name='missions'
    this.arena=arena
    this.player=player
    this.run=null
    this.result=null       // how the last one ended
    this.done=new Set()    // the ids of this run, each of them pays once
    this.waiting=new Offers(this)
  }
  // What the key E does here, {text,act} or null, see prompt.js.
  get offer(){return this.run?null:this.waiting.offer}
  // The free sandbox has none, and the last act leaves no time for them.
  get open(){
    const {score,ending}=this.arena
    return score.mode==='free'&&!score.ended&&ending?.state!=='act'&&ending?.state!=='over'
  }
  stateOf(mission){
    if(this.run?.mission===mission)return RUNNING
    if(!this.open||this.done.has(mission.id))return CLOSED
    const found=mission.find(this.arena)
    return absent(found)?found:READY
  }

  // Returns whether it has begun.
  start(id){
    const mission=missionOf(id)
    return !!mission&&this.begin(mission)
  }
  begin(mission){
    const {arena,player}=this,{time}=arena
    if(this.run)this.giveUp()
    if(this.stateOf(mission)!==READY)return false
    const found=mission.find(arena),goals=mission.goals(found,arena,player)
    this.waiting.clear()
    this.result=null
    this.run={mission,found,goals,places:placesOf(mission,found,arena,player),toll:new Toll(arena,goals.flatMap(goal=>goal.targets??[])),
      begun:time,seen:time,next:time,reached:null,calm:time,
      near:time,measured:time,at:player.eye.clone(),most:0,causes:0,escaped:0,died:0}
    this.tell('missionStart',mission)
    return true
  }
  // Without a word: the player has gone somewhere else.
  giveUp(){
    const {run,arena}=this
    if(!run)return
    this.close(run)
    this.result={mission:run.mission,medal:0,seconds:arena.time-run.begun,points:0,why:'given up'}
  }

  step(){
    const {run,arena}=this
    if(!run){
      if(this.open)this.waiting.step()
      else this.waiting.clear()
    }else if(arena.score.ended)this.giveUp()
    else if(arena.time>=run.next)this.look(run)
  }
  look(run){
    const {time}=this.arena,dt=time-run.seen
    run.seen=time
    run.next=time+LOOK
    let open=0,sum=0
    for(const goal of run.goals){
      if(goal.keep||goal.progress<1)goal.look(dt)
      if(goal.failed)return this.lose(run,goal.failed)
      if(goal.keep)continue
      sum+=goal.progress
      if(goal.progress<1)open++
    }
    if(sum>run.most){
      run.most=sum
      run.near=time
      run.at.copy(this.player.eye)
    }
    if(!open)this.settle(run)
    else if(this.left(run))this.giveUp()
  }
  // Has the player been away for too long? Asked once a second.
  left(run){
    const {time}=this.arena
    if(time<run.measured)return false
    run.measured=time+1
    if(this.away(run)<FAR)run.near=time
    return time-run.near>GONE_FOR
  }
  // Metres to its place, to where the player has last got on with it, or to whatever is
  // still to be done, whichever is the closest.
  away(run){
    const {eye}=this.player
    let least=Infinity
    const measure=p=>{least=Math.min(least,Math.hypot(p.x-eye.x,p.z-eye.z))}
    measure(run.at)
    run.places.forEach(measure)
    for(const goal of run.goals)if(goal.keep||goal.progress<1)goal.marks?.(measure)
    return least
  }
  // What still falls after the last goal may hit what had to stay whole, or somebody in the
  // street.
  settle(run){
    const {time,falling}=this.arena
    run.reached??=time
    if(!run.mission.medal||run.goals.some(goal=>goal.slow)){
      if(falling?.some(s=>!s.hanging))run.calm=time
      const from=Math.max(run.reached,run.calm)
      if(time-from<CALM&&time-run.reached<LONGEST)return
    }
    this.win(run)
  }

  win(run){
    const {arena}=this,{mission,toll}=run
    Object.assign(run,{causes:Math.max(1,toll.attacks),escaped:toll.escaped,died:toll.died})
    const medal=medalOf(run,arena),want=wanting(run,medal)
    this.close(run)
    this.done.add(mission.id)
    const points=this.pay(Math.round(mission.reward*SHARE[medal]/50)*50)
    arena.career?.finish(mission.id,medal,0)
    this.result={mission,medal,seconds:(run.reached??arena.time)-run.begun,points,why:want}
    this.tell('missionWon',mission,`${MEDALS[medal]}, ${points.toLocaleString('en-US')} points${want&&'. '+want}`,medal)
  }
  // While the hunt is on the reward is a part of the haul, and can still be lost.
  pay(points){
    const {haul,career}=this.arena
    if(haul?.add)return haul.add(points)??points
    career?.credit(points)
    return points
  }
  lose(run,why){
    const {mission}=run
    this.close(run)
    this.result={mission,medal:0,seconds:this.arena.time-run.begun,points:0,why}
    this.tell('missionLost',mission,why)
  }
  // To the sounds, and with words to the news.
  tell(kind,mission,sub='',size=1){
    const {arena,player}=this,lost=kind==='missionLost'
    arena.emit(kind,player.eye.clone(),size,null,mission)
    if(sub)arena.emit('notice',player.eye.clone(),size,null,{text:mission.title+(lost?' failed':''),sub,tone:lost?'bad':'good'})
  }
  close(run){
    this.run=null
    for(const goal of run.goals)goal.end?.()
  }

  event(kind,p,size,dir,obj){
    const {run}=this
    if(!run)return
    if(kind==='casualty')run.toll.mourn(p)
    else if(run.reached===null)run.toll.hear(kind,p,size,dir)
    for(const goal of run.goals)goal.hear?.(kind,p,size,dir,obj)
  }
  // The place of the next goal, and what has to stay whole. With none running, where one
  // waits, but a newcomer has his first target to look for. Asked with every picture.
  marks(add){
    const {run,arena}=this
    if(!run)return void (arena.firstTarget?.active||this.waiting.marks(add))
    let next=null
    for(const goal of run.goals){
      if(goal.keep)goal.marks?.(add)
      else if(!next&&goal.progress<1)next=goal
    }
    next?.marks?.(add)
  }
  hud(){
    const {run}=this
    if(!run)return null
    const {goals,mission}=run,aims=goals.filter(goal=>!goal.keep),open=aims.filter(goal=>goal.progress<1)
    const lines=[...open,...goals.filter(goal=>goal.keep)].map(goal=>goal.text).concat(allowance(run)||[]).slice(0,LINES)
    return {id:'mission',title:mission.title,text:open.length?lines.join('\n'):'Done. Wait until the dust has settled.',
      bar:aims.reduce((sum,goal)=>sum+goal.progress,0)/aims.length,tone:open.length?'info':'good'}
  }
  dispose(){
    this.run=this.result=null
    this.waiting.clear()
    this.arena=this.player=null
  }
}

export function createMissions(arena,player){
  return new Missions(arena,player)
}
