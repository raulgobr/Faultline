// A headless Chrome on the real graphics card with the lab page open, driven
// through the DevTools protocol, and the Vite server that feeds it.
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'

const flags=['--headless=new','--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--use-gl=angle','--use-angle=gl',
  '--ignore-gpu-blocklist','--enable-gpu','--mute-audio','--hide-scrollbars','--disable-extensions',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding','about:blank']
const pause=ms=>new Promise(done=>setTimeout(done,ms))

export async function openLab(root){
  const server=await createServer({root,configFile:false,logLevel:'error',
    server:{host:'127.0.0.1',port:0,hmr:false,watch:null},optimizeDeps:{include:['three','@dimforge/rapier3d-simd-compat']}})
  await server.listen()
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/tools/gpu/lab.html'
  const profile=mkdtempSync(join(tmpdir(),'faultline-lab-'))
  const chrome=spawn(process.env.CHROME||'google-chrome',['--user-data-dir='+profile,...flags],{stdio:['ignore','ignore','pipe']})
  // Whoever is cut short must not leave a browser behind.
  process.on('exit',()=>chrome.kill('SIGKILL'))
  const socket=new WebSocket(await new Promise((done,fail)=>{
    let text=''
    chrome.stderr.on('data',d=>{text+=d;const m=text.match(/ws:\/\/\S+/);if(m)done(m[0])})
    chrome.on('exit',()=>fail(Error('Chrome closed early')))
    setTimeout(()=>fail(Error('Chrome did not start')),40000)
  }))
  await new Promise(done=>socket.onopen=done)
  const waiting=new Map(),errors=[]
  let id=0,session
  socket.onmessage=event=>{
    const m=JSON.parse(event.data)
    if(m.id&&waiting.has(m.id)){
      const {done,fail}=waiting.get(m.id)
      waiting.delete(m.id)
      m.error?fail(Error(m.error.message)):done(m.result)
    }else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description?.slice(0,600))
    else if(m.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(m.params.type))
      errors.push(m.params.args.map(a=>a.value||a.description).join(' ').slice(0,600))
  }
  const send=(method,params={})=>new Promise((done,fail)=>{
    waiting.set(++id,{done,fail})
    socket.send(JSON.stringify({id,method,params,...(session&&{sessionId:session})}))
  })
  const evaluate=async expression=>{
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
    return r.result.value
  }
  const {targetId}=await send('Target.createTarget',{url:'about:blank'})
  session=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId
  await send('Runtime.enable')
  await send('Page.enable')
  const load=async()=>{
    await send('Page.navigate',{url})
    await pause(300)
    for(let i=0;i<600&&!await evaluate('!!window.lab').catch(()=>false);i++)await pause(100)
    return evaluate('lab.ready')
  }
  const close=async()=>{
    const gone=new Promise(done=>chrome.once('close',done))
    chrome.kill('SIGKILL')
    await Promise.all([gone,server.close()])
    for(let i=0;i<10;i++)try{rmSync(profile,{recursive:true,force:true});break}catch{await pause(200)}
  }
  return {evaluate,load,close,errors}
}
