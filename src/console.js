import {giftsTab} from './console-gifts.js'
import {missionsTab} from './console-missions.js'
import {upgradesTab} from './console-upgrades.js'
import {sandboxTab} from './console-sandbox.js'
import {recordsTab,statsTab} from './stats.js'
import {focusOn,reachable,showFocus,steer} from './hud-focus.js'
import {fillHead,isOffered,pageBeside,pageNamed,pageOf} from './window-tabs.js'

// Three pages of the window over the game: Career, Statistics and, in the free sandbox,
// Sandbox. The fourth is the map, see window-tabs.js. The city stands still meanwhile.
//
// A page shows one or more parts, each {id,title,render(root,context)} in a file of its own.
// render() fills the empty `root` each time the page is opened. `context` holds
//   arena, player   null on the title page, where no city is running
//   career, ui
//   close()         leaves the window and goes on playing
//   restart()       leaves this city for a new one
//   play(then)      the same, but starts a new city first when none is running.
//                   Then calls then(arena,player)
//   refresh()       renders the page again, for example after a purchase. The focus
//                   stays on the element with the same data-id, else on the same place
// and for the console itself
//   menu            whether a menu led here, which comes back when the window closes
//   turn(page)      shows another page of the window, which may be the map
//
// What a part is made of. All of it works with mouse, touch, arrow keys and gamepad,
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
//   .tab-numbers a list of words with a number each: <dl class="tab-numbers"><div><dt>Floors</dt><dd>12</dd></div></dl>
//   h3           a heading between groups
// `sampleTab` below uses most of them. To see it, and a page as it is:
//   node tools/hud/run.mjs --out=<folder> --state=page-map,page-career,page-statistics,page-sandbox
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

const pages={career:[upgradesTab,missionsTab,recordsTab,giftsTab],statistics:[statsTab],sandbox:[sandboxTab]}
const $=id=>document.getElementById(id)
const heading=text=>Object.assign(document.createElement('h2'),{textContent:text})
export {pageOf}

export function makeConsole(sound){
  const frame=$('console'),body=$('console-body'),head=frame.querySelector('.window-head')
  const tabs=[...head.querySelectorAll('[data-page]')],tabOf=id=>tabs.find(tab=>tab.dataset.page===id)
  let shown='',given=null,goOn=null,parts=[]

  // A part that listens to the career sees that its box is empty, and stops.
  function clear(){
    for(const [,box] of parts)box.textContent=''
    parts=[]
    body.textContent=''
  }
  // Every part has a box of its own, which stays while the page is open.
  function build(){
    clear()
    parts=pages[shown].map(part=>{
      const box=document.createElement('div')
      box.className='tab-part'
      box.dataset.part=part.id
      if(pages[shown].length>1)body.append(heading(part.title))
      body.append(box)
      return [part,box]
    })
  }
  function draw(){
    fillHead(head,shown,given.arena,given.career)
    for(const [part,box] of parts){
      box.textContent=''
      part.render(box,given)
    }
  }
  function choose(id){
    shown=id
    body.setAttribute('aria-labelledby','tab-'+id)
    build()
    draw()
    body.scrollTop=0
    focusFirst()
  }
  // The words of a page begin with its first button, not with the tabs themselves.
  function focusFirst(){
    const first=reachable(body)[0]??tabOf(shown)
    const steering=document.body.classList.contains('steering')
    first.focus({preventScroll:true})
    showFocus(steering)
  }
  function refresh(){
    if(!shown)return
    const before=document.activeElement,id=before?.dataset?.id,at=reachable(body).indexOf(before),{scrollTop}=body
    draw()
    body.scrollTop=scrollTop
    const list=reachable(body)
    const same=id&&list.find(node=>node.dataset.id===id)||(at>=0?list[Math.min(at,list.length-1)]:null)
    same?.focus({preventScroll:true})
  }
  function hide(){
    if(!shown)return
    shown=''
    clear()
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
  // The map is not in this dialog. Whoever opened the window knows how to get there.
  function turn(id){
    if(id===shown)return
    if(given.turn)given.turn(id)
    else if(pages[id])choose(id)
  }

  for(const tab of tabs)tab.onclick=()=>turn(tab.dataset.page)
  body.addEventListener('click',event=>{if(event.target.closest('button,input'))sound('click')})
  $('console-close').onclick=()=>back()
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
      const page=pageNamed(id)
      if(!frame.open)frame.showModal()
      choose(pages[page]&&isOffered(page,context.arena)?page:'career')
    },
    hide,
    // Arrow keys and gamepad: up, down, left, right, press, back, and next or
    // previous for the pages.
    navigate(way){
      if(way==='back')return back()
      const onBar=tabs.includes(document.activeElement),step={next:1,previous:-1,...onBar&&{right:1,left:-1}}[way]
      if(step){
        turn(pageBeside(head,shown,step))
        if(shown&&onBar)focusOn(tabOf(shown))
        return
      }
      if(steer(frame,way)&&way!=='press')sound('hover')
    },
    // Tab leaves, and so does the key of the open page. That of another one turns to it.
    // Returns false for keys that mean nothing here.
    key(code,held=false){
      const id=code==='Tab'?shown:pageOf(code)
      if(!id||!isOffered(id,given.arena))return false
      if(held)return true
      id===shown?back():turn(id)
      return true
    }
  }
}
