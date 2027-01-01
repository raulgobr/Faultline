import {HOLDS} from './game/cloak.js'

// What the page says about vanishing in front of the hunters, see game/cloak.js: the small
// bar below the stars, and what a jump costs on the map.
const $=id=>document.getElementById(id)
const write=(node,text)=>{if(node.textContent!==text)node.textContent=text}
const show=(node,on)=>{if(node.hidden===on)node.hidden=!on}
const LAST=2              // seconds before the end that stand out

// The bar is there only while the charge is in use or not full. The seconds stand beside it
// as long as they run, after that it is enough to see how far it has refilled. Returns
// whether it is there.
export function makeCloak(){
  const box=$('cloak'),[bar,number]=box.children,{style}=bar.firstElementChild
  let ending=false
  return cloak=>{
    const on=!!cloak?.hunted&&(cloak.counting||cloak.left<HOLDS)
    const last=on&&cloak.counting&&cloak.left<=LAST
    show(box,on)
    if(last!==ending){
      ending=last
      box.classList.toggle('ending',last)
      $('phase').classList.toggle('ending',last)
    }
    if(!on)return false
    const width=`scaleX(${(cloak.left/HOLDS).toFixed(2)})`
    if(style.transform!==width)style.transform=width
    write(number,cloak.counting?Math.ceil(cloak.left)+' s':'')
    return true
  }
}

// The button on the map, the sentence below it, and the tone of both. Nobody has to guess
// whether a jump is free.
export function jumpWords(cloak){
  // When the charge has run out here, he stays visible even if they lose him after that.
  const gone=cloak?.player.vanished??true
  if(!cloak?.hunted)return ['Reappear',gone?'You are invisible while the map is open.':'','']
  if(!cloak.seen)return ['Reappear · free',`Nobody sees you${gone?', and you stay invisible':''}. The jump is free.`,'good']
  const {jumpIn,counting,left}=cloak,ready=!(jumpIn>0)
  return [ready?'Reappear':`Ready in ${Math.ceil(jumpIn)} s`,
    (counting?`They saw you vanish. You stay invisible for ${Math.ceil(left)} s.`:'They see you.')+
      (ready?' A jump takes the whole charge.':' A jump needs the full charge.'),
    counting?'warn':'bad']
}
