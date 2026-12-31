import {vec} from './common.js'
import {fireReachable} from './fire-access.js'
import {BURN,SOAKED} from './blaze-fire.js'
import {driedUp} from './blaze-causes.js'

// What the city sees of a burning building. One or two of its windows stand
// in `fx.fires`, the list that the fire brigade, the crowd, the drivers, the
// map and the sound read. The hoses take strength from those records. Here that
// puts out the bay behind the window, and the record moves on to the next one.
const FULL=9        // strength that a record is given back in every step
const WATER=11      // strength that hoses have to take until a bay is out
const OUTSIDE=1     // metres between the wall and the flame that is aimed at
const FEW=3         // up to so many buildings show two windows each
const CALL=7,SHOUT=13 // seconds between two calls to the brigade, and two alarms in the house
const STARE=6       // seconds that people look up after each round

const post=()=>({p:vec(),obj:null,attached:null,r:2.4,life:FULL,duration:FULL,fuel:1e9,next:0,smoke:0,steam:0,
  seen:FULL,check:false,support:0,seed:.37,fed:true,bay:-1,water:0})

// In front of the window, on the side that a corner room shows.
export function windowOf(b,tile,out,gap=OUTSIDE){
  out.copy(tile.p)
  const alongX=tile.i===0||tile.i===b.nx-1,alongZ=tile.j===0||tile.j===b.nz-1
  if(alongX&&(!alongZ||tile.i+tile.j&1))out.x=b.x+(tile.i?1:-1)*(b.w*.5+gap)
  else if(alongZ)out.z=b.z+(tile.j?1:-1)*(b.d*.5+gap)
  return out
}

// The lowest window that burns and that is not taken. Crews work their way
// up, and what burns higher than they reach is left for the eye alone.
function choose(fire,taken){
  let best=-1,least=Infinity
  for(let at=0;at<fire.count;at++){
    const n=fire.live[at]
    if(fire.stage[n]!==BURN||taken===n)continue
    const tile=fire.tile(n)
    if(!tile?.alive||!tile.wall)continue
    // The second window is one on another side of the house.
    const other=taken<0?0:Math.abs(n%fire.N-taken%fire.N)<fire.b.nz?3:0
    const rank=(n/fire.N|0)+other+(1-fire.glow(n))*2
    if(rank<least){least=rank;best=n}
  }
  return best
}
function douse(blaze,fire,n){
  const {stage,b,N}=fire,tile=fire.tile(n)
  if(!tile)return
  const f=n/N|0
  // The jet goes in through the window and reaches the room behind it.
  for(let i=tile.i-1;i<=tile.i+1;i++)for(let j=tile.j-1;j<=tile.j+1;j++){
    if(i<0||j<0||i>=b.nx||j>=b.nz||i!==tile.i&&j!==tile.j)continue
    const m=f*N+i*b.nz+j,next=b.rows[f].tiles[i*b.nz+j]
    if(m!==n&&next.wall){fire.warmth[m]-=.6;continue}
    if(stage[m]===SOAKED)continue
    const at=fire.live.subarray(0,fire.count).indexOf(m)
    if(at>=0){
      fire.drop(at,SOAKED)
      blaze.alight--
      blaze.soot.mark(b,f,next,0,.7)
    }else if(stage[m]===0)stage[m]=SOAKED
  }
}

// Every step, while anybody may be holding a hose.
export function hose(blaze,fire){
  for(let i=0;i<fire.posts.length;i++){
    const f=fire.posts[i],took=FULL-f.life
    if(took<=0)continue
    f.life=FULL
    f.water+=took
    if(f.water<WATER*(fire.dry?2:1))continue
    f.water=0
    douse(blaze,fire,f.bay)
    fire.saved++
    place(blaze,fire,f)
  }
}
function place(blaze,fire,f){
  const other=fire.posts.find(o=>o!==f)
  f.bay=choose(fire,other?.bay??-1)
  if(f.bay<0)return false
  windowOf(fire.b,fire.tile(f.bay),f.p)
  return true
}

// About once a second for every building.
export function report(blaze,fire,seconds){
  const {arena,fires}=blaze,list=arena.fx?.fires
  if(list){
    const wanted=fires.length>FEW?1:2
    for(let i=0;i<2;i++){
      let f=fire.posts[i]
      const burns=f&&fire.stage[f.bay]===BURN&&fire.tile(f.bay)?.alive
      if(i>=wanted||!burns&&!place(blaze,fire,f??=fire.posts[i]=fire.spare[i]??=post())){
        if(f)remove(list,f)
        fire.posts.length=Math.min(fire.posts.length,i)
        break
      }
      f.r=1.7+fire.glow(f.bay)
      f.fuel=1e9
      if(!list.includes(f))list.push(f)
    }
  }
  const p=fire.posts[0]?.p??fire.eye
  if((fire.call-=seconds)<=0){
    fire.call=CALL
    fire.dry=driedUp(blaze,p)
    if(fireReachable({p,life:1}))arena.response?.event?.('fire',p,6)
  }
  if((fire.shout-=seconds)<=0){
    fire.shout=SHOUT
    arena.crowd?.event?.('fire',p,6)
    if(arena.crowd)arena.crowd.spectacle={p:fire.eye,until:arena.crowd.time+STARE}
  }
}
function remove(list,f){
  const at=list.indexOf(f)
  if(at>=0)list.splice(at,1)
}
export function withdraw(blaze,fire){
  const list=blaze.arena.fx?.fires
  if(list)for(const f of fire.posts)remove(list,f)
  fire.posts.length=0
}
