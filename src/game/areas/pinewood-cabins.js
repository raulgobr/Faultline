import {ID,MAT as M,TAU,part,rot,vec} from '../common.js'
import {Kit} from '../furniture-kit.js'
import {kitchenRow,picture,rug,shelf} from '../furniture-basics.js'
import {box,chimney,openings,slope,turned,turnBox,turnSlope} from './hills-carpentry.js'
import {pine} from './pinewood-models.js'
import {strong,wood} from './pinewood-mill.js'

// The log cabins of Pinewood. Walls of round logs with crossed corners on a base
// of stone, a roof of shingles that lies on the walls, a porch, a chimney and a
// room with a stove. A wall that is shot away takes its half of the roof along.
// The front looks to +z.
export const CABIN={panel:6,deep:6.4,h:2.7,rise:2.2,base:.4,t:.28}
const {deep:D,h:H,rise:RISE,base:BASE,t:T}=CABIN,PITCH=RISE/(D/2)
const LOGS=[0x9b7146,0x8a6239,0xa87f52,0x7d5a38,0x94704e],ROOFS=[0x4f5a4c,0x5a4a3e,0x4a4f52,0x633f35],TRIMS=[0x5b3a28,0x2f4a44,0x7a2f26,0x3f4c5a,0xd8cfb8]
const STONE=0x8a857a,DECK=0x9c8060
const pick=(list,rng)=>list[Math.floor(rng()*list.length)]
export const win=(x,y=1.5,w=1.05,h=1.2)=>({x,y,w,h})
// Windows sit on the round face of the logs, which lies farther out than boards.
const glazed=(holes,look)=>openings(holes,look).map(a=>({...a,p:a.p.clone().add(vec(0,0,a.p.z>0?.07:-.05))}))
const cabinLook=rng=>({logs:pick(LOGS,rng),roof:pick(ROOFS,rng),trim:pick(TRIMS,rng),window:'hillCraft',shutter:pick(TRIMS,rng),door:pick([0x7a3b2a,0x3f5b4a,0x6b4a2f,0x2f4a5b],rng),shingles:true,get ridge(){return this.roof}})

