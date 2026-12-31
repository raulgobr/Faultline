import {vec,part,rot,link,ID,TAU,MAT as M,placed} from '../common.js'
import {WATER} from '../world.js'
import {CORAL,SUN,TEAL,SKY,ROSE,MINT,CREAM,WHITE,STEEL,WOOD,BULB,PAINTS,cosmetic,whole,hull,strings,hut,bench,bin,fence,parasol,deckchair,arch} from './pier-kit.js'
import {model,propCloseUp} from './pier-models.js'
import {stall} from './pier-stalls.js'
import {house,roofSign} from './pier-park.js'

// The side to the water: a beach and a wooden pier in the north, a promenade
// with a lighthouse and a bandstand in the south, and the boardwalk along both.
const LEFT=462,WALK={x0:484,x1:496},BEACH={z0:175.5,z1:331.5},PROMENADE={z0:340.5,z1:496.5}
const SAND=0xdcc596,PLANK=0xa58a68,DECK=.42
const Z=262                       // where the wooden pier leaves the beach

// The quay of a shore has a wall, piles, a parapet and a railing. A beach has not.
function openShore(kit){
  const {fixed}=kit.city
  for(let i=fixed.length-1;i>=0;i--){
    const {p,s}=fixed[i]
    if(Math.abs(p.x-LEFT)<1.4&&s.x<3&&p.z-s.z/2>=BEACH.z0-1&&p.z+s.z/2<=BEACH.z1+1)fixed.splice(i,1)
  }
}
function beach(kit){
  openShore(kit)
  const long=BEACH.z1-BEACH.z0,z=(BEACH.z0+BEACH.z1)/2
  kit.solid(kit.box((LEFT+WALK.x0)/2,.2,z,WALK.x0-LEFT,.24,long,SAND,M.CONCRETE))
  // It goes on into the water: steep enough to end before the boats, and so
  // thick that nobody sees under it at its ends.
  const run=13,drop=.3-WATER+.6,slope=Math.hypot(run,drop),lean=Math.atan2(drop,run),thick=5
  const along=(t,y,w,h,color)=>whole(kit.box(LEFT-run*t+Math.sin(lean)*(thick/2-y),.32-drop*t-Math.cos(lean)*(thick/2-y),z,w,h,long,color,M.CONCRETE,rot(0,0,lean)))
  // Dry, damp and wet sand in strips side by side, down to the waves.
  const wet=(.32-WATER-.5)/drop,strips=[[0,wet*.45,SAND],[wet*.45,wet*.75,0xcdb585],[wet*.75,wet,0xb0986c],[wet,1,0x94805c]]
  for(const [a,b,color] of strips)kit.solid(along((a+b)/2,0,slope*(b-a),thick,color))
  for(let i=0;i<26;i++){
    const t=(i+.5)/26,r=.5+kit.rng()*.9,x=LEFT-run*(.28+.6*kit.rng())
    if(i%3)continue
    kit.box(x,.32-drop*(LEFT-x)/run,BEACH.z0+t*long,r*1.6,r,r*1.3,[0x7b776e,0x6d6a64][i%2],M.WALL,rot(kit.rng(),kit.rng()*6,0),'rock')
  }
  for(let i=0;i<13;i++){
    const row=i%2,px=467.5+row*6+kit.rng()*2,pz=184+i*5.1+kit.rng()*1.5,color=PAINTS[i%6]
    parasol(kit,px,pz,color)
    deckchair(kit,px-1.3,pz-1.1,-Math.PI/2+.2,color)
    if(i%3===1)deckchair(kit,px-1.2,pz+1.1,-Math.PI/2-.15,PAINTS[(i+2)%6])
  }
  for(let i=0;i<9;i++)hut(kit,481.4,292+i*3.5,-Math.PI/2,PAINTS[i%6],{floor:.32})
  for(const at of [214,302])lifeguard(kit,470,at)
}
function lifeguard(kit,x,z){
  const parts=[part(0,2.1,0,2.2,.14,2.2,WOOD,M.WOOD),part(-.1,3,0,1.5,1.7,1.6,WHITE,M.WOOD),part(0,4,0,2.3,.14,2.3,CORAL,M.WOOD,rot(0,0,.1)),part(-.86,3.1,0,.04,.7,1.1,0x24333a,M.GLASS)]
  for(const s of [-1,1])for(const t of [-1,1])parts.push(link(vec(s*1.25,0,t*1.25),vec(s*.95,2.1,t*.95),.16,WHITE,M.WOOD))
  for(let i=0;i<5;i++)parts.push(part(1.5-i*.1,.35+i*.4,0,.1,.08,.8,WOOD,M.WOOD))
  const o=kit.prop('hut',x,z,vec(2.5,4.1,2.5),parts,ID,[part(0,4.6,0,.05,1.1,.05,WHITE,M.METAL,ID,'rod'),part(.35,4.95,0,.7,.42,.03,CORAL,M.PLAIN)],.3)
  o.mass=.6
}

