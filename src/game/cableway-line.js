import {vec,clamp} from './common.js'
import {TERRACES} from './terrain.js'
import {groundAt} from './world.js'

// The way of the cable cars: from the northern edge of Highmoor over a station on
// the shoulder of the mountain to its summit. Two tracks lie beside each other, one
// for each cabin. All of it is worked out from the shape of the land, so towers
// grow with the ground below them.
//   s        metres along a track, 0 at the wall behind the valley station
//   side     -1 the track in the west, 1 the one in the east
// A track is a table with one entry a metre. `y` is the rope without a load. Where a
// cabin hangs the rope lies `give` lower, and it runs straight on to both supports.
export const TRACK=4.2          // from the middle of the line to a rope
export const RAISED=10.6        // of the ropes over the floor of a station
export const HANG=4.5           // from the rope down to the roof of a cabin
export const CABIN={long:4.8,wide:2.7,high:2.5}
export const DROP=HANG+CABIN.high                 // from the rope to the floor of a cabin
export const PLATFORM=RAISED-DROP                 // height of a platform over the ground
export const HALF=10            // half of the length of a station
const SAG=.026,LOAD=.024        // of a span: how deep it hangs, and how much deeper under a cabin
const CLEAR=DROP+2.4            // least height of the ropes over the ground between the stations
const ROUND=4                   // metres of a saddle, over which a corner of the rope is bent

const spot=id=>TERRACES.find(a=>a.id===id)
const turned=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z)    // the yaw that looks from a to b
function stationsOf(){
  const shoulder=spot('shoulder'),summit=spot('summit')
  const valley={id:'valley',name:'Highmoor',x:57,y:0,z:-1589}
  const middle={id:'shoulder',name:'The Shoulder',x:shoulder.x+6.5,y:shoulder.y,z:shoulder.z+34}
  const top={id:'summit',name:'Summit',x:summit.x+15,y:summit.y,z:summit.z+37}
  const low=turned(valley,middle),high=turned(middle,top)
  return [{...valley,yaw:low},{...middle,yaw:(low+high)*.5},{...top,yaw:high}]
}
// Three stations {id,name,x,y,z,yaw}: -Z of each looks up the line.
export const STATIONS=stationsOf()
const end=({x,y,z,yaw},way)=>({x:x-Math.sin(yaw)*HALF*way,y:y+RAISED,z:z-Math.cos(yaw)*HALF*way,yaw})

const between=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t})
const wide=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// Height that a support at `t` between two others needs, so that a loaded cabin
// passes everything below by a safe margin.
function reachFor(a,b,t){
  const p=between(a,b,t),yaw=turned(a,b),ox=Math.cos(yaw)*5.6,oz=-Math.sin(yaw)*5.6,places=[]
  p.y+=1.5
  for(const [c,d] of [[a,p],[p,b]])for(let i=1;i<24;i++){
    const u=i/24,q=between(c,d,u)
    if(Math.min(wide(q,a),wide(q,b))<9)continue
    const land=Math.max(groundAt(q.x,q.z),groundAt(q.x+ox,q.z+oz),groundAt(q.x-ox,q.z-oz))
    places.push({first:c===a,u,least:land+CLEAR+4*wide(c,d)*(SAG+LOAD)*u*(1-u)})
  }
  // Each place is some way between the support and an end that keeps its height.
  for(const {first,u,least} of places)p.y=Math.max(p.y,first?(least-a.y*(1-u))/u:(least-b.y*u)/(1-u))
  return p
}
// The place where a tower can be lowest, on ground that is not too steep.
function towerBetween(a,b,from,to){
  let best=null,least=Infinity
  for(let t=from;t<=to+1e-6;t+=.02){
    const p=reachFor(a,b,t),foot=groundAt(p.x,p.z)
    const slope=Math.abs(groundAt(p.x+5,p.z)-groundAt(p.x-5,p.z))+Math.abs(groundAt(p.x,p.z+5)-groundAt(p.x,p.z-5))
    const cost=p.y-foot+slope*2.2
    if(cost<least){least=cost;best={...p,foot}}
  }
  return {...best,yaw:turned(a,b)}
}

function plan(){
  const [valley,middle,top]=STATIONS
  const points=[end(valley,-1),end(valley,1),null,end(middle,-1),end(middle,1),null,end(top,-1),end(top,1)]
  points[2]=towerBetween(points[1],points[3],.2,.84)
  points[5]=towerBetween(points[4],points[6],.2,.86)
  return points
}
// The supports of the ropes, from the valley to the summit: both ends of every
// station and the two towers, {x,y,z,yaw} in the middle of the line.
let supports=null
export function supportsOf(){return supports??=plan()}
// {x,y,z,foot,height,yaw} of the towers.
export const towersOf=()=>[2,5].map(i=>{const p=supportsOf()[i];return {...p,height:p.y-p.foot}})

