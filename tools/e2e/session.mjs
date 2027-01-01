// One scripted visit to the city, in the order a player would try things.
// Each step acts through the keyboard and mouse, checks what the HUD says
// happened, then takes a picture. A failed step is noted and play goes on.
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {findPage,mainThreadMs} from './cpu.mjs'
import {pause} from './wait.mjs'
import {Pilot,plaza} from './pilot.mjs'

const playing=['#hud-score','#fps','#mode-label','#tool-name','#altitude','#armor-value']
const texts={menu:['#main-list','.version','.tagline','#last-run?'],playing,pause:['#pause h2','#pause-list','#run-safe?'],
  map:['#city-map h2','#map-zone','#jump'],panel:['#panel-title','#panel-body h3']}
const lookNames={day:'Clear daylight',gold:'Golden hour',rain:'After rain',night:'Night',storm:'Thunderstorm'}
// Points around the start, in metres. The lab scenes use the same first tower.
// The second one stands across the street, south of the plaza. The corner on
// the pavement has a view of it that no tree blocks.
const north=[25.5,37.5,31.4],road=[0,0,40],crown=[28,100,-28]
// Two places on the wall across the street, seen between a column and a brace of the
// elevated railway.
const south=[20,8,124.4],beside=[18.2,9,124.4],wall={x:28,z:121.5},pavement={x:10.5,z:101.5}

// What the display counts for a hit: all damage up to 0.14.0, the haul since then. One more
// star raises the haul without any hit, so its factor does not count.
const earned=({damage,haul,factor})=>damage+haul/factor
export const gain=(before,now)=>Math.round(earned(now)-earned(before))
const told=(before,now)=>(now.damage?'score':'haul')+' +'+gain(before,now)

// Playwright puts the names of the calls in front of its messages.
const reason=error=>error.message.split('\n')[0].replace(/^(?:[\w.]+: )+/,'')

export class Session{
  constructor(driver,{seconds,look,out,log}){
    Object.assign(this,{driver,look,out,log,pilot:new Pilot(driver)})
    this.scale=seconds/45
    this.steps=[];this.shots=[];this.spans=[];this.holds=[];this.glErrors=[];this.heap={};this.cpu={};this.floors={}
  }
  time(){return this.driver.evaluate(()=>performance.now())}
  // Frames between the two marks count towards the named phase.
  async measure(name,action){
    const from=await this.time(),spent=mainThreadMs(this.page)
    try{return await action()}finally{
      this.spans.push([name,from,await this.time()])
      this.cpu[name]=(this.cpu[name]??0)+mainThreadMs(this.page)-spent
    }
  }
  async wait(seconds){await pause(seconds*1000*this.scale)}

  // Taking a picture stalls the page. Remember when, so the report can leave
  // those frames out of the timings.
  async shoot(name){
    const from=await this.time()
    const overlays=await this.driver.evaluate(texts=>{
      const hud=window.__e2e.hud()
      const place=hud.panel?'panel':hud.map?'map':hud.screen
      return {place,boxes:window.__e2e.overlays(texts[place]??[])}
    },texts)
    const file=join(this.out,String(this.shots.length+1).padStart(2,'0')+'-'+name+'.png')
    writeFileSync(file,await this.driver.screenshot())
    this.shots.push({name,file,...overlays})
    this.holds.push([from,await this.time()])
  }
  async step(name,action,{shot=true}={}){
    const step={name,ok:true,note:'',seconds:0},from=Date.now()
    try{step.note=await action()||''}
    catch(error){step.ok=false;step.note=reason(error)}
    try{
      if(shot)await this.shoot(name)
      this.glErrors.push(...await this.driver.evaluate(()=>window.__e2e.glErrors()))
    }catch(error){step.ok=false;step.note=[step.note,reason(error)].filter(Boolean).join('. ')}
    step.seconds=(Date.now()-from)/1000
    this.steps.push(step)
    this.log(step)
    return step
  }

