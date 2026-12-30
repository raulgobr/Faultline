// Where does the time go between a click and the first frame of play?
//   node tools/shell/load.mjs Faultline.html [--browser=firefox] [--wait]
// Presses Play as soon as the menu is there (or, with --wait, once loading
// is over), then restarts from the pause menu. For both it lists the marks
// that the game leaves behind and counts the work that the browser was given:
// counts mean something on a busy machine, times only do side by side.
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {loadavg} from 'node:os'
import {launch} from './browser.mjs'

const [file,...rest]=process.argv.slice(2)
const options=Object.fromEntries(rest.map(a=>a.replace(/^--/,'').split('=')).map(([k,v='1'])=>[k,v]))
if(!file)throw Error('Give the path of the game file')

// Counts calls, bytes and waiting time of every WebGL function.
function watch(){
  const tally=window.__load={calls:{},times:{},bytes:0,frames:0,gaps:[],after:[],click:0,play:0}
  tally.reset=()=>Object.assign(tally,{calls:{},times:{},bytes:0,frames:0,gaps:[],after:[],play:0})
  const proto=WebGL2RenderingContext.prototype
  for(const name of Object.getOwnPropertyNames(proto)){
    const {value}=Object.getOwnPropertyDescriptor(proto,name)
    if(typeof value!=='function')continue
    proto[name]=function(...args){
      const from=performance.now(),result=value.apply(this,args)
      const key=name==='getParameter'?name+' 0x'+args[0].toString(16):name
      tally.calls[key]=(tally.calls[key]||0)+1
      tally.times[key]=(tally.times[key]||0)+performance.now()-from
      if(/^(tex|buffer|compressed)(Sub)?(Image|Data|SubData|SubImage)/.test(name)){
        for(const arg of args)if(arg?.byteLength)tally.bytes+=arg.byteLength
          else if(arg?.width&&arg.height)tally.bytes+=arg.width*arg.height*4
      }
      return result
    }
  }
  addEventListener('click',event=>{if(event.target.closest?.('[data-command]'))tally.click=performance.now()},true)
  let last=0
  const beat=time=>{
    if(last&&tally.play)tally.after.push([time-last,last-tally.play])
    else if(last)tally.gaps.push([time-last,last])
    last=time
    if(!tally.play&&document.body?.dataset.screen==='playing')tally.play=performance.now()
    requestAnimationFrame(beat)
  }
  requestAnimationFrame(beat)
}
const collect=()=>{
  const t=window.__load,top=(list,n)=>Object.entries(list).sort((a,b)=>b[1]-a[1]).slice(0,n)
  const marks=performance.getEntriesByType('mark').filter(m=>m.name.startsWith('load '))
  performance.clearMarks()
  const c=t.calls
  return {ms:t.play-t.click,click:t.click,
    marks:marks.map(m=>[m.name.slice(5),Math.round(m.startTime-t.click),typeof m.detail==='object'&&m.detail?
      Object.entries(m.detail).map(([kind,ms])=>kind+' '+Math.round(ms)).join(', '):m.detail??'']),
    programs:c.linkProgram||0,shaders:c.compileShader||0,draws:(c.drawArrays||0)+(c.drawElements||0)+(c.drawArraysInstanced||0)+(c.drawElementsInstanced||0),
    megabytes:Math.round(t.bytes/1e5)/10,fences:c.fenceSync||0,polls:(c.getSyncParameter||0)+(c.clientWaitSync||0),
    reads:(c.readPixels||0)+(c.getBufferSubData||0)+(c.getError||0),
    waiting:top(t.times,9).map(([name,ms])=>name+' '+Math.round(ms)+' ms/'+c[name]).join(', '),
    gaps:t.gaps.map(([ms,from])=>[ms,from-t.click])}
}

const name=options.browser||'firefox',env=options.profile?{MOZ_PROFILER_STARTUP:'1',MOZ_PROFILER_SHUTDOWN:resolve(options.profile),
  MOZ_PROFILER_STARTUP_FEATURES:'js,cpu,stackwalk',MOZ_PROFILER_STARTUP_ENTRIES:'20000000',MOZ_PROFILER_STARTUP_INTERVAL:'2',
  MOZ_PROFILER_STARTUP_FILTERS:'GeckoMain,Renderer,Compositor,CanvasRenderer,WebGL,DOM Worker'}:{}
const browser=await launch(name,env)
const limit=setTimeout(()=>{console.error('Took too long');browser.close().finally(()=>process.exit(1))},(Number(options.limit)||100)*1000)
try{
  const page=await browser.newPage({viewport:{width:1879,height:922}}),problems=[]
  page.on('pageerror',e=>problems.push(String(e).slice(0,200)))
  page.on('console',m=>{if(/error|warn/.test(m.type())&&!/downloadable font/.test(m.text()))problems.push(m.text().slice(0,300))})
  await page.addInitScript(watch)
  await page.goto(pathToFileURL(resolve(file)).href,{waitUntil:'commit'})
  await page.waitForSelector('#main-list button',{timeout:30000})
  if('wait' in options)await page.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:90000})
  const press=async command=>{
    await page.locator('[data-command="'+command+'"]').first().click()
    await page.waitForFunction(()=>window.__load.play,null,{timeout:90000})
    const result=await page.evaluate(collect)
    await page.waitForTimeout(2200)
    const frames=(await page.evaluate(()=>window.__load.after)).filter(([,at])=>at<2000)
    return {...result,after:frames.length+' frames in 2 s, longest '+longest(frames)}
  }
  const longest=list=>list.sort((a,b)=>b[0]-a[0]).slice(0,5).map(([ms,at])=>Math.round(ms)+' ms at '+Math.round(at)).join(', ')
  const print=(title,r)=>{
    if(options.json)return console.log(JSON.stringify({title,load:loadavg()[0],...r}))
    console.log('\n'+title+': '+Math.round(r.ms)+' ms, load '+loadavg()[0].toFixed(0))
    console.log('  stages    '+r.marks.map(([n,at,d])=>n+' '+at+(d!==''?' ('+d+')':'')).join(' | '))
    console.log('  work      '+r.programs+' programs, '+r.shaders+' shaders, '+r.draws+' draws, '+r.megabytes+' MB, '+r.fences+' fences, '+r.polls+' polls, '+r.reads+' reads')
    console.log('  in WebGL  '+r.waiting)
    console.log('  before    '+r.gaps.length+' frames, longest '+longest(r.gaps))
    console.log('  after     '+r.after)
  }
  print(name+' first start',await press('free'))
  await page.waitForTimeout(800)
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>document.body.dataset.screen==='pause',null,{timeout:8000})
  await page.waitForTimeout(Number(options.pause)||1500)
  await page.evaluate(()=>{window.__load.reset();performance.clearMarks()})
  print(name+' restart',await press('restart'))
  await page.waitForTimeout(500)
  if(problems.length)console.log('\nProblems: '+[...new Set(problems)].join('\n'))
}finally{
  clearTimeout(limit)
  await browser.close()
}
