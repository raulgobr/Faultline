import {ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {bikeRack,bollard,cafe,planter} from '../street-furniture.js'
import {laundry} from './oldtown-roofs.js'

// Loose things in the lanes and on the square. Each model stands on its own
// origin and looks along +z.
const iron=0x2b3236,wood=0x7a5236,cream=0xefe6d2,quarter=TAU/4
const canvas=[0xb23a2c,0x2f6d63,0xd3a03a,0x35587a,0x8a3a52]
const goods=[[0xc2402a,0xe0a63a],[0x6d8b3a,0x9bb04f],[0xd9772e,0xe8c35c],[0xc9b48a,0xa7763f],[0x7d3f6d,0xc7506f],[0x7f98a6,0xaebcc2]]

function stand(kit,m,x,z,turn=0,floor=.22){
  const o=kit.prop(m.kind,x,z,m.s,m.parts,rot(0,turn),m.detail?.length?m.detail:null,floor)
  o.mass=m.mass
  if(m.reach!==undefined)o.reach=m.reach
  if(m.hulls)o.hulls=placed(m.hulls,vec(0,-m.s.y*.5,0))
  return o
}
const put=(kind,w,h,d,mass,parts,detail,hulls)=>({kind,s:vec(w,h,d),mass,parts,detail,hulls})

// A market stall: counter with crates under a striped roof on four poles.
export function stall(n){
  const color=canvas[n%canvas.length],ware=goods[n%goods.length],parts=[],detail=[],lean=.32
  for(const x of [-1.45,1.45])for(const z of [-.85,.85])parts.push(part(x,1.15,z,.07,2.3,.07,wood,M.WOOD))
  parts.push(part(0,.86,.35,2.9,.08,1.1,wood,M.WOOD),part(0,.44,.86,2.86,.78,.04,color))
  for(const s of [-1,1]){
    parts.push(part(0,2.42,s*.55,3.2,.05,1.22,color,M.PLAIN,rot(s*lean)),part(0,2.14,s*1.13,3.2,.24,.03,color))
    for(let i=-2;i<=2;i+=2)detail.push(part(i*.64,2.45,s*.55,.64,.02,1.22,cream,M.PLAIN,rot(s*lean)),part(i*.64,2.14,s*1.146,.64,.23,.012,cream))
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.7
    parts.push(part(x,1.02,.42,.62,.24,.82,0xa77a4c,M.WOOD,rot(.18)))
    for(let k=0;k<6;k++)detail.push(part(x+(k%3-1)*.185,1.17-(k>2?.035:0),.42+(k>2?.17:-.17)+(k%3-1)*.03,.2,.19,.21,ware[(i+(k===4))&1],M.PLAIN,ID,'ball'))
  }
  detail.push(part(0,2.2,0,2.6,.05,.06,0xffd08a,M.GLOW),part(.9,.24,-.45,.62,.44,.5,0x9a7047,M.WOOD),part(-.7,.2,-.5,.5,.36,.5,0x8a6440,M.WOOD))
  return put('stall',3.2,2.7,2.3,.19,parts,detail,[part(0,.6,.42,2.9,1.2,1.1),part(0,2.42,0,3.2,.5,2.3),
    ...[-1.45,1.45].flatMap(x=>[-.85,.85].map(z=>part(x,1.15,z,.1,2.3,.1)))])
}
// Cast-iron post with a glazed lantern. It gives the quarter its name.
export function lanternPost(double=false){
  const parts=[part(0,.3,0,.3,.6,.3,iron,M.METAL,ID,'drum'),part(0,1.95,0,.11,2.9,.11,iron,M.METAL,ID,'drum')],detail=[part(0,.66,0,.22,.1,.22,iron,M.METAL,ID,'drum')]
  const head=(x,y)=>{
    parts.push(part(x,y+.27,0,.3,.42,.3,0xffc46b,M.GLOW),part(x,y+.58,0,.52,.24,.52,iron,M.METAL,ID,'cone'))
    detail.push(part(x,y+.04,0,.36,.06,.36,iron,M.METAL),part(x,y+.74,0,.07,.12,.07,iron,M.METAL,ID,'ball'))
    for(const s of [-1,1])for(const e of [-1,1])detail.push(part(x+s*.16,y+.27,e*.16,.03,.44,.03,iron,M.METAL))
  }
  if(double){
    parts.push(part(0,3.2,0,1.3,.07,.07,iron,M.METAL))
    head(-.6,3.24);head(.6,3.24)
  }else head(0,3.38)
  // A lamp of the city like any other: it lights the ground below its head,
  // needs the mains and goes out when it is knocked over.
  return {...put('lamp',.32,4.2,.32,.16,parts,detail),reach:0}
}
export function bench(){
  const parts=[],detail=[]
  for(let i=0;i<3;i++)parts.push(part(0,.46,-.16+i*.16,1.9,.05,.13,wood,M.WOOD))
  parts.push(part(0,.74,-.27,1.9,.1,.04,wood,M.WOOD),part(0,.9,-.3,1.9,.1,.04,wood,M.WOOD))
  for(const s of [-1,1])parts.push(part(s*.8,.23,0,.06,.46,.46,iron,M.METAL),part(s*.8,.7,-.28,.05,.52,.05,iron,M.METAL))
  return put('bench',1.9,.98,.62,.07,parts,detail)
}
// Casks and crates from the brewery and the cellars.
export function casks(n){
  const parts=[],spots=n%2?[[0,0],[.74,.1],[.36,.66]]:[[0,0],[-.72,.16]]
  for(const [x,z] of spots)parts.push(part(x,.45,z,.66,.9,.66,0x7d5433,M.WOOD,ID,'barrel'),
    part(x,.24,z,.69,.05,.69,iron,M.METAL,ID,'barrel'),part(x,.67,z,.69,.05,.69,iron,M.METAL,ID,'barrel'))
  if(n%2)parts.push(part(.36,1.24,.3,.9,.6,.6,0x7d5433,M.WOOD,rot(0,0,quarter),'barrel'))
  return put('casks',1.5,n%2?1.5:.92,1.4,.2,parts,null,[part(n%2?.36:-.36,.46,.25,1.4,.92,1.3)])
}
export function washing(n){
  return put('laundry',6.2,2.1,.3,.03,laundry(0,0,6,n).map(({cosmetic,detail,fadeTrim,...a})=>a),null,
    [part(-3,1,0,.1,2,.1),part(3,1,0,.1,2,.1),part(0,1.55,0,5.6,.7,.06)])
}
export function noticeBoard(kit){
  return put('board',1.7,2.3,.3,.09,[part(-.75,1.1,0,.1,2.2,.1,wood,M.WOOD),part(.75,1.1,0,.1,2.2,.1,wood,M.WOOD),
    part(0,1.45,0,1.5,1.1,.08,0x31483f),part(0,2.2,0,1.8,.1,.4,wood,M.WOOD)],
    // Two bills, and a plan of the quarter with its lanes, squares and gardens.
    [kit.sign('LANTERN QUARTER',0,1.8,.05,1.3,.2),part(-.5,1.36,.05,.3,.42,.01,cream),part(-.5,1.4,.057,.2,.16,.004,0xb23a2c),part(.2,1.32,.05,.86,.66,.01,0xe8dcc0),
      ...[[.02,1.5,.3,.12,0xc4543a],[.4,1.5,.32,.12,0xc4543a],[.02,1.3,.3,.14,0xd9b36a],[.42,1.28,.26,.1,0xc4543a],[.02,1.1,.3,.12,0x6d8b3a],[.4,1.1,.32,.12,0x6d8b3a]]
        .map(([x,y,w,h,c])=>part(x,y,.058,w,h,.004,c)),part(-.2,1.32,.058,.07,.6,.004,0x5f8fa3)])
}

// ---- where they stand ----
export function market(kit){
  // Two rows with an aisle between them, and a few single ones at the edge.
  let n=0
  for(const z of [-38,-32.4,-26.8,-21.2])for(const x of [567.8,573.6])stand(kit,stall(n++),x,z,x<570?quarter:-quarter)
  for(const x of [568.4,574.4])stand(kit,stall(n++),x,-11,Math.PI)
  // The other half has a roof over it.
  for(const z of [-34.4,-27,-19.6])for(const x of [600,606])stand(kit,stall(n++),x,z,x<603?quarter:-quarter)
  for(const [x,z] of [[565.6,-44.6],[610.4,-44.6],[584,-44.6]])stand(kit,lanternPost(true),x,z)
  for(const [x,z] of [[566.4,-5],[578.6,-15.6],[594,-11],[580.4,-3.4],[595.6,-3.4],[578.4,-34]])stand(kit,lanternPost(),x,z)
  for(const a of [0,1,2,3]){
    const turn=a*quarter,p=vec(0,0,6.4).applyAxisAngle(vec(0,1,0),turn)
    stand(kit,bench(),584+p.x,-24+p.z,turn+Math.PI)
  }
  stand(kit,noticeBoard(kit),590.5,-45.4,Math.PI)
  stand(kit,casks(1),566.2,-15.6);stand(kit,casks(0),579.6,-9)
  for(const [x,z,k] of [[579.4,-39.4,1.2],[590.4,-39,1.15],[570.6,-3.4,1.1],[602.6,-8.2,1.2]])kit.tree(x,z,k,'plane')
}
// Tables in a line, the first at (x,z), the road toward -x before the turn.
export function terrace(kit,x,z,count,dx,dz,turn,color){
  for(let i=0;i<count;i++)stand(kit,cafe(kit.rng,color),x+dx*i,z+dz*i,turn)
}
export function lanterns(kit,x0,z0,x1,z1,count){
  for(let i=0;i<count;i++){
    const t=count>1?i/(count-1):.5,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t
    // The lamps and signals of the street come first.
    if(!kit.city.props.some(o=>Math.hypot(o.p.x-x,o.p.z-z)<3))stand(kit,lanternPost(),x,z)
  }
}
export const furnish={
  stall:(kit,x,z,turn,n=0)=>stand(kit,stall(n),x,z,turn),
  lantern:(kit,x,z,double=false,turn=0)=>stand(kit,lanternPost(double),x,z,turn),
  bench:(kit,x,z,turn=0)=>stand(kit,bench(),x,z,turn),
  casks:(kit,x,z,n=0,turn=0)=>stand(kit,casks(n),x,z,turn),
  washing:(kit,x,z,turn=0,n=0)=>stand(kit,washing(n),x,z,turn),
  planter:(kit,x,z,turn=0,length=1.8)=>stand(kit,planter(kit.rng,length),x,z,turn),
  bikes:(kit,x,z,turn=0)=>stand(kit,bikeRack(kit.rng),x,z,turn),
  bollard:(kit,x,z)=>stand(kit,bollard(),x,z),
  board:(kit,x,z,turn=0)=>stand(kit,noticeBoard(kit),x,z,turn)
}
