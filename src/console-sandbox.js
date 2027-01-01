import {choicesOf} from './game/rules.js'
import {choices} from './game/looks.js'

// Switches of the sandbox and the disasters. The console calls render() each time the
// tab is opened. What the switches do is in game/rules.js.
const ROWS=[['stars','Police stars'],['traffic','Traffic'],['people','People'],['gravity','Gravity']]
const TOGGLES=[['invulnerable','Nothing hurts you or your vehicle'],['endless','No cooldown and no heat'],['disasters','Disasters come by themselves']]
const EVENTS=[['quake','Earthquake'],['tornado','Tornado'],['flood','Flood wave']]
// The flood has a system of its own and also comes without the others.
const isReady=({disasters,flood},kind)=>!flood?.active&&(disasters?.start?!disasters.active:kind==='flood'&&!!flood?.start)
const isAway=boss=>!!boss?.summon&&(boss.state??'away')==='away'
const strike=({disasters,flood},kind)=>disasters?.start?disasters.start(kind):flood.start()
// The letters are the order of the key G.
const nameOf=look=>look.name.replace(/^\w · /,'')

const switchOf=(id,title,options,chosen)=>`<div class="tab-row"><span>${title}</span><div class="tab-switch" role="group" aria-label="${title}">
  ${options.map(([value,name],i)=>`<button data-id="${id}-${i}" aria-pressed="${value===chosen}">${name}</button>`).join('')}</div></div>`
const toggleOf=(id,title,on)=>`<label class="tab-row"><span>${title}</span>
  <input type="checkbox" class="tab-switch" data-id="${id}"${on?' checked':''}></label>`
const buttonOf=(id,title,ready,look='')=>`<button class="tab-button${look}" data-id="${id}"${ready?'':' disabled'}>${title}</button>`

export const sandboxTab={id:'sandbox',title:'Sandbox',key:'U',
  render(root,{arena,ui,close,restart,refresh}){
    const {rules}=arena??{}
    if(!rules){
      root.textContent='There is no city to change.'
      return
    }
    const {values,changed}=rules.choices,{boss}=arena
    root.innerHTML=`
      <h3>City</h3>
      ${ROWS.map(([id,title])=>switchOf(id,title,choicesOf[id],values[id])).join('')}
      ${TOGGLES.map(([id,title])=>toggleOf(id,title,values[id])).join('')}
      <h3>Light and weather</h3>
      ${switchOf('look','Now',choices.map(look=>[look.id,nameOf(look)]),ui?.settings?.look)}
      <h3>Let it happen</h3>
      <div class="tab-grid">
        ${EVENTS.map(([kind,title])=>buttonOf(kind,title,isReady(arena,kind))).join('')}
        ${buttonOf('goliath','Summon Goliath',isAway(boss))}</div>
      <h3>Start over</h3>
      <div class="tab-grid">
        ${buttonOf('repair','Repair the city',restart,' primary')}
        ${buttonOf('normal','Back to normal',changed)}</div>
      <p class="tab-note">These switches hold for the next city too. ${arena.missions?.run?'The mission that is running brings its own stars. ':''}In a changed
        city no new record counts, and a mission that became easier gives no medal.</p>`
    const node=id=>root.querySelector(`[data-id="${id}"]`)
    const turn=(name,value)=>{
      rules.set(name,value)
      refresh()
    }
    for(const [id] of ROWS)choicesOf[id].forEach(([value],i)=>{node(id+'-'+i).onclick=()=>turn(id,value)})
    for(const [id] of TOGGLES)node(id).onchange=event=>turn(id,event.target.checked)
    choices.forEach((look,i)=>{node('look-'+i).onclick=()=>{ui?.setLook?.(look.id);refresh()}})
    // Whatever begins now should be seen.
    const happen=begin=>{
      rules.help()
      close()
      begin()
    }
    for(const [kind] of EVENTS)node(kind).onclick=()=>happen(()=>strike(arena,kind))
    node('goliath').onclick=()=>happen(()=>boss.summon())
    node('repair').onclick=()=>restart()
    node('normal').onclick=()=>{rules.reset();refresh()}
  }
}
