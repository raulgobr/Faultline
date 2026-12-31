import {missionsTab} from './console-missions.js'
import {upgradesTab} from './console-upgrades.js'
import {sandboxTab} from './console-sandbox.js'
import {icon} from './hud-icons.js'
import {focusOn,reachable,showFocus,steer} from './hud-focus.js'

// The console: pages with tabs over the pause screen, opened by O, I and U.
//
// A tab is {id,title,key,render(root,context)} in a file of its own. render() fills
// the empty `root` each time the tab is opened. `context` holds
//   arena, player   null on the title page, where no city is running
//   career, ui
//   close()         leaves the console and goes on playing
//   restart()       leaves this city for a new one
//   play(then)      the same, but starts a new city first when none is running.
//                   Then calls then(arena,player)
//   refresh()       renders the tab again, for example after a purchase. The focus
//                   stays on the element with the same data-id, else on the same place
//
// What a tab is made of. All of it works with mouse, touch, arrow keys and gamepad,
// as long as whatever can be chosen is a button, an input or a select:
//   .tab-grid    cards side by side, as many as there is room for
//   .tab-card    one thing on offer: h4 or strong, p, and a .tab-row at its foot. Add `on` for
//                what is running or bought, `done` when finished, `locked` when not to be had
//   .tab-row     a line: words on the left, the control at the right end
//   .tab-switch  several choices, of which one holds: <div class="tab-switch" role="group"> with
//                <button aria-pressed="true|false">. Or on and off: <input type="checkbox" class="tab-switch">
//   .tab-button  a button that does something. `primary` for the one that matters most
//   .tab-note    a remark in small print. `warn` when it is bad news
//   .medal       <span class="medal" data-medal="none|bronze|silver|gold">Gold</span>. The word is for
//                screen readers, everybody else sees a letter
//   .tab-pips    levels: <span class="tab-pips"><i class="on"></i><i></i></span>
//   h3           a heading between groups
// `sampleTab` below uses every one of them. To see it, and a tab as it is:
//   node tools/hud/run.mjs --out=<folder> --state=console,console-missions,console-upgrades,console-sandbox
export const sampleTab={id:'sample',title:'Sample',key:'',
  render(root,{close,refresh}){
    root.innerHTML=`
      <h3>Cards</h3>
      <div class="tab-grid">
        <article class="tab-card on"><h4>Harbor lights</h4><p>Sink three boats before the clock runs out.</p>
          <div class="tab-row"><span class="medal" data-medal="gold" title="Gold">Gold</span><span>Best <b>12,400</b></span>
            <button class="tab-button primary" data-id="start">Start</button></div></article>
        <article class="tab-card"><h4>Thicker plates</h4><p>Your armor takes a fifth more.</p>
          <div class="tab-row"><span class="tab-pips" title="Level 2 of 4"><i class="on"></i><i class="on"></i><i></i><i></i></span>
            <button class="tab-button" data-id="buy">4,000 points</button></div></article>
        <article class="tab-card locked"><h4>Night shift</h4><p>Win a silver medal first.</p>
          <div class="tab-row"><span class="medal" data-medal="none">No medal</span><button class="tab-button" disabled>Locked</button></div></article>
      </div>
      <h3>Switches</h3>
      <div class="tab-row"><span>Stars</span><div class="tab-switch" role="group" aria-label="Stars">
        ${['Normal',0,1,2,3,4,5,6,7].map((s,i)=>`<button aria-pressed="${!i}">${s}</button>`).join('')}</div></div>
      <label class="tab-row"><span>Disasters</span><input type="checkbox" class="tab-switch" checked></label>
      <p class="tab-note">All of this lasts until the end of the run.</p>`
    root.querySelector('[data-id="start"]').onclick=close
    root.querySelector('[data-id="buy"]').onclick=refresh
  }
}

const tabs=[missionsTab,upgradesTab,sandboxTab]
// Its switches belong to a city that is there.
const needsCity=new Set([sandboxTab.id])
const $=id=>document.getElementById(id)
const fmt=new Intl.NumberFormat('en-US')
export const pageOf=code=>tabs.find(tab=>code==='Key'+tab.key)?.id

