import {STEPS,UPGRADES,needsDeed,priceAt} from './game/upgrades.js'
import {icon} from './hud-icons.js'

// What can be bought with points: seven cards with three steps each. The frame around it, see
// console.js, shows how many points there are. A purchase counts at once in the city that is
// running, and on the title page, where there is no city, in the next one.
const fmt=new Intl.NumberFormat('en-US')
// Two clicks delete a career. The second one counts only after a pause in which nobody
// clicked, so that neither a double click nor a key that is held down is enough.
const PAUSE=1000 // milliseconds

const pips=step=>`<span class="tab-pips" role="img" aria-label="Step ${step} of ${STEPS}" title="Step ${step} of ${STEPS}">${
  Array.from({length:STEPS},(_,i)=>`<i${i<step?' class="on"':''}></i>`).join('')}</span>`
// What holds after so many steps: a sentence for each of them that no later one has replaced.
const holds=(u,step)=>u.steps.slice(0,step).filter((s,i)=>!u.steps.slice(i+1,step).some(later=>Object.keys(s.perks).some(perk=>perk in later.perks)))

function buyButton(u,step,career){
  const price=priceAt(u,step)
  if(price===null)return '<button class="tab-button" disabled>Complete</button>'
  if(needsDeed(step)&&!career.deeds[u.id])return '<button class="tab-button" disabled>Deed first</button>'
  const short=price-career.points
  return short>0?`<button class="tab-button" data-id="buy-${u.id}" disabled>${fmt.format(short)}&nbsp;missing</button>`:
    `<button class="tab-button primary" data-id="buy-${u.id}" aria-label="Buy step ${step+1} of ${u.name} for ${fmt.format(price)} points">Buy</button>`
}
function card(u,career){
  const step=Math.min(career.level(u.id),STEPS),price=priceAt(u,step),next=u.steps[step],done=!!career.deeds[u.id]
  return `<article class="tab-card${price===null?' done':step?' on':''}">
    <h4>${icon(u.icon)} ${u.name}</h4>
    ${pips(step)}
    ${step?`<p>${holds(u,step).map(s=>s.text).join(' ')}</p>`:''}
    ${next?`<p class="tab-note">Step ${step+1}: ${next.text}</p>`:''}
    ${step<STEPS?`<p class="tab-note">${done?'<b>✓ Deed done:</b>':'Step 3 needs a deed:'} ${u.deed}</p>`:''}
    <div class="tab-row"><span>${price===null?'All three steps':`<b>${fmt.format(price)}</b> points`}</span>
      ${buyButton(u,step,career)}</div>
  </article>`
}
const page=(career,free)=>`<p class="tab-note">${free?'In the free sandbox all seven are complete. What you buy here counts in every run.':
    'Only points that are safe count here. Shake off the last star and your haul is among them. What you buy stays yours in every run.'}</p>
  ${career.back&&!Object.keys(career.owned).length?`<p class="tab-note">Seven upgrades have taken the place of the old fourteen. The ${fmt.format(career.back)} points that you had spent are back.</p>`:''}
  <div class="tab-grid">${UPGRADES.map(u=>card(u,career)).join('')}</div>
  <h3>Start over</h3>
  <div class="tab-row"><span id="reset-note">Deletes your points, upgrades, deeds, medals, gifts and records.</span>
    <button class="tab-button" data-id="reset" aria-describedby="reset-note" disabled>Reset career</button></div>`

function wireReset(button,note,reset){
  let clicked=0
  // Asleep until the console has placed the focus, which must never land here by itself.
  setTimeout(()=>button.removeAttribute('disabled'))
  button.onclick=()=>{
    const before=clicked
    clicked=performance.now()
    if(!before){
      button.textContent='Delete everything'
      note.textContent='All of it will be gone for good. Click again to delete it.'
      note.classList.add('tab-note','warn')
    }else if(clicked-before>=PAUSE)reset()
  }
}

let stop=null,bought={id:'',at:-Infinity}
export const upgradesTab={id:'upgrades',title:'Upgrades',key:'I',
  render(root,context){
    const {career,arena,player,refresh}=context
    stop?.()
    root.innerHTML=page(career,arena?.score?.mode==='sandbox')
    // Drawn again after every purchase, also after one in another tab of the browser,
    // for as long as this page is the one that the console shows.
    const mark=root.firstElementChild
    stop=career.watch(()=>{
      if(root.firstElementChild===mark)refresh()
      else stop()
    })
    const find=id=>root.querySelector(`[data-id="${id}"]`)
    for(const u of UPGRADES){
      const step=career.level(u.id),price=priceAt(u,step),buy=find('buy-'+u.id)
      if(buy)buy.onclick=()=>{
        // The next step may be too dear. Then the focus has gone on to another card, where
        // pressing on must not buy something else.
        const now=performance.now()
        if(bought.id!==u.id&&now-bought.at<PAUSE||!career.buy(u.id,price,step))return
        bought={id:u.id,at:now}
        arena?.emit('upgrade',player.eye.clone(),1,null,{id:u.id,level:step+1})
      }
    }
    wireReset(find('reset'),root.querySelector('#reset-note'),()=>career.reset())
  }
}
