import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {FIELDS,GRAIN,GRID,RESERVOIR,STEP,groundGrid} from '../../src/game/terrain.js'
import {pack} from '../../src/game/terrain-file.js'
import {LANDS,NATURE} from '../../src/game/world.js'
import {boxAway} from './plan.mjs'
import {noise} from './noise.mjs'

// bake.mjs cuts the field below the dam into a hill. That leaves a wall of thirty metres
// within one square, and each of these squares stands out like a tooth. Here the hill
// lies back from the foot of the wall, as steep as turf holds, with ribs and hollows.
// The other fields lie beside real cliffs, which stay.
// Under the flat lands the grid is sunk on purpose: that edge is no wall. The dam needs
// the rock that it leans on.
// Run it after bake.mjs and before trails.mjs.
const WALL=7,RISE=1.02,BACK=52,SOFT=1.6   // metres of a wall, slope, metres behind its foot, rounding of the edge
const NEAR=90,KEEP=12                     // metres around the field that are searched, and beside a flat land that stay
const {heights,wide,deep}=groundGrid(),{left,top}=GRID,n=wide*deep,field=FIELDS.at(-1)
const place=i=>[left+i%wide*STEP,top+Math.floor(i/wide)*STEP]
const {x:mid,z:line,wide:span}=RESERVOIR.dam,dam={left:mid-span/2,right:mid+span/2,top:line-10,bottom:line+10}
const flats=[dam,...LANDS.filter(a=>a.top<NATURE.bottom)],beside=(x,z)=>flats.some(a=>boxAway(a,x,z)<KEEP)
const feet=[],isFoot=new Uint8Array(n)
for(let i=wide;i<n-wide;i++){
  if(![i-1,i+1,i-wide,i+wide].some(k=>heights[k]-heights[i]>WALL))continue
  const [x,z]=place(i)
  if(boxAway(field,x,z)<NEAR&&!beside(x,z)){
    feet.push([x,z,heights[i]])
    isFoot[i]=1
  }
}
let count=0,most=0
const reach=Math.ceil(BACK/STEP),limit=new Float32Array(n).fill(Infinity)
for(const [x,z,h] of feet){
  const u=Math.round((x-left)/STEP),v=Math.round((z-top)/STEP)
  for(let b=-reach;b<=reach;b++)for(let a=-reach;a<=reach;a++){
    const d=Math.hypot(a,b)*STEP,i=(v+b)*wide+u+a
    if(d>BACK||i<0||i>=n)continue
    const [px,pz]=place(i)
    limit[i]=Math.min(limit[i],h+d*RISE*(1+.22*noise(px/21,pz/21,81)))
  }
}
for(let i=0;i<n;i++){
  if(limit[i]-heights[i]>SOFT*5||beside(...place(i)))continue
  // The edge above is rounded. At the foot itself nothing is, or the field would sink.
  const old=heights[i],soft=-SOFT*Math.log(Math.exp(-old/SOFT)+Math.exp(-limit[i]/SOFT))
  const low=Math.round((isFoot[i]?Math.min(old,limit[i]):soft)/GRAIN)*GRAIN
  if(old-low<.25)continue
  heights[i]=low
  most=Math.max(most,old-low)
  count++
}
const file=fileURLToPath(new URL('../../src/game/terrain-data.js',import.meta.url))
const packed=pack(Int32Array.from(heights,v=>Math.round(v/GRAIN)),wide)
if(count)writeFileSync(file,readFileSync(file,'utf8').replace(/HEIGHTS='[^']*'/,()=>"HEIGHTS='"+packed+"'"))
console.log(feet.length+' points at the foot of a wall, '+count+' behind them lowered, by '+most.toFixed(1)+' m at most')
