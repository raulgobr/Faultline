import {clamp} from './common.js'
import {padName,showDevice} from './input-names.js'
export {inputLabel} from './input-names.js'

// A gamepad beside mouse and keyboard. Its buttons press the same keys as the
// keyboard, so the game never knows what the player holds in his hands. Whoever
// moved last is the active device: prompts name its buttons, see inputLabel(),
// and the pointer is only captured for the mouse.
//
// What browsers do on Linux, as of Firefox 162 and Chrome 159:
//   Both show a pad to the page only once it was touched while the page was
//   visible, and count its buttons as a gesture that may start sound.
//   Firefox reads the kernel's own names of the buttons and calls every ordinary
//   pad "standard". Chrome does so for the models that it knows. All others come
//   in the order of the driver, see RAW.
//   Chrome hands out a copy, so the state has to be asked for in every picture.
//   Only Chrome can make a pad vibrate, see pad-rumble.js.

// Numbers of the buttons in the standard layout, https://w3c.github.io/gamepad/#remapping
export const A=0,B=1,X=2,Y=3,LB=4,RB=5,LT=6,RT=7,BACK=8,START=9,LS=10,RS=11,UP=12,DOWN=13,LEFT=14,RIGHT=15
const COUNT=16
// The order of the Linux driver for an Xbox pad, which most others imitate.
const RAW={buttons:[A,B,X,Y,LB,RB,BACK,START,-1,LS,RS],sticks:[0,1,3,4],triggers:[2,5],cross:[6,7]}

// What each button does in the city, as the key that does the same. The missing
// ones have a part of their own in play().
const KEYS=[]
KEYS[A]='Space';KEYS[B]='KeyC';KEYS[X]='KeyZ';KEYS[RT]='Fire';KEYS[LT]='KeyE';KEYS[BACK]='KeyM'
KEYS[UP]='KeyT';KEYS[LEFT]='KeyN';KEYS[RIGHT]='KeyG';KEYS[DOWN]='KeyY'
// The cross while the tool wheel is open.
const MORE=[]
MORE[UP]='KeyV';MORE[LEFT]='KeyQ';MORE[RIGHT]='KeyK';MORE[DOWN]='KeyB'

const PULLED=.4,LET=.28   // a trigger counts from here on, until it is let go
const CALM=.35            // an axis counts once it has been this close to its middle
const REST=.15,RIM=.93    // where a stick begins and where it ends
const WAKE=.4             // a pad that lies on the table drifts, and that is no player
const WHEEL=260           // milliseconds of Y until the wheel opens
const STEP=.55,BACKSTEP=.35,WAIT=.36,AGAIN=.115 // a stick in a menu: push, let go, seconds to the next steps
const LATCHED=350         // milliseconds: RS pressed for longer holds the lock like the key
const TORN=.75,TEAR=.14   // the right stick breaks the lock
const GONE=1.1            // seconds without anybody to lock on to
const STOOD=.2            // seconds at rest that end a boost
const NUDGE=9,QUIET=250   // pixels within so many milliseconds that count as a hand on the mouse
const PAGE=1200           // pixels a second that the right stick moves a long page
const RADIANS=.00208      // of one pixel of the mouse, see Player.look()

// How far a stick is pushed, 0 to 1. Round, so that it keeps its direction.
export function tilt(x,y){
  const d=Math.hypot(x,y)
  return d<=REST?0:Math.min(1,(d-REST)/(RIM-REST))
}

// The right stick turns the view. Slow near the middle for aiming, and a stick
// that stays at the rim gathers speed for a turn on the spot.
const FINE=.2             // share of the speed that follows the stick directly
const TURN=2.6,NOD=1.65   // radians a second at the rim
const RUSH=3.1,HELD=.17,GATHER=.42 // what comes on top, after how long, and within what time
export class Sweep{
  constructor(){this.held=this.yaw=this.pitch=0}
  turn(x,y,dt){
    const t=tilt(x,y)
    this.held=t>=1?Math.min(this.held+dt,HELD+GATHER):0
    if(!t){this.yaw=this.pitch=0;return false}
    const share=t*(FINE+(1-FINE)*t*t)/Math.hypot(x,y)
    const rush=clamp((this.held-HELD)/GATHER,0,1)
    this.yaw=x*share*(TURN+RUSH*rush)
    this.pitch=y*share*NOD
    return true
  }
}

const usable=pad=>pad?.connected!==false&&!!pad?.buttons&&
  (pad.mapping==='standard'||pad.buttons.length>=RAW.buttons.length&&pad.axes.length>=6)
