import {limit,finite,random} from './audio-space.js'
import {MID,LOW,rand,ring,burst,hiss,hum,wander,strike,step,drive,finish} from './audio-paint.js'
import {utter} from './audio-people.js'

// The voices of animals. Most of them are made like the human ones: folds that
// open and snap shut below a throat, only longer, shorter or rougher. Birds
// whistle, so they get pure tones. The systems own the animals. This file only
// asks them now and then who stands near by, and lets one of them speak.

const flat=x=>[[0,x],[1,x]]
const PUFF=[[0,0],[.1,1],[.6,.8],[1,0]]
// One syllable. `bend` lists pitches at even distances.
const call=(out,rate,t,length,bend,mouth,{throat=1,effort=.6,rough=.3,level=1,air=.2,loud=PUFF}={})=>utter(out,step(t,rate),rate,{throat,effort,rough,level,length,loud,
  pitch:bend.map((hz,i)=>[i/(bend.length-1),hz]),mouth:[...mouth].map((vowel,i,all)=>[i/Math.max(1,all.length-1),vowel]),breath:[[0,air*1.6],[.3,air],[1,air*2]]})
// A whistle that glides through `bend`.
function pipe(out,rate,t,length,bend,level,partials=[[1,1],[2,.1]]){
  const last=bend.length-1
  hum(out,step(t,rate),step(length,rate),rate,u=>{const x=Math.min(.9999,u)*last,i=Math.floor(x);return bend[i]+(bend[i+1]-bend[i])*(x-i)},
    u=>level*limit(Math.min(u/.12,(1-u)/.2),0,1),partials)
}
// What small birds sing: a trill, a tune, a saw, a cascade, a needle. Returns
// its length.
const PHRASES=[
  (out,rate,t,level)=>{const hz=rand(3600,4700),n=Math.floor(rand(8,15));for(let i=0;i<n;i++)pipe(out,rate,t+i*.062,.045,[hz*1.12,hz*.9],level);return n*.062},
  (out,rate,t,level)=>{let at=0;for(let i=0;i<7;i++){const hz=rand(1900,3300),long=rand(.08,.2);pipe(out,rate,t+at,long,[hz,hz*rand(.8,1.25),hz*rand(.85,1.1)],level*rand(.6,1));at+=long+rand(.01,.06)}return at},
  (out,rate,t,level)=>{const hz=rand(3100,3700);for(let i=0;i<5;i++){pipe(out,rate,t+i*.25,.09,[hz*1.32,hz*1.3],level);pipe(out,rate,t+i*.25+.11,.1,[hz,hz*.96],level*.9)}return 1.25},
  (out,rate,t,level)=>{let at=0,hz=5000;for(let i=0;i<12;i++){pipe(out,rate,t+at,.07,[hz*1.1,hz*.82],level);hz*=.93;at+=.12-.005*i}pipe(out,rate,t+at,.2,[2300,3900,2500],level);return at+.2},
  (out,rate,t,level)=>{for(let i=0;i<4;i++)pipe(out,rate,t+i*.3,.22,[6300,7100,6500],level*.7,[[1,1]]);return 1.2}
]
const phrase=(out,rate,t,level)=>PHRASES[Math.floor(rand(0,PHRASES.length-.001))](out,rate,t,level)
// Hands of wood on wood, flat wings on wings: short and dry.
const clap=(out,rate,t,hz,level)=>{burst(out,step(t,rate),rate,hz,.0045,level);burst(out,step(t,rate),rate,hz*.32,.012,level*.6)}

