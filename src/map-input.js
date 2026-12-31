import {aim} from './map-view.js'

// Mouse, fingers and keys of the opened map. A click picks a point, a drag or
// the arrow keys move, the wheel and two fingers bring it closer.
const SLACK=6             // pixels that a click may slip
const WHEEL=.0016,PER_LINE=33

export function listen(chart,canvas,$){
  const fingers=new Map()
  let grab=null,slid=false,apart=0
  const spot=e=>{
    const r=canvas.getBoundingClientRect()
    return {u:(e.clientX-r.left)/r.width,v:(e.clientY-r.top)/r.height,wide:r.width}
  }
  // The first click can zoom to a landmark or bridge. Reusing the
  // first pick keeps the second click in the original coordinate frame.
  canvas.onclick=e=>{
    if(!chart.visible||e.button!==0||e.detail===2||slid)return
    const r=e.currentTarget.getBoundingClientRect()
    chart.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
  }
  canvas.ondblclick=e=>{
    if(!chart.visible||e.button!==0||slid)return
    e.preventDefault()
    chart.go()
  }
  canvas.onwheel=e=>{
    if(!chart.visible)return
    e.preventDefault()
    const {u,v}=spot(e)
    chart.closer(Math.exp(Math.max(-.5,Math.min(.5,e.deltaY*(e.deltaMode===1?PER_LINE:1)*WHEEL))),u,v)
  }
  canvas.onpointerdown=e=>{
    if(!chart.visible||e.button>1)return
    if(!fingers.size)slid=false
    fingers.set(e.pointerId,spot(e))
    canvas.setPointerCapture?.(e.pointerId)
    grab={...spot(e),x:chart.view.x,z:chart.view.z}
    apart=0
  }
  canvas.onpointermove=e=>{
    if(!fingers.has(e.pointerId)||!grab)return
    // M closed the map in the middle of a drag, and the button came up over the city.
    if(e.buttons===0)return canvas.onpointerup(e)
    const at=spot(e)
    fingers.set(e.pointerId,at)
    if(fingers.size===2){
      const [a,b]=[...fingers.values()],now=Math.hypot(a.u-b.u,a.v-b.v)
      if(apart>0&&now>0)chart.closer(apart/now,(a.u+b.u)*.5,(a.v+b.v)*.5)
      apart=now
      slid=true
      return
    }
    if(!slid&&Math.hypot(at.u-grab.u,at.v-grab.v)*at.wide<SLACK)return
    slid=true
    const {r}=chart.view
    aim(chart.view,grab.x-(at.u-grab.u)*2*r,grab.z-(at.v-grab.v)*2*r)
    chart.moved()
  }
  canvas.onpointerup=canvas.onpointercancel=e=>{
    fingers.delete(e.pointerId)
    // The finger that stays goes on from where it is.
    const [rest]=fingers.values()
    grab=rest?{...rest,x:chart.view.x,z:chart.view.z}:null
  }
  window.addEventListener('keydown',e=>keys(chart,e,$),true)
}

function keys(chart,e,$){
  if(!chart.visible||e.metaKey||e.altKey||e.ctrlKey)return
  if(e.key==='Tab'){
    const inputs=$('city-map').querySelectorAll('button:enabled,input:enabled,select,[tabindex="0"]')
    const first=inputs[0],last=inputs[inputs.length-1]
    if(e.shiftKey&&e.target===first)last.focus()
    else if(!e.shiftKey&&e.target===last)first.focus()
    else return
  }else if(e.code==='Escape'||e.code==='KeyM'&&e.target!==$('map-place')){
    if(!e.repeat)chart.callbacks.close()
  }else if(e.target===$('map-place'))return
  else if(e.key==='Enter'&&!(e.target instanceof HTMLButtonElement))chart.go()
  else if(e.key==='+'||e.key==='=')chart.closer(.8)
  else if(e.key==='-')chart.closer(1.25)
  else if(e.key.startsWith('Arrow')&&e.target!==$('map-alt')){
    const step=e.shiftKey?10:1
    chart.moveTo(chart.x+(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'))*step,
      chart.z+(Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'))*step)
  }else return
  e.preventDefault();e.stopImmediatePropagation()
}
