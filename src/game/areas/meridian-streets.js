import {ID,MAT as M,TAU,link,part,placed,rot,seeded,vec} from '../common.js'
import {bikeRack,bollard,cafe,kiosk,planter} from '../street-furniture.js'
import {sail as blade} from '../sculptures.js'
import {seat} from './hills-grounds.js'
import {bed} from './meridian-greens.js'
import {MERIDIAN,model} from './meridian-models.js'
import {screenWall} from './meridian-screens.js'

// The ground between the towers of Meridian: groves, basins, terraces of cafes,
// art, advertising walls and the ways into the underground, and the promenade at
// the channel. A feature takes about 18 by 18 metres around its place.
const STONE=0xcfc8ba,EDGE=0xa9a296,LAWN=0x6f8f4c,BASIN=0x2c5f68,DARK=0x2f383c,TIMBER=0x9a724a,STEEL=0xdfe2e2
const SUNS=[0xd98a3a,0x2f7f86,0xc8405f,0xe7dfca]

// Sawn stone in long slabs, or in small setts. See render/materials/plaza.js.
const SLABS=2,SETTS=3
const pave=(kit,x,y,z,w,d,color,kind=SLABS,shape='box')=>{kit.box(x,y,z,w,.02,d,color,M.PAVING,ID,shape).param=kind}
// Puts a piece of street-furniture.js at a place.
function stand(kit,m,x,z,turn=0){
  const o=kit.prop(m.kind,x,z,m.s,m.parts,rot(0,turn),m.detail)
  if(m.mass)o.mass=m.mass
  if(m.hulls)o.hulls=placed(m.hulls,vec(0,-m.s.y/2,0))
  return o
}
// A lawn behind a kerb of stone, flowers along two of its sides.
function lawn(kit,x,z,w,d,flowers=true){
  kit.box(x,.31,z,w,.22,d,EDGE,M.CONCRETE)
  kit.box(x,.4,z,w-.7,.1,d-.7,LAWN,M.GRASS)
  if(flowers)for(const s of [-1,1])kit.box(x,.43,z+s*(d/2-1.15),w-2,.12,1.1,0x5b7a42,M.GRASS).param=1
}
const features={
  grove(kit,x,z,rng){
    lawn(kit,x,z,17,17)
    for(const [u,v] of [[-4.6,-4.2],[4.4,-3.8],[-4,4.6],[4.8,4.4]])kit.tree(x+u+rng()-.5,z+v+rng()-.5,.85+rng()*.35)
    seat(kit,x,z+(z>0?-9.6:9.6),z>0?TAU/2:0)
  },
  // Still water with stones across it.
  pool(kit,x,z,rng){
    kit.box(x,.33,z,17,.26,12,STONE,M.CONCRETE)
    kit.box(x,.44,z,15.6,.08,10.6,BASIN,M.WATER)
    for(let i=0;i<7;i++)kit.box(x-6+i*2,.5,z+Math.sin(i*1.3)*1.6,1.35,.12,1.35,EDGE,M.CONCRETE)
    kit.tree(x-6.6,z+8.6,.8+rng()*.2,'pear')
    kit.tree(x+6.6,z+8.6,.8+rng()*.2,'pear')
    seat(kit,x,z-7.4,0)
  },
  // A pavilion of glass with tables in front of it.
  cafe(kit,x,z,rng){
    kit.box(x,.275,z,17,.05,15,TIMBER,M.WOOD)
    pavilion(kit,x,z-4.4,'CAFE ZENITH')
    const sun=SUNS[Math.floor(rng()*SUNS.length)]
    for(const [u,v] of [[-5.4,2.4],[0,2.8],[5.4,2.2],[-2.7,5.6],[2.7,5.4]])stand(kit,cafe(rng,sun),x+u,z+v,rng()*TAU)
    for(const s of [-1,1])stand(kit,planter(rng,3),x+s*8.2,z+3,0)
  },
  art(kit,x,z,rng){
    kit.box(x,.3,z,11,.2,11,EDGE,M.CONCRETE,ID,'drum')
    pave(kit,x,.41,z,10,10,0xa79f92,SETTS,'drum')
    const works=[ribbon,knot,wave,blades,cairn]
    works[(Math.round(x/112)+Math.round(z/112)*3+30)%works.length](kit,x,z)
    for(const i of [0,1]){const a=(i+.25)/2*TAU;seat(kit,x+Math.sin(a)*7.6,z+Math.cos(a)*7.6,a)}
  },
  metro(kit,x,z,rng){
    entrance(kit,x,z)
    for(const u of [-1,1])stand(kit,bikeRack(rng),x+u*6.5,z+2,u*.1)
    stand(kit,kiosk(rng),x+4.6,z-5.4,0)
    for(const u of [-1.2,1.2])stand(kit,bollard(),x+u,z+7.6)
  }
}
const screens={bay:'juice',night:'metro',opera:'town',juice:'night',town:'bay',metro:'opera'}
function screen(kit,x,z,rng,name,turn){
  screenWall(kit,x,z,turn,name,screens[name])
  for(const s of [-1,1]){
    const at=vec(s*3,0,6).applyQuaternion(rot(0,turn))
    seat(kit,x+at.x,z+at.z,turn)
    const end=vec(s*6,0,0).applyQuaternion(rot(0,turn))
    stand(kit,planter(rng,2.4),x+end.x,z+end.z,turn)
  }
}

