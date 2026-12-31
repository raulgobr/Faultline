import {looks,lighting} from './game/looks.js'
import { TOOLS, cssColor, seeded, clamp, RUN_TIME } from './game/common.js'
import { armorStatus, coneRadius, projectSight } from './game/sighting.js'
import { CONE, SLOT as SHOTGUN } from './game/shotgun.js'
import {defaults,prefsKey,qualities,ranges,restore} from './game/settings.js'
import {makeCraftHUD} from './hud-craft.js'

const icons = {
  report:'<path d="M4 20V12H8V20ZM10 20V4H14V20ZM16 20V8H20V20Z"/>',
  jump:'<path d="M3 19L10 12M4 13L3 19L9 18M21 5L14 12M20 11L21 5L15 6"/><path d="M3 10V4H10M21 14V20H14"/>',
  armor:'<path d="M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6Z" fill="currentColor"/><path d="M12 5V18" stroke="#132638" opacity=".6"/>',
  star:'<path d="M12 1L15.1 8L22.5 9L17 14.3L18.6 22L12 18.1L5.4 22L7 14.3L1.5 9L9 8Z" stroke-width="1.5"/>',
  vanish:'<path d="M3 3L21 21M10 5Q17 4 22 12L19 16M14 19Q7 20 2 12L5 8"/><path d="M10 10Q8 14 14 14M13 9L15 11"/>',
  mask:'<path d="M4 5Q12 1.5 20 5V11Q20 15 16.5 16.2L15 20.5H9L7.5 16.2Q4 15 4 11Z"/><path d="M7 7.5Q12 5.8 17 7.5V10.2Q14.6 11.6 12 9.8Q9.4 11.6 7 10.2Z" fill="currentColor" stroke-width="1"/><path d="M10.4 14.5H13.6M10.4 17.3H13.6"/>',
  wheel:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M3.3 10.2Q8 8.6 9.8 11M20.7 10.2Q16 8.6 14.2 11M12 14.4V21"/>',
  auto: '<path d="M3 19V9L5 5L7 9V19ZM10 19V7L12 3L14 7V19ZM17 19V9L19 5L21 9V19ZM3 15H7M10 15H14M17 15H21M2 21H22"/>',
  katana: '<path d="M7.4 14.6Q16 6.6 21.7 1.5Q20 7.5 9.6 16.8Z" fill="currentColor" stroke-width="1.1"/><path d="M5.2 12.7L11.5 19M2.1 20.7L7.8 15.2M3.3 22L9 16.5M2 20.8L3.2 22" stroke-width="1.65"/>',
  chainsaw: '<path d="M9.6 12.8L17.7 4.7A2.8 2.8 0 0 1 21.7 8.7L13.5 16.8M12.6 13.9L19.6 6.9M12.8 9.5L11.8 8.5M15.9 6.5L14.9 5.5M17 13.5L18 14.5M20.1 10.4L21.1 11.4" stroke-width="1.55"/><path d="M4.6 14H12L14 17V20H5L3 18ZM6 14V10H10L11 14M4 16H1.5V20H5M8 17H10.1" stroke-width="1.8"/>',
  axe: '<path d="M13.7 5L9.2 11.8Q6.3 16.5 2.4 20.1L4.5 22Q9.1 17.4 11.7 12.9L16 6.2Z" fill="currentColor" stroke-width="1"/><path d="M10.5 5.8L13.2 2L17.9 5.3Q20 6.8 22.2 6.7Q22.2 12 17.8 15Q17.3 11 13.5 8.1Z" stroke-width="1.7"/><path d="M19.2 6.7Q19.1 9.7 16.8 12" stroke-width="1.45"/>',
  shotgun: '<path d="M10.6 11.5L22.2 4.7" stroke-width="1.75"/><path d="M12 13.6L20 8.9" stroke-width="1.5"/><path d="M13.9 12.6L18.3 10" stroke-width="3.7" stroke-linecap="butt"/><path d="M10.6 11.2L12.4 14.2L9.2 16.2L4.1 21.3L1.4 17.1L7.4 13.5Z" fill="currentColor" stroke-width="1"/><path d="M10 15.9Q11.1 17.7 12.7 16.4" stroke-width="1.1"/>',
  camera:'<path d="M3 7H7L9 4H15L17 7H21Q22 7 22 8V19Q22 20 21 20H3Q2 20 2 19V8Q2 7 3 7Z"/><circle cx="12" cy="13" r="4"/>',
  play: '<path fill="currentColor" d="M5 3.4Q5 1.8 6.4 2.6L21 11.2Q22.2 12 21 12.8L6.4 21.4Q5 22.2 5 20.6Z"/>',
  next: '<path d="M5 6L11 12L5 18M13 6L19 12L13 18" stroke-width="2.4"/>',
  timer: '<circle cx="12" cy="14" r="8.2"/><path d="M9 2H15M12 2V5M18 7L20 5M12 14L15.5 10"/>',
  controls: '<path d="M8 5H16C19 5 20 7 20.8 10.1L22.5 17Q22.7 21.2 19.3 19.2L15.9 16H8.1L4.7 19.2Q1.3 21.2 1.5 17L3.2 10.1C4 7 5 5 8 5Z"/><path d="M5.5 10.7H10M7.75 8.45V13M15 12H15.2M17.5 9.5H17.7" stroke-width="2"/>',
  settings: '<path d="M10 2H14L14.7 4.4L16.9 5.7L19.2 5.1L21.3 8.7L19.6 10.5V13.5L21.3 15.3L19.2 18.9L16.9 18.3L14.7 19.6L14 22H10L9.3 19.6L7.1 18.3L4.8 18.9L2.7 15.3L4.4 13.5V10.5L2.7 8.7L4.8 5.1L7.1 5.7L9.3 4.4Z"/><circle cx="12" cy="12" r="3.3"/>',
  pause: '<path d="M8.5 5V19M15.5 5V19" stroke-width="4" stroke-linecap="butt"/>',
  mute: '<path d="M3 9H7L12 5V19L7 15H3ZM16 9L22 15M16 15L22 9"/>',
  sound: '<path d="M2 9H6L11 5V19L6 15H2ZM15 8Q18 12 15 16M18 5Q24 12 18 19"/>',
  fullscreen: '<path d="M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15"/>',
  window: '<path d="M3 9H9V3M21 9H15V3M3 15H9V21M21 15H15V21"/>',
  pin: '<path d="M12 22S4.5 15 4.5 9.5A7.5 7.5 0 0 1 19.5 9.5C19.5 15 12 22 12 22Z"/><circle cx="12" cy="9.5" r="2.6"/>',
  retry: '<path d="M3 3V10H10M3.3 9.5A9 9 0 1 1 4.5 17"/>',
  exit: '<path d="M12 3H4V21H12M10 12H22M17 7L22 12L17 17"/>',
  close: '<path d="M5 5L19 19M19 5L5 19"/>',
  impulse: '<path d="M13.5 1L4 13H11L9.5 23L20 10.5H13Z" fill="currentColor" stroke-width="1"/><path d="M6 4L2 9M18 20L22 15"/>',
  cutter: '<path d="M3 21L15 9M2 16L10 8M8 22L16 14M17.5 2V5M22 6.5H19M17.5 10V11.5M14 6.5H12.5M19.5 4.5L21 3"/>',
  well: '<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M3 14Q6 21 14 19T21 7M21 10Q18 3 10 5T3 17"/>',
  meteor: '<path d="M20 3L11 12M14 3L5.1 11.8C-.8 17.6 6.4 25.1 12.7 19L21 10.5M19 1L16 4M23 6L17 12"/><circle cx="8.5" cy="15.7" r="2" fill="currentColor"/>',
  flight: '<path d="M3 18L12 4L21 18L12 14Z"/>',
  ground: '<path d="M4 20H20M12 3V15M7 10L12 15L17 10"/>',
  fire: '<circle cx="12" cy="12" r="7"/><path d="M1 12H7M12 1V7M23 12H17M12 23V17"/><circle cx="12" cy="12" r=".7"/>',
  grab: '<path d="M6 14V6A1.5 1.5 0 1 1 9 6V12V4A1.5 1.5 0 1 1 12 4V12V5A1.5 1.5 0 1 1 15 5V12V7A1.5 1.5 0 1 1 18 7V14Q18 22 12 22Q7.5 22 5 17L2 12Q2 9 6 14Z"/>',
  grapple: '<path d="M3 21L16 8M11 5L20 4L19 13M14 11Q16 21 10 21L7 19"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6V12L17 15"/>',
  up: '<path d="M4 15L12 7L20 15M12 7V21M4 3H20"/>',
  down: '<path d="M4 9L12 17L20 9M12 17V3M4 21H20"/>'
}

