import {TONIC,STEPS,deep,theme,murmur,dresses,chords,starts,blows} from './audio-music-theme.js'

// What each player of the score does in one bar. A part reads the plan of the
// section and writes notes into the bar:
//   sound      which instrument, see audio-music-band.js
//   at,length  in sixteenths from the start of the bar
//   pitch      as a MIDI number, or the size of a drum from 0 to 1
//   level      1 is the instrument at full strength
// `b` is the bar: its chord, its place `i` in the section `s` and its chance.
const put=(b,layer,sound,at,length,pitch,level,more)=>{
  const loud=level*b.gain(layer,at)
  if(loud>.012)b.notes.push({sound,at,length,pitch,level:loud,...more})
}
// Nobody plays exactly on the beat, or twice equally loud.
const loose=(b,steps=.05)=>b.chance.span(-steps,steps)
const touch=b=>b.chance.span(.86,1.08)
const within=(pitch,low)=>low+((pitch-low)%12+12)%12
const has=(chord,n)=>chord.tones.includes(((n%12)+12)%12)

// A groove is never played the same way twice: weak strokes drop out, move or
// turn up in new places. The strong ones hold the bar together.
export function vary(b,groove,wild=1){
  const {chance}=b,out=[]
  for(const [at,level] of groove??[]){
    if(level<1&&chance.odds(.16*wild))continue
    const move=level<.9&&chance.odds(.12*wild)?chance.pick([-1,1]):0
    out.push([Math.min(STEPS-1,Math.max(0,at+move)),level])
  }
  if(chance.odds(.22*wild))out.push([chance.pick([3,5,7,11,13,15]),.4])
  return out
}