// ---- small buildings ----
const box=(x,y,z,w,h,d)=>({p:vec(x,y,z),s:vec(w,h,d),q:ID})
// Glass on three sides, a counter in front, a roof of timber that stands far out.
function pavilion(kit,x,z,name){
  const members=[],w=9,d=4.6,h=3.1
  const posts=[part(0,h/2,-d/2,w,h,.2,0x9b938a,M.CONCRETE)]
  members.push({id:'back',parts:posts,hulls:[box(0,h/2,-d/2,w,h,.2)],mass:4,hp:90,on:[]})
  for(const s of [-1,1])members.push({id:s<0?'west':'east',mass:.7,hp:42,joint:0,brittle:true,on:[],hulls:[box(s*w/2,h/2,0,.14,h,d)],
    parts:[part(s*w/2,h/2,0,.05,h,d-.1,0xa8c4c6,M.GLASS),...[-1,1].map(e=>part(s*w/2,h/2,e*d/2,.12,h,.12,DARK,M.METAL))]})
  members.push({id:'counter',mass:.9,hp:50,on:[],hulls:[box(0,.55,d/2-.4,w-1.6,1.1,.7)],parts:[part(0,.52,d/2-.4,w-1.6,1.04,.6,TIMBER,M.WOOD),part(0,1.08,d/2-.4,w-1.3,.07,.8,STEEL,M.METAL),
    part(-2.4,1.36,d/2-.45,.9,.5,.5,0xb9bdbd,M.METAL),part(1.8,1.3,d/2-.4,1.5,.36,.5,0xa8c4c6,M.GLASS),...[-1,0,1].map(i=>part(i*2.4,1.75,-d/2+.3,1.9,1.1,.3,0x6a4a34,M.WOOD))]})
  members.push({id:'roof',mass:2.2,hp:70,on:['back','west','east'],needs:2,hulls:[box(0,h+.15,.7,w+1.8,.3,d+3.2)],
    parts:[part(0,h+.15,.7,w+1.8,.26,d+3.2,0xe8e3d8,M.PLAIN),part(0,h-.02,.7,w+1.5,.1,d+2.9,TIMBER,M.WOOD),part(0,h+.31,.7,w+1,.08,d+2.4,LAWN,M.GRASS),
      part(0,h-.1,d/2+.6,w-1,.06,.16,0xffe2b0,M.GLOW),kit.sign(name,0,h+.62,d/2+2.2,5.2,.62,0xffe6b8)]})
  kit.structure({name:'Cafe pavilion',category:'structure',x,z,yaw:0,members:members.map(m=>({...m,parts:m.parts.map(a=>({...a,p:a.p.clone().setY(a.p.y+.25)})),hulls:m.hulls.map(b=>({...b,p:b.p.clone().setY(b.p.y+.25)}))}))})
}
// The way down: a hood of glass on ribs over the head of the stairs.
function entrance(kit,x,z){
  const members=[],w=5,long=9,n=3
  members.push({id:'walls',mass:14,hp:160,on:[],hulls:[box(-w/2,.75,0,.3,1.1,long),box(w/2,.75,0,.3,1.1,long),box(0,1.5,-long/2,w,2.6,.3)],
    parts:[part(-w/2,.75,0,.3,1.1,long,EDGE,M.CONCRETE),part(w/2,.75,0,.3,1.1,long,EDGE,M.CONCRETE),part(0,1.5,-long/2,w,2.6,.3,EDGE,M.CONCRETE),
      part(0,.27,-.6,w-.3,.03,long-1.6,0x0d1113,M.PLAIN),...Array.from({length:6},(_,i)=>part(0,.29,long/2-1.2-i*.5,w-.4,.03,.12,0xc9a64a,M.PLAIN)),
      part(0,.8,0,.08,1,long-1.6,STEEL,M.METAL)]})
  for(let i=0;i<n;i++){
    const at=(i-(n-1)/2)*long/n,parts=[],hulls=[],bow=a=>vec(Math.sin(a)*(w/2+.1),1.3+Math.cos(a)*2.4,at)
    for(let k=0;k<5;k++){
      const a=bow((k/5-.5)*Math.PI*.98),b=bow(((k+1)/5-.5)*Math.PI*.98),l=link(a,b,1,0xa8c4c6,M.GLASS,'box'),q=rot(0,0,Math.atan2(a.x-b.x,b.y-a.y))
      parts.push({...l,q,s:vec(.05,l.s.y,long/n-.12)},{...link(a,b,.12,STEEL,M.METAL),p:l.p.clone().setZ(at-long/n/2)})
      hulls.push({p:l.p.clone(),s:vec(.12,l.s.y,long/n),q})
    }
    members.push({id:'hood'+i,mass:.8,hp:44,joint:0,brittle:true,on:['walls'],parts,hulls})
  }
  members.push({id:'sign',mass:.3,hp:40,on:[],hulls:[box(w/2+1,1.9,long/2,.3,3.8,.3)],parts:[part(w/2+1,1.7,long/2,.16,3.4,.16,DARK,M.METAL),part(w/2+1,3.6,long/2,2,.16,2,0x9c1f3e,M.GLOW,rot(TAU/4),'barrel'),
    kit.sign('METRO',w/2+1,3.6,long/2+.1,1.5,.42,0xffffff),kit.sign('METRO',w/2+1,3.6,long/2-.1,1.5,.42,0xffffff,rot(0,Math.PI))]})
  kit.structure({name:'Metro entrance',category:'structure',x,z,yaw:0,members})
}

