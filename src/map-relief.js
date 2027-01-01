import {NATURE,WATER} from './game/world.js'
import {BIOME,FIELDS,RESERVOIR,biomeAt,heightAt} from './game/terrain.js'

// The open country seen from above: what grows there, in the light of a sun in
// the north-west, as on paper maps. Every point is worked out once and kept in
// one picture for each level. All of it at once would hold up the game, so it
// goes row by row: first the whole coarsely, then what somebody looks at.
export const LEVELS=[12,3,1.5]      // metres to a point
const TILE=48                       // points to each side of a piece
const WIDE=NATURE.right-NATURE.left,DEEP=NATURE.bottom-NATURE.top
const SUN=[-.56,.61,-.56]           // from the north-west, not too high
const DEEP_WATER=5                  // metres from which water has no bed any more

const rgb=hex=>[hex>>16&255,hex>>8&255,hex&255]
// Each kind of land low down and high up.
const looks=[]
for(const [kind,low,high] of [[BIOME.BEACH,0x9a8c65,0x9a8c65],[BIOME.MEADOW,0x4c7254,0x7f8568],[BIOME.WOOD,0x275241,0x34574c],
  [BIOME.ROCK,0x6d7475,0x868c90],[BIOME.SNOW,0xc3d0d8,0xdbe5ea],[BIOME.CROP,0x9c8a4c,0x9c8a4c],[BIOME.FLAT,0x4c7254,0x4c7254]])looks[kind]=[rgb(low),rgb(high)]
const SHALLOW=rgb(0x2a6474)
const HIGH=300

// Fields differ from each other and show their rows.
function furrow(x,z){
  for(let i=0;i<FIELDS.length;i++){
    const f=FIELDS[i]
    if(x<f.left||x>f.right||z<f.top||z>f.bottom)continue
    const along=i%2?x-f.left:z-f.top,strip=Math.floor((i%2?z-f.top:x-f.left)/70)
    return .86+.09*(strip%3)+(Math.floor(along/7)%2?.05:-.04)
  }
  return 1
}
const speck=(i,j)=>{const n=Math.imul(i*374761393^j*668265263,1274126177);return ((n^n>>>15)&255)/255-.5}

// The land knows what grows on it in squares of ten metres. Here their edges are
// frayed, so that a wood does not end in steps.
const FRAY=8,LONG=11
function wave(x,z){
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=speck(i,j),b=speck(i+1,j),d=speck(i,j+1),e=speck(i+1,j+1)
  return a+(b-a)*u+(d-a)*v+(a-b-d+e)*u*v
}
const kindAt=(x,z,m,grain)=>m>LONG?biomeAt(x,z):
  biomeAt(x+FRAY*wave(x/LONG,z/LONG)+2.6*grain,z+FRAY*wave(x/LONG+71,z/LONG-37)-2.6*grain)

// The lake behind the dam lies higher than the sea.
const {dam}=RESERVOIR
export const inReservoir=(x,z)=>z<dam.z&&z>RESERVOIR.z-220&&Math.abs(x-RESERVOIR.x)<220&&heightAt(x,z)<RESERVOIR.level&&
  Math.hypot((x-RESERVOIR.x)/RESERVOIR.rx,(z-RESERVOIR.z)/RESERVOIR.rz)<1.08

// The colour of one point into `out` from index k on. Water shows its bed near
// the shore and nothing further out, there the sea of the map lies below it.
export function shade(out,k,x,z,m,grain=0){
  const h=heightAt(x,z),lake=h>=WATER&&inReservoir(x,z),surface=lake?RESERVOIR.level:WATER
  let kind=kindAt(x,z,m,grain)
  if(h<surface||kind===BIOME.WATER&&biomeAt(x,z)===kind){
    const near=Math.max(0,1-(surface-h)/DEEP_WATER)
    out[k]=SHALLOW[0];out[k+1]=SHALLOW[1];out[k+2]=SHALLOW[2];out[k+3]=190*near
    return
  }
  if(kind===BIOME.WATER)kind=BIOME.BEACH
  const e=Math.max(4,m),gx=(heightAt(x+e,z)-heightAt(x-e,z))/(2*e),gz=(heightAt(x,z+e)-heightAt(x,z-e))/(2*e)
  const light=(SUN[1]-gx*SUN[0]-gz*SUN[2])/Math.sqrt(1+gx*gx+gz*gz)/SUN[1]
  let glow=Math.max(.44,Math.min(1.28,.4+.6*light))
  if(kind===BIOME.WOOD)glow*=1+.34*grain
  else if(kind===BIOME.ROCK)glow*=1+.16*grain
  else if(kind===BIOME.CROP)glow*=furrow(x,z)
  const [low,high]=looks[kind],up=Math.max(0,Math.min(1,h/HIGH))
  for(let i=0;i<3;i++)out[k+i]=(low[i]+(high[i]-low[i])*up)*glow
  out[k+3]=255
}

