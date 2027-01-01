// Acceptance test of a finished build. Opens the one-file game through file://
// like a double click does, plays it with real keyboard and mouse events in
// Firefox and Chrome on the graphics card, and says whether it passes.
//   node tools/e2e/play.mjs Faultline.html --max-p95=20
// Exit code: 0 passed, 1 failed, 2 could not run. See options.mjs for the rest.
import {accessSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {availableParallelism,loadavg} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {openChrome} from './chrome.mjs'
import {MissingBrowser,openFirefox} from './firefox.mjs'
import {parseOptions,usage} from './options.mjs'
import {describe,limitVerdicts,phaseStats,pictureProblems,verdicts} from './report.mjs'
import {Session} from './session.mjs'
import {within} from './wait.mjs'

const here=dirname(fileURLToPath(import.meta.url))
const openers={firefox:openFirefox,chrome:openChrome}

function freshFolder(path){
  mkdirSync(path,{recursive:true})
  // Clear only pictures that an earlier run of this tool left behind.
  for(const name of readdirSync(path))if(/^(\d\d-[\w-]+|Faultline-[\dTZ.-]+)\.png$/.test(name))rmSync(join(path,name))
  return path
}
const collect=()=>{
  const {frames,long,longTasks,lost,canvas}=window.__e2e
  return {frames,long,longTasks,lost,canvas:canvas()}
}
const texts=(issues,kind)=>[...new Set(issues.filter(i=>i.kind===kind).map(i=>i.text.replace(/\s+/g,' ').slice(0,300)))]

async function playIn(name,options){
  const out=freshFolder(join(options.out,name)),busy=[loadavg()[0]]
  // `__quiet`: nothing of the tester runs in every frame while frame rates are measured.
  const probe=['window.__quiet=true',...['tour-probe.js','probe.js'].map(name=>readFileSync(join(here,name),'utf8'))].join(';\n')
  const driver=await openers[name]({width:options.w,height:options.h,probe,downloads:out})
  const session=new Session(driver,{...options,out,log:step=>
    console.log('  '+(step.ok?'ok    ':'FAILED')+' '+step.name.padEnd(10)+step.seconds.toFixed(1).padStart(5)+' s  '+step.note)})
  try{
    // The path is not resolved: a shortcut has to work as a shortcut.
    // Most steps take the same time however long the measured phases are.
    await within(session.run(pathToFileURL(options.file).href),(options.seconds*2+270)*1000,'The session took too long')
      .catch(error=>session.steps.push({name:'finish',ok:false,note:error.message}))
    const samples=await within(driver.evaluate(collect),10000,'The page stopped answering')
      .catch(error=>{session.steps.push({name:'answer',ok:false,note:error.message});return null})
    busy.push(loadavg()[0])
    return summarize(driver,session,samples,options,busy)
  }finally{await driver.close()}
}

function summarize(driver,session,samples,options,busy){
  const {loads={},heap}=session,{issues}=driver
  const live=samples??{frames:[],long:[],longTasks:false,lost:0,canvas:{live:false,renderer:''}}
  const shots=session.captured?[...session.shots,{name:'saved picture',file:session.captured,place:'file',boxes:[]}]:session.shots
  const run={browser:driver.version,renderer:driver.renderer||live.canvas.renderer,version:session.version??'',
    width:options.w,height:options.h,seconds:options.seconds,threads:availableParallelism(),
    busy:busy.map(v=>Number(v.toFixed(1))),canvas:live.canvas,
    load:{menu:loads.menu,start:loads.start,total:loads.menu+loads.start,restart:loads.restart},heap,
    errors:{page:texts(issues,'page'),console:texts(issues,'console'),webgl:session.glErrors,lost:live.lost,
      warnings:texts(issues,'warning')},
    phases:phaseStats({...live,spans:session.spans,holds:session.holds,cpu:session.cpu,floors:session.floors}),
    pictures:pictureProblems(shots,file=>readFileSync(file)),steps:session.steps}
  run.verdict=[...verdicts(run),...limitVerdicts(run,options.limits)]
  run.pass=run.verdict.every(v=>v.ok)
  return run
}

// The numbers alone, for baselines and for compare.mjs.
const whole=object=>Object.fromEntries(Object.entries(object).map(([k,v])=>[k,Number.isFinite(v)?Math.round(v):null]))
function compact({browser,renderer,load,heap,errors,busy,phases,verdict,pass}){
  return {browser,renderer,pass,failed:verdict.filter(v=>!v.ok).map(v=>v.name),load:whole(load),heap:whole(heap),
    errors:{page:errors.page.length,console:errors.console.length,webgl:errors.webgl.length,lost:errors.lost,
      warnings:errors.warnings.length},busy,phases}
}

async function main(){
  let options
  try{
    options=parseOptions(process.argv.slice(2))
    options.file=resolve(options.file)
    options.out=resolve(options.out||join(here,'out/latest'))
    accessSync(options.file)
  }catch(error){
    console.error((error.code==='ENOENT'?'No such file: '+options.file:error.message)+'\n\n'+usage)
    return 2
  }
  const names=options.browser==='both'?['firefox','chrome']:[options.browser],runs={},skipped=[]
  for(const name of names){
    console.log('\n'+name)
    try{runs[name]=await playIn(name,options)}
    catch(error){
      console.log('  '+(error instanceof MissingBrowser?'SKIPPED ':'COULD NOT RUN ')+error.message.split('\n')[0])
      if(!(error instanceof MissingBrowser)||names.length===1)return 2
      skipped.push(name)
    }
  }
  const played=Object.values(runs)
  for(const run of played)console.log('\n'+describe(run))
  for(const name of skipped)console.log('\nNOT TESTED in '+name+'. The reason is at the top.')
  // Every page begins on a clear day, see probe.js.
  const result={version:played[0].version,seconds:options.seconds,size:[options.w,options.h],look:'day',
    threads:availableParallelism(),skipped,
    runs:Object.fromEntries(Object.entries(runs).map(([name,run])=>[name,compact(run)]))}
  console.log('\n'+JSON.stringify(result))
  writeFileSync(join(options.out,'result.json'),JSON.stringify({...result,details:runs},null,1))
  if(options.save)writeFileSync(resolve(options.save),JSON.stringify(result,null,1)+'\n')
  console.log('Pictures and details: '+options.out)
  return played.every(run=>run.pass)?0:1
}
// Ending in any way stops the browser too, see guard.mjs.
process.exit(await main())
