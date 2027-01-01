import {ID,MAT as M,part,placed,rot,seeded,seededChoice,vec} from './common.js'

// What closes the view where no city stands: wooded ridges behind the skylines,
// and the open sea in the south with islands, a lighthouse and ships at anchor.
// The numbers are ways of building in materials/skyline.js. Nobody gets here, and
// the ways in to both runways stay free of everything, see `woods` in
// far-shore.js.
const BLANK=6.5,WOOD=8.2,CARGO=9.3,CABIN=10.5,WATER=-3.6
const WOODS=[0x55624f,0x5b6855,0x4f5c4b]

// --- ridges -------------------------------------------------------------------

// Three pieces of rolling land in the unit box. A ball in their place looks like a
// ball from the air. The rim lies at the bottom, so that they grow out of anything.
const WIDE=26,DEEP=12
const hash=(i,j,seed)=>{
  let n=Math.imul(i+seed*977,374761393)^Math.imul(j-seed*613,668265263)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
const smooth=t=>t*t*(3-2*t)
function noise(x,z,seed){
  const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j)
  const a=hash(i,j,seed),b=hash(i+1,j,seed),c=hash(i,j+1,seed),d=hash(i+1,j+1,seed)
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v
}
const ridgeHeight=seed=>(x,z)=>{
  const u=Math.min(1,Math.abs(x)*2),v=Math.min(1,Math.abs(z)*2)
  const rim=smooth(1-u**1.7)*smooth(1-v**1.5)
  const crest=1-Math.abs(noise(x*6+9,z*3+4,seed)*2-1),rough=noise(x*15,z*8,seed+1),fine=noise(x*31,z*15,seed+2)
  return Math.min(.5,-.5+rim*(.34+.5*crest+.22*rough+.1*fine))
}
function ridge(seed){
  const height=ridgeHeight(seed),out=[],h=.008
  const corner=(i,j)=>{
    const x=i/WIDE-.5,z=j/DEEP-.5,y=height(x,z)
    const dx=(height(x+h,z)-height(x-h,z))/(2*h),dz=(height(x,z+h)-height(x,z-h))/(2*h),k=1/Math.hypot(dx,1,dz)
    return [x,y,z,-dx*k,k,-dz*k,x+.5,z+.5]
  }
  for(let j=0;j<DEEP;j++)for(let i=0;i<WIDE;i++){
    const a=corner(i,j),b=corner(i+1,j),c=corner(i+1,j+1),d=corner(i,j+1)
    out.push(...a,...d,...b,...b,...d,...c)
  }
  return new Float32Array(out)
}
let baked
const KINDS=['ridgeA','ridgeB','ridgeC']
export const ridgeShapes=()=>baked??={ridgeA:ridge(3),ridgeB:ridge(17),ridgeC:ridge(41)}
export function hill(rng,x,z,w,h,d,turn=(rng()-.5)*.5){
  return part(x,WATER-2+h*.5,z,w,h,d,seededChoice(rng,WOODS),M.FAR,rot(0,turn),seededChoice(rng,KINDS),WOOD)
}
// Rows of them between `a` and `b`, the further the higher.
export function woods(rng,a,b,behind){
  const out=[]
  for(let row=0;row<3;row++)for(let x=a-120*row;x<b+120*row;x+=300+rng()*260)
    out.push(hill(rng,x,behind+row*330+rng()*120,820+rng()*620,(84+70*rng())*(1+row*.6),430+rng()*220))
  return out
}

// --- the open sea ---------------------------------------------------------------

const plain=(x,y,z,w,h,d,color,style=BLANK,shape='box',q=ID)=>part(x,y,z,w,h,d,color,M.FAR,q,shape,style)
const lamp=(x,y,z,size=1.2,color=0xff4a2c)=>part(x,y,z,size,size,size,color,M.GLOW)

