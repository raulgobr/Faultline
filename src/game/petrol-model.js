import {vec,rot,part,placed,seeded,ID,TAU,MAT as M} from './common.js'
import {inscriptions} from './labels.js'
import {model,lettered} from './petrol-shapes.js'

// The shapes of a petrol station, in metres from the middle of its lot with
// the street at +Z and Y counted from the pavement. Every loose piece is given
// from its foot and tumbles about its own centre. Nothing here has any effect
// on the game: petrol.js puts the pieces into the city and sets them on fire.
// Most of a piece is one baked model in the colour of the brand, see
// petrol-shapes.js. Lamps, panes and lettering stay parts of their own.
const white=0xe4e5df,pale=0xc9ccc8,iron=0x3a4246
const about=rot(0,Math.PI)
const box=(x,y,z,w,h,d,color,mat=M.PLAIN,q=ID,shape='box',param=0)=>part(x,y,z,w,h,d,color,mat,q,shape,param)
const words=(name,x,y,z,w,h,color,q=ID)=>part(x,y,z,w,h,.012,color,M.SIGN,q,'box',inscriptions.indexOf(name))

function piece(role,x,y,z,s,parts,{mass,detail=[],q=ID,hulls,...rest}){
  const middle=vec(0,-s.y*.5,0)
  return {kind:'forecourt',role,p:vec(x,y+s.y*.5,z),s,q,mass,parts:placed(parts,middle),
    streetDetail:placed(detail,middle),...hulls&&{hulls:placed(hulls,middle)},...rest}
}

export const PUMP={w:.98,h:1.84,d:.56,rise:.18}
function pump(x,z,number,look){
  const {w,h,d}=PUMP,detail=[],parts=[model('petrolPump',look.main),box(0,1.852,0,w-.08,.02,d-.12,look.second)]
  for(const s of [-1,1]){
    // Seen from this side, x runs to the right and `out` towards the eye.
    const say=(name,x,y,out,w,h,color)=>detail.push(words(name,s*x,y,s*out,w,h,color,s>0?ID:about))
    parts.push(box(-.105*s,1.5,s*.2215,.53,.25,.01,0x86b3a6,M.GLOW))
    say('46-20',-.105,1.562,.234,.4,.1,0x0d1715);say('3-59',-.105,1.438,.234,.32,.085,0x0d1715)
    say(number,.4,1.777,.287,.075,.095,look.ink);say('FUEL',0,.6,.2685,.44,.15,look.ink)
    say('REGULAR',-.27,1.262,.2405,.16,.028,0xf4f2e6);say('SUPER',0,1.262,.2405,.12,.028,0xf4f2e6);say('DIESEL',.27,1.262,.2405,.13,.028,0x1c1d1c)
  }
  return piece('pump',x,PUMP.rise,z,vec(w,h,d),parts,{mass:.36,detail})
}

// The roof over the pumps: eight trays of sheet steel, two on every column.
const TRAY={w:4.1,h:.92,d:6.6},SOFFIT=4.62
function tray(i,j,look){
  const {w,h,d}=TRAY,x=(i-1.5)*w,z=(j-.5)*d,end=i===0?-1:i===3?1:0,edge=j?1:-1
  const parts=[
    box(0,h-.06,0,w,.07,d,0x74797a,M.ROOF),model('petrolTray',white),
    box(0,.44,-d*.24,w,.62,.13,0x5c6468,M.METAL),box(0,.44,d*.24,w,.62,.13,0x5c6468,M.METAL),
    box(0,.44,0,.13,.5,d,0x5c6468,M.METAL)
  ]
  const detail=[]
  for(const s of [-1,1])parts.push(box(0,.006,s*d*.235,1.5,.03,.62,0xfff4de,M.GLOW))
  const rim=(name,px,pz,length,turn)=>{
    const at=(up,out,height,color,mat)=>part(px+Math.sin(turn)*out,up,pz+Math.cos(turn)*out,length,height,.06,color,mat,rot(0,turn))
    parts.push({...model(name,look.main,M.PLAIN,rot(0,turn)),p:vec(px,h*.5,pz)},at(.1,.07,.09,look.glow,M.GLOW))
    detail.push(at(h*.42,.075,.045,look.second,M.PLAIN))
  }
  rim('petrolFascia',0,edge*(d*.5-.05),w,edge>0?0:Math.PI)
  if(end)rim('petrolFasciaEnd',end*(w*.5-.05),0,d,end*Math.PI/2)
  // The name stands on the long sides, and once on each end.
  const name=(x,z,q)=>parts.push(lettered(look.letters,x,h*.68,z,look.name.length*.34,.31,look.ink,q))
  if(i===(edge>0?1:2))name(edge*(w*.5),edge*(d*.5+.05),edge>0?ID:about)
  if(end&&j===(end>0?0:1))name(end*(w*.5+.05),-edge*d*.5,rot(0,end*Math.PI/2))
  return piece('canopy',x,SOFFIT,z,vec(w,h,d),parts,{mass:.95,detail,bay:[i<2?0:1,j]})
}
function column(i,j,look){
  const x=(i-.5)*TRAY.w*2,z=(j-.5)*7,number=String(i+2*j+1)
  return piece('column',x,PUMP.rise,z,vec(.4,SOFFIT-PUMP.rise,.4),[model('petrolColumn',look.main),box(0,1.268,0,.4,.07,.4,look.second)],
    {mass:.42,bay:[i,j],detail:[words(number,0,1.75,.167,.11,.16,look.main),words(number,0,1.75,-.167,.11,.16,look.main,about)]})
}
const guard=(x,z)=>piece('guard',x,PUMP.rise,z,vec(.1,.95,.94),[model('petrolGuard',0xd8a71f)],{mass:.05})
const bin=(x,z,look)=>piece('bin',x,PUMP.rise,z,vec(.5,1.02,.42),[model('petrolBin',look.main)],{mass:.03})

