import {COLD,SMOULDER,BURN,FEEBLE,OUT} from './blaze-fire.js'
import {grain} from './crush-front.js'
import {soften} from './blaze-steel.js'

// How a fire goes from bay to bay. A burning bay warms those around it, and
// one that has taken up enough smoulders and then burns.

// Warmth per second at full heat. Flames that leave a window lick up the
// facade and break the panes of the storey above. Inside, only the stairs and
// shafts lead up. Fire eats its way down through the floor slowest of all.
const UP=.2,STAIRS=.022,SIDE=.03,DOWN=.0065
const LEAP=.42            // share that still reaches the storey behind a gap
const least=60,longest=60 // seconds that a bay burns, and up to so many more

// One of the live bays, `h` seconds after its last turn. `outside` and
// `inside` are what the rain leaves of the flames on the facade and in the rooms.
export function burnBay(blaze,fire,at,h){
  const n=fire.live[at],{N,stage}=fire,f=n/N|0,k=n%N,row=fire.b.rows[f],tile=row?.tiles[k]
  // It went down with its storey. What burns in the rubble is not ours.
  if(!tile?.alive){
    fire.drop(at,OUT)
    blaze.alight--
    return
  }
  const s=stage[n]
  fire.left[n]-=h*(s===BURN?blaze.damp:1)
  if(s===SMOULDER){
    if(fire.left[n]<=0)flare(blaze,fire,n,f,tile)
    blaze.soot.mark(fire.b,f,tile,.14,.06)
    return
  }
  const glow=fire.glow(n),burnt=1-Math.max(0,fire.left[n])/fire.span[n]
  blaze.soot.mark(fire.b,f,tile,glow,s===FEEBLE?burnt*.35:Math.min(1,burnt*2.6))
  if(s===BURN){
    soften(fire,n,row,tile,h*glow)
    spread(blaze,fire,f,k,tile,h*glow*fire.pace)
  }
  if(fire.left[n]>0)return
  fire.drop(at,OUT)
  blaze.alight--
  blaze.soot.mark(fire.b,f,tile,0,s===FEEBLE?.35:1)
}

function spread(blaze,fire,f,k,tile,h){
  const {b}=fire,{i,j}=tile,{nx,nz}=b,{outside,inside}=blaze
  const up=h*(tile.wall?UP*outside:STAIRS*inside),side=h*SIDE*inside
  if(!warm(blaze,fire,f+1,k,up))warm(blaze,fire,f+2,k,up*LEAP)
  if(i>0)warm(blaze,fire,f,k-nz,side)
  if(i<nx-1)warm(blaze,fire,f,k+nz,side)
  if(j>0)warm(blaze,fire,f,k-1,side)
  if(j<nz-1)warm(blaze,fire,f,k+1,side)
  warm(blaze,fire,f-1,k,h*DOWN*inside)
}
// False if there is nothing left that could burn.
function warm(blaze,fire,f,k,heat){
  const row=fire.b.rows[f],n=f*fire.N+k
  if(!row?.tiles[k].alive)return false
  if(fire.stage[n]!==COLD)return true
  if((fire.warmth[n]+=heat)>=1&&!blaze.full())catchFire(blaze,fire,n,f,k)
  return true
}
function catchFire(blaze,fire,n,f,k){
  fire.kindle(n,SMOULDER,(3+5*grain(fire.b,f,k,1,5))/fire.pace)
  blaze.alight++
}
// Storeys that come down leave glowing debris on what still stands, so the
// stump burns on for a while like a torch.
const TORCH=7
export function rekindle(blaze,fire){
  const {b,N}=fire
  for(let i=Math.min(TORCH,fire.most>>2);i>0&&!blaze.full();i--){
    const f=Math.max(0,b.rows.length-1-(i&1)),k=Math.floor(blaze.rng()*N),n=f*N+k
    if(!b.rows[f].tiles[k].alive||fire.stage[n]!==COLD)continue
    fire.kindle(n,SMOULDER,1+4*blaze.rng())
    blaze.alight++
  }
}
export const burnTime=(b,f,k)=>least+longest*grain(b,f,k,2,5)
function flare(blaze,fire,n,f,tile){
  fire.stage[n]=BURN
  fire.left[n]=fire.span[n]=burnTime(fire.b,f,n%fire.N)
  blaze.burst(fire,tile)
}
