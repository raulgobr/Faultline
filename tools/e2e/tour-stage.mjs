// One chapter of the tour: a fresh city, a clock that runs with the city, checks
// that add up, and pictures. What a chapter does is in the tour-*.mjs files.
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {decodePng} from './image.mjs'
import {Hands} from './tour-hands.mjs'
import {cityClock,clockIn} from './tour-slack.mjs'
import {pause} from './wait.mjs'

const BUTTONS=['left','right']
// The build does not have this feature yet. That is no failure.
export class Skip extends Error{}
const round=v=>Math.round(v*10)/10

// A chapter that ran out of time cannot be stopped from outside. Its next key,
// click or question throws instead, so it never disturbs the chapter after it.
export function leash(driver){
  const held=new Set()
  const own={over:false,held,release:async()=>{
    own.over=true
    for(const code of held)await (BUTTONS.includes(code)?driver.mouseUp(code):driver.keyUp(code)).catch(()=>{})
    held.clear()
  }}
  for(const name of Object.keys(driver)){
    if(typeof driver[name]!=='function')Object.defineProperty(own,name,{get:()=>driver[name]})
    else own[name]=(...args)=>{
      if(own.over)return Promise.reject(Error('The chapter is over'))
      if(name==='keyDown')held.add(args[0])
      if(name==='keyUp')held.delete(args[0])
      if(name==='mouseDown')held.add(args[0]??'left')
      if(name==='mouseUp')held.delete(args[0]??'left')
      return driver[name](...args)
    }
  }
  return own
}

export class Stage{
  // `sandbox`: plays in the free sandbox, where everything is open and has its button.
  constructor(driver,{name,out,limit,sandbox=false}){
    this.driver=leash(driver)
    this.hands=new Hands(this.driver)
    Object.assign(this,{name,out,limit,sandbox,notes:[],failed:[],pictures:[],holds:[]})
  }
  // Runs in the page. It may use window.__tour, and returns plain data.
  ask(fn,arg){return this.driver.evaluate(fn,arg)}
  state(){return this.hands.state()}
  note(text){if(text)this.notes.push(text)}
  // A chapter goes on after a failed check, so that one run tells everything.
  check(ok,text,why){
    if(ok)this.note(text)
    else this.failed.push('not '+text+(why===undefined?'':' ('+why+')'))
    return !!ok
  }
  must(ok,text,why){
    if(!this.check(ok,text,why))throw Error('')
  }
  need(ok,feature){
    if(!ok)throw new Skip(feature)
  }

  // Open the game, or take a new city if one of the same kind is already running.
  async fresh(url){
    const {driver,hands}=this
    const again=await this.again().catch(()=>false)
    if(!again){
      await driver.open(url)
      await this.wall(()=>this.ask(()=>window.__e2e?.menuAt).catch(()=>0),20,'The title screen did not appear')
      await this.begin()
    }
    await this.wall(()=>this.ask(()=>{
      const {issue}=window.__e2e.hud()
      if(issue)throw Error(issue)
      return window.__e2e.playAt&&window.__tour.state()?.time>0
    }),40,'No city to play in')
    await hands.capture(-.28)
    // Loading is not part of the frame times. The limit is for this city, not for
    // the one before it.
    this.from=await this.ask(()=>performance.now())
    hands.limit=this.limit
  }
  // The first button of the title page begins a run. Up to 0.16.0 that was the free sandbox
  // as well, and there was no other.
  async begin(){
    const first=()=>this.hands.click('#main-list button')
    return this.sandbox?this.hands.push('free sandbox').catch(first):first()
  }
  // Go on in the city of the chapter before. The limit counts from here.
  async goOn(url){
    const state=await this.ask(()=>window.__tour?.state()??null).catch(()=>null)
    if(!state)return this.fresh(url)
    this.from=await this.ask(()=>performance.now())
    this.hands.limit=state.time+this.limit
  }
  async again(){
    const {hands}=this,hud=await hands.hud()
    if(hud.issue||!['playing','pause'].includes(hud.screen))return false
    if(this.sandbox!==(await this.ask(()=>window.__tour.run()?.arena.score.mode)==='sandbox'))return false
    if(hud.map)await hands.press('Escape')
    if(hud.screen==='playing')await hands.press('Escape')
    await hands.until(h=>h.screen==='pause',2500,'Escape did not pause')
    await this.ask(()=>{window.__e2e.playAt=0})
    await hands.click('[data-command="restart"]')
    return true
  }

  async wall(test,seconds,message){
    const end=clockIn(seconds)
    for(;;){
      const value=await test()
      if(value)return value
      if(Date.now()>end)throw Error(message)
      await pause(60)
    }
  }
  // Seconds of the city. It runs slower than the clock on a busy machine, and
  // four times slower in slow motion.
  async wait(seconds){
    const {time}=await this.state()
    return this.until(s=>s.time>=time+seconds,seconds+1,'')
  }
  // `test` gets the state, or whatever `fn` returns from inside the page.
  // Returns null when nothing happened, unless there is a message to fail with.
  async until(test,seconds,message,fn,arg){
    const from=await this.state(),over=cityClock(from.time,seconds)
    for(;;){
      const value=fn?await this.ask(fn,arg):await this.state()
      if(value&&(!test||test(value)))return value
      const {time}=await this.state()
      if(over(time)){
        if(message)throw Error(message)
        return null
      }
      await pause(60)
    }
  }
  events(since,...kinds){
    return this.ask(([since,kinds])=>window.__tour.since(since,...kinds),[since,kinds])
  }
  stars(n){return this.ask(n=>window.__tour.stars(n),n)}

  async shoot(label){
    const from=await this.ask(()=>performance.now()),file=join(this.out,this.name+'-'+(this.pictures.length+1)+'-'+label+'.png')
    const png=await this.driver.screenshot()
    writeFileSync(file,png)
    this.pictures.push(file)
    this.holds.push([from,await this.ask(()=>performance.now())])
    return {file,get image(){return decodePng(png)}}
  }
  // A look at the screen that is not kept.
  async peek(){
    const from=await this.ask(()=>performance.now()),png=await this.driver.screenshot()
    this.holds.push([from,await this.ask(()=>performance.now())])
    return decodePng(png)
  }
  // Bolts into a tower until its floors come off. Returns how many did.
  async fell(target,{seconds=9,floors=4,bolts=9}={}){
    const {hands}=this,{counts,time}=await this.state(),over=cityClock(time,seconds)
    const lost=async()=>(await this.state()).counts.floors-counts.floors
    await hands.equip(1)
    for(let i=0;i<bolts&&!over((await this.state()).time);i++){
      await hands.aim(target,i?0:150)
      await hands.shots(1)
      if(i&&await lost()>=floors)break
    }
    return lost()
  }
  // On foot and standing, wherever the last step ended.
  reachGround(){return this.hands.land()}
  distance(a,b){return round(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]))}
}