// The bow along X, the water line at WATER. All of them are longer than the piers.
function hull(long,high,wide,color,deck){
  const y=WATER+high*.36
  return [plain(0,y,0,long,high,wide,color,BLANK,'shipSide'),plain(0,y,0,long,high,wide,deck,BLANK,'shipDeck'),
    plain(0,WATER-high*.1,0,long*.992,high*.5,wide*.96,0x6b2a22,BLANK,'shipKeel')]
}
function house(x,y,wide,color){
  return [plain(x,y+8,0,15,16,wide*.82,0xd9d6cc,CABIN),plain(x+1,y+18,0,9,4,wide*.98,0xe4e1d8,CABIN),
    plain(x-9,y+11,0,6,22,7,color),plain(x-9,y+21,0,6.2,3,7.2,0x23282c),plain(x+1,y+25,0,.9,10,.9,0x4b5259),lamp(x+1,y+30.5,0)]
}
function containerShip(rng){
  const long=214,wide=31,out=hull(long,21,wide,seededChoice(rng,[0x24425c,0x2e4a44,0x3a322d]),0x6d3a2e),deck=WATER+11
  for(let x=-54;x<86;x+=14.2){
    const high=2.6*(3+Math.floor(rng()*4))
    out.push(plain(x,deck+high*.5,0,12.4,high,x>66?18:27,0x8a8f90,CARGO))
  }
  return [...out,...house(-78,deck,wide,0x9b4a2a)]
}
function tanker(rng){
  const long=248,wide=40,out=hull(long,19,wide,seededChoice(rng,[0x2b2f33,0x5a2f28]),0x7b4a3a),deck=WATER+9.6
  out.push(plain(14,deck+1.4,0,150,1.4,3.2,0x8d9290),plain(14,deck+3.4,0,3,5.4,34,0x9aa0a1),plain(58,deck+4,0,1,9,1,0x4b5259))
  return [...out,...house(-96,deck,wide,0x2f5f86)]
}
function sailor(rng){
  const color=seededChoice(rng,[0xf0ede4,0xe9e2cf,0xc9543a])
  return [...hull(13,2.6,3.6,0xe8e6de,0x9c7f63),plain(-.4,WATER+8.5,0,8.2,15,.12,color,BLANK,'cone'),plain(.2,WATER+8.6,0,.2,15.6,.2,0x5b5a58)]
}
// Ships lie to one anchor, so all bows point into the same tide.
const TIDE=.34
export function anchorage(rng){
  const out=[],moor=(list,x,z,turn=0)=>out.push(...placed(list,vec(x,0,z),rot(0,TIDE+turn+(rng()-.5)*.1)))
  moor(containerShip(rng),-1240,2380)
  moor(tanker(rng),760,2960)
  moor(containerShip(rng),2350,2420,.1)
  moor(tanker(rng),-2900,3300,-.1)
  for(const [x,z] of [[-420,1960],[-250,2110],[330,1890],[980,2050],[1330,1980],[-1500,2010]])moor(sailor(rng),x,z,1.2)
  return out
}

// A rock with a lighthouse, and the house of its keeper.
export function lighthouse(rng,x,z){
  const out=[],add=(...a)=>out.push(plain(...a))
  for(const [dx,dz,s] of [[0,0,46],[-22,9,34],[24,-6,30],[8,-20,28],[-9,22,26]])
    out.push(part(dx,WATER+s*.02,dz,s,s*.42,s*.86,seededChoice(rng,[0x7a766d,0x8a8478,0x6b6862]),M.CONCRETE,rot(0,rng()*6),'rock'))
  const foot=4.4
  for(let i=0;i<5;i++)add(0,foot+3+i*6,0,7.6-i*.75,6.02,7.6-i*.75,i%2?0xb23a2a:0xe9e6dc,BLANK,'drum')
  add(0,foot+30.6,0,6.4,.6,6.4,0x3a3d40,BLANK,'drum')
  out.push(part(0,foot+32.6,0,3,3.2,3,0xffe9b0,M.GLOW,ID,'drum'))
  add(0,foot+35.2,0,4.4,2.4,4.4,0x8f2f22,BLANK,'cone')
  add(-15,foot+1.6,6,11,5,7,0xe4dfd2,CABIN)
  add(-15,foot+5.4,6,12,3,8,0x8f4a35,BLANK,'gable')
  return placed(out,vec(x,0,z),rot(0,.4))
}

// Side 2 of the world. `sector` groups the parts for drawing, see far-sectors.js.
export function openSea(){
  const rng=seeded(20270101),parts=[],put=(sector,list)=>{for(const a of list){a.sector=sector;parts.push(a)}}
  put(8,anchorage(rng))
  put(9,lighthouse(rng,430,2230))
  // Low islands, and a coast behind them that the haze nearly swallows.
  const isle=(x,z,w,h,d)=>[hill(rng,x,z,w,h,d),hill(rng,x+w*.36,z+d*.3,w*.6,h*.7,d*.8)]
  put(10,[...isle(-3300,4700,1500,120,620),...isle(-2050,5600,980,74,460),...isle(1750,5100,1240,96,540),...isle(3500,4300,900,84,420)])
  for(let x=-7200;x<7300;x+=900+rng()*500)put(11,[hill(rng,x,8600+rng()*700,2300+rng()*1100,190+rng()*190,1100+rng()*500,0)])
  return parts
}
