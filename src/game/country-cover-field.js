import {BIOME,FIELDS,RESERVOIR,TERRACES,biomeAt,heightAt} from './terrain.js'
import {NATURE,WATER} from './world.js'
import {MAT} from './common.js'
import {CARPET,CARPETS} from './country-cover-kinds.js'
import {grazed} from './livestock-plan.js'

// What grows at a place of the open country. Every answer follows from the place
// alone, so nothing has to be stored for the country as a whole.
const NODE=5                   // metres between the points whose biome is kept
const UNKNOWN=255
const across=Math.round((NATURE.right-NATURE.left)/NODE)+1,down=Math.round((NATURE.bottom-NATURE.top)/NODE)+1
let known=null

// A number from 0 to 1 that belongs to a cell.
export function chance(i,j,seed=0){
  let n=Math.imul(i+seed*977,374761393)^Math.imul(j-seed*613,668265263)
  n=Math.imul(n^(n>>>13),1274126177)
  return ((n^(n>>>16))>>>0)/4294967296
}
// The same, running smoothly from cell to cell.
export function drift(x,z,seed){
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v)
  const n=chance(i,j,seed),s=chance(i,j+1,seed)
  return (n+(chance(i+1,j,seed)-n)*a)*(1-b)+(s+(chance(i+1,j+1,seed)-s)*a)*b
}
// Level places with houses, the dam, and the bed of the lake behind it.
function built(x,z){
  for(const a of TERRACES)if((x-a.x)**2+(z-a.z)**2<a.r*a.r)return true
  const {dam,rx,rz,level}=RESERVOIR
  if(Math.abs(x-dam.x)<dam.wide*.5+4&&z>dam.z-20&&z<dam.z+30)return true
  return ((x-RESERVOIR.x)/(rx+20))**2+((z-RESERVOIR.z)/(rz+20))**2<1&&heightAt(x,z)<level+.3
}
function biomeOf(i,j){
  if(i<0||j<0||i>=across||j>=down)return BIOME.FLAT
  known??=new Uint8Array(across*down).fill(UNKNOWN)
  const k=j*across+i
  if(known[k]===UNKNOWN){
    const x=NATURE.left+i*NODE,z=NATURE.top+j*NODE
    known[k]=built(x,z)?BIOME.FLAT:biomeAt(x,z)
  }
  return known[k]
}
// Metres over the lake up to which reeds stand.
const REEDS=.75
// The borders of woods and meadows run in curves, not along the points.
export function biomeNear(x,z){
  const u=(x-NATURE.left)/NODE+1.5*drift(x/7,z/7,5)-.75,v=(z-NATURE.top)/NODE+1.5*drift(x/7,z/7,6)-.75
  return biomeOf(Math.round(u),Math.round(v))
}

// What the farms have sown, as the field of terrain.js that it lies in and the
// part of it. Strips of grass run between them.
const [EAST_ROAD,PLAIN,HIGH,GARDEN,NORTH]=FIELDS
const STRIP=1.6
// `turn`: its rows run from west to east. They follow the longer side of a field, as
// the furrows in the ground do (render/materials/country-ground.js).
const lot=(f,crop,from=0,to=1,along='x')=>({crop,turn:f.right-f.left>f.bottom-f.top,...along==='x'?
  {left:f.left+(f.right-f.left)*from+STRIP,right:f.left+(f.right-f.left)*to-STRIP,top:f.top+2*STRIP,bottom:f.bottom-2*STRIP}:
  {left:f.left+2*STRIP,right:f.right-2*STRIP,top:f.top+(f.bottom-f.top)*from+STRIP,bottom:f.top+(f.bottom-f.top)*to-STRIP}})
export const LOTS=[
  lot(EAST_ROAD,'wheat',0,1),
  lot(PLAIN,'sunflower',0,.5),lot(PLAIN,'maize',.5,1),
  lot(HIGH,'stubble',0,.5,'z'),lot(HIGH,'wheat',.5,1,'z'),
  lot(GARDEN,'cabbage'),
  lot(NORTH,'maize',0,.45),lot(NORTH,'wheat',.45,1)
]
export function lotAt(x,z){
  for(let i=0;i<LOTS.length;i++){const a=LOTS[i];if(x>a.left&&x<a.right&&z>a.top&&z<a.bottom)return a}
  return null
}
export const byLake=(x,z)=>Math.hypot((x+430)/190,(z+1370)/230)<1
// A tile of this size would reach over the edge of a road or a square.
const overhangs=(x,z,r)=>biomeAt(x-r,z-r)===BIOME.FLAT||biomeAt(x+r,z-r)===BIOME.FLAT||biomeAt(x-r,z+r)===BIOME.FLAT||biomeAt(x+r,z+r)===BIOME.FLAT