export const wilds={
  // Far birds, each on its own branch.
  chorus:{seconds:9,rate:MID,paint(out,rate){
    for(let i=0;i<36;i++)phrase(out,rate,rand(0,8.2),rand(.1,1)**2.2)
  }},
  song:{count:6,seconds:2.2,rate:MID,paint(out,rate){phrase(out,rate,.02,.8);finish(out,rate,.95,.05)}},
  cuckoo:{count:1,seconds:1.9,rate:LOW,paint(out,rate){
    for(const t of [.02,1])for(const [at,hz,long] of [[0,667,.17],[.3,551,.26]])pipe(out,rate,t+at,long,[hz*.97,hz,hz*.96],.8,[[1,1],[2,.14],[3,.05]])
    finish(out,rate,.95,.05)
  }},
  owl:{count:2,seconds:4,rate:LOW,paint(out,rate){
    const hz=rand(560,680),hoot=[[1,1],[2,.07],[3,.03]]
    pipe(out,rate,.02,.75,[hz*.94,hz*1.02,hz,hz*.92],.85,hoot)
    pipe(out,rate,1.75,.12,[hz*.96,hz],.35,hoot)
    // The last note trembles.
    for(let i=0,t=1.98;i<11;i++,t+=.074)pipe(out,rate,t,.079,[hz*.98,hz*1.03,hz*.98],.55+.4*Math.sin(Math.PI*i/11),hoot)
    pipe(out,rate,2.78,.62,[hz*1.03,hz,hz*.88],.85,hoot)
    finish(out,rate,.95,.08)
  }},
  pecker:{count:2,seconds:.95,rate:MID,paint(out,rate){
    const wood=rand(.85,1.2)
    for(let i=0,t=.01;t<.72;i++,t+=.057-.0009*i){
      const at=step(t,rate),level=Math.sin(Math.PI*Math.min(1,(t+.1)/.9))**.6
      burst(out,at,rate,2600,.0016,level*.7)
      for(const [hz,decay] of [[430,.024],[910,.017],[1520,.01],[2430,.006]])ring(out,at,rate,hz*wood,decay,level*.5)
    }
    finish(out,rate)
  }},
  crow:{count:3,seconds:1.7,rate:MID,paint(out,rate){
    for(let i=0,t=.02;i<3;i++,t+=rand(.42,.55))call(out,rate,t,rand(.24,.32),[430,505,470,410],'aae',{throat:1.42,effort:1,rough:.95,air:.55,level:1-.12*i})
    drive(out,1.6)
    finish(out,rate,.95,.05)
  }},
  // Pigeons coo with their beaks shut, so it is all throat.
  coo:{count:2,seconds:2.2,rate:LOW,paint(out,rate){
    const hz=rand(270,320),roll=wander(23,rate)
    for(const [t,long,bend] of [[.02,.34,[.94,1.04,.98]],[.46,.78,[1,1.16,1.08,.9]],[1.42,.4,[.96,1.05,.92]]]){
      hum(out,step(t,rate),step(long,rate),rate,u=>hz*(bend[0]+(bend[1]-bend[0])*Math.sin(Math.PI*u)),u=>Math.sin(Math.PI*u)**.7*(.62+.38*roll(32)),[[1,1],[2,.12],[3,.04]])
    }
    finish(out,rate,.95,.06)
  }},
  goose:{count:2,seconds:1.8,rate:MID,paint(out,rate){
    for(let i=0,t=.02;i<4&&t<1.5;i++,t+=rand(.3,.46)){
      const hz=rand(330,380)
      call(out,rate,t,.08,[hz,hz*1.05],'o',{throat:1.12,effort:1,level:.7,loud:flat(1)})
      call(out,rate,t+.07,.19,[hz*1.62,hz*1.7,hz*1.45],'ea',{throat:1.12,effort:1,rough:.22,level:1})
    }
    drive(out,1.4)
    finish(out,rate,.95,.05)
  }},
  duck:{count:1,seconds:1.5,rate:MID,paint(out,rate){
    for(let i=0;i<6;i++)call(out,rate,.02+i*.21,.13,[290-9*i,255-9*i],'ae',{throat:1.38,effort:1,rough:.6,air:.35,level:1-.12*i})
    finish(out,rate,.95,.05)
  }},
  eagle:{count:1,seconds:2.6,rate:MID,paint(out,rate){
    for(let i=0,t=.02;i<8;i++,t+=.34-.02*i)pipe(out,rate,t,.16,[2500,3350,2700],i<2?.6:.95,[[1,1],[2,.3],[3,.08]])
    finish(out,rate,.95,.05)
  }},
  // Pigeons clap their wings together above their backs when they burst away.
  flutter:{count:2,seconds:2.2,rate:MID,paint(out,rate){
    for(let i=0;i<11;i++){
      const hz=rand(1300,2700),pace=rand(6.4,8.6),from=rand(.01,.35),level=rand(.25,1)
      for(let k=0;k<13;k++)clap(out,rate,from+k/pace+rand(-.004,.004),hz,level*Math.exp(-k*.2))
    }
    const beat=wander(17,rate)
    hiss(out,0,out.length,rate,500,3400,.3,u=>limit(u/.06,0,1)*(1-u)**1.6*(.7+.5*beat(32)))
    finish(out,rate)
  }},
  // Many small wings at once are only wind.
  whirr:{count:1,seconds:1.8,rate:MID,paint(out,rate){
    const beat=wander(24,rate)
    hiss(out,0,out.length,rate,900,6200,.7,u=>Math.sin(Math.PI*u**.6)*(.7+.4*beat(32)))
    for(let i=0;i<14;i++)pipe(out,rate,rand(.05,1.5),.06,[4600,3500],rand(.05,.25))
    finish(out,rate)
  }},
  // A roe barks once it has seen you, and again while it runs.
  deer:{count:2,seconds:1.7,rate:MID,paint(out,rate){
    for(let i=0,t=.02;i<3&&t<1.4;i++,t+=rand(.4,.56)){
      const hz=rand(265,320)
      call(out,rate,t,rand(.2,.27),[hz*.8,hz*1.3,hz,hz*.55],'aau',{throat:.84,effort:1,rough:.75,air:.5,level:1-.18*i})
    }
    drive(out,1.4)
    finish(out,rate,.95,.05)
  }},
  stag:{count:1,seconds:3.4,rate:LOW,paint(out,rate){
    call(out,rate,.02,2.3,[96,142,150,128,88],'uooa',{throat:.6,effort:.9,rough:.85,air:.25,loud:[[0,0],[.12,.8],[.5,1],[.85,.7],[1,0]]})
    for(const t of [2.45,2.8])call(out,rate,t,.26,[126,92],'ou',{throat:.6,effort:.8,rough:.9,air:.4,level:.7})
    drive(out,1.6)
    finish(out,rate)
  }},
  boar:{count:2,seconds:1.6,rate:MID,paint(out,rate){
    for(let i=0,t=.02;t<1.35;i++,t+=rand(.2,.36)){
      const hz=rand(58,92)
      call(out,rate,t,rand(.12,.21),[hz*1.2,hz,hz*.8],'mo',{throat:.74,effort:.75,rough:1,air:1.1,level:rand(.6,1)})
    }
    drive(out,1.8)
    finish(out,rate,.95,.05)
  }},
  // A wolf begins low, breaks upwards and holds the note until it has no more air.
  wolf:{count:3,seconds:4.6,rate:LOW,paint(out,rate){
    const hz=rand(385,450),long=rand(3.4,4.4),sway=wander(1.6,rate),shiver=wander(6,rate)
    hum(out,step(.02,rate),step(long,rate),rate,u=>hz*(.66+.34*limit(u/.16,0,1)**.7)*(1-.24*limit((u-.7)/.3,0,1)**1.5)*(1+.016*sway(32)+.004*shiver(32)),
      u=>limit(u/.1,0,1)*limit((1-u)/.28,0,1),[[1,1],[2,.42],[3,.2],[4,.07],[5,.03]])
    hiss(out,0,step(long,rate),rate,300,1200,.03,u=>Math.sin(Math.PI*u))
    finish(out,rate,.95,.08)
  }},
  bear:{count:1,seconds:2.2,rate:LOW,paint(out,rate){
    call(out,rate,.02,1.3,[58,80,74,50],'moau',{throat:.55,effort:.9,rough:1,air:.6})
    call(out,rate,1.45,.4,[66,48],'ao',{throat:.55,effort:.7,rough:1,air:1.3,level:.7})
    drive(out,2)
    finish(out,rate)
  }},
  fox:{count:1,seconds:1.8,rate:MID,paint(out,rate){
    for(const t of [.02,.62,1.2])call(out,rate,t,.38,[560,880,820,540],'aa',{throat:1.3,effort:1,rough:.8,air:.4})
    finish(out,rate,.95,.05)
  }},
  cow:{count:3,seconds:2.6,rate:LOW,paint(out,rate){
    const hz=rand(88,118),long=rand(1.6,2.3)
    call(out,rate,.02,long,[hz*.86,hz,hz*1.28,hz*1.22,hz*.9],'mmoau',{throat:.56,effort:.62,rough:.28,air:.1,loud:[[0,0],[.12,.45],[.4,.9],[.75,1],[1,0]]})
    drive(out,1.3)
    finish(out,rate,.95,.06)
  }},
  sheep:{count:3,seconds:1.4,rate:MID,paint(out,rate){
    const hz=rand(225,310),long=rand(.75,1.15),n=Math.round(long*9.5)*2
    utter(out,step(.02,rate),rate,{length:long,effort:.85,rough:.55,throat:rand(.98,1.16),pitch:Array.from({length:n+1},(_,i)=>[i/n,hz*(i%2?1.09:.95)*(1-.12*i/n)]),
      mouth:[[0,'m'],[.08,'e'],[.8,'a'],[1,'e']],loud:Array.from({length:n+1},(_,i)=>[i/n,i===n?0:(i%2?1:.42)*(1-.4*i/n)]),breath:[[0,.2],[1,.4]]})
    finish(out,rate,.95,.05)
  }},
  // It starts as a scream, shakes itself loose and ends in the nose.
  horse:{count:2,seconds:2.4,rate:MID,paint(out,rate){
    const n=26,top=rand(780,960)
    utter(out,step(.02,rate),rate,{length:1.6,effort:1,rough:.5,throat:.86,pitch:Array.from({length:n+1},(_,i)=>{const u=i/n;return [u,top*(1-.6*u)*(1+(i%2?.09:-.09)*limit(u*3,0,1))]}),
      mouth:[[0,'i'],[.3,'e'],[.7,'a'],[1,'m']],loud:Array.from({length:n+1},(_,i)=>[i/n,i===n?0:(i%2?1:.55)*(1-.5*i/n)]),breath:[[0,.2],[1,.5]]})
    const flap=wander(31,rate)
    hiss(out,step(1.7,rate),step(.6,rate),rate,220,2600,.8,u=>limit(u/.08,0,1)*(1-u)**1.3*limit(.55+.9*flap(32),0,1.4))
    finish(out,rate,.95,.05)
  }},
  // Four hooves of many, on grass.
  hooves:{count:2,seconds:2.6,rate:LOW,paint(out,rate){
    for(let who=0;who<5;who++){
      const pace=rand(.4,.5),level=rand(.35,1)*(who?.7:1)
      for(let t=rand(.01,.3);t<2.3;t+=pace)for(const [late,part] of [[0,.8],[.09,1],[.17,.9],[.24,.6]]){
        const at=step(t+late+rand(-.008,.008),rate),x=level*part*limit((2.6-t)/1.2,0,1)
        burst(out,at,rate,rand(150,260),.022,x)
        ring(out,at,rate,rand(62,88),.03,x*.7)
        burst(out,at,rate,1900,.006,x*.14)
      }
    }
    finish(out,rate,.95,.2)
  }},
  hen:{count:3,seconds:1.9,rate:MID,paint(out,rate){
    let t=.02
    for(let i=0;i<5;i++,t+=rand(.13,.27))call(out,rate,t,.07,[430,560,420],'ou',{throat:1.7,effort:.8,rough:.3,level:.55})
    call(out,rate,t,.34,[520,830,900,640],'oaa',{throat:1.62,effort:1,rough:.42,air:.3})
    finish(out,rate,.95,.05)
  }},
  // The first one up tells everybody.
  rooster:{count:1,seconds:2,rate:MID,paint(out,rate){
    for(const [t,long,bend,mouth] of [[.02,.15,[560,690,640],'uo'],[.21,.1,[700,790],'oa'],[.35,.2,[760,900,840],'ea'],[.6,1.05,[820,1010,980,900,610],'iaau']]){
      call(out,rate,t,long,bend,mouth,{throat:1.6,effort:1,rough:.38,air:.22})
    }
    drive(out,1.3)
    finish(out,rate,.95,.05)
  }},
  dog:{count:3,seconds:1.3,rate:MID,paint(out,rate){
    const hz=rand(270,420),n=Math.floor(rand(2,3.99))
    for(let i=0,t=.02;i<n;i++,t+=rand(.3,.4))call(out,rate,t,rand(.13,.17),[hz*.8,hz*1.5,hz*1.2,hz*.6],'uau',{throat:rand(.86,1),effort:1,rough:.5,air:.5,loud:[[0,.3],[.12,1],[.5,.75],[1,0]]})
    drive(out,1.5)
    finish(out,rate,.95,.05)
  }},
  cat:{count:2,seconds:1.2,rate:MID,paint(out,rate){
    const hz=rand(440,560)
    call(out,rate,.02,rand(.7,.95),[hz,hz*1.3,hz*1.2,hz*.8],'miaow',{throat:1.55,effort:.5,rough:.06,air:.12})
    finish(out,rate,.95,.06)
  }},
  seal:{count:2,seconds:1.7,rate:MID,paint(out,rate){
    for(let i=0,t=.02;i<4&&t<1.4;i++,t+=rand(.33,.44))call(out,rate,t,rand(.22,.29),[205,320,290,190],'oaa',{throat:.74,effort:1,rough:.8,air:.45,level:rand(.75,1)})
    drive(out,1.5)
    finish(out,rate,.95,.05)
  }},
  // A door that creaks faster and faster, and a whistle over it.
  dolphin:{count:2,seconds:1.6,rate:MID,paint(out,rate){
    for(let t=.02,gap=.032;t<.8;t+=gap,gap=Math.max(.005,gap*.965))burst(out,step(t,rate),rate,7600,.0007,.8)
    pipe(out,rate,.55,.55,[5200,8600,7200,9300],.3,[[1,1]])
    pipe(out,rate,1.15,.3,[8800,6100],.24,[[1,1]])
    finish(out,rate,.95,.05)
  }},
  blow:{count:1,seconds:2.6,rate:MID,paint(out,rate){
    hiss(out,0,step(2.3,rate),rate,160,3600,1,u=>limit(u/.03,0,1)*(1-u)**2.6)
    hum(out,0,step(1.4,rate),rate,u=>96-22*u,u=>.35*limit(u/.05,0,1)*(1-u)**2,[[1,1],[2,.5],[3,.3]])
    finish(out,rate)
  }},
  // Bronze is for churches. A cow wears folded iron, and shakes it as she eats.
  cowbell:{count:4,seconds:1.5,rate:MID,paint(out,rate){
    const hz=rand(470,820),n=Math.floor(rand(2,5))
    for(let i=0,t=.01;i<n;i++,t+=rand(.14,.4))strike(out,step(t,rate),rate,[hz,hz*1.51,hz*2.32,hz*3.37,hz*4.6],.2,rand(.4,1))
    finish(out,rate,.95,.1)
  }}
}

