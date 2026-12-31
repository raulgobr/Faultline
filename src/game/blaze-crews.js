import {H,clamp,vec} from './common.js'
import {fireReachable} from './fire-access.js'
import {BURN,COLD,SOAKED} from './blaze-fire.js'
import {driedUp} from './blaze-causes.js'

// What the city sees of a burning building. One or two of its windows stand
// in `fx.fires`, the list that the fire brigade, the crowd, the drivers, the
// map and the sound read. The hoses take strength from those records. Here that
// puts out the bay behind the window, and the record moves on to the next one.
const FULL=9        // strength that a record is given back in every step
// Strength that hoses have to take until a bay is out, and seconds until somebody
// has called the brigade. Two engines are enough for a small fire. Burning fuel
// takes more water and keeps the crews away for longer. By then it has gone up
// two or three storeys, and what they save is the rooms below.
const WATER=55,FUELLED=90
const NOTICED=20,KEPT_AWAY=35
const OUTSIDE=1     // metres between the wall and the flame that is aimed at
const FEW=3         // up to so many buildings show two windows each
const CALL=7,SHOUT=13 // seconds between two calls to the brigade, and two alarms in the house
const STARE=6       // seconds that people look up after each round
const NEARBY=62     // metres between an engine and the middle of a building it works on

const post=()=>({p:vec(),obj:null,attached:null,r:2.4,life:FULL,duration:FULL,fuel:1e9,next:0,smoke:0,steam:0,
  seen:FULL,check:false,support:0,seed:.37,fed:true,blaze:true,bay:-1,deep:0,water:0})

// In front of the window, on the side that a corner room shows.
export function windowOf(b,tile,out,gap=OUTSIDE){
  out.copy(tile.p)
  const alongX=tile.i===0||tile.i===b.nx-1,alongZ=tile.j===0||tile.j===b.nz-1
  if(alongX&&(!alongZ||tile.i+tile.j&1))out.x=b.x+(tile.i?1:-1)*(b.w*.5+gap)
  else if(alongZ)out.z=b.z+(tile.j?1:-1)*(b.d*.5+gap)
  return out
}

// Where the nearest engine stands, if it is close enough to spray.
function crewAt(arena,b){
  let best=null,least=NEARBY*NEARBY
  for(const u of arena.response?.units??[]){
    if(u.kind!=='engine'||!(u.hp>0))continue
    const d=(u.p.x-b.x)**2+(u.p.z-b.z)**2
    if(d<least){least=d;best=u.p}
  }
  return best
}
// Which walls that crew looks at, as -1, 0 or 1 along x and z.
const seen={x:0,z:0}
function wallsBefore(b,p){
  seen.x=!p?0:p.x>b.x+b.w*.5?1:p.x<b.x-b.w*.5?-1:0
  seen.z=!p?0:p.z>b.z+b.d*.5?1:p.z<b.z-b.d*.5?-1:0
  return seen
}
// Bays between this one and the nearest of those walls.
function depthOf(b,tile,{x,z}){
  const i=x>0?b.nx-1-tile.i:x<0?tile.i:99,j=z>0?b.nz-1-tile.j:z<0?tile.j:99
  return Math.min(i,j)
}
// Water comes in through the window in front of the crew, and goes straight on
// through the rooms to the one that burns.
function aim(b,tile,side,out){
  const i=side.x>0?b.nx-1-tile.i:side.x<0?tile.i:99,j=side.z>0?b.nz-1-tile.j:side.z<0?tile.j:99
  out.copy(tile.p)
  if(i<=j)out.x=b.x+side.x*(b.w*.5+OUTSIDE)
  else out.z=b.z+side.z*(b.d*.5+OUTSIDE)
  return out
}

