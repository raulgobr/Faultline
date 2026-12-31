import {CLOSED,MEDALS,READY,RUNNING,bestOf,playNext} from './game/missions.js'
import {GONE,MISSING} from './game/missions-targets.js'

// The missions on offer, their medals and a button to start each. The console calls render() each time the tab is
// opened. `context` holds {arena,player,career,ui,close,restart}; close() goes on playing, restart() does so in a new city.
const make=(tag,name,text)=>{
  const node=document.createElement(tag)
  if(name)node.className=name
  if(text)node.textContent=text
  return node
}
const button=(text,press)=>{
  const node=make('button','tab-button',text)
  node.type='button'
  node.addEventListener('click',press)
  return node
}
export const clock=seconds=>{
  const whole=Math.round(seconds)
  return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0')
}
const points=n=>n.toLocaleString('en-US')+' points'

// What the medals ask for, or what has been reached so far.
function standing(mission,record){
  const {by,silver,gold}=mission.medals
  if(!record?.done)return by?`Silver ${silver}, gold ${gold} ${by}`:`Silver ${clock(silver)}, gold ${clock(gold)}`
  const best=bestOf(mission,record.best)
  return `${MEDALS[record.medal]}, best ${by?best+' '+by:clock(best)}`
}
const REASONS={[MISSING]:'Not in this city',[CLOSED]:'Not in a time attack'}

function card(offer,context,again){
  const {mission,state,record}=offer,{arena,close,restart}=context
  const node=make('section','tab-card'),head=make('div','tab-row'),foot=make('div','tab-row')
  const medal=make('span','medal',MEDALS[record?.medal??0]||'No medal')
  medal.dataset.medal=(MEDALS[record?.medal??0]||'none').toLowerCase()
  head.append(make('strong','',mission.title),medal)
  foot.append(make('span','tab-note',standing(mission,record)))
  if(state===READY)foot.append(button('Start',()=>{
    if(arena.missions.start(mission.id))close()
    else again('That did not work, try it once more')
  }))
  else if(state===RUNNING)foot.append(button('Give up',()=>{
    arena.missions.giveUp()
    again()
  }))
  else if(state===GONE&&restart)foot.append(button('Restart the city and play',()=>{
    playNext(mission.id)
    restart()
  }))
  else foot.append(make('span','tab-note',REASONS[state]??'Destroyed in this run'))
  node.dataset.state=state
  node.append(head,make('p','',mission.text),
    make('span','tab-note',`${mission.place}  ·  from ${points(mission.reward)}`),foot)
  return node
}
// How the last one ended, for whoever missed the banner.
function news({result}){
  if(!result)return 'Pick a mission. It starts at once and brings you to its place. Afterwards play goes on in the same city.'
  const {mission,medal,seconds,why}=result
  return medal?`${mission.title}: ${MEDALS[medal]} medal, ${clock(seconds)}, ${points(result.points)}`:`${mission.title}: ${why}`
}

export const missionsTab={id:'missions',title:'Missions',key:'O',
  render(root,context){
    const missions=context.arena?.missions
    root.textContent=''
    if(!missions){
      root.append(make('p','tab-note','There are no missions in this city.'))
      return
    }
    const again=text=>{
      this.render(root,context)
      if(text)context.ui?.notify?.(text)
    }
    const grid=make('div','tab-grid')
    grid.append(...missions.offers().map(offer=>card(offer,context,again)))
    root.append(make('p','tab-note',news(missions)),grid)
  }
}