function boardwalk(kit){
  const x=(WALK.x0+WALK.x1)/2,w=WALK.x1-WALK.x0
  for(const {z0,z1} of [BEACH,PROMENADE]){
    const z=(z0+z1)/2,long=z1-z0
    kit.solid(kit.box(x,DECK-.1,z,w,.2,long,PLANK,M.WOOD))
    for(const e of [WALK.x0+.12,WALK.x1-.12])kit.box(e,DECK+.03,z,.24,.08,long,0x7d644a,M.WOOD)
    // A strip of darker planks shows where people stroll.
    kit.box(x,DECK+.004,z,3.2,.012,long,0x8d7252,M.WOOD)
  }
  // Rails towards the beach, open where steps lead down to it.
  for(let i=0;i<11;i++){
    const z=182.5+i*14
    if(Math.abs(z-Z)<8)continue
    rail(kit,WALK.x0+.25,z,12.2,Math.PI/2)
  }
  const every=[...Array(6).keys()]
  for(const {z0} of [BEACH,PROMENADE]){
    strings(kit,every.map(i=>[486.2,z0+6+i*28.6]),{h:5.4,floor:DECK,mix:true,colors:[CORAL,SUN]})
    for(const i of every){
      bench(kit,487.6,z0+13+i*25,-Math.PI/2,[TEAL,CORAL,SUN][i%3])
      if(i%3===1)bin(kit,487.4,z0+15.6+i*25,CORAL)
    }
  }
  const stalls=[['HOT CORN',SUN,192],['LEMON ICE',MINT,214],['CANDY CLOUD',ROSE,286],['FRIED DOUGH',TEAL,318],['LEMON ICE',SKY,366],['HOT CORN',CORAL,434]]
  for(const [text,color,z] of stalls)stall(kit,493.4,z,-Math.PI/2,text,color,{floor:DECK})
  kit.place('Boardwalk',490,232,'crowd')
  kit.place('Boardwalk south',490,400,'crowd')
}
function rail(kit,x,z,long,yaw){
  const parts=[part(0,1.02,0,long,.1,.14,WHITE,M.WOOD),part(0,.58,0,long,.07,.07,WHITE,M.WOOD)],detail=[]
  for(let i=0;i<=5;i++)parts.push(part((i/5-.5)*(long-.1),.52,0,.12,1.04,.12,WHITE,M.WOOD))
  for(let i=0;i<5;i++)for(const s of [-1,1])detail.push(link(vec((i/5-.5)*long+.1,s>0?.12:.96,0),vec(((i+1)/5-.5)*long-.1,s>0?.96:.12,0),.05,WHITE,M.WOOD))
  const near=Array.from({length:5},(_,i)=>model('boardRail',WHITE,M.PLAIN,{at:vec((i-2)*long/5,0,0),sx:long/12.1}))
  propCloseUp(kit.prop('fence',x,z,vec(long,1.07,.14),parts,rot(0,yaw),detail,DECK),near).mass=.12
}