const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const $ = id => document.getElementById(id)
const write = (node,text) => { if(node.textContent!==text) node.textContent=text }
const fmt = new Intl.NumberFormat('en-US')
function timeLeft(seconds) {
  const t = Math.ceil(seconds)
  return `${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`
}

const bestKey = 'faultline.rush.v1'
const touchControls = [
  ['Fire','fire','Fire / strike'],['KeyE','grab','Grab / throw'],['KeyQ','grapple','Hold to grapple'],
  ['Space','up','Rise'],['KeyC','down','Descend'],['KeyT','clock','Slow motion'],['KeyV','vanish','Vanish / reappear'],
  ['KeyN','mask','Mask on / off'],['KeyZ','wheel','Get in / out of a vehicle']
]
const unitNames={helicopter:'Helicopter',apc:'Armored carrier',patrol:'Patrol',tank:'Tank',engine:'Fire engine',fighter:'F-16',
  truck:'Army truck',ambulance:'Ambulance',landing:'Landing craft',boat:'Boat',petrol:'Petrol station'}
const unitName=kind=>unitNames[kind]??kind[0].toUpperCase()+kind.slice(1)
const load = key => {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
function save(key,value) {
  try { localStorage.setItem(key,JSON.stringify(value)) } catch { /* Private browsing. */ }
}

function button(label,graphic,command,isPrimary=false) {
  return `<button class="choice${isPrimary?' primary':''}" data-command="${command}">
    ${icon(graphic)}<span>${label}</span>${isPrimary ? icon('next') : ''}
  </button>`
}
function menus() {
  const options = button('Controls','controls','controls') + button('Settings','settings','settings')
  const home = button('Main menu','exit','menu')
  $('main-list').innerHTML = button('Play sandbox','play','free',true) + button('Time attack','timer','rush') + options
  $('pause-list').innerHTML = button('Resume','play','resume',true) + button('Restart','retry','restart') + options + home
  $('end-list').innerHTML = button('Play again','retry','restart',true) + home
  document.querySelectorAll('[data-icon]').forEach(node=>{node.innerHTML=icon(node.dataset.icon)})
  // A sparse, deterministic layer of embers over the cover art.
  const rng=seeded(2754)
  for(let n=0;n<42;n++){
    const dot=document.createElement('i')
    dot.style.cssText=`left:${rng()*97}%;bottom:${rng()**2*67}%;--s:${.45+rng()*.83};--t:${8+rng()*12}s;--d:-${rng()*19}s`
    $('embers').append(dot)
  }
}

function controlsPage(touch){
  const pair=(keys,name)=>`<li><span>${name}</span><span>${keys.map(k=>`<kbd>${k}</kbd>`).join('')}</span></li>`
  return `
    <div class="guide">
      <section>
        <h3>Movement</h3>
        <ul>
          ${pair(['W','A','S','D'],'Move')}
          ${pair(['Mouse','Arrows'],'Look around')}
          ${pair(['Shift'],'Boost')}
          ${pair(['Space'],'Launch / rise')}
          ${pair(['C'],'Descend')}
          ${pair(['F'],'Toggle flight')}
          ${pair(['Z'],'Vehicle in / out')}
          ${pair(['R'],'Return to spawn')}
          ${pair(['M'],'Teleport map')}
          ${pair(['B'],'Run stats')}
          ${pair(['L'],'Restore mouse aim')}
          ${pair(['V'],'Vanish / reappear')}
        </ul>
      </section>
      <section>
        <h3>Actions</h3>
        <ul>
          ${pair(['Left click','Enter'],'Fire / strike')}
          ${pair(['1–'+TOOLS.length,'Wheel'],'Select weapon or power')}
          ${pair(['Right click','E'],'Grab / throw')}
          ${pair(['Hold Q'],'Grapple')}
          ${pair(['N'],'Mask on / off')}
          ${pair(['X'],'Focus strongest enemy')}
          ${pair(['T'],'Slow motion')}
          ${pair(['G'],'Cycle lighting')}
          ${pair(['J'],'Frame times')}
          ${pair(['H'],'Hide HUD and weapon')}
          ${pair(['K'],'Save screenshot')}
          ${pair(['Esc','P'],'Pause / resume')}
        </ul>
      </section>
    </div>
    ${touch?`
      <p class="tip">Drag on the left side to move and on the right to aim. Tap a slot to equip it. Use the large button to fire or strike.</p>
      <ul class="touch-guide">${touchControls.map(([,image,label])=>`<li>${icon(image)}${label}</li>`).join('')}</ul>
    `:''}
    <h3>Weapons and powers</h3>
    <ul class="power-guide">
      ${TOOLS.map((tool,i)=>`<li><i style="color:${cssColor(tool.color)}">${icon(tool.icon)}</i><span><b>${touch?'':'<kbd>'+(i+1)+'</kbd> '}${tool.name}${tool.reach?` <small>${tool.reach} m</small>`:''}</b>${tool.detail}</span></li>`).join('')}
    </ul>
    <p class="tip"><b>Vehicles</b> • Stand beside a tank, a car or a boat and ${touch?'tap the wheel button':'press Z'}. The map shows the ones that wait for you. ${touch?'The left side drives and steers':'W and S drive, A and D steer'}. A tank fires where you look${touch?'':', and E works its machine gun'}. When it is shot to pieces you are thrown clear.</p>
    <p class="tip"><b>Mask</b> • ${touch?'Tap the mask button':'Press N'} to see through dust and smoke.</p>
    <p class="tip">With a melee weapon equipped, the brackets close when your target is in reach. A flash confirms contact.</p>
    <p class="tip"><b>Chain collapses</b> • From the starting view, aim about one floor lower and fire two Impulse shots. Watch the tower on the left. A falling section can lodge against it, shear off floors or shower its windows with debris. Press B to check the damage.</p>
    <p class="tip">Hold the cutter on a broken opening to reach the next support. The meteor marker shows the first obstruction. A wide machine gun sight means the barrel needs to cool.</p>
    <p class="tip">Tap X to face the strongest enemy in clear sight. Hold X to keep tracking. Within a class, the healthiest unit takes priority. Vanishing preserves stars. Gunfire reveals your position.</p>
    <p class="tip">Different buildings count separately. More severe damage brings reinforcements sooner. The timer under the stars shows when the next response is due.</p>
    <p class="tip">Open the map to disappear and choose a new location. Time keeps moving. The camera button saves a screenshot during play.</p>
    <p class="tip"><b>Time attack</b> • You have ${RUN_TIME} seconds. Chain hits to multiply your score by up to 8×.</p>`
}

function settingsPage(prefs,compatibility){
  const range=(key,title) => `<label class="setting">${title}
    <input type="range" min="${ranges[key][0]}" max="${ranges[key][1]}" step="${ranges[key][2]}" name="${key}" value="${prefs[key]}">
    <output id="${key}-value"></output></label>`
  const choice=(key,title,list) => `<label class="setting">${title}
    <select aria-label="${title}" name="${key}">${list.map(([id,name])=>
      `<option value="${id}"${prefs[key]===id?' selected':''}>${name}</option>`).join('')}
    </select></label>`
  const toggle=(key,title)=>`<label class="setting">${title}
    <input type="checkbox" class="switch" name="${key}"${prefs[key]?' checked':''}></label>`
  return `
    <h3>Sound</h3>
    ${range('volume','Master volume')}
    ${toggle('muted','Mute audio')}
    <h3>Camera</h3>
    ${range('sensitivity','Look sensitivity')}
    ${range('fov','Field of view')}
    <h3>Graphics</h3>
    ${compatibility?'<p class="tip">Simple graphics use Low detail. Enable WebGL 2 for lighting and quality options.</p>':
    `${choice('look','Lighting',looks.map(({id,name})=>[id,name]))}
    ${choice('quality','Quality',qualities)}
    ${range('scale','Render scale')}
    ${toggle('sharpen','Sharpen image')}
    <p class="tip">Auto lowers the resolution first and effects second to hold 60 FPS. During play, press G to switch lighting and J to show frame times.</p>`}
    ${toggle('fps','Show FPS')}
    ${toggle('targets','Mark enemies')}
    <button id="defaults"  class="link">Restore defaults</button>`
}

function placeMark(el,p,view,atEdge=false){
  const spot=p&&projectSight(p,view,atEdge)
  el.hidden=!spot
  if(spot){
    el.style.left=spot.x+'%'
    el.style.top=spot.y+'%'
  }
  return spot
}
function impactHUD(state){
  const {weapon,spread,view,meteor,strikes,simTime}=state
  const gun=weapon===4&&!state.holding,pellets=weapon===SHOTGUN&&!state.holding
  const ring=$('dispersion')
  ring.hidden=!pellets&&(!gun||spread<.0004)
  // Where nine pellets go, whatever the lens of the player.
  if(pellets)ring.style.width=2*coneRadius(CONE,view.fov,innerHeight)+'px'
  $('reticle').classList.toggle('cannon',gun)
  if(gun){
    const radius=coneRadius(spread,view.fov,innerHeight)
    ring.style.width=2*radius+'px'
    $('reticle').style.setProperty('--spread',radius+'px')
  }
  const markers=$('impacts').children
  for(let i=0;i<markers.length;i++){
    const strike=strikes[i],el=markers[i]
    if(!placeMark(el,strike?.p,view))continue
    el.classList.toggle('direct',strike.direct)
    el.style.opacity=clamp((strike.time+.36-simTime)/.23,0,1)
  }
  const guide=$('meteor-mark')
  const spot=placeMark(guide,meteor?.p,view,true)
  if(spot){
    guide.classList.toggle('early',meteor.early)
    guide.classList.toggle('left',spot.x>65)
    guide.classList.toggle('right',spot.x<35)
    const title=meteor.early?'Intercept':meteor.live?'Inbound':'Impact'
    write(guide.firstElementChild, title+'  '+Math.round(meteor.distance)+' m')
  }
}

// Keep reach separate from contact. Passing the reticle over a nearby
// surface can close the brackets, but only a real strike flashes the hit.
const surfaces={person:'Hit',metal:'Metal hit',wood:'Wood hit',glass:'Glass hit',concrete:'Concrete hit'}
function bladeHUD(state,tool){
  const sight=$('reticle'),label=$('tool-reach')
  const armed=!!tool.reach&&!state.holding&&!state.craft
  sight.classList.toggle('blade',armed)
  label.hidden=!armed
  if(!armed)return ''
  const melee=state.melee?.kind===tool.icon?state.melee:null
  const impact=clamp(melee?.contact||0,0,1)
  const close=Number.isFinite(state.targetDistance)&&state.targetDistance<=tool.reach
  const sawing=tool.icon==='chainsaw'&&!!melee?.running
  const phase=melee?.phase
  const swing=phase!=null||sawing
  sight.classList.toggle('reaching',close||impact>0)
  sight.classList.toggle('swing',swing)
  sight.classList.toggle('reverse',melee?.variant==='slash')
  sight.classList.toggle('sawing',sawing)
  sight.classList.toggle('heavy',melee?.variant==='heavy')
  if(swing){
    // Both swing directions pass the top of the sight at contact.
    const at=phase==null?0:phase<.48?phase/.96:.5+(phase-.48)/1.04
    const offset=sawing?-(state.simTime*100%12.5):11-Math.round(100*at)
    $('blade-pass').setAttribute('stroke-dashoffset',offset)
  }
  label.classList.toggle('near',close)
  write(label,close?'In reach':tool.reach+' m reach')
  $('hit').style.opacity=clamp(impact*2,0,1)
  return impact>.07?surfaces[melee.material]||'Hit':''
}

function makeHUD(){
  $('stars').innerHTML=icon('star').repeat(6)
  $('touch').innerHTML=touchControls.map(([code,image,label])=>
    `<button class="touch-control" data-key="${code}" aria-label="${label}">${icon(image)}</button>`).join('')
  $('tools').innerHTML=TOOLS.map((tool,i)=>
    `<button class="slot" data-key="Digit${i+1}" aria-label="${tool.name}" aria-keyshortcuts="${i+1}" title="${i+1} · ${tool.name}" style="--power:${cssColor(tool.color)}">
      <span class="recharge"></span><span class="key">${i+1}</span>${icon(tool.icon)}<span class="cool"></span>
    </button>`).join('')
  $('loadout').style.setProperty('--slots',TOOLS.length)
  const slots=[...$('tools').children]
  const trigger=$('touch').firstElementChild
  const [maskButton,rideButton]=[...$('touch').children].slice(-2)
  const vehicle=makeCraftHUD()
  let lastWeapon=-1, lastTouch, lastHint, lastStars=-1, lastTrigger, lastMask=false
  return (state,touch)=>{
    const {view,score,weapon,cooldowns,holding,slow,flying,tether,hit,height,firing,time,target,locked,craft,mask} = state
    const rush = score.mode==='rush'
    const r=state.response, level=r?.level||0
    if(level!==lastStars){
      lastStars=level
      ;[...$('stars').children].forEach((el,i)=>el.classList.toggle('on',i<level))
      $('response').setAttribute('aria-label','Wanted level '+level+' of 6')
      $('response').classList.toggle('high',level>=4)
    }
    const {hp,remaining,ratio}=armorStatus(r)
    write($('armor-value'),(hp<100&&hp>99?hp.toFixed(1):Math.floor(hp))+'%')
    $('life').firstElementChild.style.transform='scaleX('+hp/100+')'
    $('repair-line').hidden=$('armor-wait').hidden=!(remaining>0)
    if(remaining>0){
      $('repair-line').style.transform='scaleX('+ratio+')'
      write($('armor-wait'),'Regen '+(Math.ceil(remaining*10)/10).toFixed(1)+'s')
    }
    $('armor').classList.toggle('low',hp<30)
    $('incoming').hidden=!(r?.hit>0)
    if(r?.hit>0){
      $('incoming').style.opacity=Math.min(1,r.hit*3)
      $('incoming').style.transform='rotate('+(r.bearing+state.yaw)+'rad)'
    }
    $('phase').hidden=!state.hidden
    write($('dispatch'),state.hidden?'Invisible':r?.label||'')
    $('dispatch').classList.toggle('alarm',!state.hidden&&r?.incoming<Infinity)
    const pending=r?.pending||0
    $('response-eta').hidden=!pending
    if(pending){
      const eta=Math.max(1,Math.ceil(r.advance-r.arena.time))
      write($('response-eta'),'Next star in '+eta+'s'+(pending>1?'  ·  '+pending+' pending':''))
    }
    $('fps').hidden=state.fps===null
    if(state.fps!==null)write($('fps'),(state.fps||'–')+' FPS')
    write($('damage'),fmt.format(score.total))
    write($('combo'),score.multiplier>1?`×${score.multiplier}`:'')
    $('chain').style.transform=`scaleX(${clamp(score.comboTime/3.5,0,1)})`
    $('timer').hidden=!rush
    if(rush){
      write($('remaining'),timeLeft(score.left))
      $('timer').classList.toggle('urgent',score.left<=15)
    }
    write($('mode-label'),(rush?'Time attack':'Sandbox')+(view.software?' · CPU':''))
    const tool=TOOLS[weapon]
    if(!tool.reach||holding)$('hit').style.opacity=weapon===1||weapon===2?hit||0:0
    const bladeContact=bladeHUD(state,tool)
    impactHUD(state)
    const chain=score.chainTime>0&&score.chain
    $('collapse-note').hidden=!chain
    if(chain)write($('collapse-note'),'Chain collapse   /   '+chain.buildings+' buildings  ·  '+chain.floors+' floors')
    $('reticle').classList.toggle('active',firing)
    if(weapon!==lastWeapon){
      $('hud').style.setProperty('--selected',cssColor(tool.color))
      write($('tool-name'),tool.name)
      slots.forEach((slot,i)=>slot.setAttribute('aria-pressed',String(i===weapon)))
      lastWeapon=weapon
    }
    const action=holding?'grab':tool.reach?tool.icon:'fire'
    if(action!==lastTrigger){
      trigger.innerHTML=icon(action)
      trigger.setAttribute('aria-label',holding?'Throw':!tool.reach?'Fire':action==='chainsaw'?'Hold to saw':'Swing '+tool.name)
      lastTrigger=action
    }
    slots.forEach((slot,i)=>{
      const seconds=cooldowns[i]
      if(i===4){
        slot.firstElementChild.style.transform=`scaleY(${state.heat||0})`
        write(slot.lastElementChild,state.overheat>0?state.overheat.toFixed(1):'')
        return
      }
      const load=seconds>0 && TOOLS[i].cooldown ? clamp(seconds/TOOLS[i].cooldown,0,1) : 0
      slot.firstElementChild.style.transform=`scaleY(${load})`
      write(slot.lastElementChild,load&&TOOLS[i].cooldown>1?seconds.toFixed(1):'')
    })
    write($('motion'),[slow?'Slow motion':'',tether?'Grappling':'',weapon===4&&state.overheat>0?'Cooling':''].filter(Boolean).join(' • '))
    $('barrel').hidden=weapon!==4
    if(weapon===4)$('barrel').firstElementChild.style.transform=`scaleX(${state.heat||0})`
    const driving=vehicle(state,touch)
    const symbol = driving?'wheel':flying?'flight':'ground'
    if($('flight').dataset.icon!==symbol){
      $('flight').dataset.icon=symbol
      $('flight').innerHTML=icon(symbol)
    }
    write($('altitude'),driving||`${flying?'Flight':'Ground'}  /  ${Math.round(height)} m`)
    if(!!mask!==lastMask){
      lastMask=!!mask
      $('mask-state').hidden=!mask
      maskButton.classList.toggle('on',lastMask)
    }
    const tip=state.tip&&!mask
    if($('tip').hidden===!!tip)$('tip').hidden=!tip
    if(tip)write($('tip'),touch?'Put on the mask':'N  •  Put on the mask')
    const seat=!!(craft||state.near)
    if(rideButton.hidden===seat)rideButton.hidden=!seat
    const grab=target&&!craft?(touch?'Grab ':'E  •  Grab ')+target:''
    const contact=r?.contact
    const fresh=contact&&contact.until>r.arena.time
    const damaged=fresh?unitName(contact.kind)+(contact.hp<=0?'  /  Destroyed':contact.failing?'  /  Losing control':'  /  '+Math.ceil(100*contact.hp/contact.maxHp)+'%'):''
    const aim=state.throwState
    const release=aim==='blocked'?'Throw blocked':aim==='pulling'?'Pulling in':touch?'Tap grab to throw':'E  •  Throw clear'
    $('prompt').classList.toggle('blocked',aim==='blocked')
    $('prompt').classList.toggle('contact',!!bladeContact&&!damaged)
    write($('prompt'),holding?release:damaged||bladeContact||grab)
    $('capture-hint').hidden=!(state.edgeAim&&!touch&&!locked)
    const hint = touch?'touch':locked?'mouse':'drag'
    const showHint=time<8 && !score.total && !state.edgeAim && !chain && !state.hidden && !holding && !tether && !slow && $('toast').hidden
    if(showHint!==lastHint || (showHint&&hint!==lastTouch)){
      $('hints').hidden=!showHint
      if(showHint)$('hints').innerHTML=touch
        ? 'Left side to move · Right side to aim'
        : `<span><kbd>WASD</kbd> Move</span><span><kbd>${locked?'Mouse':'Drag'}</kbd> Aim</span><span><kbd>Click</kbd> Attack</span><span><kbd>1–${TOOLS.length}</kbd> Equip</span><span><kbd>E</kbd> Grab</span><span><kbd>Z</kbd> Drive</span><span><kbd>N</kbd> Mask</span><span><kbd>M</kbd> Map</span><span><kbd>V</kbd> Vanish</span>`
      lastHint=showHint
      lastTouch=hint
    }
  }
}

export function createUI(actions,compatibility=false){
  menus()
  const touch=window.matchMedia('(pointer:coarse)')
  const settings=restore(load(prefsKey))
  // Avoid opening a sound device automatically on graphics-less machines.
  // The speaker control can still opt into audio for the current session.
  if(compatibility)settings.muted=true
  const drawHUD=makeHUD()
  let score, toastTimer
  let best=load(bestKey)||0
  const panel=$('panel')
  const sfx=kind=>actions.sound(kind)
  // `time` in milliseconds, Infinity until the next message.
  function notify(message,time=2400){
    clearTimeout(toastTimer)
    write($('toast'),message)
    $('toast').hidden=!message
    if(time<Infinity)toastTimer=setTimeout(()=>{$('toast').hidden=true},time)
  }
  // The browser prepares the HUD at its first display. Show it unseen.
  function practise(on){
    document.body.classList.toggle('practice',on)
    if(document.body.dataset.screen!=='playing')$('hud').hidden=!on
  }
  // Finished part of all loading work, 1 when there is nothing left.
  function progress(part){
    const bar=$('progress')
    bar.hidden=part>=1
    bar.style.setProperty('--part',part)
    bar.setAttribute('aria-valuenow',Math.floor(part*100))
    write($('progress-value'),Math.floor(part*100)+'%')
  }
  function showPanel(title,content){
    write($('panel-title'),title)
    $('panel-body').innerHTML=content
    $('panel-body').scrollTop=0
    if(!panel.open)panel.showModal()
  }
  function error(message,playing=false){
    show('menu')
    showPanel(playing?'Run interrupted':'Unable to start','<p id="issue"></p>')
    write($('issue'),message)
  }
  function renderSound(){
    const muted=settings.muted || settings.volume===0
    $('sound').innerHTML=icon(muted?'mute':'sound')
    $('sound').title=muted?'Enable audio':'Mute audio'
    $('sound').setAttribute('aria-label',$('sound').title)
  }
  function renderFullscreen(){
    const full=Boolean(document.fullscreenElement)
    $('fullscreen').innerHTML=icon(full?'window':'fullscreen')
    $('fullscreen').title=full?'Exit fullscreen':'Enter fullscreen'
    $('fullscreen').setAttribute('aria-label',$('fullscreen').title)
    $('fullscreen').hidden=!document.fullscreenEnabled
  }
  function values(){
    if(!$('volume-value'))return
    write($('volume-value'),`${Math.round(settings.volume*100)}%`)
    write($('sensitivity-value'),`${settings.sensitivity.toFixed(2)}×`)
    write($('fov-value'),`${settings.fov}°`)
    if($('scale-value')){
      const {width,height}=actions.size()
      write($('scale-value'),`${Math.round(settings.scale*100)}%`)
      $('scale-value').title=width+' × '+height
    }
    panel.querySelector('[name="muted"]').checked=settings.muted
  }
  function change(){
    renderSound()
    values()
    save(prefsKey,settings)
    actions.change(settings)
  }
  function show(screen,current){
    if(current)score=current
    if(panel.open)panel.close()
    $('toast').hidden=true
    document.body.dataset.screen=screen
    for(const id of ['menu','loading','pause','end'])$(id).hidden=screen!==id
    $('hud').hidden=screen!=='playing'
    $('utilities').hidden=!['menu','pause','end'].includes(screen)
    $('footer').hidden=screen!=='menu'
    if(screen==='playing'){
      if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
      return
    }
    if(screen==='pause')write($('pause-mode'),score?.mode==='rush'?'Time attack':'Sandbox')
    if(screen==='end' && score){
      const record=score.total>best
      if(record){best=score.total;save(bestKey,best)}
      $('results').innerHTML=`
        <span class="final-score">${fmt.format(score.total)}</span>
        <span class="record">${record?'New personal best':'Personal best  /  '+fmt.format(best)}</span>
        <div class="summary">
          <span><b>${score.counts.tower}</b>Buildings</span>
          <span><b>${score.vehicles}</b>Vehicles</span>
          <span><b>×${score.peak}</b>Best combo</span>
        </div>`
    }
  }
  function update(state){
    score=state.score
    if($('hud').hidden!==state.cleanView)$('hud').hidden=state.cleanView
    if(state.cleanView){
      $('toast').hidden=true
      return
    }
    drawHUD(state,touch.matches)
  }

  function command(name){
    switch(name){
      case 'controls': showPanel('Controls',controlsPage(touch.matches));break
      case 'settings': showPanel('Settings',settingsPage(settings,compatibility));values();break
      case 'free':case 'rush':actions.start(name);break
      case 'pause':actions.pause();break
      case 'resume':actions.resume();break
      case 'restart':actions.restart();break
      case 'menu':actions.menu();break
    }
  }
  $('sound').onclick=()=>{
    if(!settings.volume){settings.volume=defaults.volume;settings.muted=false}
    else settings.muted=!settings.muted
    change()
  }
  $('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{notify('Fullscreen unavailable')}
  }
  document.addEventListener('fullscreenchange',renderFullscreen)
  $('pause-btn').onclick=actions.pause
  $('close').onclick=()=>panel.close()
  panel.addEventListener('click',event=>{
    if(event.target.id==='defaults'){
      Object.assign(settings,defaults,compatibility&&{muted:true})
      command('settings')
      change()
      $('defaults').focus()
    }
    if(event.target===panel){
      const rect=panel.getBoundingClientRect()
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)panel.close()
    }
  })
  panel.addEventListener('input',event=>{
    const {type,name,value,checked}=event.target
    if(!(name in defaults))return
    settings[name]=type==='range'?Number(value):type==='checkbox'?checked:value
    if(name==='volume')settings.muted=settings.volume===0
    change()
  })
  for(const node of document.querySelectorAll('button:not([data-key])')){
    node.addEventListener('pointerenter',event=>{
      if(event.pointerType==='mouse' && document.body.dataset.screen!=='playing')sfx('hover')
    })
    node.addEventListener('click',()=>{
      sfx('click')
      if(node.dataset.command)command(node.dataset.command)
    })
  }
  window.addEventListener('keydown',event=>{
    if(panel.open){
      if(event.key==='Escape'){
        event.preventDefault()
        panel.close()
      }
      event.stopImmediatePropagation()
      return
    }
    const screen=document.body.dataset.screen
    if(!['menu','pause','end'].includes(screen))return
    if(screen==='pause' && (event.code==='KeyP'||event.code==='Escape') &&
        !event.ctrlKey&&!event.altKey&&!event.metaKey){
      event.preventDefault()
      event.stopImmediatePropagation()
      if(!event.repeat)actions.resume()
      return
    }
    const list=[...$(screen).querySelectorAll('button.choice')]
    const active=list.indexOf(document.activeElement)
    if(['ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault()
      const i=event.key==='ArrowDown'?active+1:(active<0?list.length-1:active-1)
      list[(i+list.length)%list.length].focus()
      sfx('hover')
    }else if(event.key==='Enter' && !(document.activeElement instanceof HTMLButtonElement) && !event.repeat){
      event.preventDefault()
      list[0].click()
    }
  },true)
  renderSound()
  renderFullscreen()
  show('menu')
  function cycleLighting(){
    if(compatibility)return notify('Lighting options require WebGL 2')
    const index=looks.indexOf(lighting(settings.look))
    const next=looks[(index+1)%looks.length]
    settings.look=next.id
    change()
    notify(next.name)
  }
  return {settings, show, update, notify, progress, practise, error, cycleLighting,
    useCompatibility(){compatibility=true}}
}