const pulled=(value,before)=>value>(before?LET:PULLED)
// An axis that never was at rest belongs to something that is no gamepad, and
// would walk the player into the harbour.
function axis(pad,out,i,rest=0){
  const v=pad.axes[i]
  if(!Number.isFinite(v))return rest
  if(Math.abs(v-rest)<CALM)out.calm|=1<<i
  return out.calm>>i&1?v:rest
}
// Brings any pad into one form: `down` has a bit for each button, the sticks go
// from -1 to 1, down and right are positive.
export function readPad(pad,out){
  const {buttons}=pad,before=out.down
  let down=0
  if(pad.mapping==='standard'){
    for(let i=0;i<COUNT&&i<buttons.length;i++){
      const b=buttons[i]
      if(i===LT||i===RT?pulled(b.value||Number(b.pressed),before>>i&1):b.pressed)down|=1<<i
    }
    out.lx=axis(pad,out,0);out.ly=axis(pad,out,1);out.rx=axis(pad,out,2);out.ry=axis(pad,out,3)
  }else{
    RAW.buttons.forEach((to,i)=>{if(to>=0&&buttons[i].pressed)down|=1<<to})
    const [lx,ly,rx,ry]=RAW.sticks,[lt,rt]=RAW.triggers,[cx,cy]=RAW.cross
    out.lx=axis(pad,out,lx);out.ly=axis(pad,out,ly);out.rx=axis(pad,out,rx);out.ry=axis(pad,out,ry)
    if(pulled((axis(pad,out,lt,-1)+1)/2,before>>LT&1))down|=1<<LT
    if(pulled((axis(pad,out,rt,-1)+1)/2,before>>RT&1))down|=1<<RT
    const x=axis(pad,out,cx),y=axis(pad,out,cy)
    if(x<-.5)down|=1<<LEFT
    if(x>.5)down|=1<<RIGHT
    if(y<-.5)down|=1<<UP
    if(y>.5)down|=1<<DOWN
  }
  out.down=down
  return out
}
const pressed=pad=>{
  for(const b of pad.buttons)if(b.pressed)return true
  return false
}

export class Pad{
  // `input` takes the keys and the sticks, see input.js. `host` is the game:
  //   where()        'play', 'map', 'menu', or '' while there is nothing to steer
  //   navigate(way)  one step in a menu: up, down, left, right, press, back, next, previous
  //   start()        the start button in a menu
  //   scroll(dy)     a long page moves by so many pixels
  //   map            {move(x,y) the marker, for so many seconds, go(), close(), region(step), steer(way)}
  //   wheel          the tool wheel: open(), point(x,y), and close(), which returns a number or -1
  //   seated()       the player sits in a vehicle
  //   winged()       and that one flies
  //   marked()       X has a target
  constructor(input,host,source=()=>globalThis.navigator?.getGamepads?.()??[]){
    Object.assign(this,{input,host,source})
    this.active=false         // the pad was the last to move
    this.plugged=false
    this.pad=null             // the browser's record of it, for pad-rumble.js
    this.index=-1
    this.state={down:0,lx:0,ly:0,rx:0,ry:0,calm:0}
    this.sweep=new Sweep()
    this.codes=new Array(COUNT).fill(null)
    this.at=-1
    this.down=this.nudge=this.nudgedAt=0
    this.left=this.right=false
    this.enter('')
    const own=event=>event.isTrusted!==false
    window.addEventListener('gamepadconnected',()=>this.plug())
    window.addEventListener('gamepaddisconnected',()=>this.unplug())
    for(const type of ['keydown','pointerdown','wheel'])
      window.addEventListener(type,event=>{if(own(event))this.yield()},{capture:true,passive:true})
    window.addEventListener('mousemove',event=>{if(own(event))this.budge(event)},{capture:true,passive:true})
    // Its event comes once. Somebody may have touched it while the page was loading.
    if([...this.source()].some(usable))this.plug()
  }

  plug(){
    this.plugged=true
    this.frame||=requestAnimationFrame(now=>this.tick(now))
  }
  unplug(){
    if([...this.source()].some(usable))return
    const playing=this.active&&this.place==='play'
    this.plugged=false
    this.pad=null
    this.down=0
    this.enter('')
    this.input.padKeys.clear()
    this.input.steer(0,0)
    this.yield()
    // Its battery is flat. Nobody has to die for that.
    if(playing)this.input.actions.pause()
  }
  // Menus stand still, so the pad keeps a clock of its own. During play the game
  // asks first, see frame() in main.js, and this one finds nothing left to do.
  tick(now){
    this.frame=this.plugged?requestAnimationFrame(next=>this.tick(next)):0
    this.poll(now)
  }

