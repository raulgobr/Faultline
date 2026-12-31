import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Score} from '../src/game/audio-music-score.js'
import {Band} from '../src/game/audio-music-band.js'
import {BAR,STEPS} from '../src/game/audio-music-theme.js'

// Half the rate of a device is enough here and takes half the time.
const rate=24000,band=new Band(rate,3)
const power=(x,from=0,to=x.length)=>{let sum=0;for(let i=from;i<to;i++)sum+=x[i]*x[i];return sum/(to-from)}
const top=x=>x.reduce((a,v)=>Math.max(a,Math.abs(v)),0)
const decibel=p=>10*Math.log10(p+1e-12)
// Bars laid one behind the other, as the conductor does it.
function lay(bars){
  const out=[0,1].map(()=>new Float32Array(band.frames*(bars.length+2)))
  bars.forEach((bar,k)=>band.play(bar).forEach((x,c)=>x.forEach((v,i)=>{out[c][k*band.frames+i]+=v})))
  return out
}

test('the loudest bars stay below full scale and end in silence',()=>{
  for(const [seed,mood] of [[1,{level:7,heat:1,weak:1}],[2,{level:6,heat:1}],[9,{level:5}]]){
    const score=new Score(seed)
    for(let k=0;k<4;k++)for(const x of band.play(score.next(mood))){
      assert.ok(x.length>band.frames*1.5&&x.length<band.frames*2.6&&x.every(Number.isFinite))
      assert.ok(top(x)<.9&&Math.abs(x.at(-1))<1e-4,'peak '+top(x))
      assert.ok(power(x,x.length-rate*.1|0)<1e-5*power(x))
    }
  }
})
test('the same bar sounds the same on another band',()=>{
  const other=new Band(rate,3),bar=()=>{const s=new Score(6);s.next({level:5});return s.next({level:5})}
  band.play(new Score(2).next({level:3}))
  const [a]=band.play(bar()),[b]=other.play(bar())
  assert.ok(a.every((v,i)=>v===b[i]))
})
test('a note held over the bar line neither dips nor clicks',()=>{
  const notes=['drone','long','choir'].map((sound,k)=>({sound,at:0,length:STEPS,pitch:38+12*k,level:1,hold:true,pan:0}))
  for(const note of notes){
    const [x]=lay([0,1,2,3].map(index=>({index,steps:STEPS,notes:[note]}))),F=band.frames,w=Math.round(rate*.06)
    const middle=power(x,1.5*F|0,1.9*F|0)
    for(const seam of [2*F,3*F])for(let at=seam;at<seam+.3*rate;at+=w){
      const off=decibel(power(x,at,at+w))-decibel(middle)
      assert.ok(Math.abs(off)<4.5,note.sound+' '+off.toFixed(1)+' dB')
    }
    const kink=i=>Math.abs(x[i+1]-2*x[i]+x[i-1])
    let usual=0
    for(let i=1.5*F|0;i<1.9*F;i++)usual=Math.max(usual,kink(i))
    for(const seam of [2*F,3*F])for(let i=seam-4;i<seam+4;i++)assert.ok(kink(i)<=usual*1.5,note.sound)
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
    const cue=score.cue(kind),[left,right]=band.play(cue)
    assert.ok(left.length>(cue.steps/STEPS+.5)*BAR*rate&&top(left)>.1&&top(right)>.1&&top(left)<.9)
  }
  for(const sound of ['bell','breath','riser','swell','thin','horn','pluck','anvil','clang','hiss','beat','brush']){
    const pitch=['anvil','clang','hiss','beat','brush'].includes(sound)?.5:62
    assert.ok(top(band.play({index:3,steps:STEPS,notes:[{sound,at:2,length:4,pitch,level:1,pan:0}]})[0])>.004,sound)
  }
})
