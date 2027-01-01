import {MAT as M,TAU,part,placed,seeded,vec} from '../common.js'
import {Kit} from '../furniture-kit.js'
import {kitchenRow,rug,shelf} from '../furniture-basics.js'
import {QUARTER,SIDING,SHINGLES,PINE,box,fine,member,slope,turnBox,turned} from './hills-carpentry.js'
import {moor} from './highmoor-models.js'

// The chalets of Highmoor: a floor of field stones, one or two of planks above
// it, and a broad roof whose gable looks at the valley, with a balcony under it.
// They are built like the houses of Fernhill: panels that carry each other, so
// a shell takes out the ones it hits and the roof comes down with its walls.
export const STONE_HIGH=2.7,LOG_HIGH=2.6
const WALL=.34,PLANK=.24,OVER={front:1.75,back:.9,side:1.25}
const look=(plaster,wood,roof,shutter,door)=>({plaster,wood,roof,shutter,door})
// Sun and weather give every house its own brown.
export const looks={
  honey:look(0xeae4d3,0x8a5a34,0x6f675d,0x2f5a41,0x5a3520),dark:look(0xe6e0d0,0x54361f,0x565a5e,0x9c2f26,0x3d2616),
  red:look(0xefe8d6,0x6d4327,0x6a5f55,0xa8322a,0x472b19),grey:look(0xdcd6c8,0x7b6a58,0x5d6266,0x2f4f7a,0x4a3a2c),
  gold:look(0xe9d9b0,0x774a29,0x73695c,0x2f5a41,0x50301b),black:look(0xe8e3d6,0x40291a,0x4d5155,0xc08a2e,0x2e1c11)
}
// W across the gable, D along the ridge, `logs` storeys of planks.
export const forms={
  hut:{W:7.8,D:7.4,logs:1,pitch:.46},broad:{W:10.6,D:8.8,logs:1,pitch:.42},tall:{W:9.4,D:9.4,logs:2,pitch:.45},
  long:{W:9.2,D:12.2,logs:1,pitch:.44},lodge:{W:13,D:11.4,logs:2,pitch:.4}
}
const weak=mass=>34+10*Math.sqrt(mass)
const timber=(id,parts,mass,hulls,on,more)=>member(id,parts,mass,hulls,on,{hp:weak(mass),joint:.3,brittle:true,...more})
const spread=(n,wide)=>Array.from({length:n},(_,i)=>(i+.5-n/2)*wide/n)

