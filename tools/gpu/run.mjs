// Usage: node tools/gpu/run.mjs <group[,group]> [--out=dir] [--look=day] [--quality=high]
//        [--w=1600] [--h=900] [--settle=32] [--only=name,name] [--mask=1] [--bench] [--passes] [--play] [--areas=docks,fort]
// Drives a headless Chrome on the real GPU through the DevTools protocol.
// No packages are needed beyond the Vite dependency the project already has.
import {spawn} from 'node:child_process'
import {mkdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {groups} from './scenes.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{
  const [k,v]=a.slice(2).split('=');return [k,v??true]}))
const names=(process.argv.slice(2).find(a=>!a.startsWith('--'))||'city').split(',')
const out=resolve(root,args.out||'tools/gpu/out/latest')
mkdirSync(out,{recursive:true})

const server=await createServer({root,configFile:false,logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null},optimizeDeps:{include:['three','@dimforge/rapier3d-simd-compat']}})
await server.listen()
const url='http://127.0.0.1:'+server.httpServer.address().port+'/tools/gpu/lab.html'

const profile=mkdtempSync(join(tmpdir(),'faultline-lab-'))
const chrome=spawn(process.env.CHROME||'google-chrome',['--headless=new','--remote-debugging-port=0',
  '--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--use-gl=angle','--use-angle=gl',
  '--ignore-gpu-blocklist','--enable-gpu','--mute-audio','--hide-scrollbars','--disable-extensions',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding','about:blank'],{stdio:['ignore','ignore','pipe']})
// A run that is cut short must not leave its browser behind.
process.on('exit',()=>chrome.kill('SIGKILL'))
for(const signal of ['SIGTERM','SIGINT','SIGHUP'])process.once(signal,()=>close(1))
const socketUrl=await new Promise((done,fail)=>{
  let text=''
  chrome.stderr.on('data',d=>{text+=d;const m=text.match(/ws:\/\/\S+/);if(m)done(m[0])})
  chrome.on('exit',()=>fail(Error('Chrome closed early')))
  setTimeout(()=>fail(Error('Chrome did not start')),20000)
})
const socket=new WebSocket(socketUrl)
await new Promise(done=>socket.onopen=done)
let id=0
const waiting=new Map()
let session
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
  for(let i=0;i<200&&!await evaluate('!!window.lab').catch(()=>false);i++)await new Promise(d=>setTimeout(d,100))
  const info=await evaluate('lab.ready')
  console.log(info.renderer)
  const common={quality:args.quality||'high',settle:Number(args.settle||32),...args.look&&{look:args.look}}
  if(args.mask)common.mask=Number(args.mask)
  if(args.w)common.w=Number(args.w)
  if(args.h)common.h=Number(args.h)
  const only=args.only&&String(args.only).split(',')
  const log=[]
  for(const name of names){
    // The districts on the shores: --areas or --areas=docks,fort, or groups[name].areas.
    const areas=args.areas===true?true:args.areas?String(args.areas).split(','):groups[name].areas??false
    await evaluate(`lab.reset(${JSON.stringify({areas})})`)
    for(const step of groups[name]){
      if(step.tick)log.push({group:name,...await evaluate(`lab.tick(${step.tick},${JSON.stringify({fire:step.fire||0,weapon:step.weapon||0})})`)})
      if(step.aim)await evaluate(`lab.aim(${JSON.stringify(step.aim[0])},${JSON.stringify(step.aim[1])})`)
      if(step.eval)console.log(name,JSON.stringify(await evaluate(`lab.eval(${JSON.stringify(step.eval)})`)))
      if(!step.shot||only&&!only.includes(step.shot))continue
      const {shot,...view}=step,options={...view,...common,...step.ramp&&{settle:step.settle}}
      if(args.bench||args.passes){
        const r=await evaluate(args.passes?`lab.passes(${JSON.stringify(options)})`:`lab.bench(${JSON.stringify(options)})`)
        console.log(shot.padEnd(18),JSON.stringify(r));log.push({shot,...r});continue
      }
      const r=await evaluate(`lab.shot(${JSON.stringify(options)})`)
      writeFileSync(join(out,shot+'.png'),Buffer.from(r.data,'base64'))
      delete r.data
      console.log(shot.padEnd(18),JSON.stringify(r));log.push({shot,...r})
    }
    console.log(name,JSON.stringify(await evaluate('lab.inspect()')))
  }
  if(args.play){
    await evaluate('lab.reset()');await evaluate('lab.tick(16)');await evaluate('lab.aim([3,66,96],[25.5,37.5,31.4])')
    const r=await evaluate(`lab.play(${JSON.stringify({frames:600,fire:36,eye:[3,66,96],target:[25.5,40,31.4],fov:72,gun:true,w:1920,h:1080,...common})})`)
    console.log('play',JSON.stringify(r));log.push({play:r})
  }
  writeFileSync(join(out,'log.json'),JSON.stringify({info,common,log},null,1))
}catch(error){console.error(error);await close(1)}
await close()
