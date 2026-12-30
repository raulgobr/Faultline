// Usage: node tools/sky/run.mjs [--out=dir] [--browser=chrome|firefox] [--look=day,gold,rain] [--shots] [--dump]
// Measures the sky module on the real graphics card: decode, blur, harmonics,
// seams, sun position and timing. --shots also draws test spheres.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {openPage} from './browser.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{
  const [k,v]=a.slice(2).split('=');return [k,v??true]}))
const out=resolve(root,args.out||'tools/gpu/out/sky'),kind=args.browser||'chrome'
mkdirSync(out,{recursive:true})
const server=await createServer({root,configFile:false,logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
await server.listen()
const number=v=>typeof v==='number'?Number(v.toPrecision(4)):v
const print=(name,value)=>console.log(name.padEnd(14),JSON.stringify(value,(k,v)=>number(v)))
let page,code=0
try{
  page=await openPage('http://127.0.0.1:'+server.httpServer.address().port+'/tools/sky/lab.html',kind)
  const {evaluate}=page
  for(let i=0;i<200&&!await evaluate('!!window.lab').catch(()=>false);i++)await new Promise(d=>setTimeout(d,100))
  const info=await evaluate('lab.ready')
  print(kind,info)
  const looks=args.look?String(args.look).split(','):info.looks,log={kind,info,looks:{}}
  for(const id of [...looks,...looks])print('time '+id,await evaluate(`lab.time('${id}')`))
  for(const id of looks){
    const result=log.looks[id]=await evaluate(`lab.check('${id}')`)
    print('check '+id,result)
    print('mirror '+id,result.mirror=await evaluate(`lab.mirror('${id}')`))
    if(args.dump)writeFileSync(join(out,`${id}-${kind}.f32`),Buffer.from(await evaluate(`lab.dump('${id}')`),'base64'))
    if(!args.shots)continue
    const save=async(name,options)=>writeFileSync(join(out,`${id}-${name}.png`),
      Buffer.from(await evaluate(`lab.shot('${id}',${JSON.stringify(options)})`),'base64'))
    const sun=result.mirror.published,yaw=Math.atan2(sun[0],-sun[2])*180/Math.PI,height=Math.asin(sun[1])*180/Math.PI
    await save('sun',{yaw,pitch:Math.max(8,height-24)})
    await save('north',{yaw:12,pitch:14})
    await save('seam',{yaw:180,pitch:14})
    await save('zenith',{yaw:0,pitch:90,spheres:0})
    await save('horizon',{yaw:yaw+180,pitch:0,fov:40})
  }
  writeFileSync(join(out,`log-${kind}.json`),JSON.stringify(log,null,1))
}catch(error){console.error(error);code=1}
await page?.close()
await server.close()
process.exit(code)
