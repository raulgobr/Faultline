import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {GRAIN,GRID,STEP,TERRACES,biomeGrid,BIOME,groundGrid,heightAt} from '../../src/game/terrain.js'
import {pack} from '../../src/game/terrain-file.js'
import {ashore,boxAway} from './plan.mjs'
import {clearBeds,courses,placesOf} from './streams.mjs'
import {LANDS,NATURE} from '../../src/game/world.js'
import {summitAt} from '../../src/game/cableway-summit.js'
import {noise} from './noise.mjs'

// Makes src/game/terrain-trails.js: footpaths that find their own way over the
// ground. A walker takes the detour when the slope gets too steep, so the way up
// to the summit winds in hairpins. Streams get a level bed first, which changes some
// heights in terrain-data.js. Run it once after bake.mjs.
const at=id=>{const {x,z,r}=TERRACES.find(t=>t.id===id);return {x,z,r}}
const summit=at('summit'),shoulder=at('shoulder'),lookout=at('lookout'),crag=at('crag')
const WALKS=[
  [[56,-1596],[shoulder.x-2,shoulder.z+shoulder.r-4],[summit.x+18,summit.z+summit.r-3]],   // Highmoor, halfway, summit
  [[-138,-1440],[-262,-1330],[-420,-1186],[-560,-1240],[-702,-1100]],                       // along the lake to Pinewood
  [[-868,-1202],[lookout.x,lookout.z+lookout.r]],                                           // Pinewood, fire watch
  [[978,-1040],[crag.x-crag.r,crag.z]],                                                     // Goldfield, the old tower
  [[306,-1400],[448,-1352]],[[562,-1352],[702,-1420]],                                       // to both ends of the dam
  [[-868,-926],[-900,-640]],[[-262,-1330],[-292,-1146]]                                      // down to the shore, and to Fernhill
]
const {heights,wide,deep}=groundGrid(),kinds=biomeGrid(),{left,top}=GRID,n=wide*deep
const water=courses(),{count,most}=clearBeds(water),file=name=>fileURLToPath(new URL('../../src/game/'+name,import.meta.url))
const packed=pack(Int32Array.from(heights,v=>Math.round(v/GRAIN)),wide)
writeFileSync(file('terrain-data.js'),readFileSync(file('terrain-data.js'),'utf8').replace(/HEIGHTS='[^']*'/,()=>"HEIGHTS='"+packed+"'"))
console.log(count+' banks of streams lowered, by '+most.toFixed(1)+' m at most')
const MOVES=[]
for(let b=-3;b<=3;b++)for(let a=-3;a<=3;a++)if((a||b)&&gcd(Math.abs(a),Math.abs(b))===1)MOVES.push([a,b,Math.hypot(a,b)*STEP])
function gcd(a,b){return b?gcd(b,a%b):a}
const flats=LANDS.filter(a=>a.top<NATURE.bottom)
const cost=new Float32Array(n)
for(let j=0,i=0;j<deep;j++)for(let k=0;k<wide;k++,i++){
  const x=left+k*STEP,z=top+j*STEP,w=heights[i-(k>0)],e=heights[i+(k<wide-1)],a=heights[i-(j>0?wide:0)],b=heights[i+(j<deep-1?wide:0)]
  const steep=Math.hypot(e-w,b-a)/(2*STEP)
  // Across a slope a path has to be cut into it. Nobody walks through water or a village.
  // Soft and rough places, so that it never runs straight for long.
  cost[i]=Math.max(.4,1+.8*noise(x/75,z/75,6)+.35*noise(x/26,z/26,5))+2.2*steep*steep+(kinds[i]===BIOME.WATER||ashore(x,z)<3?400:0)+(flats.some(f=>boxAway(f,x,z)<4)?6:0)
}
const climb=g=>1+(g/.17)**2+(g>.42?60*(g-.42):0)+(g>.62?4000*(g-.62):0)
// The steepest stretch of the straight line between two points of the grid.
function steepest(k,j,a,b,far){
  const parts=2*Math.max(Math.abs(a),Math.abs(b))
  let last=heights[j*wide+k],most=0
  for(let t=1;t<=parts;t++){
    const u=k+a*t/parts,v=j+b*t/parts,x=Math.min(Math.floor(u),wide-2),z=Math.min(Math.floor(v),deep-2),f=u-x,g=v-z,i=z*wide+x
    const h=(heights[i]*(1-f)+heights[i+1]*f)*(1-g)+(heights[i+wide]*(1-f)+heights[i+wide+1]*f)*g
    most=Math.max(most,Math.abs(h-last))
    last=h
  }
  return most*parts/far
}
function walk(from,to){
  const start=cell(from),end=cell(to),best=new Float64Array(n).fill(Infinity),back=new Int32Array(n).fill(-1),heap=[[0,start]]
  best[start]=0
  const ex=end%wide,ez=(end-ex)/wide
  while(heap.length){
    const [,i]=pop(heap),k=i%wide,j=(i-k)/wide
    if(i===end)break
    if(back[i]<-1)continue
    for(const [a,b,far] of MOVES){
      const u=k+a,v=j+b
      if(u<1||v<1||u>=wide-1||v>=deep-1)continue
      const m=v*wide+u,g=steepest(k,j,a,b,far),c=best[i]+far*(.5*(cost[i]+cost[m]))*climb(g)
      if(c<best[m]){best[m]=c;back[m]=i;push(heap,[c+Math.hypot(u-ex,v-ez)*STEP,m])}
    }
  }
  const out=[]
  for(let i=end;i>=0;i=back[i])out.push([left+i%wide*STEP,top+Math.floor(i/wide)*STEP])
  return out.reverse()
}
const cell=([x,z])=>Math.round((z-top)/STEP)*wide+Math.round((x-left)/STEP)
function push(h,v){
  let i=h.push(v)-1
  while(i>0){const p=i-1>>1;if(h[p][0]<=v[0])break;h[i]=h[p];i=p}
  h[i]=v
}
function pop(h){
  const first=h[0],v=h.pop()
  if(!h.length)return first
  let i=0
  for(;;){
    let c=2*i+1
    if(c>=h.length)break
    if(c+1<h.length&&h[c+1][0]<h[c][0])c++
    if(h[c][0]>=v[0])break
    h[i]=h[c];i=c
  }
  h[i]=v
  return first
}
// Corners of the grid become bends, and points on a straight line go.
function smooth(line){
  for(let t=0;t<2;t++)line=[line[0],...line.slice(1).flatMap((b,i)=>{const a=line[i];return [[a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]]}),line.at(-1)]
  return thin(line).map(([x,z])=>[Math.round(x*2)/2,Math.round(z*2)/2])
}
function thin(line){
  const [a,b]=[line[0],line.at(-1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1
  let most=0,at=0
  line.forEach(([x,z],i)=>{const d=Math.abs((x-a[0])*dz-(z-a[1])*dx)/len;if(d>most){most=d;at=i}})
  return most<.6?[a,b]:[...thin(line.slice(0,at+1)),...thin(line.slice(at)).slice(1)]
}
// On the level top from the station to the observatory, the terrace of the inn, the
// cairn, the ramp of the gliders and the radar, in the frame of cableway-summit.js.
const TOP=[[[0,29],[0,16],[2,3],[3,-7]],[[0,14],[-7,8],[-13,6]],[[1,2],[-8,-9],[-12,-20],[-13,-27]],[[0,18],[12,20],[22,22]],[[2,0],[15,-3],[27,-9]]]
const onTop=TOP.map(line=>smooth(line.map(([x,z])=>{const p=summitAt(x,0,z);return [p.x,p.z]})))
// Nobody walks as straight as a grid: between its ends a path sways by a few metres.
const swayed=line=>line.map(([x,z],i)=>{const k=4*Math.min(1,i/6,(line.length-1-i)/6);return [x+k*noise(x/37,z/37,71),z+k*noise(x/37,z/37,72)]})
const trails=WALKS.map(stops=>smooth(stops.slice(1).flatMap((to,i)=>swayed(walk(stops[i],to)).slice(i?1:0))))
// A bend that cuts a corner would lead water over the side of its bed: every point
// between the ends slips to the lowest place some metres to the left or right.
function settled(line){
  return line.map((p,i)=>{
    const a=line[i-1],b=line[i+1]
    if(!a||!b)return p
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1
    let best=p,low=heightAt(...p)
    for(let d=-6;d<=6;d++){
      const x=Math.round((p[0]-dz/len*d)*2)/2,z=Math.round((p[1]+dx/len*d)*2)/2,h=heightAt(x,z)+.03*Math.abs(d)
      if(h<low){low=h;best=[x,z]}
    }
    return best
  })
}
const brooks=water.map(line=>settled(smooth(placesOf(line)))),text=lines=>lines.map(t=>'  '+JSON.stringify(t)).join(',\n')
for(const t of [...trails,...brooks]){
  let long=0
  for(let i=1;i<t.length;i++)long+=Math.hypot(t[i][0]-t[i-1][0],t[i][1]-t[i-1][1])
  console.log(t.length+' points,',Math.round(long)+' m from',t[0].join(' '),'to',t.at(-1).join(' '))
}
writeFileSync(file('terrain-trails.js'),`// Written by tools/terrain/trails.mjs. Do not edit: change the tool and run it again.
// Footpaths over the hills, each a line of [x,z]. They are about two metres wide.
export const LINE_SEEN=14            // metres to the side within which the picture knows the way to a line
export const TRAILS=[
${text([...trails,...onTop])}
]
// Streams of the mountains, each from its spring to the water below.
export const STREAMS=[
${text(brooks)}
]
`)
