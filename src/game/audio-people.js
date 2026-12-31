import {TAU,limit,random} from './audio-space.js'
import {MID,rand,white,pole,ring,burst,hiss,wander,drive,finish} from './audio-paint.js'

// Human voices, breath and bodies. A voice is synthesised the way it is made:
// the vocal folds open and snap shut, air hisses through the gap, and the
// throat and mouth resonate at about one frequency per kilohertz. The lowest
// three move while the mouth moves. Nothing here has to be understood.

// The first three resonances of a grown man, in hertz. A woman's throat is
// about a sixth shorter, which moves all of them up.
const VOWELS={
  a:[740,1120,2480],  // father
  u:[620,1180,2420],  // but
  o:[520,880,2400],   // law
  e:[560,1760,2520],  // bed
  i:[360,2150,2800],  // the end of "hey"
  w:[380,820,2300],   // the end of "no"
  s:[510,1420,2480],  // a slack mouth
  m:[270,1080,2220]   // lips closed
}
const WIDTH=[78,96,150,230,300,340,380,420,460],UPPER=[3450,4350,5380,6400,7450,8500]
// Follows a list of points [share of the length, value].
function along(points,u){
  let last=points[0]
  for(const p of points){
    if(p[0]>=u){
      const x=p[0]>last[0]?(u-last[0])/(p[0]-last[0]):1,k=x*x*(3-2*x)
      return last[1]+(p[1]-last[1])*k
    }
    last=p
  }
  return last[1]
}
// Sound is made in short blocks, each by a few small loops that run over and
// over. The mouth and the pitch move from block to block.
const BLOCK=48,air=new Float64Array(BLOCK)
// The vocal folds. Air speeds up while they part and stops dead when they
// meet. What leaks through the gap hisses.
function vibrate(v,n,step,volume,hiss){
  const {open,soft,rough,folds}=v
  let {phase,beat,push,bend,tilt}=v
  for(let i=0;i<n;i++){
    phase+=step*bend
    if(phase>=1){
      phase-=Math.floor(phase)
      beat^=1
      bend=1+(.009+.028*rough)*white()
      push=(1+(.05+.12*rough)*white())*(beat?1-.55*rough:1)
    }
    const x=phase/open
    tilt+=((x<1?x*(2-3*x):0)*push-tilt)*soft
    air[i]=volume*(tilt*folds*1.6+hiss*white()*(x<1?.62:.3))
  }
  v.phase=phase;v.beat=beat;v.push=push;v.bend=bend;v.tilt=tilt
}
// One resonance of throat and mouth.
function resonate(f,n){
  const {a,b,c}=f
  let {y,z}=f
  for(let i=0;i<n;i++){
    const next=a*air[i]+b*y+c*z
    z=y
    air[i]=y=next
  }
  f.y=y;f.z=z
}
function tune(f,hz,wide,rate){
  f.c=-Math.exp(-TAU*wide/rate)
  f.b=2*Math.exp(-Math.PI*wide/rate)*Math.cos(TAU*Math.min(rate*.46,hz)/rate)
  f.a=1-f.b-f.c
}
// Adds one utterance.
//   pitch   [share, hertz] points        mouth   [share, vowel] points
//   loud    [share, level] points        breath  [share, level] of hiss
//   effort  0 relaxed to 1 shouted: the folds close harder, so it is brighter
//   rough   0 clear to 1 hoarse: every second beat of the folds is weaker
//   throat  1 for a man, about 1.17 for a woman
//   folds   0 for breath alone
export function utter(out,start,rate,{length,pitch,mouth,loud,breath,effort=.4,rough=.1,throat=1,folds=1,level=1}){
  const n=Math.min(out.length-start,Math.floor(length*rate)),sway=wander(5.2,rate),drift=wander(2.1,rate)
  const cords={open:.68-.24*effort,soft:pole(1500+6500*effort,rate),rough,folds,phase:1,beat:0,push:1,bend:1,tilt:0}
  const tract=WIDTH.map((wide,k)=>({wide,a:0,b:0,c:0,y:0,z:0,hz:k<3?0:UPPER[k-3]*throat,
    moves:k<3?mouth.map(([at,vowel])=>[at,VOWELS[vowel][k]]):null})).filter(f=>f.hz<rate*.46)
  for(let at=0;at<n;at+=BLOCK){
    const u=at/n,size=Math.min(BLOCK,n-at),hiss=along(breath,u),hz=along(pitch,u)*(1+.022*sway(BLOCK)+.03*drift(BLOCK))
    vibrate(cords,size,hz/rate,along(loud,u),hiss)
    for(let k=0;k<tract.length;k++){
      const f=tract[k]
      // A shout tightens the throat, and the upper resonances carry further.
      tune(f,f.moves?along(f.moves,u)*throat*(k?1:1+.12*effort):f.hz,f.wide*(1+.5*hiss)*(k>1?1.15-.55*effort:1),rate)
      resonate(f,size)
    }
    for(let i=0;i<size;i++)out[start+at+i]+=air[i]*level
  }
}
// Air through an open mouth, without the folds.
export function gasp(out,start,rate,{length,mouth='s',throat=1,level=1,bright=1}){
  utter(out,start,rate,{length,pitch:[[0,100]],mouth:[[0,mouth],[1,'u']],loud:[[0,0],[.3,1],[.6,.8],[1,0]],
    breath:[[0,1.5*bright]],effort:0,rough:0,throat,folds:0,level:level*1.1})
}

