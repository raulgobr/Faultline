// Usage: node tools/audio/run.mjs [scene[,scene]] [--out=dir] [--audio=/src/game/audio.js]
//        [--volume=1] [--seed=10987] [--detail=2] [--without=roar,roll] [--profile] [--list]
// Renders the shipping mixer through an OfflineAudioContext in a headless
// Chrome, then writes a WAV, a spectrogram PNG and the numbers for each scene.
// Point --audio at another copy of the module to compare two versions.
// --without leaves out some recordings, to hear or measure the others alone.
// --profile lists where the mixer spends its main-thread time.
// No packages are needed beyond the Vite dependency the project already has.
import {spawn} from 'node:child_process'
import {mkdirSync,writeFileSync,mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{
  const [k,v]=a.slice(2).split('=');return [k,v??true]}))
const wanted=process.argv.slice(2).find(a=>!a.startsWith('--'))
const out=resolve(root,args.out||'output/audio/latest')
mkdirSync(out,{recursive:true})

const {dependencies}=JSON.parse(readFileSync(join(root,'package.json'),'utf8'))
// Isolation raises performance.now() from 100 to 5 microseconds.
const headers={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}
const server=await createServer({root,configFile:false,logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null,headers},optimizeDeps:{include:Object.keys(dependencies)}})
await server.listen()
const url='http://127.0.0.1:'+server.httpServer.address().port+'/tools/audio/lab.html?audio='+
  encodeURIComponent(args.audio||'/src/game/audio.js')

const profile=mkdtempSync(join(tmpdir(),'faultline-audio-'))
const chrome=spawn(process.env.CHROME||'google-chrome',['--headless=new','--remote-debugging-port=0',
  '--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-gpu','--mute-audio',
  '--disable-extensions','--disable-background-timer-throttling','--disable-renderer-backgrounding',
  '--autoplay-policy=no-user-gesture-required','about:blank'],{stdio:['ignore','ignore','pipe']})
