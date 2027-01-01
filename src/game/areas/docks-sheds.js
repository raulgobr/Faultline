// The buildings of Ironside Docks: old brick warehouses with stepped gables, long
// sheds of corrugated steel, the fish market, and the customs house with its clock.
// All of them are ordinary towers of one to three storeys that wear other clothes.
import {H,ID,MAT as M,TAU,part,placed,rot,vec} from '../common.js'
import {address} from '../boroughs.js'
import {FAR} from '../far-shore.js'
import {entrances} from '../floor-plan.js'
import {gear} from './docks-models.js'
import {customs,sheds} from './docks-plan.js'

const BRICK=0x77503f,CREAM=0xcfc5ac,DARK=0x2f3538,STEEL=0x8b8f8d,AMBER=0xffb35c,IVORY=0xe4dcc8
const SHEET=FAR.SHEET+.35
const paint=a=>Object.assign(a,{cosmetic:true}),fine=a=>Object.assign(a,{cosmetic:true,detail:true,fadeTrim:1})
const isPane=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
const sheet=(x,y,z,w,h,d,color,q=ID)=>part(x,y,z,w,h,d,color,M.FAR,q,'box',SHEET)
const FACE=.18,back=rot(0,Math.PI)      // from the middle of a wall panel to its outside
// Up close a whole panel of sheet steel has real ribs. It stays a box for whatever
// breaks it. Panels at a corner are narrower.
const ribbed=pane=>{
  const {x,y}=pane.s
  pane.near={shape:x>5?'shedSheet':'shedSheetEnd',x,y}
}

// The houses of a hall stand wall to wall, so there only the two ends have a door.
const frontsOf=(first,last)=>[0,2,...first?[3]:[],...last?[1]:[]]
// Calls `dress` for every wall panel: `side` 0 faces +z, 1 +x, 2 -z, 3 -x, `n` counts
// the bays from the left as one stands before them, `add` hangs parts on the wall. At a
// `door` one can walk in: that bay needs the glass of a porch, see openings.js.
export function walls(b,dress){
  const doors=entrances(b)
  for(const row of b.rows)for(const tile of row.tiles)if(tile.wall){
    const panes=tile.parts.filter(isPane)
    for(const pane of panes){
      const out=vec(0,0,1).applyQuaternion(pane.q),side=out.z>.5?0:out.x>.5?1:out.z<-.5?2:3
      const count=side%2?b.nz:b.nx,along=side%2?tile.j:tile.i
      const n=side===0||side===3?along:count-1-along
      const add=parts=>tile.parts.push(...placed(parts,vec(pane.p.x,b.base+row.f*H,pane.p.z),pane.q))
      dress({f:row.f,side,n,count,pane,tile,door:!row.f&&doors.some(d=>d.side===side&&d.i===tile.i&&d.j===tile.j),add})
    }
  }
}
// Away with what makes an office of a tower: signs, awnings, fire escapes, tanks on
// the roof. What stays is the frame that carries it, and the walls.
function strip(b,color,mat){
  b.crown=b.crown.filter(a=>!a.cosmetic&&a.s.y<1.3&&Math.max(a.s.x,a.s.z)>b.dx*2)
  for(const row of b.rows)for(const tile of row.tiles){
    tile.parts=tile.parts.filter(a=>isPane(a)||a.pillar||a.structural)
    if(tile.wall)for(const a of tile.parts)if(a.pillar&&(a.mat===M.CONCRETE||mat===M.BRICK)){a.color=color;a.mat=mat}
  }
}
function house(kit,x,z,plan,{name,shade,brick}){
  const b=kit.tower(x,z,{style:2,...plan})
  b.neighborhood='Ironside Docks'
  b.use='warehouse'
  b.name=name
  address(b,!!brick)
  b.residential=false
  strip(b,shade,brick?M.BRICK:M.CONCRETE)
  b.shade=shade
  return b
}

// Roller door with rubber buffers, a number above it and a lamp.
function loadingDoor(kit,add,number,color){
  add([gear('shedCurtain',0,1.95,.23,color,M.LOUVER),gear('shedFrame',0,0,0,DARK),
    fine(part(1.9,3.35,.42,.42,.08,.26,AMBER,M.GLOW)),
    paint(kit.sign(number,-2.05,2.75,.42,.32,.46,0xf0d69a))])
}
function porch(add,dark=DARK){
  add([part(0,1.5,.24,3.1,3,.14,0x1a2830,M.GLASS,ID,'box',3),part(0,1.5,.33,.1,3,.08,dark,M.METAL),
    gear('shedPorch',0,0,0,dark),
    fine(part(0,2.98,.6,2.1,.06,.2,AMBER,M.GLOW))])
}

