import {vec,rot,part,link,placed,seeded,seededChoice,ID,TAU,MAT as M} from './common.js'
import {inscriptions} from './labels.js'

// The shapes of a petrol station, in metres from the middle of its lot with
// the street at +Z and Y counted from the pavement. Every loose piece is given
// from its foot and tumbles about its own centre. Nothing here has any effect
// on the game: petrol.js puts the pieces into the city and sets them on fire.
const white=0xe4e5df,pale=0xc9ccc8,steel=0x8d9496,iron=0x3a4246,dark=0x1d2326,rubber=0x15181a
const about=rot(0,Math.PI)
const box=(x,y,z,w,h,d,color,mat=M.PLAIN,q=ID,shape='box',param=0)=>part(x,y,z,w,h,d,color,mat,q,shape,param)
const words=(name,x,y,z,w,h,color,q=ID)=>part(x,y,z,w,h,.012,color,M.SIGN,q,'box',inscriptions.indexOf(name))
const tube=(points,width,color,mat=M.PLAIN)=>points.slice(1).map((b,i)=>link(vec(...points[i]),vec(...b),width,color,mat))

function piece(role,x,y,z,s,parts,{mass,detail=[],q=ID,hulls,...rest}){
  const middle=vec(0,-s.y*.5,0)
  return {kind:'forecourt',role,p:vec(x,y+s.y*.5,z),s,q,mass,parts:placed(parts,middle),
    streetDetail:placed(detail,middle),...hulls&&{hulls:placed(hulls,middle)},...rest}
}

export const PUMP={w:.98,h:1.84,d:.56,rise:.18}
function pump(x,z,number,look){
  const {w,h,d}=PUMP
  const parts=[
    box(0,.06,0,w,.12,d,dark),
    box(0,.52,0,w-.04,.82,d-.08,white),
    box(0,.965,0,w-.02,.09,d-.04,look.main),
    box(0,1.36,0,w-.03,.72,d-.12,iron),
    box(0,1.77,0,w+.04,.14,d,look.main),
    box(0,1.845,0,w-.06,.02,d-.1,look.second)
  ]
  const detail=[]
  for(const s of [-1,1]){
    const face=s>0?ID:about,out=s*(d*.5-.06)
    parts.push(box(0,1.5,out+s*.004,.5,.27,.03,0x86b3a6,M.GLOW))
    detail.push(
      box(0,1.5,out,.6,.37,.026,dark),
      words('46-20',0,1.56,out+s*.022,.38,.09,0x0d1715,face),words('3-59',0,1.44,out+s*.022,.3,.08,0x0d1715,face),
      words(number,s*.38,1.77,out+s*.075,.09,.1,look.ink,face),
      box(-.0,.54,out+s*.032,.5,.42,.01,look.main),words('FUEL',0,.6,out+s*.045,.38,.13,look.ink,face),
      box(.36*s,1.42,out+s*.02,.13,.2,.03,dark),box(.36*s,1.46,out+s*.037,.09,.05,.01,0xbfd0cf)
    )
    // Three nozzles in their holsters, and the hoses that hang from the head.
    for(let i=0;i<3;i++){
      const nx=(i-1)*.27,grip=[0x2f7d46,0x23282b,0xd9a524][i]
      parts.push(box(nx,1.06,out+s*.045,.15,.24,.12,dark))
      detail.push(box(nx,1.08,out+s*.12,.06,.2,.07,grip),
        link(vec(nx,1.0,out+s*.13),vec(nx,.9,out+s*.06),.028,steel,M.METAL))
    }
    for(const side of [-1,1])detail.push(...tube([[side*.46,1.72,out+s*.02],[side*.6,1.62,out+s*.09],[side*.63,.75,out+s*.13],
      [side*.52,.36,out+s*.16],[side*.36,.42,out+s*.15],[side*.27,.98,out+s*.11]],.034,rubber))
  }
  return piece('pump',x,PUMP.rise,z,vec(w,h,d),parts,{mass:.36,detail})
}

