import {F,HERE,bx,dice,kit,letters,quad} from './hospital-tools.mjs'
import {Mesh,lathe,pod,sheet,steps,vertex} from '../../src/game/automotive-mesh.js'

// Fruit and vegetables of the market halls, piece by piece, and the crates,
// slates and scales around them. Single pieces lie around their own middle.
const round=(profile,n=7)=>lathe(profile,n)
const star=(r,y,n=5,wide=.35)=>{
  const m=new Mesh()
  for(let i=0;i<n;i++){
    const a=i*6.283/n,b=a+wide,c=a-wide
    m.tri(vertex([0,y,0],[0,1,0]),vertex([Math.sin(b)*r*.4,y+.002,Math.cos(b)*r*.4],[0,1,0]),vertex([Math.sin(a)*r,y-.003,Math.cos(a)*r],[0,1,0]))
    m.tri(vertex([0,y,0],[0,1,0]),vertex([Math.sin(a)*r,y-.003,Math.cos(a)*r],[0,1,0]),vertex([Math.sin(c)*r*.4,y+.002,Math.cos(c)*r*.4],[0,1,0]))
  }
  return m
}
const stalk=(y,h=.014,lean=.004)=>kit.bar([0,y,0],[lean,y+h,0],.0022,4,false)
const apple=(skin,r=.04)=>[[skin,round([[0,-.85*r],[.75*r,-.6*r],[r,.05*r],[.72*r,.68*r],[.3*r,.76*r],[0,.55*r]])],[F.SOIL,stalk(.55*r)]]
const citrus=(skin,r=.041)=>[[skin,round([[0,-r],[.75*r,-.66*r],[r,0],[.75*r,.66*r],[0,r]])]]
const lemon=()=>[[F.YELLOW,round([[0,-.046],[.02,-.03],[.0285,0],[.02,.03],[.006,.044],[0,.049]]).turned(2,1.35)]]
const tomato=()=>[[F.RED,round([[0,-.024],[.033,-.015],[.038,.005],[.022,.022],[0,.017]])],[F.GREEN,star(.022,.0225)],[F.GREEN,stalk(.02,.011)]]
const potato=rng=>[[F.SAND,pod([0,0,0],[rng(.06,.085),rng(.045,.056),rng(.05,.062)],.92,7,5)]]
const onion=()=>[[F.TERRACOTTA,round([[0,-.03],[.031,-.016],[.036,.004],[.018,.026],[.004,.04],[0,.05]])]]
const aubergine=()=>[[F.GLOSS_BLACK,round([[0,-.1],[.03,-.085],[.038,-.045],[.026,.03],[.018,.078]]).turned(0,1.45)],[F.GREEN,round([[.0205,.055],[.02,.078],[.007,.084],[.005,.108],[0,.109]],6).turned(0,1.45)]]
const pepper=skin=>[[skin,sheet(steps(0,6.283,9),steps(-1.5,1.5,4),(u,v)=>{
  const c=Math.cos(v)**.55*(.036+.005*Math.cos(3*u))
  return [Math.sin(u)*c,Math.sin(v)*.044-(v>1.2?.006*(v-1.2)/.3:0),Math.cos(u)*c]
},{h:.01,k:.01})],[F.GREEN,star(.014,.0385,5,.6)],[F.GREEN,stalk(.036,.022,.006)]]
const carrot=()=>{
  const root=round([[0,-.1],[.011,-.03],[.017,.045],[0,.061]],6).turned(0,1.5708)
  const green=new Mesh()
  for(let i=0;i<4;i++)green.add(kit.tubeMesh([[0,0,.055],[(i-1.5)*.01,.006+i%2*.006,.1],[(i-1.5)*.026,.002,.16+i%3*.012]],t=>.0026+.004*Math.sin(t*3),{n:3,caps:false}))
  return [[F.ORANGE,root],[F.LEAF,green]]
}
// A head of lettuce or cabbage: leaves with a wavy rim around a firm heart.
const head=(rng,r=.095,leaf=F.LEAF,heart=F.LEAF)=>{
  const m=new Mesh()
  for(const [ring,n,open] of [[0,5,1],[1,4,.6]])for(let i=0;i<n;i++){
    const a=i*6.283/n+ring*.6+rng(-.2,.2),wave=rng(0,6)
    m.add(sheet(steps(-1,1,4),steps(0,1,3),(u,v)=>{
      const lift=v*(1.25-open*.72),out=r*(.12+open*Math.sin(v*1.7)*.95),t=a+u*(.75-.2*ring)*Math.sin(.4+v*2.2)
      const ruffle=v*v*.011*Math.sin(u*9+wave)
      return [Math.sin(t)*(out+ruffle),lift*r*.95+ruffle*.8-.03,Math.cos(t)*(out+ruffle)]
    }))
  }
  return [[leaf,m.add(m.reversed())],[heart,pod([0,.022,0],[r*1.1,r*1.15,r*1.1],1,7,5)]]
}
const cauliflower=rng=>{
  const m=new Mesh()
  for(let i=0;i<11;i++){
    const a=i*2.4,k=Math.sqrt(i/11)
    m.add(pod([Math.sin(a)*k*.062,.05-.05*k*k+.02,Math.cos(a)*k*.062],[.058,.05,.058],1,5,3))
  }
  const [leaves]=head(rng,.1)
  return [[F.CREAM,m],leaves]
}
const banana=()=>[[F.YELLOW,kit.tubeMesh(steps(-.75,.75,4).map(a=>[Math.sin(a)*.115,-Math.cos(a)*.115+.1,0]),t=>.0055+.013*Math.sin(Math.PI*Math.min(1,.12+t*.86))**.6,{n:5,caps:false})],
  [F.BLACK,kit.bar([-.0785,.0155,0],[-.086,.026,0],.0055,4)]]