export function makeConsole(sound){
  const frame=$('console'),body=$('console-body'),bar=$('console-tabs')
  let shown=null,given=null,goOn=null,offered=[]
  bar.innerHTML=tabs.map(({id,title,key})=>`<button role="tab" id="tab-${id}" data-page="${id}" aria-controls="console-body">
    ${icon(id)}<span>${title}</span><kbd>${key}</kbd></button>`).join('')
  const buttons=[...bar.children]

  function draw(){
    const {career}=given
    $('console-points').hidden=!career
    if(career)$('console-points').innerHTML=`<b>${fmt.format(career.points)}</b> points`
    body.textContent=''
    shown.render(body,given)
  }
  function choose(id){
    shown=offered.find(tab=>tab.id===id)??offered[0]
    offered.forEach(tab=>{
      const node=buttons[tabs.indexOf(tab)]
      node.setAttribute('aria-selected',String(tab===shown))
    })
    body.setAttribute('aria-labelledby','tab-'+shown.id)
    draw()
    body.scrollTop=0
    focusFirst()
  }
  // The words of a tab begin with its first button, not with the tabs themselves.
  function focusFirst(){
    const first=reachable(body)[0]??buttons[tabs.indexOf(shown)]
    const steering=document.body.classList.contains('steering')
    first.focus({preventScroll:true})
    showFocus(steering)
  }
  function refresh(){
    const before=document.activeElement,id=before?.dataset?.id,at=reachable(body).indexOf(before)
    draw()
    const list=reachable(body)
    const same=id&&list.find(node=>node.dataset.id===id)||(at>=0?list[Math.min(at,list.length-1)]:null)
    same?.focus({preventScroll:true})
  }
  function hide(){
    if(!shown)return
    shown=null
    body.textContent=''
    if(frame.open)frame.close()
  }
  // On with the game, or back to the title page when there is none.
  function leave(){
    hide()
    goOn()
  }
  // One step back: to the menu that led here, or into the game.
  function back(){
    given.menu?hide():leave()
  }
  function turn(step){
    const now=offered.indexOf(shown)
    choose(offered[(now+step+offered.length)%offered.length].id)
  }

  bar.addEventListener('click',event=>{
    const id=event.target.closest('[data-page]')?.dataset.page
    if(!id)return
    sound('click')
    if(id!==shown.id)choose(id)
  })
  body.addEventListener('click',event=>{if(event.target.closest('button,input'))sound('click')})
  $('console-close').onclick=()=>{sound('click');back()}
  frame.addEventListener('cancel',event=>event.preventDefault())
  // A browser may close it on its own, for example with the gesture to go back. The
  // word of it comes a little late, when the console may be open again.
  frame.addEventListener('close',()=>{if(shown&&!frame.open)back()})

  return {
    get open(){return !!shown},
    show(id,context){
      goOn=context.close
      given={...context,close:leave,refresh,play(then){
        if(context.play){hide();context.play(then)}
        else{leave();then?.(context.arena,context.player)}
      }}
      offered=tabs.filter(tab=>context.arena||!needsCity.has(tab.id))
      tabs.forEach((tab,i)=>{buttons[i].hidden=!offered.includes(tab)})
      $('console-back').textContent=context.menu?'Back to the menu':'Back to the game'
      if(!frame.open)frame.showModal()
      choose(id)
    },
    hide,
    // Arrow keys and gamepad: up, down, left, right, press, back, and next or
    // previous for the tabs.
    navigate(way){
      if(way==='back')return back()
      if(way==='next'||way==='previous')return turn(way==='next'?1:-1)
      const onBar=buttons.includes(document.activeElement)
      if(onBar&&(way==='left'||way==='right')){
        turn(way==='right'?1:-1)
        return focusOn(buttons[tabs.indexOf(shown)])
      }
      if(steer(frame,way)&&way!=='press')sound('hover')
    },
    // The key of the open tab leaves, the key of another one turns the page.
    key(code){
      const id=pageOf(code)
      if(!id||!offered.some(tab=>tab.id===id))return false
      if(id===shown.id)leave()
      else choose(id)
      return true
    }
  }
}
