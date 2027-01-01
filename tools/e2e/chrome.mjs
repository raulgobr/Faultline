// Drives the installed Google Chrome over the DevTools protocol, like
// tools/gpu/run.mjs, with a throwaway profile. Needs no packages.
import {spawn} from 'node:child_process'
import {guard} from './guard.mjs'
import {within} from './wait.mjs'

const flags=['--headless=new','--remote-debugging-port=0','--no-first-run','--no-default-browser-check',
  '--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio','--hide-scrollbars',
  '--disable-extensions','--disable-background-timer-throttling','--disable-renderer-backgrounding']
const special={Space:[' ',32],ShiftLeft:['Shift',16],Escape:['Escape',27],Enter:['Enter',13,'\r'],Tab:['Tab',9],
  ArrowLeft:['ArrowLeft',37],ArrowUp:['ArrowUp',38],ArrowRight:['ArrowRight',39],ArrowDown:['ArrowDown',40]}
export function keyDetails(code){
  if(special[code])return special[code]
  const name=code.replace(/^(Key|Digit)/,'')
  return [name.toLowerCase(),name.charCodeAt(0),name.toLowerCase()]
}

function connect(url,onEvent){
  const socket=new WebSocket(url),waiting=new Map()
  let id=0,closed=false
  const fail=()=>{
    closed=true
    for(const {reject} of waiting.values())reject(Error('Chrome closed the connection'))
    waiting.clear()
  }
  socket.onclose=fail
  socket.onmessage=({data})=>{
    const message=JSON.parse(data),call=waiting.get(message.id)
    if(!message.id)return onEvent(message.method,message.params)
    waiting.delete(message.id)
    message.error?call?.reject(Error(message.error.message)):call?.resolve(message.result)
  }
  const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
    if(closed)return reject(Error('Chrome closed the connection'))
    waiting.set(++id,{resolve,reject})
    socket.send(JSON.stringify({id,method,params,...(sessionId&&{sessionId})}))
  })
  return new Promise((resolve,reject)=>{
    socket.onopen=()=>resolve(send)
    socket.onerror=()=>reject(Error('Chrome refused the connection'))
  })
}

function launch(width,height){
  const {folder,env,release}=guard()
  const child=spawn(process.env.CHROME||'google-chrome',
    [...flags,'--user-data-dir='+folder,'--window-size='+width+','+height,'about:blank'],{env,stdio:['ignore','ignore','pipe']})
  const address=new Promise((resolve,reject)=>{
    let text=''
    child.stderr.on('data',data=>{
      text+=data
      const found=text.match(/ws:\/\/\S+/)
      if(found)resolve(found[0])
    })
    child.once('error',()=>reject(Error('google-chrome is not installed. Set CHROME to its path.')))
    child.once('exit',()=>reject(Error('Chrome closed early')))
  })
  const close=async()=>{
    const gone=child.exitCode===null&&child.signalCode===null?new Promise(done=>child.once('close',done)):null
    child.kill('SIGKILL')
    await gone
    release()
  }
  return {address,close,pid:child.pid,alive:()=>child.exitCode===null&&child.signalCode===null}
}

export async function openChrome({width,height,probe,downloads}){
  const issues=[],saved=[]
  const child=launch(width,height)
  try{
    const onEvent=(method,params)=>{
      if(method==='Runtime.exceptionThrown'){
        const {exception,text}=params.exceptionDetails
        issues.push({kind:'page',text:exception?.description||text})
      }else if(method==='Runtime.consoleAPICalled'&&['error','warning','assert'].includes(params.type)){
        issues.push({kind:params.type==='warning'?'warning':'console',text:params.args.map(a=>a.value??a.description).join(' ')})
      }else if(method==='Log.entryAdded'&&['error','warning'].includes(params.entry.level)){
        // WebGL complaints and blocked resources arrive here, not as console calls.
        issues.push({kind:params.entry.level==='error'?'console':'warning',text:params.entry.text})
      }else if(method==='Inspector.targetCrashed')issues.push({kind:'page',text:'The page crashed'})
      else if(method==='Browser.downloadProgress'&&params.state==='completed')saved.push(params.filePath)
    }
    const send=await connect(await within(child.address,20000,'Chrome did not start'),onEvent)
    const {product}=await send('Browser.getVersion')
    const {targetId}=await send('Target.createTarget',{url:'about:blank'})
    const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true})
    const page=(method,params)=>send(method,params,sessionId)
    for(const domain of ['Runtime','Page','Log','Inspector'])await page(domain+'.enable')
    await page('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
    await page('Page.addScriptToEvaluateOnNewDocument',{source:probe})
    await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads,eventsEnabled:true})
    return {name:'chrome',version:product.replace('/',' '),issues,saved,
      pid:child.pid,alive:child.alive,close:child.close,command:page,...controls(page)}
  }catch(error){await child.close();throw error}
}

function controls(page){
  const mouse={x:0,y:0,buttons:0}
  let shift=0
  const point=(type,button='none',extra={})=>page('Input.dispatchMouseEvent',{type,x:mouse.x,y:mouse.y,button,
    buttons:mouse.buttons,modifiers:shift,clickCount:type==='mousePressed'||type==='mouseReleased'?1:0,...extra})
  const key=async(type,code)=>{
    const [name,number,text]=keyDetails(code)
    if(code==='ShiftLeft')shift=type==='keyDown'?8:0
    await page('Input.dispatchKeyEvent',{type:type==='keyDown'&&!text?'rawKeyDown':type,code,key:name,
      windowsVirtualKeyCode:number,modifiers:shift,...(type==='keyDown'&&text&&{text})})
  }
  return {
    async open(url){await page('Page.navigate',{url})},
    async evaluate(fn,arg){
      const {result,exceptionDetails}=await page('Runtime.evaluate',
        {expression:'('+fn+')('+(arg===undefined?'':JSON.stringify(arg))+')',awaitPromise:true,returnByValue:true})
      if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text)
      return result.value
    },
    keyDown:code=>key('keyDown',code),
    keyUp:code=>key('keyUp',code),
    async moveTo(x,y){mouse.x=x;mouse.y=y;await point('mouseMoved')},
    // Chrome reports the distance between two events, even far outside the window.
    async nudge(dx,dy){mouse.x+=dx;mouse.y+=dy;await point('mouseMoved')},
    async mouseDown(button='left'){mouse.buttons|=button==='right'?2:1;await point('mousePressed',button)},
    async mouseUp(button='left'){mouse.buttons&=button==='right'?1:2;await point('mouseReleased',button)},
    async screenshot(){
      const {data}=await page('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})
      return Buffer.from(data,'base64')
    },
    async heap(){
      await page('HeapProfiler.collectGarbage')
      return (await page('Runtime.getHeapUsage')).usedSize/1048576
    }
  }
}
