import {clamp} from './common.js'
import {breakTile,weakestJoint} from './structure.js'

// How a charge weakens the storey it sits in, and what a set of charges will
// do to a house. The bay with the charge is gone. Its blast runs along the
// beams into the bays around it, harder the stronger the member was that held
// it back: a corner or an inner column tears at its neighbours, a stretch of
// glass front hardly does. This is what rewards a plan. Two inner columns of
// one side bring down fifteen storeys, three bays of a facade do not.
const BITE=1.4,MOST=.8

export function cutRow(b,row,tile){
  // What counts is how strong the member was built. If a charge next door has
  // weakened it before, one more charge must not do less than without that one.
  const built=tile.sound??tile.strength
  if(!breakTile(row,tile))return
  let sum=0
  for(let i=tile.i-1;i<=tile.i+1;i++)for(let j=tile.j-1;j<=tile.j+1;j++){
    const n=bay(b,row,i,j)
    if(n)sum+=n.strength
  }
  if(!sum)return
  const part=Math.min(MOST,BITE*built*built/sum)
  for(let i=tile.i-1;i<=tile.i+1;i++)for(let j=tile.j-1;j<=tile.j+1;j++){
    const n=bay(b,row,i,j)
    if(!n)continue
    n.sound??=n.strength
    row.load-=n.strength*part
    n.strength*=1-part
    // What it can carry was worked out if something has fallen on it before.
    if(n.yields)n.yields*=1-part
  }
}
function bay(b,row,i,j){
  if(i<0||j<0||i>=b.nx||j>=b.nz)return null
  const tile=row.tiles[i*b.nz+j]
  return tile.alive?tile:null
}

// The same on copies of the storeys: which way the house will fall once the
// charges in it have gone off, or null if it stands. `share` is how far the
// worst storey is on the way there, 1 when it gives way.
export function forecast(house,holds){
  const rows=house.rows.slice(),copied=new Set()
  for(const {row,tile} of holds){
    if(house.rows[row.f]!==row||!tile.alive)continue
    if(!copied.has(row.f)){
      rows[row.f]={...row,tiles:row.tiles.map(t=>({...t}))}
      copied.add(row.f)
    }
    const copy=rows[row.f]
    cutRow(house,copy,copy.tiles[tile.i*house.nz+tile.j])
  }
  const {x,z,w,d,nx,nz,unsupported}=house
  const joint=weakestJoint({x,z,w,d,nx,nz,rows,unsupported})
  let share=0
  if(!joint)for(const f of copied)share=Math.max(share,strain(house,rows,f))
  return {house,joint,share:joint?1:Math.min(.99,share)}
}
// How near a storey is to giving way. The rule is that of weakestJoint in
// structure.js, without the columns that no longer line up.
function strain(b,rows,f){
  const row=rows[f],N=b.nx*b.nz
  let mass=0
  for(let k=rows.length-1;k>f;k--)mass+=N-rows[k].scar
  if(mass<=N*.25)return 0
  let x=0,z=0
  for(const t of row.tiles)if(t.alive){
    x+=(t.p.x-b.x)*t.strength
    z+=(t.p.z-b.z)*t.strength
  }
  const load=Math.max(row.load,.01),loss=1-clamp(row.load/row.capacity,0,1)
  const pressure=Math.min(.145,mass/N*.006),bending=Math.min(.12,Math.hypot(x/load/b.w,z/load/b.d)*.45)
  const reserve=mass<N?.085*(1-mass/N):0
  return loss/Math.max(.31,.565+reserve-pressure-bending)
}

const NAMES=['east','south-east','south','south-west','west','north-west','north','north-east']
// North is -z. With less than this share of its lean, see collapse.js, a house
// comes straight down.
const LEVEL=.25
export const isLevel=(house,joint)=>joint.eccentricity*8/house.w<LEVEL
export function heading({house,joint}){
  if(!joint)return null
  if(isLevel(house,joint))return 'straight down'
  return NAMES[Math.round(Math.atan2(joint.dir.z,joint.dir.x)/(Math.PI/4)+8)%8]
}
