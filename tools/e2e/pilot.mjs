// The tester's hands and eyes: real keys, real mouse motion and the text on the
// HUD. Position and heading come from the minimap, see probe.js.
import {slack} from './tour-slack.mjs'
import {pause} from './wait.mjs'

const radians=.00208 // One pixel of mouse travel at the default sensitivity.
export const upright=1.546 // The game stops the view just short of straight up.
const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
const clamp=(v,low,high)=>Math.max(low,Math.min(high,v))
export const plaza={x:3,y:66,z:96,yaw:-.335,pitch:-.28}
// The Breakwater view of the map covers this many metres either side of zero.
const mapReach=257

export function heading(from,to){
  const dx=to[0]-from.x,dy=to[1]-from.y,dz=to[2]-from.z
  return {yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))}
}

export class Pilot{
  constructor(driver){
    this.driver=driver
    this.know(plaza,[0,0])
  }
  // The minimap lags and shows no pitch. Between readings, follow the view from
  // the last known heading and the mouse travel that the page received since.
  know({yaw,pitch},moved){Object.assign(this,{yaw,pitch,moved})}
  view(hud){
    return {yaw:this.yaw-(hud.moved[0]-this.moved[0])*radians,
      pitch:clamp(this.pitch-(hud.moved[1]-this.moved[1])*radians,-upright,upright)}
  }
  // A reading of the minimap that is newer than the last mouse motion.
  async settled(){
    const hud=await this.until(h=>h.pose&&h.pose.at>h.movedAt,3000,'The minimap gave no position')
    this.know({yaw:hud.pose.yaw,pitch:this.view(hud).pitch},hud.moved)
    return hud
  }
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
  // The HUD shows the new tool a frame later. Without waiting for its name, slow
  // frames would let a step pass on the tool before.
  async equip(slot){
    const {tool}=await this.hud()
    await this.press('Digit'+slot)
    return this.until(h=>h.tool!==tool,1500,'Slot '+slot+' did not replace the '+tool)
  }
  async hold(codes,ms,during){
    for(const code of codes)await this.driver.keyDown(code)
    try{
      await (during?during():pause(ms))
    }finally{for(const code of codes)await this.driver.keyUp(code)}
  }
  async fire(ms=60,during){
    await this.driver.mouseDown()
    try{
      await (during?during():pause(ms))
    }finally{await this.driver.mouseUp()}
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
  async clickAt(x,y){
    await this.driver.moveTo(x,y)
    await pause(40)
    await this.driver.mouseDown()
    await pause(40)
    await this.driver.mouseUp()
  }

  // Each time play resumes the game ignores one captured mouse event, slow frames
  // hide which one, and nothing on screen tells the pitch. So push the view up
  // against its stop, which is a known angle, and come back from there.
  async capture(pitch){
    const locked=h=>h.locked
    await this.until(locked,1200,'').catch(async()=>{
      await this.press('KeyL')
      await this.until(locked,1500,'The game did not capture the mouse')
    })
    const from=(await this.hud()).moved[1],far=2*upright/radians+300
    let hud
    for(let i=0;i<60&&!(from-hud?.moved[1]>far);i++){
      await this.driver.nudge(0,-240)
      hud=await this.hud()
    }
    if(!(from-hud.moved[1]>far))throw Error('The game received no mouse motion')
    await pause(60)
    this.know({yaw:0,pitch:upright},(await this.hud()).moved)
    const {pose}=await this.settled()
    await this.face(pose.yaw,pitch,0)
    return this.settled()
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
  // Turn to an absolute heading and correct what the browser added or lost.
  async face(yaw,pitch,ms=250){
    await this.settled()
    for(let round=0;round<6;round++){
      const hud=await this.hud(),now=this.view(hud)
      const errors=[wrap(yaw-now.yaw),pitch-now.pitch]
      if(Math.max(...errors.map(Math.abs))<.004)return hud
      await this.turn(...errors,round?0:ms)
      await pause(35)
    }
    throw Error('The view did not turn to the target')
  }
  async aim(target,ms){
    const {pose,height}=await this.settled()
    const {yaw,pitch}=heading({x:pose.x,y:height,z:pose.z},target)
    return this.face(yaw,pitch,ms)
  }
  distance(hud,{x,z}){return Math.hypot(hud.pose.x-x,hud.pose.z-z)}
  // Move with the given keys down and report the metres covered.
  async travel(codes,ms){
    const from=await this.settled()
    await this.hold(codes,ms)
    const released=await this.hud()
    const to=await this.until(h=>h.pose.at>released.now,3000,'The minimap stopped')
    return {hud:to,metres:this.distance(to,from.pose),climb:to.height-from.height}
  }
  // Whoever is seen pays for this as he does for a jump on the map, see reappear(). So R
  // goes on until it works.
  async returnToPlaza(){
    const home=h=>h.pose&&this.distance(h,plaza)<2&&Math.abs(wrap(h.pose.yaw-plaza.yaw))<.02,end=Date.now()+60000*slack()
    let hud
    while(!hud){
      await this.press('KeyR')
      hud=await this.until(home,1500,'R did not return the player to the plaza').catch(error=>{if(Date.now()>end)throw error})
    }
    this.know(plaza,hud.moved)
    return hud
  }
  // Hold the trigger until this many shots left the barrel. The recharge bar
  // jumps up with each one, so slow frames cannot change the count.
  async shots(count){
    let fired=0,last=(await this.hud()).charge
    await this.fire(0,()=>this.until(({charge})=>{
      if(charge>last+.15)fired++
      last=charge
      return fired>=count
    },6000,'The weapon fired '+fired+' times'))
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
  async jumpTo(x,z,kind='street'){
    await this.openMap()
    await this.click('[data-map-region="central"]')
    const [left,top,width,height]=await this.driver.evaluate(()=>{
      const {x,y,width,height}=document.getElementById('island').getBoundingClientRect()
      return [x,y,width,height]
    })
    await this.clickAt(left+width*(x/mapReach+1)/2,top+height*(z/mapReach+1)/2)
    return this.reappear(kind)
  }
  // G until this look is chosen. The light alone does not tell: since 0.16.0 one of the
  // choices lets it change by itself, and that one begins with the day as well.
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
