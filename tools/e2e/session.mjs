// One visit to the city, in the order in which a player gets to know it: a run from its first
// minute to the last act, the next city of the tour and the free sandbox. It acts through the
// keyboard and the mouse, and lets happen what would take a quarter of an hour, see city.mjs.
// A failed step is noted and the visit goes on.
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {LAST_ACT} from '../../src/game/districts-list.js'
import {SLOTS} from '../../src/game/slots.js'
import {books,card,cut,districts,drop,ending,fell as fall,later,lesson,offered,operations,slay,vans} from './city.mjs'
import {findPage,mainThreadMs} from './cpu.mjs'
import {plaza} from './pilot.mjs'
import {corner,fell,fight,north,south,street} from './scenes.mjs'
import {hold} from './steady.mjs'
import {standingCar} from './tour-drive.mjs'
import {marked} from './tour-haul.mjs'
import {slack} from './tour-slack.mjs'
import {Stage} from './tour-stage.mjs'
import {Wheel,getIn} from './tour-wheel.mjs'
import {pause} from './wait.mjs'

// What has to be readable on a picture of each page.
const texts={menu:['#main-list','.version'],playing:['#fps'],map:['#map-tabs'],console:['#console-tabs'],pause:['#pause h2','#pause-list'],
  end:['#end h2','#end-list'],panel:['#panel-title']}
const PAGES=['Map','Career','Statistics']
const MOST=10             // things on the screen, in peace and in a fight
const PLACES=4            // operations that the visit goes to until one is offered
// What each scene takes of the seconds in which frame rates are measured.
export const SHARES={street:.2,collapse:.3,fight:.3,forest:.1,airport:.1}
// Two places far out, where the camera stands still: the wood of Pinewood and the gates.
const COUNTRY={forest:{eye:[170,3,-1190],target:[150,14,-1330]},airport:{eye:[500,2.2,830],target:[430,6,770]}}
const flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
// Playwright puts the names of the calls in front of its messages.
const reason=error=>error.message.split('\n')[0].replace(/^(?:[\w.]+: )+/,'')
function must(ok,why){if(!ok)throw Error(why)}

export class Session{
  constructor(driver,{seconds,out,log}){
    const stage=new Stage(driver,{name:'play',out})
    Object.assign(this,{driver,stage,hands:stage.hands,seconds,out,log})
    this.steps=[];this.shots=[];this.spans=[];this.holds=[];this.glErrors=[];this.heap={};this.cpu={};this.floors={}
  }
  time(){return this.driver.evaluate(()=>performance.now())}
  // Frames between the two marks count towards the named phase.
  async measure(name,action){
    const from=await this.time(),spent=mainThreadMs(this.page)
    try{return await action(this.seconds*SHARES[name])}finally{
      this.spans.push([name,from,await this.time()])
      this.cpu[name]=(this.cpu[name]??0)+mainThreadMs(this.page)-spent
    }
  }
  // Taking a picture stalls the page. Remember when, so the report can leave
  // those frames out of the timings.
  async shoot(name){
    const from=await this.time()
    const overlays=await this.driver.evaluate(texts=>{
      const hud=window.__e2e.hud(),half=document.getElementById('city-map').hidden?'console':'map'
      const place=hud.panel?'panel':hud.tabs.length?half:hud.screen
      return {place,boxes:window.__e2e.overlays(texts[place]??[])}
    },texts)
    const file=join(this.out,String(this.shots.length+1).padStart(2,'0')+'-'+name+'.png')
    writeFileSync(file,await this.driver.screenshot())
    this.shots.push({name,file,...overlays})
    this.holds.push([from,await this.time()])
  }
  async step(name,action){
    const step={name,ok:true,note:'',seconds:0},from=Date.now()
    try{step.note=await action()||''}
    catch(error){step.ok=false;step.note=reason(error)}
    try{
      await this.shoot(name)
      this.glErrors.push(...await this.driver.evaluate(()=>window.__e2e.glErrors()))
    }catch(error){step.ok=false;step.note=[step.note,reason(error)].filter(Boolean).join('. ')}
    step.seconds=(Date.now()-from)/1000
    this.steps.push(step)
    this.log(step)
    return step
  }

