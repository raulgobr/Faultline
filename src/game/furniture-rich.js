import {STOCK} from './room-kinds.js'

// Close-ups of furniture that is made of plain boxes. Each was modelled at the
// size in this table, in metres, and is stretched to the box it stands for.
// tools/models/furniture.mjs bakes them.
const EDGE=.024                    // of a board, as in room-shelves.js
const PITCH={BOOKS:.33,GROCERY:.36,BOTTLES:.4,FOLDED:.39,RECORDS:.36,FILES:.4,DECOR:.42,BREAD:.3,CHILLED:.33,BOXES:.5}
// Stock, boards, width, height and depth.
export const SHELVES=[
  ['BOOKS',7,1.22,2.35,.38],['BOOKS',6,1.4,2.1,.31],['BOOKS',3,1.2,1.05,.375],
  ['GROCERY',6,1.22,2.35,.38],['GROCERY',4,1.2,1.65,.375],
  ['RECORDS',6,1.22,2.35,.38],['RECORDS',2,1.2,1.05,.375],
  ['FILES',5,1.6,2.05,.42],['FILES',2,1.2,1.05,.375],
  ['FOLDED',5,1.22,2.35,.38],['DECOR',5,1.22,2.35,.38],['DECOR',4,.8,1.9,.32],
  ['BREAD',7,1.22,2.35,.38],['BREAD',1,.9,.34,.42],
  ['BOTTLES',5,1.22,2.35,.38],['BOTTLES',2,3.2,1.1,.3],
  ['CHILLED',7,1.22,2.35,.38],['BOXES',3,1.5,2,.5]
]
const stockName=n=>Object.keys(STOCK).find(name=>STOCK[name]===n)
const title=s=>s[0]+s.slice(1).toLowerCase()
export const shelfName=(name,boards)=>'shelf'+title(name)+boards
// The painted shelf has as many boards, so nothing jumps when he comes near.
export function shelfModel(stock,h){
  const name=stockName(stock)
  return PITCH[name]?shelfName(name,Math.max(1,Math.floor((h-EDGE)/PITCH[name]))):undefined
}
// Cupboards: doors, or 33 for drawers, then width, height and depth.
export const CUPBOARDS={
  wardrobe4:[4,1.9,2.25,.6],wardrobe3:[3,1.5,2.2,.58],bedside:[33,.45,.48,.4],lowboard:[3,1.7,.46,.4],
  sideboard2:[2,1,.8,.45],sideboard3:[3,1.8,.85,.42],sideboard4:[4,2.4,1.05,.42]
}
export function cupboardModel(doors,h){
  if(doors>32)return 'bedside'
  return h>1.5?doors>3?'wardrobe4':'wardrobe3':h<.6?'lowboard':'sideboard'+Math.max(2,Math.min(4,doors))
}
// Kitchens: number of units, 3 to 6 of about 60 cm.
export const UNITS=[3,4,5,6],UNIT=.592
export const kitchenModel=(kind,doors)=>'kitchen'+kind+Math.max(3,Math.min(6,doors))
// Plants of a man's height and small ones for boards and desks.
export const PLANTS=['plantFig','plantPalm','plantTongue'],POTS=['potFern','potSucculent']
