import {DISTRICTS} from './game/districts-list.js'
import {inside} from './game/missions-goals.js'
import {MISSIONS,missionOf} from './game/missions-list.js'
import {MEDALS} from './game/missions-medals.js'

// The operations by district with the medals won so far, a part of the Career page. There is nothing to press: each of
// them offers itself at its place in the city, see missions-offers.js. For the classes and for `context` see console.js.
const make=(tag,name,...inner)=>{
  const node=document.createElement(tag)
  node.className=name
  node.append(...inner)
  return node
}
// Each with the name of its place. Those of no district come last.
const listed=()=>[
  ...DISTRICTS.map(({name,operation})=>({place:name,mission:missionOf(operation)})).filter(row=>row.mission),
  ...MISSIONS.filter(mission=>!mission.district).map(mission=>({place:'The harbor bridges',mission}))
]
function row({place,mission},won){
  const medal=MEDALS[won?.medal??0]||'None',badge=make('span','medal',medal),node=make('article','tab-card')
  badge.dataset.medal=medal.toLowerCase()
  badge.title=medal==='None'?'No medal yet':medal
  node.dataset.operation=mission.id
  node.classList.toggle('done',medal==='Gold')
  node.append(make('div','tab-row',make('strong','',mission.title),badge),make('p','',`${place}: ${inside(mission.brief)}`))
  return node
}

export const missionsTab={id:'missions',title:'Operations',key:'O',
  render(root,{career}){
    root.append(make('p','tab-note','Each of them waits for you at its place in the city.'),
      make('div','tab-grid',...listed().map(entry=>row(entry,career?.missions?.[entry.mission.id]))))
  }
}
export const {render}=missionsTab