// The shop. Panels of 3.3 m carry three roof slabs, so a wall that goes takes
// the roof above it along.
export const SHOP={w:9.9,d:6,h:3.1}
const PANE=0x9fb3b5
function shopWalls(look){
  const {w,d,h}=SHOP,span=w/3,list=[]
  const wall=(name,x,z,width,turn,parts,detail,more)=>list.push(
    piece(name,x,0,z,vec(width,h,.16),parts,{mass:name==='glazing'?.38:1.15,detail,q:rot(0,turn),...more}))
  // Front: two wide windows and a door that stands open.
  for(const i of [0,2]){
    const poster=i?[0xc43a29,'ICE']:[0x2b6b3f,'COFFEE']
    wall('glazing',(i-1)*span,d*.5,span,0,[model('petrolWindow',look.main),
      box(-span*.25,1.48,0,span*.5-.08,2.26,.03,PANE,M.GLASS),box(span*.25,1.48,0,span*.5-.08,2.26,.03,PANE,M.GLASS)],[
      box(span*.25,1.35,.05,.82,.6,.015,poster[0]),words(poster[1],span*.25,1.42,.062,.58,.17,0xf2eee0),
      box(-span*.25,.86,.05,1.1,.34,.015,look.second),words('OPEN',-span*.25,.86,.062,.62,.18,look.main)
    ],{bay:[i]})
  }
  wall('glazing',0,d*.5,span,0,[model('petrolDoor',look.main),...[-1,1].map(s=>box(s*1.2,1.24,.03,.7,2.3,.03,PANE,M.GLASS))],[],
    {bay:[1],hulls:[box(0,h-.24,0,span,.48,.14,iron),...[-1,1].map(s=>box(s*1.24,1.25,0,.8,2.5,.14,iron))]})
  // Back: brickwork outside, coolers full of bottles inside.
  for(let i=0;i<3;i++)wall('wall',(i-1)*span,-d*.5,span,0,[box(0,h*.5,-.02,span,h,.14,look.brick,M.BRICK),model('petrolBack',look.main),
    box(0,1.2,.1,span-.12,2.1,.09,0xdfeaee,M.GLOW),model('petrolCooler',look.main)],[],{bay:[i]})
  for(const s of [-1,1])for(const t of [-1,1]){
    const open=s<0&&t>0,bay=s<0?0:2
    wall(open?'glazing':'wall',s*w*.5,t*d*.25,d*.5,s*Math.PI/2,open?[model('petrolSide',look.main),box(0,1.48,0,d*.5-.14,2.26,.03,PANE,M.GLASS)]:
      [box(0,h*.5,0,d*.5,h,.15,look.brick,M.BRICK),model('petrolSignWall',look.main)],open?[]:[words('AIR WATER',0,2.1,.1065,1.9,.3,look.ink)],{bay:[bay]})
  }
  return list
}
function shopRoof(i,look){
  const {w,d,h}=SHOP,span=w/3,deep=d+1.3,end=i-1
  const parts=[box(0,.13,.3,span,.24,deep,0x767c7d,M.ROOF),model('petrolShopRoof',look.main),
    box(0,.05,.42+deep*.5,span,.05,.05,look.glow,M.GLOW),box(0,.3,.3-deep*.5,span,.5,.1,pale),box(0,.0,.3,1.9,.03,.5,0xfff0d4,M.GLOW)]
  if(end)parts.push(box(end*span*.5,.3,.3,.1,.58,deep,white))
  if(!end)parts.push(lettered(look.letters,0,.36,.4+deep*.5,Math.min(span-.3,look.name.length*.3),.24,look.ink))
  else parts.push(box(.2,.66,-.8,1.5,.82,1.1,0xaab0b0,M.LOUVER),box(.2,1.08,-.8,.8,.06,.8,iron,M.VENT,ID,'drum'))
  return piece('roof',end*span,h,0,vec(span,.62,deep),parts,{mass:1.6,bay:[i]})
}
const shelf=(x,z,look)=>piece('goods',x,.03,z,vec(2.7,1.42,.62),[model('petrolShelf',look.main)],{mass:.16})
const counter=(x,z,look)=>piece('goods',x,.03,z,vec(.72,1.35,2.2),[model('petrolCounter',look.main)],{mass:.14})

