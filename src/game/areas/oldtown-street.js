import {ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {bikeRack,bollard,cafe,planter} from '../street-furniture.js'
import {model} from './east-models.js'
import {laundry} from './oldtown-roofs.js'

// Loose things in the lanes and on the square. Each model stands on its own
// origin and looks along +z.
const iron=0x2b3236,wood=0x7a5236,cream=0xefe6d2,quarter=TAU/4
const canvas=[0xb23a2c,0x2f6d63,0xd3a03a,0x35587a,0x8a3a52]
// What the crates of a stall hold: apples and lemons, greens, oranges, cut
// flowers, roots, tomatoes with leeks.
const R='crateRound',L='crateLong',G='crateLeaf',B='flowerBucket'
const goods=[
  [[R,0xc2402a],[R,0xe0a63a],[R,0x8fae3c],[R,0xc2402a]],[[G,0x6d8b3a],[L,0x4f7a35],[G,0x9bb04f],[R,0x7c9a3f]],
  [[R,0xd9772e],[R,0xe8c35c],[L,0xe6c04a],[R,0xd9772e]],[[B,0xc7506f],[B,0xe0a63a],[B,0xf0e6da],[B,0x8a5c9a]],
  [[L,0xd9722a],[R,0x7d2f4a],[G,0x5f8038],[L,0xc9a878]],[[R,0xc23a22],[L,0xd8dcb0],[R,0xb08a55],[G,0x7a5a72]]
]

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
  const parts=[model('marketStall',canvas[n%canvas.length])],detail=[model('marketBulbs',0xffd9a0,M.GLOW)]
  goods[n%goods.length].forEach(([shape,color],i)=>{
    const x=(i-1.5)*.7
    if(shape!==B)parts.push(model(shape,color,M.PLAIN,{at:vec(x,.975,.4),q:rot(.18)}))
    else for(const [dx,z] of [[-.16,.12],[.17,.6]])parts.push(model(shape,color,M.PLAIN,{at:vec(x+dx,.9,z),q:rot(0,i+z*4)}))
  })
  return put('stall',3.2,2.7,2.3,.19,parts,detail,[part(0,.6,.42,2.9,1.2,1.1),part(0,2.42,0,3.2,.5,2.3),
    ...[-1.45,1.45].flatMap(x=>[-.85,.85].map(z=>part(x,1.15,z,.1,2.3,.1)))])
}
// Cast-iron post with a glazed lantern. It gives the quarter its name.
export function lanternPost(double=false){
  const parts=[model('lampPost',iron,M.METAL)]
  const head=(x,y)=>parts.push(model('lampGlow',0xffc46b,M.GLOW,{at:vec(x,y,0)}),model('lampHead',iron,M.METAL,{at:vec(x,y,0)}))
  if(double){
    parts.push(model('lampArms',iron,M.METAL))
    head(-.6,3.24);head(.6,3.24)
  }else head(0,3.38)
  // A lamp of the city like any other: it lights the ground below its head,
  // needs the mains and goes out when it is knocked over.
  return {...put('lamp',.32,4.2,.32,.16,parts,null),reach:0}
}
export function bench(){
  return put('bench',1.9,.98,.62,.07,[model('oldBench',wood,M.WOOD)],null)
}
// Casks and crates from the brewery and the cellars.
export function casks(n){
  const parts=[],spots=n%2?[[0,0],[.74,.1],[.36,.66]]:[[0,0],[-.72,.16]]
  for(const [i,[x,z]] of spots.entries())parts.push(model('cask',0x7d5433,M.WOOD,{at:vec(x,0,z),q:rot(0,i*1.7)}))
  if(n%2)parts.push(model('cask',0x7d5433,M.WOOD,{at:vec(.81,1.22,.3),q:rot(0,0,quarter),sy:.95}))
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
    if(!kit.city.props.some(o=>(o.p.x-x)**2+(o.p.z-z)**2<9))stand(kit,lanternPost(),x,z)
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
