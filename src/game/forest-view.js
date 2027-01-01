import {Batch} from './batches.js'
import {vec} from './common.js'
import {LEVEL} from './forest-models.js'
import {BLOCK,BLOCKS,CELLS,COLUMNS,ROWS} from './forest-place.js'
import {FarRows,Rows} from './forest-rows.js'
import {NATURE} from './world.js'

// What is seen of the wood. Every tree is in one of four lists at a time:
//   AFAR    a few faces, all trees that are further away than NEARBY. Their rows
//           never move: a block that comes near gets empty rows there
//   FAR     the far model, for blocks that are nearer
//   MIDDLE  within REACH[1], NEAR within REACH[0]
// A list is one call however many trees it has, so none is cut into sectors but
// the first one, in a western and an eastern half. Only rows that change are sent.
const AFAR=3,NONE=255
export const REACH=[26,105],NEARBY=460
const PLAY=1.09          // a tree goes back to a plainer list a little later than it came
const LEAP=60            // metres between two pictures after which everything is sorted at once
const TURNS=4            // pictures in which every tree around has been looked at once
// Metres up to which trees throw a shadow: of the middle model, then of the far one.
const SHADES=[42,240]
const SIDE=CELLS/BLOCKS
const finer=[.62,.82,1]
const square=x=>x*x

export class ForestView{
  // `old` is the view before the graphics context was lost: what moves and draws itself,
  // or is gone, does not stand again.
  constructor(forest,old){
    const {trees,pieces}=forest
    this.forest=forest
    this.trees=trees
    this.count=trees.count
    this.tier=new Uint8Array(pieces.room).fill(AFAR)
    if(old)for(let i=0;i<pieces.room;i++)if(old.tier[i]===NONE)this.tier[i]=NONE
    this.shade=new Uint8Array(pieces.room).fill(NONE)
    this.lists=[LEVEL.NEAR,LEVEL.MIDDLE,LEVEL.FAR].map(level=>new Rows(forest,level))
    this.casters=[LEVEL.MIDDLE,LEVEL.FAR].map(level=>new Rows(forest,level,level===LEVEL.FAR))
    this.afar=new FarRows(forest,i=>this.tier[i]===AFAR)
    this.blocks=new Uint8Array(BLOCKS)          // 1 where the trees are in the first three lists
    this.close=[]                               // these blocks
    this.middles=new Float32Array(BLOCKS)       // mean height of a block
    for(let b=0;b<BLOCKS;b++){
      let sum=0
      const from=this.from(b),to=this.to(b)
      for(let i=from;i<to;i++)sum+=trees.y[i]
      this.middles[b]=to>from?sum/(to-from)+8:0
    }
    this.eye=vec(1e9,0,0)
    this.turn=0
    const ball=(rows,radius)=>({batch:rows.batch,center:this.eye,radius})
    this.sectors=[...this.afar.sectors,...this.lists.map((a,i)=>ball(a,[60,200,700][i])),
      ...this.casters.map((a,i)=>({...ball(a,SHADES[i]+20),batch:new Batch(1),shadow:a.batch}))]
  }
  from(b){return this.trees.first[b*SIDE]}
  to(b){return this.trees.first[(b+1)*SIDE]}
  // Metres from the eye to the box of a block.
  away(b,{x,y,z}){
    const left=NATURE.left+b%COLUMNS*BLOCK,top=NATURE.top+Math.floor(b/COLUMNS)*BLOCK
    return Math.hypot(Math.max(left-x,0,x-left-BLOCK),Math.max(top-z,0,z-top-BLOCK),Math.max(0,Math.abs(y-this.middles[b])-20))
  }
  update(eye,detail,castShadows){
    const leap=!(this.eye.distanceToSquared(eye)<LEAP*LEAP)
    this.turn=(this.turn+1)%TURNS
    this.eye.copy(eye)
    // From the city all of this is one look at the edge of the country.
    const far=Math.hypot(Math.max(NATURE.left-eye.x,0,eye.x-NATURE.right),Math.max(eye.z-NATURE.bottom,0))>NEARBY*PLAY
    if(far&&!this.close.length)return
    this.sortBlocks(eye,leap)
    const share=finer[detail]
    for(let k=0;k<this.close.length;k++)if(leap||(k&TURNS-1)===this.turn)this.sortTrees(this.close[k],eye,share)
    this.sortLogs(eye,share,leap)
    if(castShadows)this.sortShadows(eye,leap)
  }
  // Blocks that come near or are left behind, one in a picture for each half.
  sortBlocks(eye,leap){
    const x0=Math.max(0,Math.floor((eye.x-NEARBY*PLAY-NATURE.left)/BLOCK)),x1=Math.min(COLUMNS-1,Math.floor((eye.x+NEARBY-NATURE.left)/BLOCK))
    const z0=Math.max(0,Math.floor((eye.z-NEARBY*PLAY-NATURE.top)/BLOCK)),z1=Math.min(ROWS-1,Math.floor((eye.z+NEARBY-NATURE.top)/BLOCK))
    let budget=leap?BLOCKS:1
    for(let k=this.close.length-1;k>=0&&budget;k--){
      const b=this.close[k]
      if(this.away(b,eye)<NEARBY*PLAY)continue
      this.close[k]=this.close.at(-1)
      this.close.pop()
      this.leave(b)
      budget--
    }
    budget=leap?BLOCKS:1
    for(let j=z0;j<=z1&&budget;j++)for(let i=x0;i<=x1&&budget;i++){
      const b=j*COLUMNS+i
      if(this.blocks[b]||this.from(b)===this.to(b)||this.away(b,eye)>=NEARBY)continue
      this.enter(b)
      budget--
    }
  }
  enter(b){
    this.blocks[b]=1
    this.close.push(b)
    for(let i=this.from(b),to=this.to(b);i<to;i++)if(this.tier[i]!==NONE)this.put(i,2)
    this.afar.block(this.from(b),this.to(b))
  }
  leave(b){
    this.blocks[b]=0
    for(let i=this.from(b),to=this.to(b);i<to;i++)if(this.tier[i]!==NONE){
      this.put(i,AFAR)
      this.cast(i,NONE)
    }
    this.afar.block(this.from(b),this.to(b))
  }
  // Which list a tree belongs in at this distance. Not for all at the same one, or a
  // ring would go through the wood with the eye.
  wanted(i,now,eye,near,middle){
    const {x,y,z,size}=this.trees,h=size[i]*.4
    const u=x[i]-eye.x,w=z[i]-eye.z,v=Math.max(0,Math.abs(y[i]+h-eye.y)-h),d=u*u+v*v+w*w,own=.8+(i*7&31)*.0125
    return d<near*own*(now<1?PLAY:1)?0:d<middle*own*(now<2?PLAY:1)?1:2
  }
  sortTrees(b,eye,share){
    const {tier}=this,to=this.to(b)
    // Nothing in this block is near enough for a finer model.
    if(this.away(b,eye)>REACH[1]*share*1.3){
      for(let i=this.from(b);i<to;i++)if(tier[i]<2)this.put(i,2)
      return
    }
    const near=square(REACH[0]*share),middle=square(REACH[1]*share)
    for(let i=this.from(b);i<to;i++){
      const now=tier[i]
      if(now===NONE)continue
      const want=this.wanted(i,now,eye,near,middle)
      if(want!==now)this.put(i,want)
    }
  }
  // What lies around. Beyond the last ring nobody sees it.
  sortLogs(eye,share,leap){
    const {tier,count,forest}=this,to=count+Math.min(forest.pieces.logs,tier.length-count),near=square(REACH[0]*share),middle=square(REACH[1]*share)
    const {x,z}=this.trees,last=square(NEARBY)
    for(let i=leap?count:count+this.turn;i<to;i+=leap?1:TURNS){
      const now=tier[i]
      if(now===NONE)continue
      const want=(x[i]-eye.x)**2+(z[i]-eye.z)**2>last*(now===AFAR?1:PLAY)?AFAR:this.wanted(i,now,eye,near,middle)
      if(want!==now)this.put(i,want)
    }
  }
  // A quarter of the blocks in each picture, like the trees themselves.
  sortShadows(eye,leap){
    const {close,count,forest,tier}=this,reach=SHADES[1]*1.2
    for(let k=leap?0:this.turn;k<close.length;k+=leap?1:TURNS)
      if(this.away(close[k],eye)<reach)this.shadeRun(this.from(close[k]),this.to(close[k]),eye)
    if(leap||this.turn===1)this.shadeRun(count,count+Math.min(forest.pieces.logs,tier.length-count),eye)
  }
  shadeRun(from,to,eye){
    const {shade,tier}=this,{x,z}=this.trees,near=SHADES[0]**2,far=SHADES[1]**2
    for(let i=from;i<to;i++){
      const now=shade[i],u=x[i]-eye.x,w=z[i]-eye.z,d=u*u+w*w
      const want=tier[i]>2?NONE:d<near*(now<1?PLAY:1)?0:d<far*(now<2?PLAY:1)?1:NONE
      if(want!==now)this.cast(i,want)
    }
  }
  put(i,want){
    const now=this.tier[i]
    if(now<AFAR)this.lists[now].remove(i)
    this.tier[i]=want
    if(want<AFAR)this.lists[want].add(i)
  }
  cast(i,want){
    const now=this.shade[i]
    if(now===want)return
    if(now<NONE)this.casters[now].remove(i)
    this.shade[i]=want
    if(want<NONE)this.casters[want].add(i)
  }

