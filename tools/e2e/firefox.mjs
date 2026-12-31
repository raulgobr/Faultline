// Drives the Firefox build that Playwright already installed on this computer.
// It starts with an empty temporary profile, so the player's own Firefox, its
// settings and its saved records are never opened.
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {guard} from './guard.mjs'
import {pause} from './wait.mjs'

const folder=process.env.PLAYWRIGHT_CORE||join(homedir(),'.npm/_npx/31e32ef8478fbf80/node_modules/playwright-core')
export class MissingBrowser extends Error{}

function loadPlaywright(){
  if(!existsSync(join(folder,'package.json')))
    throw new MissingBrowser('playwright-core is missing at '+folder+'. Set PLAYWRIGHT_CORE to its folder to test in Firefox.')
  const {firefox}=createRequire(import.meta.url)(folder)
  if(!existsSync(firefox.executablePath()))
    throw new MissingBrowser('The Firefox build for Playwright is missing at '+firefox.executablePath())
  return firefox
}

// Playwright makes the empty profile itself. Have it do so where guard.mjs looks.
async function inFolder(folder,launch){
  const usual=process.env.TMPDIR
  process.env.TMPDIR=folder
  try{return await launch()}finally{
    if(usual===undefined)delete process.env.TMPDIR
    else process.env.TMPDIR=usual
  }
}

export async function openFirefox({width,height,probe,downloads}){
  const issues=[],saved=[],heaps=[],firefox=loadPlaywright(),shelter=guard()
  let tail=''
  // A server exposes the process, whose collector log holds the heap size.
  // Firefox has no page interface for that number.
  const server=await inFolder(shelter.folder,()=>firefox.launchServer({headless:true,env:{...shelter.env,MOZ_GCTIMER:'stderr'},
    firefoxUserPrefs:{'media.volume_scale':'0.0','webgl.sanitize-unmasked-renderer':false,'privacy.reduceTimerPrecision':false}}))
  server.process().stderr.on('data',data=>{
    const lines=(tail+data).split('\n')
    tail=lines.pop()
    for(const line of lines){
      const size=line.match(/HeapSize: ([\d.]+) MiB/)
      if(size)heaps.push(Number(size[1]))
    }
  })
  const close=async()=>{
    await Promise.race([server.close(),pause(5000)])
    shelter.release()
  }
  try{
    const browser=await firefox.connect(server.wsEndpoint())
    const renderer=await cardName(browser)
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,acceptDownloads:true})
    const page=await context.newPage()
    await page.addInitScript(probe)
    page.on('pageerror',error=>issues.push({kind:'page',text:error.stack||error.message}))
    page.on('crash',()=>issues.push({kind:'page',text:'The page crashed'}))
    page.on('console',message=>{
      const kind={error:'console',assert:'console',warning:'warning'}[message.type()]
      if(!kind)return
      const issue={kind,text:message.text()}
      issues.push(issue)
      // An error in the console is only a handle here. Its words say what went wrong.
      if(issue.text.includes('JSHandle@'))words(message).then(text=>{issue.text=text},()=>{})
    })
    page.on('download',async download=>{
      const path=join(downloads,download.suggestedFilename())
      await download.saveAs(path)
      saved.push(path)
    })
    return {name:'firefox',version:'Firefox '+browser.version(),renderer,issues,saved,close,
      pid:server.process().pid,alive:()=>browser.isConnected()&&!page.isClosed(),...controls(page,width,height),heap:()=>heapSize(page,heaps)}
  }catch(error){await close();throw error}
}

const words=async message=>(await Promise.all(message.args().map(arg=>
  arg.evaluate(v=>v instanceof Error?v.message+'\n'+v.stack:String(v))))).join(' ')

// Asking the game's own context for the full name would add a warning to its
// console, so use a scratch page.
async function cardName(browser){
  const page=await browser.newPage()
  const name=await page.evaluate(()=>{
    const gl=document.createElement('canvas').getContext('webgl2')
    const info=gl?.getExtension('WEBGL_debug_renderer_info')
    return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER)??''
  })
  await page.close()
  return name
}

// The game's page holds far more than any of Firefox's own processes, so the
// largest heap in the log after a requested collection belongs to it. The first
// collection can leave a discarded city behind, so ask twice.
async function heapSize(page,heaps){
  let size=null
  for(let round=0;round<2;round++){
    const from=heaps.length
    await page.requestGC()
    for(let i=0;i<20;i++){
      await pause(100)
      const largest=Math.max(0,...heaps.slice(from))
      if(largest<=30)continue
      size=Math.min(size??Infinity,largest)
      break
    }
  }
  return size
}

function controls(page,width,height){
  // Firefox measures a locked pointer from its last place. It puts the pointer
  // back in the middle once it leaves the central quarter of the window.
  const middle={x:Math.floor(width/2),y:0,bar:0}
  let base=null
  const inside=p=>Math.abs(p.x-middle.x)<width/4-2&&Math.abs(p.y-middle.y)<(height+middle.bar)/4-2
  const measure=async()=>{
    middle.bar=await page.evaluate(()=>outerHeight-innerHeight)
    middle.y=Math.floor((height+middle.bar)/2)-middle.bar
  }
  return {
    async open(url){await page.goto(url,{waitUntil:'commit'});await measure()},
    evaluate:(fn,arg)=>page.evaluate(fn,arg),
    resize:(width,height)=>page.setViewportSize({width,height}),
    keyDown:code=>page.keyboard.down(code),
    keyUp:code=>page.keyboard.up(code),
    async moveTo(x,y){await page.mouse.move(x,y);base={x,y}},
    async nudge(dx,dy){
      const from=base&&inside(base)?base:middle
      base={x:Math.max(1,Math.min(width-2,from.x+dx)),y:Math.max(1,Math.min(height-2,from.y+dy))}
      await page.mouse.move(base.x,base.y)
    },
    mouseDown:()=>page.mouse.down(),
    mouseUp:()=>page.mouse.up(),
    screenshot:()=>page.screenshot({type:'png',timeout:15000})
  }
}
