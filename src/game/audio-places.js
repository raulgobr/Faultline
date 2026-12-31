import {TAU,limit,random} from './audio-space.js'
import {MID,LOW,rand,ring,burst,hiss,hum,wander,strike,step,drive,finish} from './audio-paint.js'
import {utter} from './audio-people.js'

// What the districts sound like when nothing happens: insects, gulls, people at
// a market, a fairground, steam and machines. audio-ambience.js decides when
// and where they are heard.

const PURE=[[1,1]]
// The organ of the merry-go-round plays a waltz of its own: sixteen bars, as
// steps of the scale of C, each bar with its bass and chord. Three beats a bar.
const BEAT=.355,SCALE=[0,2,4,5,7,9,11]
const TUNE=[[4,,2],[4,5,4],[2,,0],[2,,],[3,,1],[3,4,3],[1,,-1],[1,,],
  [4,,2],[4,5,6],[7,,5],[7,,],[8,7,5],[6,4,3],[2,4,1],[0,,]]
const CHORDS=[0,0,0,0,4,4,4,4,0,0,3,3,4,4,4,0]
const note=(degree,octave=5)=>261.63*2**(octave-4+Math.floor(degree/7)+SCALE[(degree%7+7)%7]/12)
export const places={
  // Tree crickets and their neighbours. Each one draws its wings together three
  // or four times, rests, and keeps its own time and pitch.
  crickets:{seconds:5,rate:MID,paint(out,rate){
    const span=out.length/rate
    for(let i=0;i<8;i++){
      const hz=rand(3750,4750),pace=rand(.36,.62),level=rand(.12,1)**1.5,strokes=rand(0,1)<.5?3:4
      for(let t=rand(0,pace);t<span;t+=pace*rand(.96,1.05))for(let k=0;k<strokes;k++){
        hum(out,step(t+k*.031,rate),step(.0185,rate),rate,u=>hz*(1.012-.03*u),u=>level*Math.sin(Math.PI*limit(u,0,1))**.8,[[1,.8],[2,.12]])
      }
    }
    // One that never stops for breath, further off.
    hum(out,0,out.length,rate,()=>5350,u=>.09*(.5+.5*Math.sin(TAU*46*u*span)),PURE)
  }},
  // A herring gull. The syrinx is a reed with strong overtones, and the pitch
  // breaks upwards before it falls.
  gull:{count:4,seconds:2.4,rate:MID,paint(out,rate){
    const top=rand(1180,1420),long=rand(0,1)<.5
    const cry=(t,length,peak,level)=>{
      const shake=wander(70,rate)
      hum(out,step(t,rate),step(length,rate),rate,u=>peak*(.62+.42*Math.sin(Math.PI*limit(u*1.25+.06,0,1))**.7)*(1+.02*shake(32)),
        u=>level*limit(u/.08,0,1)*limit((1-u)/.3,0,1)*(.82+.3*shake(32)),[[1,.36],[2,.62],[3,.42],[4,.2],[5,.08]])
      hiss(out,step(t,rate),step(length,rate),rate,1800,5600,.12*level,u=>Math.sin(Math.PI*u))
    }
    if(long){
      cry(.02,.62,top,.9)
      for(let i=0,t=.74;i<5&&t<2.1;i++,t+=rand(.2,.25))cry(t,.17,top*(1.04-.03*i),1-.13*i)
    }else for(let i=0,t=.02;i<3;i++,t+=rand(.42,.6))cry(t,rand(.26,.36),top*rand(.9,1.04),rand(.6,1))
    drive(out,1.3)
    finish(out,rate,.95,.05)
  }},
  // Some dozens of people at the stalls. Nobody can be understood. Crates and
  // crockery in between.
  babble:{seconds:7,rate:MID,paint(out,rate){
    const span=out.length/rate,vowels=['a','u','o','e','i','s','w','m']
    const pick=()=>vowels[Math.floor(rand(0,vowels.length-.001))]
    for(let i=0;i<34;i++){
      const woman=i%2===0,base=woman?rand(178,232):rand(92,138),throat=woman?rand(1.12,1.2):rand(.96,1.04),level=rand(.12,1)**1.8
      let t=rand(0,span-.4)
      for(let k=0,n=Math.floor(rand(3,8));k<n&&t<span-.3;k++){
        const length=rand(.11,.26),lift=rand(.9,1.22)
        utter(out,step(t,rate),rate,{throat,length,effort:.32,rough:.12,level,pitch:[[0,base*lift],[1,base*lift*rand(.84,1.02)]],
          mouth:[[0,'m'],[.25,pick()],[.7,pick()],[1,'s']],loud:[[0,0],[.18,1],[.7,.7],[1,0]],breath:[[0,.6],[.3,.08],[1,.3]]})
        t+=length*rand(.85,1.25)
      }
    }
    for(let i=0;i<20;i++){
      const at=step(rand(0,span),rate),level=rand(.04,.2)
      if(i%3)strike(out,at,rate,[rand(1900,3200),rand(3600,5200)],.02,level)
      else{burst(out,at,rate,900,.012,level*1.6);ring(out,at,rate,rand(180,320),.02,level)}
    }
  }},
  // Wooden pipes, a small drum and a bell, a little out of tune with each other.
  organ:{seconds:TUNE.length*3*BEAT,rate:LOW,turns:true,paint(out,rate){
    const pipe=(t,hz,length,level,partials)=>hum(out,step(t,rate),step(length,rate),rate,u=>hz*(1+.004*Math.sin(TAU*6.2*u*length)),
      u=>level*limit(u*length/.022,0,1)*limit((1-u)*length/.05,0,1),partials)
    const FLUTE=[[1,1],[2,.3],[3,.42],[4,.1],[5,.16]],SOFT=[[1,1],[3,.2]],BASS=[[1,1],[2,.45],[3,.25]]
    for(let bar=0;(bar*3)*BEAT*rate<out.length;bar++){
      const from=bar*3*BEAT,tune=TUNE[bar%TUNE.length],root=CHORDS[bar%CHORDS.length]
      for(let k=0;k<3;k++){
        const degree=tune[k]
        if(degree===undefined)continue
        let beats=1
        while(k+beats<3&&tune[k+beats]===undefined)beats++
        pipe(from+k*BEAT,note(degree)*1.002,beats*BEAT*.94,.5,FLUTE)
        pipe(from+k*BEAT,note(degree+7)*.9985,beats*BEAT*.9,.13,SOFT)
      }
      pipe(from,note(root,3),BEAT*.9,.55,BASS)
      for(const k of [1,2]){
        for(const third of [0,2,4])pipe(from+k*BEAT,note(root+third,4)*.999,BEAT*.55,.14,SOFT)
        burst(out,step(from+k*BEAT,rate),rate,3600,.02,.11)
      }
      burst(out,step(from,rate),rate,240,.05,.3)
      if(bar%4===3)ring(out,step(from+2*BEAT,rate),rate,2093,.16,.16)
    }
  }},
  // The chain that hauls the cars up, and the dog that keeps them from rolling
  // back. Painted for seven teeth a second.
  ratchet:{seconds:2,rate:MID,exact:true,paint(out,rate){
    for(let i=0;i<14;i++){
      const at=step(i/7+.01,rate),level=i%2?.86:1
      burst(out,at,rate,4200,.0024,level*.7)
      strike(out,at,rate,[430,760,1240,2100,3300],.022,level*.6)
      ring(out,at,rate,118,.026,level*.7)
      burst(out,at+step(.019,rate),rate,2600,.002,level*.3)
    }
    let low=0
    for(let i=0;i<out.length;i++){low+=(rand(-1,1)-low)*.09;out[i]+=low*.22*(1+.4*Math.sin(TAU*28*i/rate))}
    drive(out,1.3)
  }},
  // Three soft tones before somebody reads out a flight.
  gong:{count:1,seconds:3.2,rate:LOW,paint(out,rate){
    for(const [t,hz] of [[0,698.5],[.52,587.3],[1.04,440]]){
      const at=step(t,rate)
      for(const [ratio,decay,level] of [[1,.62,1],[2.002,.4,.3],[3.01,.24,.16],[4.2,.1,.07]])ring(out,at,rate,hz*ratio,decay,level)
    }
    finish(out,rate,.95,.2)
  }}
}

const far={gate:1,sources:2,most:2,fade:1.2,weight:.9,send:.5}
export const residents={
  gull:{...far,gate:.35,sources:1,most:3,send:.25,loud:()=>.34,play(s){s.take('gull',{level:.34,rate:random(.9,1.1)})}},
  // A container meets the one below it.
  container:{...far,sources:3,deep:true,send:.7,loud:()=>.8,play(s){
    s.take('slab',{level:.75,rate:random(.7,.85)})
    s.take('girder',{level:.32,rate:random(.9,1.1),at:.01})
    s.take('knock',{level:.3,rate:.7,at:random(.2,.4)})
  }},
  steam:{...far,sources:1,loud:()=>.4,play(s){s.sweep('air',2600,3600,.3,random(1.2,2.6),0,.12,.45,.6)}},
  boarding:{...far,gate:6,sources:1,send:.9,loud:()=>.3,play(s){s.take('gong',{level:.28})}},
  // Cars and wheels of the fair, and whoever screams on the way down for fun.
  thrill:{...far,gate:2,sources:1,send:.4,loud:()=>.3,play(s){s.take('cries',{level:.24,rate:random(1.05,1.16)})}}
}
