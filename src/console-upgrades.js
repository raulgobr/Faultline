import {UPGRADES,SHARE,valueAt,priceAt} from './game/upgrades.js'

// What can be bought with points. The console calls render() each time the tab is
// opened. `context` holds {arena,player,career,ui,close,refresh}; there is no arena on
// the title page. A purchase counts at once in the city that is running.
const fmt=new Intl.NumberFormat('en-US')
const groups=[['Weapons',['impulse','cutter','well','meteor','barrel','shells','blades','charges']],
  ['You',['armor','repair','flight','grapple']],['Vehicles',['hull','loader']]]
// A double click must not take away what took hours.
const EARLY=400,LATE=6000 // milliseconds between the two clicks that delete a career

const strokes={
  impulse:'<path d="M13.5 1L4 13H11L9.5 23L20 10.5H13Z" fill="currentColor" stroke-width="1"/><path d="M6 4L2 9M18 20L22 15"/>',
  cutter:'<path d="M3 21L15 9M2 16L10 8M8 22L16 14M17.5 2V5M22 6.5H19M17.5 10V11.5M14 6.5H12.5M19.5 4.5L21 3"/>',
  well:'<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M3 14Q6 21 14 19T21 7M21 10Q18 3 10 5T3 17"/>',
  meteor:'<path d="M20 3L11 12M14 3L5.1 11.8C-.8 17.6 6.4 25.1 12.7 19L21 10.5M19 1L16 4M23 6L17 12"/><circle cx="8.5" cy="15.7" r="2" fill="currentColor"/>',
  auto:'<path d="M3 19V9L5 5L7 9V19ZM10 19V7L12 3L14 7V19ZM17 19V9L19 5L21 9V19ZM3 15H7M10 15H14M17 15H21M2 21H22"/>',
  shotgun:'<path d="M5 3H12V8H5ZM5 8H12V21H5Z"/><path d="M15 12H20M15 16H20M15 20H20" stroke-width="2.4"/><path d="M5 11H12"/>',
  katana:'<path d="M7.4 14.6Q16 6.6 21.7 1.5Q20 7.5 9.6 16.8Z" fill="currentColor" stroke-width="1.1"/><path d="M5.2 12.7L11.5 19M2.1 20.7L7.8 15.2M3.3 22L9 16.5M2 20.8L3.2 22" stroke-width="1.65"/>',
  charge:'<path d="M4 12H20V21H4Z"/><path d="M8 12V21M16 12V21M12 12V8Q12 5 15 5H18"/><path d="M19 2V3.4M22 5H20.6M21.2 2.6L20.4 3.6"/>',
  armor:'<path d="M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6Z" fill="currentColor"/><path d="M12 5V18" stroke="#132638" opacity=".6"/>',
  repair:'<path d="M12 2.5L20.5 6.5V12Q20.5 17.5 12 21.5Q3.5 17.5 3.5 12V6.5Z"/><path d="M12 7.5V16M7.8 11.8H16.2" stroke-width="2.4"/>',
  flight:'<path d="M3 18L12 4L21 18L12 14Z"/>',
  grapple:'<path d="M3 21L16 8M11 5L20 4L19 13M14 11Q16 21 10 21L7 19"/>',
  tank:'<path d="M2.5 14.5H21.5L19.5 19.5H4.5Z"/><path d="M6.5 14.5V10H14.5L16.5 14.5M14.8 11.3H23M8 17H8.1M12 17H12.1M16 17H16.1" stroke-width="2"/>',
  loader:'<path d="M9 21V9Q9 4.5 12 2.5Q15 4.5 15 9V21ZM9 17H15"/><path d="M4.5 15V6M2 8.5L4.5 6L7 8.5M19.5 15V6M17 8.5L19.5 6L22 8.5"/>'
}
const picture=name=>`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${strokes[name]}</svg>`
const pips=(level,most)=>`<span class="tab-pips" role="img" aria-label="Level ${level} of ${most}" title="Level ${level} of ${most}">${
  Array.from({length:most},(_,i)=>`<i${i<level?' class="on"':''}></i>`).join('')}</span>`

