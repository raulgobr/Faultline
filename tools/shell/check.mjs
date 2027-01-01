// Usage: node tools/shell/check.mjs <portable file> [--browser=chrome|firefox] [--out=folder] [--only=name,name]
// Walks through everything around the simulation in the offline file:
// progress line, settings, screenshot, a lost graphics context and browsers
// without WebGL 2 or float images. Prints one line per check.
import {mkdirSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {launch} from './browser.mjs'
import {instrument} from './instrument.mjs'

const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{
  const [k,...v]=a.slice(2).split('=');return [k,v.length?v.join('='):true]}))
const file=pathToFileURL(resolve(process.argv.slice(2).find(a=>!a.startsWith('--')))).href
const name=args.browser||'chrome',folder=args.out||'.',only=typeof args.only==='string'?args.only.split(','):null
mkdirSync(folder,{recursive:true})
const browser=await launch(name)
let failures=0
const report=(ok,title,detail='')=>{
  if(!ok)failures++
  console.log((ok?'ok    ':'FAILED ')+name+'  '+title+(detail?'  '+detail:''))
}
const shot=(page,title)=>page.screenshot({path:join(folder,name+'-'+title+'.png')})
const ready=page=>page.waitForFunction(()=>document.body?.dataset.ready==='true',null,{timeout:150000,polling:50})
const playing=page=>page.waitForFunction(()=>window.__pace.frames.length>3,null,{timeout:60000,polling:20})
const told=page=>page.evaluate(()=>{const line=document.getElementById('news');return line.hidden?'':line.querySelector('strong').textContent})
async function open(context,before){
  const page=await context.newPage()
  page.problems=[]
  page.on('console',m=>{if(m.type()==='error')page.problems.push(m.text().slice(0,200))})
  page.on('pageerror',e=>page.problems.push('PAGE '+String(e.stack||e).slice(0,300)))
  await page.addInitScript(instrument,{})
  await page.addInitScript(listen)
  if(before)await page.addInitScript(before)
  await page.goto(file,{waitUntil:'commit'})
  return page
}
// Measures what the game sends to the loudspeaker.
function listen(){
  const connect=AudioNode.prototype.connect,ears=[]
  AudioNode.prototype.connect=function(target,...rest){
    if(target instanceof AudioDestinationNode){
      const ear=this.context.createAnalyser()
      ears.push(ear)
      connect.call(this,ear)
    }
    return connect.call(this,target,...rest)
  }
  window.__loudness=()=>Math.max(0,...ears.map(ear=>{
    const wave=new Float32Array(ear.fftSize)
    ear.getFloatTimeDomainData(wave)
    return Math.sqrt(wave.reduce((sum,v)=>sum+v*v,0)/wave.length)
  }))
}
const context=(options={})=>browser.newContext({viewport:{width:1920,height:1080},acceptDownloads:true,...options})

