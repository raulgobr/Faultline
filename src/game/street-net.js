import {PITCH,SIDE} from './common.js'
import {AREAS,CENTRAL,NORTH,mainGrid,northGrid} from './world.js'

// Every street of the world on its one lattice: line i runs at i*PITCH, along z
// (axis 0) or along x (axis 1), and a stretch goes from one lattice point to the
// next. Which streets there are never changes during a run, so everybody may ask
// here at any time. What stands or lies on them is in street-graph.js.
const SIZE=64,HALF=32
const inside=i=>i>=-HALF&&i<HALF
const slot=(axis,line,n)=>((axis*SIZE+line+HALF)*SIZE)+n+HALF
export const NONE=0,STREET=1,DECK=2,DAM=3,GATE=4,FIELD_WAY=5

// The roads out of the city end in tunnels at the outer edge of the world, west
// and east in line with the side bridges, north behind Fernhill.
export const OUTER={side:812,north:-1146}
// The bridges: the axis and the line of the road, and the side of the island
// to which it leads.
export const crossings=[{k:0,axis:0,line:1,dir:-1},{k:1,axis:1,line:1,dir:-1},{k:2,axis:0,line:1,dir:1},{k:3,axis:1,line:-1,dir:1}]

const kinds=new Uint8Array(2*SIZE*SIZE),owners=new Uint8Array(2*SIZE*SIZE)
// The dams from this `k` on are roads like any other: long ones through the open
// country, short ones over a seam. Whoever has business there may stop on them.
const COUNTRY=7
const stops=new Uint8Array(2*SIZE*SIZE)
// {axis,line,from,to} on the lattice, {low,high} in metres, `k` of its bridge or
// dam and `area`, the index of its district in AREAS, or -1.
export const stretches=[]
function lay(axis,line,from,to,kind,{k=-1,area=-1,low=from*PITCH,high=to*PITCH}={}){
  if(kinds[slot(axis,line,from)])return
  for(let n=from;n<to;n++){
    kinds[slot(axis,line,n)]=kind
    owners[slot(axis,line,n)]=area+1
    stops[slot(axis,line,n)]=Number(kind===STREET||kind===FIELD_WAY||kind===DAM&&k>=COUNTRY)
  }
  stretches.push({axis,line,from,to,low,high,kind,k,area})
}
for(const g of [mainGrid,northGrid]){
  for(let i=g.top;i<=g.bottom;i++)for(let n=g.left;n<g.right;n++)lay(1,i,n,n+1,STREET)
  for(let i=g.left;i<=g.right;i++)for(let n=g.top;n<g.bottom;n++)lay(0,i,n,n+1,STREET)
}
AREAS.forEach(({streets},area)=>{
  for(const [axis,line,from,to] of streets)for(let n=from;n<to;n++)lay(axis,line,n,n+1,STREET,{area})
})
for(const {k,axis,line,dir} of crossings)lay(axis,line,dir<0?-9:SIDE,dir<0?-SIDE:9,DECK,{k})
lay(0,1,-16,-13,DAM,{k:4})
lay(1,9,-9,-5,DAM,{k:5})
lay(1,9,5,9,DAM,{k:6})
// Roads through the open country and over the channel to the new town. Where two
// flat pieces of the shore touch, a street goes on over the seam. They lie in the
// net block by block, so that a search knows how far along them somebody has to go.
const country=[[0,3,-24,-20],[1,-18,-13,-5],[1,-18,7,11],[0,-14,-17,-9],[0,14,-16,-9],[0,15,-25,-21],[1,-3,14,17],[1,3,14,17],
  [0,-14,9,11],[0,14,9,11],[1,11,-6,-5],[1,11,5,6],[0,-18,14,15],[0,18,14,15]]
country.forEach(([axis,line,from,to],i)=>{for(let n=from;n<to;n++)lay(axis,line,n,n+1,DAM,{k:COUNTRY+i})})
// Where police, fire engines and ambulances drive on the airfield: along taxiway A
// from one side of the ring road to the other, over the cross ways C2 and C5, on both
// runways and straight over the grass between them, see airfield-plan.js. The crews
// from the old terminal come over the end of its apron. The traffic of the city does
// not get there, and no pavement runs beside these, so roadAt() does not count them.
const airfield=AREAS.findIndex(a=>a.id==='airfield')
for(const [axis,line,from,to] of [[1,17,-18,18],[0,-10,17,24],[0,0,17,24],[0,10,17,24],[1,19,-16,16],[1,24,-16,16],[0,-5,11,17]])
  for(let n=from;n<to;n++)lay(axis,line,n,n+1,FIELD_WAY,{area:airfield})
lay(1,1,-15,-14,GATE,{low:-OUTER.side})
lay(1,-1,14,15,GATE,{high:OUTER.side})
lay(0,1,-21,-20,GATE,{low:OUTER.north})