// The roof over the pumps: eight trays of sheet steel, two on every column.
const TRAY={w:4.1,h:.92,d:6.6},SOFFIT=4.62
function tray(i,j,look){
  const {w,h,d}=TRAY,x=(i-1.5)*w,z=(j-.5)*d,end=i===0?-1:i===3?1:0,edge=j?1:-1
  const parts=[
    box(0,h-.06,0,w,.07,d,0x74797a,M.ROOF),
    box(0,.04,0,w,.05,d,white),
    box(0,.44,-d*.24,w,.62,.13,0x5c6468,M.METAL),box(0,.44,d*.24,w,.62,.13,0x5c6468,M.METAL),
    box(0,.44,0,.13,.5,d,0x5c6468,M.METAL)
  ]
  const detail=[]
  for(const s of [-1,1]){
    parts.push(box(0,.006,s*d*.235,1.5,.03,.62,0xfff4de,M.GLOW))
    detail.push(box(0,.012,s*d*.235,1.62,.03,.74,pale))
  }
  const rim=(px,pz,length,turn)=>{
    const at=(up,out,height,color,mat,thick=.06)=>part(px+Math.sin(turn)*out,up,pz+Math.cos(turn)*out,length,height,thick,color,mat,rot(0,turn))
    parts.push(at(h*.5,0,h,white,M.PLAIN,.1),at(h*.68,.07,.4,look.main,M.PLAIN),at(.1,.07,.09,look.glow,M.GLOW))
    detail.push(at(h*.42,.075,.045,look.second,M.PLAIN))
  }
  rim(0,edge*(d*.5-.05),w,edge>0?0:Math.PI)
  if(end)rim(end*(w*.5-.05),0,d,end*Math.PI/2)
  // The name stands on the long sides, and once on each end.
  if(i===(edge>0?1:2))parts.push(words(look.name,edge*(w*.5),h*.68,edge*(d*.5+.055),look.name.length*.34,.31,look.ink,edge>0?ID:about))
  if(end&&j===(end>0?0:1))parts.push(words(look.name,end*(w*.5+.055),h*.68,-edge*d*.5,look.name.length*.34,.31,look.ink,rot(0,end*Math.PI/2)))
  return piece('canopy',x,SOFFIT,z,vec(w,h,d),parts,{mass:.95,detail,bay:[i<2?0:1,j]})
}
function column(i,j,look){
  const x=(i-.5)*TRAY.w*2,z=(j-.5)*7
  return piece('column',x,PUMP.rise,z,vec(.4,SOFFIT-PUMP.rise,.4),[
    box(0,2.22,0,.3,4.44,.3,white),box(0,.62,0,.38,1.24,.38,look.main),box(0,1.27,0,.4,.07,.4,look.second),
    box(0,4.32,0,.46,.22,.46,pale)
  ],{mass:.42,bay:[i,j],detail:[
    box(.0,.95,.235,.17,.46,.14,0xb3261c,M.PLAIN,ID,'drum'),box(0,1.22,.235,.06,.1,.06,dark),
    words(String(i+2*j+1),0,1.75,.158,.16,.24,look.main),words(String(i+2*j+1),0,1.75,-.158,.16,.24,look.main,about),
    box(0,.03,0,.52,.06,.52,iron,M.METAL)
  ]})
}
function guard(x,z){
  const post=s=>link(vec(0,0,s*.4),vec(0,.86,s*.4),.09,0xd8a71f)
  return piece('guard',x,PUMP.rise,z,vec(.1,.95,.94),[post(-1),post(1),link(vec(0,.9,-.44),vec(0,.9,.44),.09,0xd8a71f)],
    {mass:.05,detail:[-1,1].map(s=>box(0,.52,s*.4,.096,.14,.096,dark,M.PLAIN,ID,'drum'))})
}
function bin(x,z,look){
  return piece('bin',x,PUMP.rise,z,vec(.5,1.02,.42),[box(0,.5,0,.48,1,.4,iron),box(0,.99,0,.5,.06,.42,look.main)],{mass:.03,detail:[
    box(0,.8,.2,.34,.13,.02,dark),box(.14,1.08,0,.03,.14,.24,0x2f6f9c),box(-.14,1.05,0,.16,.1,.16,0x2f6f9c)
  ]})
}