// A gabled roof with its ridge along x, one plate per bay and slope. The flat dark
// strip on the ridge also tells fitRoof() that no stair house stands here.
function gable(b,{rise,color,mat=null,sky=2}){
  const out=[],deep=b.d*.5+.55,long=Math.hypot(deep,rise),pitch=Math.atan2(rise,deep)
  for(let i=0;i<b.nx;i++){
    const x=(i+.5-b.nx*.5)*b.dx
    for(const s of [-1,1]){
      const q=rot(s*pitch)
      for(const half of [.25,.75]){
        const y=b.top+.12+rise*(1-half),z=s*deep*half
        out.push(mat===null?sheet(x,y,z,b.dx+.02,.14,long*.5+.02,color,q):part(x,y,z,b.dx+.02,.14,long*.5+.02,color,mat,q))
      }
      if(i%sky===0)out.push(fine(gear('shedSkylight',x,b.top+.2+rise*.45,s*deep*.55,0x8f9796,M.METAL,q)))
      out.push(fine(gear('shedGutter',x,b.top+.08,s*deep,0x6d7470,M.METAL,s>0?ID:back)))
    }
  }
  out.push(part(0,b.top+rise+.2,0,b.w,.16,.7,DARK,M.METAL),paint(part(0,b.top+.03,0,.3,.02,b.d-3,DARK,M.MARK)))
  return out
}
// The wall that closes the gable. A stepped one in brick rises over the roof,
// a sheet one is cut into upright strips along the slope.
function gableWall(b,side,{rise,color,stepped}){
  const x=side*(b.w*.5-.21),deep=b.d*.5,out=[]
  if(stepped){
    const steps=6,up=(rise+1.1)/steps
    for(let i=0;i<steps;i++){
      const wide=(deep+.2-i*deep/steps)*2,y=b.top+up*(i+.5)
      out.push(part(x,y,0,.46,up,wide,color,M.BRICK),part(x,y+up*.5+.06,0,.62,.14,wide+.12,CREAM,M.CONCRETE))
    }
    out.push(paint(part(x+side*.25,b.top+rise*.42,0,.06,1.7,1.7,0x22303a,M.GLASS,rot(0,0,TAU/4),'barrel')),
      fine(gear('shedRing',x+side*.23,b.top+rise*.42,0,CREAM,M.CONCRETE,side>0?ID:back)))
    return out
  }
  const strips=9,wide=b.d/strips
  for(let i=0;i<strips;i++){
    const z=(i+.5)*wide-deep,h=rise*(1-Math.abs(z)/deep)
    if(h>.3)out.push(sheet(x,b.top+h*.5,z,.2,h,wide+.01,color))
  }
  return out
}

const DOORS=[0x3f5f5a,0x6b3b2c,0x2f4a5e]
// Rain from the long eaves runs down between the bays, every third of them.
const pipe=(add,f,n,color)=>{if(n%3===1)add([fine(gear(f?'shedPipeTop':'shedPipe',-2.6,0,FACE,color))])}
function brickHall(kit,x,z,{name,first,last,start}){
  const tone=[0x7a5544,0x6c4a3d,0x82604d][start%3]
  const b=house(kit,x,z,{nx:6,nz:5,levels:2,fronts:frontsOf(first,last)},{name,shade:tone,brick:true})
  b.residential=true
  b.bays=['hall']
  walls(b,({f,side,n,pane,door,add})=>{
    pane.color=tone
    if(side%2===0)pipe(add,f,n,0x4b5052)
    if(f)return add([fine(part(0,.62,.245,4.4,.155,.39,CREAM,M.CONCRETE)),part(0,3.86,.3,5.21,.3,.66,CREAM,M.CONCRETE)])
    pane.mat=M.BRICK
    pane.param=0
    if(door)return porch(add)
    if(side%2)return
    loadingDoor(kit,add,String((start*4+n)%4+1),DOORS[start%3])
    if(side===2)add([gear('shedCanopy',0,3.98,FACE,0x4b5052)])
  })
  const roof=[...gable(b,{rise:4,color:0x55585a}),...gableWall(b,-1,{rise:4,color:tone,stepped:true})]
  if(last)roof.push(...gableWall(b,1,{rise:4,color:tone,stepped:true}))
  // The name of the firm, painted on a board above the eaves.
  roof.push(part(0,b.top+1.75,-b.d*.5+.1,17,1.9,.24,0x27343b,M.METAL),kit.sign(name,0,b.top+1.78,-b.d*.5-.03,Math.min(15.6,name.length*1.35),1.35,IVORY,rot(0,Math.PI)),
    ...[-7.5,0,7.5].map(d=>part(d,b.top+1,-b.d*.5+.7,.12,2.1,.12,DARK,M.METAL,rot(-.5))))
  b.crown.push(...placed(roof,vec(b.x,0,b.z)))
  return b
}

