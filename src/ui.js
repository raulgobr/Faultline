import {AUTO,choices,looks} from './game/looks.js'
import { seeded } from './game/common.js'
import {defaults,prefsKey,qualities,ranges,restore} from './game/settings.js'
import {DIFFICULTIES,difficultyOf} from './game/difficulty.js'
import {controlsPage} from './help.js'
import {makeHUD,touchControls} from './hud.js'
import {icon} from './hud-icons.js'
import {makeConsole,pageOf} from './console.js'
import {makeNews} from './hud-news.js'
import {pauseLines,titleLine} from './hud-haul.js'
import {keyName} from './hud-keys.js'
import {showFocus,steer} from './hud-focus.js'

const $ = id => document.getElementById(id)
const write = (node,text) => { if(node.textContent!==text) node.textContent=text }
// A line without words takes no room.
const tell = (node,text) => { node.hidden=!text; if(text)write(node,text) }
const fmt = new Intl.NumberFormat('en-US')

const bestKey = 'faultline.rush.v1'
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
// The pages of the console, side by side to save height.
const pages=[['Missions','missions','O'],['Upgrades','upgrades','I'],['Sandbox','sandbox','U']]
const pageRow=list=>`<div class="choice-row">${list.map(([label,id,key])=>
  `<button class="choice" data-command="${id}">${icon(id)}<span>${label}</span><kbd>${key}</kbd></button>`).join('')}</div>`
function menus() {
  const options = button('Controls','controls','controls') + button('Settings','settings','settings')
  const home = button('Main menu','exit','menu')
  $('main-list').innerHTML = button('Play sandbox','play','free',true) + button('Time attack','timer','rush') + pageRow(pages.slice(0,2)) + options
  $('pause-list').innerHTML = button('Resume','play','resume',true) + pageRow(pages) + button('Restart','retry','restart') + options + home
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

function settingsPage(prefs,compatibility){
  // A preference that another part of the game brings along has its line once it is there.
  const range=(key,title) => !(key in defaults)?'':`<label class="setting">${title}
    <input type="range" min="${ranges[key][0]}" max="${ranges[key][1]}" step="${ranges[key][2]}" name="${key}" value="${prefs[key]}">
    <output id="${key}-value"></output></label>`
  const choice=(key,title,list,hint) => `<label class="setting">${title}
    <select aria-label="${title}" name="${key}"${hint?` aria-describedby="${hint}"`:''}>${list.map(([id,name])=>
      `<option value="${id}"${prefs[key]===id?' selected':''}>${name}</option>`).join('')}
    </select></label>`
  const toggle=(key,title)=>!(key in defaults)?'':`<label class="setting">${title}
    <input type="checkbox" class="switch" name="${key}"${prefs[key]?' checked':''}></label>`
  return `
    <h3>Pursuit</h3>
    ${choice('difficulty','Difficulty',Object.entries(DIFFICULTIES).map(([id,{label}])=>[id,label]),'difficulty-limits')}
    <p class="tip" id="difficulty-limits" role="status">At six stars, up to <b id="patrol-limit"></b>, <b id="tank-limit"></b> and <b id="fighter-limit"></b> can pursue you at once.</p>
    <h3>Sound</h3>
    ${range('volume','Master volume')}
    ${range('music','Music')}
    ${toggle('muted','Mute audio')}
    <h3>Camera</h3>
    ${range('sensitivity','Look sensitivity')}
    ${range('fov','Field of view')}
    ${toggle('vibration','Gamepad vibration')}
    <h3>Graphics</h3>
    ${compatibility?'<p class="tip">Simple graphics use Low detail. Enable WebGL 2 for lighting and quality options.</p>':
    `${choice('look','Lighting',choices.map(({id,name})=>[id,name]))}
    ${choice('quality','Quality',qualities)}
    ${range('scale','Render scale')}
    ${toggle('sharpen','Sharpen image')}
    <p class="tip">Auto lowers the resolution first and effects second to hold 60 FPS. During play, press G to switch lighting and J to show frame times.</p>`}
    ${toggle('fps','Show FPS')}
    ${toggle('targets','Mark enemies')}
    <button id="defaults"  class="link">Restore defaults</button>`
}

// Whoever has hidden the screen by mistake has to find back.
const BARE='Screen hidden. Shift + K brings it back',BARE_SHOWN=5000

export function createUI(actions,compatibility=false){
  menus()
  const touch=window.matchMedia('(pointer:coarse)')
  const settings=restore(load(prefsKey))
  // Avoid opening a sound device automatically on graphics-less machines.
  // The speaker control can still opt into audio for the current session.
  if(compatibility)settings.muted=true
  const drawHUD=makeHUD()
  let score, latest, stakes, practising=false
  let best=load(bestKey)||0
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
    const {patrol,tank,fighter}=difficultyOf(settings.difficulty)
    write($('patrol-limit'),`${patrol} police cars`)
    write($('tank-limit'),`${tank} tanks`)
    write($('fighter-limit'),`${fighter} F-16s`)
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
  // stands still, for example with the switch for the stars.
  function renderStakes(){
    const [safe,open]=pauseLines(score,stakes)
    tell($('run-safe'),safe)
    tell($('run-haul'),open)
  }
  $('console').addEventListener('close',renderStakes)
  // `haul` is what can be lost in this run, and `last` how the one before it went.
  function show(screen,current,{haul,last}={}){
    // Another city: whatever was still to be told about the last one is over.
    if(current&&current!==score)news.clear()
    if(current)score=current
    if(last)latest=last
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
    if(screen==='menu')write($('last-run'),titleLine(latest))
    if(screen==='pause'){
      write($('pause-mode'),score?.mode==='rush'?'Time attack':'Sandbox')
      stakes=haul
      renderStakes()
    }
    if(screen==='end' && score){
      // Switches of the sandbox can make a run easier. That is no record.
      const record=score.total>best&&!score.eased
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
    drawHUD(state,touch.matches,news.standing)
  }

  function command(name){
    switch(name){
      case 'controls': showPanel('Controls',controlsPage(touch.matches,icon,touchControls));break
      case 'settings': showPanel('Settings',settingsPage(settings,compatibility));values();break
      case 'free':case 'rush':actions.start(name);break
      case 'pause':actions.pause();break
      case 'resume':actions.resume();break
      case 'restart':actions.restart();break
      case 'menu':actions.menu();break
      case 'missions':case 'upgrades':case 'sandbox':actions.page?.(name);break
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
    const page=pageOf(event.code)
    if(page&&!event.repeat&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&$(screen).querySelector('[data-command="'+page+'"]')){
      event.preventDefault()
      event.stopImmediatePropagation()
      command(page)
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
  function cycleLighting(){
    const list=offered()
    setLook(list[(list.findIndex(l=>l.id===settings.look)+1)%list.length].id)
  }
  return {settings, show, update, notify, progress, practise, error, cycleLighting, setLook, navigate, banner:news.add,
    openPage:(id,context)=>board.show(id,context),
    useCompatibility(){compatibility=true}}
}
