// Opens one page in a headless Chrome or Firefox on the real graphics card
// and evaluates expressions in it. Chrome speaks the DevTools protocol,
// Firefox WebDriver BiDi. Both are JSON over a WebSocket.
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {constants,tmpdir} from 'node:os'
import {join} from 'node:path'

const chromeFlags=['--headless=new','--remote-debugging-port=0','--no-first-run','--no-default-browser-check',
  '--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio','--disable-extensions','about:blank']
const firefoxPrefs={'webgl.force-enabled':true,'webgl.disabled':false,'gfx.webrender.all':true,
  'browser.shell.checkDefaultBrowser':false,'datareporting.policy.dataSubmissionEnabled':false,
  'toolkit.telemetry.reportingpolicy.firstRun':false,'app.update.enabled':false,'browser.aboutwelcome.enabled':false,
  'network.captive-portal-service.enabled':false,'network.connectivity-service.enabled':false,
  'dom.max_script_run_time':0,'webgl.enable-privileged-extensions':true}

// A browser must not outlive the script that opened it. Node announces its end
// after errors, but a signal, such as the SIGTERM of `timeout`, stops it at
// once. Signals are therefore turned into an ordinary end.
const SIGNALS=['SIGTERM','SIGINT','SIGHUP']
const quit=signal=>process.exit(128+constants.signals[signal])
// Helper processes can still write into the throwaway profile for a moment.
const discard=profile=>rmSync(profile,{recursive:true,force:true,maxRetries:12,retryDelay:50})
function endWithScript(browser,profile){
  const end=()=>{
    browser.kill('SIGKILL')
    // An ending script can no longer await anything, so it blocks while the
    // helpers notice. Deleted at once, they would create the folder again.
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,500)
    try{discard(profile)}catch{/* Only a temporary folder. */}
  }
  process.once('exit',end)
  for(const s of SIGNALS)process.on(s,quit)
  return ()=>{
    process.off('exit',end)
    for(const s of SIGNALS)process.off(s,quit)
  }
}

export async function openPage(url,kind='chrome'){
  const profile=mkdtempSync(join(tmpdir(),'faultline-sky-')),chrome=kind==='chrome'
  if(!chrome)writeFileSync(join(profile,'user.js'),
    Object.entries(firefoxPrefs).map(([k,v])=>`user_pref(${JSON.stringify(k)},${JSON.stringify(v)});`).join('\n'))
  const browser=chrome?spawn(process.env.CHROME||'google-chrome',['--user-data-dir='+profile,...chromeFlags],{stdio:['ignore','ignore','pipe']})
    :spawn(process.env.FIREFOX||'firefox',['--headless','--no-remote','--profile',profile,'--remote-debugging-port','0'],
      {stdio:['ignore','ignore','pipe']})
  const release=endWithScript(browser,profile)
  const address=await new Promise((done,fail)=>{
    let text=''
    browser.stderr.on('data',d=>{text+=d;const m=text.match(/ws:\/\/\S+/);if(m)done(m[0])})
    browser.on('exit',()=>fail(Error(kind+' closed early '+text.slice(-600))))
    setTimeout(()=>fail(Error(kind+' did not start')),40000).unref()
  })
  const socket=new WebSocket(chrome?address:address.replace(/\/$/,'')+'/session')
  await new Promise((done,fail)=>{socket.onopen=done;socket.onerror=()=>fail(Error('No connection to '+kind))})
  const waiting=new Map()
  let id=0,session
  socket.onmessage=event=>{
    const m=JSON.parse(event.data),call=waiting.get(m.id)
    if(call){
      waiting.delete(m.id)
      m.error?call.fail(Error(m.error.message??m.message??m.error)):call.done(m.result)
    }else if(m.method==='Runtime.exceptionThrown')console.error('PAGE',m.params.exceptionDetails.exception?.description?.slice(0,900))
    else if(m.method==='log.entryAdded'&&m.params.level==='error')console.error('PAGE',m.params.text?.slice(0,900))
  }
  const send=(method,params={})=>new Promise((done,fail)=>{
    waiting.set(++id,{done,fail})
    socket.send(JSON.stringify({id,method,params,...(session&&{sessionId:session})}))
  })
  let evaluate
  if(chrome){
    const {targetId}=await send('Target.createTarget',{url:'about:blank'})
    session=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId
    await send('Runtime.enable')
    await send('Page.enable')
    await send('Page.navigate',{url})
    evaluate=async expression=>{
      const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
      if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
      return r.result.value
    }
  }else{
    await send('session.new',{capabilities:{}})
    await send('session.subscribe',{events:['log.entryAdded']})
    const {contexts}=await send('browsingContext.getTree'),context=contexts[0].context
    await send('browsingContext.navigate',{context,url,wait:'complete'})
    // Results travel as one JSON string, which BiDi passes through untouched.
    evaluate=async expression=>{
      const r=await send('script.evaluate',{expression:`(async()=>JSON.stringify(await (${expression})))()`,
        target:{context},awaitPromise:true})
      if(r.type==='exception')throw Error(r.exceptionDetails.text)
      return r.result.value===undefined?undefined:JSON.parse(r.result.value)
    }
  }
  async function close(){
    const gone=new Promise(done=>browser.once('close',done))
    browser.kill('SIGKILL')
    await gone
    discard(profile)
    release()
  }
  return {evaluate,close}
}
