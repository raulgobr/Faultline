import {PITCH,clamp} from './common.js'
import {CENTRAL,DAMS,EAST,LANDS,LINKS,NATURE,NORTH,SOUTH,WEST,WATER,flatAt,landAt,limitToLand} from './world.js'
import {heightAt} from './terrain.js'
import {roadAt} from './street-net.js'

// The streets on the shores around the island, for everybody on foot. On the
// island every line of the lattice is a street. Out there most of them run
// through a lot, see street-net.js.
const ROAD=7.5,KERB=7.1
// From the middle of a street to the line on which people walk.
export const WALK=10.74
// Lanes at the height of the road that lead from the last street down to the
// water, where landing craft put their ramps.
const SLIPS=LINKS.filter(l=>l.to==='slip').map(({line,low,high,wide})=>({z:line*PITCH,low,high,kerb:wide*.5-(ROAD-KERB)}))

// Everything beyond the island, Northbank and the water between them.
export const onShores=(x,z)=>x<=WEST.right||x>=EAST.left||z>=SOUTH.top||z<=NORTH.top

// Metres from the kerb of the nearest street, below zero on the road. A street
// goes on for half its width behind the last lattice point.
export function shoreCurb(x,z){
  const i=Math.round(x/PITCH),j=Math.round(z/PITCH),dx=x-i*PITCH,dz=z-j*PITCH
  let away=PITCH*.5
  if(roadAt(0,i,dz<0?j-1:j)||dz<ROAD&&dz>-ROAD&&roadAt(0,i,dz<0?j:j-1))away=Math.abs(dx)
  if(roadAt(1,j,dx<0?i-1:i)||dx<ROAD&&dx>-ROAD&&roadAt(1,j,dx<0?i:i-1))away=Math.min(away,Math.abs(dz))
  away-=KERB
  for(let k=0;k<SLIPS.length;k++){
    const {z:middle,low,high,kerb}=SLIPS[k]
    if(x>low&&x<high)away=Math.min(away,Math.abs(z-middle)-kerb)
  }
  return away
}

// The line on which people walk beside the first street on this side of a
// building, or null if there is none within `reach` metres.
export function pavementBeyond(b,place,side,reach=70){
  const axis=place==='x'?0:1,n=Math.floor(b[axis?'x':'z']/PITCH)
  for(let line=side>0?Math.ceil(b[place]/PITCH):Math.floor(b[place]/PITCH);Math.abs(line*PITCH-b[place])<reach+WALK;line+=side)
    if(roadAt(axis,line,n))return line*PITCH-side*WALK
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
// In the open country between the flat pieces, where the ground has a height of
// its own?
export const inCountry=(x,z)=>z<NATURE.bottom&&!flatAt(x,z)
// Out of a lake or the sea in the country: up the slope of its bed until the feet
// are dry, with long strides where it is deep. A bed without a slope has no better
// side than another.
const BANK=10,DRY=WATER+.25,WADES=90
function wadeOut(p){
  for(let k=0;k<WADES;k++){
    const deep=DRY-heightAt(p.x,p.z)
    if(deep<=0)return true
    const x=heightAt(p.x+BANK,p.z)-heightAt(p.x-BANK,p.z),z=heightAt(p.x,p.z+BANK)-heightAt(p.x,p.z-BANK),d=Math.hypot(x,z)
    const stride=Math.min(6,.4+deep)
    p.x+=d>.01?x/d*stride:stride
    if(d>.01)p.z+=z/d*stride
  }
  return false
}
// Nobody on foot gets closer to the water than `margin`. Whoever was pushed over
// the edge returns to the nearest land. A dam only has edges along its sides.
export function keepAshore(p,margin){
  const {x,z}=p
  if(x>ISLAND.left&&x<ISLAND.right&&z>ISLAND.top&&z<ISLAND.bottom)return limitToLand(p,CENTRAL,margin)
  if(landAt(x,z,margin))return p
  if(x>NATURE.left&&x<NATURE.right&&z>NATURE.top&&inCountry(x,z)&&wadeOut(p))return p
  const land=landAt(x,z)??closestLand(x,z)
  if(!DAMS.includes(land))return limitToLand(p,land,margin)
  if(land.right-land.left>land.bottom-land.top)p.z=clamp(z,land.top+margin,land.bottom-margin)
  else p.x=clamp(x,land.left+margin,land.right-margin)
  return p
}
