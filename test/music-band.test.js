import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Score} from '../src/game/audio-music-score.js'
import {Band} from '../src/game/audio-music-band.js'
import {BAR,RATE as rate,STEPS} from '../src/game/audio-music-theme.js'

const band=new Band(rate,3)
// Only the part of a sheet that counts, and the sheet goes back.
const play=(bar,on=band)=>{const data=on.play(bar),out=data.map(x=>x.slice(0,on.size));on.keep(data);return out}
const power=(x,from=0,to=x.length)=>{let sum=0;for(let i=from;i<to;i++)sum+=x[i]*x[i];return sum/(to-from)}
const top=x=>x.reduce((a,v)=>Math.max(a,Math.abs(v)),0)
const decibel=p=>10*Math.log10(p+1e-12)
// Bars laid one behind the other, as the conductor does it.
function lay(bars){
  const out=[0,1].map(()=>new Float32Array(band.frames*(bars.length+2)))
  bars.forEach((bar,k)=>play(bar).forEach((x,c)=>x.forEach((v,i)=>{out[c][k*band.frames+i]+=v})))
  return out
}

test('the loudest bars stay below full scale and end in silence',()=>{
  for(const [seed,mood] of [[1,{level:7,heat:1,weak:1}],[2,{level:6,heat:1}],[9,{level:5}]]){
    const score=new Score(seed)
    for(let k=0;k<4;k++)for(const x of play(score.next(mood))){
      assert.ok(x.length>band.frames*1.5&&x.length<band.frames*2.6&&x.every(Number.isFinite))
      assert.ok(top(x)<.9&&Math.abs(x.at(-1))<1e-4,'peak '+top(x))
      assert.ok(power(x,x.length-rate*.1|0)<1e-5*power(x))
    }
  }
})
test('the same bar sounds the same on another band',()=>{
  const other=new Band(rate,3),bar=()=>{const s=new Score(6);s.next({level:5});return s.next({level:5})}
  play(new Score(2).next({level:3}))
  const [a]=play(bar()),[b]=play(bar(),other)
  assert.ok(a.every((v,i)=>v===b[i]))
})
test('a note held over the bar line sounds as if there were none',()=>{
  const sounds={drone:38,long:62,choir:62,thin:86},F=band.frames
  for(const [sound,pitch] of Object.entries(sounds)){
    const bar=(index,length)=>({index,steps:length,notes:[{sound,at:0,length,pitch,level:1,hold:true,pan:0}]})
    const [whole]=play(bar(0,STEPS*1.5)),[parts]=lay([bar(0,STEPS),bar(1,STEPS)])
    const from=F-rate*.2|0,to=F+rate*.6|0,difference=whole.map((v,i)=>i<parts.length?v-parts[i]:0)
    assert.ok(decibel(power(whole,from,to))>-60,sound+' is silent')
    const off=decibel(power(difference,from,to))-decibel(power(whole,from,to))
    assert.ok(off<-26,sound+' '+off.toFixed(1)+' dB')
  }
})
test('the music gets louder with the stars and keeps out of the deepest octave',()=>{
  const k=1-Math.exp(-2*Math.PI*45/rate),loud=[0,2,4,6].map(level=>{
    const s=new Score(12),bars=Array.from({length:6},()=>s.next({level})),[x]=lay(bars.slice(2).map((b,index)=>({...b,index})))
    let a=0,b=0,c=0
    const low=x.map(v=>{a+=(v-a)*k;b+=(a-b)*k;return c+=(b-c)*k})
    assert.ok(decibel(power(x))-decibel(power(low))>11,'star '+level+' '+(decibel(power(x))-decibel(power(low))).toFixed(1))
    return decibel(power(x))
  })
  for(let i=1;i<loud.length;i++)assert.ok(loud[i]>loud[i-1]+1.5,loud.map(a=>a.toFixed(1)).join())
})
test('every instrument and every cue makes a sound of its own',()=>{
  const score=new Score(1)
  for(const kind of ['won','lost','fall','down']){
    const cue=score.cue(kind),[left,right]=play(cue)
    assert.ok(left.length>(cue.steps/STEPS+.5)*BAR*rate&&top(left)>.1&&top(right)>.1&&top(left)<.9)
  }
  for(const sound of ['bell','breath','riser','swell','thin','horn','pluck','anvil','clang','hiss','beat','brush']){
    const pitch=['anvil','clang','hiss','beat','brush'].includes(sound)?.5:62
    assert.ok(top(play({index:3,steps:STEPS,notes:[{sound,at:2,length:4,pitch,level:1,pan:0}]})[0])>.004,sound)
  }
})
