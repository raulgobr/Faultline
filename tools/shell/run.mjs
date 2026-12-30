// Usage: node tools/shell/run.mjs <portable file> [--browser=chrome|firefox] [--w=1920] [--h=1080]
//        [--seconds=12] [--wait] [--gpu=N] [--cpu=ms] [--shot=file.png] [--eval=code] [--json]
// Opens the offline game the way a player does and reports what they feel:
// time to the menu, time from Play to the first frame, long frames in the
// first two seconds, and frame time percentiles while a tower comes down.
//   --wait   press Play only once the menu says that loading is complete
//   --gpu=N  add N rounds of shader work per pixel, to imitate a weak card
//   --cpu=ms add busy time to every frame, to imitate a slow processor
// Needs playwright-core from any npx cache, or PLAYWRIGHT=/path/to/playwright-core.
import {createRequire} from 'node:module'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {instrument} from './instrument.mjs'

const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{
  const [k,...v]=a.slice(2).split('=');return [k,v.length?v.join('='):true]}))
const file=process.argv.slice(2).find(a=>!a.startsWith('--'))
const browserName=args.browser||'chrome',seconds=Number(args.seconds||12)

function playwright(){
  const cache=join(homedir(),'.npm/_npx')
  const found=[process.env.PLAYWRIGHT,...(existsSync(cache)?readdirSync(cache):[]).map(d=>join(cache,d,'node_modules/playwright-core'))]
  const path=found.find(p=>p&&existsSync(p))
  if(!path)throw Error('playwright-core not found. Set PLAYWRIGHT to its folder.')
  return createRequire(import.meta.url)(path)
}
const at=(list,q)=>list.length?+list[Math.min(list.length-1,Math.floor(q*list.length))].toFixed(1):null
function summary(frames){
  const s=frames.slice().sort((a,b)=>a-b),sum=s.reduce((a,b)=>a+b,0)
  return {frames:s.length,fps:sum?+(1000*s.length/sum).toFixed(1):0,median:at(s,.5),p95:at(s,.95),p99:at(s,.99),worst:at(s,1),
    over20:s.filter(t=>t>20).length,over34:s.filter(t=>t>34).length,over50:s.filter(t=>t>50).length}
}
const {chromium,firefox}=playwright()
const flags=['--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio','--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required']
const browser=browserName==='firefox'?
  await firefox.launch({headless:true,firefoxUserPrefs:{'webgl.force-enabled':true,'media.volume_scale':'0.0'}}):
  await chromium.launch({headless:true,channel:'chrome',args:flags})
const out={file,browser:browserName,mb:+(statSync(file).size/1e6).toFixed(1)}
try{
  const page=await browser.newPage({viewport:{width:Number(args.w||1920),height:Number(args.h||1080)}})
  const problems=[]
  page.on('console',m=>{if(['error','warning'].includes(m.type()))problems.push(m.text().slice(0,300))})
  page.on('pageerror',e=>problems.push('PAGE '+String(e.stack||e).slice(0,500)))
  await page.addInitScript(instrument,{gpu:Number(args.gpu||0),cpu:Number(args.cpu||0)})
  if(args.prefs)await page.addInitScript(p=>localStorage.setItem('faultline.prefs.v1',p),args.prefs)
  await page.goto(pathToFileURL(resolve(file)).href,{waitUntil:'commit'})
  await page.waitForFunction(()=>document.querySelector('#main-list button'),null,{timeout:60000})
  out.menu=Math.round(await page.evaluate(()=>window.__pace.menu??performance.now()))
  if(args.wait){
    await page.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:120000,polling:50})
    out.loaded=Math.round(await page.evaluate(()=>window.__pace.ready))
    out.loadingBlocks=await page.evaluate(()=>window.__pace.blocks())
    await page.waitForTimeout(Number(args.idle||600))
  }
  await page.evaluate(()=>{window.__pace.clicked=performance.now();document.querySelector('[data-command=free]').click()})
  await page.waitForFunction(()=>window.__pace.frames.length>1,null,{timeout:120000,polling:20})
  // The second frame starts once the first one is complete.
  out.playToFrame=Math.round(await page.evaluate(()=>window.__pace.frames[1].at-window.__pace.clicked))
  if(args.steps)await (new Function('page','out','return (async()=>{'+args.steps+'})()'))(page,out)
  else{
    await page.waitForTimeout(3000)
    await page.evaluate(()=>window.__pace.mark('fire'))
    // One floor lower on the tower ahead, then two bolts.
    await page.keyboard.down('ArrowDown');await page.waitForTimeout(90);await page.keyboard.up('ArrowDown')
    await page.keyboard.down('Enter');await page.waitForTimeout(1500);await page.keyboard.up('Enter')
    await page.waitForTimeout(Math.max(0,seconds-4.6)*1000)
  }
  const log=await page.evaluate(()=>window.__pace.report())
  const {frames,fireAt}=log
  out.first2s=summary(frames.filter(f=>f.at-frames[0].at<2000).slice(1).map(f=>f.gap))
  out.idle=summary(frames.filter(f=>f.at-frames[0].at>=1000&&f.at<fireAt).map(f=>f.gap))
  out.collapse=summary(frames.filter(f=>f.at>=fireAt).map(f=>f.gap))
  out.script={median:at(frames.map(f=>f.busy).sort((a,b)=>a-b),.5),p95:at(frames.map(f=>f.busy).sort((a,b)=>a-b),.95)}
  out.sizes=log.sizes
  if(args.eval)out.eval=await page.evaluate(args.eval)
  if(args.shot)await page.screenshot({path:args.shot})
  out.problems=problems.slice(0,6)
  if(args.raw)out.raw=frames.map(f=>[Math.round(f.at-frames[0].at),+f.gap.toFixed(1),+f.busy.toFixed(1)])
}finally{await browser.close()}
console.log(args.json?JSON.stringify(out):Object.entries(out).map(([k,v])=>k.padEnd(14)+JSON.stringify(v)).join('\n'))