const smoothed=list=>{
  const n=list.length,out=new Float64Array(n)
  for(let i=0;i<n;i++){
    const r=Math.min(ROUND,i,n-1-i)
    let sum=0
    for(let k=i-r;k<=i+r;k++)sum+=list[k]
    out[i]=sum/(2*r+1)
  }
  return out
}
function lay(side){
  const points=supportsOf().map(p=>({x:p.x+Math.cos(p.yaw)*side*TRACK,y:p.y,z:p.z-Math.sin(p.yaw)*side*TRACK}))
  const xs=[],ys=[],zs=[],give=[],spans=[]
  points.forEach((b,i)=>{
    if(!i)return
    const a=points[i-1],d=wide(a,b),level=Math.abs(a.y-b.y)<.01,n=Math.max(2,Math.round(Math.hypot(d,b.y-a.y))),from=xs.length
    for(let k=0;k<n;k++){
      const t=k/n,q=between(a,b,t),bend=4*t*(1-t)
      xs.push(q.x);zs.push(q.z)
      ys.push(q.y-(level?0:d*SAG*bend))
      give.push(level?0:d*LOAD*bend)
    }
    spans.push({from,to:xs.length,level,give:level?0:d*LOAD})
  })
  const last=points.at(-1)
  xs.push(last.x);ys.push(last.y);zs.push(last.z);give.push(0)
  const twice=a=>smoothed(smoothed(a)),x=twice(xs),y=twice(ys),z=twice(zs),n=x.length,s=new Float64Array(n)
  for(let i=1;i<n;i++)s[i]=s[i-1]+Math.hypot(x[i]-x[i-1],y[i]-give[i]-y[i-1]+give[i-1],z[i]-z[i-1])
  const track={side,x,y,z,give:Float64Array.from(give),s,count:n,length:s[n-1],spans,stops:null}
  // A cabin stops in the middle of a station.
  track.stops=[0,3,6].map(i=>(s[spans[i].from]+s[Math.min(n-1,spans[i].to)])*.5)
  return track
}
const tracks=new Map()
export function trackOf(side){
  if(!tracks.has(side))tracks.set(side,lay(side))
  return tracks.get(side)
}

// The entry of the table before `s`. Cabins keep the last one as `hint`.
export function entryAt({s:list,count},s,hint=0){
  let i=clamp(hint,0,count-2)
  while(i<count-2&&list[i+1]<=s)i++
  while(i>0&&list[i]>s)i--
  return i
}
// Where the wheels of a cabin are at `s`. Returns the entry that it lies behind.
export function along(track,s,out,hint=0){
  const i=entryAt(track,s,hint),{x,y,z,give,s:list}=track
  const t=clamp((s-list[i])/Math.max(1e-6,list[i+1]-list[i]),0,1),u=1-t
  out.set(x[i]*u+x[i+1]*t,(y[i]-give[i])*u+(y[i+1]-give[i+1])*t,z[i]*u+z[i+1]*t)
  return i
}
export function spanOf(track,i){
  const {spans}=track
  for(let k=0;k<spans.length;k++)if(i<spans[k].to)return k
  return spans.length-1
}
// The height of the rope at entry `i`, when a cabin hangs at entry `at` of the same span.
export function ropeAt(track,i,at=-1){
  if(at<0)return track.y[i]
  const span=track.spans[spanOf(track,at)]
  if(i<span.from||i>span.to)return track.y[i]
  const n=span.to-span.from,t=(i-span.from)/n,c=(at-span.from)/n
  return track.y[i]-4*span.give*Math.min(t*(1-c),c*(1-t))
}
// Direction of the line in the plane at entry `i`, as a yaw.
export function headingAt({x,z,count},i){
  const a=Math.max(0,i-2),b=Math.min(count-1,i+3)
  return Math.atan2(x[a]-x[b],z[a]-z[b])
}
// The entries at which the rope is drawn: close together over the saddles, wide apart
// where it hangs free.
export function knotsOf(track,k){
  const {from,to,level}=track.spans[k],last=Math.min(to,track.count-1),list=[]
  for(let i=from;i<last;){
    list.push(i)
    const near=Math.min(i-from,last-i)
    i+=level?4:near<9?2:Math.min(8,last-i)
  }
  list.push(last)
  return list
}
// The nearest place on both tracks: {side,i,d} for something at p, or null beyond r.
export function nearestRope(p,r){
  let best=null,least=r*r
  for(const side of [-1,1]){
    const track=trackOf(side),{x,y,z,count}=track
    for(let i=0;i<count;i++){
      const dx=x[i]-p.x,dy=y[i]-p.y,dz=z[i]-p.z,d=dx*dx+dy*dy+dz*dz
      if(d<least){least=d;best={side,i,d}}
    }
  }
  if(best)best.d=Math.sqrt(best.d)
  return best
}
export const pointAt=(track,i,out=vec())=>out.set(track.x[i],track.y[i],track.z[i])