  async run(url){
    const opened=await this.step('title',()=>this.title(url)),started=opened.ok&&await this.step('start',()=>this.start())
    if(!started?.ok)return this
    for(const [name,action] of this.script()){
      if(!this.driver.alive())throw Error('The browser closed before the step '+name)
      await this.step(name,action)
    }
    return this
  }
  // For the first minute and a half the graphics driver goes on compiling shaders, so the
  // measured scenes come after everything that only has to work.
  script(){
    return [
      ['calm',()=>this.calm()],
      ['lesson',()=>this.lesson()],
      ['window',()=>this.window()],
      ['move',()=>this.move()],
      ['tools',()=>this.tools()],
      ['car',()=>this.car()],
      ['line',()=>this.line()],
      ['van',()=>this.van()],
      ['operation',()=>this.operation()],
      ['street',()=>this.street()],
      ['collapse',()=>this.collapse()],
      ['fight',()=>this.fight()],
      ['district',()=>this.district()],
      ['country',()=>this.country()],
      ['pause',()=>this.pauseGame()],
      ['last-act',()=>this.lastAct()],
      ['result',()=>this.result()],
      ['sandbox',()=>this.sandbox()]
    ]
  }

  // --- the beginning --------------------------------------------------------------
  async title(url){
    const {driver,hands,stage}=this
    await driver.open(url)
    await stage.wall(()=>driver.evaluate(()=>window.__e2e?.menuAt).catch(()=>0),20,'The title page did not appear')
    const {version}=await hands.hud(),words=await driver.evaluate(()=>window.__e2e.words('#main-list button'))
    this.version=version.match(/[\d.]+/)?.[0]??''
    must(words.some(w=>/free sandbox/i.test(w)),'No free sandbox among '+words.join(', '))
    must(!words.some(w=>/time attack/i.test(w)),'Time attack is still there')
    return version+': '+words.join(', ')
  }
  async start(){
    const {driver,hands,stage}=this
    await stage.begin()
    await this.firstFrame()
    this.loads=await driver.evaluate(()=>({menu:window.__e2e.menuAt,start:window.__e2e.playAt-window.__e2e.clickAt}))
    await hands.capture(plaza.pitch)
    const {mode,tour}=await stage.ask(books),{eye}=await stage.state()
    must(mode==='free'&&tour===1,'It began as '+mode+', city '+tour)
    must(Math.abs(eye[1]-plaza.y)<2,'Play began at '+Math.round(eye[1])+' m instead of '+plaza.y+' m')
    this.heap.start=await driver.heap()
    this.page=findPage(driver.pid)
    return 'first frame after '+Math.round(this.loads.start)+' ms'
  }
  firstFrame(){
    return this.stage.wall(()=>this.driver.evaluate(()=>{
      const {issue}=window.__e2e.hud()
      if(issue)throw Error(issue)
      return window.__e2e.playAt&&window.__tour.state()?.time>0
    }),40,'No city to play in')
  }
  // Whoever is seen waits for up to 40 seconds until the map takes him along.
  async go(x,z){
    await this.stage.stars(0)
    return this.hands.jumpTo(x,z)
  }
  async home(){
    await this.stage.stars(0)
    return this.hands.returnToPlaza()
  }
  async things(){
    const things=await this.driver.evaluate(()=>window.__e2e.things())
    must(things.length<=MOST,things.length+' things on the screen: '+things.join(', '))
    return things.length+' things on the screen: '+things.join(', ')
  }
  // The tools show up for two seconds after a change. After that only the calm screen is left.
  async calm(){
    const {driver:{saved},hands,stage}=this,before=saved.length
    await stage.wait(4)
    await hands.press('KeyK')
    for(let i=0;i<100&&saved.length===before;i++)await pause(50)
    must(saved.length>before,'K saved no picture')
    this.captured=saved.at(-1)
    const first=await stage.ask(card)
    must(first?.shown,first?'The goal "'+first.title+'" is not on the screen':'The run has no goal')
    return 'goal "'+first.title+'", '+await this.things()
  }
  // The first tower is marked. Once it is down, the goal is a district with its lamps.
  async lesson(){
    const {stage}=this,[mark]=await stage.ask(lesson)
    must(mark,'No first target is marked')
    const floors=await stage.fell((await stage.ask(marked,mark)).p,{seconds:12})
    must(floors,'The first target lost no floor')
    const next=await stage.until(c=>c?.shown&&c.lamps.length,15,'No district with lamps is the goal after that',card)
    return floors+' floors, then "'+next.title+'" with '+next.lamps.length+' lamps'
  }
  async window(){
    const {hands}=this
    await hands.press('Tab')
    const {tabs}=await hands.until(h=>h.tabs.length,2000,'Tab opened no window')
    for(const name of PAGES){
      await hands.push(name,'[role="tab"]')
      await hands.until(h=>h.tab.includes(name),1500,'The page '+name+' did not open')
      await this.shoot(name.toLowerCase())
    }
    must(tabs.length===PAGES.length,'The window has the pages '+tabs.join(', '))
    await hands.press('Tab')
    await hands.until(h=>!h.tabs.length&&h.screen==='playing',2000,'Tab did not close the window')
    await hands.capture(0)
    const {eye}=await this.go(...corner),off=Math.hypot(eye[0]-corner[0],eye[2]-corner[1])
    must(off<12,'The map put the player '+Math.round(off)+' m away from the marker')
    return tabs.join(', ')+', and the map takes the player along'
  }

