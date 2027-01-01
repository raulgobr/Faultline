import {DISTRICTS} from './game/districts-list.js'
import {GIFTS,giftText} from './game/gifts.js'

// What each district gives for good once it has fallen for the first time, a part of the Career
// page. Those that the player has come first. For the classes and for `context` see console.js.
const nameOf=id=>DISTRICTS.find(district=>district.id===id)?.name??id
function row({id},has){
  const node=document.createElement('article'),title=document.createElement('strong'),text=document.createElement('p')
  node.className='tab-card'
  node.classList.add(has?'done':'locked')
  node.dataset.gift=id
  title.textContent=nameOf(id)
  text.textContent=giftText(id)
  node.append(title,text)
  return node
}

export const giftsTab={id:'gifts',title:'Gifts of the districts',key:'',
  render(root,{career}){
    const has=({id})=>career?.fallen?.[id]>0,note=document.createElement('p'),grid=document.createElement('div')
    note.className='tab-note'
    note.textContent='Each district gives you something for good when it falls for the first time. You have it from the next city on.'
    grid.className='tab-grid'
    grid.append(...[...GIFTS.filter(has),...GIFTS.filter(gift=>!has(gift))].map(gift=>row(gift,has(gift))))
    root.append(note,grid)
  }
}