// The pier: bents of three piles in the sea, decks from one to the next, and a
// pavilion at the end. `reach` is how far it goes out from the shore.
function pier(kit){
  const x=470,w=9.2,step=9.5,n=6,members=[],bottom=-7
  for(let i=0;i<n;i++){
    const px=-6-i*step,parts=[],h=DECK-bottom-.3
    for(const s of [-1,0,1])parts.push(part(px,bottom+h/2,s*3.9,.44,h,.44,0x6b5440,M.WOOD,ID,'drum'))
    parts.push(part(px,DECK-.48,0,.4,.42,w,0x7d644a,M.WOOD))
    for(const s of [-1,1])parts.push(link(vec(px,bottom+3.2,s*3.9),vec(px,DECK-.7,0),.2,0x6b5440,M.WOOD))
    members.push({id:'bent'+i,parts,mass:3.4,on:[],hulls:[...[-1,0,1].map(s=>hull(px,bottom+h/2,s*3.9,.46,h,.46)),hull(px,DECK-.48,0,.4,.42,w)]})
  }
  const deck=(id,a,b,wide,on)=>{
    const c=(a+b)/2,l=Math.abs(b-a),parts=[part(c,DECK-.1,0,l,.2,wide,PLANK,M.WOOD)]
    for(const s of [-1,1]){
      parts.push(part(c,DECK-.36,s*(wide/2-.8),l,.34,.24,0x7d644a,M.WOOD),part(c,DECK+1.02,s*(wide/2-.12),l,.1,.12,WHITE,M.WOOD),part(c,DECK+.56,s*(wide/2-.12),l,.06,.06,WHITE,M.WOOD))
      for(let i=0,m=Math.round(l/2.4);i<=m;i++)parts.push(part(a+(b-a)*(i/m)*.98+(b-a)*.01,DECK+.5,s*(wide/2-.12),.11,1.02,.11,WHITE,M.WOOD))
      for(let i=0,m=Math.round(l/1.4);i<m;i++)parts.push(cosmetic(part(a+(b-a)*(i+.5)/m,DECK+1.14,s*(wide/2-.12),.12,.12,.12,BULB,M.GLOW,ID,'ball')))
    }
    members.push({id,parts,mass:l*wide*.05,on,hulls:[hull(c,DECK-.14,0,l,.28,wide),...[-1,1].map(s=>hull(c,DECK+.5,s*(wide/2-.12),l,1.1,.14))]})
  }
  deck('deck0',-1.5,-6,w,['bent0'])
  for(let i=1;i<n;i++)deck('deck'+i,-6-(i-1)*step,-6-i*step,i>n-2?15:w,['bent'+(i-1),'bent'+i])
  for(const m of members)if(m.on.length===2)m.needs=2
  // The pavilion on the wide end: eight posts, a round roof and a flag.
  const c=-6-(n-1.5)*step,posts=[],roof=[]
  for(let i=0;i<8;i++){
    const a=(i+.5)/8*TAU,q=rot(0,a)
    posts.push(part(c+Math.sin(a)*3.9,DECK+1.7,Math.cos(a)*3.9,.16,3.4,.16,WHITE,M.WOOD))
    roof.push(...placed([part(0,DECK+4.25,2.5,3.7,.1,5.1,i%2?TEAL:CREAM,M.PLAIN,rot(.4)),part(0,DECK+3.42,4.5,3.65,.5,.08,i%2?CREAM:CORAL,M.PLAIN)],vec(c,0,0),q))
    for(const t of [-.5,0,.5])roof.push(cosmetic(part(c+Math.sin(a+t*.5)*4.62,DECK+3.2,Math.cos(a+t*.5)*4.62,.15,.15,.15,BULB,M.GLOW,ID,'ball')))
  }
  roof.push(part(c,DECK+5.5,0,1.4,1,1.4,SUN,M.PLAIN,ID,'cone'),part(c,DECK+6.8,0,.07,2,.07,WHITE,M.METAL,ID,'rod'),part(c+.5,DECK+7.4,0,1,.55,.03,CORAL,M.PLAIN))
  members.push({id:'posts',parts:posts,mass:.7,on:['deck'+(n-1)]},{id:'roof',parts:roof,mass:1.3,on:['posts'],hulls:[hull(c,DECK+4.1,0,8.6,1.3,8.6)]})
  kit.structure({name:'The long pier',category:'structure',x,z:Z,yaw:0,members})
  arch(kit,481.2,Z,Math.PI/2,'THE LONG PIER',{w:10.4,h:5.8,color:TEAL,second:CORAL,name:'Pier gate',size:8.2})
  // From the boardwalk over the sand to the first bent.
  kit.solid(kit.box(476.2,DECK-.1,Z,16.4,.2,w,PLANK,M.WOOD))
  kit.place('The long pier',474,Z,'crowd')
}

