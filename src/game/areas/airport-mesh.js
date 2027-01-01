import {vec,part,ID,TAU,MAT as M} from '../common.js'
import {bounds,boxed,panel} from '../bake.js'
import {richShapes} from './airport-rich.js'

// The curved outlines of the airfield, modelled in metres once and drawn as
// instances. Aircraft point to -Z with the ground at y=0. The airliners have
// models of their own, see airliner-models.js.
const {sin,cos,sqrt,max,min,abs,PI}=Math

// ---- a sheet of points with smooth normals ----
// `at(u,v)` for u along the first list and v along the second. The front of the
// sheet is where (step in u) x (step in v) points, `flip` turns it around.
function sheet(out,us,vs,at,flip=false){
  const h=1e-3,sign=flip?-1:1,a=vec(),b=vec(),last=vs[vs.length-1]
  const corner=(u,v)=>{
    const p=at(u,v)
    a.subVectors(at(u+h,v),at(u-h,v))
    b.subVectors(at(u,min(last,v+h)),at(u,max(vs[0],v-h)))
    const n=a.clone().cross(b).multiplyScalar(sign).normalize()
    return [p.x,p.y,p.z,n.x,n.y,n.z,(u-us[0])/(us[us.length-1]-us[0]),(v-vs[0])/(last-vs[0]||1)]
  }
  const grid=us.map(u=>vs.map(v=>corner(u,v)))
  for(let i=1;i<us.length;i++)for(let j=1;j<vs.length;j++){
    const p=grid[i-1][j-1],q=grid[i][j-1],r=grid[i][j],s=grid[i-1][j]
    if(flip)out.push(...p,...r,...q,...p,...s,...r)
    else out.push(...p,...q,...r,...p,...r,...s)
  }
}
const steps=(from,to,n)=>Array.from({length:n+1},(_,i)=>from+(to-from)*i/n)
// A flat lid over a ring of points, seen from the side that `n` points to.
function lid(out,ring,n){
  const middle=ring.reduce((sum,p)=>sum.addScaledVector(p,1/ring.length),vec())
  const across=vec()
  for(let i=0;i<ring.length;i++){
    const p=ring[i],q=ring[(i+1)%ring.length]
    const facing=across.subVectors(p,middle).cross(q.clone().sub(middle)).dot(n)>0
    for(const c of facing?[middle,p,q]:[middle,q,p])out.push(c.x,c.y,c.z,n.x,n.y,n.z,.5,.5)
  }
}

// ---- wings and fins ----
// Half of the thickness of a wing along its chord: round in front, sharp behind,
// and as thick below as above, so that one panel turned over serves the other side.
const bulge=c=>max(0,5*(.2969*sqrt(max(0,c))-.126*c-.3516*c*c+.2843*c**3-.1036*c**4))
// Stations along the span: [x, front edge, chord, height of the middle, thickness].
const stationAt=(stations,v)=>{
  const i=min(stations.length-2,max(0,Math.floor(v))),k=v-i,t=stations[i+1]
  return stations[i].map((c,j)=>c+(t[j]-c)*k)
}
// A point [along the span, up, along the flight] of a wing: metres from its root, share
// of the chord, and which side.
export function sweptAt(stations,x,c,side){
  let i=0
  while(i<stations.length-2&&x>stations[i+1][0])i++
  const [,front,chord,y,thick]=stationAt(stations,i+(x-stations[i][0])/(stations[i+1][0]-stations[i][0]))
  return [x,y+side*bulge(c)*thick,front+chord*c]
}
function aerofoil(stations,upright=false){
  const out=[],n=stations.length-1
  const at=(a,v)=>{
    const [x,front,chord,y,thick]=stationAt(stations,v),along=(1-cos(a))*.5
    const up=Math.sign(sin(a))*bulge(along)*thick+y
    const p=vec(x,up,front+chord*along)
    if(upright)p.set(up,x,p.z)
    return p
  }
  const ring=steps(0,TAU,14)
  sheet(out,ring,steps(0,n,n),(a,v)=>at(a,v),upright)
  for(const [v,sign] of [[0,-1],[n,1]]){
    const axis=upright?vec(0,sign,0):vec(sign)
    lid(out,ring.slice(0,-1).map(a=>at(a,v)),axis)
  }
  return out
}
export const finned=[[0,-3.1,5.9,0,.46],[1.1,-1.75,4.55,0,.4],[6.3,2.35,2.2,0,.22]]

// ---- the small aircraft ----
export const KITE={length:7.6}
// [z, middle, half width, half height, how square]
const kite=[[-3.3,1.32,.16,.16,2],[-3.16,1.3,.42,.38,2.6],[-2.3,1.28,.52,.46,3],[-1.35,1.34,.56,.56,3.2],[-.7,1.52,.57,.74,3.4],[.75,1.52,.56,.74,3.2],
  [1.7,1.52,.4,.5,2.6],[3.2,1.6,.2,.26,2.2],[4.2,1.68,.05,.1,2]]
