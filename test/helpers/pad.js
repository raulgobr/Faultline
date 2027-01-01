// A gamepad made of numbers, and a page that knows just enough for input.js and
// gamepad.js. `play()` advances the clock of the pad picture by picture.
import {Input} from '../../src/game/input.js'
import {Pad} from '../../src/game/gamepad.js'
import {showDevice} from '../../src/game/input-names.js'

const listener=()=>{
  const listeners={}
  return {style:{},focus(){},closest:()=>null,setPointerCapture(){},
    addEventListener(type,fn){(listeners[type]??=[]).push(fn)},
    send(type,data={}){
      const event={preventDefault(){this.defaultPrevented=true},...data}
      for(const fn of listeners[type]??[])fn(event)
      return event
    }}
}
const classes=()=>{
  const set=new Set()
  return {set,toggle:(name,on=!set.has(name))=>on?set.add(name):set.delete(name),contains:name=>set.has(name)}
}

// The layout of the standard: 17 buttons and four axes.
export function standardPad(index=0,id='Xbox Controller (045e-0b12)'){
  const pad={index,id,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
  pad.set=(i,value=1)=>{pad.buttons[i]={pressed:value>.12,value}}
  return pad
}
// The order of the Linux driver, which Chrome hands on for pads it does not know.
export function rawPad(index=0){
  return {index,id:'Generic X-Box pad (Vendor: 1bad Product: f501)',connected:true,mapping:'',axes:[0,0,-1,0,0,-1,0,0],
    buttons:Array.from({length:11},()=>({pressed:false,value:0}))}
}

export function page(t,options={}){
  const win=listener(),doc=listener(),canvas=listener(),nodes={}
  win.performance=performance // the physics library takes the clock from the window
  let focused=true
  Object.assign(doc,{body:{classList:classes()},getElementById:id=>nodes[id]??=listener(),querySelectorAll:()=>[],
    hasFocus:()=>focused,exitPointerLock(){doc.pointerLockElement=null}})
  const seen={presses:[],cycles:[],pauses:0,ways:[],locks:0,starts:0,scrolled:0,wheel:[],map:[]}
  canvas.requestPointerLock=()=>{seen.locks++;doc.pointerLockElement=canvas}
  const globals={window:win,document:doc,navigator:{},innerWidth:1000,innerHeight:650,matchMedia:()=>({matches:false}),
    requestAnimationFrame:()=>1}
  for(const [key,value] of Object.entries(globals)){
    const before=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>{before?Object.defineProperty(globalThis,key,before):delete globalThis[key]})
  }
  const input=new Input(canvas,{
    pause(){seen.pauses++;input.disable();world.place='menu'},
    action(key){seen.presses.push(key);return options.action?.(key)},
    cycle(step){seen.cycles.push(step)}
  })
  t.after(()=>{clearTimeout(input.pauseTimer);showDevice(null)})
  const world={place:'play',seated:false,marked:true,tool:-1}
  const pads=options.pads??[standardPad()]
  const pad=new Pad(input,{
    where:()=>world.place,
    navigate(way){seen.ways.push(way)},
    start(){seen.starts++},
    scroll(dy){seen.scrolled+=dy},
    map:{move(x,y){seen.map.push(['move',x,y])},go(){seen.map.push(['go'])},close(){seen.map.push(['close'])},
      region(step){seen.map.push(['region',step])},steer(way){seen.map.push([way])}},
    wheel:{open(){seen.wheel.push('open');world.tool=-1},point(x,y){if(Math.hypot(x,y)>.45)world.tool=x>0?3:6},
      close(){seen.wheel.push('close');return world.tool}},
    seated:()=>world.seated,
    winged:()=>world.winged,
    marked:()=>world.marked
  },()=>pads)
  input.enable()
  pad.plug()
  let now=1000
  // Pictures at 60 Hz for so many seconds, at least one. `each` runs after every one.
  const play=(seconds=0,each)=>{
    const frames=Math.max(1,Math.round(seconds*60))
    for(let i=0;i<frames;i++){
      now+=1000/60
      pad.poll(now)
      each?.(i)
    }
    return seen
  }
  const press=(button,seconds=0)=>{
    pads[0].set(button)
    play(seconds)
    pads[0].set(button,0)
    play()
  }
  const stick=(side,x,y)=>{
    pads[0].axes[side==='left'?0:2]=x
    pads[0].axes[side==='left'?1:3]=y
  }
  play()
  return {win,doc,canvas,input,pad,pads,seen,world,play,press,stick,
    focus(on){focused=on;win.send(on?'focus':'blur')}}
}
