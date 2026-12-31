#!/usr/bin/env node
// Pictures of the people from the final files, posed by the game's own code.
// Usage: node tools/people/view.mjs [--dir=src/assets] [--out=people.jpg] [--names=a,b] [--shot=body|face|hands|poses|levels|far|line]
//        [--poses=rest,walk,sit] [--level=0 (0 is the close-up, 1 to 3 the levels further away)] [--yaw=0,40,180] [--w=360] [--h=640] [--plain=1] [--shade=1] [--gap=.85]
//        [--at=1.4 (height to look at)] [--far=1 (distance)] [--fov=30]
// Several sheets in one run: --plan=sheets.json, a list of such options, for example [{"out":"a.jpg","shot":"face"}].
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {createReadStream,existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,extname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{
  const [k,v]=a.slice(2).split('=');return [k,v??'1']}))
const folder=resolve(root,args.dir||'src/assets'),sheets=args.plan?JSON.parse(readFileSync(args.plan,'utf8')).map(s=>({...args,...s})):[args]
const type={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp'}
const server=createServer((ask,answer)=>{
  const path=decodeURIComponent(new URL(ask.url,'http://x').pathname)
  const file=path.startsWith('/people/')?join(folder,path.slice(8)):join(root,path)
  if(path.includes('..')||!existsSync(file)){answer.writeHead(404).end();return}
  answer.writeHead(200,{'content-type':type[extname(file)]||'application/octet-stream'})
  createReadStream(file).pipe(answer)
})
await new Promise(done=>server.listen(0,'127.0.0.1',done))

function shots(names,args){
  const list=(args.names||'').split(',').filter(Boolean),chosen=list.length?list:names
  const poses=(args.poses||'rest').split(','),yaws=(args.yaw||'0').split(',').map(v=>v*Math.PI/180),level=Number(args.level||0)
  const plain=Number(args.plain||0),out=[]
  const add=(people,rest)=>out.push({people,plain,shade:!!args.shade,w:Number(args.w||360),h:Number(args.h||640),fov:30,...rest})
  const body={eye:[0,1.15,4.1],look:[0,.9,0]}
  const kind=args.shot||'body'
  if(kind==='line'){
    // The whole cast side by side, seen from eye height.
    const gap=Number(args.gap||.85),x=i=>(i-(chosen.length-1)/2)*gap
    for(const pose of poses)for(const yaw of yaws)add(chosen.map((name,i)=>({name,pose,yaw,level,x:x(i)})),
      {eye:[0,1.65,Number(args.far||chosen.length*.95)],look:[0,Number(args.look||.9),0],fov:Number(args.fov||42),reach:chosen.length*.5+1})
    return out
  }
  for(const name of chosen){
    if(kind==='levels')for(const l of [0,1,2,3])for(const yaw of yaws)add([{name,pose:poses[0],yaw,level:l}],body)
    else if(kind==='far')for(const [l,d] of [[0,2],[0,5],[1,9],[2,18],[3,40]])add([{name,pose:poses[0],yaw:yaws[0],level:l}],{eye:[0,1.65,d],look:[0,d<3?1.25:.95,0],fov:d<3?60:Math.min(30,110/d)})
    else for(const pose of poses)for(const yaw of yaws){
      const one=[{name,pose,yaw,level}]
      if(args.at){
        const at=Number(args.at),up=Number(args.up||0)
        add(one,{eye:[0,at+up,Number(args.far||1)],look:[0,at,0],fov:Number(args.fov||30),reach:1.1})
        continue
      }
      if(kind==='face')add(one,{eye:[0,1.66,Number(args.far||1.05)],look:[0,1.62,0],fov:22,reach:.8})
      else if(kind==='hands')add(one,{eye:[Math.sin(yaw)*0+.0,.85,1.3],look:[0,.8,0],fov:28,reach:.8})
      else add(one,body)
    }
  }
  return out
}

const profile=mkdtempSync(join(tmpdir(),'faultline-people-'))
const chrome=spawn(process.env.CHROME||'google-chrome',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,
  '--no-first-run','--no-default-browser-check','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio',
  '--disable-extensions','about:blank'],{stdio:['ignore','ignore','pipe']})
process.on('exit',()=>chrome.kill('SIGKILL'))
// The browser still writes to its throwaway profile until it is gone.
async function close(code){
  const gone=new Promise(done=>chrome.once('close',done))
  chrome.kill('SIGKILL')
  await gone
  rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100})
  process.exit(code)
}
const fail=error=>{console.error(error.message||error);return close(1)}
setTimeout(()=>fail('timeout'),Number(args.timeout||60)*1000).unref()
try{
  const address=await new Promise((done,no)=>{
    let text=''
    chrome.stderr.on('data',d=>{text+=d;const m=text.match(/ws:\/\/\S+/);if(m)done(m[0])})
    chrome.on('exit',()=>no(Error('Chrome closed early')))
  })
  const socket=new WebSocket(address),waiting=new Map()
  await new Promise(done=>{socket.onopen=done})
  let id=0,session
  socket.onmessage=({data})=>{
    const m=JSON.parse(data)
    if(waiting.has(m.id)){const {done,no}=waiting.get(m.id);waiting.delete(m.id);m.error?no(Error(m.error.message)):done(m.result)}
    else if(m.method==='Runtime.exceptionThrown')console.error('PAGE',m.params.exceptionDetails.exception?.description?.slice(0,500))
  }
  const send=(method,params={})=>new Promise((done,no)=>{waiting.set(++id,{done,no});socket.send(JSON.stringify({id,method,params,...(session&&{sessionId:session})}))})
  const evaluate=async expression=>{
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
    return r.result.value
  }
  const {targetId}=await send('Target.createTarget',{url:'about:blank'})
  session=(await send('Target.attachToTarget',{targetId,flatten:true})).sessionId
  await send('Runtime.enable');await send('Page.enable')
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/tools/people/view.html`})
  for(let i=0;i<100&&!await evaluate('!!window.viewer').catch(()=>false);i++)await new Promise(d=>setTimeout(d,100))
  const names=await evaluate(`viewer.load('/people')`)
  for(const sheet of sheets){
    const list=shots(names,sheet),columns=Number(sheet.columns||Math.min(list.length,8)),out=resolve(sheet.out||'people.jpg')
    const picture=await evaluate(`viewer.sheet(${JSON.stringify(list)},${columns})`)
    writeFileSync(out,Buffer.from(picture.split(',')[1],'base64'))
    console.log(out,list.length,'pictures')
  }
  await close(0)
}catch(error){await fail(error)}
