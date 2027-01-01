import {ID,MAT as M,part} from '../common.js'
import {afar,slight} from '../afar.js'

// The halls of Meridian from more than half a kilometre away. Their models bring some
// thirty shapes of their own, and each of them would be a call in every picture of the
// old city. From there nobody can tell them from the boxes that one bumps into, and
// boxes are in the picture anyway.
const PANES=0x93a9ae          // a roof of glass with the sky on it
// What some of them look like from there: blades with their shadows between them, panes
// with a dark hall behind, tiles of five colours, and columns thinner than a pixel.
const TONES=new Map([['mhTile',0xcda468],['mhBlades',0x8f7453],['mhBladesDoor',0x8f7453],['mhGlass',0x5f6e70],['mhGlassDoor',0x5f6e70],['mhStrut',null]])
const own=a=>/^(mh|car[A-Z])/.test(a.shape)
const looks=new Set([M.CONCRETE,M.METAL,M.WOOD])

export function distant(m,glazed=false){
  const model=m.parts.find(own)
  if(!model)return afar(m.parts)
  // What stands inside is marked as fine and does not show.
  if(m.parts.every(a=>!own(a)||a.fine))return afar(m.parts.filter(a=>!own(a)))
  const tone=glazed?PANES:TONES.get(model.shape)
  if(tone===null)return []
  const color=tone??model.color,mat=tone===undefined&&looks.has(model.mat)?model.mat:M.PLAIN
  const boxes=m.shapes.map(h=>part(h.p.x,h.p.y,h.p.z,h.s.x,h.s.y,h.s.z,color,mat,h.q??ID)).filter(a=>!slight(a))
  return [...boxes,...afar(m.parts.filter(a=>!own(a)))]
}