  async run(url){
    const opened=await this.step('title',()=>this.title(url))
    const started=opened.ok&&await this.step('start',()=>this.start())
    if(!started?.ok)return this
    for(const [name,action,options] of this.script()){
      if(!this.driver.alive())throw Error('The browser closed before the step '+name)
      await this.step(name,action,options)
    }
    return this
  }
  script(){
    return [
      ['look',()=>this.lookAround()],
      ['drop',()=>this.drop()],
      ['idle',()=>this.idle()],
      ['walk',()=>this.walk()],
      ['sprint',()=>this.sprint()],
      ['jump',()=>this.jump()],
      ['fly',()=>this.fly()],
      ['collapse',()=>this.collapse()],
      ['after',()=>this.after()],
      ['meteor',()=>this.meteor()],
      ['grapple',()=>this.grapple()],
      ['katana',()=>this.blade(6)],
      ['chainsaw',()=>this.blade(7)],
      ['axe',()=>this.blade(8)],
      ['machine-gun',()=>this.ranged(5,south)],
      ['cutter',()=>this.ranged(2,beside)],
      ['street-collapse',()=>this.streetCollapse()],
      ['map',()=>this.map()],
      ['teleport',()=>this.teleport()],
      ['slow-motion',()=>this.slowMotion()],
      ['pause',()=>this.pauseGame()],
      ['settings',()=>this.settings()],
      ['resume',()=>this.resume()],
      ['lighting',()=>this.lighting()],
      ['capture',()=>this.captureImage(),{shot:false}],
      ['restart',()=>this.restart()]
    ]
  }

  async title(url){
    await this.driver.open(url)
    for(let i=0;i<300&&!await this.driver.evaluate(()=>window.__e2e?.menuAt).catch(()=>0);i++)await pause(50)
    const hud=await this.pilot.hud()
    if(hud.screen!=='menu')throw Error('The title screen did not appear')
    this.version=hud.version.match(/[\d.]+/)?.[0]??''
    // The day is chosen already, see probe.js.
    if(this.look!=='day')await this.setUp({look:lookNames[this.look]})
    return [hud.version,hud.last].filter(Boolean).join('. ')
  }
  async setUp({look,quality}){
    await this.pilot.click('[data-screen="pause"] #pause-list [data-command="settings"],[data-screen="menu"] #main-list [data-command="settings"]')
    await this.pilot.until(h=>h.panel,1500,'Settings did not open')
    if(quality)await this.pilot.choose('[name="quality"]',quality)
    if(look)await this.pilot.choose('[name="look"]',await this.optionFor('look',look))
    return this.driver.evaluate(()=>['look','quality'].map(name=>
      document.querySelector('[name="'+name+'"]').selectedOptions[0].textContent.trim()).join(', '))
  }
  optionFor(name,label){
    return this.driver.evaluate(([name,label])=>
      [...document.querySelector('[name="'+name+'"]').options].find(o=>o.textContent.includes(label))?.value,[name,label])
  }
  async closePanel(){
    await this.pilot.press('Escape')
    await this.pilot.until(h=>!h.panel,1500,'Settings did not close')
  }
  async start(){
    if((await this.pilot.hud()).panel)await this.closePanel()
    await this.pilot.click('[data-command="free"]')
    await this.firstFrame()
    this.loads=await this.driver.evaluate(()=>({menu:window.__e2e.menuAt,start:window.__e2e.playAt-window.__e2e.clickAt}))
    const hud=await this.pilot.capture(plaza.pitch)
    if(Math.abs(hud.height-plaza.y)>2)throw Error('Play began at '+hud.height+' m instead of '+plaza.y+' m')
    await pause(500)
    this.heap.start=await this.driver.heap()
    this.page=findPage(this.driver.pid)
    return 'first frame after '+Math.round(this.loads.start)+' ms'
  }
  async firstFrame(){
    for(let i=0;i<600;i++){
      const state=await this.driver.evaluate(()=>({at:window.__e2e.playAt,issue:window.__e2e.hud().issue}))
      if(state.at)return
      if(state.issue)throw Error(state.issue)
      await pause(50)
    }
    throw Error('No playable frame within 30 s')
  }