// Which voice belongs to a name, and how loud it is beside the others: a cow at ten
// metres is about as loud as a rifle at thirty. `pitch` moves it for one of another size.
const NAMES=[[/howl/,'wolf',.95],[/wolf|wolves/,'wolf',.54],[/growl|roar|bear/,'bear',.62],[/stag|buck/,'stag',.4],[/hind|roe|deer|doe|fawn/,'deer',.4],[/boar|swine|pig\b|sow\b/,'boar',.5],
  [/fox/,'fox',.5],[/calf|calves/,'cow',.24,1.5],[/cow|bull|cattle|ox\b/,'cow',.3],[/lamb|kid/,'sheep',.4,1.35],[/sheep|ewe|ram|goat/,'sheep',.5],[/horse|pony|foal|mare/,'horse',.56],
  [/rooster|cock\b/,'rooster',.19],[/hen|chick/,'hen',.34],[/pigeon|dove/,'coo',.2],[/dog|hound|pup|collie|labrador|terrier/,'dog',.4],[/cat|kitten/,'cat',.26],[/gull|tern/,'gull',.4],[/crow|raven|rook/,'crow',.19],
  [/goose|geese|swan/,'goose',.24],[/duck|mallard/,'duck',.6],[/eagle|hawk|buzzard|falcon/,'eagle',.21],[/starling|sparrow|finch|tit\b|robin|swallow|swarm/,'song',.2],
  [/whale/,'blow',.8],[/dolphin|porpoise/,'dolphin',.68],[/seal|otter/,'seal',.31]]
