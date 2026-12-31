import {Model} from './rooms-kit.mjs'
import {roomBox} from '../../src/game/furniture-shapes.js'
import {SHELVES,CUPBOARDS,UNITS,UNIT,PLANTS,POTS,shelfName,kitchenModel} from '../../src/game/furniture-rich.js'
import * as seats from './furniture-seats.mjs'
import * as office from './furniture-office.mjs'
import * as bath from './furniture-bath.mjs'
import * as shop from './furniture-shop.mjs'
import * as cabinets from './furniture-cabinets.mjs'
import * as small from './furniture-small.mjs'
import {shelf} from './furniture-shelves.mjs'
import {plant} from './furniture-plants.mjs'

// The furniture of the rooms. `twins` are close-ups of shapes that
// furniture-shapes.js builds, in the same boxes.
const twins={officeChair:seats.officeChair,chair:seats.chair,stool:seats.stool,sofa:seats.sofa,armchair:seats.armchair,bedding:seats.bedding,
  desk:office.desk,workset:office.workset,roundTable:office.roundTable,
  toilet:bath.toilet,basin:bath.basin,bathtub:bath.bathtub,sink:bath.sink,
  till:shop.till,espresso:shop.espresso,clothesRail:shop.clothesRail,crate:shop.crate}
// Drawn by the same function near and far, in the box of the workset, so that
// a part list may name any of the three.
const kinds={worksetTwin:[office.worksetTwin,'workset'],worksetLight:[office.worksetLight,'workset']}
const shade={reach:.45,strength:.9},middle=[0,0,0]

const draw=(build,fine)=>{const m=new Model(fine);build(m);return m.parts}
const box=name=>({p:roomBox(name).p.toArray(),s:roomBox(name).s.toArray()})
// Close-ups of parts that are plain boxes in the lists, see room-close.js:
// name, size and middle of the box, and the parts.
function* rich(){
  yield ['pedestal',[.4,.56,.52],[0,.31,0],draw(office.pedestal,true)]
  yield ['divider',[1.59,.42,.03],middle,draw(office.divider,true)]
  for(const one of SHELVES){
    const [stock,boards,...s]=one
    yield [shelfName(stock,boards),s,[0,s[1]/2,0],shelf(one)]
  }
  for(const [name,[,...s]] of Object.entries(CUPBOARDS))yield [name,s,middle,cabinets.cupboard(name)]
  for(const n of UNITS){
    const w=n*UNIT
    yield [kitchenModel('Base',n),[w,.78,.58],middle,cabinets.kitchenBase(n)]
    yield [kitchenModel('Wall',n),[w,.7,.34],middle,cabinets.kitchenWall(n)]
    yield [kitchenModel('Top',n),[w+.01,.035,.64],middle,cabinets.kitchenTop(n)]
  }
  yield ['fridge',[.6,1.84,.64],middle,cabinets.fridge()]
  yield ['hob',[.58,.012,.5],middle,cabinets.hob()]
  yield ['hood',[.6,.07,.46],middle,cabinets.hood()]
  yield ['showerCurtain',[1,1.78,.05],middle,bath.curtain()]
  yield ['towel',[.44,.66,.03],middle,bath.towel()]
  yield ['counterShop',[1.9,.95,.62],middle,shop.counterShop()]
  yield ['counterBar',[3.2,1,.62],middle,shop.counterBar()]
  yield ['coffeeTable',[1.05,.045,.55],middle,small.coffeeTable()]
  yield ['television',[1.25,.72,.04],middle,small.television()]
  yield ['framed',[1,.7,.03],middle,small.picture()]
  yield ['mug',[1,1,1],middle,small.mug()]
  yield ['bin',[1,1,1],middle,small.bin()]
  yield ['stand',[1.18,.7,.9],middle,small.stand()]
  yield ['clothesPile',[.28,.12,.32],middle,small.clothesPile()]
  const {p,s}=box('potted')
  for(const name of [...PLANTS,...POTS])yield [name,s,p,plant(name)]
}
export default function*(){
  for(const name in twins)yield {name:name+'+',box:box(name),parts:draw(twins[name],true),shade}
  for(const name in kinds)for(const fine of [false,true])yield {name:name+(fine?'+':''),box:box(kinds[name][1]),parts:draw(kinds[name][0],fine),shade}
  for(const [name,s,p,parts] of rich()){
    yield {name,box:{p,s},parts:draw(m=>m.box(0,...p,...s),false),shade:false}
    yield {name:name+'+',box:{p,s},parts,shade,open:name.startsWith('plant')||name.startsWith('pot')}
  }
}
