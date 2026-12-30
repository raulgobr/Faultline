// Scenes with jets and missiles, and what physics says they must sound like.
// The expected numbers come from the textbook formula for a straight flight,
// not from the mixer, so a render can be checked against them.
const SOUND=343
const once=(at,action)=>({at,action})
const east={x:0,y:-Math.SQRT1_2,z:0,w:Math.SQRT1_2},west={x:0,y:Math.SQRT1_2,z:0,w:Math.SQRT1_2}
const round=(x,n=2)=>+x.toFixed(n)

// A level flight along x, closest to the ear at time `at`, `up` metres above
// it and `side` metres to the north. Like in the game it comes in with little
// thrust and lights the burner once it is past.
const light=(t,at)=>t<at?.3:1-.7*Math.exp(-2.2*(t-at))
export function course({eye,speed=160,at=7,up=60,side=0}){
  const x=t=>eye[0]+(t-at)*speed
  return {speed,at,miss:Math.hypot(up,side),where:t=>[x(t),eye[1]+up,eye[2]-side],
    jet:t=>({kind:'fighter',hp:100,maxHp:100,burner:light(t,at),p:[x(t),eye[1]+up,eye[2]-side],v:{x:speed,y:0,z:0},q:speed>0?east:west})}
}
// What a listener at rest hears at time t: when it left the source, how far
// away that was, and the factor by which every frequency is shifted.
export function theory({speed,at,miss},t){
  const v=Math.abs(speed),along=(t-at)*v
  // (along-v*s)^2+miss^2=(SOUND*s)^2 for a sound that travels s seconds.
  const a=SOUND**2-v*v,b=along*v,c=-(along**2+miss**2)
  const s=(-b+Math.sqrt(b*b-a*c))/a,x=along-v*s
  return {lag:s,distance:SOUND*s,rate:1/(1+v*x/Math.hypot(x,miss)/SOUND)}
}
// Pitch of the turbine before and after a pass, against theory.
function shift(m,flight,hz,[before,after]){
  const read=t=>{
    const {rate}=theory(flight,t),heard=m.pitch(t-.15,t+.15,[hz*rate*.8,hz*rate*1.25])
    return {heard,rate}
  }
  const a=read(before),b=read(after)
  return {before:round(a.heard,0),beforeTheory:round(hz*a.rate,0),after:round(b.heard,0),afterTheory:round(hz*b.rate,0),
    ratio:round(a.heard/b.heard,3),ratioTheory:round(a.rate/b.rate,3)}
}
const loudest=(m,from,to)=>{
  let top=from,level=-Infinity
  for(let t=from;t<to;t+=.02){const l=m.loud(t-.05,t+.05);if(l>level){level=l;top=t}}
  return {at:round(top),level:round(level,1)}
}

// High over the city, clear of every wall, for numbers that nothing disturbs.
const aloft=[3,330,96],corner=[0,1.8,20],north=[0,0,-1]
const flyby=(miss,extra={})=>{
  const flight=course({eye:aloft,up:0,side:miss,...extra}),{at}=flight
  return {seconds:at+7,eye:aloft,look:north,event:.3,
    units:t=>[flight.jet(t)],
    script:[once(at,g=>g.play('jetPass',flight.where(at),miss))],
    probe:(m,{whine})=>({
      // Metres to the picture of the jet, and how loud the city is with it.
      approach:Object.fromEntries([1000,600,300,150].filter(d=>d>miss).map(d=>{
        const t=at-Math.sqrt(d*d-miss*miss)/flight.speed
        return [d,m.loud(t-.2,t+.2)]})),
      leaving:Object.fromEntries([150,300,600,1000].filter(d=>d>miss).map(d=>{
        const t=at+Math.sqrt(d*d-miss*miss)/flight.speed
        return [d,m.loud(t-.2,t+.2)]})),
      loudest:loudest(m,at-1,at+3),picture:at,arrives:round(at+miss/SOUND),
      pitch:whine&&shift(m,flight,whine,[at-2,at+3.4])})}
}
// Leaves the rail 400 m out at 160 m/s, lights its motor after a moment, gains
// 88 m/s every second up to 250 and misses the ear by five metres.
const START=1,RAIL=400,FIRST=160,GAIN=88,TOP=250,DROP=.17,BURN=2.5
export function shot(eye,{start=START,rail=RAIL,miss=5,dir=1}={}){
  const steps=[]
  for(let s=0,x=-rail,v=FIRST;s<4;s+=.0005){
    steps.push([x,v])
    if(s>=DROP)v=s<DROP+BURN?Math.min(TOP,v+GAIN*.0005):v-12*.0005
    x+=v*.0005
  }
  const run=s=>steps[Math.min(steps.length-1,Math.max(0,Math.round(s/.0005)))]
  return {start,missile:t=>{
    const s=t-start
    if(s<0||s>3.6)return null
    const [along,speed]=run(s)
    return {p:[eye[0]+along*dir,eye[1]+1,eye[2]-miss],v:{x:speed*dir,y:0,z:0},q:dir>0?east:west,age:s,burning:s>DROP&&s<DROP+BURN,homing:along<0}
  },
  // Doppler factor and delay for the ear at time t, by stepping through the
  // flight instead of solving it.
  heard(t){
    let s=0
    for(;s<3.6;s+=.0005){
      const [along]=run(s)
      if(start+s+Math.hypot(along,miss,1)/SOUND>=t)break
    }
    const [along,speed]=run(s),d=Math.hypot(along,miss,1)
    return {distance:d,rate:1/(1+speed*along/d/SOUND)}
  },
  passes:start+steps.findIndex(([x])=>x>=0)*.0005}
}
const attack=shot(aloft)
const launch=g=>g.play('missileLaunch',[aloft[0]-RAIL,aloft[1]+1,aloft[2]-5],1)

