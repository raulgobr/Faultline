import {PITCH,clamp} from './common.js'
import {AREAS,CENTRAL,DAMS,EAST,LANDS,NORTH,SOUTH,WEST,landAt,limitToLand} from './world.js'

// The streets on the shores around the island, for everybody on foot. On the
// island every line of the lattice is a street. Out there most of them run
// through a lot, so a table tells which stretches exist. Stretch n of a line
// goes from lattice point n to n+1.
const SIZE=64,HALF=32
const ROAD=7.5,KERB=7.1
// From the middle of a street to the line on which people walk.
export const WALK=10.74
export const slot=(axis,line,n)=>((axis*SIZE+line+HALF)*SIZE)+n+HALF
// The roads between the lattice of a shore and its bridge, dams and tunnel.
const LINKS=[[1,1,-9,-8],[1,1,-15,-14],[1,9,-9,-5],[1,-1,8,9],[1,-1,14,15],[1,9,5,9],[0,1,8,9],[0,1,-16,-13],[0,1,-21,-20]]
export function streetTable(areas){
  const table=new Uint8Array(2*SIZE*SIZE)
  const lay=([axis,line,from,to])=>{for(let n=from;n<to;n++)table[slot(axis,line,n)]=1}
  LINKS.forEach(lay)
  for(const {streets} of areas)streets.forEach(lay)
  return table
}
const laid=streetTable(AREAS)

// Everything beyond the island, Northbank and the water between them.
export const onShores=(x,z)=>x<=WEST.right||x>=EAST.left||z>=SOUTH.top||z<=NORTH.top

// Metres from the kerb of the nearest street, below zero on the road. A street
// goes on for half its width behind the last lattice point.
export function shoreCurb(x,z){
  const i=Math.round(x/PITCH),j=Math.round(z/PITCH),dx=x-i*PITCH,dz=z-j*PITCH
  let away=PITCH*.5
  if(laid[slot(0,i,dz<0?j-1:j)]||dz<ROAD&&dz>-ROAD&&laid[slot(0,i,dz<0?j:j-1)])away=Math.abs(dx)
  if(laid[slot(1,j,dx<0?i-1:i)]||dx<ROAD&&dx>-ROAD&&laid[slot(1,j,dx<0?i:i-1)])away=Math.min(away,Math.abs(dz))
  return away-KERB
}

// The line on which people walk beside the first street on this side of a
// building, or null if there is none within `reach` metres.
export function pavementBeyond(b,place,side,reach=70){
  const axis=place==='x'?0:1,n=Math.floor(b[axis?'x':'z']/PITCH)
  for(let line=side>0?Math.ceil(b[place]/PITCH):Math.floor(b[place]/PITCH);Math.abs(line*PITCH-b[place])<reach+WALK;line+=side)
    if(laid[slot(axis,line,n)])return line*PITCH-side*WALK
  return null
}

const middle=(a,b)=>(a+b)*.5
const ISLAND={left:middle(WEST.right,CENTRAL.left),right:middle(CENTRAL.right,EAST.left),
  top:-6.5*PITCH,bottom:middle(CENTRAL.bottom,SOUTH.top)}
function closestLand(x,z){
  let best=CENTRAL,least=Infinity
  for(const land of LANDS){
    const away=Math.max(land.left-x,0,x-land.right)**2+Math.max(land.top-z,0,z-land.bottom)**2
    if(away<least){least=away;best=land}
  }
  return best
}
// Nobody on foot gets closer to the water than `margin`. Whoever was pushed over
// the edge returns to the nearest land. A dam only has edges along its sides.
export function keepAshore(p,margin){
  const {x,z}=p
  if(x>ISLAND.left&&x<ISLAND.right&&z>ISLAND.top&&z<ISLAND.bottom)return limitToLand(p,CENTRAL,margin)
  if(landAt(x,z,margin))return p
  const land=landAt(x,z)??closestLand(x,z)
  if(!DAMS.includes(land))return limitToLand(p,land,margin)
  if(land.right-land.left>land.bottom-land.top)p.z=clamp(z,land.top+margin,land.bottom-margin)
  else p.x=clamp(x,land.left+margin,land.right-margin)
  return p
}
