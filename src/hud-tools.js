import {TOOLS,cssColor,clamp} from './game/common.js'
import {SLOTS,slotOf} from './game/slots.js'
import {icon} from './hud-icons.js'

// The tool in hand: its sign, its name, and a thin bar while it is hot or loads again. All
// seven stand above it for two seconds after every change, with the number that brings each
// of them. Close combat is one of the seven, and its slot shows which blade it holds. On a
// touch screen they stay, since there they are the only way to choose.
const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}
const SHOWN=2             // seconds
const SLOWLY=1            // a tool that is ready again sooner than this needs no bar
const STEPS=60            // of the bar
const CUTTER=1,GUN=4,CHARGES=9

const slotHTML=({name,tools},i)=>`<button class="slot" data-key="Digit${i+1}" aria-label="${name}" aria-keyshortcuts="${i+1}" title="${name}">
  <span class="key">${i+1}</span><span class="sign">${icon(TOOLS[tools[0]].icon)}</span>${tools.length>1?`<span class="pips">${'<i></i>'.repeat(tools.length)}</span>`:''}</button>`

// [share,tone] of the bar: 'heat' or 'hot' while it has to rest, 'load' until the next shot.
export function gaugeOf({weapon,cooldowns,heat,overheat,cutterHeat,cutterHot}){
  if(weapon===GUN)return [heat??0,overheat>0?'hot':'heat']
  if(weapon===CUTTER)return [cutterHeat??0,cutterHot?'hot':'heat']
  const {cooldown}=TOOLS[weapon],left=cooldowns?.[weapon]??0
  return cooldown>SLOWLY&&left>0?[1-clamp(left/cooldown,0,1),'load']:[0,'load']
}

export function makeTools(){
  const row=$('tools'),name=$('tool-name'),sign=$('tool-sign'),count=$('tool-count'),gauge=$('tool-gauge')
  row.innerHTML=SLOTS.map(slotHTML).join('')
  const slots=[...row.children]
  let weapon=-1,until=-Infinity,last=0,share=-1,tone=''
  function take(next){
    const slot=slotOf(next),tool=TOOLS[next],{tools}=SLOTS[slot],button=slots[slot]
    weapon=next
    $('hud').style.setProperty('--selected',cssColor(tool.color))
    write(name,tools.length>1?tool.name:SLOTS[slot].name)
    sign.innerHTML=icon(tool.icon)
    slots.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===slot)))
    button.style.setProperty('--power',cssColor(tool.color))
    if(tools.length<2)return
    // The slot keeps the blade that it held last.
    button.children[1].innerHTML=icon(tool.icon)
    ;[...button.lastElementChild.children].forEach((pip,i)=>pip.classList.toggle('on',tools[i]===next))
  }
  function measure(state){
    const [now,next]=gaugeOf(state),part=Math.round(clamp(now,0,1)*STEPS)/STEPS
    show(gauge,part>0)
    if(next!==tone)gauge.dataset.tone=tone=next
    if(part!==share)gauge.firstElementChild.style.transform='scaleX('+(share=part)+')'
  }
  return (state,touch)=>{
    const {time}=state,charges=state.response?.arena.charges
    // The clock begins again with every run.
    if(time<last)until=-Infinity
    last=time
    if(state.weapon!==weapon){
      take(state.weapon)
      until=time+SHOWN
    }
    show(row,touch||time<until)
    measure(state)
    const counts=weapon===CHARGES&&!!charges?.list
    show(count,counts)
    if(counts)write(count,Math.max(0,charges.limit-charges.list.length)+' left')
  }
}
