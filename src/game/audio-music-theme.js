// The material of the score. Everything grows out of one theme in D minor, from
// the lonely notes of a quiet city to the brass of the seventh star. Pitches
// are semitones above the tonic, places and lengths are sixteenths of a bar.

// The band plays at a rate of its own. Nothing in this score reaches beyond 15
// kHz, and a bar has a whole number of samples.
const TEMPO=112.5
export const STEPS=16,RATE=30000
export const BAR=240/TEMPO,BEAT=BAR/4,STEP=BAR/STEPS
// D2, 73 Hz. The bass goes no lower than the C below it. What lies deeper
// belongs to the explosions.
export const TONIC=38
export const deep=n=>TONIC-2+((n+2)%12+12)%12

// A generator of its own. The thread that plays the music loads nothing else.
export function chance(seed){
  let a=seed>>>0
  const next=()=>{
    a=a+0x6d2b79f5|0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
  return Object.assign(next,{
    odds:p=>next()<p,
    span:(lo,hi)=>lo+(hi-lo)*next(),
    pick:list=>list[Math.floor(next()*list.length)]
  })
}

// Long and short in pairs, then the way back down by steps. The second line
// climbs higher and breaks off over a chord with no home.
export const theme=[
  {chord:'i',line:[[0,12,0],[12,4,3]]},
  {chord:'V-',bass:1,line:[[0,12,1],[12,4,6]]},
  {chord:'II',bass:5,line:[[0,8,5],[8,4,3],[12,4,1]]},
  {chord:'i',line:[[0,14,0]]},
  {chord:'i',bass:3,line:[[0,12,0],[12,4,3]]},
  {chord:'II',line:[[0,12,1],[12,4,8]]},
  {chord:'o',bass:7,line:[[0,6,7],[6,6,4],[12,2,3],[14,2,1]]},
  {chord:'i',line:[[0,15,0]]}
]
// The scale of the lonely notes, and how far from one of them to the next.
const scale=[0,1,3,5,7,8,10]
const leaps=[1,1,-1,-1,-1,-2,-2,2,2,3,-3,4]
const breaths=[[0],[0],[0,6],[0,10],[0,5,10],[0,3,9],[0,7,12],[0,4,6],[0,2,8],[0,8,11,14]]
// Pieces of the theme, as somebody would remember them from far away.
const memories=[[[0,0],[6,3]],[[0,1],[6,6]],[[0,5],[5,3],[10,1]],[[0,3],[5,1],[12,0]],[[0,7],[6,4],[12,3]]]
const along=(n,by)=>{
  const at=scale.findLastIndex(a=>a<=((n%12)+12)%12)+by
  return Math.floor(n/12)*12+Math.floor(at/7)*12+scale[((at%7)+7)%7]
}
// A few notes for a single voice. They end on a note of the chord.
export function murmur(dice,chord){
  if(dice.odds(.22))return dice.pick(memories)
  let n=dice.pick(chord.tones)
  const line=dice.pick(breaths).map((at,k)=>[at,k?n=along(n,dice.pick(leaps)):n]),last=line.at(-1)
  while(!chord.tones.includes(((last[1]%12)+12)%12))last[1]--
  return line
}
// Ways to state a line of the theme again without repeating it: as it is, with
// the long note struck three times, with a turn around it, or hurried.
export const dresses=[
  line=>line,
  line=>line.flatMap(([at,length,n])=>length<8?[[at,length,n]]:[[at,length-4,n],[at+length-4,2,n],[at+length-2,2,n]]),
  line=>line.flatMap(([at,length,n])=>length<8?[[at,length,n]]:[[at,length-3,n],[at+length-3,1,along(n,1)],[at+length-2,2,n]]),
  line=>line.length===2?[[0,10,line[0][2]],[10,6,line[1][2]]]:line
]

export const chords={
  i:{root:0,tones:[0,3,7]},
  II:{root:1,tones:[1,5,8]},
  III:{root:3,tones:[3,7,10]},
  iii:{root:3,tones:[3,6,10]},
  iv:{root:5,tones:[5,8,0]},
  'V-':{root:6,tones:[6,10,1]},
  v:{root:7,tones:[7,10,2]},
  VI:{root:8,tones:[8,0,3]},
  vi:{root:8,tones:[8,11,3]},
  VII:{root:10,tones:[10,2,5]},
  // Four minor thirds. It leads home from anywhere.
  o:{root:11,tones:[7,10,1,4]},
  d:{root:11,tones:[11,2,5,8]}
}
// Where a chord may go, the likelier the more often it is named.
export const moves={
  i:['VI','VI','II','II','iv','iv','vi','III','VII','V-','iii'],
  II:['i','i','i','d','VII','iv','V-'],
  III:['VI','VI','VII','II','iv'],
  iii:['i','i','II','VI'],
  iv:['i','VI','II','d','v','III'],
  'V-':['iv','i','II','II'],
  v:['i','i','VI'],
  VI:['iv','VII','II','v','i','III'],
  vi:['i','i','v','II'],
  VII:['i','VI','III','II'],
  o:['i'],d:['i']
}
// The last bar of a section wants to go on.
export const turns=['II','II','d','v','VII','o','iv']

// How sixteen steps fall into groups. The first step of each group is loud.
export const groups=[[3,3,2,3,3,2],[3,3,3,3,2,2],[3,3,4,3,3],[2,3,3,2,3,3],[4,3,3,3,3],[3,5,3,5],[3,3,2,4,4],[6,4,3,3]]
export const starts=group=>group.map((_,i)=>group.slice(0,i).reduce((a,b)=>a+b,0))

const beats=text=>[...text.replace(/ /g,'')].flatMap((c,i)=>c==='.'?[]:[[i,c==='x'?1:c==='o'?.62:.36]])
const grooves=list=>list.map(beats)
// Strokes by star: x is loud, o is softer and a dash is hardly there.
export const drums={
  low:[null,null,
    grooves(['x... .... ..o. ....','x... ..o. .... ....','x... .... .... o...','x..o .... .... ....']),
    grooves(['x... ..o. ..x. ....','x..o .... x... ..o.','x... ..x. .... o.-.','x..x .... ..x. ....']),
    grooves(['x..x ..x. x..x ..o.','x..o ..x. ..x. x...','x... x.o. ..x. ..x.','x..x ..x. ..o. x.o.']),
    grooves(['x.o. x..o x.o. x...','x..x x..x x..x x.o.','x... x.x. x... x..x','x.x. ..x. x..x ..x.']),
    grooves(['x.ox x.o. x.ox x.o.','x..x x.x. x..x x.xo','x.x. x.ox x.x. x.xx','xo.x ..x. xo.x x.x.']),
    grooves(['x... .... x... ..oo','x... ..o. x... ....','x... .... x... .o.o','x..o .... x... ..x.'])],
  snare:[null,null,null,
    grooves(['.... o--- .... o-.-','.... --.- o... --o-','...- o..- ..-. o.--']),
    grooves(['.... x... .... x..-','.... x..- ..-. x...','.... x.-. -..o x...']),
    grooves(['.... x..- .-.. x..-','.... x... .... x.oo','.... x.-- ..-. x.o.']),
    grooves(['.... x.-. .-.- x.oo','..-. x..- ..o. x.-o','.... x.oo -.-. x.xo']),
    grooves(['.... .... x... ....','.... .... x... ..--','.... ...- x... ....'])],
  toms:[null,null,
    grooves(['.... .... .... ..o.','.... .o.. .... ....','.... .... .... ....']),
    grooves(['..o. .... .o.. o...','.... o.o. .... .oo.','.o.. ..o. .... o.o.']),
    grooves(['.oo. .o.. .oo. ....','..o. .oo. .... .oo.','.o.o .... .o.o ..o.']),
    grooves(['.oo. .oo. .oo. .oox','..oo ..oo ..oo .xox','o.oo .oo. o.oo oo.o']),
    grooves(['ooxo oxoo ooxo xoox','oxoo xooo oxoo xoxx','xoox ooxo oxoo xxox']),
    grooves(['--o- --o- --o- -oox','-o-- -o-- -o-- o-ox','---o ---o ---o oxox'])],
  metal:[grooves(['.... .... .... ....']),grooves(['.... .... .... ..-.','.... .... .... ....']),
    grooves(['.... .... x... ....','.... .... x... ...-','.... o... .... x...']),
    grooves(['.... .... x... ..o.','.... x... .... x...','..-. .... x..- ....']),
    grooves(['.... .... x... ....','..o. .... ..x. ....','.... ..x. .... ....']),
    grooves(['..x. ..o. ..x. ..o.','...x ...o ...x ....','x... .... ..x. ..x.']),
    grooves(['..x. ..x. ..x. .xx.','x..x ..x. ..x. x...','..xo ..x. ..xo ..x.']),
    grooves(['x... .... x... ....','x... .... x... ...o','x... .... x... .x..'])],
  ticks:[null,
    grooves(['..-. ..-. ..-. ..-.','..-. .... ..-. ...-','..-. ..-. ...- ..-.']),
    grooves(['o.-. o.-. o.-. o.--','-.o. -.o. -.o. -oo.','..o- ..o. ..o- ..o.']),
    grooves(['o-o- o-o- o-o- o--o','--o- --o- --o- -oo-','o--o --o- o--o --o-']),
    grooves(['o-o- o-o- o-o- o-o-','o--o --o- o--o --o-','-.o- -.o- -.o- -.oo']),
    grooves(['x-o- x-o- x-o- x-oo','o-x- o-x- o-x- o-x-','x--x --x- x--x --x-']),
    grooves(['x-ox x-ox x-ox xoxo','xoxo xoxo xoxo xoxx','x-xo x-xo x-xo xxox']),
    grooves(['..o. ..o. ..o. ..o.','o... o... o... o.o.','..o. ..o. ..o- -.o.'])]
}
// The pulse of the first star, and the bass of the fourth.
export const pulses=grooves(['x..o ..x. .o.. x.o.','x.o. .x.. o.x. ..o.','x..x ..o. x..o ..o.','o.x. o..x .o.x ..o.','x.oo ..x. oo.. x.o.','x... o.x. ..o. x..o'])
export const rides=grooves(['x-o- o-x- o-o- x-o-','x-ox -ox- x-ox -ox-','x.oo x.oo x.oo x.xo','xo-x o-xo xo-x oxo-','x--x --x- x--x --xo'])
export const riffs=[null,null,null,
  grooves(['x... .... ..o. ....','x... ..o. .... ....']),
  grooves(['x..x ..x. x..x ..x.','x.x. ..x. x.x. ..x.','x..o x.o. ..x. x.o.','x.o. x..x ..x. x...']),
  grooves(['x.ox x.ox x.ox x.oo','x.xo ..x. x.xo ..xo','x..x x..x x..x x.x.','xo.x o.x. xo.x o.xo']),
  grooves(['xoxo x.xo xoxo x.xx','x.xx .xx. x.xx .xxo','xoox ooxo xoox ooxx','xo.x xo.x xo.x xoxo']),
  grooves(['x... .... x... ....','x... ..x. x... ....','x..x .... x... ..x.'])]
// Where the brass falls in, with the length of each blow.
export const blows=[
  [[0,3],[3,3],[6,6]],[[0,5],[6,2],[8,6]],[[0,10]],[[0,2],[3,2],[6,8]],[[4,3],[7,3],[10,5]],[[0,3],[6,3],[12,3]],
  [[0,2],[10,2],[12,4]],[[2,3],[8,7]],[[0,14]],[[0,2],[2,2],[6,2],[8,2],[12,3]]
]

// How far each player is in at each star, from none to the machine.
export const seats={
  drone:   [1,1,.9,.8,.8,.7,.7,.9],
  bells:   [1,.55,.25,0,0,0,0,0],
  far:     [.8,.5,.3,0,0,0,0,0],
  pulse:   [0,1,.95,.8,.55,.45,.45,0],
  ticks:   [0,.55,.8,.85,.75,.85,.95,.6],
  low:     [0,0,.85,.95,1,1,1.05,1.25],
  snare:   [0,0,0,.55,.75,.95,1,1.05],
  toms:    [0,0,.6,.75,.7,.9,1,.85],
  metal:   [0,.4,.75,.85,.75,.8,.85,1],
  bass:    [0,0,0,.6,1,1,1,1.05],
  strings: [0,0,0,.35,1,.9,1,.7],
  pads:    [.42,.42,.42,.6,1,.8,.85,.8],
  brass:   [0,0,0,0,.45,1,1,.8],
  lead:    [0,0,0,0,0,.6,.9,1.1],
  choir:   [0,0,0,0,0,.25,.6,1],
  tension: [.12,.25,.35,.3,.2,0,0,0]
}