// The shop. Panels of 3.3 m carry three roof slabs, so a wall that goes takes
// the roof above it along.
export const SHOP={w:9.9,d:6,h:3.1}
const PANE=0x9fb3b5
function goods(rng,width,height,depth,shelves,face=1){
  const list=[],tint=[0xb93a2c,0xe0b23b,0x2f6d9b,0x3f8a52,0xd9d7cd,0x7b3f86,0xd96f2a,0x20303b]
  for(let k=0;k<shelves;k++)for(let x=-width*.5+.16;x<width*.5-.1;){
    const w=.16+rng()*.2,h=(height/shelves)*(.45+rng()*.32)
    list.push(box(x+w*.5,(k+.09)*height/shelves+h*.5,face*depth,w-.02,h,.2,seededChoice(rng,tint)))
    x+=w
  }
  return list
}
function shopWalls(look,rng){
  const {w,d,h}=SHOP,span=w/3,list=[]
  const wall=(name,x,z,width,turn,parts,detail,more)=>list.push(
    piece(name,x,0,z,vec(width,h,.16),parts,{mass:name==='glazing'?.38:1.15,detail,q:rot(0,turn),...more}))
  const frame=width=>[box(0,.17,0,width,.34,.14,look.main),box(0,h-.24,0,width,.48,.14,iron),
    box(-width*.5+.04,h*.5,0,.08,h,.12,iron),box(width*.5-.04,h*.5,0,.08,h,.12,iron)]
  // Front: two wide windows and a door that stands open.
  for(const i of [0,2]){
    const poster=i?[0xc43a29,'ICE']:[0x2b6b3f,'COFFEE']
    wall('glazing',(i-1)*span,d*.5,span,0,[...frame(span),box(0,h*.5,0,.06,h-.4,.1,iron),
      box(-span*.25,1.48,0,span*.5-.08,2.26,.03,PANE,M.GLASS),box(span*.25,1.48,0,span*.5-.08,2.26,.03,PANE,M.GLASS)],[
      box(span*.25,1.35,.05,.82,.6,.015,poster[0]),words(poster[1],span*.25,1.42,.062,.58,.17,0xf2eee0),
      box(-span*.25,.86,.05,1.1,.34,.015,look.second),words('OPEN',-span*.25,.86,.062,.62,.18,look.main)
    ],{bay:[i]})
  }
  wall('glazing',0,d*.5,span,0,[box(0,h-.24,0,span,.48,.14,iron),box(-span*.5+.04,h*.5,0,.08,h,.12,iron),box(span*.5-.04,h*.5,0,.08,h,.12,iron),
    ...[-1,1].flatMap(s=>[box(s*1.2,1.24,.03,.78,2.36,.03,PANE,M.GLASS),box(s*.82,1.25,.03,.05,2.4,.05,iron),box(s*1.2,.05,.03,.8,.1,.05,iron)])],[
    words('SHOP',0,h-.24,.08,1.35,.33,0xf4f0e2),box(0,2.52,.05,span-.2,.07,.12,steel,M.METAL)
  ],{bay:[1],hulls:[box(0,h-.24,0,span,.48,.14,iron),...[-1,1].map(s=>box(s*1.24,1.25,0,.8,2.5,.14,iron))]})
  // Back: brickwork outside, coolers full of bottles inside.
  for(let i=0;i<3;i++)wall('wall',(i-1)*span,-d*.5,span,0,[box(0,h*.5,-.02,span,h,.14,look.brick,M.BRICK),
    box(0,1.2,.1,span-.12,2.1,.09,0xdfeaee,M.GLOW),box(0,2.32,.1,span-.1,.16,.12,look.main)],[
    ...goods(rng,span-.2,2,.2,4).map(a=>({...a,p:a.p.clone().add(vec(0,.18,0))})),
    ...[-1,0,1].map(s=>box(s*(span-.14)*.5,1.2,.33,.05,2.16,.05,dark))
  ],{bay:[i]})
  for(const s of [-1,1])for(const t of [-1,1]){
    const open=s<0&&t>0,bay=s<0?0:2
    wall(open?'glazing':'wall',s*w*.5,t*d*.25,d*.5,s*Math.PI/2,open?[...frame(d*.5),box(0,1.48,0,d*.5-.14,2.26,.03,PANE,M.GLASS)]:
      [box(0,h*.5,0,d*.5,h,.15,look.brick,M.BRICK),box(0,.24,.0,d*.5,.48,.17,iron)],open?[]:[
      box(0,2.1,.085,d*.5-.6,.7,.02,look.main),words('AIR WATER',0,2.1,.1,1.7,.24,look.ink)],{bay:[bay]})
  }
  return list
}
function shopRoof(i,look){
  const {w,d,h}=SHOP,span=w/3,deep=d+1.3,end=i-1
  const parts=[box(0,.13,.3,span,.24,deep,0x767c7d,M.ROOF),box(0,.3,.3+deep*.5,span,.6,.12,white),box(0,.36,.37+deep*.5,span,.3,.06,look.main),
    box(0,.05,.42+deep*.5,span,.05,.05,look.glow,M.GLOW),box(0,.3,.3-deep*.5,span,.5,.1,pale),
    box(0,.0,.3,1.9,.03,.5,0xfff0d4,M.GLOW)]
  if(end)parts.push(box(end*span*.5,.3,.3,.1,.58,deep,white))
  if(!end)parts.push(words(look.name,0,.36,.41+deep*.5,Math.min(span-.3,look.name.length*.3),.24,look.ink))
  else parts.push(box(.2,.66,-.8,1.5,.82,1.1,0xaab0b0,M.LOUVER),box(.2,1.08,-.8,.8,.06,.8,iron,M.VENT,ID,'drum'))
  return piece('roof',end*span,h,0,vec(span,.62,deep),parts,{mass:1.6,bay:[i]})
}
function shelf(x,z,rng){
  return piece('goods',x,.03,z,vec(2.7,1.42,.62),[box(0,.7,0,2.7,1.4,.07,pale),box(0,.06,0,2.7,.12,.6,iron),
    box(0,.5,0,2.66,.03,.56,pale),box(0,.95,0,2.66,.03,.5,pale)],{mass:.16,detail:[...goods(rng,2.6,1.38,.15,3),...goods(rng,2.6,1.38,.15,3,-1)]})
}
function counter(x,z,look){
  return piece('goods',x,.03,z,vec(.72,1.35,2.2),[box(0,.48,0,.66,.96,2.2,0x8a6a45,M.WOOD),box(0,.99,0,.74,.06,2.24,dark)],{mass:.14,detail:[
    box(0,1.17,-.5,.3,.28,.36,iron),box(-.16,1.25,-.5,.02,.2,.28,0x9fc4d6,M.GLOW),box(.05,1.2,.62,.34,.36,.4,0x5b6266,M.METAL),
    box(-.345,.55,0,.02,.6,2.0,look.main)
  ]})
}

