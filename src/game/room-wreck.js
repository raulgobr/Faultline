import {vec,rot,seededChoice as pick,MAT as M,TAU} from './common.js'
import {ROOM,STOCK,finish} from './room-kinds.js'

// What is left of a piece of furniture: boards, cushions, splinters and what
// it held. Every bit is given the way it lies on the floor, so its height is
// its thickness. Metres.
const bit=(w,h,d,kind,color,variant=0,shape='box')=>({shape,s:vec(w,h,d),param:finish(kind,variant),color,mat:M.ROOM})
const PULP=0xc9a878,DARK=0x24272a,CHROME=0xb4b8b9,LINEN=0xe2ded4,PORCELAIN=0xeceae4,FRAME=0x6b4a32
const SPINES=[0x7b2d26,0x2f4858,0x4d6a4f,0xc9a14a,0x5a3b5d,0xd8d0bd,0x33373b]
const PACKS=[0xc8452f,0xe0b23a,0x3c7a5a,0x2f6a9a,0xe8e2d2,0x8a4b7a]
const LEAVES=[0x657766,0x72806a,0x5c6e61]

// Broken boards of the size that this box is made of.
function boards(a,rng,n,color=a.color){
  const {x,y,z}=a.s,long=Math.max(x,y,z),short=Math.min(x,y,z),wide=x+y+z-long-short,thick=Math.min(.028,short)
  return Array.from({length:n},(_,i)=>bit(Math.min(1.7,long*(.3+.5*rng())),thick,Math.max(.05,Math.min(.75,(i%2?wide:Math.max(short,wide*.4))*(.45+.5*rng()))),
    ROOM.VENEER,rng()<.22?PULP:color,Math.floor(rng()*4)))
}
const splinters=(rng,n,color)=>Array.from({length:n},()=>bit(.14+.34*rng(),.014,.02+.04*rng(),ROOM.VENEER,rng()<.5?PULP:color))
const lumps=(rng,n,size,kind,color,variant=0)=>Array.from({length:n},()=>bit(size*(.5+.7*rng()),size*(.25+.3*rng()),size*(.4+.6*rng()),kind,color,variant,'rock'))
const cushions=(rng,n,color)=>Array.from({length:n},()=>bit(.5+.2*rng(),.14,.42+.2*rng(),ROOM.FABRIC,color,0,'trim'))

function contents(stock,rng,n){
  if(stock===STOCK.BOOKS||stock===STOCK.RECORDS||stock===STOCK.FILES)return Array.from({length:n},()=>{
    const flat=stock===STOCK.RECORDS
    return bit(flat?.31:.15+.06*rng(),flat?.008:.02+.035*rng(),flat?.31:.2+.08*rng(),ROOM.PAINT,pick(rng,SPINES),1)
  })
  if(stock===STOCK.EMPTY)return []
  if(stock===STOCK.FOLDED)return Array.from({length:n>>1},()=>bit(.36,.05,.3,ROOM.FABRIC,pick(rng,PACKS),0,'trim'))
  if(stock===STOCK.BOXES)return Array.from({length:n>>1},()=>bit(.42+.12*rng(),.24,.34,ROOM.PAINT,0xa98458,2))
  const round=stock===STOCK.BOTTLES||stock===STOCK.CHILLED
  return Array.from({length:n},()=>round?bit(.075,.075,.24,ROOM.PLASTIC,pick(rng,PACKS),1):bit(.1+.12*rng(),.06+.05*rng(),.16+.1*rng(),ROOM.PAINT,pick(rng,PACKS),1))
}