const at=(t,rate)=>Math.floor(t*rate)
// Someone who is hurt, not someone who acts it: short, low, and falling, with
// the breath in front of it or after it.
const hurt=[
  // A man lets the air go with a groan.
  {throat:1,length:1.05,effort:.3,rough:.3,pitch:[[0,118],[.18,134],[.55,108],[1,84]],mouth:[[0,'s'],[.25,'u'],[.7,'o'],[1,'m']],
    loud:[[0,0],[.07,.9],[.3,1],[.7,.5],[1,0]],breath:[[0,.12],[.5,.2],[1,.8]]},
  // A strained one behind closed teeth.
  {throat:1.02,length:.72,effort:.55,rough:.45,pitch:[[0,146],[.2,168],[.6,150],[1,112]],mouth:[[0,'m'],[.18,'s'],[.6,'u'],[1,'m']],
    loud:[[0,0],[.05,1],[.4,.8],[.8,.55],[1,0]],breath:[[0,.1],[.6,.18],[1,.55]]},
  // A woman, higher and more breath.
  {throat:1.17,length:.95,effort:.28,rough:.2,pitch:[[0,208],[.22,236],[.6,196],[1,164]],mouth:[[0,'s'],[.3,'a'],[.75,'u'],[1,'s']],
    loud:[[0,0],[.1,.85],[.35,1],[.75,.45],[1,0]],breath:[[0,.25],[.5,.3],[1,1]]},
  // A long one through closed lips.
  {throat:.97,length:1.25,effort:.2,rough:.35,pitch:[[0,104],[.3,117],[.7,101],[1,88]],mouth:[[0,'m'],[.35,'o'],[.6,'m'],[1,'m']],
    loud:[[0,0],[.12,.8],[.45,1],[.8,.6],[1,0]],breath:[[0,.08],[.6,.12],[1,.4]]}
]
// Raised voices at some distance. Fright pushes the pitch up and opens the
// mouth, and the note falls off at the end.
const raised=[
  // "Hey!"
  {throat:1,length:.46,effort:.85,rough:.12,pitch:[[0,212],[.25,292],[.7,268],[1,196]],mouth:[[0,'e'],[.45,'e'],[1,'i']],
    loud:[[0,.1],[.14,1],[.6,.85],[1,0]],breath:[[0,1.4],[.16,.12],[1,.2]]},
  // "No!"
  {throat:1.16,length:.6,effort:.85,rough:.15,pitch:[[0,300],[.3,430],[.65,390],[1,270]],mouth:[[0,'m'],[.16,'o'],[.6,'o'],[1,'w']],
    loud:[[0,.25],[.14,.5],[.24,1],[.65,.8],[1,0]],breath:[[0,.05],[.5,.1],[1,.3]]},
  // A frightened "ah".
  {throat:1.19,length:.78,effort:1,rough:.32,pitch:[[0,420],[.18,640],[.6,600],[1,430]],mouth:[[0,'a'],[.7,'a'],[1,'u']],
    loud:[[0,0],[.06,1],[.65,.9],[1,0]],breath:[[0,.4],[.15,.1],[1,.3]]},
  // A man shouts across the street.
  {throat:.98,length:.66,effort:.95,rough:.25,pitch:[[0,226],[.2,322],[.65,300],[1,214]],mouth:[[0,'a'],[.6,'a'],[1,'o']],
    loud:[[0,0],[.06,1],[.6,.9],[1,0]],breath:[[0,.35],[.12,.08],[1,.25]]},
  // A short scream. The folds beat against each other, which makes it rough.
  {throat:1.21,length:.92,effort:1,rough:.6,pitch:[[0,560],[.16,930],[.55,880],[1,560]],mouth:[[0,'a'],[1,'a']],
    loud:[[0,0],[.08,1],[.6,.85],[1,0]],breath:[[0,.3],[.2,.14],[1,.4]]}
]
const vary=(voice,k)=>({...voice,length:voice.length*rand(.9,1.14),throat:voice.throat*rand(.97,1.03),pitch:voice.pitch.map(([u,hz])=>[u,hz*k])})

