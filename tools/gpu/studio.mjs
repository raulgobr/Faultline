// A photo studio for baked models that stays open, so that a picture takes a
// second instead of a new browser with a new city.
//   node tools/gpu/studio.mjs <box>                        keeps the studio open; <box> is a folder for the orders
//   node tools/gpu/studio.mjs <box> file.bin shape,shape [--only=front,near] [--mat=20] [--color=0x873230] [--param=0]
//        [--at=.5] [--far=1] [--w=1280] [--h=720] [--out=dir] [--view=name:ex,ey,ez:tx,ty,tz[:fov]]
// Views: front rear side top near. --view places the camera in metres from the middle of the model, several with +.
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {shapesOf,staging} from './model.mjs'

const pause=ms=>new Promise(done=>setTimeout(done,ms)),PAGES=150
const words=process.argv.slice(2).filter(a=>!a.startsWith('--')),box=resolve(words[0]??'.')
const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{const [k,...v]=a.slice(2).split('=');return [k,v.join('=')||true]}))
mkdirSync(box,{recursive:true})

async function order(){
  const id=process.pid+'-'+Date.now(),file=resolve(words[1]),out=resolve(args.out||'tools/gpu/out/latest')
  if(!existsSync(file))throw Error('No file '+file)
  writeFileSync(join(box,id+'.new'),JSON.stringify({...args,file,shapes:(words[2]??'').split(','),out}))
  renameSync(join(box,id+'.new'),join(box,id+'.order'))
  const done=join(box,id+'.done')
  for(let i=0;i<900&&!existsSync(done);i++)await pause(100)
  if(!existsSync(done)){rmSync(join(box,id+'.order'),{force:true});throw Error('The studio does not answer. Is it open?')}
  console.log(readFileSync(done,'utf8'))
  rmSync(done)
}
const middleView=(text,middle)=>{
  const [name,eye,target='0,0,0',fov=42]=text.split(':'),from=t=>t.split(',').map((x,i)=>Number(x)+middle[i])
  return {shot:'model-'+name,eye:from(eye),target:from(target),fov:Number(fov)}
}
async function photograph(lab,o,n){
  const bytes=readFileSync(o.file),known=shapesOf(new Uint8Array(bytes)),suffix='~'+n
  const missing=o.shapes.filter(s=>!known.has(s)),names=o.shapes.filter(s=>known.has(s))
  if(!names.length)return 'None of these shapes is in the file. It has: '+[...known.keys()].join(' ')
  const {put,shots,middle}=staging({shapes:names,mat:o.mat||0,color:o.color||0xb8b8b4,param:o.param||0,at:Number(o.at||.5),far:Number(o.far||1),suffix},known)
  await lab.evaluate(`(async()=>{
    const {openModels}=await import('/src/game/model-file.js'),bytes=Uint8Array.from(atob(${JSON.stringify(bytes.toString('base64'))}),c=>c.charCodeAt(0))
    const set=await openModels(bytes)
    for(const s of set.shapes)s.name+=${JSON.stringify(suffix)}
    window.nextSet=set
  })()`)
  await lab.evaluate(`lab.eval(${JSON.stringify(put)})`)
  // The lists of the last order are empty from now on, so its buffers can go.
  await lab.evaluate(`lab.eval('(()=>{for(const b of window.lastSet??[])gl.deleteBuffer(b);window.lastSet=renderer.geometry.addModels(window.nextSet)})()')`)
  const views=typeof o.view==='string'?o.view.split('+').map(v=>middleView(v,middle)):shots
  const only=typeof o.only==='string'&&o.only.split(',').map(v=>v.startsWith('model-')?v:'model-'+v),lines=[]
  mkdirSync(o.out,{recursive:true})
  for(const {shot,...view} of views)if(!only||only.includes(shot)){
    const {data,error}=await lab.evaluate(`lab.shot(${JSON.stringify({...view,quality:'high',settle:16,w:Number(o.w||1280),h:Number(o.h||720)})})`)
    const path=join(o.out,(o.name?o.name+'-':'')+shot+'.png')
    writeFileSync(path,Buffer.from(data,'base64'))
    lines.push(path+(error?' GL ERROR '+error:''))
  }
  const count=s=>known.get(s).length/3
  return [...lines,names.map(s=>s+' '+count(s)+' triangles').join(', '),...missing.length?['Not in the file: '+missing.join(' ')]:[]].join('\n')
}
async function serve(){
  const {openLab}=await import('./browser.mjs')
  const lab=await openLab(resolve(dirname(fileURLToPath(import.meta.url)),'../..'))
  let open=true,n=0
  for(const signal of ['SIGTERM','SIGINT','SIGHUP'])process.once(signal,()=>{open=false})
  // The airfield brings the grass that large models stand on.
  const enter=async()=>{await lab.load();await lab.evaluate(`lab.reset({areas:['airfield']})`);await lab.evaluate('lab.tick(1)')}
  await enter()
  console.log('The studio is open:',box)
  while(open){
    const next=readdirSync(box).filter(f=>f.endsWith('.order')).sort((a,b)=>a.split('-')[1].localeCompare(b.split('-')[1]))[0]
    if(!next){await pause(80);continue}
    const id=next.slice(0,-6),taken=join(box,id+'.taken')
    // Several studios may share a box: whoever renames the order has it.
    try{renameSync(join(box,next),taken)}catch{continue}
    let answer
    lab.errors.length=0
    const start=performance.now()
    try{answer=await photograph(lab,JSON.parse(readFileSync(taken,'utf8')),++n)}catch(error){answer='Failed: '+String(error.message).slice(0,900)}
    writeFileSync(join(box,id+'.part'),answer+lab.errors.slice(0,3).map(e=>'\nPAGE '+e).join(''))
    renameSync(join(box,id+'.part'),join(box,id+'.done'))
    rmSync(taken)
    console.log(id,Math.round(performance.now()-start)+' ms',answer.split('\n')[0].slice(-90))
    if(n%PAGES===0||answer.startsWith('Failed'))await enter()
  }
  await lab.close()
  process.exit(0)
}
await (words.length>1?order():serve())
