import {vec,part,clamp,quat,ID,MAT as M} from './common.js'
import {STEPS,TWINS,treeName} from './forest-mesh.js'
import {STEMS} from './forest-stems.js'

// The trees of the mountain forest, seen by those who set them down, fell them
// and burn them (forest.js, wildfire.js). What stands here is a list of parts.
//
// UNITS  A tree has its foot at the origin and is ONE METRE HIGH. Multiply `p` and
//        `s` of each part by the height of the tree in metres, all else stays.
//        KINDS gives real metres for a tree of the height `tall`.
// PARTS  A whole tree is one single part: one instance, at any distance. Its
//        colour is that of the crown from afar. Tint it as you like.
//
// high     lowest and greatest height of a grown tree, metres
// tall     the height for which the next four hold. A tree of height h has
//          h/tall times the radius and (h/tall)^3 times the mass
// trunk    radius of the stem at breast height     crown   radius of the crown
// bare     share of the height without green boughs
// mass     green wood in kilograms, the crown is a third of it
// dry      0 wet wood .. 1 tinder
// from,to  height above the sea where it grows     share   how common it is there
export const KINDS={
  spruce:{index:0,high:[13,31],tall:22,trunk:.21,crown:2.9,bare:.12,mass:980,dry:.62,from:0,to:222,share:1},
  pine:{index:1,high:[12,25],tall:18,trunk:.20,crown:3.0,bare:.52,mass:760,dry:.78,from:0,to:165,share:.42},
  larch:{index:2,high:[13,28],tall:20,trunk:.20,crown:2.7,bare:.18,mass:820,dry:.44,from:95,to:236,share:.5},
  birch:{index:3,high:[8,18],tall:14,trunk:.12,crown:2.35,bare:.24,mass:300,dry:.38,from:0,to:120,share:.34},
  beech:{index:4,high:[12,25],tall:19,trunk:.29,crown:4.3,bare:.26,mass:1900,dry:.22,from:0,to:92,share:.4},
  dead:{index:5,high:[8,19],tall:14,trunk:.17,crown:1.5,bare:.16,mass:290,dry:1,from:0,to:230,share:.05}
}
export const KIND_NAMES=Object.keys(KINDS)
export const LEVEL={FAR:0,MIDDLE:1,NEAR:2}
export const STATE={GREEN:0,BURNING:1,BURNT:2}
// Metres from the eye to the crown at which the next coarser level takes over.
export const REACH={near:30,middle:140}
export const massOf=(kind,high)=>KINDS[kind].mass*(high/KINDS[kind].tall)**3
export const trunkOf=(kind,high)=>KINDS[kind].trunk*high/KINDS[kind].tall

// Linear colours of the bark, of the crown from afar, and of the wood inside, for
// the shader as well. `tones` are factors on the crown: a tree picks one by its
// number, and some larches, birches and beeches have turned already.
export const LOOK={
  spruce:{index:0,bark:[.140,.096,.068],mean:[.0186,.0300,.0092],wood:0xd8bb8c,tones:[[1.24,1.22,1.25],[1.09,1.18,1.4],[1.46,1.32,1.19],[.99,1.13,1.5]]},
  pine:{index:1,bark:[.165,.130,.102],mean:[.0280,.0411,.0215],wood:0xd9b27c,tones:[[1.28,1.26,1.2],[1.48,1.36,1.1],[1.09,1.22,1.3],[1.66,1.46,1.08]]},
  larch:{index:2,bark:[.190,.122,.086],mean:[.0780,.0972,.0230],wood:0xc99668,tones:[[.74,.95,1.1],[1.22,.94,.82],[1.45,.82,.62],[.84,.97,1.05]]},
  birch:{index:3,bark:[.6,.58,.53],mean:[.0534,.0620,.0150],wood:0xe3cfa8,tones:[[.74,.95,1.2],[1,1,1.05],[1.5,1.08,.85],[.66,.9,1.15]]},
  beech:{index:4,bark:[.285,.285,.255],mean:[.0411,.0585,.0142],wood:0xd6ab80,tones:[[.88,1,1.15],[1.15,1.02,1.1],[2.1,.88,.75],[.78,.95,1.1]]},
  dead:{index:5,bark:[.315,.290,.250],mean:[.0570,.0432,.0306],wood:0xb9a88c,tones:[[1,1,1],[1.12,1.05,1],[.92,.97,1.05],[1.1,1.1,1.1]]}
}
export const VARIANTS=8      // two shapes in four colours each
const shown=x=>Math.round(255*clamp(x<=.0031308?x*12.92:1.055*x**(1/2.4)-.055,0,1))
const hex=([r,g,b])=>shown(r)<<16|shown(g)<<8|shown(b)
const crowns=Object.fromEntries(KIND_NAMES.map(name=>[name,LOOK[name].tones.map(t=>hex(LOOK[name].mean.map((x,i)=>x*t[i])))]))
export const barkColor=Object.fromEntries(KIND_NAMES.map(name=>[name,hex(LOOK[name].bark)]))
export const SOOT=0x1b1613,EMBER=0xe86a1c

