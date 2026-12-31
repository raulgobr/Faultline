// Usage: node tools/audio/music.mjs [take[,take]] [--out=dir] [--seed=7] [--rate=30000] [--bars=24] [--no-pictures] [--list]
// Plays the score of the game into WAV files, without a browser and without the
// game: the same composer and the same band, bar after bar as the conductor in
// src/game/audio-music.js would lay them. Prints for each take the integrated
// loudness, the loudest moment, the peak, the share of the power by band, the
// largest kink between two samples at a seam and the processor time of a bar.
// ffmpeg, where there is one, draws a spectrogram beside each file.
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Score} from '../../src/game/audio-music-score.js'
import {Band} from '../../src/game/audio-music-band.js'
import {BAR,RATE} from '../../src/game/audio-music-theme.js'
import {loudness,spectra,bands} from './analysis.js'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const args=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{
  const [k,v]=a.slice(2).split('=');return [k,v??true]}))
const wanted=process.argv.slice(2).find(a=>!a.startsWith('--'))
const out=resolve(root,String(args.out||'output/audio/music')),rate=Number(args.rate||RATE),seed=Number(args.seed||7),bars=Number(args.bars||24)

const still=(mood,n=bars)=>Array.from({length:n},()=>mood)
const takes={
  ...Object.fromEntries(Array.from({length:8},(_,level)=>['stars-'+level,()=>still({level})])),
  hunt:()=>[...still({level:4},4),...still({level:4,hunted:true},12),...still({level:4},4)],
  // Every star for eight bars, then a chase that is lost and given up.
  climb:()=>[0,1,2,3,4,5,6,7].flatMap(level=>still({level},8)),
  away:()=>[...still({level:5},6),...still({level:5,hunted:true},6),...still({level:2,hunted:true},4),...still({level:0,over:true},1),...still({level:0},9)],
  night:()=>[...still({level:3,night:1},8),...still({level:5,night:1},8)],
  ruin:()=>[...still({level:1},4),...still({level:1,heat:1},3),...still({level:1},3),...still({level:4},4),...still({level:4,heat:1},3),...still({level:4},3)],
  weak:()=>still({level:4,weak:.9},8),
  won:()=>['won'],lost:()=>['lost'],fall:()=>['fall']
}
if(args.list){console.log(Object.keys(takes).join('\n'));process.exit()}

function perform(plan){
  const score=new Score(seed),band=new Band(rate,seed),frames=band.frames
  const pcm=[0,1].map(()=>new Float32Array((plan.length+2.4)*frames)),times=[],seams=[],written=[]
  plan.forEach((mood,k)=>{
    const bar=typeof mood==='string'?score.cue(mood):score.next(mood),began=process.cpuUsage().user,data=band.play(bar)
    times.push((process.cpuUsage().user-began)/1000)
    written.push(bar)
    data.forEach((from,c)=>{const to=pcm[c];for(let i=0;i<band.size&&k*frames+i<to.length;i++)to[k*frames+i]+=from[i]})
    band.keep(data)
    seams.push(k*frames)
  })
  return {pcm,times,seams,written}
}
// ITU-R BS.1770: blocks far below the average do not count.
function integrated(curve){
  const power=l=>10**((l+.691)/10),mean=list=>list.length?-.691+10*Math.log10(list.reduce((a,l)=>a+power(l),0)/list.length):-Infinity
  const loud=curve.filter(l=>l>-70)
  return mean(loud.filter(l=>l>mean(loud)-10))
}
// The largest jump of the slope around the seams, against that of the whole.
function clicks(pcm,seams){
  const jump=(x,i)=>Math.abs(x[i+1]-2*x[i]+x[i-1])
  let worst=0
  for(const x of pcm)for(const at of seams)for(let i=Math.max(1,at-3);i<at+3&&i<x.length-1;i++)worst=Math.max(worst,jump(x,i))
  return worst
}
function wav([left,right]){
  const file=Buffer.alloc(44+left.length*4)
  file.write('RIFF',0);file.writeUInt32LE(36+left.length*4,4);file.write('WAVEfmt ',8)
  file.writeUInt32LE(16,16);file.writeUInt16LE(1,20);file.writeUInt16LE(2,22)
  file.writeUInt32LE(rate,24);file.writeUInt32LE(rate*4,28);file.writeUInt16LE(4,32);file.writeUInt16LE(16,34)
  file.write('data',36);file.writeUInt32LE(left.length*4,40)
  const put=(x,at)=>file.writeInt16LE(Math.round(Math.max(-1,Math.min(1,x))*32767),at)
  for(let i=0;i<left.length;i++){put(left[i],44+i*4);put(right[i],46+i*4)}
  return file
}
mkdirSync(out,{recursive:true})
for(const name of wanted?String(wanted).split(','):Object.keys(takes)){
  const {pcm,times,seams,written}=perform(takes[name]()),{momentary,curve}=loudness(...pcm,rate)
  const peak=pcm.reduce((top,x)=>x.reduce((a,v)=>Math.max(a,Math.abs(v)),top),0),share=bands(spectra(...pcm,rate,8192,8192))
  times.sort((a,b)=>a-b)
  const row={lufs:+integrated(curve).toFixed(1),loudest:momentary,peakDb:+(20*Math.log10(peak)).toFixed(1),...share,seam:+clicks(pcm,seams).toFixed(4),
    notes:Math.round(written.reduce((n,b)=>n+b.notes.length,0)/written.length),msPerBar:+times[times.length>>1].toFixed(0),msMost:+times.at(-1).toFixed(0)}
  console.log(name.padEnd(9),JSON.stringify(row))
  const file=join(out,name+'.wav')
  writeFileSync(file,wav(pcm))
  if(!args['no-pictures'])spawnSync('ffmpeg',['-y','-v','error','-i',file,'-lavfi','showspectrumpic=s=1100x420:mode=combined:color=fiery:scale=log:fscale=log:drange=90:start=30:stop=16000:legend=1',join(out,name+'.png')])
}
console.log('one bar is '+BAR.toFixed(4)+' s')
