import {lineOf} from './game/districts-list.js'
import {cssColor} from './game/common.js'
import {makeCard} from './hud-cards.js'
import {icon} from './hud-icons.js'

// What the player is asked to do, see game/goal.js, and the lamps of the district that it
// is about. A lamp burns as long as its line works. It is empty once the line is cut, and
// empty and crossed out when nobody can repair it any more.
const WORDS={on:'works',cut:'is cut',dead:'is dead'}

export function makeGoal(){
  const node=document.getElementById('goal'),lamps=document.getElementById('lamps'),draw=makeCard(node)
  let card=null,lines=null,states=''
  function build(next){
    lines=next
    lamps.hidden=!lines
    lamps.innerHTML=(lines??[]).map(({id})=>{
      const {name,icon:sign,color}=lineOf(id)
      return `<i data-line="${id}" title="${name}" style="--lamp:${cssColor(color)}">${icon(sign)}</i>`
    }).join('')
    states=''
  }
  function light(){
    const now=lines.map(l=>l.state).join()
    if(now===states)return
    const before=states.split(',')
    states=now
    lines.forEach(({id,state},i)=>{
      const lamp=lamps.children[i]
      if(lamp.dataset.state===state)return
      lamp.dataset.state=state
      // The one that has just gone out is the answer to what the player did.
      if(before.length>1)lamp.animate?.([{transform:'scale(1.9)',filter:'brightness(3)'},{transform:'none',filter:'none'}],650)
    })
    lamps.setAttribute('aria-label',lines.map(l=>lineOf(l.id).name+' '+WORDS[l.state]).join(', '))
  }
  // Returns whether there is a goal. `goal` is the system of the arena, or nothing.
  return goal=>{
    const next=goal?.card??null
    if(next&&(next.lamps??null)!==lines)build(next.lamps??null)
    if(next!==card){
      // Another goal shows itself for a moment. A new sentence about the same one does too.
      if(next&&(next.title!==card?.title||next.text!==card.text))node.animate?.([{opacity:.25},{opacity:1}],320)
      card=next
      draw(card)
    }
    if(card&&lines)light()
    return !!card
  }
}
