// Frame rate of two builds in the same 45 seconds: a walk along the street, two
// towers that come down, and a fight at five stars.
//   node tools/e2e/rate.mjs old.html new.html --rounds=2
// The builds take turns, so a machine that gets busier hurts both. The time on
// the processor per frame hardly depends on other programs, trust it first.
// For up to 80 seconds after the start of a browser the graphics driver goes on
// compiling shaders on threads of its own. With --warm a first game passes that time,
// and only the second one counts.
import {accessSync,mkdirSync,readFileSync} from 'node:fs'
import {availableParallelism,loadavg,tmpdir} from 'node:os'
import {basename,dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {openChrome} from './chrome.mjs'
import {findPage,mainThreadMs} from './cpu.mjs'
import {openFirefox} from './firefox.mjs'
import {crowded,phaseStats,table} from './report.mjs'
import {Stage} from './tour-stage.mjs'
import {pause,within} from './wait.mjs'

const here=dirname(fileURLToPath(import.meta.url)),openers={firefox:openFirefox,chrome:openChrome}
const usage=`Usage: node tools/e2e/rate.mjs <old.html> [new.html] [--browser=firefox] [--rounds=1] [--w=1879] [--h=922] [--warm]`
// Points inside the two towers, see session.mjs, and the pavement between them.
const north=[25.5,37.5,31.4],south=[20,8,124.4],corner=[10.5,101.5]
const phases={street:10,collapse:15,fight:20} // seconds
const WARM=100                                // seconds of the first game with --warm

function readOptions(argv){
  const options={files:[],browser:'firefox',rounds:1,w:1879,h:922,warm:false}
  for(const argument of argv){
    const [,name,value]=argument.match(/^--(\w+)=(.+)$/)??[]
    if(!argument.startsWith('--'))options.files.push(resolve(argument))
    else if(argument==='--warm')options.warm=true
    else if(name==='browser'&&openers[value])options.browser=value
    else if(['rounds','w','h'].includes(name)&&Number(value)>0)options[name]=Number(value)
    else throw Error('Unknown option '+argument)
  }
  if(!options.files.length||options.files.length>2)throw Error('Give one or two game files')
  options.files.forEach(file=>accessSync(file))
  return options
}

class Meter{
  constructor(driver,stage){Object.assign(this,{driver,stage,spans:[],cpu:{},city:{}})}
  async measure(name,action){
    const read=()=>this.driver.evaluate(()=>[performance.now(),window.__tour.run().arena.time])
    this.page??=findPage(this.driver.pid)
    const [from,time]=await read(),spent=mainThreadMs(this.page)
    const result=await action()
    const [to,later]=await read()
    this.spans.push([name,from,to])
    this.cpu[name]=(this.cpu[name]??0)+mainThreadMs(this.page)-spent
    const city=this.city[name]??=[0,0]
    city[0]+=later-time;city[1]+=(to-from)/1000
    return result
  }
  async stats(){
    const samples=await this.driver.evaluate(()=>{const {frames,long,longTasks}=window.__e2e;return {frames,long,longTasks}})
    const stats=phaseStats({...samples,spans:this.spans,holds:[],cpu:this.cpu})
    for(const [name,[city,wall]] of Object.entries(this.city))stats[name].speed=Math.round(100*city/wall)
    return stats
  }
}
const until=async(end,action)=>{while(Date.now()<end)await action();return true}

async function street(hands,seconds){
  const end=Date.now()+seconds*1000
  await hands.driver.keyDown('KeyW')
  try{
    for(let turn=0;Date.now()<end;turn++){
      await hands.turn([.9,-.5,1.1,-1.5][turn%4],0,700)
      await pause(Math.min(900,Math.max(0,end-Date.now())))
    }
  }finally{await hands.driver.keyUp('KeyW')}
}
// Bolts into the tower, until its floors come off.
async function fell(stage,target,seconds){
  const {hands}=stage,end=Date.now()+seconds*1000,{counts}=await stage.state()
  await hands.equip(1)
  for(let bolts=0;bolts<8&&Date.now()<end-2500;bolts++){
    await hands.aim(target,bolts?0:150)
    await hands.shots(1)
    if(bolts&&(await stage.state()).counts.floors-counts.floors>=4)break
  }
  await until(end,()=>pause(50))
}
// Bursts at whoever is nearest, always on the move. Returns the most enemies
// that were there at once: a fight against nobody says nothing.
async function fight(stage,seconds){
  const {hands}=stage,end=Date.now()+seconds*1000
  let most=0
  await hands.equip(5)
  for(let i=0;Date.now()<end;i++){
    await hands.driver.keyDown(i%2?'KeyA':'KeyD')
    try{
      await hands.follow(()=>{
        const {arena,player}=__tour.run(),near=arena.response.units.filter(u=>u.hp>0)
          .sort((a,b)=>a.p.distanceToSquared(player.eye)-b.p.distanceToSquared(player.eye))[0]
        return near?[near.p.x,near.p.y,near.p.z]:null
      },null,120)
      await hands.fire(650)
      most=Math.max(most,(await stage.state()).units)
      await pause(Math.min(350,Math.max(0,end-Date.now())))
    }finally{await hands.driver.keyUp(i%2?'KeyA':'KeyD')}
  }
  return most
}

// A whole game, from the menu to the fight. Returns the most enemies at once.
async function game(file,stage,meter){
  const {hands}=stage
  await stage.fresh(pathToFileURL(file).href)
  await hands.jumpTo(...corner)
  await pause(1500)
  await meter.measure('street',()=>street(hands,phases.street))
  await hands.returnToPlaza()
  await meter.measure('collapse',()=>fell(stage,north,phases.collapse/2))
  await hands.jumpTo(...corner)
  await meter.measure('collapse',()=>fell(stage,south,phases.collapse/2))
  await stage.stars(5)
  await pause(5000)
  return meter.measure('fight',()=>fight(stage,phases.fight))
}

async function play(file,options){
  const scripts=['tour-probe.js','probe.js'].map(name=>readFileSync(join(here,name),'utf8'))
  const downloads=join(tmpdir(),'faultline-rate'),busy=[loadavg()[0]]
  mkdirSync(downloads,{recursive:true})
  const driver=await openers[options.browser]({width:options.w,height:options.h,downloads,
    probe:['window.__quiet=true',...scripts].join(';\n')})
  try{
    const stage=new Stage(driver,{name:'rate',out:downloads}),{hands}=stage,meter=new Meter(driver,stage)
    if(options.warm){
      const end=Date.now()+WARM*1000
      await game(file,stage,{measure:(_,action)=>action()})
      await pause(Math.max(0,end-Date.now()))
    }
    const enemies=await game(file,stage,meter)
    const stats=await meter.stats(),{counts}=await stage.state(),{version}=await hands.hud()
    busy.push(loadavg()[0])
    return {file,name:version.match(/v[\d.]+/)?.[0]??basename(file),busy,stats,floors:counts.floors,enemies,
      errors:driver.issues.filter(i=>i.kind!=='warning').map(i=>i.text)}
  }finally{await driver.close()}
}

function report(runs){
  const rows=[['','','fps','median','slow 5 %','worst','script','slow 5 %','cpu/frame','city speed','load']]
  for(const phase of Object.keys(phases))for(const {name,stats,busy} of runs){
    const p=stats[phase]
    rows.push([phase,name,p.fps,p.median,p.p95,p.worst,p.workMedian,p.workP95,p.cpu,p.speed+' %',
      busy.map(v=>v.toFixed(1)).join(' to ')])
  }
  return table(rows,['left','left'])
}

let options
try{options=readOptions(process.argv.slice(2))}
catch(error){console.error(error.message+'\n\n'+usage);process.exit(2)}
const runs=[]
let failed=false
for(let round=0;round<options.rounds;round++)for(const file of round%2?options.files.toReversed():options.files){
  try{
    const run=await within(play(file,options),options.warm?300000:140000,'The scenario took too long')
    runs.push(run)
    console.log(run.name+'  '+file+': '+run.floors+' floors down, up to '+run.enemies+' enemies'+
      (run.errors.length?', ERRORS: '+run.errors.slice(0,3).join('; ').slice(0,400):''))
  }catch(error){
    failed=true
    console.log(file+' FAILED: '+error.message.split('\n')[0])
  }
}
if(runs.length){
  console.log('\nTimes in milliseconds, '+options.browser+', '+options.w+' x '+options.h+'\n'+report(runs))
  if(crowded(runs.flatMap(r=>r.busy),availableParallelism()))console.log('OTHER PROGRAMS WERE BUSY: compare the time on the processor, not the frame rate')
}
process.exit(failed?1:0)
