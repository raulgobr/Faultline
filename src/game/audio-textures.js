import {TAU,limit} from './audio-space.js'

// Every sound starts from the buffers painted here when the player first
// unlocks audio. The game ships no recordings. One-shots carry their own
// decay, so slowing one down stretches it exactly like a slowed tape.
// Dull textures use a lower sample rate, which costs a fraction of the time.
const HI=44100,MID=22050,LOW=11025
// Seconds of reverberation in a dense street.
const REPLY=1.5
// Pitch of a jet's turbine when it stands still, in hertz.
export const WHINE=1480

let state=1
const white=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state*4.656612873e-10}
const rand=(lo,hi)=>lo+(hi-lo)*(white()*.5+.5)
const pole=(hz,rate)=>1-Math.exp(-TAU*Math.min(hz,rate*.45)/rate)

// Damped partial by recurrence, with no trigonometry inside the loop.
function ring(out,at,rate,hz,decay,level){
  const w=TAU*hz/rate
  if(w>2.8)return
  const r=Math.exp(-1/(decay*rate)),a=2*r*Math.cos(w),b=-r*r
  const end=Math.min(out.length,at+Math.ceil(decay*rate*6.5))
  let before=0,now=level*r*Math.sin(w)
  for(let i=at+1;i<end;i++){
    out[i]+=now
    const next=a*now+b*before
    before=now;now=next
  }
}
// Noise through two poles. Level is independent of the bandwidth.
function burst(out,at,rate,hz,decay,level){
  const k=pole(hz,rate),fall=Math.exp(-1/(decay*rate)),end=Math.min(out.length,at+Math.ceil(decay*rate*6.5))
  let a=0,b=0,amp=level*1.9/Math.sqrt(k/(2-k))
  for(let i=at;i<end;i++){
    a+=(white()-a)*k;b+=(a-b)*k
    out[i]+=b*amp
    amp*=fall
  }
}
// Friedlander wave. A shock front jumps to full pressure at once, falls
// through zero and leaves a longer, shallow suction phase behind it.
function shock(out,at,rate,positive,level){
  const n=positive*rate,end=Math.min(out.length,at+Math.ceil(n*7))
  for(let i=at;i<end;i++){const x=(i-at)/n;out[i]+=level*(1-x)*Math.exp(-x)}
}
// Slow random movement between -1 and 1 for turbulence and creaks.
function wander(hz,rate){
  let from=white(),to=white(),phase=0
  return samples=>{
    phase+=samples*hz/rate
    while(phase>=1){phase-=1;from=to;to=white()}
    return from+(to-from)*(phase*phase*(3-2*phase))
  }
}
// A chunk of masonry. A pebble ticks, a boulder thuds.
function stone(out,at,rate,size,level){
  const hz=rand(1,1.55)*(2050-1790*Math.sqrt(size)),decay=.0035+.026*size
  burst(out,at,rate,hz*3,.0011+.006*size,level*.55)
  for(const [ratio,share] of [[1,1],[1.71,.62],[2.63,.4],[3.94,.2]]){
    ring(out,at,rate,hz*ratio*rand(.95,1.05),decay/Math.sqrt(ratio),level*share*rand(.35,.75))
  }
}
function drive(out,amount){
  for(let i=0;i<out.length;i++)out[i]=Math.tanh(out[i]*amount)
}
// Remove what speakers cannot play, close the tail and set the peak.
function finish(out,rate,peak=.95,fade=.14){
  const k=pole(26,rate),tail=Math.floor(out.length*fade)
  let slow=0,top=1e-6
  for(let i=0;i<out.length;i++){
    slow+=(out[i]-slow)*k
    const left=out.length-1-i
    out[i]=(out[i]-slow)*(left<tail?left/tail:1)
    top=Math.max(top,Math.abs(out[i]))
  }
  for(let i=0;i<out.length;i++)out[i]*=peak/top
}
// Blend the overhang back over the start, so a loop has no seam to click.
function endless(out,rate,paint,peak=.9){
  const lap=Math.floor(rate*.35),long=new Float32Array(out.length+lap)
  paint(long,rate)
  let top=1e-6
  for(let i=0;i<out.length;i++){
    const x=i/lap
    out[i]=x<1?long[i]*Math.sqrt(x)+long[out.length+i]*Math.sqrt(1-x):long[i]
    top=Math.max(top,Math.abs(out[i]))
  }
  for(let i=0;i<out.length;i++)out[i]*=peak/top
}

