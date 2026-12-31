import {vec,rot,part,seeded,clamp,TAU,MAT as M} from './common.js'
import {growTree} from './flora-grow.js'
import {woodMesh,crownMesh} from './flora-mesh.js'
import {CORNER} from './model-file.js'
export {twigUV} from './flora-mesh.js'

// Trees. Every species has a few individuals. Each of them is grown once
// (flora-grow.js) and baked into a wood mesh and a crown mesh at several
// distances (flora-mesh.js), so a whole tree costs two instances however many
// leaves it carries. All meshes of an individual share one outline and colour.
const COLS=4,ROWS=6
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const dome=(t,peak,power)=>Math.pow(Math.sin(Math.PI*Math.pow(t,peak)),power)
// Lengths are metres for a tree of scale 1. `profile` gives the crown radius over
// its height. `leader` is the share of the crown reached by a central stem.
// `pads` of foliage carry `fullness` sprays a branchlet, each `spray` long.
// The sprites carry the leaf colour. A tint is a pale filter over them, one for each tree.
export const species={
  plane:{row:0,top:11.2,base:3.35,radius:3.3,girth:.43,limbs:7,leader:.34,pads:72,spray:.46,fullness:6,droop:.05,
    profile:t=>dome(t,.70,.60),relief:{ridges:5,depth:.004,wave:.011},bark:0xa89d89,tints:[0x687669,0x768069,0x5f7066,0x94824f]},
  locust:{row:1,top:10.1,base:3.25,radius:3.25,girth:.31,limbs:7,leader:.22,pads:66,spray:.42,fullness:6,droop:.10,
    profile:t=>(.40+.60*ease(t/.62))*Math.sqrt(1-Math.pow(t,5)),relief:{ridges:10,depth:.020,wave:.004},bark:0x74695c,tints:[0x758068,0x838564,0x968c5a]},
  oak:{row:2,top:11.4,base:3.1,radius:3.05,girth:.38,limbs:11,leader:.93,pads:74,spray:.44,fullness:6,droop:.13,
    profile:t=>Math.pow(1-t,.68)*(.66+.34*ease(t/.14)),relief:{ridges:12,depth:.021,wave:.005},bark:0x6c645b,tints:[0x5e6d5f,0x667663,0x72775c,0xa0764c]},
  ginkgo:{row:3,top:10.8,base:3.2,radius:2.35,girth:.29,limbs:10,leader:.9,pads:66,spray:.36,fullness:6,droop:.03,
    profile:t=>(.62+.38*Math.sin(t*8.4+.9)**2)*Math.pow(1-t*t,.55)*(.45+.55*ease(t/.2)),relief:{ridges:9,depth:.013,wave:.005},bark:0x81776a,
    tints:[0x7d8266,0x8c8862,0xa79558]},
  pear:{row:4,top:8.1,base:2.75,radius:2.2,girth:.25,limbs:9,leader:.84,pads:62,spray:.33,fullness:6,droop:.02,
    profile:t=>dome(t,.58,.72),relief:{ridges:3,depth:.002,wave:.005},bark:0x665c54,tints:[0x5c6e61,0x657766,0x6a7c62]},
  linden:{row:5,top:9.8,base:3.05,radius:2.75,girth:.33,limbs:10,leader:.86,pads:70,spray:.38,fullness:6,droop:.08,
    profile:t=>dome(t,.62,.62),relief:{ridges:15,depth:.012,wave:.005},bark:0x6e665d,tints:[0x647565,0x707d66,0x6a7a68]}
}
export const speciesNames=Object.keys(species)

