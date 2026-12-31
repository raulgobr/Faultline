import {H,MAT as M} from './common.js'
import {closeBay,closeMount} from './close-bays.js'
import {loaded} from './close-ups.js'

// Fronts of brick, limestone and deco near the player. The models come from
// tools/models/masonry.mjs and have their openings where the facade shader
// draws them, so a bay looks the same from afar, only flatter.
const isWall=a=>a.mat>=M.FACADE&&a.mat<M.ROOF
const isRib=a=>a.pillar&&a.s.x<.6                                      // the columns of a lobby are wider
const isBand=a=>a.cosmetic&&a.mat===M.CONCRETE&&a.s.x>4&&a.s.y<.3      // stone above and below the windows
const isLedge=a=>a.mat===M.METAL&&a.s.x>4.7&&a.s.y<.4                  // of a top storey, or of a deco belt
// What stays of the usual parts: columns, fire escapes, cooling units, signs.
const rest=(site,...drawn)=>site.usual.filter(a=>!isWall(a)&&!isRib(a)&&!drawn.some(is=>is(a)))
const pick=(list,x)=>list[Math.min(list.length-1,Math.floor(x*list.length))]
const quoin=site=>site.last&&site.p.y>site.b.base+H

// One house has one kind of stone work and one kind of sash. Which of them are
// up, bricked in or have flowers is up to those who live there.
closeBay('brick',site=>{
  const bands=site.usual.filter(isBand),pattern=pick(['','','Two','Six'],site.house(1)),parts=[site.facade('brickWall')]
  const busy=!bands.length||site.usual.some(a=>a.mat===M.LOUVER)       // a fire escape or a cooling unit is in the way
  for(const right of [false,true]){
    const x=site.dice(right?2:1)
    parts.push(site.facade(x>.965&&!busy?'brickBlind':(x<.2&&!busy?'brickSashUp':'brickSash')+pattern,right))
    if(x>.2&&x<.3&&!busy){
      const box=site.piece('brickFlowers',0x8a4a32)
      parts.push(right?{...box,p:site.facade('brickWall',true).p}:box)
    }
  }
  // Terraces in the old town have their own sills and heads.
  if(bands.length)parts.push(site.piece(pick(['brickTrim','brickHoods','brickBlocks'],site.house(2)),bands[0].color))
  if(site.f===1&&bands.length)parts.push(site.piece('brickBelt',bands[0].color))
  if(quoin(site)&&bands.length)parts.push(site.piece('brickQuoins',bands[0].color))
  const ledge=site.top&&bands.length&&site.usual.find(isLedge)
  if(ledge)parts.push(site.piece('brickCornice',ledge.color,ledge.mat))
  return ledge?[...parts,...rest(site,isBand,isLedge)]:[...parts,...rest(site,isBand)]
},{recess:.2})

// Every fifth storey has a belt, the top one a cornice.
closeBay('stone',site=>{
  const sash=k=>site.dice(k)<.16?'stoneSashOpen':'stoneSash'
  const parts=[site.facade('stoneWall'),site.facade(sash(1)),site.facade(sash(2),true)]
  if(site.top)parts.push(site.facade('stoneCornice'))
  else if(site.f%5===0||site.f===site.b.rows.length-2)parts.push(site.facade('stoneBelt'))
  if(quoin(site))parts.push(site.facade('stoneQuoins'))
  return [...parts,...rest(site)]
},{recess:.28})

closeBay('deco',site=>{
  const sash=k=>site.dice(k)<.18?'decoSashTipped':'decoSash',ledge=site.usual.find(isLedge)
  const parts=[site.facade('decoWall'),site.facade(sash(1)),site.facade(sash(2),true)]
  if(site.top)parts.push(site.facade('decoCrest'))
  if(ledge)parts.push(site.piece('decoBelt',ledge.color,ledge.mat))
  return [...parts,...rest(site,isLedge)]
},{recess:.3})

// Columns of the two lowest storeys get panels, a moulded cap and a plinth. They
// are told by their size, see place() in district.js.
const columns=[[.68,'pierShaft'],[.84,'pierCap'],[.8,'pierFoot']]
const isColumn=(a,width)=>a.shape==='box'&&a.s.x===width&&(a.s.z===.84||a.s.z===1||a.s.z===.96)
closeMount((site,parts)=>site.f>1||!loaded.names.has('pierShaft')?parts:parts.map(a=>{
  const column=columns.find(([width])=>isColumn(a,width))
  return column?{...a,shape:column[1]}:a
}))