// The opacity of a tree holds two numbers. The fraction is `amount`: the snow on a
// green tree, how far the fire has climbed in a burning one, how much a burnt one
// still glows. Above it is the place where the tree is broken.
export const CUT={FINE:200,BELOW:256,SAWN:512}
export const treeAlpha=(amount,cut=0)=>clamp(amount,0,1)*.9+4*cut
// level 0 far, 1 middle, 2 near. state 0 green, 1 burning, 2 burnt. `variant` is
// any whole number, such as that of the tree. The same call returns the same list,
// so it can be a key: never change it.
const kept=new Map()
export function treeParts(kind,level=0,state=0,variant=0,amount=state===1?.5:0){
  return cutTree(kind,level,state,variant,amount,0)
}
const variantOf=n=>(n%VARIANTS+VARIANTS)%VARIANTS
function cutTree(kind,level,state,variant,amount,cut){
  const v=variantOf(variant),fine=Math.round(clamp(amount,0,1)*8)
  const key=((((cut*6+KINDS[kind].index)*3+level)*3+state)*VARIANTS+v)*9+fine
  let list=kept.get(key)
  if(list)return list
  const {tall,crown,index}=KINDS[kind],wide=2*crown/tall,shape=treeName(kind,v%TWINS,level,state===2&&kind!=='dead')
  list=[{...part(0,.5,0,wide,1,wide,crowns[kind][v>>1],M.TREE,ID,shape,8+index+8*state+(v+.5)/VARIANTS*.96),coverage:treeAlpha(fine/8,cut)}]
  kept.set(key,list)
  return list
}

// ---- breaking ----
// Where a tree can part, near a share `at` of its height: anywhere on the bare
// stem, in the crown between two of its sixteen steps, so that each bough goes
// with the piece that carries it.
export function breakAt(kind,at,variant=0){
  const {low}=STEMS[kind+variantOf(variant)%TWINS]
  if(at<(low+.5)/STEPS)return Math.max(1,Math.round(at*CUT.FINE))/CUT.FINE
  return clamp(Math.round(at*STEPS),low+1,STEPS-1)/STEPS
}
// Middle and radius of the stem at a share of the height, all as shares of it.
export function stemOf(kind,variant,at){
  const {rows}=STEMS[kind+variantOf(variant)%TWINS],k=clamp(at,0,.9999)*STEPS,i=Math.floor(k),f=k-i,o=i*3
  return {x:rows[o]+(rows[o+3]-rows[o])*f,z:rows[o+1]+(rows[o+4]-rows[o+1])*f,r:rows[o+2]+(rows[o+5]-rows[o+2])*f}
}
const DOWN=quat().set(1,0,0,0)
const woodColor=(kind,state)=>state?SOOT:LOOK[kind].wood
// The two halves of a tree broken at a share of its height, both in the space of
// the whole tree: `stays` with its foot in the ground, `falls` above it. `sawn` for
// a clean cut with rings, otherwise the wood is torn into splinters.
export function brokenParts(kind,level,state=0,variant=0,at=.03,sawn=false,amount=state===1?.5:0){
  const a=breakAt(kind,at,variant),code=Math.round(a*CUT.FINE)+1+(sawn?CUT.SAWN:0),{x,z,r}=stemOf(kind,variant,a),high=sawn?r*.5:r*4.4,wide=r*2.04
  const end=up=>part(x,a+(up?1:-1)*(high*.5-(sawn?high:r*.35)),z,wide,high,wide,woodColor(kind,state),M.BARK,up?ID:DOWN,sawn?'sawnWood':'tornWood')
  return {at:a,stays:[...cutTree(kind,level,state,variant,amount,code+CUT.BELOW),end(true)],falls:[...cutTree(kind,level,state,variant,amount,code),end(false)]}
}
// A piece of a stem in metres. It lies along Y with its middle at the origin.
const LOGS={spruce:'roughLog',pine:'roughLog',larch:'roughLog',dead:'roughLog',birch:'birchLog',beech:'smoothLog'}
export function logParts(kind,state,long,radius,sawn=false){
  const wide=radius*2,high=sawn?radius*.5:radius*2.6,color=woodColor(kind,state)
  const end=up=>part(0,(up?1:-1)*(long*.5+(sawn?-.5:.38)*high),0,wide,high,wide,color,M.BARK,up?ID:DOWN,sawn?'sawnWood':'tornWood')
  return [part(0,0,0,wide,long,wide,state?state===1?EMBER:SOOT:barkColor[kind],M.BARK,ID,state?'burntLog':LOGS[kind]),end(true),end(false)]
}
// Loose boughs and twigs: one metre long, foot at the origin, tip up. Scale all of
// `p` and `s` alike.
export function boughParts(kind,state=0,variant=0,twig=false){
  const v=variantOf(variant)
  return [{...part(0,.5,0,1,1,1,crowns[kind][v>>1],M.TREE,ID,kind+(twig?'TwigBit':'BoughBit'),8+KINDS[kind].index+8*state+(v+.5)/VARIANTS*.96),coverage:treeAlpha(state===1?.6:0)}]
}
// Shapes for flying wood, in a box of any size with the long side along Y.
export const SPLINTERS=['woodSplinterA','woodSplinterB']
