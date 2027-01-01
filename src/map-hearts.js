import {TAU} from './game/common.js'
import {quarterAt} from './game/navigation.js'
import {heart as mark} from './map-marks.js'

// The three places that feed the hunt, on the map: where each of them is, what it gives the
// hunt, how much of it is left and what is missing once it is dead. Whether one lives is up
// to game/lifelines.js. Small cities have none, and then nothing of this is drawn.
const APPROACH=24         // metres in front of it, where the player arrives and looks at it
const SIZE=1.25           // of a mark, next to that of an ordinary place
const RIM=1.5             // of its disc, with the ring
const STEP=2,REACH=60,TURNS=16   // pixels, and directions in which it looks for room

// The same place for the whole run, since the map compares what is chosen with it.
const known=new WeakMap()
function placeOf(heart){
  const {name,p:{x,z}}=heart
  if(!known.has(heart))known.set(heart,{kind:'heart',name,x,z,heart,approach:APPROACH,region:quarterAt(x,z)?.id})
  return known.get(heart)
}
export const heartsOf=arena=>(arena.response?.lines?.hearts??[]).map(placeOf)

// What it gives the hunt, and after its end what the hunt has to do without.
export const wordsOf=({heart})=>(heart.dead?heart.sub:heart.feeds)??''
export const heartHint=place=>place?.heart?wordsOf(place):''

// A mark stands on its place. If another one is there, it moves aside as little as it has
// to: {place,dx,dy,r,half} in pixels. `marks` are {x,y,half} in pixels as well.
export function settleHearts(hearts,marks,radius,sx,sy){
  const r=radius*SIZE,half=r*RIM
  return hearts.map(place=>{
    const x=sx(place.x),y=sy(place.z)
    const taken=(dx,dy)=>marks.some(m=>Math.abs(m.x-x-dx)<m.half+half&&Math.abs(m.y-y-dy)<m.half+half)
    for(let d=0;d<=REACH;d+=STEP)for(let i=0;i<(d?TURNS:1);i++){
      const dx=Math.cos(i*TAU/TURNS)*d,dy=Math.sin(i*TAU/TURNS)*d
      if(!taken(dx,dy))return {place,dx,dy,r,half}
    }
    return {place,dx:0,dy:0,r,half}
  })
}
export const drawHeart=(c,{heart},x,y,r)=>mark(c,heart,x,y,r)
