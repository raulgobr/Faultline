import {CLOSED,MEDALS,READY,RUNNING,bestOf,playNext} from './game/missions.js'
import {GONE,MISSING} from './game/missions-targets.js'
import {MISSIONS} from './game/missions-list.js'

// The missions on offer, their medals and a button to start each. For the frame, the classes and what `context`
// holds see console.js. On the title page there is no city yet: the button makes one and the mission starts in it.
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
const REASONS={[MISSING]:'Not in this city',[CLOSED]:'Not in a time attack',[GONE]:'Destroyed in this run'}
const NEW='new'            // a city has to be made for it

// The one thing that can be done about a mission now: [words, what the button does], or null.
function deed({mission,state},{arena,ui,close,play,restart,refresh}){
  if(state===READY)return ['Start',()=>{
    if(arena.missions.start(mission.id))close()
    else ui.notify('That did not work, try it once more')
  }]
  if(state===RUNNING)return ['Give up',()=>{
    arena.missions.giveUp()
    refresh()
  }]
  const again=state===NEW?play:state===GONE?restart:null
  return again?[state===NEW?'Play':'Restart the city and play',()=>{
    playNext(mission.id)
    again()
  }]:null
}
function card(offer,context){
  const {mission,state,record}=offer,does=deed(offer,context),medal=MEDALS[record?.medal??0]||'None'
  const node=make('article','tab-card'),head=make('div','tab-row'),foot=make('div','tab-row'),badge=make('span','medal',medal)
  badge.dataset.medal=medal.toLowerCase()
  head.append(make('strong','',mission.title),badge)
  foot.append(make('span','',does?standing(mission,record):REASONS[state]))
  if(does){
    const control=button(...does)
    control.dataset.id=mission.id
    foot.append(control)
  }
  node.classList.toggle('on',state===RUNNING)
  node.classList.toggle('done',record?.medal===3)
  node.classList.toggle('locked',!does)
  node.append(head,make('p','',mission.text),make('span','tab-note',`${mission.place}  ·  from ${points(mission.reward)}`),foot)
  return node
}
// How the last one ended, for whoever missed the banner.
function news(result){
  if(!result)return 'A mission starts at once and brings you to its place. Afterwards play goes on in the same city.'
  const {mission,medal,seconds,why}=result
  return `${mission.title}: `+(medal?`${MEDALS[medal]} medal, ${clock(seconds)}, ${points(result.points)}`:why)
}

export const missionsTab={id:'missions',title:'Missions',key:'O',
  render(root,context){
    const {arena,career}=context,missions=arena?.missions
    const offers=missions?.offers()??MISSIONS.map(mission=>({mission,state:arena?MISSING:NEW,record:career?.missions?.[mission.id]}))
    const grid=make('div','tab-grid')
    grid.append(...offers.map(offer=>card(offer,context)))
    root.append(make('p','tab-note',news(missions?.result)),grid)
  }
}