// Held notes far below everything. The middle one follows the chord, and the
// tonic never moves.
export function drone(b){
  const {chord}=b,ground=deep(b.s.shift),near=chord.tones.map(n=>within(n-b.s.shift,4)).filter(n=>n<11).sort((x,y)=>Math.abs(x-7)-Math.abs(y-7))[0]??7
  // It comes and goes like a distant plant over the water.
  const tide=.62+.38*Math.sin(b.index*.53+1.1*Math.sin(b.index*.19))
  put(b,'drone','drone',0,STEPS,ground,.9*tide,{hold:true})
  put(b,'drone','drone',0,STEPS,ground+near,.5*tide,{hold:true})
  put(b,'drone','drone',0,STEPS,ground+12,.4*(1.24-tide),{hold:true})
}
// A single voice. The bars without a note belong to it as well.
export function bells(b){
  const {s,i,chord,chance,told}=b
  if(!s.speaks[i%s.speaks.length])return
  let line,key
  for(let tries=0;tries<9;tries++){
    line=murmur(chance,chord)
    key=line.join()
    if(!told.includes(key))break
  }
  told.push(key)
  if(told.length>24)told.shift()
  const up=chance.odds(.3)?36:24,late=chance.pick([0,0,1,2])
  line.forEach(([at,n],k)=>{
    const p=TONIC+up+n
    put(b,'bells','bell',at+late+loose(b,.12),6,p,(k?.62:.85)*touch(b),{pan:chance.span(-.5,.5)})
    if(chance.odds(.18))put(b,'bells','bell',at+late+2,5,p+12,.25,{pan:chance.span(-.8,.8)})
  })
}
// Something large and metal moves at the other end of the harbour.
export function far(b){
  const {chance}=b
  if(chance.odds(.24))put(b,'far','clang',chance.pick([2,5,7,10,13]),8,chance(),chance.span(.35,.7),{pan:chance.span(-.8,.8),wet:1})
  if(chance.odds(.13))put(b,'far','breath',0,STEPS,chance.pick([62,65,69,74]),chance.span(.4,.8),{pan:chance.span(-.6,.6)})
}
// A string that is damped as soon as it is struck. Its echo comes three
// sixteenths later on the other side.
export function pulse(b){
  const {s,i,chord,chance}=b,root=within(chord.root,-2)+TONIC+12
  const open=.35+.3*Math.sin((i+b.index*.21)*.8)+.25*i/s.length
  for(const [at,level] of vary(b,s.ride??s.pulse,.6)){
    const p=level===1&&chance.odds(.14)?root+12:level<.5&&chance.odds(.3)?root+within(chord.tones[2]-chord.root,0):root
    const side=chance.span(-.12,.12)
    put(b,'pulse','pluck',at+loose(b,.02),1.5,p,(.45+.5*level)*touch(b),{open,pan:side})
    if(level===1&&at<13)put(b,'pulse','pluck',at+3,1.3,p,.25,{open:open*.6,pan:.6,wet:.3})
    if(level===1&&at<10&&!s.ride)put(b,'pulse','pluck',at+6,1.2,p,.12,{open:open*.4,pan:-.6,wet:.4})
  }
}
export function ticks(b){
  const {s,chance}=b
  let side=1
  for(const [at,level] of vary(b,s.ticks,.8))
    put(b,'ticks','tick',at+loose(b,.03),1,chance(),level*touch(b)*.9,{pan:.34*(side=-side)})
  if(b.last&&chance.odds(.5))put(b,'ticks','hiss',14,3,.6,.5,{pan:.2})
}
export function low(b){
  const {chance}=b,cut=b.fill??STEPS
  for(const [at,level] of vary(b,b.s.low)){
    if(at>=cut&&level<1)continue
    const t=at+loose(b,.03)
    if(level===1)put(b,'low','boom',t,2,.5,.92*touch(b))
    put(b,'low','drum',t+.03,3,level===1?.05:.25+.2*chance(),(.35+.6*level)*touch(b),{pan:chance.span(-.2,.2)})
  }
}
export function snare(b){
  const cut=b.fill??STEPS
  for(const [at,level] of vary(b,b.s.snare,.7)){
    if(at>=cut)continue
    put(b,'snare',level<.5?'brush':'snare',at+loose(b,.03),2,b.chance(),(.3+.7*level)*touch(b),{pan:.12})
  }
}
export function toms(b){
  const cut=b.fill??STEPS,{chance}=b
  for(const [at,level] of vary(b,b.s.toms))if(at<cut)
    put(b,'toms','drum',at+loose(b,.04),2,.45+.5*chance(),(.25+.6*level)*touch(b),{pan:chance.span(-.6,.6)})
}
export function metal(b){
  const {s,chance}=b
  for(const [at,level] of vary(b,s.metal,.8))
    put(b,'metal',s.pipes&&level===1?'clang':'anvil',at+loose(b,.03),4,(s.tone+(level<1?.3:0)+chance()*.08)%1,(.4+.6*level)*touch(b),
      {pan:level===1?-.25:.45})
}
// A run on the drums before something new. No two of them are alike.
export function fill(b){
  if(b.fill===undefined)return
  const {chance}=b,from=b.fill,length=STEPS-from
  const gap=chance.pick(length>4?[1,1,2,4/3]:[1,1,.5,2/3]),down=chance.odds(.7),snares=chance.odds(.35)
  for(let at=from;at<STEPS-.2;at+=gap){
    const u=(at-from)/length
    if(gap<=1&&u<.75&&chance.odds(.2))continue
    put(b,'low','drum',at+loose(b,.04),2,down?.95-.8*u:.2+.7*u,(.5+.45*u)*touch(b),{pan:.7-1.4*u})
    if(snares&&b.level>2)put(b,'snare','snare',at,1.5,chance(),(.25+.5*u)*touch(b),{pan:.1})
  }
}
export function bass(b){
  const {s,chord,next,chance}=b,root=deep(b.bass),long=b.level===7||b.level<4
  for(const [at,level] of vary(b,s.riff,.5)){
    const lift=!long&&level<1&&chance.odds(.22)?12:0
    // The last note leans on what comes next.
    const lead=at>=14&&next!==b.bass&&chance.odds(.6)?deep(next)+(chance.odds(.5)?1:-1):root
    put(b,'bass','bass',at+loose(b,.015),long?level===1?6.5:3:1.35+.5*level,Math.max(TONIC-2,lead)+lift,(.5+.45*level)*touch(b),
      {open:.35+.35*level+.2*b.heat})
  }
  if(!long&&chord.root===0&&b.i%4===2&&chance.odds(.5))put(b,'bass','bass',6,1.4,TONIC+1,.7,{open:.6})
}
// Notes to choose from, upwards from `base`.
function ladder(chord,base,count){
  const out=[]
  for(let p=base;out.length<count;p++)if(has(chord,p-TONIC))out.push(p)
  return out
}
// Short bows on every sixteenth. A melody hides in the first note of each
// group, and the notes between stay on one pitch.
export function strings(b){
  const {s,i,chord,chance}=b,rungs=ladder(chord,s.high,6),accents=starts(s.group),pedal=rungs[0]
  const walk=s.walks[i%4===3?1:0],bent=i%2===1&&chance.odds(.6)
  let k=0
  for(let at=0;at<STEPS;at++){
    const loud=accents.includes(at)
    if(b.fill<at&&chance.odds(.5))continue
    if(!loud&&chance.odds(s.air))continue
    let rung=loud?walk[(k++)%walk.length]:0
    if(loud&&bent&&k>2)rung=Math.max(1,Math.min(5,rung+chance.pick([-1,1])))
    const p=loud?rungs[rung]:chance.odds(.1)?rungs[1]:pedal,t=at+loose(b,.045)
    const level=(loud?.95:.5)*touch(b)
    put(b,'strings','short',t,loud?1.5:1.05,p,level,{pan:-.3})
    if(s.octaves&&loud&&p<75)put(b,'strings','short',t+.04,1.5,p+12,level*.55,{pan:.42})
    if(s.cellos)put(b,'strings','short',t+.02,1.2,p-12,level*.6,{pan:.25})
  }
}
// The nearest notes of the next chord for each voice.
export function lead(voices,chord,low,high){
  const free=[]
  for(let p=low;p<=high;p++)if(has(chord,p-TONIC))free.push(p)
  return voices.map(v=>{
    free.sort((x,y)=>Math.abs(x-v)-Math.abs(y-v))
    return free.shift()??v
  }).sort((x,y)=>x-y)
}
export function pads(b){
  b.voices.forEach((p,k)=>put(b,'pads','long',0,STEPS,p,(k===1?.62:.72)*(b.last?1.1:1),{hold:true,pan:[-.5,.1,.5,0][k],open:.3+.09*b.level+.3*b.heat}))
}
// Low brass, a wall of it. Root, fifth and octave, the third on top.
const stack=chord=>{
  const root=deep(chord.root)
  return [root,root+(has(chord,chord.root+7)?7:6),root+12,within(chord.tones[1]+TONIC,root+13)]
}
export function brass(b){
  const {s,i,chance}=b
  if(s.waits&&i%2===1&&!chance.odds(.25))return
  stack(b.chord).forEach((p,k)=>{
    for(const [at,length] of s.blow){
      if(at>0&&b.fill<at)continue
      put(b,'brass','brass',at+loose(b,.02),length*.9,p,(k===3?.5:.8)*(at?.82:1)*touch(b),{pan:[0,-.3,.3,-.1][k],open:.55+.2*b.heat+(at?0:.15)})
    }
  })
}
// The theme itself, or an answer made of its first steps.
export function melody(b){
  const {s,i,chance}=b
  const say=(at,length,p,level)=>{
    put(b,'lead','horn',at+loose(b,.03),length*.96,p,level*touch(b),{pan:-.12,open:.6})
    if(s.wide)put(b,'lead','horn',at+.05,length*.96,p-12,level*.8,{pan:.15,open:.5})
  }
  if(s.tune){
    for(const [at,length,n] of dresses[s.dress](theme[i%8].line))say(at,length,TONIC+12+s.shift+n,at?.85:1)
    return
  }
  if(!s.answers||i%4!==s.answers||chance.odds(.3))return
  const rungs=ladder(b.chord,TONIC+12,4)
  chance.pick([[[0,3,0],[3,3,1],[6,8,2]],[[4,2,1],[6,2,2],[8,7,0]],[[0,6,2],[6,8,1]],[[2,2,0],[4,2,1],[6,9,3]]])
    .forEach(([at,length,r])=>say(at,length,rungs[r],.85))
}
export function choir(b){
  const {s,i}=b
  if(s.tune&&s.sings){
    for(const [at,length,n] of theme[i%8].line)put(b,'choir','choir',at,length+.4,TONIC+24+s.shift+n,.95,{pan:0})
    put(b,'choir','choir',0,STEPS,within(b.chord.tones[2]+TONIC,TONIC+17),.6,{hold:true,pan:.4})
    return
  }
  b.voices.forEach((p,k)=>put(b,'choir','choir',0,STEPS,p+(k===0?12:0),.62,{hold:true,pan:[.4,-.4,0][k]}))
}
// Two notes that rub against each other, very high.
export function tension(b){
  const {s}=b
  put(b,'tension','thin',0,STEPS,s.cluster,.8,{hold:true,pan:-.5})
  put(b,'tension','thin',0,STEPS,s.cluster+1,.55+.25*b.heat,{hold:true,pan:.5})
}
// Somebody searches the streets. Hardly any beat, and a heart that is too loud.
export function hunt(b){
  const {s,i,chance,chord}=b
  if(i%2===0||b.weak>.3)heart(b,.8)
  for(let at=0;at<STEPS;at++)if(chance.odds(at%4===2?.22:.1)){
    const p=TONIC+24+chance.pick(chord.tones)+(chance.odds(.3)?12:0)
    put(b,'hunt','pluck',at+loose(b,.05),1,p,chance.span(.18,.42),{open:.5,pan:chance.span(-.8,.8),wet:.5})
  }
  if(i%4===s.creak)put(b,'hunt','clang',chance.pick([4,7,9,12]),8,chance(),.4,{pan:chance.span(-.7,.7),wet:.9})
  if(i%2===1)put(b,'hunt','breath',0,STEPS,TONIC+24+chord.tones[0],.6,{pan:chance.span(-.5,.5)})
}
export function heart(b,level){
  for(const [at,share] of [[0,1],[3,.62]])b.notes.push({sound:'beat',at,length:2,pitch:.5,level:level*share,pan:0})
}
// What leads from one section into the next, and the blow that opens it.
export function joints(b){
  const {s,i,chance,level}=b
  if(level>=2&&b.last&&s.rises)put(b,s.rises==='swell'?'low':'metal',s.rises,s.rises==='swell'?6:0,s.rises==='swell'?10:16,TONIC+24,.6,{pan:0})
  if(i!==0)return
  if(b.arrives){
    b.notes.push({sound:'crash',at:0,length:8,pitch:.4,level:.3+.1*level,pan:0},{sound:'boom',at:0,length:4,pitch:.1,level:.5+.08*level,pan:0})
    for(const n of [0,7,12])b.notes.push({sound:'brass',at:0,length:9,pitch:deep(b.chord.root)+n,level:.25+.08*level,open:.5,pan:0})
  }else if(level>2&&chance.odds(.65))put(b,'low','crash',0,8,chance(),.55,{pan:.1})
}
// While a tower comes down the drums roll and the horns lean in.
export function ruin(b){
  const {chance,heat}=b
  if(heat<.2)return
  for(let at=0;at<STEPS;at+=chance.pick([1,2,2]))
    b.notes.push({sound:'drum',at:at+loose(b,.05),length:2,pitch:.05+.2*chance(),level:heat*(.18+.34*at/STEPS)*touch(b),pan:chance.span(-.5,.5)})
  if(b.level<5)for(const n of [0,7,12])b.notes.push({sound:'brass',at:0,length:15,pitch:deep(b.chord.root)+n,level:.42*heat,open:.25+.25*heat,slow:true,pan:0})
}