// `holes` of the walls by panel; the first panel of the front has the door.
const plans=[
  {fronts:[{door:-1.5,holes:[win(1.2,1.5,1.7,1.2)]}],backs:[[win(.6)]],left:[win(-.6)],right:[win(1.2)]},
  {fronts:[{door:1.6,holes:[win(-1.2)]},{holes:[win(-1,1.5,1.7,1.2),win(1.7)]}],backs:[[win(-1),win(1.2)],[win(0)]],left:[win(0)],right:[win(-1.3),win(1.3)]}
]
function walls(n,plan,look){
  const list=[],half=n*CABIN.panel/2,z=D/2-T/2
  for(let i=0;i<n;i++){
    const x=(i+.5)*CABIN.panel-half,front=plan.fronts[i]
    for(const [id,k,s,holes] of [['f'+i,0,1,front.holes],['b'+i,2,-1,plan.backs[i]]]){
      const parts=[pine('pineLogWall',0,0,0,look.logs,M.WOOD),...glazed(holes,look)]
      if(k===0&&front.door!==undefined)parts.push(pine('pineDoor',front.door,0,T/2+.01,look.door,M.WOOD))
      list.push(wood(id,turned(parts,k,x,s*z,BASE),1.9,[box(x,BASE+H/2,s*z,CABIN.panel,H,T)],['base'],{hp:52}))
    }
  }
  for(const [id,s] of [['left',-1],['right',1]]){
    const parts=[pine('pineLogSide',0,0,0,look.logs,M.WOOD),pine('pineLogGable',0,H+.02,0,look.logs,M.WOOD),...glazed([...plan[id],win(0,H+.72,.62,.62)],look)]
    for(const c of [-1,1])parts.push(pine('pineCorner',c*D/2,0,T/2,look.logs,M.WOOD,rot(0,c>0?0:-TAU/4)))
    const x=s*(half-T/2)
    list.push(wood(id,turned(parts,s>0?1:3,x,0,BASE),2.9,[box(x,BASE+H/2,0,T,H,D-.6),box(x,BASE+H+RISE*.24,0,T,RISE*.5,D*.6)],['base'],{hp:56}))
  }
  return list
}
function roof(n,look){
  const half=n*CABIN.panel/2+.55,over=.55,list=[]
  for(let i=0;i<n;i++)for(const [side,k] of [['f',0],['b',2]]){
    const a=i?0:-half,b=i<n-1?0:half,[x0,x1]=k?[-b,-a]:[a,b],end=n===1?[1,1]:[x0===-half,x1===half]
    const sheet=slope({x0,x1,eaveY:BASE+H-over*PITCH+.09,eaveZ:D/2+over,ridgeY:BASE+H+RISE+.09,look,ends:end,cap:k===0})
    const {parts,hull}=k?turnSlope(sheet,2):sheet,on=[side+i,...i===0?['left']:[],...i===n-1?['right']:[],'inside']
    list.push(wood('roof'+side+i,parts,.75,[hull],on,{needs:Math.min(2,on.length-1)}))
  }
  return list
}
function porch(n,look,plan,{antlers}){
  const wide=n*CABIN.panel-.5,deep=2.1,z=D/2+deep,list=[],hulls=[],posts=n*2+1,door=(.5-n/2)*CABIN.panel+plan.fronts[0].door
  list.push(part(0,BASE-.1,D/2+deep/2,wide,.2,deep,DECK,M.WOOD,ID,'hillDeck'),part(door,.13,z+.3,1.6,.26,.62,DECK,M.WOOD,ID,'hillStep'))
  for(let i=0;i<posts;i++){
    const x=-wide/2+.12+i*(wide-.24)/(posts-1),next=x+(wide-.24)/(posts-1)
    list.push(pine('pinePorchPost',x,BASE-.02,z-.14,look.logs,M.WOOD,ID,[1,.87,1]))
    hulls.push(box(x,1.4,z-.14,.18,2.2,.18))
    if(i<posts-1&&!(door>x&&door<next))list.push(pine('pinePorchRail',(x+next)/2,BASE,z-.14,look.logs,M.WOOD,ID,[(next-x-.16)/2.2,1,1]))
  }
  const sheet=slope({x0:-wide/2-.3,x1:wide/2+.3,eaveY:2.42,eaveZ:z+.3,ridgeY:2.86,ridgeZ:D/2+.02,look,cap:false,thick:.08})
  list.push(...sheet.parts,part(0,2.44,z-.14,wide+.2,.16,.14,look.logs,M.WOOD))
  // Somebody sits here in the evening.
  const free=door<0?1:-1
  list.push(pine('pineRocker',free*(wide*.34),BASE,D/2+.95,0x8a5a36,M.WOOD,rot(0,free*-.5)),pine('pineBarrel',-free*(wide/2+.62),0,D/2+.2,0x7d5a38,M.WOOD))
  if(antlers)list.push(pine('pineAntlers',door,BASE+2.02,D/2+.03,0x8a6a48,M.WOOD,ID,[.62,.62,.62]))
  return wood('porch',list,.7,[...hulls,sheet.hull,box(0,BASE-.1,D/2+deep/2,wide,.24,deep)],['base'],{hp:44})
}
const COVERS=[0x9b4c3a,0x55697a,0x6b7b63,0xb08a4a]
function inside(n,rng){
  const W=n*CABIN.panel-.7,k=new Kit(BASE+.02),back=-D/2+T+.1,parts=[pine('pineStove',W*.12,BASE,back+.5,0x2b2d2f,M.METAL)]
  k.at(-W*.3,back).model('bedding',0,0,1.09,pick(COVERS,rng),{variant:Math.floor(rng()*6)})
  k.at(-W*.1,.9)
  rug(k,2.4,1.6,0x9a4a38,Math.floor(rng()*64))
  k.model('roundTable',0,0,0,0x8a6a4c,{variant:2})
  for(const s of [-1,1])k.at(-W*.1+s*.85,.9,s*-TAU/4).model('chair',0,0,0,0x5b4636)
  if(n>1){
    k.at(W*.32,back).model('sofa',0,0,.5,0x6e4f45,{variant:Math.floor(rng()*8)})
    picture(k,1.6,1.1,.7,Math.floor(rng()*64))
    k.at(W*.36,D/2-T-.5,TAU/2)
    shelf(k,1.6,1.9,.31,0x7c5a3c,0,Math.floor(rng()*16))
  }
  for(const a of [...k.parts,...parts])a.fine=true
  return wood('inside',[...k.parts,...parts,part(0,BASE+.012,0,W,.03,D-.6,0x9b7a52,M.WOOD)],.5,[box(W*.12,BASE+.55,back+.5,.7,1.1,.6),box(-W*.3,BASE+.3,back+1,1.5,.6,2)],['base'],{hp:60})
}
export function logCabin(kit,{x,z,yaw=0,panels=1,antlers=false,name='Log cabin',extra=null,look=cabinLook(kit.rng)}){
  const plan=plans[panels-1],W=panels*CABIN.panel,top=BASE+H+RISE+.9
  const members=[{id:'base',parts:[part(0,BASE/2-.02,0,W+.1,BASE,D+.1,STONE,M.BRICK)],hulls:[box(0,BASE/2-.05,0,W+.1,BASE,D+.1)],mass:16,hp:420,joint:0}]
  members.push(...walls(panels,plan,look),inside(panels,kit.rng),...roof(panels,look),porch(panels,look,plan,{antlers}))
  const smoke=chimney(W/2+.42,-.4,top,0x857e74)
  members.push({...smoke,hp:75,mass:3})
  extra?.(members,{W,D,look,BASE})
  const s=kit.structure({name,category:'structure',role:'cabin',x,y:.235,z,yaw,members})
  // Where smoke rises as long as the chimney stands, see pinewood-effects.js.
  const o=vec(W/2+.42,top+.1,-.4).applyQuaternion(rot(0,yaw))
  ;(kit.city.hearths??=[]).push({p:vec(x+o.x,.235+o.y,z+o.z),s,id:'chimney'})
  return s
}