  async lookAround(){
    const {pose}=await this.pilot.hud()
    await this.pilot.face(pose.yaw+.75,.12,500)
    await this.pilot.face(pose.yaw-.5,-.1,600)
    return 'turned 72 degrees and back'
  }
  async drop(){
    const {pilot}=this
    await pilot.press('KeyF')
    // The elevated railway runs below the start. Its track is a landing as well.
    const {height}=await pilot.until(h=>h.ground,6000,'The player did not land')
    await pilot.face(0,.02,200)
    // Leave the traffic lane for the pavement beside the plaza, past the row of
    // solid objects along the kerb. Slow frames cover less ground per press.
    let {hud}=await pilot.travel(['KeyD'],950)
    for(let i=0;i<9&&hud.pose.x<10.3;i++)hud=(await pilot.travel(['KeyD'],120)).hud
    if(height>3)await pilot.until(h=>h.ground&&h.height<=3,4000,'The player did not get down from the track')
    return 'standing at '+Math.round(hud.pose.x)+', '+Math.round(hud.pose.z)
  }
  async idle(){
    await this.measure('idle',()=>this.wait(5))
    const hud=await this.pilot.hud()
    return hud.fps+', armor '+hud.armor
  }
  async walk(){
    const {metres,hud}=await this.pilot.travel(['KeyW'],1300)
    if(metres<5||!hud.ground)throw Error('Walked only '+metres.toFixed(1)+' m')
    return metres.toFixed(1)+' m'
  }
  async sprint(){
    const {metres}=await this.pilot.travel(['ShiftLeft','KeyW'],1100)
    if(metres<9)throw Error('Sprinted only '+metres.toFixed(1)+' m')
    return metres.toFixed(1)+' m'
  }
  async jump(){
    const from=await this.pilot.hud()
    await this.pilot.press('Space',60)
    const hud=await this.pilot.until(h=>h.height>from.height,900,'Space did not lift the player')
    return 'rose to '+hud.height+' m'
  }
  async fly(){
    await this.pilot.face(0,.1,150)
    const {climb,metres}=await this.pilot.travel(['Space','ShiftLeft','KeyW'],1500)
    if(climb<25)throw Error('Climbed only '+climb+' m')
    return 'up '+climb+' m, forward '+Math.round(metres)+' m'
  }

  // The first-flight example from the README: two bolts, a floor below the
  // opening view, bring the upper half of the tower down.
  async collapse(){
    const {pilot}=this
    await pilot.returnToPlaza()
    await pilot.press('Digit1')
    await pilot.aim(north,200)
    const before=await pilot.hud()
    let bolts=0
    await this.measure('collapse',async()=>{
      bolts=await this.fireUntilFall(before.floors)
      await this.wait(.5)
      await this.shoot('collapse-early')
      await this.wait(1.5)
      await this.shoot('collapse-late')
      await this.wait(3.6)
    })
    return this.fallen('collapse',before,bolts)
  }
  // Chance decides whether the second bolt is enough. A player adds another
  // one when the tower still stands, and so does the tester.
  async fireUntilFall(floors){
    let bolts=0
    while(bolts<8){
      const next=bolts?1:2
      await this.pilot.shots(next)
      bolts+=next
      if(await this.pilot.until(h=>h.floors-floors>=4,1600,'').catch(()=>null))break
    }
    return bolts
  }
  // How much came down decides how much work the phase was, so keep the number.
  async fallen(phase,before,bolts){
    const hud=await this.pilot.hud(),floors=this.floors[phase]=hud.floors-before.floors
    if(floors<4)throw Error(bolts+' bolts removed only '+floors+' floors')
    return bolts+' bolts, '+floors+' floors, armor '+hud.armor+', '+hud.stars+' stars'
  }
  async after(){
    await this.measure('after',()=>this.wait(4))
    return (await this.pilot.hud()).fps
  }
  async meteor(){
    const {pilot}=this
    await pilot.equip(4)
    await pilot.aim(road,250)
    const before=await pilot.hud()
    await this.measure('meteor',async()=>{
      await pilot.fire(60)
      await pause(1100)
      await this.shoot('meteor-impact')
      await pause(1300)
    })
    // Without a star there is no haul. Then the list behind B has to count more.
    const hud=await pilot.hud(),lost=hud.losses-before.losses
    if(gain(before,hud)<=0&&lost<=0)throw Error('The meteors did no damage')
    return told(before,hud)+', '+lost+' more in the list'
  }
  async grapple(){
    const {pilot}=this
    await pilot.aim(crown,250)
    const from=await pilot.hud()
    let during
    await pilot.hold(['KeyQ'],0,async()=>{
      during=await pilot.until(h=>/Grappling/.test(h.motion),900,'Q did not attach a grapple')
      await pause(700)
    })
    await pause(130)
    const metres=pilot.distance(await pilot.hud(),from.pose)
    if(metres<10)throw Error('The grapple moved the player only '+metres.toFixed(1)+' m')
    return during.motion+', '+Math.round(metres)+' m'
  }

