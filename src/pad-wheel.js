import {TOOLS,cssColor,TAU} from './game/common.js'
import {inputLabel} from './game/input-names.js'

// The tools in a circle, for the right stick while Y is held. In the middle stand
// the four things that the cross does in the meantime.
const PUSHED=.45
const extras=[['KeyV','Vanish'],['KeyQ','Grapple'],['KeyK','Photo'],['KeyB','Stats']]
const make=(tag,name,text)=>{
  const node=document.createElement(tag)
  node.className=name
  if(text!=null)node.textContent=text
  return node
}

// `current()` is the number of the tool in hand.
export function toolWheel(current){
  let wheel=null,items=[],title=null,cross=null,at=-1
  function build(){
    wheel=make('div','pad-wheel')
    title=make('strong','pad-wheel-name')
    cross=make('div','pad-wheel-more')
    items=TOOLS.map((tool,i)=>{
      const node=make('span','pad-wheel-tool'),angle=i*TAU/TOOLS.length
      node.style.cssText=`--x:${Math.sin(angle).toFixed(4)};--y:${(-Math.cos(angle)).toFixed(4)};--power:${cssColor(tool.color)}`
      // The same picture as in the row at the foot of the screen.
      const icon=document.querySelector('#tools .slot:nth-child('+(i+1)+') .icon')
      node.append(icon?.cloneNode(true)??tool.name)
      return node
    })
    wheel.append(...items,title,cross)
    document.getElementById('hud').append(wheel)
  }
  function choose(i){
    if(i===at)return
    items[at]?.classList.remove('on')
    items[at=i]?.classList.add('on')
    title.textContent=TOOLS[i]?.name??''
  }
  return {
    open(){
      if(!wheel)build()
      cross.replaceChildren(...extras.map(([key,text])=>{
        const line=make('span','')
        line.append(make('kbd','',inputLabel(key).split(' ').at(-1)),text)
        return line
      }))
      wheel.hidden=false
      at=-1
      choose(current())
    },
    // The stick only has to be pushed for a moment. What it showed last counts.
    point(x,y){
      if(Math.hypot(x,y)<PUSHED)return
      choose((Math.round(Math.atan2(x,-y)/TAU*TOOLS.length)+TOOLS.length)%TOOLS.length)
    },
    close(){
      if(wheel)wheel.hidden=true
      const chosen=at
      at=-1
      items[chosen]?.classList.remove('on')
      return chosen
    }
  }
}