const found=new Map()
const SILENT={voice:null,loud:.2,pitch:1}
// The voice of an animal, or of a flock, from whatever word names its kind.
export function voiceOf(o){
  const word=o&&[o.voice,o.species,o.kind,o.tribe,o.type,o.name].find(name=>typeof name==='string')
  if(!word)return SILENT
  let voice=found.get(word)
  if(!voice){
    const hit=NAMES.find(([pattern])=>pattern.test(word.toLowerCase()))
    voice=hit?{voice:hit[1],loud:hit[2],pitch:hit[3]??1}:SILENT
    if(found.size<200)found.set(word,voice)
  }
  return voice
}
const HOOFED=new Set(['deer','stag','boar','cow','sheep','horse'])
// Birds with small bodies whirr, the others beat.
const SMALL=/starling|sparrow|finch|tit\b|swallow|swarm/i
const beast={sources:1,fade:1.4,weight:.85,send:.35}
const speak=(s,level)=>{
  const {voice,pitch,loud}=voiceOf(s.obj)
  if(voice)s.take(voice,{level:level*loud,rate:pitch*finite(s.obj.pitch,1)*random(.92,1.08)})
}
export const fauna={
  // Somebody has something to say.
  animalCall:{...beast,family:'animal',gate:.3,most:3,loud:(size,obj)=>voiceOf(obj).loud,play(s){speak(s,.55)}},
  animalFlee:{...beast,family:'animal',gate:.5,sources:3,most:3,weight:1,loud:(size,obj)=>.3+voiceOf(obj).loud,play(s){
    speak(s,.7)
    const {voice}=voiceOf(s.obj)
    if(HOOFED.has(voice))s.take('hooves',{level:voice==='sheep'?.3:.55,rate:voice==='sheep'?1.35:random(.94,1.08),deep:true,at:.12})
    else if(voice==='hen')s.take('flutter',{level:.3,rate:1.25})
  }},
  // A dolphin breathes out in one short puff. The breath of a whale is its voice, so
  // here only the water falls back.
  seaBlow:{...beast,gate:.2,sources:3,most:3,loud:size=>size>2?.5:.34,play(s){
    if(s.size>2)return s.sweep('air',4800,2300,.3,1.7,.7,.35,.4)
    s.sweep('air',2600,900,.5,.34,0,.02,.7)
    s.sweep('air',5200,3400,.2,.24,.02,.03,.6)
  }},
  // Somebody has hit it. A body meets the ground, and that is all.
  animalFall:{...beast,gate:.3,deep:true,loud:()=>.4,play(s){s.take('landing',{level:.35,rate:1.3})}},
  // A flock goes up. `size` is how many there are.
  birdsRise:{...beast,gate:.35,sources:4,most:3,weight:1,radius:()=>4,loud:size=>.45+.25*limit(size/20,0,1),play(s){
    const {voice}=voiceOf(s.obj),name=String(s.obj?.kind??''),many=limit(finite(s.size,1)/14,.35,1.2)
    if(SMALL.test(name))s.take('whirr',{level:.4*many})
    else{
      s.take('flutter',{level:.55*many,rate:voice==='goose'?.68:voice==='gull'||voice==='crow'?.82:1})
      s.take('whirr',{level:.16*many,rate:.7,at:.1})
    }
    if(voice&&voice!=='song'&&voice!=='coo')s.take(voice,{level:.4,rate:random(.95,1.1),at:random(.15,.5)})
  }},
  birdSong:{...beast,gate:.2,most:3,weight:.7,loud:()=>.2,play(s){s.take('song',{level:.2,rate:random(.86,1.14)})}},
  cuckoo:{...beast,gate:3,most:1,weight:.7,send:.6,loud:()=>.5,play(s){s.take('cuckoo',{level:.5,rate:random(.97,1.03)})}},
  owl:{...beast,gate:4,most:1,fade:2,send:.7,loud:()=>.34,play(s){s.take('owl',{level:.34,rate:random(.95,1.05)})}},
  woodpecker:{...beast,gate:1,most:1,send:.7,loud:()=>.85,play(s){s.take('pecker',{level:.85,rate:random(.95,1.06)})}},
  cowbell:{...beast,gate:.2,most:3,weight:.6,send:.5,loud:()=>.36,play(s){s.take('cowbell',{level:.36,rate:random(.92,1.09)})}},
  // Two stags lock their antlers.
  antlers:{...beast,gate:.3,most:2,loud:()=>.5,play(s){s.take('knock',{level:.2+.08*s.size,rate:random(1.35,1.62)})}},
  // A pack a valley away. One begins, the others join.
  howl:{...beast,gate:8,sources:3,most:1,fade:3,weight:1.1,send:.9,loud:()=>.85,play(s){
    for(const [at,level,rate] of [[0,.62,1],[1.6,.42,1.17],[2.8,.3,.84]])s.take('wolf',{level,rate:rate*random(.96,1.04),at})
  }}
}