// ---- shops: boards, a tall false front, a boardwalk ----
export const SHOP={W:11,D:8.4,h:3.3}
const BOARD_LOOK={siding:M.PLAIN,window:'hillFarm',shingles:true}
const shopWall=(w,h,color,side)=>part(0,h/2,0,w,h,.16,color,M.PLAIN,ID,side?'hillFarmhouseSide':'hillFarmhouseWall')
export function shop(kit,{x,z,yaw=0,text,clad=0x8f7455,trim=0xe6dcc4,roof:tin=0x5a4a3e,ink=0xf0e6cc,door=0x7a3b2a,extra=null,goods=null}){
  const {W,D,h}=SHOP,B=.3,look={...BOARD_LOOK,trim,roof:tin,ridge:tin},members=[],zf=D/2-.08
  members.push({id:'base',parts:[part(0,B/2-.02,0,W,B,D,STONE,M.CONCRETE)],hulls:[box(0,B/2-.05,0,W,B,D)],mass:18,hp:420,joint:0})
  const front=[shopWall(W,h,clad),pine('pineDoor',0,0,.09,door,M.WOOD,ID,[1.12,1.08,1])]
  for(const s of [-1,1])front.push(pine('pineShopWindow',s*3,1.55,.1,trim,M.PLAIN),...display(kit,s*3,1.55,.1))
  members.push(wood('front',turned(front,0,0,zf,B),1.2,[box(-3.2,B+h/2,zf,W/2-.9,h,.2),box(3.2,B+h/2,zf,W/2-.9,h,.2),box(0,B+h-.45,zf,1.6,.9,.2)],['base'],{hp:46}))
  // The false front stands higher than the roof and carries the name.
  const crown=[pine('pineFalseFront',0,h,.05,clad,M.WOOD,ID,[W/10,1,1]),kit.sign(text,0,h+1.02,.1,Math.min(8.6,text.length*.78),1.05,ink)]
  members.push(wood('crown',turned(crown,0,0,zf,B),.55,[box(0,B+h+1.05,zf,W,2.1,.2)],['front'],{hp:36}))
  members.push(wood('back',turned([shopWall(W,h,clad),...openings([win(-3),win(3)],look),pine('pineDoor',.4,0,.09,door,M.WOOD)],2,0,-zf,B),1.1,[box(0,B+h/2,-zf,W,h,.2)],['base'],{hp:46}))
  for(const [id,s] of [['left',-1],['right',1]])members.push(wood(id,turned([shopWall(D-.32,h,clad,1),...openings([win(-1.4)],look)],s>0?1:3,s*(W/2-.08),0,B),.95,[box(s*(W/2-.08),B+h/2,0,.2,h,D-.32)],['base'],{hp:46}))
  // One slope that falls to the back, in two sheets.
  for(const [i,s] of [-1,1].entries()){
    const sheet=slope({x0:s<0?0:-W/2-.3,x1:s<0?W/2+.3:0,eaveY:B+h-.3,eaveZ:D/2+.4,ridgeY:B+h+1.5,ridgeZ:-D/2+.25,look,ends:s<0?[0,1]:[1,0],cap:false}),{parts,hull}=turnSlope(sheet,2)
    members.push(wood('roof'+i,parts,.8,[hull],['front','back',i?'right':'left'],{needs:2,hp:40}))
  }
  members.push(walk(kit,W,D,B,trim))
  if(goods)members.push(goods({W,D,h,B}))
  extra?.(members,{W,D,h,B})
  return kit.structure({name:text,category:'structure',role:'shop',x,y:.235,z,yaw,members})
}
// What stands in a shop window: two shelves of tins, jars and boxes under a lamp.
const WARES=[0xb8452f,0xd9a441,0x4f7f86,0x6d8a4a,0xe2d8c0,0x8a5a86,0xc9713a]
function display(kit,x,y,z){
  const list=[part(x,y,z+.01,2.3,1.42,.02,0x3b2f24,M.PLAIN),part(x,y+.66,z+.05,1.7,.03,.03,0xffcf8e,M.GLOW)]
  for(let k=0;k<2;k++){
    const floor=y-.69+k*.66
    list.push(part(x,floor-.012,z+.035,2.26,.024,.05,0x8b6a45,M.WOOD))
    for(let i=0;i<8;i++){
      const w=.14+.12*kit.rng(),h=.16+.26*kit.rng()
      list.push(part(x-.98+i*.28,floor+h/2,z+.04,w,h,.035,WARES[Math.floor(kit.rng()*7)],i%3?M.PLAIN:M.METAL))
    }
  }
  return list
}
// Boards before the door under a roof on posts, with a rail to lean on.
function walk(kit,W,D,B,trim){
  const deep=2.5,z=D/2+deep,list=[],hulls=[],n=5
  for(let i=0;i<Math.round(W/.32);i++)list.push(part(-W/2+.16+i*.32,B-.05,D/2+deep/2,.3,.08,deep,0x8f7a60+Math.floor(kit.rng()*3)*0x060504,M.WOOD))
  list.push(part(0,B-.16,z-.06,W,.24,.1,0x6b5842,M.WOOD))
  for(let i=0;i<n;i++){
    const x=-W/2+.14+i*(W-.28)/(n-1)
    list.push(part(x,B+1.28,z-.14,.15,2.56,.15,trim,M.PLAIN,ID,'hillPostTurned'))
    hulls.push(box(x,B+1.2,z-.14,.18,2.4,.18))
    if(i!==1&&i<n-1&&i!==2)list.push(part(x+(W-.28)/(n-1)/2,B+.55,z-.14,(W-.28)/(n-1)-.16,.8,.07,trim,M.PLAIN,ID,'hillRail'))
  }
  const sheet=slope({x0:-W/2-.2,x1:W/2+.2,eaveY:B+2.55,eaveZ:z+.25,ridgeY:B+3.15,ridgeZ:D/2,look:{trim,roof:0x6d6257,shingles:true},cap:false,thick:.08})
  list.push(...sheet.parts)
  return wood('walk',list,.8,[...hulls,sheet.hull,box(0,B-.12,D/2+deep/2,W,.24,deep)],['base'],{hp:44})
}
export {kitchenRow,strong,turnBox}
