import {ID,MAT as M,TAU,part,placed,rot,vec} from '../common.js'

// The advertising walls of Meridian: a picture of light on both sides of a frame
// on two posts. The pictures are built of flat plates, one motif each, and go dark
// with the mains like everything that glows and stands on the pavement.
export const WIDE=8.4,HIGH=4.7
const DARK=0x23292d,back=rot(0,Math.PI),flat=rot(TAU/4)
const plate=(x,y,w,h,color,z=.02,q=ID,shape='box')=>part(x,y,z,w,h,.02,color,M.GLOW,q,shape)
const disc=(x,y,d,color,z=.03)=>part(x,y,z,d,.02,d,color,M.GLOW,flat,'drum')
const bands=colors=>colors.map((c,i)=>plate(0,HIGH*(.5-(i+.5)/colors.length),WIDE,HIGH/colors.length+.01,c))

export const pictures={
  // The bay in the evening with a boat.
  bay:kit=>[...bands([0x2a3f7c,0x8a4d86,0xe07a55,0xf4b45f,0x1f5d7a,0x17455f]),disc(1.5,.35,1.7,0xffe3a0),
    plate(-1.9,-.62,.09,1.7,0x141d28,.05),plate(-1.5,-.5,.9,1.2,0xf6efe0,.05,rot(0,0,.5)),plate(-1.9,-1.45,1.9,.24,0x141d28,.05),
    kit.sign('HOTEL MAINSAIL',-.3,1.62,.06,5.6,.72,0xfff4d8)],
  // A glass of juice with a straw and half an orange.
  juice:kit=>[...bands([0xf2c14a,0xf0b43f,0xeda636]),plate(1.9,-.45,1.7,2.7,0xfff3d9,.04),plate(1.9,-.7,1.42,2.05,0xf06a2c,.05),
    plate(2.35,1.1,.14,1.7,0xd43f57,.06,rot(0,0,-.3)),disc(.35,-1.2,1.5,0xf7862f,.05),disc(.35,-1.2,1.2,0xffc15c,.06),
    ...[0,1,2].map(i=>plate(.35,-1.2,1.16,.05,0xf7862f,.075,rot(0,0,i*TAU/6))),kit.sign('JUICE',-2.1,.7,.06,3.4,1.25,0xa63a1c)],
  // The needle between the stars.
  night:kit=>[...bands([0x0f1836,0x16224a,0x233261,0x354a7e]),disc(-2.6,1.2,1.1,0xf3ecd0),disc(-2.3,1.35,1,0x13204a,.05),
    plate(2.3,-.55,.22,3.6,0xe8e2d2,.05),plate(2.3,.72,1.25,.3,0xe8e2d2,.05),plate(2.3,1.02,.85,.2,0x9fd0e2,.05),plate(2.3,1.6,.08,1,0xe35a44,.05),
    ...[[-3.6,.2],[-1.2,1.7],[0,.9],[.8,1.9],[3.5,1.6],[-.6,-.1]].map(([x,y])=>disc(x,y,.1,0xffffff,.05)),
    kit.sign('THE NEEDLE',-1.2,-.9,.06,4.6,.95,0xfff0c4),kit.sign('SKY DECK',-1.2,-1.75,.06,2.5,.5,0x9fd0e2)],
  // Red curtains and a stage of light.
  opera:kit=>[...bands([0x3a0d18,0x3a0d18]),...Array.from({length:8},(_,i)=>i>2&&i<5?null:plate((i-3.5)*1.05,0,.9,HIGH-.1,i%2?0xa8213a:0x861a30,.04)).filter(Boolean),
    plate(0,-1.95,WIDE,.5,0xd8a64a,.05),disc(0,-.25,1.9,0xffe9b8,.035),plate(0,-.75,.5,1.5,0x24121a,.05),disc(0,.2,.42,0x24121a,.05),
    kit.sign('OPERA',0,1.65,.07,3.6,.95,0xffe2a0)],
  // Coloured bars with the name of the town.
  town:kit=>[...bands([0xf4f1e8,0xf4f1e8]),...[0x2f8f9e,0x3fb0a4,0xf2c14a,0xef7d4f,0xc8405f,0x5a4a9c].map((c,i)=>plate((i-2.5)*1.36,-1.1+[.2,.8,.45,1.1,.6,.3][i]*.5,1.1,1.6+[.2,.8,.45,1.1,.6,.3][i],c,.04)),
    kit.sign('MERIDIAN',0,1.45,.06,6,1.15,0x1d2c3a)],
  // Hills, a train of light and the word for the underground.
  metro:kit=>[...bands([0x123a4a,0x15495c,0x1a5a70]),...[-2.8,-.9,1,2.9].map(x=>plate(x,-.7,1.6,.75,0xffe7ae,.05)),plate(0,-1.3,WIDE,.2,0xef7d4f,.05),plate(0,-.1,WIDE,.12,0xef7d4f,.05),
    disc(-2.9,1.2,1.3,0xf4f1e8,.04),disc(-2.9,1.2,1,0xc8405f,.05),kit.sign('METRO',.6,1.2,.06,4,1.2,0xf4f1e8)]
}

// A wall on the pavement at x,z that faces `turn` and its opposite.
export function screenWall(kit,x,z,turn,front,rear=front){
  const y=.9+HIGH/2,parts=[part(0,y,0,WIDE+.4,HIGH+.4,.42,DARK,M.METAL)]
  for(const s of [-1,1])parts.push(part(s*2.9,.55,0,.34,1.1,.5,DARK,M.METAL))
  parts.push(part(0,.12,0,7.4,.24,1.3,0x9d978d,M.CONCRETE))
  for(const [name,q] of [[front,ID],[rear,back]])parts.push(...placed(pictures[name](kit).map(a=>({...a,p:a.p.clone().add(vec(0,0,.21))})),vec(0,y,0),q))
  const o=kit.prop('sign',x,z,vec(WIDE+.4,HIGH+1.3,.6),parts,rot(0,turn))
  o.mass=2.4
  return o
}
