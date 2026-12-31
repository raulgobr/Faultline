// Usage: node tools/audio/music-live.mjs [scene[,scene]] [--out=dir] [--music=.5] [--volume=1] [--seconds=20]
//        node tools/audio/music-live.mjs --live [--browser=firefox] [--level=6] [--seconds=24]
// Plays the music through the game's own mixer in a headless browser. Without
// --live it renders scenes offline, three times each: all of it, the music alone
// and the effects alone, as WAV files with a comparison of their loudness.
// --live plays in real time on a muted device, and reports how much time was left
// when each bar arrived. Firefox can only do that.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {openChrome} from '../e2e/chrome.mjs'
import {openFirefox} from '../e2e/firefox.mjs'
import {loudness} from './analysis.js'

const root=fileURLToPath(new URL('../..',import.meta.url))
const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{const [k,v]=a.slice(2).split('=');return [k,v??true]}))
const wanted=process.argv.slice(2).find(a=>!a.startsWith('--'))
const out=resolve(root,String(args.out||'output/audio/music')),rate=48000
mkdirSync(out,{recursive:true})

const bundle=async entry=>(await build({entryPoints:[join(root,entry)],bundle:true,write:false,format:'iife',minify:true,logLevel:'warning'})).outputFiles[0].text
const [page,band]=await Promise.all(['tools/audio/music-page.js','src/game/audio-music-workshop.js'].map(bundle))
const file=join(out,'page.html'),safe=text=>text.replaceAll('</script','<\\/script')
writeFileSync(file,'<!doctype html><meta charset="utf-8"><button style="width:300px;height:200px">start</button><script>globalThis.band=URL.createObjectURL(new Blob(['+
  safe(JSON.stringify(band))+'],{type:"text/javascript"}))</script><script>'+safe(page)+'</script>')
console.log('the band is',(band.length/1024).toFixed(1),'kB of code')

function wav(pcm){
  const data=Buffer.alloc(44+pcm.length*2)
  data.write('RIFF',0);data.writeUInt32LE(36+pcm.length*2,4);data.write('WAVEfmt ',8)
  data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(2,22)
  data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*4,28);data.writeUInt16LE(4,32);data.writeUInt16LE(16,34)
  data.write('data',36);data.writeUInt32LE(pcm.length*2,40)
  pcm.forEach((v,i)=>data.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+i*2))
  return data
}
const open=args.browser==='firefox'?openFirefox:openChrome
const driver=await open({width:800,height:600,probe:'',downloads:out})
let code=0
try{
  await driver.open(pathToFileURL(file).href)
  for(let i=0;i<200&&!await driver.evaluate(()=>!!window.lab).catch(()=>false);i++)await new Promise(done=>setTimeout(done,50))
  if(args.live){
    // A page may only make a sound after somebody has clicked on it.
    await driver.moveTo(100,100)
    await driver.mouseDown()
    await driver.mouseUp()
    console.log(driver.version,JSON.stringify(await driver.evaluate(options=>window.lab.live(options),{seconds:Number(args.seconds||24),level:Number(args.level||6)})))
  }else for(const name of wanted?wanted.split(','):await driver.evaluate(()=>window.lab.ready)){
    const curves={}
    for(const without of [null,'effects','music']){
      const {pcm,ms,mean}=await driver.evaluate(options=>window.lab.render(options),
        {name,without,volume:Number(args.volume??1),music:Number(args.music??.5),...(args.seconds&&{seconds:Number(args.seconds)})})
      const bytes=Buffer.from(pcm,'base64'),mixed=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
      const what={null:'all',effects:'music',music:'effects'}[without]
      const [left,right]=[0,1].map(c=>Float32Array.from({length:mixed.length/2},(_,i)=>mixed[2*i+c]))
      writeFileSync(join(out,'live-'+name+'-'+what+'.wav'),wav(mixed))
      const {momentary,curve}=loudness(left,right,rate)
      curves[what]=curve.map(v=>+v.toFixed(1))
      console.log((name+' '+what).padEnd(16),'loudest',momentary,'peak',(20*Math.log10(mixed.reduce((a,v)=>Math.max(a,Math.abs(v)),0))).toFixed(1),
        'update',mean.toFixed(3)+' ms','answers',ms.join(' '))
    }
    writeFileSync(join(out,'live-'+name+'.json'),JSON.stringify(curves))
  }
  for(const {kind,text} of driver.issues){console.log(kind,text.slice(0,300));if(kind==='page')code=1}
}catch(error){console.error(error);code=1}
await driver.close()
process.exit(code)