  take(){
    if(this.active)return
    this.active=this.input.padded=true
    this.nudge=0
    showDevice(padName(this.pad?.id))
  }
  yield(){
    if(!this.active)return
    this.active=this.input.padded=false
    showDevice(null)
  }
  // A knock against the table does not count as a hand on the mouse.
  budge({movementX=0,movementY=0,timeStamp=0}){
    if(!this.active)return
    if(timeStamp-this.nudgedAt>QUIET)this.nudge=0
    this.nudgedAt=timeStamp
    this.nudge+=Math.abs(movementX)+Math.abs(movementY)
    if(this.nudge>NUDGE)this.yield()
  }

  // The pad in use. Another one takes over with the press of a button.
  pick(){
    const pads=this.source()
    let current=null,other=null
    for(let i=0;i<pads.length;i++){
      const pad=pads[i]
      if(!usable(pad))continue
      if(pad.index===this.index)current=pad
      else if(!other||pressed(pad)&&!pressed(other))other=pad
    }
    if(!other||current&&(pressed(current)||!pressed(other)))return this.pad=current
    this.index=other.index
    this.state.calm=this.state.down=this.down=0
    this.yield()
    return this.pad=other
  }
  poll(now){
    if(!this.plugged||now===this.at)return
    const dt=this.at<0?0:clamp((now-this.at)/1000,0,.05)
    this.at=now
    const pad=this.pick()
    if(!pad)return
    const s=readPad(pad,this.state)
    const fresh=s.down&~this.down,gone=this.down&~s.down
    this.down=s.down
    // With the focus in another window the pad may well play another game.
    // Input.reset() has let go of everything.
    const away=!document.hasFocus()||this.input.blurred&&this.input.active
    const place=away?'':this.host.where()
    if(place!==this.place)this.enter(place)
    if(!place)return
    const left=tilt(s.lx,s.ly)>WAKE,right=tilt(s.rx,s.ry)>WAKE
    if(fresh||left&&!this.left||right&&!this.right)this.take()
    this.left=left
    this.right=right
    if(!this.active){
      if(!left)s.lx=s.ly=0
      if(!right)s.rx=s.ry=0
    }
    if(place==='play')this.play(s,fresh,gone,dt,now)
    else this.browse(s,fresh,dt,place==='map'?this.host.map:null)
  }
  enter(place){
    this.place=place
    this.codes.fill(null)
    if(this.wheeling)this.host.wheel.close()
    this.wheeling=false
    this.wheelAt=Infinity
    this.boosting=this.locked=false
    this.stood=this.torn=this.lost=this.clicked=0
    this.walking=false
    this.way=''               // the step that a stick or the cross repeats
    this.wait=0
    this.settled=false        // whoever ran a moment ago does not run through the menu
  }

