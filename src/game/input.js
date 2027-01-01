import {clamp} from './common.js'
import {OLD} from './input-names.js'

// Everything that the game listens to. With the left button (`Fire`), the right one
// (`Second`) and the wheel of the mouse that makes 24 inputs, and help.js names them all.
export const KEYS=['Escape','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Tab','KeyW','KeyA','KeyS','KeyD',
  'KeyE','KeyT','KeyF','KeyK','ShiftLeft','ShiftRight','KeyX','KeyC','Space']
const gameKeys=new Set([...KEYS,...Object.keys(OLD)])
export class Input {
  constructor(canvas,actions){
    this.canvas=canvas
    this.actions=actions
    this.keys=new Set()
    // What the gamepad holds down, and whether it was the last to move, see gamepad.js.
    this.padKeys=new Set()
    this.padded=false
    this.pointers=new Map()
    this.stick=document.getElementById('stick')
    this.thumb=document.getElementById('stick-thumb')
    this.hadLock=false
    this.active=false
    this.reset()

    document.addEventListener('fullscreenchange',()=>this.protectMovement())
    window.addEventListener('keydown',e=>{
      if(this.active && e.code==='KeyW' && (e.ctrlKey||e.metaKey)){
        e.preventDefault()
        if(!e.repeat)this.press('KeyW')
        return
      }
      if(e.code==='PrintScreen' || e.metaKey)this.captureUntil=performance.now()+2400
      if(e.code==='Tab')return this.tab(e)
      if(!this.active||e.defaultPrevented||!gameKeys.has(e.code)||e.altKey||e.metaKey)return
      if(e.code==='Escape'||e.code==='KeyP'){
        if(!e.repeat)this.actions.pause()
        return
      }
      e.preventDefault()
      if(e.code==='KeyL'){
        if(!e.repeat)this.lock()
        return
      }
      if(!e.repeat)this.press(e.code)
    })
    window.addEventListener('keyup',e=>this.release(e.code,this.keys))
    // Taking a screenshot often transfers focus to an OS overlay and
    // temporarily drops pointer lock. Stop input without covering the view.
    window.addEventListener('blur',()=>{
      this.blurred=true
      this.hadLock=false
      if(this.active)this.reset()
    })
    window.addEventListener('focus',()=>{
      this.blurred=false
      this.hadLock=this.locked
      this.cursor=null
      this.skipDelta=this.locked
      this.captureUntil=Math.max(this.captureUntil||0,performance.now()+350)
    })
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&this.active)this.actions.pause()
    })
    document.addEventListener('pointerlockchange',()=>{
      const had=this.hadLock
      this.hadLock=this.pointerMode()
      if(this.locked&&!this.requested)this.unlock()
      if(had&&!this.locked&&this.active){
        this.reset()
        this.pauseTimer=setTimeout(()=>{
          if(!this.active||this.locked||this.blurred||!document.hasFocus())return
          if(performance.now()<(this.captureUntil||0))return
          this.actions.pause()
        },180)
      }
    })
    // Relative motion is reliable with capture. Without it, use ordinary
    // cursor travel on the game surface, even with no mouse button pressed.
    document.addEventListener('mousemove',e=>{
      if(!this.active||this.blurred)return
      if(this.pointerMode()){
        if(this.skipDelta){this.skipDelta=false;return}
        this.aim(e.movementX,e.movementY)
      }else if(e.target!==this.canvas||e.buttons||e.sourceCapabilities?.firesTouchEvents){
        this.cursor=null
      }else{
        const x=e.clientX,y=e.clientY
        this.checkEdge(x,y)
        if(this.cursor)this.aim(x-this.cursor.x,y-this.cursor.y)
        this.cursor={x,y}
      }
    })
    this.bindCanvas(canvas)
    document.addEventListener('pointerdown',e=>this.down(e))
    document.addEventListener('pointermove',e=>this.move(e))
    document.addEventListener('pointerup',e=>this.up(e))
    document.addEventListener('pointercancel',e=>this.up(e,true))
    // Pointer events only report the first mouse button and last release.
    // These two listeners also handle chords while the pointer is locked.
    document.addEventListener('mousedown',e=>{
      if(!this.active||!this.locked)return
      if(e.button===0)this.press('Fire')
      if(e.button===2)this.press('Second')
    })
    document.addEventListener('mouseup',e=>{
      if(e.button===0)this.release('Fire',this.keys)
      if(e.button===2)this.release('Second',this.keys)
    })
  }
  // While the game runs Tab never moves the frame around the buttons of the page. That goes
  // for the whole press, also once it has opened the window. With Ctrl it is the browser's.
  tab(e){
    if(!e.repeat)this.tabbed=this.active&&!e.defaultPrevented
    if(!this.tabbed)return
    e.preventDefault()
    if(!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)this.press('Tab')
  }
  bindCanvas(canvas){
    if(this.canvas!==canvas){
      this.unlock()
      this.reset()
      this.canvas=canvas
      if(this.active)canvas.focus({preventScroll:true})
    }
    canvas.addEventListener('mouseleave',e=>{
      this.cursor=null
      if(this.active&&!this.locked&&!e.sourceCapabilities?.firesTouchEvents)this.checkEdge(e.clientX,e.clientY)
    })
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('wheel',e=>{
      if(!this.active)return
      e.preventDefault()
      if(e.deltaY)this.actions.cycle(Math.sign(e.deltaY))
    },{passive:false})
  }
  reset(){
    clearTimeout(this.pauseTimer)
    this.cursor=null
    this.atEdge=false
    this.skipDelta=this.relative=this.locked
    this.keys.clear()
    this.padKeys.clear()
    this.pointers.clear()
    this.stick.hidden=true
    this.stickX=this.stickY=this.lookX=this.lookY=0
    this.tap=false
  }
  // Browsers can drop lock on focus changes or deliver change/error events
  // out of order. Always read the current owner, including during loading.
  get locked(){return document.pointerLockElement===this.canvas}
  get edgeAim(){return this.atEdge&&this.active&&!this.blurred&&!this.locked&&!this.padded}
  checkEdge(x,y){
    // The full-screen canvas is measured in CSS pixels. Hysteresis keeps
    // the prompt stable while the user is turning beside a screen edge.
    const gap=Math.min(x,y,innerWidth-x,innerHeight-y)
    this.atEdge=gap<=(this.atEdge?34:16)
  }
  pointerMode(){
    const locked=this.locked
    if(locked!==this.relative){
      // Some browsers deliver the first relative sample before notifying
      // us of the lock. Ignore its warp exactly once in either event order.
      this.relative=this.skipDelta=locked
      this.cursor=null
      this.atEdge=false
      for(const p of this.pointers.values())if(p.mouse)p.rebase=true
    }
    return locked
  }
  lock(){
    clearTimeout(this.pauseTimer)
    // The browser would write across the picture how to get the mouse back. The
    // first click takes it.
    if(this.padded)return
    this.requested=true
    if(this.locked||!this.canvas.requestPointerLock||matchMedia('(pointer:coarse)').matches)return
    try {
      const result=this.canvas.requestPointerLock()
      // The unlocked cursor path stays live if this browser declines.
      result?.catch(()=>{})
    }catch{}
  }
  unlock(){
    this.requested=false
    if(document.pointerLockElement===this.canvas)document.exitPointerLock()
    this.hadLock=false
  }
  protectMovement(){
    // Only capture W, and only while playing in user-selected fullscreen.
    // Escape and all other system shortcuts retain their normal behavior.
    const keyboard=navigator.keyboard
    if(!keyboard?.lock)return
    if(!this.active||!document.fullscreenElement){
      if(this.wLock)keyboard.unlock()
      this.wLock=false
      return
    }
    this.wLock=true
    try {keyboard.lock(['KeyW']).catch(()=>{this.wLock=false})}
    catch {this.wLock=false}
  }
  enable(){
    this.reset()
    this.active=true
    this.blurred=false
    this.hadLock=this.locked
    this.protectMovement()
    this.canvas.focus({preventScroll:true})
  }
  disable(){
    this.active=false
    this.protectMovement()
    this.unlock()
    this.reset()
  }
  press(code,keys=this.keys){
    if(keys.has(code))return
    keys.add(code)
    if(code==='Fire'||code==='Enter')this.tap=true
    return this.actions.action(code)
  }
  // Without `keys` nobody holds it any more.
  release(code,keys){
    if(keys)return keys.delete(code)
    this.keys.delete(code)
    this.padKeys.delete(code)
  }
  held(code){return this.keys.has(code)||this.padKeys.has(code)}
  // The left stick of a gamepad, down and right are positive.
  steer(x,y){this.stickX=x;this.stickY=y}
  consumeFire(){
    const fire=this.held('Fire')||this.held('Enter')||this.tap
    this.tap=false
    return fire
  }
  aim(dx,dy,scale=1){
    if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>2000||Math.abs(dy)>2000)return
    this.lookX+=dx*scale
    this.lookY+=dy*scale
  }
  down(e) {
    if(!this.active)return
    const button=e.target.closest('[data-key]')
    const mouse=e.pointerType==='mouse'
    if(!button && e.target!==this.canvas)return
    if(mouse&&this.pointerMode())return
    if(!mouse)this.atEdge=false
    // Do not suppress compatibility mousemove while lock is being granted.
    if(!mouse||button)e.preventDefault()
    const {pointerId:id, clientX:x,clientY:y}=e
    const p={x,y,px:x,py:y,mouse}
    if(button){
      p.code=button.dataset.key
      this.press(p.code)
    }else if(mouse){
      this.blurred=false
      this.cursor=null
      if(e.button===0||e.button===2)this.lock()
      if(e.button===2){
        p.code='Second'
        this.press(p.code)
      }else if(e.button===0){
        p.code='Fire'
        this.press('Fire')
      }else return
    }else if(x<innerWidth*.44){
      p.stick=true
      this.stick.hidden=false
      this.stick.style.left=x+'px'
      this.stick.style.top=y+'px'
      this.thumb.style.transform='translate(0px,0px)'
    }
    if(!this.active)return
    this.pointers.set(id,p)
    if(!mouse)try{e.target.setPointerCapture(id)}catch{}
  }
  move(e){
    if(!this.active)return
    const p=this.pointers.get(e.pointerId)
    if(!p)return
    const x=e.clientX,y=e.clientY
    if(p.mouse){
      if(this.pointerMode()||e.target!==this.canvas){
        p.rebase=true
        return
      }
      this.checkEdge(x,y)
      if(p.rebase){p.rebase=false;p.px=x;p.py=y;return}
    }
    if(p.stick) {
      const dx=x-p.x,dy=y-p.y
      const d=Math.hypot(dx,dy)
      // Resting fingertips can wander a few pixels. Preserve direction
      // outside a circular neutral area and full speed at the 42 px rim.
      const scale=d<=7?0:Math.min(1,(d-7)/35)/d
      this.stickX=scale?dx*scale:0;this.stickY=scale?dy*scale:0
      this.thumb.style.transform='translate('+this.stickX*37+'px,'+this.stickY*37+'px)'
    }else if(!p.code||p.code==='Fire'||p.mouse) {
      this.aim(x-p.px,y-p.py,p.mouse?1:clamp(1250/innerHeight,1.52,3.8))
    }
    p.px=x;p.py=y
  }
  up(e){
    const p=this.pointers.get(e.pointerId)
    if(!p)return
    this.pointers.delete(e.pointerId)
    if(p.code)this.release(p.code)
    if(p.stick){
      this.stickX=this.stickY=0
      this.stick.hidden=true
    }
  }
}