const EARSHOT=170                 // metres at which an animal is still worth asking
const EVERY=[1.2,3.4]             // seconds between two of them that speak
const TRIES=6                     // animals that are asked at once
// How often each kind opens its mouth when it is its turn. Wolves and bears say
// themselves when they do.
const TALK={cow:.5,sheep:.65,horse:.2,hen:.7,rooster:.4,dog:.45,cat:.25,crow:.5,gull:.6,goose:.5,duck:.6,coo:.45,seal:.7,dolphin:.6,blow:.5,deer:.05,stag:.3,boar:.5,eagle:.3,song:.6,fox:.12}
const ASLEEP=new Set(['hen','rooster','song','crow','gull','goose','duck','coo','eagle','cow','sheep','horse'])
// Who there is: single animals, the groups that are near, flocks, and what swims.
const WHO=[a=>a.livestock?.list,a=>a.wildlife?.awake,a=>a.birds?.pool?.flocks,a=>a.sealife?.pods??a.sealife?.list]
const place=o=>{
  const at=o.p??o.members?.[0]?.p??o.members?.[0]??o
  return Number.isFinite(at.x)&&Number.isFinite(at.z)?at:null
}
// Flocks give their kind as a number, in the order of birds-kinds.js.
export const FLOCKS=['pigeon','gull','crow','starling','sparrow','goose','eagle','swallow','swarm'].map(kind=>({kind}))
const nameOf=o=>typeof o.kind==='number'&&o.crew?FLOCKS[o.kind]??o:o

