import {MISSIONS,missionOf} from './missions-list.js'
import {absent} from './missions-targets.js'
import {Terms,bring} from './missions-terms.js'

// Jobs for the player, with goals, a clock and a medal. One runs at a time, in
// the city as it is, and afterwards play simply goes on. What there is to do is
// in missions-list.js, how it is measured in missions-goals.js.
const LOOK=.1              // seconds between two looks at the goals
// What was to be spared counts as spared once nothing has been falling for so
// many seconds, or after the longer time.
const CALM=2.4,LONGEST=14
const SHARE=[0,1,1.5,2]    // of the reward, by medal
const AGAIN=1/3            // of it for a medal that the player has already
const HURRY=15             // seconds from which the clock turns red
const LINES=4              // on the card
const STALE=90e3           // milliseconds that a wish for the next city holds
export const MEDALS=['','Bronze','Silver','Gold']
export const READY='ready',RUNNING='running',CLOSED='closed'
const ENEMIES=['patrol','apc','tank','truck','helicopter','fighter','landing']
const losses=({counts})=>ENEMIES.reduce((n,kind)=>n+(counts[kind]??0),0)

// The career keeps the highest number of each mission. So a time is kept as what
// is left of an hour, in tenths of a second.
const HOUR=36000
const record=({medals},value)=>medals.by?value:Math.max(1,HOUR-Math.round(value*10))
export const bestOf=({medals},kept)=>medals.by?kept:(HOUR-kept)/10
export function medalOf({medals:{by,silver,gold}},value){
  const reached=least=>by?value>=least:value<=least
  return reached(gold)?3:reached(silver)?2:1
}

// A mission for the next city, because its target is gone in this one. The city
// that the player gets to see first takes it up.
let wish=null
export function playNext(id){wish={id,at:Date.now()}}

export class Missions{
  constructor(arena,player){
    this.name='missions'
    this.arena=arena
    this.player=player
    this.run=null
    this.result=null       // how the last one ended
  }
  // For the list in the console: what can be played now, and if not, why.
  offers(){return MISSIONS.map(mission=>({mission,state:this.stateOf(mission),record:this.arena.career?.missions?.[mission.id]??null}))}
  stateOf(mission){
    if(this.run?.mission===mission)return RUNNING
    if(this.arena.score.mode==='rush'||this.arena.score.ended)return CLOSED
    const found=mission.find(this.arena)
    return absent(found)?found:READY
  }

  // Returns whether it has begun.
  start(id){
    const mission=missionOf(id)
    return !!mission&&this.begin(mission)
  }
  begin(mission){
    const {arena,player}=this
    if(this.run)this.giveUp()
    if(this.stateOf(mission)!==READY)return false
    const found=mission.find(arena),terms=new Terms(arena,player,mission),scene=mission.scene?.(found,arena)
    if(scene&&!bring(arena,player,scene)){
      terms.release()
      return false
    }
    // Whoever is still around looks for the player here.
    arena.response?.remember?.()
    const {time}=arena
    this.result=null
    this.run={mission,terms,goals:mission.goals(found,arena,player),begun:time,until:mission.time?time+mission.time:Infinity,
      seen:time,next:time,reached:null,calm:time,losses:losses(arena.score),announced:false}
    return true
  }
  // Without a banner: the player knows.
  giveUp(){
    const {run,arena}=this
    if(!run)return
    this.close(run)
    this.result={mission:run.mission,medal:0,seconds:arena.time-run.begun,points:0,why:'given up'}
  }

