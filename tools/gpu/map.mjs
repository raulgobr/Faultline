// Usage: node tools/gpu/map.mjs [--areas=pinewood,quarry|all|none] [--shots=overview,north,at:-60:-1955:300,radar:0:40:-1450] [--out=dir] [--w=1879] [--h=922]
// Pictures of the opened map and of the radar, from the real page in a headless Chrome.
import {spawn} from 'node:child_process'
import {mkdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{const [k,v]=a.slice(2).split(/=(.*)/s);return [k,v??true]}))
const out=resolve(root,args.out||'tools/gpu/out/map'),[w,h]=[Number(args.w||1879),Number(args.h||922)]
mkdirSync(out,{recursive:true})
const server=await createServer({root,configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null},optimizeDeps:{include:['three','@dimforge/rapier3d-simd-compat']}})
await server.listen()
const profile=mkdtempSync(join(tmpdir(),'faultline-map-'))
const chrome=spawn(process.env.CHROME||'google-chrome',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check',
  '--mute-audio','--hide-scrollbars','--disable-extensions','--window-size='+w+','+h,'about:blank'],{stdio:['ignore','ignore','pipe']})
process.on('exit',()=>chrome.kill('SIGKILL'))
const socketUrl=await new Promise((done,fail)=>{
  let text=''
  chrome.stderr.on('data',d=>{text+=d;const m=text.match(/ws:\/\/\S+/);if(m)done(m[0])})
  setTimeout(()=>fail(Error('Chrome did not start')),20000)
})
const socket=new WebSocket(socketUrl),waiting=new Map()
await new Promise(done=>socket.onopen=done)
let id=0,session
socket.onmessage=event=>{
  const m=JSON.parse(event.data)
  if(m.id&&waiting.has(m.id)){const {done,fail}=waiting.get(m.id);waiting.delete(m.id);m.error?fail(Error(m.error.message)):done(m.result)}
  else if(m.method==='Runtime.exceptionThrown')console.error('PAGE',m.params.exceptionDetails.exception?.description?.slice(0,600))
  else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')console.error('PAGE',m.params.args.map(a=>a.value||a.description).join(' ').slice(0,600))
}
const send=(method,params={})=>new Promise((done,fail)=>{const n=++id;waiting.set(n,{done,fail});socket.send(JSON.stringify({id:n,method,params,...(session&&{sessionId:session})}))})
const evaluate=async expression=>{
  const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
  return r.result.value
}
let code=0
try{
  const {targetId}=await send('Target.createTarget',{url:'about:blank'})
  session=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId
  await send('Runtime.enable');await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false})
  await send('Page.navigate',{url:'http://127.0.0.1:'+server.httpServer.address().port+'/tools/gpu/map.html'})
  for(let i=0;i<600&&!await evaluate('!!window.lab').catch(()=>false);i++)await new Promise(d=>setTimeout(d,100))
  const areas=args.areas==='all'?true:!args.areas||args.areas==='none'?[]:String(args.areas).split(',')
  console.log('arena',await evaluate(`lab.reset(${JSON.stringify(areas)})`),'ms')
  if(args.eval)console.log(JSON.stringify(await evaluate(`lab.eval(${JSON.stringify(args.eval)})`)))
  const radars=[]
  for(const [n,shot] of String(args.shots||'overview').split(',').entries()){
    const [kind,...v]=shot.split(':')
    if(kind==='radar'){
      const [x,y,z,speed=0,yaw=0]=v.map(Number)
      console.log(shot,JSON.stringify(await evaluate(`lab.radar(${JSON.stringify({eye:[x,y,z],speed,yaw})})`)))
      radars.push({name:shot,src:await evaluate('lab.still()')})
      continue
    }
    const r=await evaluate(`lab.chart(${JSON.stringify(kind==='at'?{region:null,at:[Number(v[0]),Number(v[1])],r:Number(v[2])}:{region:kind})})`)
    console.log(shot,JSON.stringify(r))
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    writeFileSync(join(out,(args.name??'map')+'-'+(kind==='at'?'at'+n:kind)+'.png'),Buffer.from(data,'base64'))
  }
  if(radars.length){
    await evaluate(`lab.sheet(${JSON.stringify(radars)})`)
    await new Promise(d=>setTimeout(d,200))
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    writeFileSync(join(out,(args.name??'map')+'-radar.png'),Buffer.from(data,'base64'))
  }
}catch(error){console.error(error);code=1}
const gone=new Promise(done=>chrome.once('close',done))
chrome.kill('SIGKILL')
await Promise.all([gone,server.close()])
for(let i=0;i<10;i++)try{rmSync(profile,{recursive:true,force:true});break}catch{await new Promise(d=>setTimeout(d,200))}
process.exit(code)