function steelShed(kit,x,z,{name,color,first=true,last=true,front=0,nx=6,nz=5}){
  const b=house(kit,x,z,{nx,nz,levels:2,style:5,fronts:frontsOf(first,last)},{name,shade:color})
  b.bays=['shed','shed']
  walls(b,({f,side,n,pane,door,add})=>{
    if(side%2===0)pipe(add,f,n,0x8b8f8d)
    // A ribbon of windows under the eaves, sheet steel below.
    if(f===1&&n%3!==0){pane.color=0x3a474d;return add([sheet(0,.75,.12,5.21,1.5,.3,color),gear('shedRow',0,0,0,DARK)])}
    pane.mat=M.FAR
    pane.param=SHEET+(n%5)*.09
    pane.color=color
    ribbed(pane)
    if(f)return
    add([gear('shedPlinth',0,0,0,DARK)])
    if(door)return porch(add)
    if(side===front||side===(front+2)%4)loadingDoor(kit,add,String(n%4+1),DOORS[(n+1)%3])
    else if(n%2)add([fine(gear('shedVent',.6,2.2,FACE,STEEL))])
  })
  const roof=[...gable(b,{rise:2.7,color:0x7f8583,sky:1}),...gableWall(b,-1,{rise:2.7,color})]
  if(last)roof.push(...gableWall(b,1,{rise:2.7,color}))
  for(let i=1;i<b.nx;i+=2)roof.push(gear('shedTurbine',(i+.5-b.nx*.5)*b.dx,b.top+2.8,0,STEEL))
  b.crown.push(...placed(roof,vec(b.x,0,b.z)))
  return b
}

