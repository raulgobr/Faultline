// What the big events cost the processor, each in a fresh city: disasters, fires,
// weather, Goliath together with all forces of seven stars, the airport at work, a
// burning wood, the breaking dam and the explosion of the power station.
//   node tools/e2e/strain.mjs game.html [--browser=firefox] [--only=quake,boss] [--out=dir]
// `script` is the time of the page per picture, `step` the part of the simulation,
// `cpu` the main thread as the kernel counts it, which hardly depends on other
// programs. A picture of every event tells what was measured.
import {accessSync,mkdirSync,readFileSync} from 'node:fs'
import {loadavg,tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {openChrome} from './chrome.mjs'
import {findPage} from './cpu.mjs'
import {openFirefox} from './firefox.mjs'
import {table} from './report.mjs'
import {cost,hold} from './steady.mjs'
import {Stage} from './tour-stage.mjs'
import {pause} from './wait.mjs'

const here=dirname(fileURLToPath(import.meta.url)),openers={firefox:openFirefox,chrome:openChrome}
const roof={eye:[14,62,112],target:[8,24,10]},plaza={eye:[14,3,104],target:[4,12,30]}

// `begin` runs in the page and gets `arg`. After `after` seconds of the city, or as
// soon as `until` is true, the pictures of the next `seconds` are measured.
const strike=kind=>__tour.run().arena.disasters.start(kind)
// Three rooms in each of the four houses that are nearest to the plaza.
function burn(){
  const {arena,player}=__tour.run(),far=b=>Math.hypot(b.x-8,b.z-20)
  const near=arena.city.towers.filter(b=>b.rows.length>6).sort((a,b)=>far(a)-far(b)).slice(0,4)
  for(const b of near)for(const k of [.2,.45,.7])arena.blaze.ignite(b,player.eye.clone().set(b.x,b.top*k,b.z+b.d*.5),1)
  return near.length
}
function wake(){
  const {arena}=__tour.run()
  arena.rules.stars=7
  arena.rules.invulnerable=true
  return arena.boss.summon()
}
function isHere(){
  const {arena:{boss},player:{eye}}=__tour.run()
  return boss.state==='hunt'&&Math.hypot(boss.walk.at.x-eye.x,boss.walk.at.z-eye.z)<140
}
// The open country: a wood on fire, the lake that comes down its valley and the
// explosion of the power station, all of them as if the city had done it.
function kindle(){
  const {arena,player}=__tour.run()
  let lit=0
  for(const [x,z] of [[150,-1262],[176,-1256],[126,-1268]])lit+=arena.wildfire.ignite(player.eye.clone().set(x,0,z),10,false,true)
  return lit
}
function crack(){
  const {reservoir}=__tour.run().arena
  reservoir.crack()
  return reservoir.state==='cracked'
}
function melt(){
  const {reactor}=__tour.run().arena
  reactor.lose(null,true)
  return reactor.state==='critical'
}
const events={
  calm:{at:plaza},
  night:{at:plaza,look:'night'},
  storm:{at:plaza,look:'storm',after:8},
  quake:{at:roof,begin:strike,arg:'quake',after:5},
  tornado:{at:roof,begin:strike,arg:'tornado',after:12},
  flood:{at:roof,begin:strike,arg:'flood',after:35},
  blaze:{at:roof,begin:burn,after:30},
  boss:{at:roof,begin:wake,until:isHere,after:90,seconds:20},
  apron:{at:{eye:[500,2.2,830],target:[430,6,770]},after:5,seconds:15},
  woods:{at:{eye:[170,3,-1190],target:[150,14,-1330]},begin:kindle,after:45,seconds:15},
  dam:{at:{eye:[512,40,-1200],target:[505,17,-1355]},begin:crack,until:()=>__tour.run().arena.reservoir.broken,after:90,seconds:20},
  reactor:{at:{eye:[330,60,-250],target:[580,24,-410]},begin:melt,until:()=>__tour.run().arena.reactor.state==='blast',after:60,seconds:20}
}

function readOptions(argv){
  const options={file:null,browser:'firefox',w:1879,h:922,seconds:10,only:Object.keys(events),out:join(tmpdir(),'faultline-strain')}
  for(const argument of argv){
    const [,name,value]=argument.match(/^--(\w+)=(.+)$/)??[]
    if(!argument.startsWith('--'))options.file=resolve(argument)
    else if(name==='browser'&&openers[value])options.browser=value
    else if(name==='only')options.only=value.split(',')
    else if(name==='out')options.out=resolve(value)
    else if(['w','h','seconds'].includes(name)&&Number(value)>0)options[name]=Number(value)
    else throw Error('Unknown option '+argument)
  }
  if(!options.file)throw Error('Give a game file')
  accessSync(options.file)
  for(const name of options.only)if(!events[name])throw Error('Unknown event '+name)
  return options
}

async function changeLook(stage,look){
  for(let i=0;i<8;i++){
    if(await stage.ask(()=>__tour.run().arena.look)===look)return
    await stage.hands.press('KeyG')
    await pause(250)
  }
  throw Error('G did not bring the look '+look)
}
async function run(stage,page,name,options){
  const {at,look='day',begin,arg,until,after=1,seconds=options.seconds}=events[name]
  await stage.fresh(pathToFileURL(options.file).href)
  await changeLook(stage,look)
  await stage.ask(hold,{...at,seconds:999})
  await stage.wait(1.5)
  if(begin&&!await stage.ask(begin,arg))throw Error('It did not begin')
  if(until)await stage.until(ok=>ok,after,'It did not come',until)
  else await stage.wait(after)
  const row=await cost(stage.driver,page(),seconds)
  await stage.shoot(name)
  return row
}

let options
try{options=readOptions(process.argv.slice(2))}
catch(error){console.error(error.message);process.exit(2)}
mkdirSync(options.out,{recursive:true})
const probe=['window.__quiet=true',...['tour-probe.js','probe.js'].map(name=>readFileSync(join(here,name),'utf8'))].join(';\n')
const driver=await openers[options.browser]({width:options.w,height:options.h,downloads:options.out,probe})
const rows=[['','fps','script','slow 5 %','slow 1 %','worst','step','rest','cpu','load']],f=v=>v.toFixed(1)
let failed=false,found
try{
  const page=()=>found??=findPage(driver.pid)
  for(const name of options.only){
    const stage=new Stage(driver,{name:'strain',out:options.out})
    try{
      const p=await run(stage,page,name,options)
      rows.push([name,p.fps,f(p.script),f(p.p95),f(p.p99),f(p.worst),f(p.step),f(p.script-p.step),f(p.cpu),f(loadavg()[0])])
    }catch(error){
      failed=true
      console.log(name+' FAILED: '+(error.message||'?').split('\n')[0])
    }
  }
  const errors=driver.issues.filter(i=>i.kind!=='warning').map(i=>i.text)
  if(errors.length){failed=true;console.log('ERRORS: '+errors.slice(0,4).join('; ').slice(0,700))}
}finally{await driver.close()}
console.log('Milliseconds per picture, '+options.browser+', '+options.w+' x '+options.h+'\n'+table(rows,['left']))
process.exit(failed?1:0)