  // The hand tools need a wall within two metres. Falling debris may have opened
  // the shop front, so walk on until something solid is in reach. A passer-by
  // is in reach too and may leap aside before the axe comes down, so a blow
  // that met nothing counts as a failure only at the third attempt.
  async blade(slot){
    const {pilot}=this
    if(slot===6){
      await pilot.jumpTo(wall.x,wall.z)
      await pilot.face(Math.PI,0,150)
    }
    await pilot.equip(slot)
    const {tool}=await pilot.until(h=>h.reach,900,'Slot '+slot+' is not a hand tool')
    for(let blows=1;blows<=3;blows++){
      const contact=await this.blow(tool)
      if(contact)return tool+': '+contact+(blows>1?' at blow '+blows:'')
    }
    throw Error('The '+tool+' touched nothing')
  }
  async blow(tool){
    const {pilot}=this
    if((await pilot.hud()).reach!=='In reach')await pilot.hold(['KeyW'],0,()=>
      pilot.until(h=>h.reach==='In reach',4000,'No wall within reach of the '+tool))
    // The contact of the tool before has to fade first.
    await pilot.until(h=>!/hit$/i.test(h.prompt),4000,'The last contact stayed on screen')
    let met=null
    await pilot.fire(0,async()=>{met=await pilot.until(h=>/hit$/i.test(h.prompt),1500,'').catch(()=>null)})
    return met?.prompt
  }
  // A few rounds into a wall show only in the haul, and that begins with the first star. It
  // comes after fifteen seconds of the city, and each journey by map begins them again. So
  // wait before the journey. A busy machine needs much longer for them by the clock.
  async ranged(slot,target){
    const {pilot}=this
    await pilot.until(h=>h.damage||h.stars,45000,'No star came after all the damage')
    if(slot===5)await pilot.jumpTo(pavement.x,pavement.z)
    await pilot.equip(slot)
    const before=await pilot.aim(target,200)
    await pilot.fire(900)
    const hud=await pilot.until(h=>gain(before,h)>0,2500,before.tool+' did no damage')
    return hud.tool+': '+told(before,hud)
  }
  // Stand on the pavement while the tower across the street comes down. The
  // gravity well usually does it alone, otherwise finish with the bolts.
  async streetCollapse(){
    const {pilot}=this
    await pilot.equip(3)
    const before=await pilot.aim(south,200)
    let bolts=0
    await this.measure('street',async()=>{
      await pilot.fire(60)
      const fell=await pilot.until(h=>h.floors-before.floors>=4,6000,'').catch(()=>null)
      if(!fell){
        await pilot.equip(1)
        bolts=await this.fireUntilFall(before.floors)
      }
      await this.wait(.7)
      await this.shoot('street-falling')
      await this.wait(3)
    })
    return 'gravity well and '+await this.fallen('street',before,bolts)
  }