export const oneShots={
  // The front itself, heard only from close by. Reflections off the ground
  // and nearby walls smear the first 60 ms.
  crack:{count:3,seconds:.4,rate:HI,paint(out,rate){
    const hit=(at,level,dull)=>{
      const i=Math.floor(at*rate)
      shock(out,i,rate,rand(.0022,.0041),level)
      burst(out,i,rate,dull,rand(.006,.011),level*.62)
      burst(out,i,rate,dull*.45,rand(.024,.042),level*.34)
    }
    hit(0,1,9500)
    for(let i=0,at=.006;i<6;i++,at+=rand(.005,.017))hit(at,rand(.2,.52)*Math.exp(-at*16),rand(1500,5200))
    drive(out,2.1)
    finish(out,rate)
  }},
  // Burning gas expands, then breaks up. The cutoff falls as the ball grows.
  fireball:{count:3,seconds:1.9,rate:HI,paint(out,rate){
    const flutter=wander(rand(19,31),rate),heave=wander(4.6,rate),bright=rand(3300,5200),hold=rand(.13,.2)
    let a=0,b=0,k=0,amp=0
    for(let i=0;i<out.length;i++){
      if(i%32===0){
        const t=i/rate
        k=pole(105+bright*Math.exp(-t/.062)+760*Math.exp(-t/.34),rate)
        amp=Math.min(1,.25+t/.004)*(Math.exp(-t/hold)+.31*Math.exp(-t/.52))*
          (1+.42*flutter(32))*(1+.3*heave(32))*1.9/Math.sqrt(k/(2-k))
      }
      a+=(white()-a)*k;b+=(a-b)*k
      out[i]=b*amp
    }
    drive(out,1.7)
    finish(out,rate)
  }},
  // Pressure against the chest. Turbulence keeps it from ringing like a
  // drum, and saturation adds harmonics that a laptop speaker can reproduce.
  thump:{count:3,seconds:1.25,rate:LOW,paint(out,rate){
    const top=rand(64,92),floor=rand(36,45),rough=wander(38,rate)
    let phase=0
    for(let i=0;i<out.length;i++){
      const t=i/rate
      phase+=TAU*(floor+top*Math.exp(-t/.058)+rough(1)*9)/rate
      out[i]=Math.min(1,t/.0025)*Math.exp(-t/.21)*(.8*Math.sin(phase)+.2)
    }
    burst(out,0,rate,190,.1,.5)
    burst(out,0,rate,92,.24,.62)
    drive(out,2.5)
    finish(out,rate)
  }},
  // The city answers a large blast for seconds. Overlapping arrivals from
  // different blocks roll like thunder and get darker.
  roll:{count:3,seconds:4.4,rate:LOW,paint(out,rate){
    const arrivals=[{at:0,rise:.05,fall:.42,level:1}]
    for(let at=.24;at<3;at+=rand(.19,.56))arrivals.push({at,rise:rand(.03,.12),fall:rand(.16,.5),level:rand(.25,1.1)*Math.exp(-at/1.05)})
    let a=0,b=0,c=0,k=0,amp=0
    for(let i=0;i<out.length;i++){
      if(i%32===0){
        const t=i/rate
        k=pole(74+210*Math.exp(-t/.8),rate)
        amp=0
        for(const p of arrivals)if(t>=p.at)amp+=p.level*Math.min(1,(t-p.at)/p.rise)*Math.exp(-(t-p.at)/p.fall)
        amp*=1.9/Math.sqrt(k/(2-k))
      }
      a+=(white()-a)*k;b+=(a-b)*k;c+=(b-c)*k
      out[i]=(b+c)*amp
    }
    drive(out,1.1)
    finish(out,rate)
  }},
  // Loose masonry comes back down. Small pieces dominate and a few heavy
  // ones stand out, with most arriving around a second after the hit.
  debris:{count:3,seconds:3.7,rate:MID,paint(out,rate){
    const span=out.length/rate
    for(let i=0;i<150;i++){
      const t=.09+(span-.5)*rand(0,1)**1.75,size=rand(0,1)**3.4
      stone(out,Math.floor(t*rate),rate,size,(.07+.75*size)*rand(.4,1)*Math.exp(-t*.42))
    }
    drive(out,1.5)
    finish(out,rate)
  }},
  // Many tonnes of concrete meet the ground and burst.
  slam:{count:3,seconds:1.3,rate:MID,paint(out,rate){
    shock(out,0,rate,rand(.005,.008),.8)
    burst(out,0,rate,1900,.022,.62)
    burst(out,0,rate,430,.105,.7)
    for(const hz of [37,55,81,124])ring(out,0,rate,hz*rand(.9,1.1),rand(.09,.2),.42)
    for(let i=0;i<60;i++){
      const t=-.15*Math.log(rand(.012,1)),size=rand(.05,1)**1.6
      stone(out,Math.floor(t*rate),rate,size,.42*Math.exp(-t/.2)*rand(.3,1))
    }
    drive(out,1.9)
    finish(out,rate)
  }},
  // One brick or a small panel with its bounces.
  knock:{count:6,seconds:.55,rate:MID,paint(out,rate){
    const size=rand(.18,.72)
    for(let at=0,gap=rand(.07,.17),level=1;at<.42&&level>.05;at+=gap,gap*=rand(.55,.78),level*=rand(.3,.52)){
      stone(out,Math.floor(at*rate),rate,size*rand(.85,1.1),level)
    }
    ring(out,0,rate,rand(88,150),.03,.4)
    finish(out,rate)
  }},
  // Columns fail one after another, faster and faster.
  rupture:{count:3,seconds:1.5,rate:MID,paint(out,rate){
    for(let i=0,at=0,gap=rand(.13,.2);i<11&&at<1.15;i++,at+=gap,gap*=rand(.72,.95)){
      const j=Math.floor(at*rate),level=rand(.42,.8)+.045*i
      shock(out,j,rate,rand(.0018,.0036),level)
      burst(out,j,rate,rand(2400,5200),.006,level*.6)
      burst(out,j,rate,rand(380,820),.045,level*.55)
      ring(out,j,rate,rand(64,118),rand(.04,.09),level*.6)
      for(let n=0;n<5;n++)stone(out,j+Math.floor(rand(.004,.09)*rate),rate,rand(.02,.6),level*rand(.1,.32))
    }
    drive(out,1.8)
    finish(out,rate)
  }},
  // Overloaded steel sticks and slips. Each release rings the beam, and
  // its modes bend as the tension moves.
  groan:{count:4,seconds:2.7,rate:MID,paint(out,rate){
    const base=rand(66,108),shares=[.5,.8,1,1,.85,.6,.4],modes=[1,1.47,2.09,2.83,3.72,5.35,7.1].map((ratio,i)=>({
      hz:base*ratio*rand(.97,1.03),decay:.16/(1+i*.36),level:shares[i],a:0,b:0,y:0,z:0}))
    const sway=wander(2.1,rate),grip=wander(7,rate),from=rand(.86,1),to=rand(.92,1.3)
    const humps=Array.from({length:3},(_,i)=>({at:.35+i*.72+rand(-.14,.14),wide:rand(.2,.4),level:rand(.5,1)}))
    let phase=0,slip=30,swell=0
    for(let i=0;i<out.length;i++){
      if(i%48===0){
        const t=i/rate,bend=from+(to-from)*t/2.7+.045*sway(48)
        swell=0
        for(const h of humps)swell+=h.level*Math.exp(-(((t-h.at)/h.wide)**2))
        slip=19+44*swell+11*grip(48)
        for(const m of modes){
          const r=Math.exp(-1/(m.decay*rate))
          m.a=2*r*Math.cos(TAU*m.hz*bend/rate);m.b=-r*r
        }
      }
      phase+=slip/rate
      let push=.016*white()*swell
      if(phase>=1){phase-=1+.35*white();push+=swell*rand(.35,1)}
      let sum=0
      for(const m of modes){
        const y=m.a*m.y+m.b*m.z+push
        m.z=m.y;m.y=y
        sum+=y*m.level
      }
      out[i]=sum
    }
    finish(out,rate,1.6)
    drive(out,1.4)
    finish(out,rate)
  }},
  // Sheet metal folds in several jerks.
  crumple:{count:3,seconds:.95,rate:HI,paint(out,rate){
    const jerks=[0,rand(.05,.09),rand(.13,.22),rand(.27,.42)]
    for(let n=0;n<74;n++){
      const start=jerks[Math.floor(rand(0,3.999))],at=start-.055*Math.log(rand(.05,1)),i=Math.floor(at*rate)
      const level=rand(.12,.6)*Math.exp(-at*2.6)
      ring(out,i,rate,rand(0,1)<.85?rand(310,1700):rand(1700,4600),rand(.008,.055),level*.5)
      burst(out,i,rate,rand(1400,6200),rand(.002,.009),level*.55)
    }
    for(const at of jerks)burst(out,Math.floor(at*rate),rate,520,.03,.6*Math.exp(-at*3))
    drive(out,1.7)
    finish(out,rate)
  }},
  // A pane bursts, then a cascade of fragments. Smaller pieces ring higher
  // and die out faster.
  shards:{count:3,seconds:1.35,rate:HI,paint(out,rate){
    burst(out,0,rate,8800,.013,.34)
    for(let i=0;i<150;i++){
      const at=.004+1.05*rand(0,1)**1.9,hz=rand(1250,7400),decay=rand(.006,.03)*(2400/(hz+900)+.35)
      const level=rand(.06,.26)*Math.exp(-at*1.2),j=Math.floor(at*rate)
      ring(out,j,rate,hz,decay,level)
      ring(out,j,rate,hz*rand(1.36,1.62),decay*.7,level*.5)
    }
    finish(out,rate)
  }},
  // The noise cone behind a jet sweeps over the listener, like canvas torn in
  // two. The highs go with the aircraft and the rumble stays.
  rip:{count:2,seconds:2.2,rate:MID,late:true,paint(out,rate){
    const flap=wander(rand(36,50),rate),top=.1
    let a=0,b=0,k=0,amp=0
    for(let i=0;i<out.length;i++){
      if(i%32===0){
        const age=i/rate-top
        k=pole(430+5600*Math.exp(-Math.max(0,age)/.26),rate)
        amp=(age<0?(1+age/top)**2:.66*Math.exp(-age/.15)+.34*Math.exp(-age/.62))*
          (1+.5*flap(32))*1.9/Math.sqrt(k/(2-k))
      }
      a+=(white()-a)*k;b+=(a-b)*k
      out[i]=b*amp
    }
    for(let i=0;i<210;i++){
      const age=-.24*Math.log(rand(.004,1))
      shock(out,Math.floor((top+age)*rate),rate,rand(.0005,.0018),rand(.3,1)**2*1.5*Math.exp(-age/.4))
    }
    drive(out,1.8)
    finish(out,rate)
  }},
  // A heavy round leaves the muzzle.
  round:{count:4,seconds:.6,rate:HI,paint(out,rate){
    shock(out,0,rate,rand(.0016,.0023),1)
    burst(out,0,rate,8200,rand(.005,.008),.62)
    burst(out,0,rate,1900,rand(.026,.036),.5)
    burst(out,Math.floor(.004*rate),rate,430,rand(.06,.085),.62)
    ring(out,0,rate,rand(66,78),.055,.75)
    burst(out,Math.floor(rand(.05,.07)*rate),rate,900,.075,.13)
    drive(out,2.3)
    finish(out,rate)
  }}
}

