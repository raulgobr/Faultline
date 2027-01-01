import {groundGrid} from './terrain.js'
import {DAMS,LANDS,NATURE} from './world.js'

// The open country runs on below the flat pieces that lie in it, a hand below their
// streets. Whoever digs a crater there would find grass at the bottom. For the solver
// and for the picture the ground under every flat piece therefore lies deeper than
// any crater gets. What this pulls down outside of the edge, up to one square of the
// grid, lies under the shoulders and verges of areas/shore.js and areas/ways.js, or
// under water. At the corners of a piece nothing covers it, so they stay as they are.
//
// Where a road crosses a brook or the strait on arches, the bed below it is real:
// whoever falls off the bank must not fall into a hole beside the first pier. What
// lies lower there than the road is thick stays as it is.
const SUNK=-14,BED=-.9
let sunk=null
export function sunkGrid(){
  if(sunk)return sunk
  const grid=groundGrid(),{wide,deep,cell,left,top}=grid,heights=grid.heights.slice(),flat=new Uint8Array(wide*deep)
  for(const a of LANDS){
    const kind=DAMS.includes(a)?2:1
    const i1=Math.min(wide-1,Math.floor((a.right-left)/cell)),j1=Math.min(deep-1,Math.floor((a.bottom-top)/cell))
    for(let j=Math.max(0,Math.ceil((a.top-top)/cell));j<=j1;j++)
      flat.fill(kind,j*wide+Math.max(0,Math.ceil((a.left-left)/cell)),j*wide+i1+1)
  }
  for(let j=0,k=0;j<deep;j++)for(let i=0;i<wide;i++,k++){
    if(!flat[k]||flat[k]===2&&heights[k]<BED)continue
    const across=i>0&&!flat[k-1]||i<wide-1&&!flat[k+1],along=j>0&&!flat[k-wide]||j<deep-1&&!flat[k+wide]
    if(!(across&&along))heights[k]=SUNK
  }
  return sunk={...grid,heights}
}
// The same for the solver, which needs the country alone, without the seam around
// the world.
export function sunkSolid(){
  const {heights,wide,cell,left,top}=sunkGrid(),east=(NATURE.left-left)/cell,south=(NATURE.top-top)/cell
  const w=(NATURE.right-NATURE.left)/cell+1,d=(NATURE.bottom-NATURE.top)/cell+1,own=new Float32Array(w*d)
  for(let j=0;j<d;j++)own.set(heights.subarray((j+south)*wide+east,(j+south)*wide+east+w),j*w)
  return {heights:own,wide:w,deep:d,cell,left:NATURE.left,top:NATURE.top}
}