// White with red bands, twenty-four metres, a lamp room with a gallery.
function lighthouse(kit,x,z){
  const bands=[[0,1.2,7.4,CREAM],[1.2,5.4,5.6,WHITE],[5.4,9.6,5.1,0xb8493c],[9.6,13.8,4.6,WHITE],[13.8,17.6,4.1,0xb8493c]]
  const stage=(k,extra=[])=>{const [a,b,d,color]=bands[k];return [part(0,(a+b)/2,0,d,b-a,d,color,M.PLAIN,ID,'barrel'),...extra]}
  const window=(y,r,turn)=>part(Math.sin(turn)*r,y,Math.cos(turn)*r,.7,1.1,.2,0x22303a,M.GLASS,rot(0,turn))
  const foot=[...stage(0),...stage(1,[part(0,2.4,2.74,1.3,2.4,.24,TEAL,M.WOOD),window(4.4,2.72,1.6)])]
  const lamp=[part(0,17.8,0,6,.4,6,CREAM,M.METAL,ID,'barrel'),part(0,19.4,0,2.8,2.8,2.8,0xffe3a4,M.GLOW,ID,'barrel'),part(0,21.4,0,3.9,1.5,3.9,0xb8493c,M.METAL,ID,'cone'),part(0,22.6,0,.1,1.6,.1,STEEL,M.METAL,ID,'rod'),part(0,18.95,0,5.6,.07,5.6,WHITE,M.METAL,ID,'ring')]
  for(let i=0;i<12;i++){const a=i/12*TAU;lamp.push(part(Math.sin(a)*2.7,18.5,Math.cos(a)*2.7,.07,1,.07,WHITE,M.METAL,ID,'rod'));if(i%2)lamp.push(part(Math.sin(a)*1.45,19.4,Math.cos(a)*1.45,.12,2.8,.12,STEEL,M.METAL,ID,'rod'))}
  lamp.push(part(0,18.98,2.72,5.4,.07,.07,WHITE,M.METAL),part(0,18.98,-2.72,5.4,.07,.07,WHITE,M.METAL),part(2.72,18.98,0,.07,.07,5.4,WHITE,M.METAL),part(-2.72,18.98,0,.07,.07,5.4,WHITE,M.METAL))
  lamp.splice(4,1)
  const box=(a,b,d)=>[hull(0,(a+b)/2,0,d*.74,b-a,d*.74),hull(0,(a+b)/2,0,d*.72,b-a,d*.72,rot(0,Math.PI/4))]
  kit.structure({name:'Brightwater Light',category:'structure',x,z,yaw:0,members:[
    {id:'foot',parts:foot,mass:46,on:[],hulls:box(0,5.4,5.6)},{id:'middle',parts:[...stage(2),...stage(3,[window(11.6,2.24,-.6)])],mass:38,on:['foot'],hulls:box(5.4,13.8,4.9)},
    {id:'neck',parts:stage(4,[window(15.8,2,1.9)]),mass:16,on:['middle'],hulls:box(13.8,17.6,4.1)},{id:'lamp',parts:lamp,mass:5,on:['neck'],hulls:box(17.6,22,4.4)}]})
  kit.place('Brightwater Light',x,z+7)
}
function bandstand(kit,x,z){
  const base=[part(0,.5,0,9.4,1,9.4,CREAM,M.CONCRETE,ID,'drum'),part(0,1.03,0,9.7,.1,9.7,WOOD,M.WOOD,ID,'drum')],posts=[],roof=[]
  for(let i=0;i<4;i++)base.push(part(0,.12+i*.24,5.5-i*.3,2.6,.24,.34,CREAM,M.CONCRETE))
  for(let i=0;i<8;i++){
    const a=i/8*TAU,q=rot(0,a+TAU/16)
    posts.push(part(Math.sin(a)*4.2,2.6,Math.cos(a)*4.2,.17,3.1,.17,WHITE,M.METAL,ID,'drum'))
    if(i!==7&&i!==0)posts.push(...placed([part(0,1.95,3.88,3.1,.08,.08,WHITE,M.METAL),part(0,1.4,3.88,3.1,.06,.06,WHITE,M.METAL)],vec(),q))
    roof.push(...placed([part(0,5.15,2.55,3.95,.1,5.2,i%2?MINT:CREAM,M.PLAIN,rot(.42)),part(0,4.2,4.72,3.9,.42,.08,i%2?CREAM:TEAL,M.PLAIN)],vec(),q))
    for(const t of [-.5,0,.5])roof.push(cosmetic(part(Math.sin(a+t*.52)*4.95,4,Math.cos(a+t*.52)*4.95,.14,.14,.14,BULB,M.GLOW,ID,'ball')))
  }
  roof.push(part(0,6.5,0,1.5,1,1.5,TEAL,M.PLAIN,ID,'cone'),part(0,7.5,0,.07,1.4,.07,WHITE,M.METAL,ID,'rod'))
  kit.structure({name:'Bandstand',category:'structure',x,z,yaw:-Math.PI/2,members:[{id:'base',parts:base,mass:14,on:[],hulls:[hull(0,.54,0,9.2,1.08,6.4),hull(0,.54,0,6.4,1.08,9.2)]},
    {id:'posts',parts:posts,mass:.9,on:['base'],hulls:Array.from({length:8},(_,i)=>hull(Math.sin(i/8*TAU)*4.2,2.6,Math.cos(i/8*TAU)*4.2,.2,3.1,.2))},{id:'roof',parts:roof,mass:1.5,on:['posts'],hulls:[hull(0,4.9,0,9,1.5,9)]}]})
}
function promenade(kit){
  const {z0,z1}=PROMENADE,x=(LEFT+WALK.x0)/2
  for(const [a,b] of [[z0+4,395],[405,z1-4]])kit.box(x+1.5,.24,(a+b)/2,12,.045,b-a,0x738a4b,M.GRASS)
  lighthouse(kit,473,482)
  bandstand(kit,474.5,400)
  for(let i=0;i<7;i++){
    const z=350+i*15.4
    if(Math.abs(z-400)<9)continue
    kit.tree(480.5,z,.7+.2*kit.rng())
    bench(kit,466,z+5,-Math.PI/2,[SKY,CORAL][i%2])
    // A bed of flowers in the lawn.
    const bed=[part(0,.12,0,3.6,.24,1.5,CREAM,M.CONCRETE)],bloom=[]
    for(let k=0;k<16;k++)bloom.push(part((k%8-3.5)*.42,.36+(k%3)*.05,(k>7?.35:-.35)+(k%2)*.12,.34,.3,.34,[CORAL,SUN,ROSE,WHITE][(k+i)%4],M.PLAIN,rot(0,k),'glass'))
    kit.prop('planter',473.5,z,vec(3.6,.5,1.5),bed,rot(0,Math.PI/2),bloom,.26).mass=1.4
  }
}