// The tall price board. Drivers come along the street, so it faces both ways.
function priceBoard(x,z,look){
  const parts=[model('petrolBoard',look.main),model('petrolPrices',0xffc45a,M.GLOW),box(0,6.32,0,.35,.14,2.11,look.second)]
  const detail=[]
  for(const s of [-1,1]){
    const q=rot(0,s*Math.PI/2),on=(name,up,along,w,h,color)=>words(name,s*.1425,up,-s*along,w,h,color,q)
    parts.push(lettered(look.letters,s*.16,5.6,0,1.84,.3,look.ink,q),words('FUEL',s*.1665,5.02,0,.9,.26,look.second,q))
    ;['REGULAR','SUPER','DIESEL','AIR WATER'].forEach((name,k)=>detail.push(on(name,4.2-k*.72,-.4,.72,.18,0xe9e7dc)))
  }
  return piece('board',x,0,z,vec(.34,6.4,2.06),parts,{mass:.62,detail})
}
const airPost=(x,z,look)=>piece('air',x,0,z,vec(.52,1.5,.4),[model('petrolAir',look.main),box(0,1.15,.178,.28,.19,.006,0xbcd6cf,M.GLOW)],
  {mass:.09,detail:[words('AIR WATER',0,.86,.1805,.32,.07,look.main),words('0-00',0,1.15,.188,.2,.1,0x0d1715)]})
const vents=(x,z)=>piece('vents',x,0,z,vec(1.3,4.3,.14),[model('petrolVents',pale)],{mass:.07})
const gasCage=(x,z)=>piece('cage',x,0,z,vec(1.94,1.52,.68),[model('petrolCage',iron)],{mass:.24})
// On the slab in front of the shop.
const PORCH=.065
const crates=(x,z)=>piece('goods',x,PORCH,z,vec(1.7,1,.8),[model('petrolCrates',white)],{mass:.13})
const iceBox=(x,z)=>piece('goods',x,PORCH,z,vec(1.3,1.9,.78),[model('petrolIceBox',white)],{mass:.2,detail:[words('ICE',0,1.78,.3865,.42,.17,0xf4f6f6)]})

// Ground: tarmac, a slab that petrol cannot soak into, islands and paint. The
// islands are mounted as ground and leave with it when a crater opens. The
// arena takes only what is deeper than a metre for ground.
export const ISLAND={z:3.5,d:1.04}
function ground(plan,rng){
  const {canopy,shop,tanks,lot}=plan,[cx,cz]=canopy,[sx,sz]=shop,[tx,tz]=tanks,list=[]
  const here=(name,x,y,z,color)=>placed([model(name,color)],vec(x,y,z))[0]
  const paint=(x,z,w,d,color=0xdedbd0,turn=0)=>list.push(part(x,.052,z,w,.014,d,color,M.MARK,rot(0,turn)))
  list.push(box((lot.left+lot.right)*.5,.012,(lot.back+lot.front)*.5,lot.right-lot.left,.03,lot.front-lot.back,0x5a5c5e,M.ROAD))
  list.push(box(cx,.026,cz,17.6,.034,14.6,0xaaa79e,M.CONCRETE),box(sx,.024,sz+.1,SHOP.w,.05,SHOP.d+.2,0xb9b6ac),
    box(sx,.02,sz+SHOP.d*.5+.95,SHOP.w+.6,.09,1.7,0xb7b3a8,M.CONCRETE))
  for(let i=-1;i<=1;i++)list.push(box(cx+i*4.4,.045,cz,.03,.004,14.6,0x5d5b56))
  for(let i=-1;i<=1;i++)list.push(box(cx,.045,cz+i*3.6,17.6,.004,.03,0x5d5b56))
  for(const j of [-1,1]){
    const z=cz+j*ISLAND.z
    // High enough above the pavement to be a kerb that stops feet and wheels.
    list.push(part(cx,.09,z,10.6,.18,ISLAND.d,0xc4c0b5,M.CONCRETE))
    list.push(here('petrolIsland',cx,0,z,0xc4c0b5))
    for(const s of [-1,1])for(const t of [-1,1]){
      const bx=cx+t*2.7,bz=z+s*2.1
      paint(bx,bz+s*1.28,4.9,.1);paint(bx-2.45,bz,.1,2.5);paint(bx+2.45,bz,.1,2.5)
    }
  }
  // Drips under the engines, worst where most cars stop.
  for(let i=0;i<30;i++){
    const at=i%3,x=cx+(rng()<.5?-1:1)*(1.1+rng()*3.4),z=at<2?cz+(at?1:-1)*(ISLAND.z+(rng()<.5?-1:1)*(1.6+rng()*.9)):cz+(rng()-.5)*12,r=.1+rng()*rng()*.62
    const lay=(k,size,color)=>list.push(part(x+(rng()-.5)*r*.5,.0465+k*.0004+i*.00001,z+(rng()-.5)*r*.5,size*(1+rng()*.8),.003,size,color,M.PLAIN,rot(0,rng()*TAU),'drum'))
    lay(0,r*1.7,0x918e86);lay(1,r*1.2,0x827f78);lay(2,r*.8,0x75726c)
    if(i%2)lay(3,r*.36,0x4c4a47)
  }
  // Fillers of the tanks: iron covers in painted collars on their own slab.
  list.push(box(tx,.024,tz,3.1,.05,7.4,0x9d9a92,M.CONCRETE))
  for(let i=0;i<4;i++){
    const z=tz-2.55+i*1.7
    list.push(here('petrolLid',tx,.049,z,[0x3b8450,0x24292c,0xd4a526,0xb5402c][i]))
  }
  for(const s of [-1,1])for(const t of [-1,1])list.push(here('petrolDrain',cx+s*4.4,.008,cz+t*7.05,iron))
  if(plan.bays)for(let i=0;i<=plan.bays;i++)paint(plan.park[0]+i*2.7,plan.park[1],.11,4.8)
  return list
}