// ---- art ----
// Three works of a workshop of our own, see tools/models/meridian-art.mjs.
function work(name,color,mass,slim=.5){
  const [,,,w,h,d]=MERIDIAN[name]
  return (kit,x,z)=>{kit.prop('sculpture',x,z,vec(w*slim,h,d*.8),[model(name,color,M.METAL)],ID,null,.45).mass=mass}
}
const knot=work('arKnot',0xb4392c,6),ribbon=work('arRibbon',0xffffff,4),wave=work('arWave',0xffffff,2.4,.95)
function blades(kit,x,z){
  for(const [u,v,h,c,turn] of [[-1.6,.4,7.2,0xd0582a,0],[1.2,-.9,5.4,0xe7dfca,2.1],[.9,1.8,4.1,0x2f7f86,4]])
    kit.prop('sculpture',x+u,z+v,vec(1.3,h*.9,1.3),[blade(h,c)],rot(0,turn),null,.45).mass=h*.16
}
function cairn(kit,x,z){
  const parts=[]
  let y=0
  for(const [i,r] of [1.5,1.15,1.3,.85,.95,.5].entries()){
    parts.push(part(Math.sin(i*2.2)*.22,y+r*.62,Math.cos(i*1.7)*.2,r*2,r*1.3,r*1.8,[0xdcd6c8,0x8f9694,0xc7b08c][i%3],M.CONCRETE,rot(.08*Math.sin(i),i),'ball'))
    y+=r*1.12
  }
  kit.prop('sculpture',x,z,vec(2.2,y,2.2),parts,ID,null,.45).mass=9
}