// Windows of a wall `w` wide at height y, on a face `z` from its middle.
function windows(w,y,z,shutter,skip=()=>false){
  const n=Math.max(1,Math.floor((w-.5)/2.15))
  return spread(n,w-.4).filter(x=>!skip(x)).map(x=>moor('moorWindow',shutter,M.PLAIN,{at:vec(x,y,z)}))
}
// ---- walls ----
function stoneWalls(f,c){
  const {W,D}=f,h=STONE_HIGH,list=[],doorAt=-W*.24
  const wall=(id,w,k,x,z,extra)=>{
    const parts=turned([moor('moorStone',c.plaster,M.PLAIN,{sx:w/9}),...extra],k,x,z)
    list.push(timber(id,parts,.95*w,[box(x,h/2,z,k&1?WALL:w,h,k&1?w:WALL)],[],{hp:86+2*w}))
  }
  wall('sF',W,0,0,D/2-WALL/2,[...windows(W,1.55,WALL/2,c.shutter,x=>Math.abs(x-doorAt)<1.7),moor('moorDoor',c.door,M.PLAIN,{at:vec(doorAt,0,WALL/2)})])
  wall('sB',W,2,0,WALL/2-D/2,windows(W,1.6,WALL/2,c.shutter,x=>x>W*.2))
  wall('sL',D-WALL*2,3,WALL/2-W/2,0,windows(D-1,1.6,WALL/2,c.shutter,x=>Math.abs(x)<.4))
  wall('sR',D-WALL*2,1,W/2-WALL/2,0,windows(D-1,1.6,WALL/2,c.shutter,x=>x>0&&x<D*.3))
  return list
}
function logWalls(f,c){
  const {W,D,logs,rise}=f,y0=STONE_HIGH,h=LOG_HIGH*logs,list=[],reach=.06      // the planks stand out over the stone
  const wall=(id,w,k,x,z,on,gable)=>{
    const parts=[]
    for(let n=0;n<logs;n++){
      parts.push(moor('moorLog',c.wood,SIDING,{at:vec(0,n*LOG_HIGH,0),sx:w/9}),...windows(w-.5,n*LOG_HIGH+1.32,PLANK/2,c.shutter,x=>gable&&!n&&k===0&&Math.abs(x)<.3))
      if(gable)for(const s of [-1,1])parts.push(moor('moorCorner',c.wood,M.WOOD,{at:vec(s*(w/2-.12),n*LOG_HIGH,0)}))
    }
    if(gable)parts.push(moor('moorGable',c.wood,SIDING,{at:vec(0,h,0),sx:w/9,sy:rise/2.2}),moor('moorWindow',c.shutter,M.PLAIN,{at:vec(0,h+.86,PLANK/2+.03),sx:.8,sy:.8}))
    const hulls=[box(x,y0+h/2,z,k&1?PLANK:w,h,k&1?w:PLANK)]
    if(gable)hulls.push(box(x,y0+h+rise*.22,z,w*.72,rise*.44,PLANK))
    list.push(timber(id,placed(turned(parts,k,x,z),vec(0,y0,0)),.17*w*h/2.6*(gable?1.3:1),hulls,on))
  }
  wall('lF',W+reach*2,0,0,D/2-PLANK/2+reach,['sF'],true)
  wall('lB',W+reach*2,2,0,PLANK/2-D/2-reach,['sB'],true)
  wall('lL',D-PLANK,3,PLANK/2-W/2-reach,0,['sL'],false)
  wall('lR',D-PLANK,1,W/2-PLANK/2+reach,0,['sR'],false)
  return list
}

// ---- the roof ----
// The sheets of a gabled roof whose ridge runs from front to back over a house
// of W by D. `cuts` are the lines across it, from the front edge to the back
// one. Chalets make members of them, the houses on the square a crown.
export function sheets({W,D,eave,pitch,over=OVER,roof,wood,snowy=0,cuts=[D/2+over.front,0,-D/2-over.back]}){
  const list=[],run=W/2+over.side,rise=W/2*pitch,long=Math.hypot(run,run*pitch),last=cuts.length-2
  for(const s of [-1,1])for(let k=0;k<=last;k++){
    const to=cuts[k],from=cuts[k+1]
    // In the frame of the slope x runs along the eave: towards -z on the right, +z on the left.
    const [x0,x1]=s>0?[-to,-from]:[from,to],w=x1-x0
    const {p,q}=slope({x0,x1,eaveY:eave-over.side*pitch+.12,eaveZ:run,ridgeY:eave+rise+.12,look:{roof,trim:wood},ends:[0,0],cap:false,rafters:false,gutter:false}).hull
    const at=(u,v,z=0)=>vec(u,v,z).applyQuaternion(q).add(p),n=Math.max(1,Math.round(w/5.5)),parts=[]
    for(let i=0;i<n;i++)parts.push(moor('moorRoof',roof,SHINGLES,{at:at((i+.5)*w/n-w/2,0),q,sx:w/n/5.5,sy:long/6.2}))
    if(k===0||k===last){
      const end=(k?1:-1)*s
      parts.push(moor('moorBarge',wood,M.WOOD,{at:at(end*(w/2-.05),0,-.04),q,sy:long/6.2}))
    }
    if(s>0)parts.push(moor('moorRidge',wood,M.WOOD,{at:vec(p.x,eave+rise+.2,0),sx:w/5}))
    // The sun comes from the front: more is left behind.
    if(snowy)parts.push(...snowOn(at,q,w,long,snowy*(k?1.2:.7),s*3+k))
    const turn=s>0?1:3
    list.push({s,k,w,long,parts:turned(parts,turn),hull:turnBox({p,s:vec(w,long,.22),q},turn)})
  }
  return list
}
function roof(f,c,snowy){
  const {W,D,logs,pitch}=f
  return sheets({W,D,pitch,eave:STONE_HIGH+LOG_HIGH*logs,roof:c.roof,wood:c.wood,snowy}).map(({s,k,w,long,parts,hull})=>
    timber((k?'rB':'rF')+(s>0?'R':'L'),parts,.03*w*long,[hull],[k?'lB':'lF',s>0?'lR':'lL','loft'],{needs:2}))
}
const SNOW=0xf1f5f8
// Patches of snow on a slope: the more, the less sun it gets.
function snowOn(at,q,w,long,much,seed){
  const rng=seeded(seed*77+Math.round(w*31)),n=Math.round(much*2.4),list=[]
  for(let i=0;i<n;i++){
    const big=.55+rng()*.6,u=(rng()-.5)*(w-2.6*big),v=(rng()-.42)*(long-3*big)
    list.push(moor('moorSnow',SNOW,M.PLAIN,{at:at(u,v,.1),q,sx:Math.min(big*(rng()<.5?-1:1),w/4.2),sy:Math.min(big,long/3.4),sz:1.1}))
  }
  return list.map(a=>{
    a.s.x=Math.abs(a.s.x)
    return a
  })
}