const checks={
  async loading(){
    const page=await open(await context(),()=>{
      window.__parts=[]
      setInterval(()=>{
        const bar=document.getElementById('progress')
        if(bar&&!bar.hidden)window.__parts.push(Number(bar.getAttribute('aria-valuenow')))
      },40)
    })
    await page.waitForFunction(()=>window.__parts?.at(-1)>20,null,{timeout:60000,polling:20})
    await shot(page,'loading')
    // Play before everything is ready waits on the loading screen.
    await page.evaluate(()=>document.querySelector('[data-command=free]').click())
    const early=await page.evaluate(()=>document.body.dataset.screen)
    await shot(page,'waiting')
    await playing(page)
    const parts=await page.evaluate(()=>window.__parts)
    report(early==='loading','Play before loading is complete shows progress',early)
    report(parts.every((v,i)=>!i||v>=parts[i-1])&&parts.at(-1)>=90,'progress only grows and ends full','last '+parts.at(-1)+'%, '+new Set(parts).size+' values')
    report(!page.problems.length,'no errors while loading',page.problems.join(' | '))
    await page.context().close()
  },
  async settings(){
    const page=await open(await context())
    await ready(page)
    await page.evaluate(()=>document.querySelector('[data-command=settings]').click())
    await page.selectOption('select[name=quality]','medium')
    await page.selectOption('select[name=look]','rain')
    for(const [field,value] of [['scale','.75'],['fov','85'],['sensitivity','1.5'],['volume','.3']])
      await page.evaluate(([field,value])=>{
        const input=document.querySelector('input[name='+field+']')
        input.value=value
        input.dispatchEvent(new Event('input',{bubbles:true}))
      },[field,value])
    await page.click('input[name=sharpen]')
    await shot(page,'settings')
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('faultline.prefs.v1')))
    const want={quality:'medium',look:'rain',scale:.75,fov:85,sensitivity:1.5,volume:.3,sharpen:false}
    const same=got=>got&&Object.entries(want).every(([k,v])=>got[k]===v)
    report(same(await read()),'settings are stored',JSON.stringify(await read()))
    await page.keyboard.press('Escape')
    await page.reload({waitUntil:'commit'})
    await ready(page)
    await page.evaluate(()=>document.querySelector('[data-command=settings]').click())
    const shown=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#panel [name]')].map(e=>[e.name,e.type==='checkbox'?e.checked:e.type==='range'?Number(e.value):e.value])))
    report(same(shown),'settings come back after a reload',JSON.stringify(shown))
    await page.keyboard.press('Escape')
    await page.evaluate(()=>document.querySelector('[data-command=free]').click())
    await playing(page)
    const size=await page.evaluate(()=>{const c=document.getElementById('game');return c.width+'x'+c.height})
    report(size==='1440x810','render scale sets the image size',size)
    await capture(page,'screenshot in full size from a smaller image')
    await shot(page,'rain')
    report(!page.problems.length,'no errors with changed settings',page.problems.join(' | '))
    await page.context().close()
  },
  async recovery(){
    const page=await open(await context())
    await ready(page)
    await page.evaluate(()=>document.querySelector('[data-command=free]').click())
    await playing(page)
    await page.waitForTimeout(800)
    await capture(page,'screenshot at the native size')
    // A running chainsaw must not keep droning while nothing is drawn.
    await page.keyboard.press('Digit6')
    await page.keyboard.press('Digit6')
    await page.keyboard.down('Enter')
    await page.waitForTimeout(1500)
    const loud=await page.evaluate(()=>window.__loudness())
    const before=await page.evaluate(()=>window.__pace.frames.length)
    await page.evaluate(()=>{
      const lose=window.__pace.gl.getExtension('WEBGL_lose_context')
      lose.loseContext()
      setTimeout(()=>lose.restoreContext(),2600)
    })
    await page.waitForTimeout(300)
    const notice=await told(page)
    await page.waitForTimeout(1900)
    const quiet=await page.evaluate(()=>window.__loudness())
    await page.keyboard.up('Enter')
    report(quiet<loud*.05,'sounds stop while the picture is gone','level '+loud.toFixed(4)+' before, '+quiet.toFixed(4)+' after')
    const began=Date.now()
    await page.waitForFunction(()=>/restored|Simple/.test(document.querySelector('#news strong').textContent),null,{timeout:60000,polling:20})
    report(notice==='Restoring graphics','a lost context shows a notice',notice)
    report(await told(page)==='Graphics restored','the renderer comes back',await told(page)+' after '+(Date.now()-began)+' ms')
    await page.waitForTimeout(900)
    await shot(page,'restored')
    const {frames,screen,mode}=await page.evaluate(()=>({frames:window.__pace.frames.length,screen:document.body.dataset.screen,mode:document.getElementById('mode-label').textContent}))
    report(screen==='playing'&&frames>before&&!/CPU/.test(mode),'the run goes on',screen+', '+mode)
    // The driver never gives it back.
    await page.evaluate(()=>window.__pace.gl.getExtension('WEBGL_lose_context').loseContext())
    await page.waitForFunction(()=>/Simple/.test(document.querySelector('#news strong').textContent),null,{timeout:60000,polling:20})
    const message=await told(page)
    await page.waitForTimeout(700)
    await shot(page,'given-up')
    report(/Simple graphics/.test(message),'a context that stays away ends in simple graphics',message)
    report(!page.problems.length,'no errors around a lost context',page.problems.join(' | '))
    await page.context().close()
  },
  // Another look is drawn behind the menu. Play in that moment has to wait.
  async retune(){
    const page=await open(await context())
    await ready(page)
    await page.evaluate(()=>{
      window.__early=[]
      let pressed=false
      new MutationObserver(()=>{
        const drawing=document.body.classList.contains('practice')
        if(document.body.dataset.screen==='playing')window.__early.push(drawing)
        else if(drawing&&!pressed){
          pressed=true
          document.querySelector('[data-command=free]').click()
        }
      }).observe(document.body,{attributes:true})
      document.querySelector('[data-command=settings]').click()
    })
    await page.selectOption('select[name=look]','rain')
    await playing(page)
    await page.waitForTimeout(500)
    const early=await page.evaluate(()=>[...window.__early,document.body.classList.contains('practice')])
    report(early.length>1&&!early.includes(true),'Play during a redraw waits for its end',early.length+' looks')
    report(!page.problems.length,'no errors after a change of look',page.problems.join(' | '))
    await page.context().close()
  },
  // One bad frame is skipped. An error in every frame ends the run.
  async faults(){
    const page=await open(await context(),()=>{
      const now=performance.now.bind(performance),request=requestAnimationFrame.bind(window)
      let inside=false
      window.__bad=0
      window.requestAnimationFrame=f=>request(t=>{
        inside=true
        try{f(t)}finally{inside=false}
      })
      performance.now=()=>{
        if(inside&&window.__bad>0){
          window.__bad--
          throw Error('planted fault')
        }
        return now()
      }
    })
    await ready(page)
    await page.evaluate(()=>document.querySelector('[data-command=free]').click())
    await playing(page)
    const look=()=>page.evaluate(()=>({screen:document.body.dataset.screen,frames:window.__pace.frames.length,left:window.__bad}))
    const before=await look()
    await page.evaluate(()=>{window.__bad=1})
    await page.waitForTimeout(1200)
    const after=await look()
    report(after.screen==='playing'&&!after.left&&after.frames>before.frames+5,'one bad frame does not end the run',JSON.stringify(after))
    report(page.problems.length===1,'the error is reported once',page.problems.length+' times')
    await page.evaluate(()=>{window.__bad=1e9})
    await page.waitForFunction(()=>document.body.dataset.screen==='menu',null,{timeout:20000,polling:20})
    await page.evaluate(()=>{window.__bad=0})
    await shot(page,'fault')
    const text=await page.evaluate(()=>document.body.innerText)
    report(/planted fault/.test(text),'an error in every frame ends the run with a message')
    await page.keyboard.press('Escape')
    await page.evaluate(()=>{
      window.__pace.frames.length=0
      document.querySelector('[data-command=free]').click()
    })
    await playing(page)
    await page.waitForTimeout(500)
    report((await look()).screen==='playing','a new run starts after that')
    await page.context().close()
  },
  async fallback(){
    for(const [title,before] of [['no WebGL 2',()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...rest){return type==='webgl2'?null:get.call(this,type,...rest)}
    }],['no float images',()=>{
      const get=WebGL2RenderingContext.prototype.getExtension
      WebGL2RenderingContext.prototype.getExtension=function(name){return name==='EXT_color_buffer_float'?null:get.call(this,name)}
    }]]){
      const page=await open(await context({viewport:{width:1280,height:720}}),before)
      await ready(page)
      await page.evaluate(()=>document.querySelector('[data-command=free]').click())
      await playing(page)
      const message=await told(page)
      await shot(page,title.replaceAll(' ','-'))
      report(/Simple graphics/.test(message),title+' starts simple graphics',message)
      report(!page.problems.length,title+' runs without errors',page.problems.join(' | '))
      await page.context().close()
    }
  }
}
// Presses K during play, saves the file and looks at its size and at the
// longest frame meanwhile.
async function capture(page,title){
  const from=await page.evaluate(()=>window.__pace.frames.length)
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.keyboard.press('KeyK')])
  const path=join(folder,name+'-'+title.replaceAll(' ','-')+'.png')
  await download.saveAs(path)
  const data=readFileSync(path),size=data.readUInt32BE(16)+'x'+data.readUInt32BE(20)
  const frames=(await page.evaluate(()=>window.__pace.frames.map(f=>[f.gap,f.busy])))
  const around=frames.slice(from),usual=frames.slice(Math.max(0,from-20),from).map(f=>f[0]).sort((a,b)=>a-b)
  report(size==='1920x1080',title,size+', '+(data.length/1e6).toFixed(1)+' MB, longest frame '+Math.max(...around.map(f=>f[0])).toFixed(0)+
    ' ms, longest script '+Math.max(...around.map(f=>f[1])).toFixed(0)+' ms, usual frame '+usual[usual.length>>1]?.toFixed(0)+' ms')
}
try{
  for(const [title,check] of Object.entries(checks)){
    if(only&&!only.includes(title))continue
    try{await check()}catch(error){report(false,title,String(error).split('\n')[0])}
  }
}finally{await browser.close()}
process.exitCode=failures?1:0