// The interval shrinks from half a second to a tenth, as the lead sends it.
export function beeps(from,to){
  const list=[]
  for(let t=from;t<to;){
    const close=(t-from)/(to-from)
    list.push({t,close})
    t+=.5-.4*close
  }
  return list
}
const warnings=beeps(4,9.5)
export const warn=warnings.map(({t,close})=>once(t,g=>g.play('missileWarning',[0,0,0],close)))
// How far each beep stands out of the noise in the third octaves on both sides
// of its pitch, in dB. The nearest edges are left out, because a short tone
// smears that far.
export const standout=(m,hz)=>{
  const gaps=warnings.map(({t,close})=>{
    const f=hz(close),at=band=>m.band(t+.004,t+.062,band)
    return at([f*.89,f*1.12])-Math.max(at([f*.68,f*.86]),at([f*1.16,f*1.42]))
  }).sort((a,b)=>a-b)
  return {beeps:gaps.length,median:round(gaps[gaps.length>>1],1),weakest:round(gaps[0],1),
    loudness:round(m.loud(8.6,9.4),1),before:round(m.loud(3,3.9),1)}
}

export const flights={
  'jet-60':flyby(60),
  'jet-150':flyby(150),
  'jet-300':flyby(300),
  // The usual run on somebody in a street, where towers cover most of the way.
  'jet-street':{...(()=>{
    const flight=course({eye:corner,up:95,side:26})
    return {units:t=>[flight.jet(t)],script:[once(7,g=>g.play('jetPass',flight.where(7),flight.miss))],probe:m=>({
      approach:Object.fromEntries([1000,600,300,150].map(d=>[d,m.loud(7-d/160-.2,7-d/160+.2)])),loudest:loudest(m,6.5,9)})}
  })(),seconds:14,eye:corner,look:north,event:.3},
  // It comes in, is hit two seconds before the pass and never gets there.
  'jet-shot':{seconds:12,eye:aloft,look:north,event:.3,units:t=>{
    const s=Math.max(0,t-4),p=[aloft[0]-500+t*90,aloft[1]+70-6*s*s,aloft[2]-90]
    return [{kind:'fighter',hp:t<4?100:20,maxHp:100,burner:t<4?.6:0,failing:t>=4,p,v:{x:90,y:-12*s,z:0},q:east}]
  }},
  'missile-pass':{seconds:7,eye:aloft,look:north,event:START,missiles:t=>[attack.missile(t)],script:[once(START,launch)],
    probe:(m,{whistle})=>{
      const passes=attack.passes,sample=t=>{
        const {rate,distance}=attack.heard(t),f=whistle*rate
        return {t:round(t-START),metres:Math.round(distance),hz:whistle&&round(m.pitch(t-.05,t+.05,[f*.8,f*1.25]),0),theory:round(f,0)}
      }
      return {launchDelay:m.delay,launchTheory:round(RAIL/SOUND+DROP),pictureOfPass:round(passes-START),loudest:loudest(m,passes-.5,passes+1),
        pitch:whistle&&[passes-.45,passes-.3,passes-.15,passes+.35,passes+.7].map(sample)}
    }},
  'warning-alone':{seconds:10.5,eye:corner,look:north,event:4,script:warn,probe:(m,{beep})=>standout(m,beep)}
}
