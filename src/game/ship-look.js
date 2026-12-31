import {ID,MAT as M,rot,vec} from './common.js'
import {FAR} from './far-shore.js'
import {CAST} from './ship-plan.js'

// How a large ship is drawn. Its part list stays what the rest of the game works
// with: boxes that stop shots, carry the player and are torn off one by one. Parts
// that name a baked piece in `look` are drawn as that piece as long as nothing of
// them is missing, and as themselves afterwards. So a bridge that was hit falls
// apart in its boxes while the rest of the ship keeps every rail.
//
// Looks that are more than one piece, and the way of painting them.
// The blue one is called Ostervik, her sister in the docks is not.
const BLUE=0x24425a,HULL=['freighterStern','freighterWaist','freighterBow']
const SETS={freighterHull:({color})=>[...HULL,color===BLUE?'freighterName':'freighterNameWest']}
const PLATED={freighterHull:true}
// The same piece on the other side, turned about where it stands.
const TURNED={freighterBoatPort:'freighterBoat'},ABOUT=rot(0,Math.PI)
const room=a=>a.s.x*a.s.y*a.s.z
// Notes down how much there is of every look, and where its middle is. Called once,
// when the parts are new.
export function fitOut(parts){
  const looks=new Map()
  for(const a of parts)if(a.look){
    const g=looks.get(a.look)??{whole:0,heart:vec()}
    g.whole+=room(a)
    g.heart.addScaledVector(a.p,room(a))
    looks.set(a.look,g)
  }
  for(const g of looks.values())g.heart.divideScalar(g.whole)
  for(const a of parts)if(a.look)a.entire=looks.get(a.look)
  return parts
}
const at=vec()
// The pieces for one look, or nothing if a part of it is gone.
function pieces(look,parts){
  const {whole,heart}=parts[0].entire
  let sum=0,main=parts[0]
  at.set(0,0,0)
  for(const a of parts){
    sum+=room(a)
    at.addScaledVector(a.p,room(a))
    if(room(a)>room(main))main=a
  }
  if(Math.abs(sum/whole-1)>.002)return null
  // Half a wreck has another middle than the ship had.
  const p=at.divideScalar(sum).sub(heart).clone(),style=PLATED[look]?FAR.PLATING:FAR.PAINTED,other=TURNED[look]
  if(other)p.x+=2*heart.x
  return (SETS[look]?.(main)??[other??look]).map(shape=>({...bare(main),p,q:other?ABOUT:ID,s:vec(...CAST[shape].s),shape,mat:M.FAR,param:style+.5}))
}
const bare=({color,coverage,canyon})=>({color,...coverage!==undefined&&{coverage},...canyon!==undefined&&{canyon}})
// A column of containers in a row of them. Its long sides are hidden where others
// stand as high to its left and right.
const covers=(b,a,side)=>Math.abs(b.p.z-a.p.z-side*2.5)<.2&&b.p.y-b.s.y*.5<a.p.y-a.s.y*.5+.1&&b.p.y+b.s.y*.5>a.p.y+a.s.y*.5-.1
const crate=(a,_,row)=>({...a,shape:([-1,1].every(side=>row.some(b=>covers(b,a,side)))?'shipInner':'shipStack')+a.crate,
  param:(Math.floor(a.param)===FAR.BOX?FAR.FREIGHT:FAR.STACKED)+a.param%1})

// Lists of parts that come near together, each with its room in the ship. What has
// no close-up is the last one. `many` are rich and numerous, they come near later.
function sort(parts){
  const looks=new Map(),bays=new Map(),rest=[],out=[]
  for(const a of parts){
    if(a.look)looks.has(a.look)?looks.get(a.look).push(a):looks.set(a.look,[a])
    else if(a.crate>0&&a.crate<4&&a.shape==='box'){
      const x=Math.round(a.p.x)
      bays.has(x)?bays.get(x).push(a):bays.set(x,[a])
    }else rest.push(a)
  }
  for(const [look,list] of looks){
    const made=pieces(look,list)
    if(!made){rest.push(...list);continue}
    for(const a of made){
      const {from,to}=CAST[a.shape],lo=vec(...from),hi=vec(...to)
      if(a.q===ABOUT){lo.x*=-1;lo.z*=-1;hi.x*=-1;hi.z*=-1}
      out.push({parts:[a],p:lo.clone().add(hi).multiplyScalar(.5).add(a.p),s:hi.sub(lo).set(Math.abs(hi.x),hi.y,Math.abs(hi.z))})
    }
  }
  for(const list of bays.values()){
    const lo=vec(1e3,1e3,1e3),hi=vec(-1e3,-1e3,-1e3)
    for(const {p,s} of list){lo.min(at.copy(s).multiplyScalar(-.5).add(p));hi.max(at.copy(s).multiplyScalar(.5).add(p))}
    out.push({parts:list.map(crate),p:lo.clone().add(hi).multiplyScalar(.5),s:hi.sub(lo),many:true})
  }
  if(rest.length)out.push({parts:rest,p:null,s:null})
  return out
}
const known=new WeakMap()
// A list of parts is never changed in place, damage makes a new one.
export function dressed(parts){
  let made=known.get(parts)
  if(!made)known.set(parts,made=parts.some(a=>a.look||a.crate)?sort(parts):[{parts,p:null,s:null}])
  return made
}