  // --- hands and feet -----------------------------------------------------------------
  async metres(keys,ms){
    const {eye}=await this.stage.state()
    await this.hands.hold(keys,ms)
    const now=(await this.stage.state()).eye
    return {along:Math.round(flat(now,eye)),up:Math.round(now[1]-eye[1])}
  }
  async move(){
    const {hands}=this
    await hands.land()
    await hands.face(0,.05)
    const walk=await this.metres(['KeyW'],1200),sprint=await this.metres(['ShiftLeft','KeyW'],1200)
    must(walk.along>=4&&sprint.along>=8,'Walked '+walk.along+' m and sprinted '+sprint.along+' m')
    await hands.takeOff()
    const flight=await this.metres(['Space','ShiftLeft','KeyW'],1500)
    must(flight.up>=20,'Climbed only '+flight.up+' m')
    for(const slow of [true,false]){
      await hands.press('KeyT')
      await hands.reach(s=>!!s.slow===slow,1500,'T did not '+(slow?'slow time':'restore it'))
    }
    await hands.land()
    return 'walked '+walk.along+' m, sprinted '+sprint.along+' m, flew up '+flight.up+' m, slow motion'
  }
  async tools(){
    const {hands}=this
    for(const [i,{name,tools}] of SLOTS.entries()){
      await hands.press('Digit'+(i+1))
      await hands.reach(s=>tools.includes(s.weapon),1500,'Key '+(i+1)+' did not bring the slot '+name)
    }
    await hands.press('Digit6')
    const {weapon}=await hands.reach(s=>SLOTS[5].tools.includes(s.weapon),1500,'Key 6 did not go back to the blades')
    await hands.press('Digit6')
    await hands.reach(s=>s.weapon!==weapon&&SLOTS[5].tools.includes(s.weapon),1500,'Key 6 did not take the next blade')
    return SLOTS.map(slot=>slot.name).join(', ')
  }
  async car(){
    const {hands,stage}=this
    // Two streets west of the tower that the lesson has just felled. Beside it the rubble holds every car.
    await this.go(-104,57)
    const craft=await getIn(stage,standingCar)
    must(craft,'E got the player into no car')
    const metres=await new Wheel(stage).wander(25,{seconds:7,half:1.2})
    must(metres>8,'The '+craft.name+' drove only '+metres+' m')
    await this.shoot('driving')
    await hands.press('KeyE')
    await hands.reach(s=>!s.craft,1500,'E did not let the player out')
    return craft.name+', '+metres+' m, in and out with E'
  }