export const loops={
  air:{seconds:4,rate:HI,paint(out){for(let i=0;i<out.length;i++)out[i]=white()}},
  bass:{seconds:4,rate:LOW,paint(out,rate){
    const fast=pole(180,rate),slow=pole(34,rate)
    let a=0,b=0
    for(let i=0;i<out.length;i++){
      const x=white()
      a+=(x-a)*fast;b+=(x-b)*slow
      out[i]=limit((a-b)*2.6,-1,1)
    }
  }},
  // Thousands of tonnes in motion. Uneven surges keep it from reading as
  // steady noise.
  roar:{seconds:7,rate:MID,paint(out,rate){
    const surge=wander(3.1,rate),shake=wander(11,rate),k=pole(105,rate),m=pole(620,rate),h=pole(170,rate)
    let a=0,b=0,c=0,d=0,e=0,amp=1,grind=1
    for(let i=0;i<out.length;i++){
      if(i%32===0){
        amp=.5+.55*Math.abs(surge(32))+.2*shake(32)
        grind=amp*amp
      }
      const x=white()
      a+=(x-a)*k;b+=(a-b)*k
      c+=(x-c)*m;d+=(c-d)*m;e+=(d-e)*h
      out[i]=Math.tanh((b*12*amp+(d-e)*4.6*grind)*1.15)
    }
  }},
  // Concrete breaking against concrete, continuously.
  crush:{seconds:6,rate:MID,paint(out,rate){
    const span=out.length/rate
    for(let i=0;i<620;i++){
      const size=rand(0,1)**2.3
      stone(out,Math.floor(rand(0,span)*rate),rate,size,(.12+.8*size)*rand(.3,1))
    }
    for(let i=0;i<26;i++){
      const at=Math.floor(rand(0,span)*rate)
      burst(out,at,rate,rand(260,520),rand(.03,.09),.5)
      ring(out,at,rate,rand(44,96),rand(.06,.14),.5)
    }
    drive(out,1.4)
  }},
  // Sand, grit and small chips running down a pile.
  grit:{seconds:4.5,rate:HI,paint(out,rate){
    const span=out.length/rate
    for(let i=0;i<2100;i++)burst(out,Math.floor(rand(0,span)*rate),rate,rand(2600,9000),rand(.0005,.0026),rand(.05,1)**3*.8)
    let low=0
    const k=pole(2400,rate)
    for(let i=0;i<out.length;i++){const x=white();low+=(x-low)*k;out[i]+=(x-low)*.022}
  }},
  crackle:{seconds:4,rate:HI,paint(out,rate){
    for(let i=0;i<300;i++){
      const at=Math.floor(rand(0,out.length/rate)*rate),level=rand(.05,.8)**1.6
      burst(out,at,rate,rand(1800,6500),rand(.0012,.004),level)
      ring(out,at,rate,rand(560,3000),rand(.002,.006),level*.6)
    }
  }},
  // Exhaust at full thrust. Its pressure waves steepen into small shocks on
  // the way out. The pressure then leaps up far more often than down, and the
  // ear takes that for tearing. Noise alone would only hiss.
  tear:{seconds:5,rate:MID,late:true,paint(out,rate){
    const flap=wander(14,rate),gust=wander(3.4,rate),k=pole(1700,rate),low=pole(210,rate)
    let a=0,b=0,c=0,amp=1
    for(let i=0;i<out.length;i++){
      if(i%32===0)amp=.6+.27*flap(32)+.18*gust(32)
      a+=(white()-a)*k;b+=(a-b)*k;c+=(b-c)*low
      out[i]=(b-c)*1.4*amp
    }
    for(let i=0,n=out.length/rate*120;i<n;i++){
      shock(out,Math.floor(rand(0,1)*out.length),rate,rand(.0005,.003),rand(.12,1)**3*2.6)
    }
    drive(out,.9)
  }},
  // Fan and compressor, heard from ahead. The air it swallows is never quite
  // even, so the tone wavers a little around its pitch.
  whine:{seconds:3,rate:MID,late:true,paint(out,rate){
    const waver=wander(7,rate),swell=wander(11,rate)
    let phase=0,step=0,amp=1
    for(let i=0;i<out.length;i++){
      if(i%32===0){
        step=TAU*WHINE*(1+.003*waver(32))/rate
        amp=.8+.2*swell(32)
      }
      phase+=step
      out[i]=amp*(.5*Math.sin(phase)+.15*Math.sin(phase*1.5+.4)+.11*Math.sin(phase*2+1.1))+.045*white()
    }
  }},
  // Alternating pressure pulses from the rotor and the exhaust banks.
  rotor:{seconds:2,rate:MID,exact:true,paint(out,rate){
    const k=pole(160,rate)
    let low=0
    for(let i=0;i<out.length;i++){
      const phase=i/rate*TAU,x=white()
      low+=(x-low)*k
      const slap=Math.exp(-(i/rate*18%1)*5.7)*(.86+.14*Math.sin(phase*4.5))
      out[i]=slap*(.67*Math.sin(phase*90)+.31*Math.sin(phase*199)+low*3.4)+.094*x
    }
  }},
  motor:{seconds:2,rate:MID,exact:true,paint(out,rate){
    const k=pole(170,rate)
    let low=0
    for(let i=0;i<out.length;i++){
      const phase=i/rate*TAU,x=white()
      low+=(x-low)*k
      out[i]=.32*Math.sin(phase*57)+.25*Math.sin(phase*114+.28)+.15*Math.sin(phase*171+.54)+.8*low+.13*x*Math.sin(phase*28.5)
    }
  }},
  siren:{seconds:3.2,rate:MID,exact:true,paint(out,rate){
    let phase=0
    for(let i=0;i<out.length;i++){
      const t=i/out.length,curve=t<.44?t/.44:(1-t)/.56
      phase+=TAU*(572+699*curve*curve*(3-2*curve))/rate
      const gate=Math.min(1,t*280,(1-t)*280)
      out[i]=gate*(.56*Math.sin(phase)+.17*Math.sin(2*phase)+.086*Math.sin(phase*3))
    }
  }}
}
// Short, distant shouts. A pulse source excites broad vocal resonances.
oneShots.cries={count:2,seconds:1.84,rate:MID,paint(out,rate){
  for(let n=0;n<6;n++){
    const duration=rand(.54,.91),start=Math.floor(rand(.01,.84)*rate),pitch=rand(246,496),mod=rand(0,TAU)
    let cycle=0
    for(let i=0;i<duration*rate;i++){
      const age=i/(duration*rate)
      cycle+=TAU*pitch*(.84+.27*Math.sin(age*Math.PI)+.035*Math.sin(age*37+mod))/rate
      out[start+i]+=Math.min(age*12,1,(1-age)*3.1)*(.12*Math.sin(cycle)+.084*Math.sin(2*cycle)+.075*Math.sin(3*cycle)+.027*white())
    }
  }
}}

