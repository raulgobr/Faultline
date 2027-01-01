import {DEEP,NATURE,RESERVOIR,TERRACES,ashore,basin,fieldAway,flatAway,inField,lakeAway} from './plan.mjs'
import {fbm,mix,noise,ramp,smooth} from './noise.mjs'
import {BIOME,TREE_LINE} from '../../src/game/terrain.js'

// The last word on every height: places that were promised a certain height,
// water, and the edges of everything flat.
const TERRACE_REACH={summit:150,shoulder:130,lookout:110,crag:62}
// Smooth swellings that bring the ground to the height of each terrace.
function lifts(sheet){
  const at=TERRACES.map(t=>({...t,R:TERRACE_REACH[t.id]??110})),n=at.length
  const bell=(t,x,z)=>Math.exp(-((x-t.x)**2+(z-t.z)**2)/(t.R*t.R))
  const m=at.map(a=>[...at.map(b=>bell(b,a.x,a.z)),a.y-sheet.at(a.x,a.z)])
  for(let i=0;i<n;i++)for(let r=0;r<n;r++)if(r!==i){
    const f=m[r][i]/m[i][i]
    for(let c=i;c<=n;c++)m[r][c]-=f*m[i][c]
  }
  const size=m.map((row,i)=>row[n]/row[i])
  return (x,z)=>at.reduce((sum,t,i)=>sum+size[i]*bell(t,x,z),0)
}
const STEP=5
export function finish(sheet){
  const lift=lifts(sheet),{h}=sheet
  sheet.each((x,z,i)=>{h[i]=ground(x,z,h[i],lift)})
  return biomes(sheet)
}
// The land behind the grid has its beaches and its colours, but no villages.
export function finishFar(far){
  const {h}=far
  far.each((x,z,i)=>{
    const s=ashore(x,z)
    h[i]=s<0?Math.max(DEEP,-4.4+s*.05):Math.max(.6,h[i]*smooth(s/260)+Math.min(s*.02,3))
  })
}
// The tunnel behind Fernhill lies in a cutting with a hill on both sides.
const BORE={x:56,half:14.5,from:-1140,to:-1206}
function ground(x,z,y,lift){
  const {place,road,any}=flatAway(x,z),s=ashore(x,z)
  if(any===0){
    // Under a slab. Right behind its edge the ground is as high as outside.
    const near=[[STEP,0],[-STEP,0],[0,STEP],[0,-STEP],[STEP,STEP],[-STEP,STEP],[STEP,-STEP],[-STEP,-STEP]].filter(([a,b])=>flatAway(x+a,z+b).any>0)
    if(road===0&&place>0&&s<0)return bed(s)
    if(!near.length)return -.6
    return near.some(([a,b])=>ashore(x+a*1.2,z+b*1.2)<0)?bed(Math.min(...near.map(([a,b])=>ashore(x+a*1.2,z+b*1.2)))):-.05
  }
  if(s<0)return bed(s)
  y=basin(y+lift(x,z)*ramp(0,60,Math.min(any,s))*ramp(-12,34,fieldAway(x,z)),x,z)
  // A beach, then the bank. At the lake steep slopes come closer.
  const shore=lakeAway(x,z)<s+1?34:70
  y=Math.min(s*.16,1.4)+Math.max(y,0)*smooth(s/shore)
  for(const {x:tx,z:tz,r,y:level} of TERRACES){
    const d=Math.hypot(x-tx,z-tz)
    if(d<r*2.6+15)y=level+(y-level)*smooth((d-r-15)/(r*1.6))
  }
  if(Math.abs(x-BORE.x)<BORE.half&&z<BORE.from+1&&z>BORE.to)return -.05
  // Level beside a road and a village, then it may rise.
  return Math.max(.02,y*smooth((road-3)/26)*smooth((place-3)/30))
}
const bed=s=>Math.max(DEEP,-.6+s*.42)

// Slopes look gentler on a coarse grid.
export function biomes(sheet,gentler=1){
  const {h,wide,deep,cell,n}=sheet,kind=new Uint8Array(n)
  sheet.each((x,z,i)=>{
    const k=i%wide,j=(i-k)/wide,w=h[i-(k>0)],e=h[i+(k<wide-1)],a=h[i-(j>0?wide:0)],b=h[i+(j<deep-1?wide:0)]
    const slope=Math.hypot(e-w,b-a)/(2*cell)*gentler,y=h[i]
    kind[i]=biome(x,z,y,slope,((w+e+a+b)*.25-y)*5/cell)
  })
  return kind
}
function biome(x,z,y,slope,hollow){
  if(y<-3.6)return BIOME.WATER
  const s=ashore(x,z)
  if(y<.55&&s<26)return BIOME.BEACH
  if(s<16&&y<1.6&&noise(x/22,z/22,73)>-.1)return BIOME.BEACH
  const cold=y+34*fbm(x/80,z/80,3,61)+hollow*9+z*-.004
  if(cold>258&&slope<1.05+.0035*Math.max(0,y-300))return BIOME.SNOW
  if(slope>.88+.12*noise(x/30,z/30,62)||y>TREE_LINE+52+30*fbm(x/70,z/70,2,63))return BIOME.ROCK
  if(inField(x,z)&&slope<.2)return BIOME.CROP
  const line=TREE_LINE-6+26*fbm(x/110,z/110,3,64)-26*Math.max(0,slope-.6)
  return y<line&&fbm(x/150,z/150,3,53)+.25*fbm(x/45,z/45,2,54)>-.15?BIOME.WOOD:BIOME.MEADOW
}
export {NATURE,RESERVOIR,mix}
