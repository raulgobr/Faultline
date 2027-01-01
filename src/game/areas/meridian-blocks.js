import {H,ID,MAT as M,TAU,part,rot,seeded} from '../common.js'
import {walls} from './docks-sheds.js'
import {garden,hedge,pergola} from './meridian-greens.js'

// The lower blocks of Meridian. They are ordinary buildings of kit.tower, with
// rooms, stairs and tenants, in other clothes: balconies, blades of steel or
// timber before the glass, arcades at the street and gardens on every roof.
const FRONT=.2                     // from the middle of a wall panel to its outside
const WHITE=0xece8df,DARK=0x2f383c,TIMBER=0xa87c50,TEAL=0x2f6f78,BRASS=0xb08d4c
const paint=a=>Object.assign(a,{cosmetic:true}),fine=a=>Object.assign(a,{cosmetic:true,detail:true,fadeTrim:1})

function block(kit,x,z,plan,site){
  const b=kit.tower(x,z,{...plan,site})
  b.neighborhood='Meridian'
  return b
}
// ---- fronts, hung on every wall panel ----
// A balcony with a glass front and plants that hang over its edge.
const balcony=(k,color=WHITE)=>[paint(part(0,.08,FRONT+.72,5.0,.16,1.5,color,M.CONCRETE)),paint(part(0,.68,FRONT+1.42,4.9,1.0,.04,0xa8c4c6,M.GLASS)),
  paint(part(0,1.2,FRONT+1.42,5,.05,.07,DARK,M.METAL)),
  ...k%3?[fine(part(k%2?1.5:-1.5,.36,FRONT+1.15,1.7,.42,.36,TIMBER,M.WOOD)),...hedge(k%2?1.5:-1.5,.53,FRONT+1.15,1.6,.46,.42,k%4?0x55743f:0x6a8a4a).map(fine)]:[]]
const blades=(color,n=3,deep=.55)=>Array.from({length:n},(_,i)=>paint(part((i-(n-1)/2)*5.2/n,H/2,FRONT+deep/2,.1,H,deep,color,M.METAL)))
const louvres=color=>[1.1,2.1,3.1].map(y=>paint(part(0,y,FRONT+.5,5.18,.07,.62,color,M.WOOD,rot(-.35))))
const sill=color=>paint(part(0,.02,FRONT+.2,5.24,.34,.5,color,M.CONCRETE))

// ---- roofs ----
// The parapet stays, machines and tanks make room for a garden.
function green(b,seed,{trees=5,over=null}={}){
  b.crown=b.crown.filter(a=>!a.cosmetic&&a.s.y<1.3&&Math.max(a.s.x,a.s.z)>b.dx*1.5&&(Math.abs(a.p.x-b.x)>b.w*.44||Math.abs(a.p.z-b.z)>b.d*.44))
  b.crown.push(...garden({x:b.x,z:b.z,y:b.top,w:b.w-1.6,d:b.d-1.6,seed,trees}))
  if(over)b.crown.push(...over(b))
}
const sun=b=>[-1,0,1].map(i=>paint(part(b.x+i*7,b.top+.45,b.z+b.d*.22,6.3,.8,1.7,0xb9bbb6,M.METAL,ID,'solarRow')))

