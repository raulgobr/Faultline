import {plainCraft} from './plain-craft.js'

// The stone barge behind the tug: a riveted hopper barge, 38 m long, with
// narrow side decks around a heaped load of quarry stone. Boxes of its baked
// pieces from the middle of the barge, `[x,y,z,w,h,d]`; the bake reads them too.
// Hull and load are what stops shots and carries the player. The deck gear lies
// on them and has no meaningful box of its own.
export const BARGE_PIECES={bargeHull:[0,.9,0,38,2.8,10.4],bargeStone:[0,2.9,0,33,1.8,8.2],bargeDeck:[0,2.6,0,38,.6,10.3]}
const COLORS={bargeHull:0x4a3a31,bargeStone:0x81776a,bargeDeck:0x5b5f5e}

// `middle` is where the barge lies behind the tug. Everything but the tow line
// belongs to the barge and is centred there, see boat-crew.js and boat-damage.js.
export function bargeParts(middle){
  const {out,add,keel}=plainCraft()
  for(const [name,[x,y,z,w,h,d]] of Object.entries(BARGE_PIECES))keel(middle+x,y,z,w,h,d,COLORS[name],name)
  const deck=out.at(-1)
  Object.assign(deck,{solid:false,thin:true,box:deck.s})
  add(middle+22.4,2.3,0,9,.09,.09,0x22262a)
  return out
}
