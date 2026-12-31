import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Score,SECTION} from '../src/game/audio-music-score.js'
import {BAR,STEPS,TONIC,theme,deep} from '../src/game/audio-music-theme.js'
import {LONGEST} from '../src/game/audio-music-parts.js'
import {sounds} from '../src/game/audio-music-tones.js'

const DRUMS=['boom','drum','snare','brush','crash'],HELD=['drone','long','thin','choir']
const write=(mood,bars,score=new Score(5))=>Array.from({length:bars},()=>score.next(mood))
const heard=bars=>new Set(bars.flatMap(b=>b.notes.map(n=>n.sound)))
const force=(bars,...names)=>bars.reduce((sum,b)=>sum+b.notes.reduce((a,n)=>a+(names.includes(n.sound)?n.level:0),0),0)/bars.length
// What somebody would recognise a bar by: when something starts, and its pitch.
const print=bar=>bar.chord+bar.notes.map(n=>[n.sound,Math.round(n.at),typeof n.pitch==='number'&&n.pitch>1?n.pitch:''].join(':')).sort().join(' ')

test('bars are whole numbers of samples, and all notes sit on one grid',()=>{
  for(const rate of [44100,48000])assert.ok(Math.abs(BAR*rate-Math.round(BAR*rate))<1e-6)
  for(let level=0;level<8;level++)for(const bar of write({level,heat:.8,weak:.8},SECTION*2)){
    assert.equal(bar.steps,STEPS)
    for(const n of bar.notes){
      assert.ok(sounds[n.sound],n.sound)
      assert.ok([n.at,n.length,n.pitch,n.level].every(Number.isFinite)&&n.level>0&&n.length>0)
      assert.ok(n.at>-.2&&n.at<STEPS+4,n.sound+' '+n.at)
      // Only the runs before a new section leave the sixteenths.
      if(['boom','bass','brass','pluck','crash'].includes(n.sound)&&!n.wet)
        assert.ok(Math.abs(n.at*3-Math.round(n.at*3))<.2,n.sound+' '+n.at)
      if(n.hold)assert.ok(n.at===0&&n.length===STEPS)
    }
  }
})
test('the same seed and the same game always give the same score',()=>{
  const story=[{level:0},{level:2},{level:2,heat:1},{level:4},{level:4,hunted:true},{level:0,over:true},{level:0},{level:7}]
  const play=seed=>{const s=new Score(seed);return JSON.stringify(story.flatMap(mood=>write(mood,3,s)))}
  assert.ok(play(31)===play(31))
  assert.ok(play(31)!==play(32))
})
test('every star brings in more of the band',()=>{
  const at=level=>heard(write({level},SECTION*4))
  const [none,one,two,three,four,five,six,seven]=Array.from({length:8},(_,level)=>at(level))
  assert.ok(none.has('drone')&&none.has('bell')&&!DRUMS.some(d=>none.has(d))&&!none.has('pluck'))
  assert.ok(one.has('pluck')&&!one.has('boom')&&!one.has('bass'))
  assert.ok(two.has('boom')&&two.has('drum')&&!two.has('short'))
  assert.ok(three.has('snare')&&four.has('bass')&&four.has('short')&&four.has('long'))
  assert.ok(five.has('brass')&&six.has('brass')&&six.has('choir')&&seven.has('horn')&&seven.has('choir'))
  const drive=[1,2,3,4,5,6].map(level=>force(write({level},SECTION*4),...DRUMS,'tick'))
  for(let i=1;i<drive.length;i++)assert.ok(drive[i]>drive[i-1],'star '+(i+1)+': '+drive.map(a=>a.toFixed(1)))
})
test('a new star opens a section on its first beat, and its players fade in and out by bars',()=>{
  const s=new Score(8)
  write({level:3},3,s)
  const [first]=write({level:4},1,s)
  assert.ok(first.i===0&&first.notes.some(n=>n.sound==='crash'&&n.at===0))
  // Without a new star nobody jumps in: the first bar is softer than the third.
  const quiet=new Score(8)
  write({level:5,hunted:true},4,quiet)
  const back=write({level:5},4,quiet)
  assert.ok(force(back.slice(0,1),'drum','boom','short','bass')<.8*force(back.slice(2,3),'drum','boom','short','bass'))
  // Whoever leaves gets one more bar at a third of the level, and dies away.
  const gone=write({level:5,hunted:true},4,quiet)
  assert.ok(force(gone.slice(0,1),'boom')<.5*force(back.slice(3),'boom')&&force(gone.slice(2),...DRUMS,'bass')===0)
})
test('nothing comes back within two minutes',()=>{
  const bars=Math.ceil(120/BAR)
  for(const seed of [1,77])for(let level=0;level<8;level++){
    const list=write({level},bars+SECTION,new Score(seed)),lines=list.map(print)
    const phrases=lines.slice(3).map((_,i)=>lines.slice(i,i+4).join('|'))
    assert.equal(new Set(phrases).size,phrases.length,'star '+level)
    if(level>1)assert.equal(new Set(lines).size,lines.length,'star '+level)
    // The theme may come back in other clothes, the other chords may not.
    const rows=list.filter(b=>b.i===0).map(b=>list.slice(b.index,b.index+SECTION).map(a=>a.chord).join(' ')).filter(r=>r!==theme.map(a=>a.chord).join(' '))
    assert.equal(new Set(rows).size,rows.length,rows.join(' / '))
    // Nor does the lonely voice of a quiet city tell anything twice.
    const said=list.map(b=>b.notes.filter(n=>n.sound==='bell').map(n=>n.pitch).join()).filter(a=>a.includes(','))
    assert.ok(said.length-new Set(said).size<=1,'star '+level+': '+said.length)
  }
})
test('the seventh star has a theme, complete and in its own order',()=>{
  const bars=write({level:7},SECTION*9),row=theme.map(a=>a.chord).join()
  const starts=bars.filter(b=>b.i===0&&bars.slice(b.index,b.index+SECTION).map(a=>a.chord).join()===row).map(b=>b.index)
  assert.ok(starts.length>=5&&starts[0]===0)
  const keys=[]
  for(const start of starts){
    const part=bars.slice(start,start+SECTION),base=TONIC+12+part[0].shift
    keys.push(part[0].shift+':'+part.map(b=>b.notes.filter(n=>n.sound==='horn').length))
    for(const bar of part){
      // Whatever ornaments there are, the notes of the theme come in turn.
      const {line}=theme[bar.i]
      let k=0
      for(const n of bar.notes)if(n.sound==='horn'&&k<line.length&&n.pitch-base===line[k][2])k++
      assert.equal(k,line.length,'bar '+bar.i)
    }
  }
  for(let i=1;i<keys.length;i++)assert.notEqual(keys[i],keys[i-1])
})
test('the bass never leaves its octave, and leaves the deepest notes to the blasts',()=>{
  for(let n=-12;n<24;n++)assert.ok(deep(n)>=TONIC-2&&deep(n)<TONIC+10)
  for(let level=3;level<8;level++)for(const b of write({level},SECTION*3))for(const n of b.notes)
    if(n.sound==='bass'||n.sound==='brass'||n.sound==='drone')assert.ok(n.pitch>=TONIC-2,n.sound+' '+n.pitch)
})
test('while they search there is no beat, and when they give up a short end and then quiet',()=>{
  const s=new Score(3)
  write({level:5},4,s)
  const hunt=write({level:5,hunted:true},10,s).slice(2)
  assert.ok(hunt.every(b=>b.scene==='hunt'&&!b.notes.some(n=>DRUMS.includes(n.sound))))
  assert.ok(heard(hunt).has('beat')&&heard(hunt).has('thin'))
  const [end,rest,calm]=[...write({level:0,over:true},1,s),...write({level:0},2,s)]
  assert.ok(end.scene==='ending'&&rest.scene==='ending'&&calm.scene==='play'&&calm.i===0)
  assert.ok(heard([end]).has('bell')&&!heard([rest,calm]).has('boom'))
  // Who is found while it still sounds is chased at once.
  const other=new Score(3)
  write({level:0,over:true},1,other)
  assert.equal(write({level:1},1,other)[0].scene,'play')
})
test('a collapse stirs the band, wounds show as a heart and the night is thinner',()=>{
  const plain=write({level:1},SECTION),shaken=write({level:1,heat:1},SECTION)
  assert.ok(!heard(plain).has('drum')&&force(shaken,'drum','brass')>1)
  assert.ok(!heard(write({level:4},4)).has('beat')&&heard(write({level:4,weak:.9},4)).has('beat'))
  const all=['long','drum','anvil','clang','short']
  assert.ok(force(write({level:3,night:1},SECTION*2),...all)<.92*force(write({level:3},SECTION*2),...all))
})
test('cues are short, and an unknown one is nothing',()=>{
  const s=new Score(4)
  for(const kind of ['won','lost','fall','down']){
    const {notes,steps}=s.cue(kind)
    assert.ok(notes.length>5&&steps<=LONGEST&&notes.every(n=>n.at<steps&&sounds[n.sound]))
  }
  assert.equal(s.cue('nonsense'),null)
})
test('held notes only move when the harmony does',()=>{
  const bars=write({level:4},SECTION*2)
  for(let i=1;i<bars.length;i++){
    if(bars[i].chord!==bars[i-1].chord)continue
    const pads=b=>b.notes.filter(n=>n.sound==='long').map(n=>n.pitch).join()
    assert.equal(pads(bars[i]),pads(bars[i-1]))
  }
  assert.ok(bars.every(b=>b.notes.every(n=>!HELD.includes(n.sound)||n.hold)))
})