// Four towers of 12, 8, 5 and 3 storeys around each other: a stair of gardens. Below
// the roof of its neighbour a side has no balconies: there is no room for them.
const BESIDE=[{0:8,2:5,3:3},{2:12},{0:12},{1:12}]   // storeys of the neighbour by side
function terraces(kit,{x,z}){
  const kind={kind:'office',name:'TERRACE GARDENS',color:TEAL},gap=.7
  const plans=[[0,0,4,4,12,[1]],[0,18.2+gap,4,3,8,[0,1,3]],[0,-18.2-gap,4,3,5,[1,2,3]],[-18.2-gap,0,3,4,3,[0,2,3]]]
  for(const [k,[dx,dz,nx,nz,levels,fronts]] of plans.entries()){
    const b=block(kit,x+4+dx,z+dz,{nx,nz,levels,style:k%2,fronts},{...kind,tint:[0xb4cdc9,0xdfd9cc,0xa9c2c4,0xd9d2c2][k]})
    walls(b,({f,n,side,add})=>{if(f>(BESIDE[k][side]??0))add((f+n+k)%2?balcony(f*3+n+k):[sill(WHITE)])})
    green(b,k+1,{trees:k?6:4,over:k===1?b=>pergola(b.x-4,b.top+.12,b.z):null})
  }
}
// The exchange: black steel, brass blades and the figures of the day all round.
function exchange(kit,{x,z}){
  const b=block(kit,x,z,{nx:6,nz:5,levels:7,style:5},{kind:'civic',name:'EXCHANGE',color:DARK,tint:0x38444a})
  walls(b,({f,n,side,add})=>{
    if(f===2)add([paint(part(0,1.9,FRONT+.62,5.2,2.3,.3,0x10161a,M.METAL)),...figures(f*7+n*3+side*5)])
    else if(f)add(blades(BRASS,4,.5))
  })
  green(b,9,{trees:3,over:sun})
}
// Rows of green and red figures: bars and arrows, for nobody reads them.
function figures(seed){
  const out=[]
  for(let row=0;row<2;row++)for(let i=0;i<4;i++){
    const up=(seed*7+i*5+row*3)%5>1,c=up?0x5fe08a:0xff6a4d,u=-1.95+i*1.3,y=1.45+row*.85
    out.push(paint(part(u-.2,y,FRONT+.79,.55+((seed+i)%3)*.12,.2,.02,c,M.GLOW)),paint(part(u+.38,y+(up?.04:-.04),FRONT+.79,.2,.2,.02,c,M.GLOW,rot(0,0,TAU/8))))
  }
  return out
}
// Three low blocks around a court, timber in front of the windows.
function courts(kit,{x,z}){
  const site={kind:'office',name:'GREEN COURT',color:0x4d6b3f,tint:0xe3dccd}
  const plans=[[-24,3,3,7,4],[24,3,3,7,4],[0,-26,5,3,5]]
  for(const [k,[dx,dz,nx,nz,levels]] of plans.entries()){
    const b=block(kit,x+dx,z+dz,{nx,nz,levels,style:1},site)
    walls(b,({f,n,add})=>{if(f)add((n+f)%3?[...louvres(TIMBER),sill(WHITE)]:balcony(f+n))})
    green(b,20+k,{trees:6,over:k===2?sun:null})
  }
  court(kit,x,z+4,24,34)
}
// The court itself: a lawn with a path across, a long pool and trees.
function court(kit,x,z,w,d){
  const rng=seeded(515)
  kit.box(x,.265,z,w,.02,d,0xb9a78c,M.PAVING).param=3
  for(const s of [-1,1])kit.box(x+s*7,.29,z,8,.05,d-4,0x6f8f4c,M.GRASS)
  kit.box(x,.3,z,2.2,.05,d-9,0x274d55,M.WATER)
  for(const s of [-1,1])kit.box(x+s*1.25,.32,z,.3,.2,d-8.6,0xb8b0a0,M.CONCRETE)
  for(let i=0;i<4;i++)for(const s of [-1,1])kit.tree(x+s*(7.6+rng()),z-11+i*7.4,.62+rng()*.2)
}
// Two long blocks over an arcade, with a lane of cafes between them.
function arcades(kit,{x,z}){
  for(const [k,s] of [-1,1].entries()){
    const b=block(kit,x,z+s*18.5,{nx:8,nz:3,levels:5,style:4},{kind:'office',name:'ARCADES',color:0x7c4a34,tint:k?0xd8c3a0:0xc9a98a})
    walls(b,({f,side,add})=>{
      if(side%2)return f&&add([sill(WHITE)])
      if(f===1)add([part(0,.1,FRONT+1.6,5.2,.34,3.2,WHITE,M.CONCRETE),paint(part(0,.8,FRONT+3.1,5.2,.9,.05,0xa8c4c6,M.GLASS))])
      else if(f)add([sill(WHITE),...blades(0x8a5a3c,2,.4)])
      else add([part(-2.6,1.95,FRONT+2.9,.62,3.9,.62,WHITE,M.CONCRETE,ID,'drum'),paint(part(0,3.62,FRONT+2.9,5.2,.5,.5,WHITE,M.CONCRETE)),
        fine(part(0,3.4,FRONT+1.6,.5,.07,.5,0xffdfa8,M.GLOW,ID,'drum'))])
    })
    green(b,40+k,{trees:7,over:b=>pergola(b.x+6,b.top+.12,b.z)})
  }
}
// The Grand Hotel: two quiet blocks in a park with a pool.
function gardens(kit,{x,z}){
  for(const [k,s] of [-1,1].entries()){
    const b=block(kit,x+s*21,z-s*10,{nx:4,nz:4,levels:5+k,style:0},{kind:'office',name:'GRAND HOTEL',color:BRASS,tint:0xb9d0ce})
    walls(b,({f,n,add})=>{if(f)add(balcony(f*5+n*2+k))})
    green(b,60+k,{trees:4})
  }
  const px=x+20,pz=z+20
  kit.box(px,.27,pz,24,.05,17,0xa87c50,M.WOOD)
  kit.box(px,.32,pz,17,.12,8.4,0xe9e4d8,M.CONCRETE)
  kit.box(px,.39,pz,16.2,.06,7.6,0x2f8f9e,M.WATER)
}

export function blocks(kit,lots){
  terraces(kit,lots.terraces)
  exchange(kit,lots.exchange)
  courts(kit,lots.courts)
  arcades(kit,lots.arcades)
  gardens(kit,lots.gardens)
}
