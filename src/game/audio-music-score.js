import {TONIC,STEPS,chance,chords,moves,turns,theme,dresses,groups,drums,pulses,rides,riffs,seats} from './audio-music-theme.js'
import * as parts from './audio-music-parts.js'

// The composer. It writes the score one bar at a time and for ever, so it can
// follow the game from bar to bar and never has to repeat itself. What it needs
// to know about the game is a small record, the mood:
//   level   0 to 7 stars
//   hunted  they search for somebody they cannot see
//   heat    0 to 1, how much of the city is coming down
//   weak    0 to 1, how little armor is left
//   night   0 to 1
//   over    the police have just given up
// The same seed and the same moods always give the same notes.
export const SECTION=8,ENDING=2
const players=['drone','bells','far','pulse','ticks','low','snare','toms','metal','fill','bass','strings','pads','brass','melody','choir','tension','joints','ruin']

// What may step back or forward for the length of a section.
const forms=[
  [{},{far:0,pads:1.5},{bells:0,tension:2.4,pads:.6},{pads:0,drone:1.1},{tension:0,bells:1.2}],
  [{},{ticks:0,pads:1.5},{bells:0,tension:2},{pads:0,metal:1.4},{pulse:.7,ticks:1.5}],
  [{},{metal:0,pads:1.5},{pulse:.5,toms:1.5},{toms:0,tension:2},{ticks:.6,pulse:1.2,pads:0}],
  [{},{snare:0,pulse:1.25},{strings:0,metal:1.25},{toms:0,strings:2},{pulse:.5,snare:1.25,pads:1.4},{low:.8,strings:2.4,pulse:0}],
  [{},{snare:.4,toms:0,pads:1.3},{strings:0,bass:1.15,toms:1.2},{bass:.7,strings:1.2,metal:0},{brass:0,tension:2},{brass:2,snare:.6}],
  [{},{brass:.5,strings:1.15},{strings:0,toms:1.2},{brass:0,lead:1.4,choir:2},{bass:.75,pads:0,metal:1.2}],
  [{},{brass:.5,strings:1.15,choir:1.4},{strings:0,toms:1.15,metal:1.2},{brass:.7,lead:1.2},{pads:0,snare:.8,strings:1.1}],
  [{},{strings:0,choir:1.2},{choir:.4,strings:1.3},{lead:.9,brass:1.1,toms:1.2}]
]
// Whoever carries the theme is to be heard above the rest.
const solo={brass:.5,strings:.7,pads:.7,choir:1.2,pulse:.6}
// While somebody hides, the band sits still and listens.
const hiding={drone:1.2,tension:1.3,hunt:1.35,ticks:.35,pads:.45,far:.7}
// What is left of the drums where a section begins with a breath.
const hush={low:.3,snare:0,toms:0,metal:.25,bass:.4,brass:0,ticks:.6}
// By night there is more air between fewer players.
const dark={drone:.75,pads:.5,toms:.7,metal:.6,strings:.85,bells:1.15,ticks:1.05,choir:.8}
// Evens out what the players add up to at each star.
export const trims=[.69,.81,.91,.89,.81,.82,.75,.86]
const mix=(a,b,x)=>a+(b-a)*x
// The same chord, some semitones higher.
const shifted=({root,tones},by)=>({root:(root+by+12)%12,tones:tones.map(n=>(n+by+12)%12)})