const kiteAt=(a,z,lift=0)=>{
  let i=0
  while(i<kite.length-2&&z>kite[i+1][0])i++
  const p=kite[i],q=kite[i+1],k=max(0,min(1,(z-p[0])/(q[0]-p[0])))
  const [,y,w,h,e]=p.map((c,j)=>c+(q[j]-c)*k),c=cos(a),s=sin(a)
  const r=(abs(c)**e+abs(s)**e)**(-1/e)
  return vec(c*r*(w+lift),y+s*r*(h+lift),z)
}
function kiteBody(){
  const out=[]
  sheet(out,steps(0,TAU,18),kite.map(k=>k[0]),(a,z)=>kiteAt(a,z))
  return out
}
function kiteGlass(){
  const out=[],patch=(a0,a1,z0,z1)=>{
    const lines=steps(a0,a1,3)
    for(let k=1;k<lines.length;k++){
      const c=[[lines[k-1],z0],[lines[k],z0],[lines[k],z1],[lines[k-1],z1]].map(([a,z])=>kiteAt(a,z,.016)),m=(lines[k-1]+lines[k])*.5
      const good=c[1].clone().sub(c[0]).cross(c[2].clone().sub(c[0])).dot(vec(cos(m),sin(m),0))>0
      panel(out,good?c:c.reverse())
    }
  }
  patch(.32,PI-.32,-1.28,-.76)
  for(const t of [a=>a,a=>PI-a])for(const [z0,z1] of [[-.62,-.04],[.06,.66],[.76,1.2]]){
    const a=t(.18),b=t(.82)
    patch(min(a,b),max(a,b),z0,z1)
  }
  return out
}

// ---- buildings and equipment ----
// One bay of a barrel roof: a shell that spans one metre along X with its
// springing at y=0 and its crown at y=1, and is one metre long. `edge` is the
// share of its height that the shell itself takes.
export const ARCH=.2
export const archAt=(u,edge=ARCH)=>(1-(2*u)**2)*(1-edge)
function vault(edge=ARCH){
  const out=[],us=steps(-.5,.5,14)
  sheet(out,us,[-.5,.5],(u,z)=>vec(u,archAt(u,edge)+edge,z),true)
  sheet(out,us,[-.5,.5],(u,z)=>vec(u,archAt(u,edge),z))
  for(const s of [-1,1])for(let i=1;i<us.length;i++){
    const [a,b]=[us[i-1],us[i]],c=[vec(a,archAt(a,edge),s*.5),vec(b,archAt(b,edge),s*.5),vec(b,archAt(b,edge)+edge,s*.5),vec(a,archAt(a,edge)+edge,s*.5)]
    panel(out,s>0?c:c.reverse())
  }
  for(const s of [-1,1]){
    const c=[vec(s*.5,0,.5),vec(s*.5,0,-.5),vec(s*.5,edge,-.5),vec(s*.5,edge,.5)]
    panel(out,s>0?c:c.reverse())
  }
  return out
}
// The glass that closes such a bay below its arch: flat, one metre wide.
function lunette(){
  const out=[],us=steps(-.5,.5,14)
  for(const s of [-1,1])for(let i=1;i<us.length;i++){
    const a=us[i-1],b=us[i],c=[vec(a,0,s*.5),vec(b,0,s*.5),vec(b,archAt(b,0),s*.5),vec(a,archAt(a,0),s*.5)]
    panel(out,s>0?c:c.reverse())
  }
  return out
}
// Eight leaning panes: the glass of a control room, wider at the top.
function lookout(){
  const out=[],n=8,low=[],high=[]
  for(let i=0;i<n;i++){
    const a=(i+.5)/n*TAU
    low.push(vec(cos(a)*.4,-.5,sin(a)*.4));high.push(vec(cos(a)*.5,.5,sin(a)*.5))
  }
  for(let i=0;i<n;i++){const k=(i+1)%n;panel(out,[low[k],low[i],high[i],high[k]])}
  lid(out,low,vec(0,-1,0));lid(out,high,vec(0,1,0))
  return out
}
// The mirror of a radar: a bent grid with a visible back.
function dish(){
  const out=[],at=(u,v)=>vec(u*5.2,v*2,.9*(1-(2*u)**2)*.9+.25*(1-(2*v)**2))
  sheet(out,steps(-.5,.5,10),steps(-.5,.5,4),at)
  sheet(out,steps(-.5,.5,10),steps(-.5,.5,4),(u,v)=>at(u,v).add(vec(0,0,-.06)),true)
  return out
}
// One coloured ring of a windsock. The mouth is at -Z, the sock sags backwards.
export const SOCK={length:3.6,mouth:.46,tail:.2}
const sockAt=(a,z)=>{
  const t=z/SOCK.length,r=SOCK.mouth+(SOCK.tail-SOCK.mouth)*t
  return vec(cos(a)*r*(1+.05*sin(3*a+z*4)),sin(a)*r-.55*t*t,z)
}
function sock(from,to){
  const out=[],turn=steps(0,TAU,12),zs=steps(from,to,2)
  sheet(out,turn,zs,(a,z)=>sockAt(a,z))
  sheet(out,turn,zs,(a,z)=>sockAt(a,z).multiply(vec(.96,.96,1)),true)
  return out
}