// ---- growth ----
export const TWINS=2
const tag=twin=>twin?'~'+twin:''
let grown, growing
// The meshes of one individual. Its box is that of the finest version of the
// first one of its kind, which is what the parts of a planted tree measure.
function* raise(forest,name,n,twin){
  const kind=species[name],seed=90217+n*6151+twin*977,plant=growTree(kind,seeded(seed)),end=tag(twin)
  const wood=woodMesh(plant,true,seed),close=crownMesh(plant,-1,seed),own=close.bounds()
  if(!twin)forest.kinds[name]={Wood:wood.bounds(),Crown:own}
  const {Wood,Crown}=forest.kinds[name],keep=(shape,mesh)=>{
    if(!/[~+]/.test(shape))forest.plain.set(shape,mesh)
    forest.packed.push({name:shape,open:shape.includes('Crown'),...mesh.packed()})
  }
  keep(name+'Wood'+end+'+',wood.fit(Wood))
  keep(name+'Crown0'+end+'+',close.fit(Crown))
  yield
  keep(name+'Wood'+end,woodMesh(plant,false,seed).fit(Wood))
  for(const level of [0,1,2]){
    const mesh=crownMesh(plant,level,seed+level),box=mesh.bounds()
    // Stretched by a few hundredths until all of them meet one outline.
    const s=box.s.divide(own.s).multiply(Crown.s),p=box.p.sub(own.p.clone().sub(Crown.p).multiply(s).divide(Crown.s))
    keep(name+'Crown'+level+end,mesh.fit({p,s}))
  }
  yield
}
function* grow(){
  const forest={packed:[],plain:new Map(),kinds:{},shapes:null}
  for(const [n,name] of speciesNames.entries())for(let twin=0;twin<TWINS;twin++)yield* raise(forest,name,n,twin)
  grown=forest
}
// Grows one more species, and tells whether there was one left to grow.
export const growForest=()=>!(growing??=grow()).next().done
function forest(){
  while(!grown)growForest()
  return grown
}
// The plain versions of the first individual of each species, corner by corner.
export function floraShapes(){
  const all=forest()
  return all.shapes??=Object.fromEntries([...all.plain].map(([name,mesh])=>[name,mesh.unrolled()]))
}
// All trees in the form of one file of baked models. They are grown at the
// start and not read from disk: that takes no longer and spares three megabytes.
export function floraSet(){
  const {packed}=forest(),sum=key=>packed.reduce((n,m)=>n+m[key].length,0)
  const corners=new Uint8Array(sum('corners')),indices=new Uint32Array(sum('index'))
  let at=0,first=0
  const shapes=packed.map(({name,open,range,corners:own,index})=>{
    const entry={name,at,count:own.length/CORNER,first,length:index.length,range,open}
    corners.set(own,at*CORNER)
    indices.set(index,first)
    at+=entry.count
    first+=index.length
    return entry
  })
  return {shapes,corners,indices}
}
// The individual that a tree is, from the number of its wood.
export const twinOf=wood=>Math.floor((wood.param||0)%1*16)%TWINS
export const crownShape=(shape,level,twin=0)=>shape.endsWith('Crown0')?shape.slice(0,-1)+level+tag(twin):shape
export const woodShape=(shape,twin=0)=>shape+tag(twin)

// ---- planting ----
// Every tree has always taken 26 numbers from the district stream. Keep that count:
// the position of each later tree, bin and bench depends on it.
const DRAWS=26
export function tree(rng,scale,name){
  const d=Array.from({length:DRAWS},rng)
  name??=speciesNames[Math.floor(d[1]*speciesNames.length)]
  const {bark,tints,girth,row}=species[name],{Wood,Crown}=forest().kinds[name]
  const q=rot(0,d[0]*TAU),height=scale*(.93+.14*d[3])
  const place=box=>vec(box.p.x*scale,box.p.y*height,box.p.z*scale).applyQuaternion(q)
  const a=place(Wood),b=place(Crown)
  return [
    part(a.x,a.y,a.z,Wood.s.x*scale,Wood.s.y*height,Wood.s.z*scale,bark,M.BARK,q,name+'Wood',
      1+row+d[14]*.99),   // the shader knows the bark of a species by this number
    // Leaf depth is relative to the width: the leaf pass multiplies the two.
    part(b.x,b.y,b.z,Crown.s.x*scale,Crown.s.y*height,Crown.s.z/Crown.s.x,
      tints[Math.floor(d[10]*tints.length)],M.TREE,q,name+'Crown0',d[13]*1.9)
  ].map((a,i)=>i?a:{...a,girth:girth*scale})
}

// One canvas image of a whole crown, for the software renderer and the ground shade.
export function crownSprite(c,image,size){
  const rng=seeded(1914),w=image.width/COLS,h=image.height/ROWS
  for(let i=0;i<54;i++){
    const a=rng()*TAU,r=Math.sqrt(rng())*.31,s=size*(.27+.1*rng()),dark=i<20
    c.save()
    c.translate(size*(.5+Math.cos(a)*r),size*(.5+Math.sin(a)*r))
    c.rotate((rng()-.5)*2.2)
    c.drawImage(image,(dark?3:2)*w,(4+i%2)*h,w,h,-s*.5,-s*.5,s,s)
    c.restore()
  }
}
