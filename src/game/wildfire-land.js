import {BIOME,CELL,biomeAt,heightAt,terrainGrid} from './terrain.js'

// What a fire finds in the open country. The land is cut into the squares of
// terrain.js: number j*wide+i is the ground within five metres of that point of
// the grid. Nothing here is worked out before the flames come near.
export const NONE=0,GRASS=1,WOOD=2,CROP=3,SCRUB=4,BARE=5,TOWN=6
// rate    metres per second over level ground in still air
// burn    seconds in flames, `embers` how long it glows after that. Ten metres of
//         ground have to take at least as long as the flames need to cross them
// flame   metres that the flames stand high, `smoke` how much of it there is
// wind    how much the wind helps: it finds its way through grass, not into a wood
export const FUELS=[
  {rate:0,burn:1,embers:0,flame:0,smoke:0,wind:0},
  {rate:.66,burn:17,embers:45,flame:2.6,smoke:.3,wind:1.15},
  {rate:.66,burn:36,embers:190,flame:8,smoke:1,wind:.85},
  {rate:1.2,burn:13,embers:50,flame:3.8,smoke:.45,wind:1.3},
  {rate:.22,burn:8,embers:25,flame:1.3,smoke:.2,wind:.8},
  {rate:.045,burn:14,embers:70,flame:.9,smoke:.3,wind:.4},
  {rate:0,burn:1,embers:0,flame:0,smoke:0,wind:0}
]
const OF={[BIOME.WATER]:NONE,[BIOME.BEACH]:NONE,[BIOME.MEADOW]:GRASS,[BIOME.WOOD]:WOOD,[BIOME.ROCK]:SCRUB,
  [BIOME.SNOW]:NONE,[BIOME.CROP]:CROP,[BIOME.FLAT]:TOWN}
const UNKNOWN=255
const SHORE=2         // squares that the lake keeps moist
const MOIST=.45,SHADE=.16
const STAND=2,STEM=CELL*.8 // trees within so many metres that make a wood of any ground

// 0 to 1, the same for one place in every run.
const chance=n=>{
  n=Math.imul(n^n>>>15,0x2c1b3c6d)
  n=Math.imul(n^n>>>12,0x297a2d39)
  return ((n^n>>>15)>>>0)/4294967296
}

export class FireLand{
  // `stems(x,z,r)` counts the trees that stand there, if somebody knows them.
  constructor(stems=null){
    this.stems=stems
    const {heights,wide,deep,left,top}=terrainGrid()
    Object.assign(this,{heights,wide,deep,left,top})
    this.kinds=null
  }
  // Two small tables, from the first spark on.
  open(){
    if(this.kinds)return
    this.kinds=new Uint8Array(this.wide*this.deep).fill(UNKNOWN)
    this.ease=new Float32Array(this.wide*this.deep)
  }
  // The square under a point, or -1 where there is no open country.
  at(x,z){
    const i=Math.round((x-this.left)/CELL),j=Math.round((z-this.top)/CELL)
    return i>0&&j>0&&i<this.wide-1&&j<this.deep-1?j*this.wide+i:-1
  }
  x(k){return this.left+k%this.wide*CELL}
  z(k){return this.top+Math.floor(k/this.wide)*CELL}
  heightAt(x,z){return heightAt(x,z)}
  place(k,out){return out.set(this.x(k),this.heights[k],this.z(k))}
  kind(k){
    const known=this.kinds[k]
    return known===UNKNOWN?this.survey(k):known
  }
  // How readily it burns: no two squares are alike, the north side of a hill is
  // damper than the south side, and so is the shore of the lake.
  survey(k){
    const {wide,deep,heights}=this,i=k%wide,j=Math.floor(k/wide)
    if(i<1||j<1||i>=wide-1||j>=deep-1)return this.kinds[k]=NONE
    const kind=this.grown(OF[biomeAt(this.x(k),this.z(k))],k)
    let ease=.62+.82*chance(k)
    if((heights[k+wide]-heights[k-wide])/(2*CELL)>.12)ease-=SHADE
    if(kind!==NONE&&kind!==TOWN&&this.wet(i,j))ease*=MOIST
    this.ease[k]=ease
    return this.kinds[k]=kind
  }
  // Trees climb up between the rocks and stand about in the meadows. Where they do,
  // needles and twigs cover the ground.
  grown(kind,k){
    if(kind!==SCRUB&&kind!==GRASS||!this.stems)return kind
    const n=this.stems(this.x(k),this.z(k),STEM)
    return n>=STAND?WOOD:n?GRASS:kind
  }
  wet(i,j){
    for(let b=Math.max(0,j-SHORE);b<=Math.min(this.deep-1,j+SHORE);b++)
      for(let a=Math.max(0,i-SHORE);a<=Math.min(this.wide-1,i+SHORE);a++)if(this.heights[b*this.wide+a]<-3.6)return true
    return false
  }
}
