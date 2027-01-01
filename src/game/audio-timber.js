import {finite,limit,random} from './audio-space.js'

// Trunks that roll out of their pile, timber that burns and comes down, and the
// siren on the mast of the rangers. All of it is played with the textures of the
// forest fire and of breaking wood.
const wood={family:'timber',exposed:true,deep:true,send:.5,fade:1.5,weight:1.1}
const tonnes=size=>limit(finite(size,3)/4,.45,1.7)
export const timberwork={
  // A stake cracks, then one trunk after the other tumbles over those below it.
  logsRoll:{...wood,gate:.35,sources:3,most:3,loud:size=>.5+.4*tonnes(size),play(s){
    const big=tonnes(s.size)
    s.take('trunk',{level:.6*big,rate:random(.9,1.1)})
    for(let i=0;i<7;i++){
      const at=.12+i*.21+random(0,.14),level=big*(1-i*.09)
      s.take('knock',{level:.6*level,rate:random(.5,.85),at})
      if(i%2===0)s.take('landing',{level:.5*level,rate:random(.95,1.2),deep:true,at})
    }
    s.take('roll',{level:.42*big,rate:.95,deep:true,at:.2})
  }},
  // Two horns on one mast that do not quite agree. They stand higher in pitch than
  // those of the reactor, which mean something else.
  townSiren:{family:'siren',exposed:true,deep:true,send:.8,radius:()=>24,gate:4,sources:1,most:2,fade:2.5,weight:2,loud:()=>.75,play(s){
    s.take('warden',{level:.5,rate:1.17})
    s.take('warden',{level:.2,rate:1.12,at:.6})
  }},
  // The first boards catch fire.
  timberFire:{...wood,family:'fire',gate:3,sources:2,most:2,fade:3,loud:()=>.6,play(s){
    s.take('torching',{level:.5,rate:1.1})
    s.take('trunk',{level:.3,rate:1.2,at:random(.3,.9)})
  }},
  // A charred beam gives way and takes its sparks along.
  timberFalls:{...wood,gate:.2,sources:4,most:4,loud:size=>.45+.3*tonnes(size),play(s){
    const big=tonnes(s.size)
    s.take('trunk',{level:.5*big,rate:random(.95,1.2)})
    // The recordings of the forest fire may still be on their way, a knock is there.
    s.take('knock',{level:.4*big,rate:random(.5,.7),at:.06})
    s.take('landing',{level:.55*big,rate:random(1,1.2),deep:true,at:.3})
    s.take('torching',{level:.3*big,rate:1.4,at:.25})
    s.take('debris',{level:.25*big,rate:.85,at:.1})
  }}
}