const socketUrl=await new Promise((done,fail)=>{
  let text=''
  chrome.stderr.on('data',d=>{text+=d;const m=text.match(/ws:\/\/\S+/);if(m)done(m[0])})
  chrome.on('exit',()=>fail(Error('Chrome closed early')))
  setTimeout(()=>fail(Error('Chrome did not start')),20000)
})
const socket=new WebSocket(socketUrl)
await new Promise(done=>socket.onopen=done)
let id=0,session
const waiting=new Map()
socket.onmessage=event=>{
  const m=JSON.parse(event.data)
  if(m.id&&waiting.has(m.id)){
    const {done,fail}=waiting.get(m.id);waiting.delete(m.id)
    m.error?fail(Error(m.error.message)):done(m.result)
  }else if(m.method==='Runtime.exceptionThrown')console.error('PAGE',m.params.exceptionDetails.exception?.description?.slice(0,600))
  else if(m.method==='Runtime.consoleAPICalled'&&['error','warning'].includes(m.params.type))
    console.error('PAGE',m.params.args.map(a=>a.value||a.description).join(' ').slice(0,900))
}
const send=(method,params={})=>new Promise((done,fail)=>{
  const n=++id;waiting.set(n,{done,fail});socket.send(JSON.stringify({id:n,method,params,...(session&&{sessionId:session})}))
})
async function close(code=0){
  const gone=new Promise(done=>chrome.once('close',done))
  chrome.kill('SIGKILL')
  await Promise.all([gone,server.close()])
  // Helper processes can still flush the throwaway profile for a moment.
  for(let i=0;i<10;i++)try{rmSync(profile,{recursive:true,force:true});break}catch{await new Promise(d=>setTimeout(d,200))}
  process.exit(code)
}
// 16-bit stereo. Samples beyond full scale are clamped here exactly as a
// sound card would clamp them, so a listener hears the real distortion.
function wav(pcm,rate){
  const data=new Float32Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/4)
  const file=Buffer.alloc(44+data.length*2)
  file.write('RIFF',0);file.writeUInt32LE(36+data.length*2,4);file.write('WAVEfmt ',8)
  file.writeUInt32LE(16,16);file.writeUInt16LE(1,20);file.writeUInt16LE(2,22)
  file.writeUInt32LE(rate,24);file.writeUInt32LE(rate*4,28);file.writeUInt16LE(4,32);file.writeUInt16LE(16,34)
  file.write('data',36);file.writeUInt32LE(data.length*2,40)
  for(let i=0;i<data.length;i++)file.writeInt16LE(Math.round(Math.max(-1,Math.min(1,data[i]))*32767),44+i*2)
  return file
}
// Processor time of the thread that renders the sound, which stays accurate
// while other programs keep the machine busy. Linux only, and the thread is
// gone once a render ends, so it is read along the way.
function listen(){
  const read=path=>{try{return readFileSync(path,'utf8')}catch{return ''}}
  const list=path=>{try{return readdirSync(path)}catch{return []}}
  const below=pid=>[pid,...list(`/proc/${pid}/task`).flatMap(t=>read(`/proc/${pid}/task/${t}/children`).split(' ').filter(Boolean).flatMap(below))]
  let thread=null,ns=0
  const look=()=>{
    if(!thread)for(const pid of below(chrome.pid))for(const tid of list(`/proc/${pid}/task`)){
      if(read(`/proc/${pid}/task/${tid}/comm`).startsWith('OfflineAudio'))thread=`/proc/${pid}/task/${tid}/schedstat`
    }
    if(thread)ns=Number(read(thread).split(' ')[0])||ns
  }
  const timer=setInterval(look,60)
  return ()=>{clearInterval(timer);return ns/1e6}
}
// Self time by function below the mixer, including the browser's own calls.
// The one-time synthesis is left out. `unlockMs` covers what blocks a frame.
function costs(profile){
  const nodes=new Map(profile.nodes.map(n=>[n.id,n])),parent=new Map(),total=new Map()
  for(const n of profile.nodes)for(const child of n.children||[])parent.set(child,n.id)
  const ours=id=>{
    let found=false
    for(let n=nodes.get(id);n;n=nodes.get(parent.get(n.id))){
      if(['unlock','paint','painter'].includes(n.callFrame.functionName))return false
      found||=/\/audio[^/]*\.js/.test(n.callFrame.url)
    }
    return found
  }
  profile.samples.forEach((id,i)=>{
    if(!ours(id))return
    const {functionName,url,lineNumber}=nodes.get(id).callFrame
    const key=(functionName||'(anonymous)')+' '+url.split('/').pop().split('?')[0]+(url?':'+(lineNumber+1):'')
    total.set(key,(total.get(key)||0)+profile.timeDeltas[i]/1000)
  })
  return [...total].sort((a,b)=>b[1]-a[1]).slice(0,28).map(([k,ms])=>'  '+ms.toFixed(1).padStart(7)+' ms  '+k).join('\n')
}
try{
  const {targetId}=await send('Target.createTarget',{url:'about:blank'})
  session=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId
  await send('Runtime.enable');await send('Page.enable')
  await send('Page.navigate',{url})
  const evaluate=async expression=>{
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
    return r.result.value
  }
  for(let i=0;i<300&&!await evaluate('!!window.lab').catch(()=>false);i++)await new Promise(d=>setTimeout(d,100))
  const info=await evaluate('lab.ready')
  if(args.list){console.log(info.scenes.join('\n'));await close()}
  const names=wanted?String(wanted).split(','):info.scenes
  const options={volume:Number(args.volume??1),seed:Number(args.seed||10987),detail:Number(args.detail??2),
    without:args.without?String(args.without).split(','):[]}
  const log=[]
  if(args.profile){await send('Profiler.enable');await send('Profiler.setSamplingInterval',{interval:100})}
  for(const name of names){
    if(args.profile)await send('Profiler.start')
    const spent=listen()
    const {pcm,png,rate,...result}=await evaluate(`lab.render(${JSON.stringify(name)},${JSON.stringify(options)})`)
    const audioMs=spent()
    if(audioMs)result.cpu.threadShare=+(audioMs/result.seconds/10).toFixed(2)
    writeFileSync(join(out,name+'.wav'),wav(Buffer.from(pcm,'base64'),rate))
    writeFileSync(join(out,name+'.png'),Buffer.from(png,'base64'))
    console.log(name.padEnd(18),JSON.stringify(result))
    if(args.profile)console.log(costs((await send('Profiler.stop')).profile))
    log.push({name,...result})
    // After every scene: a run that is stopped keeps what it has measured.
    writeFileSync(join(out,'log.json'),JSON.stringify({audio:args.audio||'/src/game/audio.js',options,log},null,1))
  }
}catch(error){console.error(error);await close(1)}
await close()
