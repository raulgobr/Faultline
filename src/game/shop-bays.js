import {closeBay} from './close-bays.js'
import {MAT as M,ID,part,vec} from './common.js'
import {businesses} from './labels.js'

// Shops near the player: a front with frames, a door and clear glass in a real
// opening, goods in the window and a lit room behind them. The flat panel of
// the far view (materials/facade-street.js) throws dice for the picture, its
// side and the paint of each shop. The same dice are thrown here, so a shop
// stays the same when one comes nearer. Models: tools/models/shops*.mjs.
const f=Math.fround,fract=x=>f(x-Math.floor(x))
// hash12() and hash22() of the shaders in their precision.
function mixed(a,b,c){
  const d=f(f(f(a*f(b+f(33.33)))+f(b*f(c+f(33.33))))+f(c*f(a+f(33.33))))
  return [f(a+d),f(b+d),f(c+d)]
}
function hash12(x,y){
  const [a,b,c]=mixed(fract(f(x*f(.1031))),fract(f(y*f(.1031))),fract(f(x*f(.1031))))
  return fract(f(f(a+b)*c))
}
function hash22(x,y){
  const [a,b,c]=mixed(fract(f(x*f(.1031))),fract(f(y*f(.103))),fract(f(x*f(.0973))))
  return [fract(f(f(a+b)*c)),fract(f(f(a+c)*b))]
}
// shopPaint() of the shader as sRGB.
const paints=[[.24,0x283f37],[.44,0x242c3f],[.64,0x2b2b2c],[.8,0x612e28],[9,0xa29c8e]]
const paintOf=dice=>paints.find(([to])=>dice<to)[1]

// Which shop stands in a bay: picture 0 to 8, mirrored or not, and its paint.
export function shopAt(pane){
  const number=pane.suite%4096-1,lot=Math.floor(number/36),[a,b]=hash22(f(number*f(1.7)),f(lot+.5))
  return {lot,picture:Math.floor(f(8.99)*a),mirrored:b<.5,paint:paintOf(hash12(number,f(lot+f(9.3))))}
}
// Goods and room that fit each picture of public/art/stores.webp: gifts, bar,
// records, grocer, diner, coffee, books, bakery, clothes.
const GOODS=[6,7,8,3,4,5,0,1,2]
// What stands on the pavement: flowers, fruit, cheap books, a bench with the
// menu, or clipped trees beside a cellar hatch.
const YARD=[0,4,2,1,3,3,2,3,4]
const SQUEEZE=[-.17,.888]             // the last bay before a corner is narrower

const isAwning=a=>a.mat===M.PLAIN&&a.s.x>4.9&&a.s.y<.5
const isStrip=a=>a.mat===M.GLOW&&a.s.x>4&&a.s.y<.06
const isRib=a=>a.pillar&&a.s.x<.2
const isCornice=a=>a.mat===M.METAL&&a.s.y===.235
// The hanging box of lightBox() in boroughs.js: casing, lit field and marks.
const isCasing=a=>a.mat===M.METAL&&a.s.y===1.47
const isField=a=>a.mat===M.GLOW&&a.s.y===1.32
const isMark=a=>a.mat===M.GLOW&&a.s.x===.56
// Shaft, cap and foot of the column between two shops.
const isColumn=a=>a.pillar&&a.s.x===.68
const isColumnTrim=a=>a.structural&&(a.s.x===.84||a.s.x===.8)
const isEntrance=a=>a.mat===M.GLASS&&a.param===3

// The flat panel with a hole in it, painted as the panel is.
const wallAround=site=>({...site.facade(site.last?'shopWallEnd':'shopWall'),glassEdge:0})

// Shops without an awning have a board with a cornice, lamps on swan necks and
// the name in raised letters: that of the hanging sign if there is one.
function signBoard({b,at,last,usual},paint,seed){
  const known=usual.find(a=>a.mat===M.SIGN),name=known?known.param:(b.index+at)%businesses.length
  return [part(0,-2,.18,1,1,1,paint,M.SHOP,ID,last?'shopFasciaEnd':'shopFascia',seed),
    part(last?.31:.47,1.47,.18,1,1,1,paint,M.SHOP,ID,'shopName'+name%businesses.length,seed)]
}

export function shopBay(site){
  const {b,pane,usual,last,first}=site
  if(pane.shape&&pane.shape!=='box'||usual.some(isEntrance))return null
  const shop=shopAt(pane)
  if(!b.residential&&shop.lot%3)return null
  const look=site.dice(1),front=look<.42?'A':look<.7?'B':'C',seed=shop.lot*64+shop.picture*4+(shop.mirrored?2:0)
  const [shift,wide]=last?SQUEEZE:[0,1]
  const put=(shape,param=seed,color=shop.paint)=>part(shift,-2,.18,wide,1,1,color,M.SHOP,ID,shape,param)
  // The windows of both streets look into a corner: a room one metre deep.
  const shallow=first||last||site.n<3
  const parts=[put('shopFront'+front),put((shallow?'shopGoods':'shopRoom')+GOODS[shop.picture],seed+1)]
  if(!last&&site.dice(3)<.4)parts.push(put('shopYard'+YARD[shop.picture],seed))
  const canopy=usual.find(isAwning),out=[wallAround(site)]
  if(canopy)parts.push(part(0,-2,.18,1,1,1,canopy.color,M.SHOP,ID,'shopAwning',seed))
  else parts.push(...signBoard(site,shop.paint,seed))
  out.push(...site.place(parts))
  const field=usual.find(isField),disc=usual.some(a=>isMark(a)&&a.shape==='drum')
  for(const a of usual){
    if(a===pane||isRib(a)||isColumnTrim(a)||isField(a)||isMark(a)||(canopy?isAwning(a)||isStrip(a):isCornice(a)))continue
    if(isColumn(a))out.push(...site.place([part(0,-2,.18,1,1,1,a.color,M.SHOP,ID,'shopColumn'+Math.floor(site.dice(2)*4),seed)]))
    else if(isCasing(a))out.push({...a,shape:disc?'shopBladeDisc':'shopBladeSquare',s:vec(1,1,1),color:field.color,mat:M.SHOP,param:-1})
    else out.push(a)
  }
  return out
}
closeBay('street',shopBay,{recess:.3})
