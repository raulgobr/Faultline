import {MAT as M,placed,vec} from '../common.js'
import {bakedPieces} from '../airliner-pieces.js'
import {isPainted} from '../airliner-types.js'
import {airliner} from './airport-planes.js'

// Aircraft of Cargo City that do not fly any more, made of the same members as those at
// the gates (airport-planes.js): on jacks in a hangar, in primer, or cut up in the
// graveyard.
const idOf=a=>a.name+(a.index||'')+(a.name==='engine'?a.side<0?'L':'R':'')
// Without its livery a part wears plain paint.
const bare=color=>a=>isPainted(a)?{...a,param:0,color,mat:M.CAB}:a

// The pieces of a plane by name, each around its own middle: {at,s,mass,parts}, with the
// seats and ribs that show at the torn ends.
export const planePieces=(type,livery,number=0,color=null)=>new Map(bakedPieces(type,livery,number).map(a=>{
  const parts=[...a.parts,...a.inside]
  return [idOf(a),{...a,parts:color===null?parts:parts.map(bare(color))}]
}))

// The members of a whole plane that stands on `feet` instead of its wheels: two below
// the middle, `front` below the front. `lift` metres up, its wheels hang free.
export function planeMembers(type,livery,{lift=0,feet=[],front=[],without=[],fuel=1,color=null,number=0}={}){
  const {members}=airliner({structure:def=>def},{type,livery,number,x:0,z:0}),up=vec(0,lift)
  const raised=list=>{
    const parts=placed(list??[],up)
    return color===null?parts:parts.map(bare(color))
  }
  return members.filter(m=>!without.includes(m.id)).map(m=>{
    const leg=m.id.startsWith('gear'),on=m.id==='mid'?feet:m.id==='front'?['mid',...front]:leg?[m.id==='gearN'?'front':'mid']:m.on
    return {...m,on,needs:m.id==='mid'?feet.length:m.id==='front'?1+front.length:1,...m.fuel?{fuel:m.fuel*fuel}:{},
      ...m.inside?{inside:raised(m.inside)}:{},parts:raised(m.parts),hulls:m.hulls.map(h=>({...h,p:h.p.clone().add(up)}))}
  })
}
