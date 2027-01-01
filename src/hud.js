import {TOOLS} from './game/common.js'
import {armorStatus} from './game/sighting.js'
import {ORDER,shown} from './hud-count.js'
import {makeCards} from './hud-cards.js'
import {makeCloak} from './hud-cloak.js'
import {makeCraftHUD} from './hud-craft.js'
import {makeGoal} from './hud-goal.js'
import {lineOf,makeHaul} from './hud-haul.js'
import {icon} from './hud-icons.js'
import {keyName,renameKeys} from './hud-keys.js'
import {makeContactText,makeSights} from './hud-sights.js'
import {makeTools} from './hud-tools.js'

// The screen while somebody plays. Every part says whether it has something to show, and
// hud-count.js decides which of them may. Only what has changed is written to the page.
const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}
const STARS=7,LOW=30      // percent of the armor

// Where each part stands on the page. The news has a line of its own, see hud-news.js.
const PLACES={sight:'reticle',fps:'fps',danger:'danger',armor:'armor',stars:'response',craft:'craft',goal:'goal',prompt:'prompts',
  radar:'mini',tool:'loadout',rules:'rules'}
export const touchControls=[
  ['Fire','fire','Fire / strike'],['KeyE','grab','What the line in the middle says'],['Space','up','Rise'],['KeyC','down','Descend'],
  ['KeyT','clock','Slow motion'],['Second','auto','Second gun, horn, set off charges']
]

// Shows what fits and hides the rest, as soon as one of the wishes has changed.
function makePlaces(){
  const nodes=Object.entries(PLACES).map(([id,place])=>[id,$(place)]),was={}
  return wants=>{
    let same=true
    for(const id of ORDER)if(was[id]!==!!wants[id]){was[id]=!!wants[id];same=false}
    if(same)return
    const list=shown(was)
    for(const [id,node] of nodes)show(node,list.includes(id))
  }
}

function makeStars(){
  const box=$('response'),row=$('stars'),line=$('dispatch'),haul=makeHaul(),cloak=makeCloak()
  row.innerHTML=icon('star').repeat(STARS)
  let last=-1
  return (response,hidden,time)=>{
    const level=response?.level||0
    if(level!==last){
      last=level
      ;[...row.children].forEach((star,i)=>star.classList.toggle('on',i<level))
      box.setAttribute('aria-label','Wanted level '+level+' of '+STARS)
      box.classList.toggle('high',level>=4)
      show(row,level>0)
    }
    const [text,tone]=hidden&&level?['Invisible','']:lineOf(response)
    write(line,text)
    line.classList.toggle('told',tone==='told')
    const worth=haul(response?.arena,time),charge=cloak(response?.arena?.cloak)
    return level>0||worth||charge
  }
}

// The armor is a bar without a number, and only as long as something is missing.
function makeArmor(){
  const life=$('life').firstElementChild,arc=$('incoming')
  let last=-1
  return (response,yaw)=>{
    const {hp}=armorStatus(response),hit=response?.hit>0
    if(hp!==last){
      life.style.transform='scaleX('+(last=hp)/100+')'
      $('armor').classList.toggle('low',hp<LOW)
    }
    show(arc,hit)
    if(hit){
      arc.style.opacity=Math.min(1,response.hit*3)
      arc.style.transform='rotate('+(response.bearing+yaw)+'rad)'
    }
    return hp<100
  }
}

// One line. A throw that is blocked, then what the last shot has done, then what E does.
function makePrompt(){
  const box=$('prompt'),cap=$('prompt-key'),text=$('prompt-text'),contact=makeContactText()
  return (state,touch,key)=>{
    const {prompt,throwState,edgeAim,locked}=state,blocked=throwState==='blocked'
    const hit=blocked||state.holding?'':contact(state),act=!blocked&&!hit&&prompt?.text
    const line=blocked?'No room to throw':hit||act||(edgeAim&&!touch&&!locked?'Click to aim with the mouse':'')
    box.classList.toggle('blocked',blocked)
    show(cap,!!act&&!touch)
    if(act&&!touch)write(cap,key('KeyE'))
    write(text,line)
    return !!line
  }
}

// The trigger of a touch screen shows what it does. A second one is there when it has work:
// the other gun or the horn of a vehicle, and charges that wait for the spark.
function makeTrigger(){
  const button=$('touch').firstElementChild,second=$('touch').lastElementChild
  let last
  return (tool,{holding,craft,response})=>{
    show(second,!!craft||tool.icon==='charges'&&response?.arena?.charges?.list.length>0)
    const action=holding?'grab':tool.reach?tool.icon:'fire'
    if(action===last)return
    last=action
    button.innerHTML=icon(action)
    button.setAttribute('aria-label',holding?'Throw':!tool.reach?'Fire':action==='chainsaw'?'Hold to saw':'Swing '+tool.name)
  }
}

export function makeHUD(){
  $('touch').innerHTML=touchControls.map(([code,image,label])=>
    `<button class="touch-control" data-key="${code}" aria-label="${label}">${icon(image)}</button>`).join('')
  const place=makePlaces(),stars=makeStars(),armor=makeArmor(),prompt=makePrompt(),trigger=makeTrigger()
  const cards=makeCards(),goal=makeGoal(),vehicle=makeCraftHUD(),tools=makeTools(),sights=makeSights()
  const wants={sight:true,radar:true}
  let grip='E'
  // `news` says whether the line of hud-news.js stands on the screen.
  return (state,touch,news=false)=>{
    // The gamepad was picked up or put down: its buttons have other names.
    const key=state.label??keyName,{response,craft,time}=state,arena=response?.arena,tool=TOOLS[state.weapon]
    if(key('KeyE')!==grip){
      grip=key('KeyE')
      renameKeys(key)
    }
    show($('hud-mode'),touch)
    show($('phase'),!!state.hidden)
    sights(state,tool)
    tools(state,touch)
    trigger(tool,state)
    wants.news=news
    wants.fps=state.fps!==null
    if(wants.fps)write($('fps'),(state.fps||'–')+' FPS')
    wants.danger=!!cards(arena,time,craft,key)
    wants.armor=armor(response,state.yaw)
    wants.stars=stars(response,state.hidden,time)
    wants.craft=vehicle(state,key)
    wants.goal=goal(arena?.goal)
    wants.prompt=prompt(state,touch,key)
    // The trigger belongs to a vehicle that has a gun.
    wants.tool=!craft?.armed
    wants.rules=!!state.rules&&state.score.mode==='sandbox'
    if(wants.rules)write($('rules'),state.rules)
    place(wants)
  }
}