// ---- inside ----
const STYLE={furniture:0x8a6a4c,wood:0xa47c55,fronts:0xb98a5c,worktop:0x4a4744,splash:0xe7e4da,fridge:0xc9ccce,tableTop:0xa0764f,chair:0x5b4636}
const COVERS=[0x9b4c3a,0x55697a,0x6b7b63,0xe6e2d8]
// The floors between the storeys with a tiled stove that carries them, a parlour
// below and beds above.
function loft(f,rng){
  const {W,D,logs}=f,w=W-.8,d=D-.8,list=[],hulls=[]
  const k=new Kit(.12)
  k.at(-W*.2,-D*.1).model('sofa',0,0,.5,COVERS[Math.floor(rng()*4)],{variant:Math.floor(rng()*8)})
  k.at(-W*.2,D*.16)
  rug(k,2.4,1.6,0x9a4a38,Math.floor(rng()*64))
  k.model('roundTable',0,0,0,STYLE.tableTop,{variant:2,wide:.9,high:.7,deep:.9})
  for(const s of [-1,1])k.at(-W*.2+s*.9,D*.16,s*-TAU/4).model('chair',0,0,0,STYLE.chair)
  k.at(W*.27,-D*.36,0)
  kitchenRow(k,()=>.5,3,STYLE)
  k.at(W*.34,D*.1,-TAU/4)
  shelf(k,1.6,2,.31,STYLE.furniture,0,Math.floor(rng()*16))
  for(let n=0;n<logs;n++){
    const y=STONE_HIGH+n*LOG_HIGH-.02,u=new Kit(y+.1)
    list.push(part(0,y,0,w,.18,d,PINE,M.WOOD))
    hulls.push(box(0,y,0,w,.2,d))
    for(const s of [-1,1])u.at(s*W*.26,-D*.18).model('bedding',0,0,1.09,COVERS[Math.floor(rng()*4)],{variant:1+n*2})
    u.at(0,D*.2)
    rug(u,2,1.4,0x6d7f5a,Math.floor(rng()*64))
    list.push(...u.parts.map(fine))
  }
  // The stove: green tiles, a bench around it, the flue up through the floors.
  list.push(part(W*.08,.75,-D*.05,1.1,1.5,1.1,0x3f6b57,M.WALL),part(W*.08,.24,-D*.05,1.7,.48,1.7,0x8a6a4c,M.WOOD),part(W*.08,STONE_HIGH/2+.6,-D*.05,.5,STONE_HIGH-1.2,.5,0xd8d0bd))
  hulls.push(box(W*.08,STONE_HIGH/2,-D*.05,1.1,STONE_HIGH,1.1))
  list.push(...k.parts.map(fine))
  return timber('loft',list,.5+.02*w*d*logs,hulls,['sL','sR'],{needs:1,hp:96})
}