// The baked models that are too big to fly in one piece.
const MODELS={
  desk:(a,rng)=>[bit(.78,.03,.78,ROOM.VENEER,a.color),bit(.72,.03,.6,ROOM.VENEER,a.color,1),bit(.71,.05,.06,ROOM.PLASTIC,DARK),bit(.72,.03,.06,ROOM.PLASTIC,DARK),
    bit(1.1,.07,.14,ROOM.PLASTIC,DARK),...splinters(rng,4,a.color)],
  sofa:(a,rng)=>[...cushions(rng,4,a.color),...boards(a,rng,2,FRAME),bit(.86,.17,.46,ROOM.FABRIC,a.color,0,'trim'),...splinters(rng,3,FRAME)],
  bedding:(a,rng)=>[bit(1.5,.2,1.05,ROOM.FABRIC,LINEN,2,'trim'),bit(1.1,.09,.8,ROOM.FABRIC,a.color,0,'trim'),...cushions(rng,2,LINEN),...boards(a,rng,3,FRAME),...splinters(rng,3,FRAME)],
  roundTable:a=>[bit(.98,.03,.98,ROOM.VENEER,a.color,0,'drum'),bit(.07,.07,.66,ROOM.PLASTIC,DARK),bit(.5,.03,.5,ROOM.PLASTIC,DARK,0,'drum')],
  bathtub:(a,rng)=>lumps(rng,9,.42,ROOM.PLASTIC,PORCELAIN,1),
  toilet:(a,rng)=>lumps(rng,7,.24,ROOM.PLASTIC,PORCELAIN,1),
  basin:(a,rng)=>lumps(rng,6,.22,ROOM.PLASTIC,PORCELAIN,1),
  sink:()=>[bit(.5,.12,.4,ROOM.STEEL,CHROME)],
  floorLamp:()=>[bit(.03,.03,1.35,ROOM.STEEL,CHROME),bit(.3,.22,.3,ROOM.FABRIC,0xcdbb95,0,'drum')],
  tableLamp:()=>[bit(.2,.16,.2,ROOM.FABRIC,0xcdbb95,0,'drum')],
  globe:(a,rng)=>lumps(rng,4,.1,ROOM.PLASTIC,PORCELAIN,1),
  pendant:a=>[bit(.36,.18,.36,ROOM.STEEL,a.color,0,'drum')],
  // What hangs on walls and at windows, see room-fittings.js.
  curtains:a=>[bit(Math.min(.9,a.s.x),.05,.5,ROOM.FABRIC,a.color,0,'trim'),bit(a.s.x,.025,.025,ROOM.STEEL,CHROME)],
  blind:a=>Array.from({length:4},(_,i)=>bit(a.s.x*(.5+.15*i),.012,.05,ROOM.PAINT,a.color,1)),
  radiator:a=>[bit(a.s.x,.13,.5,ROOM.PAINT,a.color,1)],
  clothesRail:(a,rng)=>[bit(1.5,.03,.03,ROOM.STEEL,CHROME),...Array.from({length:5},()=>bit(.5,.05,.7,ROOM.FABRIC,pick(rng,PACKS),0,'trim'))],
  leaf:(a,rng)=>[bit(.3,.2,.3,ROOM.FABRIC,pick(rng,LEAVES),0,'rock')],
  rod:a=>[bit(a.s.y*.8,.03,.03,ROOM.VENEER,0x6b563f)]
}
const KINDS={
  [ROOM.SHELF]:(a,rng,variant)=>[...boards(a,rng,4),...contents(variant%16,rng,12),...splinters(rng,2,a.color)],
  [ROOM.CABINET]:(a,rng)=>[...boards(a,rng,4),...splinters(rng,4,a.color)],
  [ROOM.VENEER]:(a,rng)=>[...boards(a,rng,2),...splinters(rng,2,a.color)],
  [ROOM.STONE]:(a,rng,variant)=>lumps(rng,5,Math.min(.45,Math.max(a.s.x,a.s.z)*.3),ROOM.STONE,a.color,variant),
  [ROOM.TILE]:(a,rng,variant)=>lumps(rng,3,.14,ROOM.TILE,a.color,variant),
  [ROOM.CURTAIN]:a=>[bit(Math.min(.9,a.s.x),.05,.5,ROOM.FABRIC,a.color,0,'trim')],
  [ROOM.RUG]:()=>[],[ROOM.CARPET]:()=>[],[ROOM.LAMP]:()=>[]
}
// A flat thing or a small one lies there as it was, on its largest side.
function asItWas(a){
  const {x,y,z}=a.s,sides=[x,y,z].sort((p,q)=>q-p)
  if(y<=Math.min(x,z)+1e-6)return [{shape:a.shape,s:a.s.clone(),param:a.param,color:a.color,mat:a.mat}]
  return [{shape:a.shape,s:vec(sides[0],sides[2],sides[1]),param:finish(ROOM.PAINT,1),color:a.color,mat:M.ROOM}]
}
export function bitsOf(a,rng){
  if(a.mat!==M.ROOM&&a.mat!==M.TREE&&a.shape!=='rod')return []
  const kind=a.mat===M.ROOM?a.param%64:-1,variant=Math.floor(a.param/64)
  if(kind<0||kind===ROOM.MODEL)return MODELS[a.shape]?.(a,rng)??[{shape:a.shape,s:a.s.clone(),param:a.param,color:a.color,mat:a.mat}]
  if(KINDS[kind]&&Math.max(a.s.x,a.s.y,a.s.z)>.3)return KINDS[kind](a,rng,variant)
  return asItWas(a)
}
// The colours that fly when it is hit, for the chips of effects.js.
export function chipColors(parts){
  const tones=[]
  for(const a of parts){
    const kind=a.param%64
    if(a.shape==='sofa'||a.shape==='bedding'||kind===ROOM.FABRIC||kind===ROOM.LEATHER)tones.push(LINEN,a.color)
    else if(kind===ROOM.STONE||kind===ROOM.TILE)tones.push(0xb9b4aa,a.color)
    else if(a.shape==='bathtub'||a.shape==='toilet'||a.shape==='basin')tones.push(PORCELAIN)
    else tones.push(PULP,a.color)
    if(tones.length>5)break
  }
  return tones
}
// How a bit comes to rest: flat, or leaning on what lies below it.
export function lying(rng,heap){
  const lean=heap*(.1+.55*rng())
  return rot((rng()-.5)*lean,rng()*TAU,(rng()-.5)*lean)
}