// The tall price board. Drivers come along the street, so it faces both ways.
function priceBoard(x,z,look){
  const parts=[box(0,3.2,0,.26,6.4,1.96,dark),box(0,5.45,0,.32,1.6,2.06,look.main),box(0,6.32,0,.34,.14,2.1,look.second),
    box(0,.16,0,.5,.32,2.1,0x9b9c97,M.CONCRETE)]
  const detail=[],rows=[['REGULAR','3-59'],['SUPER','4-19'],['DIESEL','3-95'],['AIR WATER','0-00']]
  for(const s of [-1,1]){
    const q=rot(0,s*Math.PI/2),on=(name,up,along,w,h,color)=>words(name,s*.142,up,-s*along,w,h,color,q)
    parts.push(words(look.name,s*.166,5.55,0,1.84,.42,look.ink,q),words('FUEL',s*.166,5.02,0,.9,.26,look.second,q))
    rows.forEach(([name,price],k)=>{
      const up=4.2-k*.72
      detail.push(box(s*.134,up,0,.012,.6,1.8,0x2b3235))
      parts.push(on(name,up,-.44,.8,.2,0xe9e7dc),on(price,up,.46,.72,.38,k<3?0xffc45a:0x7fd0c0))
    })
  }
  return piece('board',x,0,z,vec(.34,6.4,2.06),parts,{mass:.62,detail})
}
function airPost(x,z,look){
  return piece('air',x,0,z,vec(.52,1.5,.4),[box(0,.7,0,.46,1.4,.34,look.main),box(0,1.44,0,.52,.12,.4,white),box(0,.05,0,.56,.1,.44,iron)],{mass:.09,detail:[
    box(0,1.12,.175,.3,.2,.02,0xbcd6cf,M.GLOW),words('AIR WATER',0,.86,.176,.38,.08,look.ink),
    ...[-1,1].map(s=>part(s*.27,.72,0,.34,.05,.34,s<0?0xc23a27:0x2c67a0,M.PLAIN,rot(0,0,Math.PI/2),'ring')),
    ...tube([[.28,.5,0],[.34,.12,.12],[.2,.04,.44],[-.22,.03,.5]],.026,rubber)
  ]})
}
function vents(x,z){
  return piece('vents',x,0,z,vec(1.3,4.3,.14),[-1,0,1].flatMap(s=>[link(vec(s*.42,0,0),vec(s*.42,4.1,0),.075,pale,M.METAL),
    box(s*.42,4.2,0,.17,.16,.17,iron,M.METAL,ID,'drum')]).concat(box(0,1.1,0,1.2,.07,.07,iron,M.METAL),box(0,3,0,1.2,.07,.07,iron,M.METAL)),{mass:.07})
}
function gasCage(x,z){
  const parts=[box(0,.75,-.3,1.9,1.5,.04,iron,M.LOUVER),box(0,1.5,0,1.94,.06,.66,iron,M.METAL),box(0,.05,0,1.94,.1,.66,iron,M.METAL)]
  for(const x of [-.94,.94])parts.push(box(x,.75,.3,.05,1.5,.05,iron,M.METAL))
  const detail=[0,1].flatMap(k=>[-.66,-.22,.22,.66].flatMap(x=>[box(x,.38+k*.68,0,.36,.48,.36,k?0xc7602b:0x3a6f9e,M.PLAIN,ID,'barrel'),
    box(x,.66+k*.68,0,.16,.07,.16,steel,M.METAL,ID,'drum')]))
  for(let i=0;i<9;i++)detail.push(box(-.8+i*.2,.76,.31,.018,1.42,.018,steel,M.METAL))
  return piece('cage',x,0,z,vec(1.94,1.52,.68),parts,{mass:.24,detail})
}
function crates(x,z,rng){
  const parts=[box(0,.07,0,1.7,.14,.8,0x8d6a44,M.WOOD)]
  for(let k=0;k<3;k++)for(let i=0;i<4-k;i++)parts.push(box((i-(3-k)*.5)*.42+rng()*.03,.29+k*.28,rng()*.04,.39,.26,.56,k===1?0x3f7fa8:i%2?0xc9d8dc:0x5b94b6))
  return piece('goods',x,0,z,vec(1.7,1,.8),parts,{mass:.13})
}