  // --- changes ---
  // It looks different from now on: burnt, or broken.
  refresh(i){this.rewrite(i,true)}
  // The same rows in another place: a tree that turns, see forest-fall.js.
  move(i){this.rewrite(i,false)}
  rewrite(i,anew){
    const now=this.tier[i],shade=this.shade[i]
    if(now===NONE)return
    if(now===AFAR)return i<this.count?this.afar.write(i):undefined
    for(const rows of shade===NONE?[this.lists[now]]:[this.lists[now],this.casters[shade]]){
      if(anew){
        rows.remove(i)
        rows.add(i)
      }else rows.move(i)
    }
  }
  // Its colour has changed a little. From far away nobody sees that.
  touch(i){if(this.tier[i]<AFAR)this.rewrite(i,true)}
  // A piece of tree i, in the picture from now on as i has been until now.
  follow(n,i){
    this.put(n,Math.min(AFAR,this.tier[i]))
    this.cast(n,this.shade[i])
  }
  // It moves and draws itself, or it is gone.
  hide(i){
    const now=this.tier[i]
    if(now===NONE)return
    this.put(i,NONE)
    this.cast(i,NONE)
    if(now===AFAR&&i<this.count)this.afar.write(i)
  }
  // It lies still again.
  show(i){
    if(this.tier[i]!==NONE)return
    const log=i>=this.count
    if(log||this.blocks[this.blockOf(i)])return this.put(i,2)
    this.tier[i]=AFAR
    this.afar.write(i)
  }
  // The block whose run of numbers it is in, wherever it lies now.
  blockOf(i){
    let low=0,high=BLOCKS-1
    while(low<high){
      const b=low+high+1>>1
      if(this.from(b)<=i)low=b
      else high=b-1
    }
    return low
  }
}