// Is there a street on this line between the lattice points n and n+1? Bridges,
// dams and the roads to the tunnels count as well, see kindAt().
export const kindAt=(axis,line,n)=>inside(line)&&inside(n)?kinds[slot(axis,line,n)]:NONE
export const roadAt=(axis,line,n)=>{
  const kind=kindAt(axis,line,n)
  return kind!==NONE&&kind!==FIELD_WAY
}
// The district that a stretch belongs to, or -1 on the island, on Northbank and
// between the shores.
export const areaOf=(axis,line,n)=>inside(line)&&inside(n)?owners[slot(axis,line,n)]-1:-1

// Where does a street of the other axis meet line `line` at lattice point n?
const meets=(axis,line,n)=>roadAt(1-axis,n,line)||roadAt(1-axis,n,line-1)
// The next junction, or the end of the street, from every stretch both ways.
// Lattice points that no other street touches do not count.
const onward=new Int8Array(2*SIZE*SIZE),back=new Int8Array(2*SIZE*SIZE)
for(let axis=0;axis<2;axis++)for(let line=-HALF;line<HALF;line++)for(let n=-HALF;n<HALF;n++){
  if(!roadAt(axis,line,n))continue
  let up=n+1,down=n
  while(!meets(axis,line,up)&&roadAt(axis,line,up))up++
  while(!meets(axis,line,down)&&roadAt(axis,line,down-1))down--
  onward[slot(axis,line,n)]=up
  back[slot(axis,line,n)]=down
}
// Lattice point of the junction that comes next for somebody at `at` metres on
// this line who drives up (sign 1) or down it.
export function nextNode(axis,line,at,sign){
  const n=sign>0?Math.floor(at/PITCH):Math.ceil(at/PITCH)-1
  if(!roadAt(axis,line,n))return sign>0?n+1:n
  return (sign>0?onward:back)[slot(axis,line,n)]
}

// The bridge that begins or ends with this stretch, or -1. Decks are the only
// streets that a run can lose.
const decks=new Int8Array(2*SIZE*SIZE).fill(-1)
for(const {axis,line,from,to,kind,k} of stretches)if(kind===DECK)for(let n=from;n<to;n++)decks[slot(axis,line,n)]=k
export const deckAhead=(axis,line,n)=>inside(line)&&inside(n)?decks[slot(axis,line,n)]:-1

// Where the drivers of a city go: a table of the streets that it has, without
// those that lead nowhere. So nobody ever comes to an end. That leaves out the
// roads to the tunnels as well, on which only new cars come in.
export function civilNet({expanded,bridges=[],areas=[]}){
  const net=new Uint8Array(2*SIZE*SIZE),count=new Map()
  const has=({kind,k,area,axis,line,from})=>{
    if(area>=0)return areas.includes(AREAS[area])
    if(kind===DECK)return expanded&&(k===0||areas.length>0)&&bridges.some(b=>b.k===k)
    if(kind===DAM)return areas.length>0
    return kind===STREET&&(expanded||(axis?line:from)>=mainGrid.top)
  }
  const ends=({axis,line,low,high})=>[low,high].map(at=>axis?at*4096+line*PITCH:line*PITCH*4096+at)
  let list=stretches.filter(has)
  for(const s of list)for(const p of ends(s))count.set(p,(count.get(p)??0)+1)
  for(let size=-1;size!==list.length;){
    size=list.length
    list=list.filter(s=>{
      const points=ends(s)
      if(points.every(p=>count.get(p)>1))return true
      for(const p of points)count.set(p,count.get(p)-1)
      return false
    })
  }
  for(const {axis,line,from,to} of list)for(let n=from;n<to;n++)net[slot(axis,line,n)]=1
  return net
}
export const isOpen=(net,axis,line,n)=>inside(line)&&inside(n)&&net[slot(axis,line,n)]===1

// --- districts ------------------------------------------------------------------

// The districts of one shore are neighbours and share the streets between them.
const shores=new Map([[CENTRAL,mainGrid],[NORTH,northGrid]])
for(const {land,left,right,top,bottom} of AREAS){
  const s=shores.get(land)??shores.set(land,{land,left,right,top,bottom}).get(land)
  s.left=Math.min(s.left,left)
  s.right=Math.max(s.right,right)
  s.top=Math.min(s.top,top)
  s.bottom=Math.max(s.bottom,bottom)
}
const beyond=({left,right,top,bottom},x,z)=>
  Math.max(left*PITCH-x,0,x-right*PITCH)**2+Math.max(top*PITCH-z,0,z-bottom*PITCH)**2