// Ground: tarmac, a slab that petrol cannot soak into, islands and paint. The
// islands are mounted as ground and leave with it when a crater opens. The
// arena takes only what is deeper than a metre for ground.
export const ISLAND={z:3.5,d:1.04}
function ground(plan,rng){
  const {canopy,shop,tanks,lot}=plan,[cx,cz]=canopy,[sx,sz]=shop,[tx,tz]=tanks,list=[]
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
    for(const s of [-1,1])list.push(box(cx,.1,z+s*(ISLAND.d*.5+.005),10.6,.14,.03,0xd2a227))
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
    list.push(part(tx,.058,z,1.12,.012,1.12,[0x3b8450,0x24292c,0xd4a526,0xb5402c][i],M.PLAIN,ID,'drum'),part(tx,.064,z,.84,.02,.84,0x32353a,M.VENT,ID,'drum'))
  }
  if(plan.bays)for(let i=0;i<=plan.bays;i++)paint(plan.park[0]+i*2.7,plan.park[1],.11,4.8)
  return list
}

const looks={
  tide:{name:'TIDEFUEL',main:0x117d82,second:0xf1b23c,glow:0x55e0dc,ink:0xf4f2e6,brick:0x9b8a78},
  kitti:{name:'KITTIWAKE',main:0xdca71c,second:0x1d2c50,glow:0xffc640,ink:0x1c2436,brick:0x8c5a47},
  red:{name:'REDSHANK',main:0xb93222,second:0xefe9da,glow:0xff5a3c,ink:0xf6f1e4,brick:0xa9a297}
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
  at([...shopWalls(look,rng),...[0,1,2].map(i=>shopRoof(i,look)),shelf(-2.9,.35,rng),shelf(.2,.35,rng),counter(3.6,.4,look),
    crates(-3.2,SHOP.d*.5+.95,rng)],sx,sz)
  pieces.push(priceBoard(...plan.board,look),airPost(...plan.air,look),vents(...plan.vents),gasCage(...plan.cage))
  return {look,plan,pieces,ground:ground(plan,rng)}
}