const hand=()=>kit.gather([-2,-1,0,1,2].flatMap(i=>kit.place(banana(),{at:[Math.abs(i)*.004,Math.abs(i)*-.006,i*.03],pitch:i*.12})))
const loaf=()=>[[F.SAND,pod([0,0,0],[.11,.075,.24],.85,9,6)],[F.CREAM,kit.gather([-.06,0,.06].map(z=>[F.CREAM,pod([0,.028,z],[.075,.022,.012],1,6,4).turned(1,.5)]))[0][1]]]
const pumpkin=r=>[[F.ORANGE,sheet(steps(0,6.283,30),steps(-1.5,1.5,7),(u,v)=>{
  const rib=1-.085*Math.abs(Math.cos(u*5))**6,c=Math.cos(v)**.7*rib
  return [Math.sin(u)*c*r,Math.sin(v)*r*.72-(v>1.1?(v-1.1)*.09*r/.4:0),Math.cos(u)*c*r]
},{h:.01,k:.01})],[F.OLIVE,kit.tubeMesh([[0,r*.6,0],[.006,r*.78,.004],[.028,r*.95,.01]],t=>r*(.11-.05*t),{n:6})]]

const kinds={
  APPLES:{make:()=>apple(F.RED),gap:.079,layers:3},PEARS:{make:()=>apple(F.OLIVE,.037),gap:.074,layers:3},LIMES:{make:()=>citrus(F.GREEN,.031),gap:.063,layers:3},
  ORANGES:{make:()=>citrus(F.ORANGE),gap:.082,layers:3},LEMONS:{make:lemon,gap:.068,layers:3},TOMATOES:{make:tomato,gap:.075,layers:3},
  POTATOES:{make:potato,gap:.07,layers:3},ONIONS:{make:onion,gap:.07,layers:3},AUBERGINE:{make:aubergine,gap:.082,deep:.2,layers:2},
  PEPPERS:{make:(rng,i)=>pepper([F.RED,F.YELLOW,F.GREEN][i%3]),gap:.081,layers:2},CARROTS:{make:carrot,gap:.04,deep:.3,layers:2},
  LETTUCE:{make:rng=>head(rng),gap:.18,layers:1},CABBAGE:{make:rng=>head(rng,.088,F.GREEN,F.LEAF),gap:.168,layers:1},CAULI:{make:cauliflower,gap:.19,layers:1},
  BANANAS:{make:hand,gap:.21,deep:.17,layers:2},BREAD:{make:loaf,gap:.122,deep:.25,layers:2}
}
// What fills a crate of w x d metres: layers that close packed fruit makes.
function heap(name,w,d,rng){
  const {make,gap,deep=gap*.88,layers}=kinds[name],out=[]
  let count=0
  for(let k=0;k<layers;k++){
    const nx=Math.max(1,Math.floor((w-gap*.1)/gap)-k%2),nz=Math.max(1,Math.floor((d-deep*.1)/deep)-(k?1:0))
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      // Of the lowest layer only the rim shows, the highest is broken into.
      if(k===0&&layers>1&&i&&j&&i<nx-1&&j<nz-1||k>1&&rng()<.45){count++;continue}
      const turn=deep>gap*1.5?rng(-.13,.13):rng(0,6.283),loose=deep>gap*1.5?.07:.35
      out.push(...kit.place(make(rng,count++),{at:[(i-(nx-1)/2)*gap+(j%2-.5)*gap*.3+rng(-.004,.004),.045+k*gap*.62+rng(-.004,.004),(j-(nz-1)/2)*deep],yaw:turn,pitch:rng(-loose,loose),roll:rng(-loose,loose)}))
    }
  }
  return kit.gather(out)
}
// A crate of thin boards, open at the top, its foot at y=0.
export function crate(w,d,h=.13){
  const m=new Mesh(),t=.009
  for(const s of [-1,1]){
    for(const [a,b] of [[.004,h*.46],[h*.54,h]]){
      m.add(bx(-w/2,w/2,a,b,s*d/2-t/2,s*d/2+t/2,.0025))
      m.add(bx(s*w/2-t/2,s*w/2+t/2,a,b,-d/2+.005,d/2-.005,.0025))
    }
    for(const u of [-1,1])m.add(bx(s*(w/2-.016)-.012,s*(w/2-.016)+.012,0,h+.022,u*(d/2-.016)-.012,u*(d/2-.016)+.012,.002))
  }
  m.add(quad([-w/2,.012,d/2],[w/2,.012,d/2],[w/2,.012,-d/2],[-w/2,.012,-d/2],[0,1,0]))
  const nails=new Mesh()
  for(const x of [-1,1])for(const y of [.25,.75])for(const e of [-.006,.006])nails.add(kit.disc(.0028,0,.0018,5,.0005).moved(x*(w/2-.016)+e,h*y,d/2+t/2))
  return [[F.WOOD,m],[F.STEEL,nails]]
}
// A slate with a price in chalk on a wooden stick, its foot at the origin.
export function slate(name,price,rng,scale=1){
  const w=.2,h=.128,wide=Math.min(.03,.145/(name.length*.9))
  return kit.place([[F.SLATE,bx(-w/2,w/2,.1,.1+h,-.004,.004,.001)],
    [F.WOOD,kit.border(kit.rect(w+.022,h+.022,.004,2,0,.1+h/2),kit.rect(w-.004,h-.004,0,1,0,.1+h/2),{z0:-.007,z1:.008,bevel:.002,back:true})],
    [F.WOOD,bx(-.006,.006,-.06,.1,-.004,.004,.001)],
    [F.WHITE,letters(name,{y:.185,z:.0046,h:wide*1.05,w:.13,rng})],[F.WHITE,letters(price,{y:.122,z:.0046,h:.048,w:.14,rng})],
    [F.WHITE,quad([-.07,.1765,.0046],[.07,.178,.0046],[.07,.1795,.0046],[-.07,.178,.0046],[0,0,1])]],{scale,roll:rng(-.06,.06)})
}
// Boards of the rack, the cloth of grass over its steps, crates in two rows.
export function stall(left,rng){
  const out=[],boards=new Mesh(),posts=new Mesh(),x0=-1.6,x1=1.84,prices=['1-20','0-95','2-40','1-85','3-10','0-60','1-49','2-75']
  for(let i=0;i<4;i++)boards.add(bx(x0,x1,.075+i*.118,.178+i*.118,1.535,1.558,.004))
  for(const x of [x0+.03,-.45,.7,x1-.03]){
    posts.add(bx(x-.03,x+.03,0,.55,1.475,1.535,.005))
    posts.add(bx(x-.03,x+.03,0,.86,.66,.72,.005))
    posts.add(kit.bar([x,.1,1.5],[x,.72,.72],.016,6))
  }
  for(const x of [x0+.012,x1-.012]){
    for(let i=0;i<4;i++)boards.add(bx(x-.011,x+.011,.075+i*.118,.178+i*.118,.67,1.53,.004))
    boards.add(bx(x-.011,x+.011,.56,.86,.67,1.03,.004))
  }
  out.push([F.WOOD,boards],[F.WOOD,posts],[F.GAP,quad([x0+.03,.02,1.44],[x1-.03,.02,1.44],[x1-.03,.55,1.44],[x0+.03,.55,1.44],[0,0,1])],
    [F.GREEN,bx(x0,x1,.555,.572,1.0,1.575,.004)],[F.GREEN,bx(x0,x1,.6,.86,1.0,1.016,.004)],[F.GREEN,bx(x0,x1,.855,.872,.65,1.03,.004)])
  // Blades of the cloth of grass hang over the front edge.
  const fringe=new Mesh()
  for(let x=x0;x<x1;x+=.021)fringe.tri(vertex([x,.572,1.576],[0,.3,1]),vertex([x+.02,.572,1.576],[0,.3,1]),vertex([x+.01+rng(-.006,.006),.528+rng(0,.012),1.584],[0,0,1]))
  out.push([F.GREEN,fringe])
  left.forEach((name,i)=>{
    const back=i>3,x=-1.17+(i%4)*.86,w=.8,d=.43,tilt=.24
    const here={at:[x,back?.885:.592,back?.84:1.315],pitch:tilt}
    out.push(...kit.place([...crate(w,d),...heap(name,w-.03,d-.03,rng)],here))
    if(back||i%2===0)out.push(...kit.place(slate(name,prices[(i*3+left.length)%8],rng),{at:[x+rng(-.2,.2),back?1.0:.7,back?.7:1.16],pitch:-.05}))
    else out.push(...kit.place(slate(name,prices[(i*5+1)%8],rng,.8),{at:[x+.16,.55,1.585],pitch:.05}))
  })
  return kit.gather(out)
}
// A dial scale on a chain: hook at the origin, pan below.
export function scale(){
  const out=[],face=new Mesh(),ticks=new Mesh()
  out.push(...kit.chain({from:[0,0,0],to:[0,-.3,0],drop:0,r:.0035}))
  out.push([F.STEEL,kit.tubeMesh(kit.arc(.025,-1.2,3.6,10,[0,-.325,0]),.004,{n:6})],[F.GREEN,kit.disc(.135,-.035,.03,28,.008).moved(0,-.48,0)],
    [F.CHROME,kit.turn([[.134,.02],[.14,.03],[.134,.04],[.124,.04],[.12,.032]],28).moved(0,-.48,0)])
  face.add(kit.disc(.122,.03,.034,28,.001).moved(0,-.48,0))
  for(let i=0;i<40;i++){
    const a=i*.1571,r=i%5?.104:.094,c=Math.cos(a),s=Math.sin(a),k=i%5?.0011:.002
    ticks.add(quad([s*r-c*k,-.48+c*r+s*k,.0352],[s*r+c*k,-.48+c*r-s*k,.0352],[s*.115+c*k,-.48+c*.115-s*k,.0352],[s*.115-c*k,-.48+c*.115+s*k,.0352],[0,0,1]))
  }
  out.push([F.WHITE,face],[F.BLACK,ticks],[F.BLACK,letters('KG',{y:-.535,z:.0352,h:.022,w:.16})],
    [F.RED,kit.plate([[-.004,-.02],[.004,-.02],[.0015,.095],[-.0015,.095]],{z0:.036,z1:.038}).turned(2,-.9).moved(0,-.48,0)],[F.BRASS,kit.disc(.01,.034,.043,10,.002).moved(0,-.48,0)])
  const rim=.17,pan=-.98
  for(let i=0;i<3;i++){
    const a=i*2.094+.5
    out.push([F.STEEL,kit.bar([0,-.63,0],[Math.sin(a)*rim,pan,Math.cos(a)*rim],.0028,4,false)])
  }
  out.push([F.STEEL,kit.bar([0,-.6,0],[0,-.64,0],.008,6)],[F.STEEL,kit.spin([[0,pan-.055],[.09,pan-.05],[.15,pan-.02],[.178,pan+.004],[.182,pan+.004],[.18,pan-.004],[.152,pan-.026],[.09,pan-.056],[0,pan-.061]],22)],
    [F.STEEL,kit.spin([[0,pan-.052],[.09,pan-.047],[.15,pan-.017],[.178,pan+.004]],22,{inward:true})])
  return kit.gather(out)
}
export const pumpkins=()=>kit.gather([...kit.place(pumpkin(.17),{at:[2.12,.125,1.32],yaw:.4}),...kit.place(pumpkin(.13),{at:[2.3,.095,1.62],yaw:1.4,pitch:.12}),...kit.place(pumpkin(.11),{at:[2.02,.32,1.4],yaw:2.4,pitch:.2})])
const lists=[['TOMATOES','PEPPERS','LEMONS','APPLES','LETTUCE','AUBERGINE','CARROTS','ORANGES'],['ORANGES','LIMES','ONIONS','POTATOES','CAULI','BANANAS','BREAD','PEARS']]

export function* stalls(){
  for(const [i,list] of lists.entries()){
    const rng=dice(77+i*13),parts=stall(list,rng)
    if(i===0)parts.push(...kit.place(scale(),{at:[-1.18,2.72,1.36]}))
    if(i===1)parts.push(...pumpkins())
    // Hundreds of fruits: working out the light between them takes minutes and the
    // game darkens such gaps itself.
    yield {name:'marketStall'+'AB'[i]+'+',box:HERE,parts:kit.gather(parts),shade:false}
  }
}
