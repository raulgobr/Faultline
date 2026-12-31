import {PITCH} from '../common.js'
import {AREAS,LINKS,WORLD} from '../world.js'

// The plan of a district, without any parts: where its streets cross, which
// lots lie between them and what is left of the shore around them. Everything
// here is a rectangle {x0,x1,z0,z1} in world coordinates.
export const ROAD=7.5            // half the width of a street, from kerb to kerb
export const RIM=6               // what a lot without a street leaves of the shore
// The four sides of a place, and the four ways out of a junction. The order is
// that of the lamps in ground.js: west, south, east, north.
export const WAYS=[[-1,0],[0,1],[1,0],[0,-1]]
const key=(axis,line,n)=>axis+':'+line+':'+n

const nets=new Map()
// All streets of a land, also those of districts that are not built: a street
// along the border of two of them belongs to both plans.
export function netOf(land){
  let net=nets.get(land)
  if(net)return net
  const has=new Set(),links=LINKS.filter(l=>AREAS.some(a=>a.id===l.area&&a.land===land))
  for(const a of AREAS)if(a.land===land)
    for(const [axis,line,from,to] of a.streets)for(let n=from;n<to;n++)has.add(key(axis,line,n))
  // A link hangs on the last line of the lattice before the water or the wall.
  const linked=(axis,line,n,out)=>links.some(l=>l.to!=='slip'&&l.axis===axis&&l.line===line&&(out>0?l.low:l.high)===n*PITCH)
  const arms=(i,j)=>[
    has.has(key(1,j,i-1))||linked(1,j,i,-1),has.has(key(0,i,j))||linked(0,i,j,1),
    has.has(key(1,j,i))||linked(1,j,i,1),has.has(key(0,i,j-1))||linked(0,i,j,-1)]
  net={links,arms,street:(axis,line,n)=>has.has(key(axis,line,n))}
  nets.set(land,net)
  return net
}

// How a street ends: open at a bridge, in a bend, or where three or four ways
// meet. Only the last of these has stop lines, crossings and signals.
export const OPEN=0,BEND=1,JUNCTION=2
export const meeting=arms=>arms[0]+arms[1]+arms[2]+arms[3]>2?JUNCTION:BEND
const crosses=(arms,axis)=>axis?arms[1]||arms[3]:arms[0]||arms[2]

// A street of the plan in pieces from one crossing to the next, in metres.
export function stretches(net,[axis,line,from,to]){
  const list=[],at=n=>axis?net.arms(n,line):net.arms(line,n)
  let start=from
  for(let n=from+1;n<=to;n++){
    if(n<to&&!crosses(at(n),axis))continue
    list.push({axis,at:line*PITCH,low:start*PITCH,high:n*PITCH,ends:[meeting(at(start)),meeting(at(n))]})
    start=n
  }
  return list
}
// The same for a road that leads on to a bridge, a dam or a tunnel.
export function linkStretch(net,{axis,line,low,high}){
  const end=v=>v%PITCH?OPEN:meeting(axis?net.arms(v/PITCH,line):net.arms(line,v/PITCH))
  return {axis,at:line*PITCH,low,high,ends:[end(low),end(high)]}
}
// The land between the streets: rectangles inside the kerbs. Cells of the
// lattice without a street between them belong to one lot. Where a lot has no
// street on one side it reaches to the rim of the land. `street` tells that for
// the sides in the order of WAYS.
export function lotsOf(area){
  const {land,left,right,top,bottom}=area,{street}=netOf(land)
  const w=right-left,d=bottom-top,seen=new Uint8Array(w*d),lots=[]
  for(let start=0;start<w*d;start++){
    if(seen[start])continue
    const queue=[start],cells=[]
    let i0=Infinity,i1=-Infinity,j0=Infinity,j1=-Infinity
    seen[start]=1
    while(queue.length){
      const at=queue.pop(),i=at%w,j=Math.floor(at/w),x=left+i,z=top+j
      cells.push([x,z])
      i0=Math.min(i0,x);i1=Math.max(i1,x+1)
      j0=Math.min(j0,z);j1=Math.max(j1,z+1)
      const visit=(ii,jj,shut)=>{
        if(shut||ii<0||jj<0||ii>=w||jj>=d||seen[jj*w+ii])return
        seen[jj*w+ii]=1
        queue.push(jj*w+ii)
      }
      visit(i-1,j,street(0,x,z));visit(i+1,j,street(0,x+1,z))
      visit(i,j-1,street(1,z,x));visit(i,j+1,street(1,z+1,x))
    }
    const sides=[street(0,i0,j0),street(1,j1,i0),street(0,i1,j0),street(1,j0,i0)]
    lots.push({cells,street:sides,
      x0:sides[0]?i0*PITCH+ROAD:land.left+RIM,x1:sides[2]?i1*PITCH-ROAD:land.right-RIM,
      z0:sides[3]?j0*PITCH+ROAD:land.top+RIM,z1:sides[1]?j1*PITCH-ROAD:land.bottom-RIM})
  }
  return lots
}

