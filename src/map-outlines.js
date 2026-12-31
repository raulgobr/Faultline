import {MAT as M} from './game/common.js'
import {CENTRAL,NORTH,landAt} from './game/world.js'

// What the builders of the districts have put on the new shores, seen from
// above. An outline is {x,z,w,d,size,top,tint} with its middle, the box around
// it and its smaller side, plus `r` for something round or `points` for
// something turned. Without either it is a box along the lattice.
const SMALL=2.5           // square metres, less than that is not on the map
const THIN=.3
const LOW=.2              // the pavement. Below it are streets and their paint
const MEMBER=14           // outlines of one member of a structure, the largest

const round=new Set(['drum','barrel','cylinder','rod','ball','orb','cone','dome','sphere','ring','tube'])
const level={x:0,y:0,z:0,w:1}
function outline({p,s,q=level,shape}){
  const {x,y,z,w}=q
  // Half of each edge of the box, as it lies in the plane.
  const edges=[
    [(1-2*(y*y+z*z))*s.x*.5,2*(x*z-w*y)*s.x*.5],
    [2*(x*y-w*z)*s.y*.5,2*(y*z+w*x)*s.y*.5],
    [2*(x*z+w*y)*s.z*.5,(1-2*(x*x+y*y))*s.z*.5]
  ]
  const upright=Math.abs(edges[1][0])+Math.abs(edges[1][1])<.05*s.y+.02
  const wide=2*edges.reduce((sum,e)=>sum+Math.abs(e[0]),0),deep=2*edges.reduce((sum,e)=>sum+Math.abs(e[1]),0)
  const top=p.y+Math.abs(2*(x*y+w*z))*s.x*.5+Math.abs(1-2*(x*x+z*z))*s.y*.5+Math.abs(2*(y*z-w*x))*s.z*.5
  const a={x:p.x,z:p.z,w:wide,d:deep,size:Math.min(wide,deep),top}
  if(upright&&round.has(shape)&&Math.abs(s.x-s.z)<.2*s.x)return Object.assign(a,{r:s.x*.5,w:s.x,d:s.z,size:s.x})
  if(edges.every(e=>Math.abs(e[0])<.05||Math.abs(e[1])<.05))return a
  // The shadow of a box is a hexagon: walk along its edges in order of their
  // direction, there and back.
  const turned=edges.map(([u,v])=>v<0||v===0&&u<0?[-u,-v]:[u,v]).sort((i,j)=>Math.atan2(i[1],i[0])-Math.atan2(j[1],j[0]))
  let u=p.x,v=p.z
  for(const e of turned){u-=e[0];v-=e[1]}
  const points=[]
  for(const sign of [2,-2])for(const e of turned){
    points.push(u,v)
    u+=sign*e[0];v+=sign*e[1]
  }
  return Object.assign(a,{points,size:Math.min(...turned.map(e=>2*Math.hypot(...e)).sort((i,j)=>j-i).slice(0,2))})
}

export function fill(c,a){
  c.fillStyle=a.tint
  if(a.r)c.beginPath(),c.arc(a.x,a.z,a.r,0,Math.PI*2),c.fill()
  else if(a.points){
    const {points}=a
    c.beginPath()
    c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.closePath()
    c.fill()
  }else c.fillRect(a.x-a.w*.5,a.z-a.d*.5,a.w,a.d)
}

// The colour of a thing, taken back into the blue of the map.
const tones=new Map()
export function tone(color,share){
  const key=color*16+Math.round(share*15)
  let text=tones.get(key)
  if(text)return text
  const mix=(value,base)=>Math.round(base+(value-base)*share)
  text='rgb('+mix(color>>16&255,38)+' '+mix(color>>8&255,60)+' '+mix(color&255,76)+')'
  tones.set(key,text)
  return text
}
const surfaces={[M.ROAD]:'#20303d',[M.PAVING]:'#3a5061',[M.CONCRETE]:'#425868',[M.GRASS]:'#265c4d',[M.WOOD]:'#5b5548',[M.GLASS]:'#1d4f66',
  [M.WATER]:'#123a50'}
const tintOf=(a,share)=>surfaces[a.mat]??tone(a.color,a.mat===M.MARK?.62:share)