let turn=0
const next=list=>list[turn++%list.length]
export const voices={
  groans:{count:4,seconds:1.75,rate:MID,late:true,paint(out,rate){
    const voice=vary(next(hurt),rand(.93,1.08)),lead=rand(0,1)<.5
    // A sharp breath in goes ahead of some.
    if(lead)gasp(out,0,rate,{length:.26,throat:voice.throat,level:.5,bright:1.2})
    utter(out,at(lead?.3:.01,rate),rate,voice)
    if(!lead)gasp(out,at(voice.length+.08,rate),rate,{length:.42,throat:voice.throat,level:.42})
    finish(out,rate,.95,.05)
  }},
  calls:{count:5,seconds:1.05,rate:MID,late:true,paint(out,rate){
    utter(out,at(.01,rate),rate,vary(next(raised),rand(.94,1.07)))
    finish(out,rate,.95,.05)
  }},
  // Several people at once, some way off. They do not start together.
  cries:{count:3,seconds:1.8,rate:MID,paint(out,rate){
    const first=Math.floor(rand(0,raised.length))
    for(let n=0;n<3;n++){
      const voice=vary(raised[(first+n*2)%raised.length],rand(.86,1.12))
      utter(out,at(n*.27+rand(.01,.2),rate),rate,{...voice,level:rand(.35,1)})
    }
    finish(out,rate)
  }},
  // A body meets the ground: the soft weight first, then an arm or a knee,
  // cloth over all of it.
  body:{count:4,seconds:.6,rate:MID,paint(out,rate){
    const land=(t,hz,level)=>{
      const i=at(t,rate)
      ring(out,i,rate,hz,.026,level)
      ring(out,i,rate,hz*1.72,.015,level*.5)
      burst(out,i,rate,360,.022,level*.75)
      burst(out,i,rate,1500,.006,level*.26)
    }
    land(0,rand(62,80),1)
    land(rand(.055,.1),rand(105,150),rand(.35,.6))
    land(rand(.13,.24),rand(120,190),rand(.15,.34))
    const fold=wander(34,rate)
    hiss(out,0,out.length,rate,700,2600,.24,u=>(.6+.4*fold(32))*(Math.exp(-u*8.6)+.5*Math.exp(-(((u-.28)/.083)**2))))
    drive(out,1.6)
    finish(out,rate)
  }},
  // Sheet metal over a hollow. It booms, gives way with a buckle that jumps in,
  // and part of the dent pops out again.
  panel:{count:3,seconds:.62,rate:MID,paint(out,rate){
    const bend=(t,base,level)=>{
      const i=at(t,rate)
      burst(out,i,rate,1100,.012,level*.7)
      burst(out,i,rate,340,.034,level*.6)
      for(const [ratio,decay,part] of [[1,.062,1],[1.62,.05,.62],[2.47,.034,.5],[3.9,.021,.34],[6.3,.012,.2]])
        ring(out,i,rate,base*ratio*rand(.94,1.06),decay*rand(.8,1.2),level*part)
    }
    const base=rand(78,104)
    bend(0,base,1)
    bend(rand(.018,.034),base*rand(1.7,2.1),rand(.4,.6))
    bend(rand(.1,.19),base*rand(2.3,2.9),rand(.12,.26))
    drive(out,1.7)
    finish(out,rate)
  }}
}

// `size` of a fall is the speed in metres a second.
export const folk={
  bodyFall:{gate:.11,sources:2,most:3,fade:.14,send:.2,loud:speed=>limit(.1+.055*speed,.14,.85),play(s){
    const hard=limit(.1+.055*s.size,.14,.85)
    s.take('body',{level:hard,rate:limit(1.22-.035*s.size,.74,1.2)})
    if(s.size>7)s.take('slam',{level:.16*hard,rate:1.35})
  }},
  // Somebody meets a car. From ten metres a second the windscreen goes too.
  // It is one glued sheet, so it crunches and hardly rings.
  bonnet:{family:'bodyFall',gate:.11,sources:4,most:3,fade:.17,send:.25,loud:speed=>limit(.22+.05*speed,.28,1),play(s){
    const hard=limit(.22+.05*s.size,.28,1)
    s.take('panel',{level:.8*hard,rate:limit(1.16-.02*s.size,.78,1.1)})
    s.take('body',{level:.5*hard,rate:1.05})
    if(s.size>6)s.take('crumple',{level:.2*hard,rate:1.2})
    if(s.size>10)s.take('shards',{level:.17*hard,rate:.74,at:.03})
  }},
  // Few and far between. Many people may lie hurt, and a street full of
  // groans would sound like a farce. `size` is the strength that is left.
  groan:{gate:2.6,sources:1,most:2,fade:.5,send:.25,loud:size=>.16*limit(size,.4,1),play(s){
    const left=limit(s.size,.4,1)
    s.take('groans',{level:.21*left,rate:(.88+.12*left)*random(.96,1.04)})
  }},
  // `size` is how many people take fright. One of them calls out, a crowd is
  // heard as a crowd.
  panic:{gate:1.55,sources:2,fade:.8,send:.5,loud:()=>.2,play(s){
    if(s.size<4)s.take('calls',{level:.21,rate:random(.95,1.05)})
    else s.take('cries',{level:.24,rate:random(.95,1.05)})
  }}
}