export class Relief{
  constructor(){
    this.levels=LEVELS.map(m=>{
      const cols=Math.ceil(WIDE/m/TILE),rows=Math.ceil(DEEP/m/TILE)
      return {m,cols,rows,done:new Uint8Array(cols*rows),left:cols*rows,src:null,ctx:null}
    })
    this.job=null
  }
  // The level that a picture with so many pixels a metre deserves.
  static level(scale){return scale>.85?2:scale>.1?1:0}
  get rough(){return !this.levels[0].left}

  // Goes on until `ends` on the clock with what lies in `view`, then with the
  // rest. `soil` hears about every piece that has become better. True when done.
  work(ends,view,scale,soil){
    while(performance.now()<ends){
      const job=this.job??=this.choose(view,Relief.level(scale))
      if(!job)return true
      this.row(job)
      if(++job.row<TILE)continue
      this.finish(job)
      this.job=null
      if(job.n||!this.levels[0].left)soil?.(job.n?job.box:{...NATURE})
    }
    return false
  }
  choose(view,fine){
    if(this.levels[0].left)return this.nearest(0,null,view)
    for(let n=1;n<=fine;n++){
      const job=this.nearest(n,view,view)
      if(job)return job
    }
    return this.nearest(1,null,view)
  }
  // The piece still to be done that is closest to the middle of what is looked at.
  nearest(n,box,view){
    const level=this.levels[n],{m,cols,rows,done}=level
    if(!level.left)return null
    const side=TILE*m,at=(v,from,most)=>Math.max(0,Math.min(most,Math.floor((v-from)/side)))
    if(box&&(box.top>=NATURE.bottom||box.bottom<=NATURE.top||box.left>=NATURE.right||box.right<=NATURE.left))return null
    const [i0,i1,j0,j1]=box?[at(box.left,NATURE.left,cols-1),at(box.right,NATURE.left,cols-1),at(box.top,NATURE.top,rows-1),at(box.bottom,NATURE.top,rows-1)]:[0,cols-1,0,rows-1]
    const x=(view.left+view.right)*.5,z=(view.top+view.bottom)*.5
    let best=-1,least=Infinity
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      if(done[j*cols+i])continue
      const d=(NATURE.left+(i+.5)*side-x)**2+(NATURE.top+(j+.5)*side-z)**2
      if(d<least){least=d;best=j*cols+i}
    }
    if(best<0)return null
    const i=best%cols,j=(best-i)/cols,left=NATURE.left+i*side,top=NATURE.top+j*side
    return {n,index:best,i,j,row:0,box:{left,top,right:left+side,bottom:top+side}}
  }
  row({n,i,j,row}){
    const {m}=this.levels[n],{data}=this.pixels??=this.sheet(n),from=i*TILE,down=j*TILE+row,z=NATURE.top+(down+.5)*m
    for(let u=0;u<TILE;u++)shade(data,(row*TILE+u)*4,NATURE.left+(from+u+.5)*m,z,m,speck(from+u,down))
  }
  // Something to work on: the pixels of one piece, the same for all of them.
  sheet(n){
    const size=TILE*TILE*4
    return this.open(n).ctx.createImageData?.(TILE,TILE)??{data:new Uint8ClampedArray(size)}
  }
  open(n){
    const level=this.levels[n]
    if(level.src)return level
    level.src=document.createElement('canvas')
    level.src.width=level.cols*TILE
    level.src.height=level.rows*TILE
    level.ctx=level.src.getContext('2d')
    return level
  }
  finish({n,index,i,j}){
    const level=this.open(n)
    level.ctx.putImageData(this.pixels,i*TILE,j*TILE)
    level.done[index]=1
    level.left--
  }

  // Lays the best that there is under a box. A little more than the box is
  // taken, so that no seam shows where two boxes meet.
  draw(c,box,scale){
    const fine=Relief.level(scale)
    for(let n=0;n<=fine;n++){
      const level=this.levels[n],{m,cols,rows,done,src}=level
      if(!src||n<fine&&!this.levels[n+1].left)continue
      const side=TILE*m,pad=2*m
      const x0=Math.max(NATURE.left,box.left-pad),x1=Math.min(NATURE.right,box.right+pad),z0=Math.max(NATURE.top,box.top-pad),z1=Math.min(NATURE.bottom,box.bottom+pad)
      if(x1<=x0||z1<=z0)return
      const cut=(left,top,right,bottom)=>c.drawImage(src,(left-NATURE.left)/m,(top-NATURE.top)/m,(right-left)/m,(bottom-top)/m,left,top,right-left,bottom-top)
      if(!level.left){cut(x0,z0,x1,z1);continue}
      const i1=Math.min(cols-1,Math.floor((x1-NATURE.left)/side)),j1=Math.min(rows-1,Math.floor((z1-NATURE.top)/side))
      for(let j=Math.floor((z0-NATURE.top)/side);j<=j1;j++)for(let i=Math.floor((x0-NATURE.left)/side);i<=i1;i++){
        if(!done[j*cols+i])continue
        const left=NATURE.left+i*side,top=NATURE.top+j*side
        cut(left,top,Math.min(NATURE.right,left+side),Math.min(NATURE.bottom,top+side))
      }
    }
  }
}
// The land is the same in every run, so its picture outlives them.
let shared=null
export const reliefMap=()=>shared??=new Relief()
