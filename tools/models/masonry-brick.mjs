// Homes of brick: two sash windows to a bay, and stone work around them.
import {FINISH as F} from '../../src/game/finishes.js'
import {FACE,brick,flat,inside,merge,moulding,relief,wrapped} from './masonry-relief.mjs'
import {flowerBox,sash} from './masonry-windows.mjs'
import * as kit from './kit.mjs'

const box={p:[0,0,0],s:[5.2,4,.36]}
const X=[-1.98,-.62,.62,1.98],LOW=-1.31,HIGH=1.46,MID=[-1.3,1.3]          // the openings
const holes=(deep=.2)=>[[X[0],X[1],LOW,HIGH,FACE-deep-.05,true],[X[2],X[3],LOW,HIGH,FACE-deep-.05,true]]
const lines=[[...X.map((x,i)=>x+(i%2?.1:-.1)),0],[LOW-.1,HIGH+.1,-.4,.5]]
const own=(...meshes)=>[[F.OWN,merge(...meshes)]]

function wall(){
  // A pier between the windows, and a sunk panel below each of them.
  const pier=[[-.2,.2,-2,2,FACE+.075],[-.27,.27,-2,-1.82,FACE+.11]]
  const panels=MID.flatMap(x=>[[x-.56,x+.56,-1.86,-1.52,FACE-.035]])
  // Every course next to an opening bites into the wall by turns.
  return own(relief({fields:[...pier,...panels,...holes()],lines}),inside())
}
// Bands of stone below and above the windows, as wide as those of the far view.
const sillBand=()=>moulding([[-.04,-1.47],[.05,-1.47],[.09,-1.445],[.17,-1.425],[.2,-1.395],[.245,-1.39],[.245,-1.335],[.235,-1.325],[-.04,-1.305]],-2.2,2.2,{steps:8})
const headBand=()=>moulding([[-.04,1.455],[.12,1.455],[.12,1.52],[.15,1.535],[.19,1.56],[.23,1.575],[.23,1.625],[.22,1.64],[-.04,1.655]],-2.23,2.23,{steps:8})
const feet=()=>X.map((x,i)=>brick(x+(i%2?-.1:-.02),x+(i%2?.02:.1),-1.62,-1.45,FACE-.02,FACE+.13,.014))
const trim=()=>own(sillBand(),headBand(),...feet(),...MID.map(x=>brick(x-.11,x+.11,1.43,1.68,FACE-.1,FACE+.29,.014)))
// Scrolled consoles carry a hood over each window.
function hoods(){
  const console=x=>merge(
    moulding([[-.02,1.06],[.05,1.06],[.085,1.1],[.085,1.16],[.06,1.2],[.075,1.26],[.13,1.33],[.2,1.41],[.2,1.47],[-.02,1.47]],x-.065,x+.065,{crease:.4}),
    brick(x-.08,x+.08,1.03,1.07,FACE-.01,FACE+.07,.01))
  const hood=mid=>{
    const w=.93,arc=Array.from({length:11},(_,i)=>{const u=-1+i/5;return [mid+u*w,1.66+.24*(1-u*u)]})
    const outer=arc.map(([x,y])=>[mid+(x-mid)*1.05,y+.085])
    return [wrapped(kit.plate([...arc.slice().reverse().map(p=>p),...outer],{z0:FACE-.02,z1:FACE+.24,bevel:.016})),
      wrapped(kit.plate([[mid+w,1.64],...arc.slice().reverse(),[mid-w,1.64]],{z0:FACE-.02,z1:FACE+.05,bevel:.01})),
      wrapped(kit.disc(.085,0,.05,16,.02)).moved(mid,1.765,FACE+.045)]
  }
  return own(sillBand(),headBand(),...feet(),...X.map((x,i)=>console(x+(i%2?.08:-.08))),...MID.flatMap(hood))
}
// Flat lintels between corner blocks with a disc on each, and teeth below them.
function blocks(){
  const corners=X.map((x,i)=>x+(i%2?.1:-.1))
  const teeth=Array.from({length:22},(_,i)=>brick(-2.1+i*.2,-2.02+i*.2,1.66,1.74,FACE-.01,FACE+.1,.008))
  return own(sillBand(),headBand(),...feet(),...teeth,
    moulding([[-.02,1.735],[.12,1.735],[.17,1.765],[.17,1.81],[-.02,1.84]],-2.2,2.2,{steps:4}),
    ...corners.flatMap(x=>[brick(x-.12,x+.12,1.42,1.68,FACE-.02,FACE+.265,.014),wrapped(kit.turn([[.08,0],[.08,.012],[.062,.018],[.05,.008],[.03,.008],[.018,.022],[0,.024]],14).moved(x,1.55,FACE+.262))]))
}
// Long and short stones at the corner of the building. They reach round it, so
// that one model serves both fronts.
export function quoins({deep=0,rise=.385}={}){
  return own(...[-1.6,-.8,0,.8,1.6].map((y,i)=>
    brick(i%2?1.98+deep:2.2+deep,2.655,y-rise,y+rise,FACE-(i%2?.42:.64),FACE+.055,.022)))
}
// The shop floor ends in a string course.
const belt=()=>own(moulding([[-.02,-2],[.06,-2],[.06,-1.94],[.1,-1.92],[.16,-1.88],[.2,-1.87],[.2,-1.8],[.17,-1.78],[-.02,-1.73]],-2.6,2.6,{steps:6}))
// Pressed metal at the top: brackets by pairs, panels between them, a gutter.
function cornice(){
  const crown=moulding([[-.03,1.62],[.05,1.62],[.05,1.68],[.03,1.7],[.03,2.04],[.07,2.07],[.13,2.09],[.42,2.1],[.42,2.13],[.45,2.14],[.47,2.18],[.52,2.24],[.55,2.31],[.55,2.36],[.5,2.37],[-.03,2.4]],-2.6,2.6,{steps:6})
  const bracket=x=>merge(
    moulding([[.02,1.6],[.09,1.6],[.12,1.64],[.12,1.72],[.09,1.78],[.11,1.86],[.2,1.95],[.34,2.02],[.39,2.06],[.39,2.11],[.02,2.11]],x-.055,x+.055,{crease:.4}),
    brick(x-.075,x+.075,1.56,1.605,FACE,FACE+.1,.008))
  const pairs=[-2.6,-1.3,0,1.3,2.6].flatMap(x=>[x-.12,x+.12]).filter(x=>Math.abs(x)<2.6)
  const panels=[-1.95,-.65,.65,1.95].flatMap(x=>[
    wrapped(kit.border([[x-.42,1.74],[x+.42,1.74],[x+.42,2.0],[x-.42,2.0]],[[x-.385,1.775],[x+.385,1.775],[x+.385,1.965],[x-.385,1.965]],{z0:FACE+.02,z1:FACE+.055,bevel:.008})),
    wrapped(kit.plate([[x-.2,1.87],[x,1.8],[x+.2,1.87],[x,1.94]],{z0:FACE+.02,z1:FACE+.06,bevel:.02}))])
  return own(crown,...pairs.map(bracket),...panels)
}
// An opening that somebody has filled with bricks, a hand behind the wall.
const blind=()=>own(flat([X[0],LOW,FACE-.085],[X[1],LOW,FACE-.085],[X[1],HIGH,FACE-.085],[X[0],HIGH,FACE-.085],[0,0,1]))

export function* brickFronts(){
  const around=[wall()[0][1]],by={shade:{reach:.35},against:around}
  yield {name:'brickWall',box,parts:wall(),shade:{reach:.5}}
  yield {name:'brickTrim',box,parts:trim(),...by}
  yield {name:'brickHoods',box,parts:hoods(),...by}
  yield {name:'brickBlocks',box,parts:blocks(),...by}
  yield {name:'brickQuoins',box,parts:quoins({rise:.36}),shade:{reach:.12}}
  yield {name:'brickBelt',box,parts:belt(),...by}
  yield {name:'brickCornice',box,parts:cornice(),...by}
  yield {name:'brickBlind',box,parts:blind(),...by}
  const near={shade:{reach:.25},against:around}
  for(const [tail,lights,rows] of [['',1,1],['Two',2,1],['Six',3,2]]){
    yield {name:'brickSash'+tail,box,parts:sash({lights,rows}),...near}
    yield {name:'brickSashUp'+tail,box,parts:sash({lights,rows,gap:lights<3?.42:.2}),...near}
  }
  yield {name:'brickFlowers',box,parts:flowerBox({x:-1.3,y:LOW,z:FACE+.13}),shade:{reach:.2},open:true}
}