  async map(){
    await this.pilot.openMap()
    await this.pilot.choose('#map-place','Linden Gardens')
    const hud=await this.pilot.until(h=>/Linden Gardens/.test(h.place),1200,'The list did not select a landmark')
    return hud.place.replace(/\s+/g,' ')
  }
  async teleport(){
    const hud=await this.pilot.reappear('street')
    if(Math.hypot(hud.pose.x+28,hud.pose.z+588)>45)throw Error('Arrived at '+Math.round(hud.pose.x)+', '+Math.round(hud.pose.z))
    return 'Northbank at '+Math.round(hud.pose.x)+', '+Math.round(hud.pose.z)
  }
  async slowMotion(){
    const {pilot}=this
    await pilot.press('KeyT')
    await pilot.until(h=>/Slow motion/.test(h.motion),900,'T did not slow time')
    await pause(400)
    await this.shoot('slowed')
    await pilot.press('KeyT')
    await pilot.until(h=>!/Slow motion/.test(h.motion),900,'T did not restore time')
    return 'on and off'
  }
  async pauseGame(){
    await this.pilot.press('Escape')
    const {safe,open}=await this.pilot.until(h=>h.screen==='pause',1500,'Escape did not pause')
    return ['paused',safe,open].filter(Boolean).join('. ')
  }
  async settings(){
    return this.setUp({look:lookNames.gold,quality:'medium'})
  }
  async resume(){
    const {pilot}=this
    await this.closePanel()
    await pilot.click('[data-command="resume"]')
    await pilot.until(h=>h.screen==='playing',1500,'Resume did not continue')
    await pilot.capture(0)
    await pilot.press('KeyJ')
    const {meter}=await pilot.until(h=>/Golden hour.*(medium|low)/i.test(h.meter),2500,'The new look or quality did not apply')
    return meter.split('\n')[0].replace(/\s+/g,' ')
  }
  async lighting(){
    const {pilot}=this,lines=[]
    // The step before chose the golden hour. G goes on from there.
    for(const name of ['rain','night','storm']){
      await pilot.press('KeyG')
      const {meter}=await pilot.until(h=>h.meter.includes(lookNames[name]),1500,'G did not change the lighting to '+name)
      await pause(300)
      await this.shoot(name)
      lines.push(meter.split('\n')[0].replace(/\s+/g,' '))
    }
    await pilot.chooseLook('day')
    await pilot.until(h=>/Clear daylight/.test(h.meter),1500,'G did not return to daylight')
    await pilot.press('KeyJ')
    return lines.join(', ')
  }
  async captureImage(){
    const {saved}=this.driver,before=saved.length
    await this.pilot.press('KeyK')
    for(let i=0;i<100&&saved.length===before;i++)await pause(50)
    if(saved.length===before)throw Error('K saved no picture')
    this.captured=saved.at(-1)
    return 'saved a PNG'
  }
  async restart(){
    const {pilot}=this
    this.heap.end=await this.driver.heap()
    await pilot.press('Escape')
    await pilot.until(h=>h.screen==='pause',1500,'Escape did not pause')
    await this.setUp({look:lookNames[this.look],quality:'high'})
    await this.closePanel()
    await this.driver.evaluate(()=>{window.__e2e.playAt=0})
    await pilot.click('[data-command="restart"]')
    await this.firstFrame()
    this.loads.restart=await this.driver.evaluate(()=>window.__e2e.playAt-window.__e2e.clickAt)
    const hud=await pilot.capture(plaza.pitch)
    const kept=['damage','haul','floors','towers','stars'].filter(name=>hud[name]).map(name=>hud[name]+' '+name)
    if(kept.length)throw Error('The new city kept '+kept.join(', '))
    if(Math.abs(hud.height-plaza.y)>2)throw Error('Play began at '+hud.height+' m')
    await pause(400)
    this.heap.restart=await this.driver.heap()
    return 'clean city after '+Math.round(this.loads.restart)+' ms'
  }
}