// What stands where, from the middle of each lot. Towers and their doors stay free.
const LAYOUT={
  sail:[['pool',-28,30],['cafe',30,8],['grove',30,32],['grove',-32,-32],['art',-30,0],['bay',30,-20,-TAU/4]],
  net:[['grove',-31,-31],['cafe',31,-31],['pool',31,30],['metro',-31,31],['juice',0,38,0]],
  gardens:[['grove',-28,-30],['art',-2,-30],['grove',-30,34],['town',36,36,-TAU*3/8]],
  helix:[['art',-31,-31],['grove',31,-31],['cafe',31,31],['pool',-31,31],['opera',0,-38,TAU/2]],
  stack:[['grove',-31,-31],['pool',31,-31],['cafe',-31,31],['metro',32,31]],
  terraces:[['grove',32,32],['art',32,0],['pool',32,-31],['grove',-31,-34],['cafe',-33,35]],
  twins:[['grove',-30,-31],['cafe',0,33],['grove',30,-31],['art',0,-30],['night',-32,34,0]],
  wedge:[['grove',-32,-30],['pool',32,-31],['cafe',-32,32],['grove',32,32],['metro',0,36]],
  courts:[['cafe',-30,33],['grove',30,33]],
  exchange:[['grove',-32,-31],['art',32,-31],['cafe',32,31],['pool',-31,31],['metro',0,-34]],
  arcades:[['pool',-34,-30],['grove',34,-30],['grove',-34,30],['art',34,30],['town',34,0,-TAU/4]]
}
// Round paving, a ring of trees and four groves at the foot of the needle.
function needlePlaza(kit,{x,z},rng){
  for(const [i,[r,c,kind]] of [[34,0x5f5c57,SLABS],[33.2,0xb3ac9f,SETTS],[26,0x5f5c57,SLABS],[25.2,0xa08e74,SETTS]].entries())pave(kit,x,.262+i*.008,z,2*r,2*r,c,kind,'barrel')
  for(let i=0;i<12;i++){
    const a=(i+.5)/12*TAU,at=r=>[x+Math.sin(a)*r,z+Math.cos(a)*r]
    // The pavilion stands where the third one would.
    if(i!==2)kit.tree(...at(29.6),.8+rng()*.2,'linden')
    if(i%2)seat(kit,...at(23.6),a)
  }
  for(const u of [-1,1])for(const v of [-1,1])lawn(kit,x+u*36,z+v*36,13,13)
  pavilion(kit,x+33,z+4,'SKY DECK')
  screenWall(kit,x-34,z,TAU/4,'night','bay')
}
// Along the channel: broad steps to sit on, trees and benches.
function promenade(kit,{x0,x1,z0,z1}){
  const rng=seeded(4711+Math.round(z0)),mid=(x0+x1)/2
  pave(kit,mid+.5,.245,(z0+z1)/2,x1-x0-3,z1-z0-1,0xada08a)
  pave(kit,mid+1.4,.256,(z0+z1)/2,1.2,z1-z0-1,0x5f5c57)
  for(let z=z0+16,i=0;z<z1-12;z+=21,i++){
    kit.tree(x1-1.9,z,.8+rng()*.2,'plane')
    if(i%2)seat(kit,x1-3.4,z+9,-TAU/4)
    // Broad steps to sit on, with the view over the water.
    else for(let k=0;k<4;k++){
      const x=x0+2.7+k*.95,h=.36*(k+1)   // no higher than the player can step
      kit.solid(kit.box(x,.22+h/2,z+9,.95,h,13,k%2?STONE:EDGE,M.CONCRETE))
      if(k<3)kit.box(x-.16,.25+h,z+9,.56,.05,12.4,TIMBER,M.WOOD)
    }
  }
}

// Light stone inside the pavements, with a dark course every eleven metres.
const FLOORS=[0xb0a99c,0xa89c86,0x9ea2a0,0xb0a08a]
function floor(kit,{x,z},n){
  pave(kit,x,.245,z,87.6,87.6,FLOORS[n%FLOORS.length])
  for(let i=-3;i<=3;i++)pave(kit,...n%2?[x+i*12.4,.25,z,.6,87.6]:[x,.25,z+i*12.4,87.6,.6],0x5f5c57)
}

// Beds along the pavements and beside the ways to the doors, wherever no other thing
// of the lot stands. They are plain parts of the ground without a body.
const EDGE_AT=41.9,WAY=8.6,NEAR=[9.6,9.2]   // metres from the middle; half the room of a feature
const PLACES=[...[-32,-18.5,18.5,32].map(u=>[u,EDGE_AT,0,11,1.9]),...[-1,1].map(s=>[s*WAY,30,1,11,1.7])]
// The sides with room for a way between two beds, where the buildings leave it.
const WAYS={needle:[0,2,3],sail:[1,3],twins:[0,2],gardens:[0,2],arcades:[1,3],courts:[0],terraces:[1]}
function beds(kit,{x,z},taken,n,ways=[0,1,2,3]){
  for(let s=0;s<4;s++)for(const [i,[u,v,across,long,deep]] of PLACES.entries()){
    if(across&&!ways.includes(s))continue
    const q=rot(0,s*TAU/4),at=vec(u,0,v).applyQuaternion(q),[w,d]=(s+across)%2?[deep/2,long/2]:[long/2,deep/2]
    if(taken.some(([,dx,dz])=>Math.abs(at.x-dx)<NEAR[0]+w&&Math.abs(at.z-dz)<NEAR[1]+d))continue
    kit.fixed(...bed(x+at.x,.25,z+at.z,across?q.clone().multiply(rot(0,TAU/4)):q,long,deep,n*7+s*3+i))
  }
}

export function streets(kit,lots){
  const rng=seeded(90210)
  for(const [n,name] of ['needle',...Object.keys(LAYOUT)].entries()){
    floor(kit,lots[name],n)
    beds(kit,lots[name],LAYOUT[name]??[-1,1].flatMap(u=>[-1,1].map(v=>['lawn',u*36,v*36])),n,WAYS[name])
  }
  needlePlaza(kit,lots.needle,rng)
  for(const [name,list] of Object.entries(LAYOUT))for(const [kind,dx,dz,turn=0] of list){
    const x=lots[name].x+dx,z=lots[name].z+dz
    if(features[kind])features[kind](kit,x,z,rng);else screen(kit,x,z,rng,kind,turn)
  }
  for(const strip of kit.strips)if(strip.side===0&&strip.x1-strip.x0>6)promenade(kit,strip)
}
