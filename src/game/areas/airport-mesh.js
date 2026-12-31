import {vec,part,ID,TAU,MAT as M} from '../common.js'
import {bounds,boxed,panel} from '../bake.js'
import {richShapes} from './airport-rich.js'

// The curved outlines of the airfield, modelled in metres once and drawn as
// instances. Aircraft point to -Z with the ground at y=0. The hull of the
// airliner is cut at the same places as its members, see airport-planes.js.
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

// ---- the airliner ----
export const LINER={length:36,radius:1.95,axis:3.62,cuts:[-18,-12,-4.5,4.5,11,18]}
const {radius:R,axis:AXIS,cuts:CUT}=LINER
// Middle and radius of the hull at a place along it.
function hullAt(z){
  if(z<CUT[1]){
    const t=max(0,(z-CUT[0])/(CUT[1]-CUT[0])),f=max(.02,(1-(1-t)**2.15)**.56)
    return {r:R*f,y:AXIS-.62*(1-t)**2}
  }
  if(z>CUT[4]){
    const t=min(1,(z-CUT[4])/(CUT[5]-CUT[4])),f=1-.86*t**1.45
    return {r:R*f,y:AXIS+R*(1-f)*.7}
  }
  return {r:R,y:AXIS}
}
// A point of the skin. The angle starts at +X and goes over the top.
const skin=(a,z,lift=0)=>{
  const {r,y}=hullAt(z)
  return vec(cos(a)*(r+lift),y+sin(a)*(r+lift)*1.03,z)
}
// The rows and columns of the hull. Paint lies on the same ones, a little proud
// of it: on any others its flat facets would cut through those of the skin.
const COLUMNS=24,around=steps(0,TAU,COLUMNS),column=i=>i*TAU/COLUMNS
const rows=(from,to,n,ease=1)=>steps(0,1,n).map(t=>from+(to-from)*t**ease)
const NOSE=rows(CUT[0],CUT[1],9,1.7),TUBE=[CUT[1],CUT[2]],TAIL=rows(CUT[4],CUT[5],7)
function hull(zs){
  const out=[]
  sheet(out,around,zs,(a,z)=>skin(a,z))
  for(const [z,n] of [[zs[0],-1],[zs[zs.length-1],1]])lid(out,around.slice(0,-1).map(a=>skin(a,z)),vec(0,0,n))
  return out
}
// A pane that follows the skin, with cut corners.
function pane(out,a0,a1,z0,z1,lift=.012){
  const am=(a0+a1)*.5,zm=(z0+z1)*.5,da=(a1-a0)*.5,dz=(z1-z0)*.5,ring=[]
  for(const [u,v] of [[1,.5],[.5,1],[-.5,1],[-1,.5],[-1,-.5],[-.5,-1],[.5,-1],[1,-.5]])ring.push(skin(am+da*u,zm+dz*v,lift))
  const n=skin(am,zm,1).sub(skin(am,zm)).normalize()
  lid(out,ring,n)
}
const WINDOW=.235,PITCH=.56
// Windows on both sides between two places, and the outline of a door.
function windows(from,to,doors=[]){
  const out=[],n=Math.round((to-from-.5)/PITCH)
  for(const s of [0,1]){
    const turn=a=>s?PI-a:a
    for(let i=0;i<n;i++){
      const z=from+.25+(i+.5)*(to-from-.5)/n
      if(doors.some(d=>abs(d-z)<.95))continue
      const a0=turn(WINDOW-.085),a1=turn(WINDOW+.085)
      pane(out,min(a0,a1),max(a0,a1),z-.12,z+.12)
    }
    for(const d of doors){
      const lines=[[-.36,.64,-.52,-.49],[-.36,.64,.49,.52],[-.37,-.345,-.52,.52],[.625,.65,-.52,.52],[.3,.46,-.15,.15]]
      for(const [a,b,c,e] of lines){
        const a0=turn(a),a1=turn(b)
        // Long uprights bend with the hull.
        const parts=b-a>.5?steps(min(a0,a1),max(a0,a1),5):[min(a0,a1),max(a0,a1)]
        for(let k=1;k<parts.length;k++){
          const c0=skin(parts[k-1],d+c,.011),c1=skin(parts[k],d+c,.011),c2=skin(parts[k],d+e,.011),c3=skin(parts[k-1],d+e,.011)
          const face=skin((parts[k-1]+parts[k])*.5,d,1).sub(skin((parts[k-1]+parts[k])*.5,d))
          const out1=c1.clone().sub(c0).cross(c2.clone().sub(c0)).dot(face)>0
          panel(out,out1?[c0,c1,c2,c3]:[c3,c2,c1,c0])
        }
      }
    }
  }
  return out
}
// Six panes around the nose, in front of the crew.
function cockpit(){
  const out=[],z0=-16.72,z1=-15.72
  for(const s of [1,-1])for(const [a,b,lean] of [[PI/2+s*.03,PI/2+s*.52,0],[PI/2+s*.57,PI/2+s*.98,.32],[PI/2+s*1.03,PI/2+s*1.36,.72]]){
    const [a0,a1]=a<b?[a,b]:[b,a],lines=steps(a0,a1,3)
    for(let k=1;k<lines.length;k++){
      const c=[[lines[k-1],z0],[lines[k],z0],[lines[k],z1],[lines[k-1],z1]].map(([q,z])=>skin(q,z+lean,.016))
      const face=skin((lines[k-1]+lines[k])*.5,(z0+z1)*.5+lean,1).sub(skin((lines[k-1]+lines[k])*.5,(z0+z1)*.5+lean))
      const good=c[1].clone().sub(c[0]).cross(c[2].clone().sub(c[0])).dot(face)>0
      panel(out,good?c:c.reverse())
    }
  }
  return out
}
const PROUD=.016
function belly(zs){
  const out=[]
  sheet(out,Array.from({length:9},(_,i)=>column(14+i)),zs,(a,z)=>skin(a,z,PROUD))
  return out
}
// A narrow line below the windows, on both sides.
function stripe(zs){
  const out=[]
  for(const turn of [[-.02,.035,.09],[PI-.09,PI-.035,PI+.02]])sheet(out,turn,zs,(a,z)=>skin(a,z,PROUD))
  return out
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
// A swept wing in two lengths. Each comes loose by itself.
export const JOINT=9.4,SPAN=17
const kink=[JOINT,.13,3.58,0,.41]
export const rootWing=[[1.2,-4.1,7.2,0,.92],[5.6,-1.75,4.6,0,.52],kink],tipWing=[kink,[SPAN,3.9,1.55,0,.18]]
export const finned=[[0,-3.1,5.9,0,.46],[1.1,-1.75,4.55,0,.4],[6.3,2.35,2.2,0,.22]]
// Ten metres of a straight wing for slow aircraft.
export const straightWing=[[0,-1.6,3.4,0,.46],[10,-1.15,2.45,0,.33]]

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
  linerNose:()=>hull(NOSE),linerTube:()=>hull(TUBE),linerTail:()=>hull(TAIL),
  linerBelly:()=>belly(TUBE),linerBellyNose:()=>belly(NOSE.slice(1)),linerBellyTail:()=>belly(TAIL.slice(0,-1)),
  linerStripe:()=>stripe(TUBE),linerStripeNose:()=>stripe(NOSE.slice(2)),linerStripeTail:()=>stripe(TAIL.slice(0,-1)),
  linerCockpit:cockpit,
  linerPanes:()=>windows(CUT[1],CUT[2],[-10.9]),
  linerPanesMid:()=>windows(CUT[2],CUT[3],[]),
  linerPanesRear:()=>windows(CUT[3],CUT[4],[9.9]),
  linerRoot:()=>aerofoil(rootWing),linerTip:()=>aerofoil(tipWing),linerFin:()=>aerofoil(finned,true),
  plankWing:()=>aerofoil(straightWing),
  kiteBody,kiteGlass,
  // The hall has a vault of its own, whose close-ups are in tools/models/terminal-hall.mjs.
  hallRoof:()=>vault(),hallCeiling:()=>vault(),
  fieldVault:()=>vault(),fieldBarrel:()=>vault(.07),fieldLunette:lunette,fieldLookout:lookout,fieldDish:dish,
  sockA:()=>sock(0,SOCK.length*.2),sockB:()=>sock(SOCK.length*.2,SOCK.length*.4),sockC:()=>sock(SOCK.length*.4,SOCK.length*.6),
  sockD:()=>sock(SOCK.length*.6,SOCK.length*.8),sockE:()=>sock(SOCK.length*.8,SOCK.length)
}
// Models that come baked, see tools/models/airport.mjs, with the box that their parts
// fill in metres: [middle, size]. Everything is where it stands on its own ground.
export const BAKED={
  linerTrack:[0,0,.1,.26,.42,2.5],linerKeel:[0,2.02,-.2,3.9,1.36,9.6],linerEngine:[0,.05,2.6,2.2,2.6,5.4],
  linerGear:[-.1,1.25,0,1.5,2.5,1.2],linerNoseGear:[0,.98,-.1,.8,1.96,.9],
  kiteStripe:[0,1.3,.45,1.2,.7,7.3],kiteGear:[0,.55,-1.05,2.5,1.1,3.9],kiteProp:[0,0,-.07,.3,1.96,.32],kiteStrut:[1.6,1.65,-.18,2.3,1.25,.25],
  kiteWing:[2.7,0,.02,5.5,.2,1.6],kiteTies:[0,1.1,1.5,7.6,2.2,6.4],
  hangarWall:[0,4.2,0,1,8.4,8],hangarRoof:[0,3,0,40.5,6,8],hangarRoofEnd:[0,3,0,40.5,6,8],hangarBack:[0,4.2,0,13.33,8.4,.8],hangarFront:[0,.5,0,39,2.6,.8],hangarDoor:[0,4,0,5,8,.6],
  hangarBench:[.5,1.25,.9,5.8,2.5,1.2],hangarShelves:[.6,1.6,.9,6.2,3.2,1.2],hangarStores:[0,1.1,.9,7.8,2.2,1.6],hangarDock:[0,2,1.3,5,4.1,5.6],hangarStand:[0,1.5,-.2,2.4,2.9,6.2],
  cargoEngine:[0,0,0,4,4,6],cargoFront:[0,3.2,-8.6,5,5,7.6],cargoRear:[0,3.2,8.1,5,5,6.6],cargoTube:[0,3.62,-8.25,3.9,4.02,7.5],cargoTail:[0,3.9,14.5,3.9,4.6,7],
  cargoGear:[0,1,0,1.2,2,2.9],cargoHold:[0,2.18,10.25,3.1,2.7,7.8],cargoRamp:[0,.4,0,3.3,1,4.4],
  shedDock:[0,4,0,11,8,.5],shedFront:[0,4,0,11,8,.6],shedRoof:[0,1.05,0,11.4,2.3,25.6],shedSide:[0,4,0,.5,8,23.6],stationGate:[0,2.75,0,5.7,5.5,.3],fieldLamp:[0,0,0,1,1,1]
}
let made
// Every mesh with the box that it fills in metres.
export function airportPieces(){
  if(made)return made
  made=Object.fromEntries(Object.entries(BAKED).map(([name,[x,y,z,w,h,d]])=>[name,{box:{p:vec(x,y,z),s:vec(w,h,d)},mesh:null}]))
  for(const [name,recipe] of Object.entries(recipes)){
    const mesh=recipe(),box=bounds(mesh)
    // A sheet without depth still needs a size to be scaled by.
    for(const k of ['x','y','z'])box.s[k]=max(box.s[k],1e-3)
    made[name]={box,mesh:boxed(mesh,box)}
  }
  return made
}
export const airportShapes=()=>({
  ...Object.fromEntries(Object.entries(airportPieces()).filter(([,a])=>a.mesh).map(([name,{mesh}])=>[name,mesh])),...richShapes()
})

// A baked shape at its own place, moved by (x,y,z) and scaled by k around the origin.
export function piece(name,color,mat=M.CAB,{x=0,y=0,z=0,k=1,kx=k,ky=k,kz=k,q=ID}={}){
  const {p,s}=airportPieces()[name].box
  const at=vec(p.x*kx,p.y*ky,p.z*kz).applyQuaternion(q)
  return part(at.x+x,at.y+y,at.z+z,s.x*kx,s.y*ky,s.z*kz,color,mat,q,name)
}
export {hullAt}