// What the map needs of the parts of a city takes a while to work out, so it is
// done land by land and bit by bit, see settle().
const onNewShore=p=>Math.abs(p.x)>CENTRAL.right+60||p.z>CENTRAL.bottom+60||p.z<NORTH.top
export function sortParts(city,plots){
  for(const a of city.fixed??[]){
    if(a.sector!==undefined||a.mat===M.FAR||a.mat===M.WATER||a.s.x*a.s.z<SMALL&&a.s.y*Math.max(a.s.x,a.s.z)<SMALL||!onNewShore(a.p))continue
    plots.get(landAt(a.p.x,a.p.z))?.raw.push(a)
  }
  // Containers, boats on trestles, sheds: loose things as large as a car.
  for(const a of city.props??[])
    if(a.kind!=='tree'&&a.s.x*a.s.z>=LARGE&&onNewShore(a.p))plots.get(landAt(a.p.x,a.p.z))?.raw.push(a)
}
// Cranes, tanks, chimneys, tracks: `list` are the live ones, `defs` as built.
export function sortSteel(defs,list,plots){
  const live=new Map()
  for(const s of list)live.set(s.def??s,s)
  for(const def of new Set([...defs,...live.keys()]))
    if(def.members)plots.get(landAt(def.x,def.z))?.raw.push({def,live:live.get(def)})
}

const LARGE=5
const upwards=(a,b)=>a.top-b.top
function ground(plot,a){
  const o=outline(a)
  if(o.top<LOW||o.w*o.d<SMALL||o.size<THIN)return
  o.tint=tintOf(a,.5)
  plot.ground.push(o)
}
function goods(plot,a){
  let largest=a.parts?.[0]
  for(const b of a.parts??[])if(b.s.x*b.s.y*b.s.z>largest.s.x*largest.s.y*largest.s.z)largest=b
  const o=outline(a)
  o.tint=tone(largest?.color??0x8899a0,.6)
  plot.goods.push(o)
}
// The members lie in the frame of the structure. One that has fallen leaves the map.
function steel(plot,{def,live}){
  const {x,z,yaw=0}=def,cos=Math.cos(yaw),sin=Math.sin(yaw),outlines=[]
  for(const [n,m] of def.members.entries()){
    const own=[]
    for(const a of m.parts??[]){
      // Struts are too thin to be seen, however they lie.
      const {x:w,y:h,z:d}=a.s,most=Math.max(w,h,d),least=Math.min(w,h,d),middle=w+h+d-most-least
      if(middle<THIN||most*middle<1)continue
      const o=outline(a)
      if(o.size<THIN||o.w*o.d<.8)continue
      o.member=n
      o.tint=tone(a.color,.72)
      own.push(o)
    }
    own.sort((a,b)=>b.w*b.d-a.w*a.d)
    outlines.push(...own.slice(0,MEMBER))
  }
  for(const o of outlines)turn(o,x,z,cos,sin)
  plot.steel.push({def,live,outlines:outlines.sort(upwards)})
}
// Works on the parts of a land until `ends` on the clock. True when all is done.
export function settle(plot,ends=Infinity){
  const {raw}=plot
  if(!raw.length)return true
  for(let n=1;raw.length;n++){
    const a=raw.pop()
    a.def?steel(plot,a):a.kind?goods(plot,a):ground(plot,a)
    if((a.def||n%24===0)&&performance.now()>=ends&&raw.length)return false
  }
  plot.ground.sort(upwards)
  return true
}
export const stands=(s,n)=>{
  const m=s?.members?.[n]
  return !m||m.alive!==false&&m.standing!==false&&!m.broken&&!m.fallen
}
// From the frame of a structure into the world: yaw turns +Z towards +X.
function turn(o,x,z,cos,sin){
  const move=(u,v)=>[x+u*cos+v*sin,z-u*sin+v*cos]
  const w=o.w*.5,d=o.d*.5,points=o.points??(o.r?null:[o.x-w,o.z-d,o.x+w,o.z-d,o.x+w,o.z+d,o.x-w,o.z+d]);
  [o.x,o.z]=move(o.x,o.z)
  if(!points)return
  if(Math.abs(sin)<.001&&cos>0&&!o.points)return
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(let i=0;i<points.length;i+=2){
    const [u,v]=move(points[i],points[i+1])
    points[i]=u;points[i+1]=v
    x0=Math.min(x0,u);x1=Math.max(x1,u);z0=Math.min(z0,v);z1=Math.max(z1,v)
  }
  Object.assign(o,{points,x:(x0+x1)*.5,z:(z0+z1)*.5,w:x1-x0,d:z1-z0})
}