  step(){
    const {run,arena}=this
    if(!run){
      if(wish&&arena.career)this.grant()
      return
    }
    run.terms.step()
    if(arena.time>=run.next)this.look(run)
  }
  grant(){
    const {id,at}=wish,{arena,player}=this
    wish=null
    if(Date.now()-at<STALE&&!this.start(id))arena.emit('notice',player.eye.clone(),1,null,
      {text:missionOf(id)?.title??'Mission',sub:'What it needs is not in this city',tone:'warn'})
  }
  look(run){
    const {time}=this.arena,dt=time-run.seen
    run.seen=time
    run.next=time+LOOK
    if(!run.announced)this.announce(run)
    run.terms.look()
    let open=0
    for(const goal of run.goals){
      if(goal.keep||goal.progress<1)goal.look(dt)
      if(goal.failed)return this.lose(run,goal.failed)
      if(!goal.keep&&goal.progress<1)open++
    }
    if(!open)this.settle(run)
    else if(time>=run.until){
      if(run.mission.late==='won')this.win(run)
      else this.lose(run,'Out of time')
    }
  }
  announce(run){
    const {mission}=run
    run.announced=true
    this.tell('missionStart',mission.title,mission.text,mission)
  }
  // The clock stops with the last goal. What still falls may hit what had to stay whole.
  settle(run){
    const {time,falling}=this.arena
    run.reached??=time
    if(run.goals.some(goal=>goal.slow)){
      if(falling?.some(s=>!s.hanging))run.calm=time
      const from=Math.max(run.reached,run.calm)
      if(time-from<CALM&&time-run.reached<LONGEST)return
    }
    this.win(run)
  }

  win(run){
    const {arena}=this,{mission}=run,{career}=arena,seconds=(run.reached??arena.time)-run.begun
    const value=mission.medals.by?losses(arena.score)-run.losses:seconds
    // Whoever turns on the switches of the sandbox plays for fun, see rules.js.
    const eased=!!arena.rules?.easier,medal=eased?0:medalOf(mission,value),known=career?.missions?.[mission.id]?.medal??0
    const points=Math.round(mission.reward*(medal>known?SHARE[medal]:AGAIN*SHARE[medal||1])/50)*50
    this.close(run)
    career?.credit(points)
    if(medal)career?.finish(mission.id,medal,record(mission,value))
    this.result={mission,medal,seconds,points,why:eased?'done with the sandbox switches, so without a medal':''}
    this.tell('missionWon','Mission complete',`${mission.title}  ·  ${medal?MEDALS[medal]+' medal':'No medal'}  ·  +${points.toLocaleString('en-US')} points`,mission,medal||1)
  }
  lose(run,why){
    const {mission}=run
    this.close(run)
    this.result={mission,medal:0,seconds:this.arena.time-run.begun,points:0,why}
    this.tell('missionLost','Mission failed',`${mission.title}  ·  ${why}`,mission)
  }
  // To the sounds and to the banner.
  tell(kind,text,sub,mission,size=1){
    const {arena,player}=this,tone={missionStart:'info',missionWon:'good',missionLost:'bad'}[kind]
    arena.emit(kind,player.eye.clone(),size,null,mission)
    arena.emit('notice',player.eye.clone(),size,null,{text,sub,tone})
  }
  close(run){
    this.run=null
    for(const goal of run.goals)goal.end?.()
    run.terms.release()
  }

  event(kind,p,size,dir,obj){
    const {run}=this
    if(run)for(const goal of run.goals)goal.hear?.(kind,p,size,dir,obj)
  }
  // Tools and vehicles that this mission does without.
  action(key,player,ui){
    const why=this.run?.terms.refuse(key)
    if(why)ui?.notify?.(why)
    return !!why
  }
  draw(scene){
    const {run}=this
    if(run)for(const goal of run.goals)if(goal.draw&&goal.progress<1)goal.draw(scene)
  }
  // The place of the next goal, and what has to stay whole. Asked with every picture.
  marks(add){
    const {run}=this
    if(!run)return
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
    const {goals,mission,until,reached}=run,aims=goals.filter(goal=>!goal.keep),open=aims.filter(goal=>goal.progress<1)
    const clock=open.map(goal=>goal.left?.()).find(Number.isFinite)??until-(reached??this.arena.time)
    const lines=open.concat(goals.filter(goal=>goal.keep)).slice(0,LINES).map(goal=>goal.text)
    return {id:'mission',title:mission.title,text:open.length?lines.join('\n'):'Done. Wait until the dust has settled.',
      bar:aims.reduce((sum,goal)=>sum+goal.progress,0)/aims.length,timer:clock<Infinity?Math.max(0,clock):undefined,
      tone:!open.length?'good':clock<HURRY?'bad':'info'}
  }
  dispose(){
    this.run=this.result=null
    this.arena=this.player=null
  }
}

export function createMissions(arena,player){
  return new Missions(arena,player)
}
