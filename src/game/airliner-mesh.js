import {TYPES} from './airliner-types.js'
import {finAt,foil,movers,section,shapeOf,skin} from './airliner-shape.js'

// Simple meshes of the pieces of a parked airliner, for the canvas and until the
// baked ones of the same name are there: tubes of ten sides and flat wings.
const {PI,hypot}=Math,SIDES=10,NAMES=['Nose','Front','Middle','Rear','Tail']
export const PARKED=['narrow','regional','wide','bizjet']
// Corners are [x,y,z]; a face looks away from `heart`.
function face(out,{span,high,long},corners,heart){
  const [a,b,c]=corners,u=b.map((v,i)=>v-a[i]),w=c.map((v,i)=>v-a[i]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=hypot(...n)||1
  const turned=n.reduce((s,v,i)=>s+v*(a[i]-heart[i]),0)<0,m=n.map(v=>v/l*(turned?-1:1))
  const put=([x,y,z])=>out.push(x/span,y/high-.5,z/long,...m,.5,.5)
  for(let i=2;i<corners.length;i++)(turned?[corners[0],corners[i],corners[i-1]]:[corners[0],corners[i-1],corners[i]]).forEach(put)
}
function sheet(out,t,rows,heart){
  for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++)face(out,t,[rows[i-1][j-1],rows[i][j-1],rows[i][j],rows[i-1][j]],heart(i,j))
}
const ring=(type,z)=>Array.from({length:SIDES+1},(_,i)=>skin(type,2*PI*i/SIDES,z))
function barrel(type,i){
  const t=TYPES[type],cuts=[t.nose+.02,...shapeOf(type).cuts,t.tail],a=cuts[i],b=cuts[i+1],out=[],zs=i===0?[0,.06,.25,.6,1]:i===4?[0,.35,.7,1]:[0,1]
  const rows=zs.map(k=>ring(type,a+(b-a)*k))
  sheet(out,t,rows,(i,j)=>{const z=(rows[i][0][2]+rows[i-1][0][2])*.5;return [0,section(type,z).yc,z]})
  for(const [row,z] of [[rows[0],b],[rows.at(-1),a]])face(out,t,row.slice(0,-1),[0,section(type,row[0][2]).yc,z])
  return out
}
// Two stations and a few shares of the chord are enough for a wing.
function plank(t,out,at,x0,x1){
  const cs=[0,.25,1],ends=[x0,x1].map(x=>[...cs.map(c=>at(x,c,1)),...cs.slice(0,-1).reverse().map(c=>at(x,c,-1))]),middle=ends.map(l=>l.reduce((s,p)=>s.map((v,i)=>v+p[i]/l.length),[0,0,0]))
  sheet(out,t,ends,()=>middle[0].map((v,i)=>(v+middle[1][i])*.5))
  ends.forEach((l,i)=>face(out,t,l,middle[1-i]))
  return out
}
const mirrored=data=>{
  const out=data.slice()
  for(let i=0;i<out.length;i+=24)for(const [k,o] of [[0,0],[8,16],[16,8]])for(let j=0;j<8;j++)out[i+k+j]=data[i+o+j]*(j===0||j===3?-1:1)
  return out
}
// Cylinders along Z for engines and along X for wheels, flat blades and posts, in the
// ten metres of the shared shapes. What is too small for the canvas is left out.
const CUBE={span:10,high:10,long:10}
const unit=([x,y,z])=>[x,y+5,z]
function tube(out,rings,axis=2){
  const rows=rings.map(([z,r])=>Array.from({length:9},(_,i)=>{const a=PI*i/4,c=Math.cos(a)*r,s=Math.sin(a)*r;return unit(axis===2?[c,s,z]:[z,c,s])}))
  sheet(out,CUBE,rows,i=>{const z=(rings[i][0]+rings[i-1][0])*.5;return unit(axis===2?[0,0,z]:[z,0,0])})
  const ends=[[rows[0],rings.at(-1)[0]],[rows.at(-1),rings[0][0]]]
  for(const [row,z] of ends)face(out,CUBE,row.slice(0,-1),unit(axis===2?[0,0,z]:[z,0,0]))
  return out
}
const NOTHING=[0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0]
const SHARED={
  airEngine:()=>tube(tube([],[[-.68,.82],[0,.99],[.62,.99]]),[[.9,.58],[2.4,.4],[2.85,.05]]),airSleeve:()=>tube([],[[.62,.99],[1.74,.77]]),
  airFan:()=>tube([],[[-.3,.1],[.05,.8]]),airNoseLeg:()=>tube([],[[-2.05,.07],[.1,.1]],1),airMainLeg:()=>tube([],[[-2.55,.1],[.05,.16]],1),
  airWheel:()=>tube([],[[-.18,.5],[.18,.5]],0),airBogie:()=>tube([],[[-.82,.15],[.82,.15]]),
  airProp:()=>[0,1,2].reduce((out,i)=>{const a=PI*i/3,c=Math.cos(a),s=Math.sin(a);face(out,CUBE,[[c,s,0],[-s*.1,c*.1,0],[-c,-s,0],[s*.1,-c*.1,0]].map(unit),unit([0,0,1]));return out},[])
}
// The legs stand up, so their tubes are turned.
for(const name of ['airNoseLeg','airMainLeg']){const lying=SHARED[name];SHARED[name]=()=>{const d=lying();for(let i=0;i<d.length;i+=8)[d[i],d[i+1],d[i+3],d[i+4]]=[-d[i+1],d[i],-d[i+4],d[i+3]];return d}}
const SMALL=['airLegDoor','airNoseDoor','airFanDisc','airPropHub','airPropDisc','airTorn','airCabin','airCabinWide','airBay','airRoot','airBench']
export function airlinerShapes(){
  const out=Object.fromEntries([...Object.entries(SHARED).map(([name,make])=>[name,make()]),...SMALL.map(name=>[name,NOTHING])])
  for(const type of PARKED){
    const t=TYPES[type],{wing,fin,stabiliser}=shapeOf(type),from=wing[0][0],to=wing.at(-1)[0],kink=wing.at(-2)[0]
    NAMES.forEach((name,i)=>{out[type+name]=barrel(type,i)})
    const right=plank(t,plank(t,[],(x,c,k)=>foil(wing,x,c,k),from,kink),(x,c,k)=>foil(wing,x,c,k),kink,to),tail=[]
    plank(t,tail,(x,c,k)=>foil(stabiliser,x,c,k,0),stabiliser[0][0],stabiliser[1][0])
    out[type+'WingR']=right
    out[type+'WingL']=mirrored(right)
    out[type+'Tail'].push(...tail,...mirrored(tail),...plank(t,[],(h,c,k)=>finAt(fin,h,c,k),0,fin[1][0]))
  }
  for(const type of PARKED)for(const a of movers(type))out[a.shape]=NOTHING
  return Object.fromEntries(Object.entries(out).map(([name,data])=>[name,new Float32Array(data)]))
}
