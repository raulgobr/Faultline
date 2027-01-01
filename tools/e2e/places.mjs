// What one picture costs the processor at fixed places of the city, with a still
// camera, a camera that turns, and a flight over the roofs.
//   node tools/e2e/places.mjs old.html new.html [--browser=firefox] [--rounds=2] [--only=plaza,high]
// The builds take turns. `script` is the time of the page per picture, `step` the
// part of it that the simulation takes, `cpu` the main thread as the kernel counts
// it, which hardly depends on other programs.
import {accessSync,mkdirSync,readFileSync} from 'node:fs'
import {loadavg,tmpdir} from 'node:os'
import {basename,dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {openChrome} from './chrome.mjs'
import {findPage} from './cpu.mjs'
import {openFirefox} from './firefox.mjs'
import {table} from './report.mjs'
import {measure} from './steady.mjs'
import {Stage} from './tour-stage.mjs'
import {pause,within} from './wait.mjs'

const here=dirname(fileURLToPath(import.meta.url)),openers={firefox:openFirefox,chrome:openChrome}
// Eye, target, and what the camera does: `turn` in rounds a second, `fly` to a
// second eye. Places on the new shores are skipped by builds that end before them.
const places={
  plaza:{eye:[28,2,112],target:[28,6,40]},
  street:{eye:[4.5,2,82],target:[-.8,3.8,40]},
  turn:{eye:[2,2,2],target:[2,4,-40],turn:.12},
  high:{eye:[0,190,260],target:[0,20,-60]},
  west:{eye:[-230,40,56],target:[-634,10,0]},
  docks:{eye:[-672,3,0],target:[-560,6,20],shore:true},
  dockturn:{eye:[-672,3,0],target:[-560,6,20],turn:.12,shore:true},
  oldtown:{eye:[616,3,30],target:[680,6,-60],shore:true},
  hills:{eye:[56,4,-1000],target:[120,8,-900],shore:true},
  fort:{eye:[-500,3,-250],target:[-620,6,-340],shore:true},
  refinery:{eye:[-560,2,330],target:[-650,18,400],shore:true},
  power:{eye:[430,100,-220],target:[640,20,-360],shore:true},
  pier:{eye:[490,2,250],target:[560,14,300],shore:true},
  airfield:{eye:[0,140,430],target:[0,0,680],shore:true},
  over:{eye:[-634,170,520],target:[-634,0,0],shore:true},
  flight:{eye:[-150,45,40],target:[-700,30,-20],fly:[-740,45,-60],shore:true,seconds:10},
  // Since 0.14.0.
  gates:{eye:[500,2.2,830],target:[430,6,770],land:true,seconds:12},
  apron:{eye:[560,70,930],target:[440,0,740],land:true},
  hall:{eye:[610,2,642],target:[560,11,668],land:true},
  cargo:{eye:[-520,2.2,790],target:[-620,5,720],land:true},
  meridian:{eye:[1064,1.8,60],target:[1120,60,-6],land:true},
  highmoor:{eye:[84,2,-1438],target:[118,8,-1400],land:true},
  summit:{eye:[-30,420,-1905],target:[40,60,-400],land:true},
  forest:{eye:[170,3,-1190],target:[150,14,-1330],land:true},
  pinewood:{eye:[-881,2,-1003],target:[-885,4,-1040],land:true},
  goldfield:{eye:[716,2,-1040],target:[699,6,-1078],land:true},
  quarry:{eye:[1012,38,-1682],target:[884,2,-1520],land:true},
  dam:{eye:[512,7,-1252],target:[505,17,-1355],land:true},
  reactors:{eye:[440,9,-250],target:[580,24,-410],land:true},
  ridge:{eye:[200,90,-900],target:[700,120,-1700],fly:[900,120,-1300],land:true,seconds:10}
}
function readOptions(argv){
  const options={files:[],browser:'firefox',rounds:1,w:1879,h:922,seconds:5,only:Object.keys(places)}
  for(const argument of argv){
    const [,name,value]=argument.match(/^--(\w+)=(.+)$/)??[]
    if(!argument.startsWith('--'))options.files.push(resolve(argument))
    else if(name==='browser'&&openers[value])options.browser=value
    else if(name==='only')options.only=value.split(',')
    else if(['rounds','w','h','seconds'].includes(name)&&Number(value)>0)options[name]=Number(value)
    else throw Error('Unknown option '+argument)
  }
  if(!options.files.length)throw Error('Give one game file or more')
  options.files.forEach(file=>accessSync(file))
  return options
}

async function play(file,options){
  const scripts=['tour-probe.js','probe.js'].map(name=>readFileSync(join(here,name),'utf8'))
  const downloads=join(tmpdir(),'faultline-places')
  mkdirSync(downloads,{recursive:true})
  const driver=await openers[options.browser]({width:options.w,height:options.h,downloads,
    probe:['window.__quiet=true',...scripts].join(';\n')})
  try{
    const stage=new Stage(driver,{name:'places',out:downloads}),result={}
    await stage.fresh(pathToFileURL(file).href)
    const page=findPage(driver.pid),shores=await driver.evaluate(()=>!!window.__tour.run().arena.areas?.length)
    const land=await driver.evaluate(()=>!!window.__tour.run().arena.city.towers.some(b=>b.area==='meridian'))
    await pause(1500)
    for(const name of options.only){
      const place=places[name]
      if(!place)throw Error('Unknown place '+name)
      if(place.shore&&!shores||place.land&&!land)continue
      result[name]=await measure(driver,page,place,place.seconds??options.seconds)
      result[name].heap=await driver.heap().catch(()=>NaN)
    }
    const errors=driver.issues.filter(i=>i.kind!=='warning').map(i=>i.text)
    return {name:basename(file).replace(/\.html$/,'').slice(0,18),result,errors,load:loadavg()[0]}
  }finally{await driver.close()}
}

let options
try{options=readOptions(process.argv.slice(2))}
catch(error){console.error(error.message);process.exit(2)}
const runs=[]
for(let round=0;round<options.rounds;round++)for(const file of round%2?options.files.toReversed():options.files){
  try{
    const run=await within(play(file,options),170000,'It took too long')
    runs.push(run)
    if(run.errors.length)console.log(run.name+' ERRORS: '+run.errors.slice(0,3).join('; ').slice(0,500))
  }catch(error){console.log(file+' FAILED: '+error.message.split('\n')[0])}
}
const rows=[['','','fps','script','slow 5 %','slow 1 %','worst','step','rest','cpu','heap','load']],f=v=>v.toFixed(1)
for(const name of options.only)for(const run of runs){
  const p=run.result[name]
  if(p)rows.push([name,run.name,p.fps,f(p.script),f(p.p95),f(p.p99),f(p.worst),f(p.step),f(p.script-p.step),f(p.cpu),f(p.heap),f(run.load)])
}
console.log('Milliseconds per picture, '+options.browser+', '+options.w+' x '+options.h+'\n'+table(rows,['left','left']))
