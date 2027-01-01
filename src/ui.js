import {AUTO,choices,looks} from './game/looks.js'
import { TOOLS, cssColor, seeded, clamp } from './game/common.js'
import { armorStatus, coneRadius, projectSight } from './game/sighting.js'
import { CONE, SLOT as SHOTGUN } from './game/shotgun.js'
import {defaults,prefsKey,restore} from './game/settings.js'
import {makeCraftHUD} from './hud-craft.js'
import {controlsPage} from './help.js'
import {makeRoom} from './hud-room.js'
import {icon} from './hud-icons.js'
import {makeConsole,pageOf} from './console.js'
import {makeCards} from './hud-cards.js'
import {makeNews} from './hud-news.js'
import {lineOf,makeHaul} from './hud-haul.js'
import {makeCloak} from './hud-cloak.js'
import {keyName,renameKeys} from './hud-keys.js'
import {showFocus,steer} from './hud-focus.js'
import {lists,offerStarts,pauseLines,settingsPage,titleLine,windowName} from './pages.js'
import {resultPage} from './result.js'

const $ = id => document.getElementById(id)
const write = (node,text) => { if(node.textContent!==text) node.textContent=text }
// A line without words takes no room.
const tell = (node,text) => { node.hidden=!text; if(text)write(node,text) }

const STARS = 7
const touchControls = [
  ['Fire','fire','Fire / strike'],['KeyE','grab','Grab / throw'],['KeyQ','grapple','Hold to grapple'],
  ['Space','up','Rise'],['KeyC','down','Descend'],['KeyT','clock','Slow motion'],['KeyV','vanish','Vanish / reappear'],
  ['KeyN','mask','Mask on / off'],['KeyZ','wheel','Get in / out of a vehicle']
]
const unitNames={helicopter:'Helicopter',apc:'Armored carrier',patrol:'Patrol',tank:'Tank',engine:'Fire engine',fighter:'F-16',boss:'Goliath',
  truck:'Army truck',ambulance:'Ambulance',landing:'Landing craft',boat:'Boat',petrol:'Petrol station'}
