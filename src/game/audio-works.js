import {limit,finite,random} from './audio-space.js'
import {MID,LOW,rand,ring,burst,hiss,hum,shock,slide,wander,rolling,stone,strike,step,drive,finish} from './audio-paint.js'

// What people have built into the mountains: the cable car with its rope and
// rollers, the dam that groans, cracks and breaks, the saw in the woods, the
// crusher and the blasts of the quarry. audio-mountain.js follows the cabins and
// the water. The machines that only run are beds in audio-ambience.js.

// A reed in a stream of compressed air.
function honk(out,rate,long){
  const edge=(u,rise,fall)=>limit(Math.min(u*long/rise,(1-u)*long/fall),0,1)
  hum(out,step(.01,rate),step(long,rate),rate,u=>294*(1-.05*Math.exp(-u*long*30)),u=>.5*edge(u,.04,.08),[[1,1],[2,.75],[3,.62],[4,.4],[5,.3],[6,.2],[8,.1]])
  hiss(out,step(.01,rate),step(long,rate),rate,900,4200,.16,u=>edge(u,.03,.12))
  drive(out,1.5)
  finish(out,rate,.95,.03)
}
export const workings={
  // A wet steel rope runs over rollers somewhere far away, and all of it sings.
  ropeway:{seconds:4,rate:LOW,paint(out,rate){
    const sway=wander(1.3,rate),lay=wander(9,rate)
    hum(out,0,out.length,rate,()=>63*(1+.006*sway(32)),()=>.3+.05*sway(32),[[1,1],[2,.7],[3,.5],[5,.28],[8,.16],[13,.08]])
    hiss(out,0,out.length,rate,700,2600,.34,()=>.55+.35*lay(32))
    hiss(out,0,out.length,rate,60,200,.4,()=>.7+.3*sway(32))
  }},
  // The carriage climbs over the saddle of a tower: eight wheels, one by one.
  sheaves:{count:2,seconds:1.9,rate:MID,paint(out,rate){
    for(let i=0;i<8;i++){
      const at=step(.03+i*.115+rand(-.006,.006),rate),level=rand(.6,1)
      burst(out,at,rate,2300,.004,level)
      burst(out,at,rate,260,.03,level)
      strike(out,at,rate,[174,318,505,890,1460],.07,level*.45)
    }
    hiss(out,0,step(1.6,rate),rate,90,700,.6,u=>Math.sin(Math.PI*u)**.7)
    finish(out,rate)
  }},
  // High tones run faster through steel than low ones, so a rope that breaks
  // sends a falling whistle ahead of itself, again and again.
  ropesnap:{count:1,seconds:4.5,rate:MID,paint(out,rate){
    shock(out,0,rate,.002,1.8)
    burst(out,0,rate,5200,.02,1.4)
    burst(out,0,rate,700,.06,1)
    for(let i=0;i<9;i++){
      const t=.03+i*.17*(1+i*.12),level=.95*Math.exp(-i*.32),long=.34+.06*i
      hum(out,step(t,rate),step(long,rate),rate,u=>190+(5200-280*i)*Math.exp(-u*7),u=>level*limit(u/.01,0,1)*(1-u)**1.4,[[1,1],[1.51,.4],[2.23,.24]])
    }
    // Its ends whip through the air and strike whatever is there.
    for(const t of [.34,.8,1.45]){
      hiss(out,step(t,rate),step(.36,rate),rate,700,4600,1.1,u=>Math.sin(Math.PI*u)**2.2)
      strike(out,step(t+.3,rate),rate,[210,470,830,1530,2650],.2,.55*Math.exp(-t*.6))
    }
    drive(out,1.4)
    finish(out,rate)
  }},
  // A gang saw. Every few seconds a log goes through, and the blade labours.
  millsaw:{seconds:7,rate:MID,turns:true,paint(out,rate){
    const load=u=>{const x=(u*2)%1;return x>.16&&x<.78?limit(Math.min((x-.16)/.03,(.78-x)/.05),0,1):0},grain=wander(33,rate)
    hum(out,0,out.length,rate,u=>392*(1-.13*load(u)),u=>.2+.12*load(u),[[1,1],[2,.8],[3,.55],[4,.4],[5,.3],[7,.16]])
    hiss(out,0,out.length,rate,1500,8200,.75,u=>.1+load(u)*(.75+.3*grain(32)))
    hiss(out,0,out.length,rate,70,260,.6,()=>.6+.2*grain(32))
    drive(out,1.3)
  }},
  // Steel jaws that close four times a second on whatever falls between them.
  crusher:{seconds:5,rate:MID,exact:true,paint(out,rate){
    const span=out.length/rate,belt=wander(6,rate)
    for(let i=0;i<20;i++){
      const t=i*.25,at=step(t,rate)
      burst(out,at,rate,150,.05,1.2)
      ring(out,at,rate,47,.07,.8)
      for(let k=0;k<7;k++)stone(out,step(Math.min(span-.02,t+rand(0,.13)),rate),rate,rand(.02,.5),rand(.2,.8))
    }
    for(let i=0;i<220;i++)stone(out,step(rand(0,span-.02),rate),rate,rand(.01,.12),rand(.05,.3))
    hiss(out,0,out.length,rate,60,420,.45,()=>.7+.2*belt(32))
    drive(out,1.3)
    const top=out.reduce((m,x)=>Math.max(m,Math.abs(x)),1e-6)
    for(let i=0;i<out.length;i++)out[i]*=.9/top
  }},
  // The horn on the hut of the blaster: get behind something, and later: come out.
  blasthorn:{count:1,seconds:.85,rate:LOW,paint(out,rate){honk(out,rate,.75)}},
  clearhorn:{count:1,seconds:3,rate:LOW,paint(out,rate){honk(out,rate,2.8)}},
  // A hundred thousand tonnes that move by a hand's breadth.
  damgroan:{count:2,seconds:4.6,rate:LOW,paint(out,rate){
    const strain=wander(1.7,rate),hz=rand(34,46)
    hum(out,0,out.length,rate,u=>hz*(1+.5*Math.sin(Math.PI*u)+.12*strain(32)),u=>.6*Math.sin(Math.PI*u)**.7*(.7+.4*strain(32)),[[1,1],[2,.8],[3.02,.6],[4.1,.42],[6.3,.25],[9.2,.12]])
    for(let t=.3;t<4;t+=rand(.03,.22)){
      const at=step(t,rate),level=rand(.1,.7)*Math.sin(Math.PI*t/4.6)
      burst(out,at,rate,rand(180,700),rand(.01,.04),level)
      ring(out,at,rate,rand(70,190),.04,level*.6)
    }
    drive(out,1.8)
    finish(out,rate,.95,.2)
  }},
  damcrack:{count:2,seconds:3.6,rate:MID,paint(out,rate){
    let t=0
    for(let i=0;i<9;i++,t+=rand(.03,.14)*(1+.3*i)){
      const at=step(t,rate),level=Math.exp(-i*.24)*(i?rand(.4,1):1.2)
      shock(out,at,rate,rand(.004,.012),level)
      burst(out,at,rate,rand(1800,4600),.02,level*.8)
      burst(out,at,rate,330,.09,level)
    }
    slide(out,0,rate,95,34,.2,.5,1)
    for(let i=0;i<70;i++){const u=rand(0,1)**.7;stone(out,step(.3+u*2.8,rate),rate,rand(.02,.4),rand(.1,.6)*(1-u*.7))}
    finish(out,rate,2)
    drive(out,1)
    finish(out,rate)
  }},
  // The wall lets go. First the stone, then what it held back.
  damburst:{count:1,seconds:9,rate:LOW,paint(out,rate){
    for(const [t,level] of [[0,1.2],[.32,.8],[.75,1],[1.5,.7]]){
      const at=step(t,rate)
      shock(out,at,rate,.02,level)
      slide(out,at,rate,110,30,.2,.7,level)
      burst(out,at,rate,420,.2,level)
    }
    const arrivals=Array.from({length:16},(_,i)=>({at:.2+i*rand(.3,.5),rise:rand(.05,.25),fall:rand(.4,1.1),level:rand(.5,1)*Math.exp(-i*.07)}))
    rolling(out,rate,arrivals,t=>150+320*Math.exp(-t/2),.8)
    const churn=wander(6,rate)
    hiss(out,step(.5,rate),step(8.4,rate),rate,45,900,1.1,u=>limit(u/.3,0,1)**1.6*(1-u)**.8*(.8+.25*churn(32)))
    hiss(out,step(.9,rate),step(8,rate),rate,900,4600,.5,u=>limit(u/.3,0,1)**2*(1-u))
    finish(out,rate,2)
    drive(out,1)
    finish(out,rate,.95,.25)
  }},
  // A valley full of water that carries trees and boulders.
  torrent:{seconds:7,rate:MID,paint(out,rate){
    const heave=wander(1.1,rate),churn=wander(7,rate),span=out.length/rate
    hiss(out,0,out.length,rate,30,190,1.5,()=>.7+.35*heave(32))
    hiss(out,0,out.length,rate,190,1300,.75,()=>.65+.3*churn(32)+.15*heave(32))
    hiss(out,0,out.length,rate,1300,7000,.34,()=>.7+.3*churn(32))
    for(let i=0;i<34;i++){const at=step(rand(0,span),rate),level=rand(.2,.8);burst(out,at,rate,rand(70,190),rand(.03,.09),level);ring(out,at,rate,rand(48,120),.05,level*.5)}
    drive(out,1.2)
  }}
}