  // ---------------------------------------------------------------- in the city
  play(s,fresh,gone,dt,now){
    const {input}=this
    if(fresh>>START&1)return input.actions.pause()
    this.tools(s,fresh,gone,now)
    for(let i=0;i<COUNT;i++){
      if(gone>>i&1&&this.codes[i]){
        input.release(this.codes[i],input.padKeys)
        this.codes[i]=null
      }else if(fresh>>i&1){
        const code=this.wheeling&&MORE[i]||KEYS[i]
        if(!code)continue
        this.codes[i]=code
        input.press(code,input.padKeys)
        // That was the map, or somebody else took the controls away.
        if(!input.active)return
      }
    }
    this.move(s,fresh,dt)
    this.lock(s,fresh,gone,dt,now)
    if(this.wheeling)this.host.wheel.point(s.rx,s.ry)
    else if(this.sweep.turn(s.rx,s.ry,dt)&&!this.locked){
      input.lookX+=this.sweep.yaw*dt/RADIANS
      input.lookY+=this.sweep.pitch*dt/RADIANS
    }
  }
  // Y takes the next tool. Held, it opens the wheel, and the right stick chooses.
  // In an aircraft the tools rest, there the shoulder buttons throw flares.
  tools(s,fresh,gone,now){
    const {input,host}=this,turn=(fresh>>RB&1)-(fresh>>LB&1)
    if(turn)host.winged?.()?input.actions.action('KeyF'):input.actions.cycle(turn)
    if(fresh>>Y&1)this.wheelAt=now+WHEEL
    if(!this.wheeling&&now>=this.wheelAt&&host.wheel){
      this.wheeling=true
      host.wheel.open()
    }
    if(!(gone>>Y&1))return
    if(this.wheeling){
      const choice=host.wheel.close()
      if(choice>=0)input.actions.action('Digit'+(choice+1)%10)
    }else if(this.wheelAt<Infinity)input.actions.cycle(1)
    this.wheeling=false
    this.wheelAt=Infinity
  }
  // LS boosts until the stick is let go. In a vehicle, which has neutral moments,
  // until it is pressed again.
  move(s,fresh,dt){
    const {input}=this,far=tilt(s.lx,s.ly)
    if(far||this.walking){
      const k=far?far*(.6+.4*far)/Math.hypot(s.lx,s.ly):0
      input.steer(s.lx*k,s.ly*k)
      this.walking=far>0
    }
    const seated=!!this.host.seated?.()
    this.stood=far?0:this.stood+dt
    const before=this.boosting
    if(fresh>>LS&1)this.boosting=!before
    else if(seated!==this.seat||!seated&&this.stood>STOOD&&!(s.down>>LS&1))this.boosting=false
    this.seat=seated
    if(this.boosting!==before)this.boosting?input.press('ShiftLeft',input.padKeys):input.release('ShiftLeft',input.padKeys)
  }
  // A click locks on, the next one lets go. So does a look the other way. Pressed
  // for longer it is the key X: the lock ends with it.
  lock(s,fresh,gone,dt,now){
    const {input}=this
    if(fresh>>RS&1){
      if(this.locked)return this.unlock()
      input.release('KeyX',input.padKeys)
      this.locked=input.press('KeyX',input.padKeys)!==false
      this.clicked=now
      this.torn=this.lost=0
      if(!this.locked)input.release('KeyX',input.padKeys)
    }
    if(!this.locked)return
    this.torn=tilt(s.rx,s.ry)>TORN?this.torn+dt:0
    this.lost=this.host.marked?.()===false?this.lost+dt:0
    if(gone>>RS&1&&now-this.clicked>LATCHED||this.torn>TEAR||this.lost>GONE)this.unlock()
  }
  unlock(){
    this.locked=false
    this.input.release('KeyX',this.input.padKeys)
  }

  // ------------------------------------------------- menus, console and the map
  browse(s,fresh,dt,map){
    const {host}=this,to=map??host
    // The stick moves the marker on the map, and the frame around a button elsewhere.
    const left=tilt(s.lx,s.ly),right=tilt(s.rx,s.ry)
    if(!this.settled)this.settled=!left&&!right&&!(s.down>>UP&15)
    if(!this.settled)return this.presses(fresh,to,map)
    if(map&&left)map.move(s.lx*left*left*dt,s.ly*left*left*dt)
    if(right&&Math.abs(s.ry)>REST)host.scroll?.(s.ry*right*PAGE*dt)
    this.step(this.direction(s,!map),dt,to,map)
    this.presses(fresh,to,map)
  }
  presses(fresh,to,map){
    const {host}=this
    if(fresh>>START&1)return map?map.close():host.start()
    if(fresh>>BACK&1&&map)return map.close()
    if(fresh>>B&1)return map?map.close():host.navigate('back')
    if(fresh>>A&1)return map?map.go():host.navigate('press')
    const turn=(fresh>>RB&1)-(fresh>>LB&1)
    if(turn)map?map.region(turn):host.navigate(turn>0?'next':'previous')
  }
  direction(s,stick){
    const {down}=s
    if(down>>UP&1)return 'up'
    if(down>>DOWN&1)return 'down'
    if(down>>LEFT&1)return 'left'
    if(down>>RIGHT&1)return 'right'
    if(!stick)return ''
    const x=Math.abs(s.lx),y=Math.abs(s.ly)
    // Once on its way a stick may come back a little.
    if(Math.max(x,y)<(this.way?BACKSTEP:STEP))return ''
    return x>y?s.lx>0?'right':'left':s.ly>0?'down':'up'
  }
  step(way,dt,to,map){
    if(!way){this.way='';return}
    this.wait=way===this.way?this.wait-dt:0
    const first=way!==this.way
    this.way=way
    if(this.wait>0)return
    this.wait=first?WAIT:AGAIN
    map?map.steer(way):to.navigate(way)
  }
}