// The part of the shore that a district paves. Neighbours meet at the far kerb
// of the street between them, which belongs to one of the two.
export function plotOf(area){
  const {land,top,bottom}=area,own=line=>area.streets.some(s=>s[0]===1&&s[1]===line)
  const others=AREAS.filter(a=>a!==area&&a.land===land)
  return {
    x0:land.left,x1:land.right,
    z0:others.some(a=>a.bottom===top)?top*PITCH+(own(top)?-ROAD:ROAD):land.top,
    z1:others.some(a=>a.top===bottom)?bottom*PITCH+(own(bottom)?ROAD:-ROAD):land.bottom
  }
}

// What lies between the outermost streets and the edge of the land. `side` is
// the way to the edge in the order of WAYS. `outer` is true where the world
// ends there and not only the land. The roads that lead out leave gaps.
export function stripsOf(area){
  const {land,left,right,top,bottom}=area,{street,links}=netOf(land),plot=plotOf(area)
  const strips=[],add=(side,x0,x1,z0,z1)=>strips.push({side,x0,x1,z0,z1,outer:ends(land,side)})
  const x0=left*PITCH-ROAD,x1=right*PITCH+ROAD,z0=top*PITCH-ROAD,z1=bottom*PITCH+ROAD
  const north=plot.z0===land.top&&street(1,top,left),south=plot.z1===land.bottom&&street(1,bottom,left)
  if(north)add(3,plot.x0,plot.x1,plot.z0,z0)
  if(south)add(1,plot.x0,plot.x1,z1,plot.z1)
  // Beside a lot without a street, as at the airfield, only its rim is left.
  const reach=line=>{let n=top;while(n<bottom&&street(0,line,n))n++;return n===bottom?south?z1:plot.z1:n*PITCH+ROAD}
  const from=north?z0:plot.z0
  add(0,plot.x0,x0,from,reach(left))
  add(2,x1,plot.x1,from,reach(right))
  for(const lot of lotsOf(area)){
    const low=lot.street[1]?lot.z1:land.bottom
    if(!lot.street[0])add(0,land.left,lot.x0,lot.z0,low)
    if(!lot.street[2])add(2,lot.x1,land.right,lot.z0,low)
    if(!lot.street[1])add(1,lot.x0,lot.x1,lot.z1,land.bottom)
  }
  return cut(links.filter(l=>l.area===area.id),strips).filter(s=>s.x1-s.x0>.5&&s.z1-s.z0>.5)
}
const ends=(land,side)=>side===0?land.left===WORLD.left:side===1?land.bottom===WORLD.bottom:
  side===2?land.right===WORLD.right:land.top===WORLD.top

// The links begin at the kerb of the last street, not in its middle.
export const linkRoom=l=>l.low%PITCH?{low:l.low,high:l.high-ROAD}:{low:l.low+ROAD,high:l.high}
// Take the roads out of the strips. What is left are at most four rectangles.
function cut(links,strips){
  for(const l of links){
    const {low,high}=linkRoom(l),a=l.line*PITCH-l.wide*.5,b=a+l.wide
    const [lo,hi,near,far]=l.axis?['z0','z1','x0','x1']:['x0','x1','z0','z1']
    strips=strips.flatMap(s=>s[far]<=low||s[near]>=high||s[lo]>=b||s[hi]<=a?[s]:[
      {...s,[far]:low},{...s,[near]:high},
      {...s,[near]:Math.max(s[near],low),[far]:Math.min(s[far],high),[hi]:a},
      {...s,[near]:Math.max(s[near],low),[far]:Math.min(s[far],high),[lo]:b}
    ].filter(o=>o.x1-o.x0>.01&&o.z1-o.z0>.01))
  }
  return strips
}

// The rim of the land in the plot of a district, without the openings for its
// roads. A run lies on side `side` at coordinate `at`, between `from` and `to`.
export function edgesOf(area){
  const {land}=area,{links}=netOf(land),plot=plotOf(area),runs=[]
  const add=(side,at,from,to)=>runs.push({side,at,from,to,outer:ends(land,side)})
  add(0,land.left,plot.z0,plot.z1)
  add(2,land.right,plot.z0,plot.z1)
  if(plot.z1===land.bottom)add(1,land.bottom,land.left,land.right)
  if(plot.z0===land.top)add(3,land.top,land.left,land.right)
  return links.filter(l=>l.area===area.id).reduce((list,l)=>list.flatMap(r=>{
    const a=l.line*PITCH-l.wide*.5,b=a+l.wide
    if(r.side%2===l.axis||r.at!==l.low&&r.at!==l.high||r.to<=a||r.from>=b)return [r]
    return [{...r,to:a},{...r,from:b}]
  }),runs)
}
