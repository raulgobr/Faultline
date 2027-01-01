// Tour of versions 0.10 and 0.11: one chapter for each new thing in the city,
// played in the finished file with real keys and mouse. Most chapters take a new
// city. Each looks at what really happened there, takes pictures and says PASS or
// FAIL. SKIP means that the build does not have the feature yet.
//   node tools/e2e/tour.mjs Faultline.html --browser=firefox
//   node tools/e2e/tour.mjs Faultline.html --only=tank,boat --out=/tmp/tour
// Without --only, all groups play one after the other, each in a browser of its
// own. --strict is for the finished version: then SKIP counts as FAIL.
// Exit code: 0 nothing failed, 1 something failed, 2 could not run.
import {spawn} from 'node:child_process'
import {accessSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {availableParallelism,loadavg} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {openChrome} from './chrome.mjs'
import {openFirefox} from './firefox.mjs'
import {crowded,phaseStats,table} from './report.mjs'
import {chapters,groups,inSandbox,limits,onward} from './tour-plan.mjs'
import {readTourOptions,tourUsage} from './tour-options.mjs'
import {slack} from './tour-slack.mjs'
import {Skip,Stage} from './tour-stage.mjs'
import {pause,within} from './wait.mjs'

const here=dirname(fileURLToPath(import.meta.url))
const openers={firefox:openFirefox,chrome:openChrome}
// Seconds of the city that a chapter may take, unless the plan gives it more. A
// slow machine only needs more time by the clock.
const longest=60
const together=1 // browsers at a time
const scripts=['tour-probe.js','tour-probe-city.js','probe.js']
// Each script is a call of its own. Without the semicolon they would be one.
const probe=()=>scripts.map(name=>readFileSync(join(here,name),'utf8')).join(';\n')
const oneLine=text=>String(text).split('\n')[0].replace(/^(?:[\w.]+: )+/,'').slice(0,300)

// --- one group in one browser -------------------------------------------------

async function play(names,options){
  const {width,height,out,file}=options,url=pathToFileURL(file).href,results=[]
  let driver=null
  const open=()=>openers[options.browser]({width,height,probe:probe(),downloads:out})
  try{
    for(const name of names){
      if(!driver?.alive()){await driver?.close();driver=await open()}
      const result=await chapter(driver,name,{out,url,strict:options.strict})
      results.push(result)
      console.log(line(result))
    }
  }finally{await driver?.close()}
  return {browser:driver?.version,renderer:driver?.renderer,results}
}
async function chapter(driver,name,{out,url,strict}){
  const limit=limits[name]??longest,stage=new Stage(driver,{name,out,limit,sandbox:inSandbox.has(name)}),from=Date.now(),busy=[loadavg()[0]],seen=driver.issues.length
  // By the clock it only ends when the page hangs.
  const hang=Math.round((limit*3+60)*slack())
  let verdict='PASS',reason=''
  try{
    await within((async()=>{
      await (onward.has(name)?stage.goOn(url):stage.fresh(url))
      await chapters[name](stage)
    })(),hang*1000,'The page did not get on for '+hang+' s')
  }catch(error){
    verdict=error instanceof Skip&&!strict?'SKIP':'FAIL'
    reason=oneLine(error.message)
  }
  await stage.driver.release()
  const problems=[...await trouble(driver,seen),...stage.failed]
  if(verdict!=='SKIP'&&problems.length)verdict='FAIL'
  const frames=await timing(driver,stage).catch(()=>null)
  busy.push(loadavg()[0])
  return {name,verdict,reason:[reason,...problems].filter(Boolean).join('; '),notes:stage.notes,
    seconds:Math.round((Date.now()-from)/1000),frames,busy:busy.map(v=>Number(v.toFixed(1))),pictures:stage.pictures}
}
// Exceptions and WebGL complaints count against the chapter they happened in.
async function trouble(driver,seen){
  await pause(50)
  const found=driver.issues.slice(seen).filter(i=>i.kind!=='warning').map(i=>i.kind+' error: '+oneLine(i.text))
  const gl=await within(driver.evaluate(()=>window.__e2e.glErrors()),4000,'').catch(()=>['the page does not answer'])
  return [...new Set([...found,...gl])]
}
async function timing(driver,stage){
  const samples=await within(driver.evaluate(()=>{
    const {frames,long,longTasks}=window.__e2e
    return {frames,long,longTasks,now:performance.now(),city:window.__tour.state()?.time,slow:window.__tour.slow.splice(0)}
  }),6000,'')
  const {all}=phaseStats({...samples,spans:[['all',stage.from??0,samples.now]],holds:stage.holds})
  await driver.evaluate(()=>{window.__e2e.frames.length=window.__e2e.long.length=0})
  // The three slowest frames. While a picture is taken the page stands still.
  const from=stage.from??0,held=f=>stage.holds.some(([a,b])=>f.from<b&&f.from+f.ms>a)
  const slow=samples.slow.filter(f=>f.from>from&&!held(f)).sort((a,b)=>b.ms-a.ms).slice(0,3)
  // Seconds of the city say how long a chapter is on a machine that is free.
  return {slow,city:Math.round(samples.city??0),fps:all.fps,median:all.median,p95:all.p95,worst:all.worst,script:all.workMedian,scriptP95:all.workP95}
}

const line=r=>'  '+r.verdict+'  '+r.name.padEnd(10)+String(r.seconds).padStart(3)+' s  '+
  [r.reason,r.notes.join(', '),r.frames?.city?r.frames.city+' s of the city':''].filter(Boolean).join('  |  ')

// --- all groups ----------------------------------------------------------------

function spawnGroup(names,options,index){
  const args=[fileURLToPath(import.meta.url),options.file,'--browser='+options.browser,'--only='+names.join(),
    '--out='+options.out,'--w='+options.width,'--h='+options.height,'--part='+index,...(options.strict?['--strict']:[])]
  const child=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe']})
  for(const stream of [child.stdout,child.stderr])
    createInterface({input:stream}).on('line',text=>{if(/^ {2}(PASS|FAIL|SKIP)/.test(text)||stream===child.stderr)console.log(text)})
  return new Promise(done=>child.once('close',done))
}
async function playAll(options){
  const waiting=groups.map((names,index)=>({names,index})),work=async()=>{
    while(waiting.length){
      const {names,index}=waiting.shift()
      await spawnGroup(names,options,index)
    }
  }
  await Promise.all(Array.from({length:together},work))
  const parts=groups.map((_,i)=>partFile(options,i)).map(file=>{
    try{return JSON.parse(readFileSync(file,'utf8'))}catch{return null}
  })
  return {browser:parts.find(Boolean)?.browser,renderer:parts.find(p=>p?.renderer)?.renderer,
    results:groups.flatMap((names,i)=>parts[i]?.results??names.map(name=>({name,verdict:'FAIL',
      reason:'The browser of this group did not run',notes:[],seconds:0,busy:[0],pictures:[]})))}
}
const partFile=({out,browser},index)=>join(out,'part-'+browser+'-'+index+'.json')

// --- report -------------------------------------------------------------------

const slowest=({ms,t,p,kinds})=>ms+' ms at '+t+' s, '+p.join(' ')+' ('+
  (Object.entries(kinds).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([kind,n])=>n+' '+kind).join(', ')||'nothing')+')'
