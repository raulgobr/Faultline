import {MAT} from './common.js'

// Finishes inside buildings. `param` of a part with MAT.ROOM is its kind plus
// 64 times a variant. render/materials/rooms.js reads both and takes the
// numbers and paints from this file.
export const ROOM={WALL:0,PAINT:1,CARPET:2,WOOD:3,TILE:4,STONE:5,CEILING:6,FABRIC:7,VENEER:8,PLASTIC:9,
  SCREEN:10,LAMP:11,SHELF:12,PICTURE:13,LEATHER:14,BOARD:15,CABINET:16,MODEL:17,RUG:18,MIRROR:19,
  EXIT:20,LETTERS:21,STEEL:22,CURTAIN:23,RAW:24,FOIL:25}
export const finish=(kind,variant=0)=>kind+64*variant

// A partition belongs to two rooms, so its param carries one code per face:
// a paint and what is laid over it.
export const PAINTS=[0xe9e5dc,0xd8d2c4,0xc9cdca,0xb7c1bb,0x8fa39a,0x5f7772,0xa9b7c4,0x5d7084,
  0xd9b99b,0xc48e6c,0x9a5b45,0xe2cf9f,0x6e6a66,0x3a3e42,0xcab6a4,0xf3f1ea]
export const COVER={PAINT:0,TILES:1,SLATS:2,MARBLE:3,BRICK:4,BOARDS:5,PAPER:6,DADO:7}
export const wallCode=(paint,cover=0)=>paint+16*cover
export const wallParam=(front,back)=>finish(ROOM.WALL,front+128*back)
// A piece of a torn wall, whose edges show its core. It can be narrower than
// the wall is thick, so it says which way the wall runs.
export const cutWall=(param,thinX)=>param%1048576+1048576*(thinX?1:2)

// The same part without power. Lamps and screens go dark, the rest stays as
// it is.
const POWERED=new Set(['globe','pendant','tableLamp','floorLamp','workset','worksetTwin','worksetLight','espresso'])
export function dead({mat,shape,param}){
  const kind=param%64,variant=Math.floor(param/64)
  if(mat!==MAT.ROOM)return param
  if(kind===ROOM.SCREEN)return finish(kind)
  if(variant<32&&(kind===ROOM.LAMP||kind===ROOM.MODEL&&POWERED.has(shape)))return finish(kind,variant+32)
  return param
}

// What stands on the boards of a ROOM.SHELF.
export const STOCK={BOOKS:0,GROCERY:1,BOTTLES:2,FOLDED:3,RECORDS:4,FILES:5,DECOR:6,BREAD:7,EMPTY:8,CHILLED:9,BOXES:10}

// Parts of a baked model. The whole part of its texture coordinate u says
// which of these a triangle is made of.
// COLOUR takes one of 32 from the texture coordinate v, another set in every
// room: spines, packets, crockery. PAPER is a printed page.
export const BIT={CLOTH:0,DARK:1,CHROME:2,HARD:3,WHITE:4,SHADE:5,SCREEN:6,KEYS:7,SECOND:8,WOOD:9,GARMENT:10,GLASS:11,COLOUR:12,PAPER:13}

// Things on shelves, the fronts of cupboards and leaves, in close-ups of parts
// that are plain boxes from afar. See render/materials/room-goods.js.
export const GOODS={PAINT:0,UPRIGHT:1,BOOK:2,PAGES:3,FILE:4,LABEL:5,PACKET:6,CAN:7,BOTTLE:8,CLOTH:9,SLEEVE:10,BREAD:11,CARTON:12,LINING:13,GLASS:14,LIGHT:15,LEAF:16,FRUIT:17,CHINA:18}
