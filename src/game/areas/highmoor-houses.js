import {MAT as M,TAU,part,placed,rot,vec} from '../common.js'
import {model} from './east-models.js'
import {bare,doors,trimming,windows} from './oldtown-houses.js'
import {sheets,SNOW} from './highmoor-chalets.js'
import {moor} from './highmoor-models.js'

// The houses around the square: shops below, homes above. Their walls are those
// of a tower, so one can go in and up; a storey of logs, balconies and a broad
// roof make houses of the valley of them.
const BAY=5.2,FACE=.18,quarter=TAU/4,LAMPS=0xffd08a,LIGHT=0xb08a5e      // the frames in the logs
const OVER={front:1.7,back:1.1,side:1.35}
const onWall=(name,color,{z=FACE,x=0,y=0,mat=M.PLAIN}={})=>model(name,color,mat,{at:vec(x,y,z)})
const fitting=(...a)=>trimming(onWall(...a))

// A gabled roof over a tower, cut at its bays. `face` is the side its gable
// looks at. The walls below the gables belong to the crown as well.
export function gabled(b,{face=0,roof,wood,pitch=.42,over=OVER,snowy=1,stack=true}){
  const side=face&1,W=side?b.d:b.w,D=side?b.w:b.d,n=side?b.nx:b.nz,rise=W/2*pitch,q=rot(0,face*quarter)
  const cuts=[D/2+over.front,...Array.from({length:n-1},(_,i)=>D/2-(i+1)*BAY),-D/2-over.back]
  const parts=sheets({W,D,eave:0,pitch,over,roof,wood,snowy,cuts}).flatMap(a=>a.parts)
  for(const [s,turn] of [[1,0],[-1,2]]){
    parts.push(moor('moorGable',wood,M.LOUVER,{at:vec(0,0,s*(D/2+.06)),q:rot(0,turn*quarter),sx:W/9,sy:rise/2.2}))
    for(const x of W>12?[-1.6,1.6]:[0])parts.push(moor('moorWindow',0x2f5a41,M.PLAIN,{at:vec(x,1.05,s*(D/2+.21)),q:rot(0,turn*quarter)}))
  }
  if(stack){
    const x=W*.2,z=-D*.2,top=rise+.7
    parts.push(part(x,top/2,z,1.1,top,1.1,0xe9e4d8),moor('moorChimney',0xe9e4d8,M.PLAIN,{at:vec(x,top-.1,z),sx:1.25,sz:1.25}))
    b.flue=vec(x,top+1.3,z).applyQuaternion(q).add(vec(b.x,b.top,b.z))
  }
  b.crown=placed(parts,vec(b.x,b.top,b.z),q)
  b.pitched=true
}

// `front` is the side of the shop: 0 south, 1 east, 2 north, 3 west; `gable` the
// side the roof looks at. `logs` storeys at the top are of timber.
export function house(kit,{x,z,nx=3,nz=2,levels=3,front=2,gable=front,logs=1,color=0xefe8d8,wood=0x5f3f27,trim=0xe9e1cf,shutters=0x9c2f26,
  roof=0x655c52,name,use='housing',shop=null,balcony=true,snowy=1,pitch,stack}){
  const b=kit.tower(x,z,{nx,nz,levels}),back=(front+2)%4,plan={color,trim,shutters,flowers:true,door:0x5a3422}
  for(const {f,side,i,across,mount} of bare(b,{name,use,color,trim,fronts:[front,back]})){
    const out=[],facing=side===front,timber=f>=levels-logs&&f>0
    if(f===0){
      shopFront(kit,out,facing?shop:null,i===Math.floor((across-1)/2),plan)
      if((facing||side===back)&&i===Math.min(2,across-1))doors(out,plan)
    }else{
      windows(out,timber?{...plan,trim:LIGHT}:plan,f,i+side)
      if(timber)out.push(moor('moorClad',wood,M.LOUVER,{at:vec(0,0,FACE-.05)}))
      if(facing&&balcony)out.push(moor('moorLoggia',wood,M.WOOD,{at:vec(0,.02,FACE+.1)}))
      else if(f===levels-logs)out.push(trimming(part(0,.02,FACE+.08,BAY,.26,.3,wood,M.WOOD)))
    }
    mount(out)
  }
  gabled(b,{face:gable,roof,wood,snowy,pitch,stack})
  b.neighborhood='Highmoor'
  return b
}
// The ground floor: panels under the glass, a board with the name, an awning.
function shopFront(kit,out,shop,middle,{trim}){
  out.push(fitting('shopBoard',shop?.board??0x5f3f27),fitting('shopRiser',shop?.board??0x8b8577))
  if(!shop)return
  out.push(fitting('shopLamps',LAMPS,{mat:M.GLOW}))
  if(middle)out.push(kit.sign(shop.name,0,3.31,.445,Math.min(4.1,.44*shop.name.length),.42,shop.ink??trim))
  if(shop.awning&&!middle)out.push(onWall('awning',shop.awning))
}
export {FACE,BAY,SNOW}