// Fills `out` with {kind, many, guests, dry, turn}: the carpet or -1, what share of
// its plants, of its flowers and of dry grass a tile has there, and the way of its rows.
export function growthAt(x,z,out,size=1){
  out.kind=-1
  out.many=1;out.guests=.5;out.dry=.12;out.turn=false
  const kind=biomeNear(x,z)
  if(kind===BIOME.FLAT||kind===BIOME.SNOW||overhangs(x,z,size*.36))return out
  const patch=drift(x/19,z/19,1),fine=drift(x/6.5,z/6.5,2)
  if(grazed(x,z)){
    out.kind=CARPET.pasture
    out.many=.72+.28*fine
    out.guests=.1+.5*patch
    return out
  }
  if(kind===BIOME.CROP){
    const field=lotAt(x,z)
    out.kind=field?CARPET[field.crop]:CARPET.meadow
    out.guests=field?.55:.4
    out.turn=!!field?.turn
    if(!field)out.many=.75
    return out
  }
  const y=heightAt(x,z)
  if(kind===BIOME.WATER||kind===BIOME.BEACH||y<WATER+REEDS)return shore(x,z,y,patch,fine,out)
  if(kind===BIOME.ROCK){
    out.kind=CARPET.scree
    out.many=.35+.65*fine
    out.guests=.9*patch
    return out
  }
  // Heather on the heights and on poor ground, and in the open spots of a wood.
  const poor=patch*.7+fine*.3+Math.min(.35,Math.max(0,y-60)*.0016)
  if(kind===BIOME.WOOD){
    out.kind=poor>.80?CARPET.heath:poor<.20?CARPET.meadow:CARPET.wood
    out.many=out.kind===CARPET.wood?.35+.75*fine:.7
    out.guests=out.kind===CARPET.wood?.25+.7*patch:.35
    return out
  }
  out.kind=poor>.70?CARPET.heath:CARPET.meadow
  out.many=.62+.45*fine
  out.guests=.15+.85*drift(x/31,z/31,3)
  out.dry=.05+.40*drift(x/47,z/47,4)+Math.max(0,y-90)*.001
  return out
}
function shore(x,z,y,patch,fine,out){
  const lake=byLake(x,z)
  if(lake&&y>WATER-1.1&&y<WATER+REEDS&&patch>.34){
    out.kind=CARPET.reed
    out.many=Math.min(1,(patch-.34)*5)*(.55+.45*fine)
    return out
  }
  if(y<WATER-.5)return out
  if(y>-1.1+.9*fine){
    out.kind=CARPET.meadow
    out.many=lake?.75:.16+.4*fine*patch
    out.guests=lake?.5:.05
    out.dry=lake?.15:.62
    return out
  }
  out.kind=CARPET.scree
  out.many=(lake?.55:.12)+.4*patch*fine
  out.guests=lake?.5:0
  return out
}

const growth={kind:0,many:0,guests:0,dry:0,turn:false}
// Writes the row of one tile, square (i, j) of a grid of `size` metres, and returns
// its kind, or -1 when nothing grows there.
export function layRow(rows,o,i,j,size,burnt){
  const x0=i*size,z0=j*size,x=x0+size/2,z=z0+size/2,{kind,many,guests,dry,turn}=growthAt(x,z,growth,size)
  const nw=heightAt(x0,z0),ne=heightAt(x0+size,z0),sw=heightAt(x0,z0+size),se=heightAt(x0+size,z0+size),mid=(nw+ne+sw+se)/4
  rows[o]=x;rows[o+1]=mid;rows[o+2]=z
  if(kind<0)return kind
  const {high,rows:straight}=CARPETS[kind],dice=Math.imul(i*73856093^j*19349663,2654435761)>>>28
  // Rows go on from tile to tile, and all sunflowers look to the sun.
  rows[o+3]=4*kind+(kind===CARPET.sunflower?turn?3:0:straight?dice&2|turn:dice&3)
  rows[o+4]=size;rows[o+5]=high;rows[o+6]=size;rows[o+7]=MAT.COVER
  rows[o+8]=nw-mid;rows[o+9]=ne-mid;rows[o+10]=sw-mid;rows[o+11]=se-mid
  rows[o+12]=many;rows[o+13]=guests;rows[o+14]=dry;rows[o+15]=burnt?burnt(x,z):0
  return kind
}