// ---- what hangs on it and leans on it ----
function balconies(f,c){
  const {W,D,logs}=f,list=[]
  for(let n=0;n<logs;n++){
    const y=STONE_HIGH+n*LOG_HIGH+.05,wide=Math.min(W-.5,n?W*.72:W-.3),z=D/2+.06
    const parts=[moor('moorBalcony',c.wood,M.WOOD,{at:vec(0,y,z),sx:wide/8.6})]
    list.push(timber('balcony'+n,parts,.3,[box(0,y-.05,z+.65,wide,.14,1.3),box(0,y+.52,z+1.24,wide,.95,.1)],n?['lF','balcony0']:['lF'],{hp:36}))
  }
  return list
}
function chimney(f,c){
  const {W,D,logs,rise,pitch}=f,x=W*.17,z=-D*.14,eave=STONE_HIGH+LOG_HIGH*logs,top=eave+rise+.55,low=eave+rise-x*pitch-.5
  return member('chimney',[part(x,(top+low)/2,z,.86,top-low,.86,c.plaster),moor('moorChimney',c.plaster,M.PLAIN,{at:vec(x,top-.1,z)})],.9,[box(x,(top+low)/2+.5,z,.95,top-low+1.2,.95)],['loft','rBR'],{needs:1,hp:46})
}
// Wood for the winter against the wall, a bench beside the door, a sledge.
function leaning(f,members,n){
  const of=id=>members.find(m=>m.id===id).parts,{W,D}=f,side=n%2?1:-1,id=side>0?'sR':'sL'
  of(id).push(...turned([moor('moorWood',0x7a5a3c,M.WOOD,{at:vec(side*-D*.14,0,0),sx:1.1})],side>0?1:3,side*(W/2)))
  of('sB').push(...turned([moor('moorWood',0x7a5a3c,M.WOOD,{at:vec(-W*.22,0,0)})],2,0,-D/2))
  of('sF').push(moor('moorBench',0x8a6a4c,M.WOOD,{at:vec(W*.3,0,D/2+.42)}))
  if(n%3===0)of('sF').push(moor('moorSledge',0x8a6a4c,M.WOOD,{at:vec(W*.02,.06,D/2+.24),q:turnedUp}))
}
const turnedUp=QUARTER[0].clone().set(-.6,0,0,.8).normalize()

const built=new Map()
// The same form, colours and snow always give the same panels, so that forty
// houses take the memory of a dozen. `n` picks what leans on the wall.
export function chalet(form,color,snowy=1,n=0){
  const key=[form,color,snowy,n%6].join(':'),known=built.get(key)
  if(known)return known
  const f={...forms[form]},c=looks[color],rng=seeded(4001+key.length*37+n%6*911)
  f.rise=f.W/2*f.pitch
  const members=[...stoneWalls(f,c),...logWalls(f,c),loft(f,rng),...roof(f,c,snowy),...balconies(f,c),chimney(f,c)]
  leaning(f,members,n)
  const house={members,form:f,look:c,flue:{id:'chimney',at:vec(f.W*.17,STONE_HIGH+LOG_HIGH*f.logs+f.rise+1.9,-f.D*.14)}}
  built.set(key,house)
  return house
}
// How far a chalet reaches from its middle: across the gable, to the front and back.
export const reachOf=form=>{
  const {W,D}=forms[form]
  return {side:W/2+OVER.side,front:D/2+OVER.front,back:D/2+OVER.back}
}
export {SNOW}