const recipes={
  linerFin:()=>aerofoil(finned,true),kiteBody,kiteGlass,
  // The hall has a vault of its own, whose close-ups are in tools/models/terminal-hall.mjs.
  hallRoof:()=>vault(),hallCeiling:()=>vault(),
  fieldVault:()=>vault(),fieldLunette:lunette,fieldLookout:lookout,fieldDish:dish,
  sockA:()=>sock(0,SOCK.length*.2),sockB:()=>sock(SOCK.length*.2,SOCK.length*.4),sockC:()=>sock(SOCK.length*.4,SOCK.length*.6),
  sockD:()=>sock(SOCK.length*.6,SOCK.length*.8),sockE:()=>sock(SOCK.length*.8,SOCK.length)
}
// Models that come baked, see tools/models/airport.mjs, with the box that their parts
// fill in metres: [middle, size]. Everything is where it stands on its own ground.
export const BAKED={
  kiteStripe:[0,1.3,.45,1.2,.7,7.3],kiteGear:[0,.55,-1.05,2.5,1.1,3.9],kiteProp:[0,0,-.07,.3,1.96,.32],kiteStrut:[1.6,1.65,-.18,2.3,1.25,.25],
  kiteWing:[2.7,0,.02,5.5,.2,1.6],kiteTies:[0,1.1,1.5,7.6,2.2,6.4],
  hangarWall:[0,4.2,0,1,8.4,8],hangarRoof:[0,3,0,40.5,6,8],hangarRoofEnd:[0,3,0,40.5,6,8],hangarBack:[0,4.2,0,13.33,8.4,.8],hangarFront:[0,.5,0,39,2.6,.8],hangarDoor:[0,4,0,5,8,.6],
  hangarBench:[.5,1.25,.9,5.8,2.5,1.2],hangarShelves:[.6,1.6,.9,6.2,3.2,1.2],hangarStores:[0,1.1,.9,7.8,2.2,1.6],hangarDock:[0,2,1.3,5,4.1,5.6],hangarStand:[0,1.5,-.2,2.4,2.9,6.2],
  shedDock:[0,4,0,11,8,.5],shedFront:[0,4,0,11,8,.6],shedRoof:[0,1.05,0,11.4,2.3,25.6],shedSide:[0,4,0,.5,8,23.6],stationGate:[0,2.75,0,5.7,5.5,.3],fieldLamp:[0,0,0,1,1,1]
}
const made=new Map()
// A mesh with the box that it fills in metres, made when somebody first asks for it.
export function airportPiece(name){
  let piece=made.get(name)
  if(piece)return piece
  if(BAKED[name]){
    const [x,y,z,w,h,d]=BAKED[name]
    piece={box:{p:vec(x,y,z),s:vec(w,h,d)},mesh:null}
  }else{
    const mesh=recipes[name](),box=bounds(mesh)
    // A sheet without depth still needs a size to be scaled by.
    for(const k of ['x','y','z'])box.s[k]=max(box.s[k],1e-3)
    piece={box,mesh:boxed(mesh,box)}
  }
  made.set(name,piece)
  return piece
}
export const airportPieces=()=>Object.fromEntries([...Object.keys(BAKED),...Object.keys(recipes)].map(name=>[name,airportPiece(name)]))
export const airportShapes=()=>({...Object.fromEntries(Object.keys(recipes).map(name=>[name,airportPiece(name).mesh])),...richShapes()})

// A baked shape at its own place, moved by (x,y,z) and scaled by k around the origin.
export function piece(name,color,mat=M.CAB,{x=0,y=0,z=0,k=1,kx=k,ky=k,kz=k,q=ID}={}){
  const {p,s}=airportPiece(name).box
  const at=vec(p.x*kx,p.y*ky,p.z*kz).applyQuaternion(q)
  return part(at.x+x,at.y+y,at.z+z,s.x*kx,s.y*ky,s.z*kz,color,mat,q,name)
}