const big={exposed:true,deep:true,send:.7}
export const labour={
  // Eight wheels go over a tower.
  cableTower:{gate:.5,sources:1,most:2,weight:.8,send:.3,loud:()=>.5,play(s){s.take('sheaves',{level:.5,rate:random(.95,1.06)})}},
  // Three tones, then the doors shut and the drive takes up the slack.
  cableStart:{gate:1,sources:5,most:2,send:.3,loud:()=>.35,play(s){
    for(let k=0;k<3;k++)s.sweep('triangle',988,988,.1,.17,k*.25,.006,.68,.1)
    s.take('door',{level:.3,rate:.9,at:.85})
    s.take('sheaves',{level:.25,rate:.72,at:1.7})
  }},
  // It rolls into the station, and the doors open.
  cableStop:{gate:1,sources:4,most:2,send:.3,loud:()=>.35,play(s){
    s.take('sheaves',{level:.28,rate:.66})
    s.take('door',{level:.3,rate:.84,at:1.1})
    for(const [k,hz] of [784,659].entries())s.sweep('triangle',hz,hz,.07,.34,1.7+k*.3,.008,.68,.12)
  }},
  // `size` 3 is the rope that carries, less is the one that pulls.
  cableSnap:{...big,gate:.5,sources:4,most:2,fade:2.4,weight:1.8,radius:()=>12,loud:()=>1.4,play(s){
    s.take('ropesnap',{level:.95,rate:random(.94,1.04)*(s.size<2.5&&s.size!==1?1.25:1)})
    s.take('girder',{level:.6,rate:.8,at:.12})
    s.take('groan',{level:.5,rate:.7,at:.5})
    s.take('thump',{level:.7,rate:.8,deep:true})
  }},
  // The cornice breaks with a crack, and the snow that runs is one long low roar.
  avalanche:{...big,gate:.6,sources:3,most:3,fade:2.6,weight:2,radius:()=>24,loud:size=>.8+.3*limit(finite(size,1),0,4),play(s){
    if(s.size===2)s.take('damcrack',{level:.9,rate:random(.74,.86)})
    s.take('roll',{level:1.1,rate:random(.42,.56),deep:true})
    s.take('debris',{level:.35,rate:random(.45,.55),at:.2})
  }},
  damGroan:{...big,gate:3,sources:1,most:1,fade:2,weight:1.1,radius:()=>30,loud:()=>.9,play(s){s.take('damgroan',{level:.66,rate:random(.9,1.1),deep:true})}},
  damCrack:{...big,gate:.7,sources:4,most:2,fade:2.4,weight:2,radius:()=>28,loud:size=>1.1+.3*limit(finite(size,1)/10,0,1),play(s){
    s.take('damcrack',{level:1.3,rate:random(.85,1.02)})
    s.take('damgroan',{level:.9,rate:random(.85,1.05),deep:true,at:.35})
    s.take('roll',{level:.8,rate:.7,deep:true})
    if(s.distance<260)s.take('debris',{level:.5,rate:.8,at:.5})
  }},
  damBreak:{...big,gate:6,sources:7,most:1,fade:5,weight:3.4,radius:()=>50,loud:()=>2.3,play(s){
    s.take('damburst',{level:2.6,deep:true})
    s.take('damcrack',{level:1.7,rate:.72})
    s.take('thump',{level:1.8,rate:.42,deep:true})
    s.take('roll',{level:1.4,rate:.5,deep:true,at:.3})
    s.take('thump',{level:1.4,rate:.38,deep:true,at:.75})
    s.take('debris',{level:1.1,rate:.6,at:.6})
    s.take('roll',{level:1.2,rate:.42,deep:true,at:1.9})
  }},
  // The break itself is a shatter. This is what arrives below a dome of glass.
  glassRain:{gate:.12,sources:3,most:4,fade:.8,send:.5,radius:()=>8,loud:size=>.25+.05*limit(finite(size,4),2,9),play(s){
    const big=limit(finite(s.size,4)/6,.35,1.4)
    for(const [at,level,rate] of [[.75,.5,.9],[1.05,.36,1.1],[1.5,.22,1.25]])s.take('shards',{level:level*big,rate:rate*random(.94,1.06),at})
  }},
  // Sawdust in the air burns all at once: a soft blow with no crack, and a long breath.
  sawdustBlast:{...big,family:'blast',gate:.3,sources:5,most:2,fade:1.6,weight:1.8,radius:()=>12,loud:()=>1.3,play(s){
    s.take('thump',{level:1.3,rate:.58,deep:true})
    s.take('fireball',{level:1.1,rate:.72,at:.02})
    s.take('roll',{level:.8,rate:.7,deep:true,at:.08})
    s.sweep('air',900,260,.6,1.9,.05,.12,.5)
  }},
  // A hopper of stone flour bursts.
  quarryDust:{exposed:true,gate:.3,sources:2,most:2,send:.3,radius:()=>8,loud:()=>.6,play(s){
    s.sweep('air',1500,340,.5,1.6,.02,.05,.45)
    s.take('roll',{level:.4,rate:1.1,deep:true})
  }},
  // Maize runs out of a silo with a hole in it.
  grainPour:{exposed:true,send:.2,gate:.6,sources:4,most:2,fade:1.5,loud:()=>.4,play(s){
    const wide=limit(finite(s.size,2)/4,.4,1.5)
    s.take('scrap',{level:.22*wide,rate:1.2})
    s.sweep('air',3000,4800,.15*wide,8,.1,.7,.35,4.5)
    s.sweep('grit',0,0,.3*wide,8,.25,.9,.5,4.5)
    s.sweep('air',420,300,.12*wide,7.5,.2,.8,.5,4)
  }},
  // `size` 1 warns, 2 means the last seconds, and 3 that it is over.
  quarryHorn:{gate:.3,sources:1,most:2,fade:3,weight:1.4,send:.9,exposed:true,radius:()=>14,loud:()=>.6,play(s){
    if(s.size===3)s.take('clearhorn',{level:.6})
    else s.take('blasthorn',{level:.6,rate:s.size===2?1.12:1})
  }},
  // The start of a row. Every charge is an explosion of its own, and this is what
  // the whole pit makes of them. 60 is the store of explosives.
  quarryBlast:{...big,gate:1.2,sources:6,most:2,fade:4,weight:2.2,radius:()=>24,loud:size=>1.2+limit(finite(size,30)/60,.3,1)*.8,play(s){
    const big=limit(finite(s.size,30)/60,.3,1)
    s.take('thump',{level:1.2+big,rate:.5,deep:true})
    s.take('roll',{level:1+.6*big,rate:.58,deep:true,at:.05})
    s.take('damcrack',{level:.5+.6*big,rate:.76,at:.3})
    s.take('roll',{level:.8+.4*big,rate:.48,deep:true,at:1.2})
    if(s.distance<500)s.take('debris',{level:.7,rate:.7,at:1.5})
    if(s.size>45)s.take('crack',{level:1.8,rate:.6})
  }},
  // A face of rock slides down behind its charge. `size` is its height in metres.
  quarryFall:{...big,gate:.2,sources:4,most:3,fade:1.4,weight:1.3,radius:()=>8,loud:size=>.6+.06*limit(finite(size,5),1,12),play(s){
    s.take('damcrack',{level:.7,rate:random(.9,1.1)})
    s.take('debris',{level:.7,rate:random(.62,.8),at:.25})
    s.take('roll',{level:.6,rate:.8,deep:true,at:.2})
  }},
  // The last stones find their place.
  quarrySettled:{...big,gate:.5,sources:2,most:2,fade:1,loud:()=>.5,play(s){
    s.take('debris',{level:.45,rate:random(.85,1)})
    s.take('roll',{level:.3,rate:1,deep:true})
  }},
  // Forty tonnes slide out of a dump truck.
  quarryTip:{...big,gate:1,sources:4,most:2,fade:1.4,weight:1,radius:()=>5,loud:()=>.9,play(s){
    s.take('debris',{level:.7,rate:.72})
    s.take('roll',{level:.6,rate:.85,deep:true,at:.1})
    s.take('debris',{level:.6,rate:.62,at:.7})
    s.take('slab',{level:.5,rate:.7,at:1.5})
  }}
}