// Clock: a bright disc, twelve strokes and two hands at twenty past seven.
function dial(x,y,z,q,r){
  const out=[part(0,0,0,r*2.24,.22,r*2.24,DARK,M.METAL,rot(TAU/4),'barrel'),part(0,0,.05,r*2,.2,r*2,0xf1e2b8,M.GLOW,rot(TAU/4),'barrel')]
  for(let i=0;i<12;i++){
    const a=i/12*TAU
    out.push(part(Math.sin(a)*r*.83,Math.cos(a)*r*.83,.17,i%3?.07:.13,r*.2,.03,DARK,M.PLAIN,rot(0,0,-a)))
  }
  for(const [a,long,wide] of [[TAU*7.33/12,r*.52,.15],[TAU*20/60,r*.76,.1]])
    out.push(part(Math.sin(a)*long*.42,Math.cos(a)*long*.42,.2,wide,long,.03,DARK,M.PLAIN,rot(0,0,-a)))
  return placed(out.map(paint),vec(x,y,z),q)
}
function clockTower(kit,b){
  const w=6.2,y=b.top,out=[part(0,y+4.4,0,w,8.8,w,BRICK,M.BRICK),part(0,y+8.95,0,w+1,.5,w+1,CREAM,M.CONCRETE),
    part(0,y+11.7,0,w-.5,5,w-.5,BRICK,M.BRICK),part(0,y+14.4,0,w+.9,.5,w+.9,CREAM,M.CONCRETE),
    part(0,y+16.9,0,w-.4,4.6,w-.4,0x5e8474,M.FAR,ID,'cabin',FAR.COPPER+.4),part(0,y+20,0,2.3,1.8,2.3,CREAM,M.CONCRETE),
    part(0,y+22.3,0,2.5,2.8,2.5,0x5e8474,M.FAR,ID,'cone',FAR.COPPER+.4),part(0,y+25.4,0,.09,3.8,.09,STEEL,M.METAL,ID,'rod')]
  for(const sx of [-1,1])for(const sz of [-1,1])out.push(part(sx*w*.5,y+4.4,sz*w*.5,.7,8.8,.7,CREAM,M.CONCRETE))
  for(let i=0;i<4;i++){
    const q=rot(0,i*TAU/4),at=vec(0,y+11.7,w*.5-.2).applyQuaternion(q)
    out.push(...dial(at.x,at.y,at.z,q,1.95))
    out.push(...placed([part(-1.3,y+5.4,w*.5+.02,1.1,3,.08,0x22303a,M.GLASS),part(1.3,y+5.4,w*.5+.02,1.1,3,.08,0x22303a,M.GLASS)],vec(),q))
  }
  return out
}
function customsHouse(kit){
  const {x,z}=customs,b=house(kit,x,z,{nx:6,nz:4,levels:3,fronts:frontsOf(true,true)},{name:'CUSTOMS HOUSE',shade:BRICK,brick:true})
  b.use='civic'
  b.residential=true
  b.bays=['hall']
  walls(b,({f,pane,door,add})=>{
    pane.color=BRICK
    const band=part(0,3.86,.3,5.21,.28,.7,CREAM,M.CONCRETE)
    if(f)return add([band,fine(part(0,.62,.25,4.4,.16,.4,CREAM,M.CONCRETE)),fine(part(0,3.5,.25,3.6,.3,.36,CREAM,M.CONCRETE))])
    // A brick wall with windows like upstairs, not the shop front of a street.
    pane.param+=1
    if(door)add([part(0,1.6,.24,3.3,3.2,.14,0x1a2830,M.GLASS,ID,'box',3),part(0,1.6,.34,.1,3.2,.08,DARK,M.METAL),
      ...[-1,1].map(s=>part(s*2,1.75,.75,.6,3.5,.6,CREAM,M.CONCRETE,ID,'drum')),part(0,3.7,.8,5.2,.5,1.5,CREAM,M.CONCRETE)])
    else add([part(0,.32,.26,5.21,.64,.44,CREAM,M.CONCRETE),fine(part(0,3.42,.25,4.2,.32,.4,CREAM,M.CONCRETE))])
    add([band])
  })
  // A hipped roof around the tower, and the name in stone on two sides.
  const roof=[...clockTower(kit,b)]
  for(const s of [-1,1]){
    const board=(q,reach)=>placed([part(0,b.top+1.3,reach-.2,16.4,2.6,.44,CREAM,M.CONCRETE),kit.sign('CUSTOMS HOUSE',0,b.top+1.72,reach+.03,14.2,1.15,0x3a2b20)],vec(),q)
    roof.push(...board(rot(0,s>0?0:Math.PI),b.d*.5))
    if(s>0)roof.push(...board(rot(0,TAU/4),b.w*.5))
    for(const d of [-1,1])roof.push(part(s*(b.w*.5-3.2),b.top+1.7,d*(b.d*.5-3.4),1.1,3.4,1.9,BRICK,M.BRICK),part(s*(b.w*.5-3.2),b.top+3.5,d*(b.d*.5-3.4),1.3,.2,2.1,CREAM,M.CONCRETE))
  }
  b.crown.push(...placed(roof,vec(b.x,0,b.z)))
  kit.place('CUSTOMS HOUSE',x,z,'landmark')
  return b
}

function fishMarket(kit){
  const {x,z}=sheds.market,b=steelShed(kit,x,z,{name:'FISH MARKET',color:0x4d7886,nx:3,nz:6,front:1})
  b.use='market'
  const board=s=>placed([part(0,b.top+.9,b.w*.5+.05,13,1.8,.26,0xd9d2bf,M.METAL),kit.sign('FISH MARKET',0,b.top+.92,b.w*.5+.2,11.4,1.2,0x1f5566)],vec(b.x,0,b.z),rot(0,s*TAU/4))
  b.crown.push(...board(1),...board(-1))
  kit.place('FISH MARKET',x,z,'market')
}

export function buildSheds(kit){
  const firms=['MERROW + SONS','TIDEHOUSE','PELLAN STORES'],steel=[0x7b8a86,0x9a8c6b,0x7a5a4a]
  sheds.north.x.forEach((x,i)=>brickHall(kit,x,sheds.north.z,{name:firms[i],first:i===0,last:i===2,start:i}))
  sheds.south.x.forEach((x,i)=>steelShed(kit,x,sheds.south.z,{name:'SHED '+(i+1),color:steel[i],first:i===0,last:i===2}))
  steelShed(kit,sheds.depot.x,sheds.depot.z,{name:'DEPOT',color:0x6f7f8a})
  customsHouse(kit)
  fishMarket(kit)
  kit.place('WAREHOUSES',sheds.north.x[1],sheds.north.z,'warehouse')
}
