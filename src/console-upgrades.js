import {UPGRADES,valueAt,priceAt} from './game/upgrades.js'
import {icon} from './hud-icons.js'

// What can be bought with points. The frame around it, see console.js, shows how many
// there are. A purchase counts at once in the city that is running, and on the title
// page, where there is no city, in the next one.
const fmt=new Intl.NumberFormat('en-US')
const GROUPS=['Weapons','You','Vehicles']
// Two clicks delete a career. The second one counts only after a pause in which nobody
// clicked, so that neither a double click nor a key that is held down is enough.
const PAUSE=1000 // milliseconds

const pips=(level,most)=>`<span class="tab-pips" role="img" aria-label="Level ${level} of ${most}" title="Level ${level} of ${most}">${
  Array.from({length:most},(_,i)=>`<i${i<level?' class="on"':''}></i>`).join('')}</span>`

function buyButton(u,level,price,points){
  if(price===null)return '<button class="tab-button" disabled>Full level</button>'
  const short=price-points
  return short>0?`<button class="tab-button" data-id="buy-${u.id}" disabled>${fmt.format(short)}&nbsp;missing</button>`:
    `<button class="tab-button primary" data-id="buy-${u.id}" aria-label="Buy ${u.name}, level ${level+1}, for ${fmt.format(price)} points">Buy</button>`
}
function card(u,career){
  const most=u.values.length,level=Math.min(career.level(u.id),most),price=priceAt(u,level)
  const off=level>0&&!career.active(u.id)
  return `<article class="tab-card${!level||off?'':price===null?' done':' on'}">
    <h4>${icon(u.icon)} ${u.name}</h4>
    ${pips(level,most)}
    <p>${u.effect(valueAt(u,off?0:level))}</p>
    ${price===null?'':`<p class="tab-note">Level ${level+1} for <b>${fmt.format(price)}</b> points: ${u.effect(valueAt(u,level+1))}</p>`}
    <div class="tab-row">${level?`<input type="checkbox" class="tab-switch" id="use-${u.id}" data-id="use-${u.id}" aria-label="Use ${u.name}"${off?'':' checked'}>
      <label for="use-${u.id}">${off?'Off':'On'}</label>`:'<span>Not bought yet</span>'}
      ${buyButton(u,level,price,career.points)}</div>
  </article>`
}
const page=career=>`<p class="tab-note">Only points that are safe count here. Shake off the last star and your haul is among them. Missions pay extra. What you buy stays yours in every run.</p>
  ${GROUPS.map(group=>`<h3>${group}</h3>
  <div class="tab-grid">${UPGRADES.filter(u=>u.group===group).map(u=>card(u,career)).join('')}</div>`).join('')}
  <h3>Start over</h3>
  <div class="tab-row"><span id="reset-note">Deletes your points, upgrades and medals. The tally of all runs stays.</span>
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
      note.textContent='Your points, upgrades and medals will be gone for good. Click again to delete them.'
      note.classList.add('tab-note','warn')
    }else if(clicked-before>=PAUSE)reset()
  }
}

let stop=null,bought={id:'',at:0}
export const upgradesTab={id:'upgrades',title:'Upgrades',key:'I',
  render(root,context){
    const {career,arena,player,refresh}=context
    stop?.()
    root.innerHTML=page(career)
    // Drawn again after every purchase, also after one in another tab of the browser,
    // for as long as this page is the one that the console shows.
    const mark=root.firstElementChild
    stop=career.watch(()=>{
      if(root.firstElementChild===mark)refresh()
      else stop()
    })
    const find=id=>root.querySelector(`[data-id="${id}"]`)
    for(const u of UPGRADES){
      const level=career.level(u.id),price=priceAt(u,level),buy=find('buy-'+u.id),use=find('use-'+u.id)
      if(buy)buy.onclick=()=>{
        if(!career.buy(u.id,price,level))return
        // The next level may be too dear, and a button that is out loses the focus. It
        // stays on this card then, where pressing on must not switch off what was bought.
        bought={id:u.id,at:performance.now()}
        if(document.activeElement?.dataset?.id!=='buy-'+u.id)find('use-'+u.id).focus({preventScroll:true})
        arena?.emit('upgrade',player.eye.clone(),1,null,{id:u.id,level:level+1})
      }
      if(use)use.onchange=()=>{
        if(bought.id===u.id&&performance.now()-bought.at<PAUSE)use.checked=true
        else career.toggle(u.id,use.checked)
      }
    }
    wireReset(find('reset'),root.querySelector('#reset-note'),()=>career.reset())
  }
}