export class Animals{
  constructor(){this.reset()}
  reset(){this.due=null;this.turn=0}
  step(ear,arena,mood,t){
    if(!arena)return
    this.birds=arena.birds
    this.due??=t+random(1,3)
    if(t<this.due)return
    this.due=t+random(...EVERY)
    const {eye}=ear
    if(eye.y>finite(ear.floor)+160)return
    // One system at a time. An empty one costs nothing.
    for(let n=0;n<WHO.length;n++){
      const list=WHO[(this.turn+n)%WHO.length](arena)
      if(list?.length&&this.ask(ear,list,mood)){this.turn+=n+1;return}
    }
    this.turn++
  }
  // The kind of the flock that goes up at p. Its message only tells how many.
  flockAt(p){
    let best=null,near=30
    for(const f of this.birds?.pool?.flocks??[]){
      const d=f.alive===false?Infinity:Math.hypot(f.x-p.x,f.z-p.z)
      if(d<near){near=d;best=f}
    }
    return best&&nameOf(best)
  }
  ask(ear,list,mood){
    const {eye}=ear
    let best=null,near=EARSHOT
    for(let k=0;k<TRIES;k++){
      const o=list[Math.floor(Math.random()*list.length)],p=o&&place(o)
      if(!p||o.dead||o.hp<=0||o.alive===false)continue
      const d=Math.hypot(p.x-eye.x,finite(p.y)-eye.y,p.z-eye.z)*random(.7,1.3)
      if(d<near){near=d;best=o}
    }
    if(!best)return false
    // A bell rings whenever its cow bends down to eat.
    if(best.bells&&Math.random()<.6){ear.play('cowbell',place(best),1);return true}
    const who=nameOf(best),{voice}=voiceOf(who),talk=TALK[voice]??0
    const awake=ASLEEP.has(voice)?1-.9*finite(mood?.night):1
    if(Math.random()<talk*awake*(voice==='dog'?1:finite(mood?.quiet,1)))ear.play('animalCall',place(best),1,who)
    return true
  }
}