function nearest(x,z,built,lines){
  let best=mainGrid,least=beyond(mainGrid,x,z)
  if(!least)return best
  const north=beyond(northGrid,x,z)
  if(north<least){least=north;best=northGrid}
  for(let i=0;i<built.length&&least;i++){
    const away=beyond(built[i],x,z)
    if(away<least){least=away;best=lines?shores.get(built[i].land):built[i]}
  }
  return best
}
// The outer lines of the district around a point, {left,right,top,bottom} on the
// lattice: mainGrid, northGrid or an entry of AREAS. Over the water it is the
// nearest one. `built` leaves out the districts that a city does not have.
export const gridAt=(x,z,built=AREAS)=>nearest(x,z,built,false)
// The same for the whole shore, with its `land` unless it is one of the old two.
export const shoreAt=(x,z,built=AREAS)=>nearest(x,z,built,true)

// The streets of a city, each in one piece: {axis,line,from,to,low,high}. No
// bridges, no old dams and not the roads to the tunnels, on which nobody stops. A
// road through the country is a piece of its own. `first` and `last` tell how far
// one can drive on straight ahead, over the neighbours of this piece.
const pieces=new Map()
function runsOf(built){
  let mask=0
  for(const a of built)mask|=1<<AREAS.indexOf(a)
  let runs=pieces.get(mask)
  if(runs)return runs
  pieces.set(mask,runs=[[],[]])
  const here=(axis,line,n)=>inside(line)&&inside(n)&&stops[slot(axis,line,n)]&&(kindAt(axis,line,n)===DAM?mask>0:
    areaOf(axis,line,n)<0||mask>>areaOf(axis,line,n)&1)
  for(let axis=0;axis<2;axis++)for(let line=-HALF;line<HALF;line++)for(let n=-HALF;n<HALF;n++){
    if(!here(axis,line,n))continue
    const from=n,kind=kindAt(axis,line,n)
    while(here(axis,line,n)&&kindAt(axis,line,n)===kind)n++
    let first=from,last=n
    while(here(axis,line,first-1))first--
    while(here(axis,line,last))last++
    runs[axis].push({axis,line,from,to:n,low:from*PITCH,high:n*PITCH,first,last})
    n--
  }
  return runs
}
// Is this place on a road where somebody with a siren may stop and turn?
export const stopsAt=(x,z)=>[0,1].some(axis=>{
  const side=axis?z:x,line=Math.round(side/PITCH),n=Math.floor((axis?x:z)/PITCH)
  return Math.abs(side-line*PITCH)<=7&&inside(line)&&inside(n)&&!!stops[slot(axis,line,n)]
})
// The street along this axis that comes nearest to a place.
export function streetNear(axis,x,z,built=AREAS){
  const at=axis?x:z,side=axis?z:x
  let best=null,least=Infinity
  for(const run of runsOf(built)[axis]){
    const away=(side-run.line*PITCH)**2+Math.max(run.low-at,0,at-run.high)**2
    if(away<=least){least=away;best=run}
  }
  return best
}

// --- numbers for the tables of the traffic -----------------------------------------

// North-south streets at the same x share one number, and so do east-west ones
// at the same z. The island comes first, followed by Northbank.
export const streetCount=SIDE*2+1
const numbers=new Int16Array(2*SIZE).fill(-1),lines=[]
const number=(axis,line)=>{
  if(numbers[axis*SIZE+line+HALF]<0)numbers[axis*SIZE+line+HALF]=lines.push(line)-1
}
for(let axis=0;axis<2;axis++)for(let i=-SIDE;i<=SIDE;i++)number(axis,i)
for(let i=northGrid.top;i<=northGrid.bottom;i++)number(1,i)
for(const {axis,line} of stretches)number(axis,line)
export const streetsTotal=lines.length
// The number of a street, -1 where there is none, and its line on the lattice.
export const streetAt=(axis,line)=>inside(line)?numbers[axis*SIZE+line+HALF]:-1
export const lineOf=street=>lines[street]
// The street under a place, or -1 beside all of them, as in a yard.
export function streetUnder(axis,x,z){
  const line=Math.round((axis?z:x)/PITCH)
  return roadAt(axis,line,Math.floor((axis?x:z)/PITCH))?streetAt(axis,line):-1
}

const joints=new Int16Array(SIZE*SIZE).fill(-1)
let count=(streetCount*2+northGrid.bottom-northGrid.top+1)*streetCount
for(let i=-HALF;i<HALF;i++)for(let j=-HALF;j<HALF;j++){
  const a=streetAt(0,i),b=streetAt(1,j)
  if(a<0||b<0)continue
  if(a<streetCount&&b<streetCount*2+northGrid.bottom-northGrid.top+1)joints[(i+HALF)*SIZE+j+HALF]=b*streetCount+a
  else if(meets(0,i,j)&&meets(1,j,i))joints[(i+HALF)*SIZE+j+HALF]=count++
}
export const junctionsTotal=count
// The number of the junction of the north-south line i with the east-west line
// j, or -1.
export const junctionAt=(i,j)=>inside(i)&&inside(j)?joints[(i+HALF)*SIZE+j+HALF]:-1
