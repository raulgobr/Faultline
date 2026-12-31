import {MAT as M} from './common.js'
import {closeBay,closeMount} from './close-bays.js'
import {loaded} from './close-ups.js'
import {windowRow} from './window-holes.js'
import {hash12} from '../render/block-walls.js'

// Which modelled bay stands where on the glass, metal and concrete towers. The
// models are baked by tools/models/curtain.mjs. A building keeps to one design,
// and single bays differ from their neighbours, as on a real front: a vent that
// stands open, louvres instead of glass where the plant takes its air.
const VENTS=.13,SHADED=.42,COOLED=.5   // shares of bays, of glass towers, of others

// The panes give way to the model. Fins, ledges and posts are parts of their
// own, with a richer shape in the same box and colour.
const swaps=[
  {fits:a=>a.mat===M.METAL&&a.s.y===.235,shape:(a,style)=>style===1?'towerCourse':'towerLedge'},
  {fits:a=>a.pillar&&a.s.x===.28,shape:()=>'pierFin'},
  {fits:a=>a.pillar&&a.s.x===.123&&a.s.z>1,shape:()=>'steelFin'},
  {fits:a=>a.pillar&&a.s.x===.435&&a.s.z===.435,shape:()=>'towerPost'}
]
export function richer(a,style){
  if(a.shape!=='box')return a
  const swap=swaps.find(s=>s.fits(a))
  return swap?{...a,shape:swap.shape(a,style)}:a
}
// Storeys that hold machines have louvres. The same rule as plantStorey() in
// render/materials/facade-trim.js, which draws them from afar.
const plant=(b,f)=>f>4&&(f+Math.floor(hash12(b.index??0,67.9)*11))%13===0
const dressed=(site,shape)=>[site.facade(shape),...site.usual.filter(a=>a.mat<M.FACADE||a.mat>=M.ROOF)]

export function glassShape({b,f,house,dice}){
  const {count,sill}=windowRow(b,f),name=`curtain${count}${sill<.2?'Low':'High'}`
  if(plant(b,f))return name+'P'
  if(dice(1)<VENTS)return name+'B'
  return name+(house(1)<SHADED?'S':'A')
}
export function gridShape({b,f,dice}){
  const {pier,sill}=windowRow(b,f)
  return `grid${pier<.29?'Slim':'Wide'}${sill<.86?'Low':'High'}${dice(1)<VENTS*2?'B':'A'}`
}
const framed=(name,{b,f,dice,house})=>name+(plant(b,f)?'P':dice(1)<VENTS?'B':house(2)<COOLED?'C':'A')
export const pierShape=site=>framed('piers'+windowRow(site.b,site.f).count,site)
export const steelShape=site=>framed('steel',site)

// Methods of a site need it as their `this`.
const asked=site=>({b:site.b,f:site.f,dice:k=>site.dice(k),house:k=>site.house(k)})
closeBay('curtain',site=>dressed(site,glassShape(asked(site))),{recess:.08,strip:true})
closeBay('grid',site=>dressed(site,gridShape(asked(site))),{recess:.3})
closeBay('piers',site=>dressed(site,pierShape(asked(site))),{recess:.24,strip:true})
closeBay('steel',site=>dressed(site,steelShape(asked(site))),{recess:.17,strip:true})
// The street storey of these towers belongs to others, its fins and ledges do not.
const OURS=new Set([0,1,3,5])
// The models of a shop may be there before these are.
const ready=(a,rich)=>loaded.names.has(rich.shape)?rich:a
closeMount(({b},parts)=>OURS.has(b.style)&&!b.residential?parts.map(a=>ready(a,richer(a,b.style))):parts)