function describe({browser,results},options){
  const rows=[['chapter','','s','city s','fps','median','p95','worst','script','p95','load']]
  for(const r of results){
    const f=r.frames??{}
    rows.push([r.name,r.verdict,r.seconds,f.city,f.fps,f.median,f.p95,f.worst,f.script,f.scriptP95,r.busy.join(' to ')])
  }
  const busy=results.flatMap(r=>r.busy),threads=availableParallelism(),count=v=>results.filter(r=>r.verdict===v).length
  return ['',browser+'  |  '+options.file,table(rows,['left','left']),'',
    ...results.filter(r=>r.verdict!=='PASS').map(r=>r.verdict+'  '+r.name+': '+r.reason),
    ...results.filter(r=>r.frames?.slow?.length).map(r=>'Slowest frames of '+r.name+': '+r.frames.slow.map(slowest).join('; ')),
    'Machine load '+Math.min(...busy)+' to '+Math.max(...busy)+' on '+threads+' threads'+
      (crowded(busy,threads)?'. OTHER PROGRAMS WERE BUSY: frame times say nothing about the game':''),
    (count('FAIL')?'FAIL':'PASS')+'  '+count('PASS')+' passed, '+count('FAIL')+' failed, '+count('SKIP')+' not in this build',
    'Pictures: '+options.out].join('\n')
}

async function main(){
  let options
  try{
    options=readTourOptions(process.argv.slice(2),Object.keys(chapters))
    options.file=resolve(options.file)
    options.out=resolve(options.out||join(here,'out/tour-'+options.browser))
    accessSync(options.file)
    mkdirSync(options.out,{recursive:true})
  }catch(error){
    console.error((error.code==='ENOENT'?'No such file: '+options.file:error.message)+'\n\n'+tourUsage(groups))
    return 2
  }
  // Clear only what an earlier tour left behind.
  const old=options.only??Object.keys(chapters)
  for(const name of readdirSync(options.out))
    if(old.some(chapter=>name.startsWith(chapter+'-')&&name.endsWith('.png')))rmSync(join(options.out,name))
  let run
  try{run=options.only?await play(options.only,options):await playAll(options)}
  catch(error){
    console.error('COULD NOT RUN '+oneLine(error.message))
    return 2
  }
  writeFileSync(options.part===null?join(options.out,'tour-'+options.browser+'.json'):partFile(options,options.part),JSON.stringify(run,null,1))
  if(options.part===null)console.log(describe(run,options))
  return run.results.some(r=>r.verdict==='FAIL')?1:0
}
process.exit(await main())
