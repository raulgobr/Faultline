import {TOOLS,cssColor,TAU} from './game/common.js'
import {SLOTS} from './game/slots.js'
import {icon} from './hud-icons.js'

// The seven slots in a circle, for the right stick while Y is held.
const PUSHED=.45
const make=(tag,name,text)=>{
  const node=document.createElement(tag)
  node.className=name
  if(text!=null)node.textContent=text
  return node
}

// `current()` is the number of the slot in hand.
export function toolWheel(current){
  let wheel=null,items=[],title=null,at=-1,pushed=false
  function build(){
    wheel=make('div','pad-wheel')
    title=make('strong','pad-wheel-name')
    items=SLOTS.map((slot,i)=>{
      const node=make('span','pad-wheel-tool'),angle=i*TAU/SLOTS.length
      node.style.cssText=`--x:${Math.sin(angle).toFixed(4)};--y:${(-Math.cos(angle)).toFixed(4)};--power:${cssColor(TOOLS[slot.tools[0]].color)}`
      node.innerHTML=icon(slot.icon)
      return node
    })
    wheel.append(...items,title)
    document.getElementById('hud').append(wheel)
  }
  function choose(i){
    if(i===at)return
    items[at]?.classList.remove('on')
    items[at=i]?.classList.add('on')
    title.textContent=SLOTS[i]?.name??''
  }
  return {
    open(){
      if(!wheel)build()
      wheel.hidden=false
      at=-1
      pushed=false
      choose(current())
    },
    // The stick only has to be pushed for a moment. What it showed last counts.
    point(x,y){
      if(Math.hypot(x,y)<PUSHED)return
      pushed=true
      choose((Math.round(Math.atan2(x,-y)/TAU*SLOTS.length)+SLOTS.length)%SLOTS.length)
    },
    // Nobody who only had a look gets another blade for that: the slot in hand, chosen
    // once more, goes on to its next tool.
    close(){
      if(wheel)wheel.hidden=true
      const chosen=pushed?at:-1
      items[at]?.classList.remove('on')
      at=-1
      return chosen
    }
  }
}
