import {ID,MAT as M,part,seeded,vec} from '../common.js'
import {Kit} from '../furniture-kit.js'
import {Room} from '../furnish-room.js'
import {styleOf} from '../furnish.js'
import {shop as furnish} from '../furniture-shop.js'
import {SIDES,hull,trim} from './airport-parts.js'
import {SHOP} from './concourse-plan.js'

// A shop in the hall: a house without a front, open towards -z, furnished like the
// shops of the city. From afar only its larger pieces are drawn.
const {wide:W,deep:D,high:T}=SHOP,LARGE=.42
// What a close view adds to the plain boxes: the model of a case full of books takes the
// place of its box, small things stand on it.
const richly=a=>({...a,shape:a.rich??a.shape})
const small=a=>Math.max(a.s.x,a.s.y,a.s.z)<LARGE||a.fine
export function furnished(trade,seed,{w=W-.36,d=D-.2}={}){
  const kit=new Kit(.02),rng=seeded(seed*917+41)
  const room=new Room(kit,{x0:-w/2,x1:w/2,z0:-d/2,z1:d/2,windows:[],leaves:[],
    doors:[{p:vec(0,0,-d/2),dir:vec(0,0,-1),width:w-3,open:true}]},[],rng)
  furnish(room,styleOf({index:seed,name:'',use:'',residential:false},1),trade)
  const all=kit.parts.map(a=>trim(a))
  return {far:all.filter(a=>!small(a)),near:all.filter(a=>!a.within).flatMap(a=>[richly(a),...a.more?.at===a.p&&!a.more.instead?a.more.parts:[]]),solids:kit.solids}
}
// Shops of one trade are furnished alike, like those of a chain: putting the furniture
// where it fits is the slow part, a copy of it costs next to nothing.
const chains=new Map()
function chain(trade,seed){
  if(!chains.has(trade))chains.set(trade,furnished(trade,seed))
  return chains.get(trade)
}
const moved=(a,o)=>({...a,p:a.p.clone().applyQuaternion(o.q).add(o.p),s:a.s.clone(),q:o.q.clone().multiply(a.q)})
// The member of a structure that is this shop, at `o` = {p,q}. `shell` are the parts of
// the house itself, `trade` is what it sells.
export function shopParts(shell,trade,seed,o){
  const {far,near,solids}=chain(trade,seed),place=list=>list.map(a=>moved(a,o))
  // A sill of wood. What holds some of it catches fire, see timber.js.
  shell=[...shell,...place([trim(part(0,.02,-D/2-.1,W-1,.05,.5,0x8d5a36,M.WOOD))])]
  const parts=[...shell,...place(far)]
  // The small things are copied when somebody comes near for the first time.
  let close=null
  parts.closeUp={model:'shelfBooks7+',get parts(){return close??=[...shell,...place(near)]}}
  const walls=[hull(0,T/2,D/2-.1,W,T,.24),...SIDES.map(s=>hull(s*(W/2-.1),T/2,.7,.24,T,D-1.6)),hull(0,T+.37,-.12,W+.5,.75,D+.4),
    ...SIDES.map(s=>hull(s*(W/2-.8),T/2,-D/2+.08,1.6,T,.16))]
  return {parts,hulls:[...walls,...solids.map(b=>hull(b.p.x,b.p.y,b.p.z,b.s.x,b.s.y,b.s.z,b.q))].map(h=>({...h,p:h.p.clone().applyQuaternion(o.q).add(o.p),q:o.q.clone().multiply(h.q??ID)}))}
}
