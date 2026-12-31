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
import {findPage,mainThreadMs} from './cpu.mjs'
import {openFirefox} from './firefox.mjs'
import {percentile,table} from './report.mjs'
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
  over:{eye:[-634,170,520],target:[-634,0,0],shore:true},
  flight:{eye:[-150,45,40],target:[-700,30,-20],fly:[-740,45,-60],shore:true,seconds:10}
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

// In the page: holds the player at a place and times the simulation apart.
function hold({eye,target,turn=0,fly=null,seconds}){
  const {arena,player,fx}=window.__tour.run(),timer=window.__places??={step:0}
  if(timer.arena!==arena){
    timer.arena=arena
    for(const [owner,name] of [[arena,'step'],[arena.crowd,'step'],[fx,'step']]){
      const inner=owner[name]
      owner[name]=function(...args){
        const from=performance.now()
        try{return inner.apply(this,args)}finally{timer.step+=performance.now()-from}
      }
    }
    // The hook keeps the camera in place, whatever pushes the player.
    const {look}=player
    player.look=function(...args){
      const result=look.apply(this,args)
      timer.pose?.()
      return result
    }
  }
  const start=performance.now(),aim=(from,to)=>{
    const d=to.map((v,i)=>v-from[i]),length=Math.hypot(...d)
    return [Math.atan2(-d[0],-d[2]),Math.asin(d[1]/length)]
  }
  const [yaw,pitch]=aim(eye,target)
  player.flying=true
  timer.pose=()=>{
    const t=(performance.now()-start)/1000,part=fly?Math.min(1,t/seconds):0
    player.eye.set(...eye.map((v,i)=>v+(fly?(fly[i]-v)*part:0)))
    player.velocity.set(0,0,0)
    player.yaw=yaw+2*Math.PI*turn*t
    player.pitch=pitch
    player.arrival=9
    player.orient()
  }
  timer.pose()
}
const near=eye=>{
  const {eye:p}=window.__tour.run().player
  return Math.hypot(p.x-eye[0],p.z-eye[2])<60
}
async function measure(driver,page,place,seconds){
  await driver.evaluate(hold,{...place,seconds:seconds+1})
  await pause(place.fly?400:1500)
  if(!place.fly&&!await driver.evaluate(near,place.eye))return null
  const read=()=>driver.evaluate(()=>({at:performance.now(),step:window.__places.step,frames:window.__e2e.frames.length}))
  const before=await read(),cpu=mainThreadMs(page)
  await pause(seconds*1000)
  const after=await read(),spent=mainThreadMs(page)-cpu
  const rows=await driver.evaluate(([from,to])=>window.__e2e.frames.slice(from,to),[before.frames,after.frames])
  const work=rows.map(r=>r[2]).sort((a,b)=>a-b),shown=rows.map(r=>r[1]).sort((a,b)=>a-b),n=rows.length
  return {fps:Math.round(1000*n/shown.reduce((a,b)=>a+b,0)),script:percentile(work,.5),p95:percentile(work,.95),p99:percentile(work,.99),
    worst:work.at(-1),step:(after.step-before.step)/n,cpu:spent/n}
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
    await pause(1500)
    for(const name of options.only){
      const place=places[name]
      if(!place)throw Error('Unknown place '+name)
      if(place.shore&&!shores)continue
      result[name]=await measure(driver,page,place,place.seconds??options.seconds)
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
const rows=[['','','fps','script','slow 5 %','slow 1 %','worst','step','rest','cpu','load']],f=v=>v.toFixed(1)
for(const name of options.only)for(const run of runs){
  const p=run.result[name]
  if(p)rows.push([name,run.name,p.fps,f(p.script),f(p.p95),f(p.p99),f(p.worst),f(p.step),f(p.script-p.step),f(p.cpu),f(run.load)])
}
console.log('Milliseconds per picture, '+options.browser+', '+options.w+' x '+options.h+'\n'+table(rows,['left','left']))