export class Score{
  constructor(seed=1){
    this.seed=seed>>>0||1
    this.index=this.count=this.i=0
    this.scene=''
    this.level=0
    this.s=null
    this.gains={}
    this.voices=[TONIC+24,TONIC+27,TONIC+31]
    this.past=[]
    this.told=[]
    this.taken={}
  }
  dice(n,salt){return chance(Math.imul(this.seed^salt,0x9e3779b1)+Math.imul(n+1,0x85ebca6b))}
  next(mood={}){
    const level=Math.max(0,Math.min(7,Math.round(mood.level||0))),rises=level>this.level
    const scene=this.choose(mood,level)
    // A new star starts a new section at once, on its first beat.
    if(scene!==this.scene||level!==this.level||!this.s||this.i>=this.s.length){
      this.s=this.plan(scene,level)
      this.i=0
    }
    const arrives=rises&&scene==='play'&&level>1
    Object.assign(this,{scene,level})
    const bar=this.write(mood,arrives)
    this.index++
    this.i++
    return bar
  }
  choose(mood,level){
    if(this.scene==='ending'&&!level&&this.i<ENDING)return 'ending'
    if(mood.over&&!level&&this.scene!=='ending')return 'ending'
    return mood.hunted&&level?'hunt':'play'
  }
  // Something else than the last time, where there is a choice.
  fresh(dice,list,name){
    if(!list?.length)return null
    let n=Math.floor(dice()*list.length)
    if(n===this.taken[name])n=(n+1)%list.length
    this.taken[name]=n
    return list[n]
  }
  plan(scene,level){
    const dice=this.dice(this.count++,0x51ab),s={scene,level,length:scene==='ending'?ENDING:SECTION}
    const pick=(list,name)=>this.fresh(dice,list,name)
    s.tune=scene==='play'&&(level===7?this.count%3!==0:level===6?dice.odds(.4):level===5&&dice.odds(.28))
    // The theme comes back in another key and in other clothes.
    s.shift=s.tune?pick([0,5,-2,3],'shift'):0
    s.dress=s.tune?dresses.indexOf(pick(dresses,'dress')):0
    s.names=s.tune?theme.map(a=>a.chord):this.harmony(dice,scene,level)
    s.basses=s.tune?theme.map(a=>(a.bass??chords[a.chord].root)+s.shift):this.ground(dice,s.names,level)
    s.form=s.tune?solo:scene==='play'?pick(forms[level],'form'):{}
    for(const name of ['low','snare','toms','metal','ticks'])s[name]=pick(drums[name][level],name)??[]
    s.riff=pick(riffs[level],'riff')??[]
    s.pulse=pick(pulses,'pulse')
    s.ride=level>3&&dice.odds(.6)?pick(rides,'ride'):null
    s.group=pick(groups,'group')
    s.walks=[0,1].map(()=>{
      let rung=dice.pick([2,3,4])
      return Array.from({length:6},()=>{const last=rung;rung=Math.max(1,Math.min(5,rung+dice.pick([-2,-1,1,1,2])));return last})
    })
    return Object.assign(s,{air:dice.span(.04,.3),high:TONIC+dice.pick([19,22,24,24,26]),octaves:level>4&&dice.odds(.5),
      cellos:level>3&&dice.odds(.5),blow:parts.pickBlow(dice),waits:dice.odds(.55),answers:dice.pick([1,2,3]),
      wide:level===7||dice.odds(.35),sings:level===7?dice.odds(.7):dice.odds(.4),pipes:dice.odds(.4),tone:dice(),
      cluster:TONIC+dice.pick([36,39,41,43]),creak:dice.pick([1,2,3]),speaks:pick([[1,0,1,0],[1,0,0,1],[0,1,0,0],[1,1,0,0],[0,1,0,1],[1,0,0,0]],'speaks'),
      rises:pick(['riser','swell',null],'rises'),breath:level>3&&!s.tune&&dice.odds(.35)?dice.pick([2,2,4]):0})
  }
  // Chords wander where the table of moves lets them, and never the same way
  // as in the last sections.
  harmony(dice,scene,level){
    const pace=scene==='hunt'||level<2?dice.pick([2,4]):level<5?2:dice.pick([1,2,2])
    let names
    for(let tries=0;tries<9;tries++){
      let name=dice.odds(.8)?'i':dice.pick(['VI','iv'])
      const row=[name]
      while(row.length<SECTION/pace)row.push(name=dice.pick(moves[name]))
      if(level>1&&row.length>2)row[row.length-1]=dice.pick(turns)
      names=row.flatMap(a=>Array(pace).fill(a))
      if(!this.past.includes(names.join()))break
    }
    this.past.push(names.join())
    if(this.past.length>8)this.past.shift()
    return names
  }
  // The bass takes the root, or stays on the tonic under everything.
  ground(dice,names,level){
    const pedal=level>1&&dice.odds(.22)
    return names.map(a=>pedal?0:chords[a].root)
  }
  target(name,mood){
    const {s,i,level}=this,rest=i<s.breath
    if(s.scene==='ending')return 0
    if(s.scene==='hunt')return hiding[name]??0
    const share=seats[name]?.[level]??0,night=mood.night>0?mix(1,dark[name]??1,mood.night):1
    return share*(s.form[name]??1)*(rest?hush[name]??1:1)*night
  }
  write(mood,arrives){
    const {s,i,level,index,gains}=this,heat=mood.heat||0,before={},now={}
    for(const name of Object.keys(seats).concat('hunt')){
      const goal=this.target(name,mood),old=before[name]=gains[name]??0
      // A new player comes in over two bars and leaves within one.
      now[name]=arrives||index===0?goal:goal>old?Math.min(goal,old+Math.max(.3,goal*.5)):goal>0?goal:old>.38?old*.3:0
    }
    this.gains=now
    const name=s.names[i%s.names.length],after=s.basses[(i+1)%s.basses.length],last=i===s.length-1,chord=shifted(chords[name],s.shift)
    this.voices=parts.lead(this.voices,chord,TONIC+18,TONIC+34)
    const b={index,i,s,level,heat,weak:mood.weak||0,last,arrives,chord,bass:s.basses[i%s.basses.length],next:after,
      voices:this.voices,told:this.told,notes:[],chance:this.dice(index,0xc3a5),gain:(layer,at)=>mix(before[layer]??0,now[layer]??0,Math.min(1,at/8+(arrives?1:.4)))*trims[level]}
    if(level>1&&s.scene==='play'){
      const turn=last||i===s.breath-1
      if(turn||i%4===3&&b.chance.odds(.6))b.fill=turn?b.chance.pick([8,10,12]):b.chance.pick([12,13])
    }
    if(s.scene==='ending')parts.ending(b)
    else for(const part of players)parts[part](b)
    if(s.scene==='hunt')parts.hunt(b)
    if(b.weak>.25&&s.scene==='play')parts.heart(b,.35+.5*b.weak)
    return {index,i,level,scene:s.scene,chord:name,shift:s.shift,steps:STEPS,notes:b.notes}
  }
  // A short piece for one moment, outside the count of the bars.
  cue(kind){
    const notes=[],steps=parts.cues[kind]?.(notes,this.dice(this.index,0x77))
    return steps?{index:0,cue:kind,steps,notes}:null
  }
}
