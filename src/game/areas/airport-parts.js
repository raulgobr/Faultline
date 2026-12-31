import {ID,MAT as M,link,part,placed,rot,vec} from '../common.js'
import {airportPieces,piece} from './airport-mesh.js'

// Small words for the builders of the airfield: solid boxes, members of a
// structure (see steelwork.js) and the colours that they share.
export const WHITE=0xeef0ee,CHALK=0xf2f1ea,STEEL=0x3a444a,SILVER=0xaeb5b8,GALV=0x8f989b,DARK=0x22282c,BLACK=0x14171a
export const STONE=0xb3afa6,YELLOW=0xf0b722,SAFETY=0xd8581f,TEAL=0x0f6f78,NAVY=0x1c3553,AMBER=0xffd9a0
export const RED_LIGHT=0xff2b16,GREEN_LIGHT=0x2cff7a,BLUE_LIGHT=0x2f6bff,WHITE_LIGHT=0xfff2d8
export const quarter=Math.PI/2,SIDES=[-1,1]
// The airfield is paved a little above the pavement of the city. Everything
// that belongs to it stands at this height.
export const FLOOR=.26

export const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
export const member=(id,mass,hp,parts,on=[],extra={})=>({id,mass,hp,parts,on,...extra})
export const trim=a=>Object.assign(a,{cosmetic:true})
// Every baked mesh is one instance of a unit box, `piece` puts it in its place.
export {piece}
export const pieceBox=name=>airportPieces()[name].box

// Parts of a thing around its own axis, moved to a place in the structure.
export const at=(parts,x,y,z,q=ID)=>placed(parts,vec(x,y,z),q)
export const rod=(a,b,width,color=STEEL,mat=M.METAL,shape='rod')=>link(vec(...a),vec(...b),width,color,mat,shape)
export const tyre=(x,y,z,r,w)=>part(x,y,z,r*2,w,r*2,0x1b1c1d,M.TIRE,rot(0,0,quarter),'barrel')
export const lamp=(x,y,z,w,h,d,color=WHITE_LIGHT,shape='box')=>trim(part(x,y,z,w,h,d,color,M.GLOW,ID,shape))
