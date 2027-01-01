import {MAT as M,ID,part,rot,vec} from './common.js'
import {bounds,boxed} from './bake.js'
import {groundAt} from './world.js'

// The ways to Stillwater Dam, laid over the ground: a gravel road from the farms to
// the power house, and a footpath over a bridge and up the western hill to the crest.
const ROAD={wide:4.4,points:[[497,-1018.6],[493,-1050],[495,-1096],[503,-1140],[511,-1188],[519,-1236],[529,-1262],[532,-1273]]}
const TRACK={points:[[522,-1250],[515,-1260],[500,-1261],[482,-1259],[463,-1261],[448,-1262],[437,-1270],[428,-1283],[431,-1297],[441,-1308],[446,-1320],[449,-1331],[451,-1335.5]]}
export const BRIDGE={x:508,z:-1260.6,long:17,wide:2.2}
const EVERY=1.25
const LANE=1.5                          // metres from the middle of the road to the tracks of the wheels

// Points at even distances along a smooth line through the given ones.
function smoothLine(points){
  const out=[],p=i=>points[Math.max(0,Math.min(points.length-1,i))]
  for(let i=0;i<points.length-1;i++){
    const [a,b,c,d]=[p(i-1),p(i),p(i+1),p(i+2)],n=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/EVERY))
    for(let k=0;k<n+(i===points.length-2?1:0);k++){
      const t=k/n,at=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)
      out.push([at(0),at(1)])
    }
  }
  return out
}
// The same ways as lines of [x,z] for the ground, which draws the footpath like all its
// others, and for the plants, which keep off both.
const beside=(line,off)=>line.map(([x,z],i)=>{
  const [ax,az]=line[Math.max(0,i-1)],[bx,bz]=line[Math.min(line.length-1,i+1)],l=Math.hypot(bx-ax,bz-az)||1
  return [x-(bz-az)/l*off,z+(bx-ax)/l*off]
})
const thin=way=>smoothLine(way.points).filter((_,i,all)=>i%3===0||i===all.length-1)
export const FOOTPATH=thin(TRACK)
export const WAYS=[FOOTPATH,...[-LANE,0,LANE].map(off=>beside(thin(ROAD),off))]

function strip({wide,points}){
  const line=smoothLine(points),across=Math.max(2,Math.round(wide/1.1)),rows=[],out=[]
  line.forEach(([x,z],i)=>{
    const [ax,az]=line[Math.max(0,i-1)],[bx,bz]=line[Math.min(line.length-1,i+1)],l=Math.hypot(bx-ax,bz-az)||1
    // The edge is not cut with a ruler, nor with pinking shears: it swings slowly.
    const w=wide*(.5+.04*Math.sin(i*.41)+.03*Math.sin(i*.73+2)),nx=-(bz-az)/l,nz=(bx-ax)/l
    rows.push(Array.from({length:across+1},(_,k)=>{
      const u=(k/across*2-1)*w,px=x+nx*u,pz=z+nz*u
      return vec(px,groundAt(px,pz)+.07-.05*Math.abs(k/across*2-1),pz)
    }))
  })
  const n=vec(),u=vec(),v=vec()
  const push=(a,b,c)=>{
    n.crossVectors(u.subVectors(b,a),v.subVectors(c,a)).normalize()
    for(const p of [a,b,c])out.push(p.x,p.y,p.z,n.x,n.y,n.z,0,0)
  }
  for(let i=1;i<rows.length;i++)for(let k=0;k<across;k++){
    const a=rows[i-1][k],b=rows[i-1][k+1],c=rows[i][k+1],d=rows[i][k]
    push(a,b,c)
    push(a,c,d)
  }
  return out
}
const made=new Map()
function build(name,way){
  if(made.has(name))return made.get(name)
  const mesh=strip(way),box=bounds(mesh)
  made.set(name,{...box,mesh:boxed(mesh,box)})
  return made.get(name)
}
export function pathShapes(){
  return {rsRoad:build('rsRoad',ROAD).mesh}
}
const laid=(name,way,color)=>{
  const {p,s}=build(name,way)
  return part(p.x,p.y,p.z,s.x,s.y,s.z,color,M.CONCRETE,ID,name,292)
}
export const paths=()=>[laid('rsRoad',ROAD,0x9c9384)]

// Two trunks over the brook with planks on them.
export function footbridge(){
  const {x,z,long,wide}=BRIDGE,y=Math.max(groundAt(x-long/2,z),groundAt(x+long/2,z))+.35,parts=[]
  for(const s of [-1,1])parts.push(part(0,-.28,s*wide*.34,long,.44,.44,0x6a5036,M.WOOD,rot(0,0,0)))
  for(let i=0;i<34;i++)parts.push(part((i-16.5)*long/34,.02,0,long/34*.92,.1,wide,i%3?0x8f7553:0x7d6546,M.WOOD))
  for(const s of [-1,1]){
    for(let i=0;i<=6;i++)parts.push(part((i-3)*long/6.2,.6,s*wide*.47,.12,1.2,.12,0x6a5036,M.WOOD))
    parts.push(part(0,1.14,s*wide*.47,long,.1,.14,0x7d6546,M.WOOD))
  }
  return {name:'Brook bridge',category:'structure',role:'footbridge',area:'reservoir',x,y,z,yaw:0,members:[
    {id:'span',parts,hulls:[{p:vec(0,-.1,0),s:vec(long,.36,wide),q:ID}],mass:7,hp:60,brittle:true}]}
}