const unitName=kind=>unitNames[kind]??kind[0].toUpperCase()+kind.slice(1)
const load = key => {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
function save(key,value) {
  try { localStorage.setItem(key,JSON.stringify(value)) } catch { /* Private browsing. */ }
}

// The buttons of every page, see pages.js.
function menus() {
  for(const [id,html] of Object.entries(lists))$(id).innerHTML=html
  document.querySelectorAll('[data-icon]').forEach(node=>{node.innerHTML=icon(node.dataset.icon)})
  // A sparse, deterministic layer of embers over the cover art.
  const rng=seeded(2754)
  for(let n=0;n<42;n++){
    const dot=document.createElement('i')
    dot.style.cssText=`left:${rng()*97}%;bottom:${rng()**2*67}%;--s:${.45+rng()*.83};--t:${8+rng()*12}s;--d:-${rng()*19}s`
    $('embers').append(dot)
  }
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
// The marker of the meteor is a ring of 27 pixels, and its text stands 13 above.
const RING=13.5,ABOVE=26.5
function impactHUD(state,room){
  const {weapon,spread,view,meteor,strikes,simTime}=state
  // With something in hand or at the gun of a tank, none of the tools can be fired.
  const stowed=state.holding||state.craft?.armed
  const gun=weapon===4&&!stowed,pellets=weapon===SHOTGUN&&!stowed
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
  const spot=placeMark(guide,stowed?null:meteor?.p,view,true)
  if(spot){
    guide.classList.toggle('early',meteor.early)
    const side=spot.x>65?-1:spot.x<35?1:0
    guide.classList.toggle('left',side<0)
    guide.classList.toggle('right',side>0)
    const title=meteor.early?'Intercept':meteor.live?'Inbound':'Impact'
    const label=guide.firstElementChild
    write(label, title+'  '+Math.round(meteor.distance)+' m')
    const free=room(label,spot.x*innerWidth/100-side*RING,spot.y*innerHeight/100-ABOVE,side,state.time)
    if(label.style.visibility!==(free?'':'hidden'))label.style.visibility=free?'':'hidden'
  }
}

// The condition of what was hit. Rubble falls on things all over the city, so it
// takes a place in the picture, or a shot of the player that landed there just now.
const SIGHT=350,SPLASH=12
const inPicture=(p,view)=>p.distanceTo(view.eye)<SIGHT&&!!projectSight(p,view)
function makeContactText(){
  let latest=null,shown=null,own=false
  return ({response:r,view,strikes})=>{
    const contact=r?.contact
    if(contact!==latest){
      latest=contact
      const shot=!!contact&&strikes.some(s=>s.p.distanceTo(contact.p)<SPLASH)
      // A hit that nobody sees leaves the one that is being shown alone.
      if(!contact||shot||inPicture(contact.p,view)){shown=contact;own=shot}
    }
    if(!shown||shown.until<=r.arena.time||!own&&!inPicture(shown.p,view))return ''
    const {kind,hp,maxHp,failing}=shown
    return unitName(kind)+(hp<=0?'  /  Destroyed':failing?'  /  Losing control':'  /  '+Math.ceil(100*hp/maxHp)+'%')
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
  const reach=state.reach||tool.reach
  const close=Number.isFinite(state.targetDistance)&&state.targetDistance<=reach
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
  write(label,close?'In reach':+reach.toFixed(2)+' m reach')
  $('hit').style.opacity=clamp(impact*2,0,1)
  return impact>.07?surfaces[melee.material]||'Hit':''
}

// Hits follow each other quickly. That is told for as long as they do.
function scoreHUD(score){
  const series=score.multiplier>1
  $('series').hidden=!series
  if(series)write($('series').firstElementChild,'Series ×'+score.multiplier)
  $('series-left').style.transform=`scaleX(${clamp(score.comboTime/3.5,0,1)})`
}

function makeHUD(){
  $('stars').innerHTML=icon('star').repeat(STARS)
  $('touch').innerHTML=touchControls.map(([code,image,label])=>
    `<button class="touch-control" data-key="${code}" aria-label="${label}">${icon(image)}</button>`).join('')
  // The key right of the 9 is the 0, and it stands for the tenth tool.
  $('tools').innerHTML=TOOLS.map((tool,i)=>({...tool,key:(i+1)%10})).map(({name,key,reach,color,icon:image})=>
    `<button class="slot${reach?' sharp':''}" data-key="Digit${key}" aria-label="${name}" aria-keyshortcuts="${key}" title="${key} · ${name}" style="--power:${cssColor(color)}">
      <span class="recharge"></span><span class="key">${key}</span>${icon(image)}<span class="cool"></span>
    </button>`).join('')
  $('loadout').style.setProperty('--slots',TOOLS.length)
  const slots=[...$('tools').children]
  const trigger=$('touch').firstElementChild
  const [maskButton,rideButton]=[...$('touch').children].slice(-2)
  const vehicle=makeCraftHUD(),contactText=makeContactText(),room=makeRoom(),cards=makeCards(),haul=makeHaul(),cloak=makeCloak()
  const satchel=TOOLS.findIndex(tool=>tool.icon==='charges')
  let lastWeapon=-1, lastStars=-1, lastTrigger, lastMask=false, lastGrip='E'
  return (state,touch)=>{
    // The gamepad was picked up or put down: its buttons have other names.
    const key=state.label??keyName
    if(key('KeyE')!==lastGrip){
      lastGrip=key('KeyE')
      renameKeys(key)
    }
    cards(state.response?.arena,state.time)
    const {view,score,weapon,cooldowns,holding,slow,flying,tether,hit,height,firing,time,target,locked,craft,mask} = state
    const r=state.response, level=r?.level||0
    if(level!==lastStars){
      lastStars=level
      ;[...$('stars').children].forEach((el,i)=>el.classList.toggle('on',i<level))
      $('response').setAttribute('aria-label','Wanted level '+level+' of '+STARS)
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
    const [line,tone]=state.hidden?['Invisible','']:lineOf(r)
    write($('dispatch'),line)
    for(const kind of ['alarm','told'])$('dispatch').classList.toggle(kind,tone===kind)
    haul(r?.arena,time)
    cloak(r?.arena.cloak)
    $('fps').hidden=state.fps===null
    if(state.fps!==null)write($('fps'),(state.fps||'–')+' FPS')
    scoreHUD(score)
    write($('mode-label'),[score.mode==='sandbox'?'Free sandbox':'',view.software?'CPU':''].filter(Boolean).join(' · '))
    $('rules').hidden=!state.rules
    if(state.rules)write($('rules'),state.rules)
    const tool=TOOLS[weapon]
    if(!tool.reach||holding)$('hit').style.opacity=weapon===1||weapon===2?hit||0:0
    const bladeContact=bladeHUD(state,tool)
    impactHUD(state,room)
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
    const charges=r?.arena.charges
    slots.forEach((slot,i)=>{
      const seconds=cooldowns[i]
      if(i===satchel&&charges?.list){
        write(slot.lastElementChild,String(Math.max(0,charges.limit-charges.list.length)))
        return
      }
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
    $('barrel').hidden=weapon!==4||!!craft?.armed
    if(weapon===4)$('barrel').firstElementChild.style.transform=`scaleX(${state.heat||0})`
    const driving=vehicle(state,touch,key)
    const symbol = driving?craft.wings??'wheel':flying?'flight':'ground'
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
    const seat=!!(craft||state.near)
    if(rideButton.hidden===seat)rideButton.hidden=!seat
    const grab=target&&!craft?(touch?'Grab ':key('KeyE')+'  •  Grab ')+target:''
    const damaged=contactText(state)
    const aim=state.throwState
    const release=aim==='blocked'?'Throw blocked':aim==='pulling'?'Pulling in':touch?'Tap grab to throw':key('KeyE')+'  •  Throw clear'
    $('prompt').classList.toggle('blocked',aim==='blocked')
    $('prompt').classList.toggle('contact',!!bladeContact&&!damaged)
    write($('prompt'),holding?release:damaged||bladeContact||grab)
    $('capture-hint').hidden=!(state.edgeAim&&!touch&&!locked)
  }
}

// The key H lies right above N, the mask, and whoever slips has to find back.
const BARE='Display off. Press H to bring it back',BARE_SHOWN=5000

export function createUI(actions,compatibility=false){
  menus()
  const touch=window.matchMedia('(pointer:coarse)')
  const settings=restore(load(prefsKey))
  // Avoid opening a sound device automatically on graphics-less machines.
  // The speaker control can still opt into audio for the current session.
  if(compatibility)settings.muted=true
  const drawHUD=makeHUD()
  let score, career, stakes, practising=false
  const panel=$('panel')
  const sfx=kind=>actions.sound(kind)
  const board=makeConsole(sfx),news=makeNews()
  // A text answers a key and stands at once, for `time` milliseconds. Anything else is a
  // hint of guide.js and waits for its turn.
  const notify=(message,time)=>message.text?news.add(message):news.answer(message,time)
  // The browser prepares the HUD at its first display. Show it unseen.
  function practise(on){
    practising=on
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
    write($('music-value'),settings.music?`${Math.round(settings.music*100)}%`:'Off')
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
  // What is safe and what is not. A page of the console can change that while the game
  // stands still.
  function renderStakes(){
    const [where,safe,open]=pauseLines(score,...stakes)
    write($('pause-mode'),where)
    tell($('run-safe'),safe)
    tell($('run-haul'),open)
    write($('pause-list').querySelector('[data-command="window"]').querySelector('span'),windowName(score))
  }
  // The line about the next run, and the places where it may begin.
  function renderTitle(){
    write($('last-run'),titleLine(career))
    offerStarts($('start-row'),$('start-at'),career,settings)
  }
  const renders={menu:renderTitle,pause:renderStakes}
  $('console').addEventListener('close',()=>renders[document.body.dataset.screen]?.())
  // The title page knows from the career how the last run went and where the next one may
  // begin. `haul` is what can be lost in this one, `tour` the number of its city, and
  // `result` what the last page shows.
  function show(screen,current,{haul,tour,result,career:known}={}){
    // Another city: whatever was still to be told about the last one is over.
    if(current&&current!==score)news.clear()
    if(current)score=current
    if(known)career=known
    if(panel.open)panel.close()
    board.hide()
    news.answer('')
    document.body.dataset.screen=screen
    for(const id of ['menu','loading','pause','end'])$(id).hidden=screen!==id
    $('hud').hidden=screen!=='playing'
    $('utilities').hidden=!['menu','pause','end'].includes(screen)
    $('footer').hidden=screen!=='menu'
    if(screen==='playing'){
      if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
      return
    }
    stakes=[haul,tour]
    renders[screen]?.()
    if(screen==='end')resultPage($('end'),result)
  }
  function update(state){
    score=state.score
    if(state.cleanView){
      if(!$('hud').hidden){
        $('hud').hidden=true
        news.clear()
        notify(BARE,BARE_SHOWN)
      }
      // Nothing else is told over a picture without a display.
      if(news.answering!==BARE)news.answer('')
      return
    }
    if($('hud').hidden){
      $('hud').hidden=false
      if(news.answering===BARE)news.answer('')
    }
    if(!practising)news.step(state,touch.matches,state.label??keyName)
    drawHUD(state,touch.matches)
  }

  function command(name){
    switch(name){
      case 'controls': showPanel('Controls',controlsPage(touch.matches,icon,touchControls));break
      case 'settings': showPanel('Settings',settingsPage(settings,compatibility));values();break
      case 'free':case 'sandbox':actions.start(name);break
      case 'pause':actions.pause();break
      case 'resume':actions.resume();break
      case 'restart':actions.restart();break
      case 'next':actions.next();break
      case 'menu':actions.menu();break
      case 'career':actions.page?.(name);break
      // In the free sandbox the window begins with its switches.
      case 'window':actions.page?.(score?.mode==='sandbox'?'sandbox':'map');break
    }
  }
  // One step with a gamepad, on whatever menu is open: up, down, left, right,
  // press, back, and next or previous for the tabs of the console.
  function navigate(way){
    const screen=document.body.dataset.screen
    if(board.open)return board.navigate(way)
    if(way==='back'){
      if(panel.open)panel.close()
      else if(screen==='pause')actions.resume()
      return
    }
    const root=panel.open?panel:['menu','pause','end'].includes(screen)?$(screen):null
    if(root&&steer(root,way)&&way!=='press')sfx('hover')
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
  $('start-at').onchange=event=>{
    settings.start=event.target.value
    change()
  }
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
  document.addEventListener('pointermove',()=>showFocus(false),{passive:true})
  const arrows={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}
  // The console takes the keys that it knows and leaves the rest to the browser.
  function consoleKey(event){
    const plain=!event.ctrlKey&&!event.altKey&&!event.metaKey,way=arrows[event.key]
    const slides=event.target?.type==='range'&&(way==='left'||way==='right')
    event.stopImmediatePropagation()
    if(event.key==='Escape')event.repeat||board.navigate('back')
    else if(way&&plain&&!slides)board.navigate(way)
    else if(!plain||event.repeat||!board.key(event.code))return
    event.preventDefault()
  }
  window.addEventListener('keydown',event=>{
    if(document.body.dataset.screen!=='playing'&&(['Tab','Enter',' '].includes(event.key)||arrows[event.key]))showFocus(true)
    if(board.open)return consoleKey(event)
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
    // Tab opens the window as it does in the city. So do its old letters, which no text names.
    const plain=!event.repeat&&!event.shiftKey&&!event.ctrlKey&&!event.altKey&&!event.metaKey
    const page=plain&&screen!=='end'&&pageOf(event.code)
    if(page||plain&&screen==='pause'&&event.code==='Tab'){
      event.preventDefault()
      event.stopImmediatePropagation()
      page?actions.page?.(page):command('window')
    }else if(arrows[event.key]){
      event.preventDefault()
      navigate(arrows[event.key])
    }else if(event.key==='Enter' && !(document.activeElement instanceof HTMLButtonElement) && !event.repeat){
      event.preventDefault()
      $(screen).querySelector('button.choice').click()
    }
  },true)
  renderSound()
  renderFullscreen()
  show('menu')
  // Simple graphics only know daylight and a darker palette for night and storm.
  const offered=()=>compatibility?choices.filter(l=>l.id==='day'||l.id===AUTO||l.night):choices
  function setLook(id){
    const chosen=offered().find(l=>l.id===id)??looks[0]
    settings.look=chosen.id
    change()
    notify(chosen.name)
  }
  // The light of a run changes by itself.
  function cycleLighting(){
    if(score?.mode!=='sandbox')return
    const list=offered()
    setLook(list[(list.findIndex(l=>l.id===settings.look)+1)%list.length].id)
  }
  // A key that turns a switch of the settings.
  function toggle(name){
    settings[name]=!settings[name]
    change()
  }
  return {settings, show, update, notify, progress, practise, error, cycleLighting, setLook, toggle, navigate, banner:news.add,
    openPage:(id,context)=>board.show(id,context),
    useCompatibility(){compatibility=true}}
}