// Diffuse reply of a dense street. Early returns are sparse and bright, the
// tail closes in and loses its highs. Both ears get their own reflections.
export function street(left,right,rate){
  for(const out of [left,right]){
    let a=0,b=0,k=0,amp=0
    for(let i=0;i<out.length;i++){
      const t=i/rate
      if(i%32===0){
        k=pole(480+5600*Math.exp(-t/.34),rate)
        amp=Math.exp(-t*4.6)*Math.min(1,t/.03)/Math.sqrt(k/(2-k))
      }
      // Fewer than one sample in ten carries a reflection at first.
      const x=white()
      a+=((Math.abs(x)<.06+t*3?x*(1+.5/(.1+t*5)):0)-a)*k;b+=(a-b)*k
      out[i]=b*amp
    }
  }
}

export function paint(entry,rate=entry.rate){
  const out=new Float32Array(Math.floor(entry.seconds*rate))
  if(loops[entry.name]===entry&&!entry.exact)endless(out,rate,entry.paint)
  else entry.paint(out,rate)
  return out
}
for(const [name,entry] of Object.entries(loops))entry.name=name

// Fills a bank one buffer at a time. The caller decides how many to paint
// per frame, so unlocking the sound does not hold up a menu. The loops used
// by the menus come first and what is only heard at six stars comes last.
// One-shots become lists of takes.
export function* painter(ctx,bank,seed=Math.random()*0x7fffffff){
  state=(seed|0)||1
  const store=entry=>{
    const data=paint(entry),buffer=ctx.createBuffer(1,data.length,entry.rate)
    buffer.getChannelData(0).set(data)
    return buffer
  }
  const fill=function*(late){
    for(const [name,entry] of [...Object.entries(loops),...Object.entries(oneShots)]){
      if(!!entry.late!==late)continue
      if(!entry.count)bank[name]=store(entry)
      else bank[name]=[]
      for(let i=0;i<(entry.count||0);i++){
        bank[name].push(store(entry))
        yield name
      }
      if(!entry.count)yield name
    }
  }
  yield* fill(false)
  const reply=ctx.createBuffer(2,Math.floor(ctx.sampleRate*REPLY),ctx.sampleRate)
  street(reply.getChannelData(0),reply.getChannelData(1),ctx.sampleRate)
  bank.street=reply
  yield* fill(true)
}