const chordAt=(notes,at,length,name,level,major=false)=>{
  const {root,tones}=chords[name],base=deep(root)
  const third=major?root+4:tones[1]
  for(const [p,share] of [[base,1],[base+(name==='o'?6:7),.8],[base+12,.9],[within(third+TONIC,base+13),.7]])
    notes.push({sound:'brass',at,length,pitch:p,level:level*share,open:.62,pan:(p%5-2)*.14})
}
// Short pieces for a single moment. They come on the next beat, over whatever
// is being played, and return their length.
export const LONGEST=24
export const cues={
  won(notes,chance){
    chordAt(notes,0,3,'VI',.8)
    chordAt(notes,4,3,'VII',.85)
    chordAt(notes,8,15,'i',1,true)
    for(const [at,p] of [[0,20],[4,22],[8,24]])notes.push({sound:'horn',at,length:at<8?3.4:14,pitch:TONIC+p,level:.8,open:.7,pan:-.1})
    for(let k=0;k<8;k++)notes.push({sound:'drum',at:k,length:2,pitch:.7-.06*k,level:.3+.06*k,pan:.4-.1*k})
    for(const [at,level] of [[0,.6],[4,.7],[8,1]])notes.push({sound:'boom',at,length:3,pitch:.4,level,pan:0})
    notes.push({sound:'crash',at:8,length:10,pitch:.7,level:.8,pan:0})
    for(const [k,n] of [0,4,7,12,16].entries())notes.push({sound:'bell',at:9+k*chance.pick([1,1.5]),length:8,pitch:TONIC+36+n,level:.4,pan:-.6+.3*k})
    return LONGEST
  },
  lost(notes){
    chordAt(notes,0,4.5,'i',.85)
    chordAt(notes,5,4.5,'vi',.8)
    chordAt(notes,10,13,'V-',.9)
    notes.push({sound:'brass',at:10,length:14,pitch:TONIC,level:1,open:.4,pan:0},{sound:'thin',at:4,length:19,pitch:TONIC+37,level:.6,pan:.3})
    for(const [at,level] of [[0,.8],[5,.7],[10,1]])notes.push({sound:'boom',at,length:3,pitch:.1,level,pan:0},{sound:'drum',at,length:3,pitch:.1,level:level*.8,pan:.2})
    for(const [at,n] of [[12,6],[14,5],[17,3],[21,1]])notes.push({sound:'bell',at,length:8,pitch:TONIC+24+n,level:.5,pan:.3})
    return LONGEST
  },
  // The armor of the player gives way, and he is out of it for a moment.
  down(notes){
    for(const [n,level] of [[0,1],[1,.6],[12,.5]])notes.push({sound:'brass',at:0,length:9,pitch:TONIC+n,level,open:.3,slow:true,growl:.8,pan:0})
    notes.push({sound:'crash',at:0,length:8,pitch:0,level:.8,pan:0},{sound:'boom',at:0,length:4,pitch:.1,level:1,pan:0})
    for(const [at,level] of [[8,.9],[11,.6]])notes.push({sound:'beat',at,length:2,pitch:.5,level,pan:0})
    return STEPS
  },
  // A tower goes down in full view.
  fall(notes,chance){
    for(const [n,level] of [[0,1],[7,.8],[12,.9],[chance.pick([1,8,13]),.4]])notes.push({sound:'brass',at:0,length:17,pitch:TONIC+n,level:level*.9,open:.75,slow:true,growl:.6,pan:(n%3-1)*.2})
    for(const n of [24,31,36])notes.push({sound:'choir',at:2,length:18,pitch:TONIC+n,level:.6,pan:(n%5-2)*.3})
    for(let k=0;k<6;k++)notes.push({sound:'drum',at:8+k*1.5+chance.span(-.1,.1),length:2,pitch:.3-.04*k,level:.35+.08*k,pan:chance.span(-.6,.6)})
    notes.push({sound:'boom',at:0,length:4,pitch:.1,level:1,pan:0},{sound:'clang',at:0,length:8,pitch:chance(),level:.6,wet:.6,pan:chance.span(-.4,.4)})
    return 22
  }
}
// The hunters give up. One warm chord, and the city breathes out.
export function ending(b){
  if(b.i===0){
    b.notes.push({sound:'boom',at:0,length:4,pitch:.1,level:.75,pan:0},{sound:'crash',at:0,length:8,pitch:.3,level:.35,pan:0})
    for(const [n,level] of [[0,.7],[7,.55],[12,.5]])b.notes.push({sound:'brass',at:0,length:11,pitch:TONIC+n,level,open:.22,slow:true,pan:0})
    ;[0,7,14,15,19].forEach((n,k)=>b.notes.push({sound:'bell',at:2+k*2.6,length:8,pitch:TONIC+24+n,level:.62-.06*k,pan:-.5+.25*k}))
  }else b.notes.push({sound:'bell',at:4,length:10,pitch:TONIC+12,level:.6,pan:.1},{sound:'bell',at:4.1,length:10,pitch:TONIC+31,level:.3,pan:-.3})
  for(const [k,n] of [24,26,31].entries())b.notes.push({sound:'long',at:0,length:STEPS,pitch:TONIC+n,level:b.i?.35:.6,hold:true,open:.25,pan:[-.5,.1,.5][k]})
}
export const pickBlow=chance=>chance.pick(blows)