// The lowest window that burns and that is not taken. Crews work their way
// up, and what burns higher than they reach is left for the eye alone.
function choose(fire,taken,side){
  const watched=side.x||side.z
  let best=-1,least=Infinity
  for(let at=0;at<fire.count;at++){
    const n=fire.live[at]
    if(fire.stage[n]!==BURN||taken===n)continue
    const tile=fire.tile(n)
    if(!tile?.alive||!tile.wall&&!watched)continue
    // The second window is one on another side of the house.
    const other=taken<0?0:Math.abs(n%fire.N-taken%fire.N)<fire.b.nz?3:0
    const rank=(n/fire.N|0)+other+(1-fire.glow(n))*2+(watched?depthOf(fire.b,tile,side)*1.3:0)
    if(rank<least){least=rank;best=n}
  }
  return best
}
// Wet rooms do not burn again. `at` is the place in the list of live bays.
export function soak(blaze,fire,at){
  const n=fire.live[at],f=n/fire.N|0,tile=fire.tile(n)
  fire.drop(at,SOAKED)
  blaze.alight--
  if(tile)blaze.soot.mark(fire.b,f,tile,0,.7)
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
    if(at>=0)soak(blaze,fire,at)
    else if(stage[m]===COLD)stage[m]=SOAKED
  }
}

// The flood wave puts out what it covers.
export function drown(blaze,fire,level){
  const {b,N,stage}=fire,cells=clamp(Math.floor((level-b.base-1)/H)+1,0,b.rows.length)*N
  for(let at=fire.count-1;at>=0;at--)if(fire.live[at]<cells)soak(blaze,fire,at)
  for(let n=0;n<cells;n++)if(stage[n]===COLD)stage[n]=SOAKED
}

// What a fountain in the street reaches: the lowest floors beside it.
const HIGH=5        // metres
export function splash(blaze,fire,p,reach,amount){
  const {b}=fire
  if(Math.abs(p.x-b.x)-b.w*.5>reach||Math.abs(p.z-b.z)-b.d*.5>reach)return
  for(let at=fire.count-1;at>=0;at--){
    const q=fire.tile(fire.live[at])?.p
    if(q&&q.y-2<p.y+HIGH&&(q.x-p.x)**2+(q.z-p.z)**2<reach*reach&&blaze.rng()<amount*.12)soak(blaze,fire,at)
  }
}

// Every step, while anybody may be holding a hose.
export function hose(blaze,fire){
  for(let i=0;i<fire.posts.length;i++){
    const f=fire.posts[i],took=FULL-f.life
    if(took<=0)continue
    f.life=FULL
    f.water+=took
    if(f.water<(fire.fuelled?FUELLED:WATER)*(fire.dry?2:1)*(1+.3*f.deep))continue
    f.water=0
    douse(blaze,fire,f.bay)
    fire.saved++
    place(blaze,fire,f)
  }
}
function place(blaze,fire,f){
  const {b}=fire,other=fire.posts.find(o=>o!==f),side=wallsBefore(b,crewAt(blaze.arena,b)),watched=side.x||side.z
  f.bay=choose(fire,other?.bay??-1,side)
  f.water=f.deep=0
  if(f.bay<0)return false
  const tile=fire.tile(f.bay)
  if(!watched)windowOf(b,tile,f.p)
  else{
    aim(b,tile,side,f.p)
    f.deep=depthOf(b,tile,side)
  }
  return true
}

// About once a second for every building.
export function report(blaze,fire,seconds){
  const {arena,fires}=blaze,list=arena.fx?.fires,noticed=fire.age>=(fire.fuelled?KEPT_AWAY:NOTICED)
  if(list&&noticed){
    const wanted=fires.length>FEW?1:2
    for(let i=0;i<2;i++){
      let f=fire.posts[i]
      // Water that is on its way stays with its window.
      const burns=f&&fire.stage[f.bay]===BURN&&fire.tile(f.bay)?.alive&&(f.water>0||fire.age%5>=1)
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
  if(noticed&&(fire.call-=seconds)<=0){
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
