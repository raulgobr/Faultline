// The street level of the city: shop fronts with a room behind the glass, the
// goods in their windows, awnings, signs, columns and what hangs on walls.
// All shapes share the frame of a bay, see shops-tools.mjs. Their box is one
// metre around its origin, so a part of size one stands where it was drawn.
import {modern,recessed,traditional} from './shops-front.mjs'
import {goods,room,roomOf} from './shops-goods.mjs'
import {column} from './shops-columns.mjs'
import {yard} from './shops-yard.mjs'
import {awning,blade,fascia,name,wall} from './shops-outside.mjs'

// Counter, rail of clothes, bar or book shelves behind the goods.
const ROOMS=[3,0,1,0,2,0,3,2,3]
const box={p:[0,0,0],s:[1,1,1]}
// The wall takes the place of the flat pane and has its box.
const pane={p:[0,2,-.18],s:[5.2,4,.36]}
// Order of `businesses` in src/game/labels.js.
const NAMES='LUMEN NORTH HELIX ATLAS LEVEL MERIT CROWN MIRA PORT SOLAR HOTEL HAVEN'.split(' ')
const shape=(name,parts,more={})=>({name,box,parts,shade:{reach:.45,strength:1},edge:.9,...more})
export default function*(){
  yield shape('shopFrontA',traditional())
  yield shape('shopFrontB',recessed())
  yield shape('shopFrontC',modern())
  // Behind the glass: goods and a deep room, or at a corner, where the windows
  // of both streets look into it, a room of one metre. Those do without baked
  // shade: it takes most of the time of a bake.
  for(let n=0;n<9;n++)yield shape('shopGoods'+n,[...goods(n),...room(false).parts],{shade:false,edge:0})
  for(let n=0;n<9;n++)yield shape('shopRoom'+n,[...goods(n),...roomOf(ROOMS[n])],{shade:{reach:.22,strength:1},edge:0})
  yield {name:'shopWall',box:pane,parts:wall(2.6),shade:false}
  yield {name:'shopWallEnd',box:pane,parts:wall(2.14),shade:false}
  yield shape('shopAwning',awning(),{edge:0})
  yield shape('shopFascia',fascia(),{edge:0})
  yield shape('shopFasciaEnd',fascia(2.14),{edge:0})
  yield shape('shopBladeDisc',blade(true),{edge:0})
  yield shape('shopBladeSquare',blade(false),{edge:0})
  for(let n=0;n<4;n++)yield shape('shopColumn'+n,column(n),{edge:.9})
  for(let n=0;n<5;n++)yield shape('shopYard'+n,yard(n),{shade:{reach:.3,strength:1},edge:0})
  for(let n=0;n<NAMES.length;n++)yield shape('shopName'+n,name(NAMES[n]),{shade:false,edge:0})
}