// ---- The row of houses across the street

// The grinning face in front of the fun house: panels on two posts.
function grin(kit,x,z){
  const face=[],posts=[]
  for(const s of [-1,1])posts.push(part(s*4.6,3.4,-.2,.7,6.8,.7,CREAM,M.WOOD))
  // The mouth is the way in, between two rows of teeth.
  const lip=[part(0,5.35,0,9.6,1.1,.6,0xb63c35,M.PLAIN)]
  for(let i=0;i<8;i++)lip.push(part((i-3.5)*1.12,4.45,.1,1.02,.86,.42,WHITE,M.PLAIN))
  for(const s of [-1,1])lip.push(part(s*5.1,3.1,0,1.1,5.6,.6,0xb63c35,M.PLAIN))
  face.push(part(0,9.6,-.05,12.4,8.4,.4,0xe7b98f,M.PLAIN,ID,'box'),part(0,14.6,-.1,13.2,2.3,.5,TEAL,M.PLAIN))
  for(const s of [-1,1])face.push(part(s*3.1,10.4,.24,3.3,.24,3.3,WHITE,M.PLAIN,rot(Math.PI/2),'barrel'),part(s*2.7,10.1,.42,1.5,.24,1.5,0x2b5e86,M.PLAIN,rot(Math.PI/2),'barrel'),
    part(s*2.6,10,.56,.7,.2,.7,0x14181a,M.PLAIN,rot(Math.PI/2),'barrel'),part(s*3.2,12.7,.3,3.7,.55,.3,0x7c3a2a,M.PLAIN,rot(0,0,s*-.22)),
    part(s*4.7,7.5,.26,2.2,.2,2.2,ROSE,M.PLAIN,rot(Math.PI/2),'barrel'))
  face.push(part(0,8.3,.7,1.9,1.9,1.9,CORAL,M.PLAIN,ID,'orb'),kit.sign('THE GRIN HOUSE',0,14.65,.18,11,1.35,SUN))
  for(let i=0;i<=16;i++)for(const y of [13.3,15.95])face.push(cosmetic(part((i/16-.5)*12.8,y,.2,.19,.19,.19,BULB,M.GLOW,ID,'ball')))
  kit.structure({name:'The Grin House',category:'structure',x,z,yaw:-Math.PI/2,members:[
    {id:'posts',parts:posts,mass:1.6,on:[],hulls:[-1,1].map(s=>hull(s*4.6,3.4,-.2,.7,6.8,.7))},
    {id:'lips',parts:lip,mass:1.4,on:['posts'],hulls:[hull(0,4.9,0,9.6,1.9,.6),...[-1,1].map(s=>hull(s*5.1,3.1,0,1.1,5.6,.6))]},
    {id:'face',parts:face,mass:2.8,on:['posts'],hulls:[hull(0,10.6,0,12.8,10.2,.7)]}]})
}
function row(kit){
  const hotel=house(kit,528,194,5,5,7,4,'HOTEL SEAFOAM','hotel',CORAL,0xefdcc4)
  roofSign(kit,hotel,'HOTEL SEAFOAM',3,CREAM,{h:2.6,back:0x93443a})
  const arcade=house(kit,524.5,230,4,6,2,2,'STARLIGHT ARCADE','arcade',SUN,0x7fb3ad)
  roofSign(kit,arcade,'STARLIGHT ARCADE',3,SUN,{h:2.5,back:0x3d4f7d})
  const fun=house(kit,530,266.5,5,5,2,2,'THE GRIN HOUSE','arcade',CORAL,0xd98f7c)
  grin(kit,515.2,266.5)
  const club=house(kit,527,305,5,5,3,4,'PEARL BALLROOM','cinema',SKY,0xd3c4dd)
  roofSign(kit,club,'PEARL BALLROOM',3,WHITE,{h:2.4,back:0x6b4f86})
  for(const [z,color] of [[211.5,SUN],[284.5,MINT],[321,ROSE]])stall(kit,515,z,-Math.PI/2,color===SUN?'RING TOSS':color===MINT?'LEMON ICE':'HOT CORN',color)
  for(const z of [213,249,287,323])kit.tree(547,z,.8+.3*kit.rng())
  strings(kit,[[546,222],[546,236],[546,250],[546,264],[546,278]],{h:4.8,mix:true,colors:[TEAL,SUN]})
  for(const [x,z] of [[543,216],[543.6,254],[543,290]])bench(kit,x,z,Math.PI/2,CORAL)
  return [arcade,fun]
}

export function shore(kit){
  beach(kit)
  boardwalk(kit)
  pier(kit)
  promenade(kit)
  row(kit)
}