const looks={
  tide:{name:'TIDEFUEL',letters:'petrolNameTide',main:0x117d82,second:0xf1b23c,glow:0x55e0dc,ink:0xf4f2e6,brick:0x9b8a78},
  kitti:{name:'KITTIWAKE',letters:'petrolNameKitti',main:0xdca71c,second:0x1d2c50,glow:0xffc640,ink:0x1c2436,brick:0x8c5a47},
  red:{name:'REDSHANK',letters:'petrolNameRed',main:0xb93222,second:0xefe9da,glow:0xff5a3c,ink:0xf6f1e4,brick:0xa9a297}
}
// A square block, and a long strip along the quay.
const layouts={
  block:{canopy:[1.2,4.9],shop:[-2.6,-10.6],tanks:[12.4,-3.4],board:[-14.2,13.6],air:[-13.9,-2.2],vents:[14.2,-13.6],cage:[4.9,-8.6],
    park:[-14.2,-10.8],bays:0,lot:{left:-15.6,right:15.6,back:-15.6,front:15.6}},
  strip:{canopy:[2.4,2.8],shop:[-14.6,-3.4],tanks:[15.4,2],board:[19.6,8.4],air:[12.6,-5.2],vents:[19.4,-5.6],cage:[-8.1,-1.6],
    park:[-19.4,5.4],bays:3,lot:{left:-21,right:21,back:-6.9,front:11.6}}
}

// All pieces of one station, still around the origin.
export function buildStation({look:which,layout,seed=1}){
  const look=looks[which],plan=layouts[layout],rng=seeded(4100+seed*77)
  const [cx,cz]=plan.canopy,[sx,sz]=plan.shop,pieces=[]
  const at=(list,x,z)=>{for(const o of list){o.p.x+=x;o.p.z+=z;pieces.push(o)}}
  const roof=[],posts=[]
  for(let j=0;j<2;j++)for(let i=0;i<4;i++)roof.push(tray(i,j,look))
  for(let j=0;j<2;j++)for(let i=0;i<2;i++)posts.push(column(i,j,look))
  at(roof,cx,cz);at(posts,cx,cz)
  for(let j=0;j<2;j++)for(let i=0;i<2;i++)at([pump((i-.5)*4.4,(j-.5)*7,String(i+2*j+1),look)],cx,cz)
  for(const j of [-1,1])for(const i of [-1,1])at([guard(i*5.1,j*ISLAND.z)],cx,cz)
  at([bin(0,-ISLAND.z,look),bin(0,ISLAND.z,look)],cx,cz)
  at([...shopWalls(look),...[0,1,2].map(i=>shopRoof(i,look)),shelf(-2.9,.35,look),shelf(.2,.35,look),counter(3.6,.4,look),
    crates(-3.2,SHOP.d*.5+.95),iceBox(4.15,SHOP.d*.5+.6)],sx,sz)
  pieces.push(priceBoard(...plan.board,look),airPost(...plan.air,look),vents(...plan.vents),gasCage(...plan.cage))
  return {look,plan,pieces,ground:ground(plan,rng)}
}