function card(u,career){
  const level=Math.min(career.level(u.id),u.values.length),price=priceAt(u,level),short=price===null?0:price-career.points
  const off=level>0&&!career.active(u.id)
  const buy=price===null?'<button class="tab-button" disabled>Full level</button>':
    `<button class="tab-button${short>0?'':' primary'}" data-id="buy-${u.id}" aria-label="${u.name}, level ${level+1}, ${fmt.format(price)} points"${
      short>0?` disabled title="${fmt.format(short)} points missing"`:''}>${fmt.format(price)}</button>`
  return `<article class="tab-card${price===null&&!off?' done':level&&!off?' on':''}" data-upgrade="${u.id}">
    <h4>${picture(u.icon)} ${u.name}</h4>
    ${pips(level,u.values.length)}
    <p>${u.effect(valueAt(u,off?0:level))}</p>
    <p class="tab-note">${price===null?'Nothing left to buy here.':'Next: '+u.effect(valueAt(u,level+1))}</p>
    <div class="tab-row">${level?`<label style="display:inline-flex;align-items:center;gap:.6em"><input type="checkbox" class="tab-switch" data-id="use-${u.id}"${off?'':' checked'} aria-label="Use ${u.name}"><span>${off?'Off':'In use'}</span></label>`:
      short>0?`<span>${fmt.format(short)} missing</span>`:'<span>Not bought yet</span>'}${buy}</div>
  </article>`
}
function page(career){
  const known=Object.fromEntries(UPGRADES.map(u=>[u.id,u]))
  return `<p class="tab-row" data-balance><span>You have <b>${fmt.format(career.points)}</b> points. Every ${1/SHARE} points of damage earn one, and missions pay more.</span></p>
    ${groups.map(([title,ids])=>`<h3>${title}</h3><div class="tab-grid">${ids.map(id=>card(known[id],career)).join('')}</div>`).join('')}
    <h3>Start over</h3>
    <div class="tab-row"><span class="tab-note" data-warning>Deletes your points, upgrades and medals. The tally of all runs stays.</span>
      <button class="tab-button" data-id="reset">Reset career</button></div>`
}
export function wireReset(button,warning,reset,clock=()=>performance.now()){
  let asked=-Infinity
  button.onclick=()=>{
    const wait=clock()-asked
    if(wait>=EARLY&&wait<LATE)return reset()
    if(wait<EARLY)return
    asked=clock()
    button.textContent='Yes, delete everything'
    warning.textContent='Your points, upgrades and medals will be gone for good. Click once more to delete them.'
    warning.classList.toggle('warn',true)
  }
}

let stop=null
export const upgradesTab={id:'upgrades',title:'Upgrades',key:'I',
  render(root,context){
    const {career,arena,player,ui}=context
    const again=()=>context.refresh?context.refresh():upgradesTab.render(root,context)
    stop?.()
    root.innerHTML=page(career)
    // Another tab of the browser may buy or earn something while this one is open.
    const mark=root.firstElementChild
    stop=career.watch(()=>{
      if(root.firstElementChild===mark)again()
      else stop?.()
    })
    for(const u of UPGRADES){
      const level=career.level(u.id)
      const buy=root.querySelector(`[data-id="buy-${u.id}"]`),use=root.querySelector(`[data-id="use-${u.id}"]`)
      if(buy)buy.onclick=()=>{
        if(!career.buy(u.id,priceAt(u,level),level))return
        if(arena?.emit&&player)arena.emit('upgrade',player.eye.clone(),1,null,{id:u.id,level:level+1})
        ui?.notify?.(`${u.name}: level ${level+1}`)
      }
      if(use)use.onchange=()=>career.toggle(u.id,use.checked)
    }
    wireReset(root.querySelector('[data-id="reset"]'),root.querySelector('[data-warning]'),()=>career.reset())
  }
}
