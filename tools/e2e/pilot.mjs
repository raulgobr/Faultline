// The tester's hands: real keys, real mouse motion and what the page says about itself, see
// probe.js. Where the player stands and looks is added by tour-hands.mjs.
import {slack} from './tour-slack.mjs'
import {pause} from './wait.mjs'

const radians=.00208 // One pixel of mouse travel at the default sensitivity.
export const upright=1.546 // The game stops the view just short of straight up.
// Where a run begins, and where R leads back to.
export const plaza={x:3,y:66,z:96,yaw:-.335,pitch:-.28}

export function heading(from,to){
  const dx=to[0]-from.x,dy=to[1]-from.y,dz=to[2]-from.z
  return {yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))}
}

export class Pilot{
  constructor(driver){this.driver=driver}
  hud(){return this.driver.evaluate(()=>window.__e2e.hud())}
  async until(test,ms,message){
    const end=Date.now()+ms
    for(;;){
      const hud=await this.hud()
      if(test(hud))return hud
      if(Date.now()>end)throw Error(message)
      await pause(30)
    }
  }
  async press(code,ms=50){
    await this.driver.keyDown(code)
    await pause(ms)
    await this.driver.keyUp(code)
  }
  async hold(codes,ms,during){
    for(const code of codes)await this.driver.keyDown(code)
    try{
      return await (during?during():pause(ms))
    }finally{for(const code of codes)await this.driver.keyUp(code)}
  }
  // The right button throws what is held, sets off charges and fires the second weapon of a vehicle.
  async fire(ms=60,during,button='left'){
    await this.driver.mouseDown(button)
    try{
      await (during?during():pause(ms))
    }finally{await this.driver.mouseUp(button)}
  }
  async click(selector){
    const box=await this.driver.evaluate(selector=>{
      const element=document.querySelector(selector)
      element?.scrollIntoView({block:'nearest'})
      const {x,y,width,height}=element?.getBoundingClientRect()??{}
      return width?[x+width/2,y+height/2]:null
    },selector)
    if(!box)throw Error('Nothing to click at '+selector)
    await this.clickAt(...box)
  }
  // The button or the tab with these words on it, wherever it stands. Returns what it says.
  async push(words,selector='button,[role="tab"]'){
    const found=await this.driver.evaluate(([selector,words])=>window.__e2e.find(selector,words),[selector,words])
    if(!found?.ready)throw Error(found?'"'+found.text+'" cannot be pressed':'No button says "'+words+'"')
    await this.clickAt(...found.at)
    return found.text
  }
  async clickAt(x,y){
    await this.driver.moveTo(x,y)
    await pause(40)
    await this.driver.mouseDown()
    await pause(40)
    await this.driver.mouseUp()
  }
  // Spread a turn over time as a hand would, however slow the frames are.
  async turn(yaw,pitch,ms=0){
    const from=Date.now()
    let x=-yaw/radians,y=-pitch/radians
    while(Math.abs(x)>=1||Math.abs(y)>=1){
      const share=Math.min(1,16/Math.max(16,ms-(Date.now()-from)),240/Math.max(Math.abs(x),Math.abs(y)))
      const dx=share<1?Math.trunc(x*share)||Math.sign(Math.round(x)):Math.round(x)
      const dy=share<1?Math.trunc(y*share)||Math.sign(Math.round(y)):Math.round(y)
      await this.driver.nudge(dx,dy)
      x-=dx;y-=dy
      await pause(10)
    }
  }

  // Map travel through the real dialog: open, pick, choose the height, confirm.
  async openMap(){
    await this.press('KeyM')
    return this.until(h=>h.map,1500,'The map did not open')
  }
  async reappear(kind){
    const pitch={street:0,roof:-.18,air:-.32}[kind]
    await this.click('[data-landing="'+kind+'"]')
    // Since 0.16.0 whoever is seen pays for it, and is ready again after 40 seconds.
    await this.until(h=>h.jump,60000*slack(),'Reappear stayed disabled')
    await this.click('#jump')
    await this.until(h=>!h.map,1500,'Reappear did not close the map')
    return this.capture(pitch)
  }
  // G until this look is chosen, which works in the free sandbox alone since 0.17. The light
  // alone does not tell: one of the choices lets it change by itself, and that one begins with
  // the day as well.
  async chooseLook(id){
    const chosen=()=>this.driver.evaluate(()=>JSON.parse(localStorage.getItem('faultline.prefs.v1'))?.look)
    for(let i=0;i<8;i++){
      if(await chosen()===id)return
      await this.press('KeyG')
      await pause(250)
    }
    throw Error('G did not bring the look '+id)
  }
  // A closed list follows the arrow keys in every browser.
  async choose(selector,value){
    const move=await this.driver.evaluate(([selector,value])=>{
      const list=document.querySelector(selector)
      if(!list)return null
      list.focus()
      const at=[...list.options].findIndex(o=>o.value===value||o.textContent.startsWith(value))
      return at<0?null:at-list.selectedIndex
    },[selector,value])
    if(move===null)throw Error('No choice '+value+' in '+selector)
    for(let i=0;i<Math.abs(move);i++)await this.press(move<0?'ArrowUp':'ArrowDown',15)
  }
}