  // --- the city and its districts -----------------------------------------------------
  async street(){
    await this.go(...corner)
    await this.measure('street',seconds=>street(this.hands,seconds))
  }
  async collapse(){
    const {stage}=this
    await this.home()
    let floors=await this.measure('collapse',seconds=>fell(stage,north,seconds/2))
    await this.shoot('tower')
    await this.go(...corner)
    floors+=await this.measure('collapse',seconds=>fell(stage,south,seconds/2))
    this.floors.collapse=floors
    must(floors>=8,'Two towers lost only '+floors+' floors')
    return floors+' floors'
  }
  async line(){
    const {stage}=this,{here,list}=await stage.ask(districts),{name,lines}=list.find(d=>d.id===here)
    const {id}=lines.find(l=>l.state==='on')
    must(await stage.ask(cut,[here,id]),'The line '+id+' of '+name+' could not be cut')
    const now=await stage.until(c=>c?.shown&&c.lamps.find(l=>l.id===id)?.state==='cut',6,'The lamp '+id+' of '+name+' stayed lit',card)
    return '"'+now.title+'": '+now.lamps.map(l=>l.id+' '+l.state).join(', ')
  }
  async van(){
    const {stage}=this
    await stage.ask(later,240)
    const [van]=await stage.until(list=>list.length,40,'No van came for the cut line',vans)
    await stage.until(list=>!list.length||flat(list[0].p,van.p)>4,20,'The van stands still',vans)
    return 'one for '+van.line+', '+van.state
  }
  async operation(){
    const {hands,stage}=this,tried=[]
    let said=null
    for(const {id,p} of (await stage.ask(operations)).slice(0,PLACES)){
      await this.go(...p)
      said=await stage.until(o=>o.text,4,'',offered)
      if(said)break
      tried.push(id)
    }
    must(said,'No operation is offered at the places of '+tried.join(', '))
    await hands.press('KeyE')
    const {run}=await stage.until(o=>o.run,3,'E did not start "'+said.text+'"',offered),now=await stage.ask(card)
    await this.shoot('started')
    await stage.ask(drop)
    return '"'+said.text+'" starts '+run+', goal "'+now?.title+'"'
  }
  async fight(){
    const {stage}=this
    await this.go(...corner)
    await stage.stars(5)
    await pause(5000)
    const enemies=await this.measure('fight',seconds=>fight(stage,seconds)),things=await this.things()
    must(enemies,'Nobody came')
    return 'up to '+enemies+' enemies, '+things
  }
  // In the middle of the fight the lights go out around him. Whoever stands in the open is still
  // seen, but from now on they lose him twice as fast.
  async district(){
    const {stage}=this,{here,down,list}=await stage.ask(districts),{name,needs,lines}=list.find(d=>d.id===here)
    await stage.ask(cut,[here,...lines.filter(l=>l.state==='on').map(l=>l.id).slice(0,needs)])
    await stage.until(d=>d.down>down&&d.hides,3,name+' did not fall',districts)
    const haste=await stage.ask(()=>{const {arena,player:{eye}}=__tour.run();return arena.response.lines.haste(eye)})
    must(haste>=2,'They lose the player in the fallen '+name+' only '+haste+' times as fast')
    return name+' is down, and they lose the player there '+haste+' times as fast'
  }
  async country(){
    const {stage}=this
    await stage.stars(0)
    for(const [name,place] of Object.entries(COUNTRY)){
      await stage.ask(hold,{...place,seconds:999})
      await pause(2500)
      await this.measure(name,seconds=>pause(seconds*1000))
      await this.shoot(name)
    }
    await stage.ask(()=>{__places.pose=null})
  }
  async pauseGame(){
    const {hands}=this
    await hands.press('Escape')
    await hands.until(h=>h.screen==='pause',2000,'Escape did not pause')
    await this.shoot('paused')
    await hands.click('#pause-list [data-command="settings"]')
    await hands.until(h=>h.panel,2000,'The settings did not open')
    await this.shoot('settings')
    await hands.press('Escape')
    await hands.until(h=>!h.panel,2000,'The settings did not close')
    await hands.click('#pause-list [data-command="resume"]')
    await hands.until(h=>h.screen==='playing',2000,'The game did not go on')
    await hands.capture(0)
  }

  // --- the end --------------------------------------------------------------------------
  async lastAct(){
    const {stage}=this
    await this.home()
    await stage.ask(fall,LAST_ACT)
    await stage.until(e=>e.state==='act',6,LAST_ACT+' fallen districts began no last act',ending)
    const {level,far}=await stage.until(e=>e.goliath==='hunt',45,'Goliath did not come',ending)
    return 'Goliath is '+Math.round(far)+' m away, '+level+' stars'
  }
  async result(){
    const {driver,hands,stage}=this
    must(await stage.ask(slay)==='falling','Goliath did not fall')
    await hands.until(h=>h.screen==='end',60000*slack(),'No result page after the fall of Goliath')
    await this.shoot('end')
    const [words]=await driver.evaluate(()=>window.__e2e.words('#end'))
    this.heap.end=await driver.heap()
    await driver.evaluate(()=>{window.__e2e.playAt=0})
    await hands.push('next city')
    await this.firstFrame()
    this.loads.restart=await driver.evaluate(()=>window.__e2e.playAt-window.__e2e.clickAt)
    await hands.capture(plaza.pitch)
    const {tour,buildings,down}=await stage.ask(books)
    must(tour===2&&!buildings&&!down,'City '+tour+' of the tour began with '+buildings+' buildings and '+down+' districts down')
    this.heap.restart=await driver.heap()
    return words.slice(0,160)
  }
  async sandbox(){
    const {driver,hands,stage}=this
    await hands.press('Escape')
    await hands.until(h=>h.screen==='pause',2000,'Escape did not pause')
    await hands.click('#pause-list [data-command="menu"]')
    await hands.until(h=>h.screen==='menu',2500,'The title page did not come back')
    await driver.evaluate(()=>{window.__e2e.playAt=0})
    await hands.push('free sandbox')
    await this.firstFrame()
    await hands.capture(plaza.pitch)
    const before=await stage.ask(books)
    must(before.mode==='sandbox','It began as '+before.mode)
    const lost=await fell(stage,north,8),{points,earned}=await stage.ask(books)
    must(lost,'No floor fell')
    must(!points&&earned===before.earned,'The free sandbox paid '+(points||earned-before.earned)+' points')
    const count=selector=>driver.evaluate(selector=>window.__e2e.words(selector).length,selector)
    await hands.press('KeyU')
    await stage.wall(()=>count('[data-id]'),5,'The free sandbox has no page with buttons')
    must(await count('[data-id="quake"]'),'No button starts an earthquake')
    return lost+' floors and no points, '+await count('[data-id]')+' buttons'
  }
}
