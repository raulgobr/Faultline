import {vec,part,ID,TAU} from '../common.js'
import {tube,bounds,boxed,loft} from '../bake.js'
import {lathe} from '../automotive-mesh.js'

// Things of the amusement park that would take dozens of parts, baked into one
// mesh each: the wheel and its gondolas, the timber of the coaster, the rows of
// the stadium, strings of bulbs. Metres, y up. `piece()` gives the part.

// The wheel turns about X. Angle 0 is at the top, and grows towards +z.
export const WHEEL={radius:24.5,inner:22.7,half:2.1,count:20,arcs:10}
export const rimPoint=(angle,r,x)=>vec(x,Math.cos(angle)*r,Math.sin(angle)*r)

const append=(out,mesh)=>{for(const v of mesh.v)out.push(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7])}
const rod=(out,a,b,r,sides=4)=>tube(out,[a,b],[r,r],sides)
// Sawn timber and rolled steel: a bar with four flat faces.
function beam(out,a,b,w,d=w){
  const along=b.clone().sub(a).normalize(),side=vec(0,1,0).cross(along)
  if(side.lengthSq()<.01)side.set(1,0,0)
  side.normalize()
  const over=along.clone().cross(side).normalize(),at=(p,i,j)=>p.clone().addScaledVector(side,i*w*.5).addScaledVector(over,j*d*.5)
  const face=(corners,n)=>{
    for(const k of [0,1,2,0,2,3]){const p=corners[k];out.push(p.x,p.y,p.z,n.x,n.y,n.z,k===1||k===2?1:0,k>1?1:0)}
  }
  face([at(a,1,-1),at(b,1,-1),at(b,1,1),at(a,1,1)],side)
  face([at(a,-1,1),at(b,-1,1),at(b,-1,-1),at(a,-1,-1)],side.clone().negate())
  face([at(a,1,1),at(b,1,1),at(b,-1,1),at(a,-1,1)],over)
  face([at(a,-1,-1),at(b,-1,-1),at(b,1,-1),at(a,1,-1)],over.clone().negate())
}
// Twelve triangles: there are hundreds of these in a stand.
const SIDES=[[0,1,2],[1,2,0],[2,0,1]]
function slab(out,x,y,z,w,h,d){
  const half=[w/2,h/2,d/2],c=[x,y,z]
  for(const [i,j,k] of SIDES)for(const s of [-1,1])for(const [u,v] of s>0?[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]:[[-1,-1],[1,1],[1,-1],[-1,-1],[-1,1],[1,1]]){
    const p=[0,0,0],n=[0,0,0]
    p[i]=c[i]+u*half[i];p[j]=c[j]+v*half[j];p[k]=c[k]+s*half[k];n[k]=s
    out.push(...p,...n,(u+1)/2,(v+1)/2)
  }
}

// ---- The wheel

// Two lattice rims with struts between them, from one angle to another.
function rims(out,from,to,bays){
  const step=(to-from)/bays,{radius,inner,half,count}=WHEEL
  for(const s of [-1,1]){
    const ring=(r,x)=>Array.from({length:bays+1},(_,i)=>rimPoint(from+i*step,r,x))
    const outer=ring(radius,s*half),low=ring(inner,s*half)
    tube(out,outer,outer.map(()=>.15),5)
    tube(out,low,low.map(()=>.11),4)
    for(let i=0;i<bays;i++)rod(out,i%2?outer[i]:low[i],i%2?low[i+1]:outer[i+1],.055,3)
  }
  // At every gondola a strut to hang it from, and a brace against folding.
  for(let k=Math.ceil(from/TAU*count-.01);k<to/TAU*count-.01;k++){
    const a=k/count*TAU
    rod(out,rimPoint(a,radius,-half),rimPoint(a,radius,half),.09,5)
    rod(out,rimPoint(a,inner,-half),rimPoint(a,inner,half),.07,4)
    rod(out,rimPoint(a,radius,k%2?half:-half),rimPoint(a,inner,k%2?-half:half),.05,3)
  }
}
// Slender lattice arms and cables between them, from the hub to the inner chord.
function spokes(out,from,to,reach=1){
  const {inner,half,count}=WHEEL
  for(const s of [-1,1])for(let k=Math.ceil(from/TAU*count-.01);k<to/TAU*count-.01;k++){
    const a=k/count*TAU,far=1.45+(inner-1.45)*reach,x=t=>s*(half+.75-.75*t)
    if(k%2){rod(out,rimPoint(a,1.4,x(0)),rimPoint(a,far,x(reach)),.045,3);continue}
    const rail=(side,t)=>rimPoint(a+side*(.09-.052*t),1.45+(inner-1.45)*t,x(t))
    for(const side of [-1,1])rod(out,rail(side,0),rail(side,reach),.085,4)
    const n=Math.round(7*reach)
    for(let i=0;i<n;i++)rod(out,rail(i%2?1:-1,(i+.15)*reach/n),rail(i%2?-1:1,(i+1)*reach/n),.05,3)
  }
}
function hub(out){
  const {half}=WHEEL,w=half+.9
  append(out,lathe([[0,-w],[1.7,-w],[1.7,-w],[1.7,-w+.32],[1.7,-w+.32],[1.05,-w+.5],[1.05,w-.5],[1.7,w-.32],[1.7,w-.32],[1.7,w],[1.7,w],[0,w]],20)
    .turned(2,Math.PI/2))
  tube(out,[vec(-w-2.6,0,0),vec(w+2.6,0,0)],[.55,.55],10)
}
const frame=()=>{const out=[];rims(out,0,TAU,80);spokes(out,0,TAU);hub(out);return out}
// A tenth of the wheel, as it breaks apart, with the stubs of its spokes. It
// lies around its own middle: +y was the way out from the hub.
export const ARC=TAU/WHEEL.arcs
function arc(){
  const out=[],{inner,half}=WHEEL
  rims(out,-ARC/2,ARC/2,8)
  for(const s of [-1,1])for(const [a,l] of [[-.14,5.2],[.02,2.4],[.19,3.6]])
    rod(out,rimPoint(a,inner,s*half),rimPoint(a+.03*s,inner-l,s*(half+.5)),.08,4)
  return out
}
function brokenHub(){
  const out=[]
  hub(out)
  spokes(out,0,TAU,.34)
  return out
}
// Twenty faces are round enough for a bulb that one can walk up to.
const GOLD=(1+Math.sqrt(5))/2,CORNERS=[[-1,GOLD,0],[1,GOLD,0],[-1,-GOLD,0],[1,-GOLD,0],[0,-1,GOLD],[0,1,GOLD],[0,-1,-GOLD],[0,1,-GOLD],[GOLD,0,-1],[GOLD,0,1],[-GOLD,0,-1],[-GOLD,0,1]]
  .map(p=>vec(...p).normalize())
const FACES=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
const bulb=(out,c,r)=>{for(const f of FACES)for(const k of f){const n=CORNERS[k];out.push(c.x+n.x*r,c.y+n.y*r,c.z+n.z*r,n.x,n.y,n.z,0,0)}}
const octahedron=(out,c,r)=>{
  const tip=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
  for(const x of [0,1])for(const y of [2,3])for(const z of [4,5]){
    const flip=(x===1)!==(y===3)!==(z===5)
    for(const k of flip?[x,z,y]:[x,y,z]){const n=tip[k];out.push(c.x+n[0]*r,c.y+n[1]*r,c.z+n[2]*r,n[0],n[1],n[2],0,0)}
  }
}
// Every third bulb of both rims. Turned by a third of a step it gives the others.
export const BULBS=40
function rimBulbs(){
  const out=[]
  for(const s of [-1,1])for(let k=0;k<BULBS;k++)octahedron(out,rimPoint(k/BULBS*TAU,WHEEL.radius-.1,s*(WHEEL.half+.24)),.21)
  return out
}
function starBulbs(){
  const out=[]
  for(const s of [-1,1])for(let k=0;k<WHEEL.count;k+=2)for(let i=0;i<9;i++){
    const t=(i+.6)/9
    octahedron(out,rimPoint(k/WHEEL.count*TAU,1.45+(WHEEL.inner-1.45)*t,s*(WHEEL.half+.93-.72*t)),.17)
  }
  return out
}
// A round tub under a parasol. The origin is the pivot that it hangs from.
export const TUB={floor:-2.62,radius:1.16}
function tub(){
  const out=[],{floor,radius:r}=TUB
  append(out,lathe([[0,floor],[r*.72,floor],[r*.72,floor],[r,floor+.32],[r,floor+.95],[r,floor+.95],[r-.07,floor+.95],[r-.07,floor+.95],[r-.12,floor+.4],[r*.6,floor+.34],[0,floor+.34]],20))
  append(out,lathe([[1.42,-.66],[1.42,-.5],[1.42,-.5],[.7,-.2],[.12,-.02],[0,-.02]],20))
  append(out,lathe([[0,-.52],[1.4,-.64]],20))
  return out
}
function tubTrim(){
  const out=[],{floor,radius:r}=TUB
  rod(out,vec(0,floor+.3,0),vec(0,.12,0),.07,6)
  for(let i=0;i<6;i++){
    const a=i/6*TAU,x=Math.sin(a),z=Math.cos(a)
    rod(out,vec(x*(r-.03),floor+.94,z*(r-.03)),vec(x*1.34,-.62,z*1.34),.035,4)
  }
  const ring=(radius,y,w)=>{const p=Array.from({length:19},(_,i)=>vec(Math.sin(i/18*TAU)*radius,y,Math.cos(i/18*TAU)*radius));tube(out,p,p.map(()=>w),4)}
  ring(r+.02,floor+.98,.05)
  ring(r+.04,floor+.62,.035)
  // Scallops round the edge of the roof, and the yoke on the strut.
  for(let i=0;i<20;i++){const a=(i+.5)/20*TAU;octahedron(out,vec(Math.sin(a)*1.42,-.7,Math.cos(a)*1.42),.1)}
  rod(out,vec(-.34,0,0),vec(.34,0,0),.12,6)
  return out
}

// ---- The wooden coaster

// A trestle one metre high and as wide as its tiers need. `tiers` storeys of
// cross braces keep their angle when the frame is stretched to its place.
export const TIER=4.4,GAUGE=1.1,BATTER=.16
function trestle(tiers){
  const out=[],h=tiers*TIER,wide=y=>1.5+(h-y)*BATTER
  const corner=(s,y,z=0)=>vec(s*wide(y),y,z)
  for(const s of [-1,1]){
    beam(out,corner(s,0),corner(s,h),.24,.3)
    beam(out,vec(s*.8,0,0),vec(s*.8,h,0),.2,.26)
  }
  for(let i=0;i<tiers;i++){
    const a=i*TIER,b=a+TIER
    beam(out,corner(-1,b-.12,.16),corner(1,b-.12,.16),.09,.26)
    for(const s of [-1,1])beam(out,corner(s,a+.1,s*.15),corner(-s,b-.2,s*.15),.07,.2)
  }
  beam(out,vec(-1.9,h-.06,0),vec(1.9,h-.06,0),.3,.24)
  return out
}
// Two and three quarter metres of track along z, its rails on y=0.
export const TRACK=2.75
function track(){
  const out=[]
  for(const s of [-1,1]){
    slab(out,s*GAUGE*.5,-.2,0,.2,.3,TRACK+.02)
    slab(out,s*GAUGE*.5,-.03,0,.24,.05,TRACK+.02)
  }
  for(let i=0;i<4;i++)slab(out,.3,-.42,(i-1.5)*TRACK/4,i%2?2.5:3.1,.14,.2)
  // A catwalk with a handrail for the greaser.
  for(const x of [1.25,1.5,1.72])slab(out,x,-.31,0,.19,.06,TRACK+.02)
  for(const z of [-.5,.5])beam(out,vec(1.84,-.4,z*TRACK*.96),vec(1.84,.72,z*TRACK*.96),.08)
  beam(out,vec(1.84,.7,-TRACK/2),vec(1.84,.7,TRACK/2),.07,.1)
  beam(out,vec(1.84,.2,-TRACK/2),vec(1.84,.2,TRACK/2),.05,.08)
  return out
}
// One car of the train, its front towards -z, wheels on y=0.
export const CAR={length:2.9,width:1.5}
function car(){
  const out=[]
  loft(out,12,16,(v,a)=>{
    // Lies on its side: the loft runs along the car and is turned into it.
    const z=(.5-v)*CAR.length,x=Math.sin(a),y=Math.cos(a),nose=Math.min(1,.42+2.6*v),tail=Math.min(1,.7+2*(1-v))
    const w=CAR.width*.5*nose*tail,h=(.31+.12*Math.max(0,1-v*3))*tail
    return vec(Math.sign(x)*Math.abs(x)**.6*w,.52+Math.sign(y)*Math.abs(y)**.6*h,z)
  })
  return out
}
function carSeats(){
  const out=[]
  for(const z of [-.42,.72]){
    slab(out,0,.98,z+.36,1.24,.62,.14)
    slab(out,0,.8,z+.08,1.24,.16,.5)
    beam(out,vec(-.55,1.08,z-.24),vec(.55,1.08,z-.24),.07)
    for(const s of [-1,1])beam(out,vec(s*.55,.8,z-.3),vec(s*.55,1.08,z-.24),.06)
  }
  for(const s of [-1,1])for(const z of [-.95,.95])append(out,lathe([[0,-.05],[.17,-.05],[.17,-.05],[.17,.05],[.17,.05],[0,.05]],10).turned(2,Math.PI/2).moved(s*.58,.17,z))
  return out
}

// ---- The stadium

// Rows of a stand, rising away from the pitch towards -z, one metre a bay. In
// a corner they widen with the distance from the middle of its arc.
export const STAND={rows:13,run:.92,rise:.62,foot:1.4,depth:17,bay:15,turn:TAU/12,radius:24}
const rowAt=i=>({z:-1.2-i*STAND.run,y:STAND.foot+i*STAND.rise})
// Half the width of a corner bay at a distance from the pitch.
export const flare=z=>(STAND.radius-z)*Math.tan(STAND.turn/2)
const across=(corner,z)=>corner?flare(z):STAND.bay/2
function plank(out,corner,y,z,h,d,gap=0){
  // A step whose ends follow the edge of its bay.
  const f=across(corner,z+d/2)-gap,b=across(corner,z-d/2)-gap,y0=y-h/2,y1=y+h/2,front=z+d/2,back=z-d/2
  const quad=(p,n)=>{for(const k of [0,1,2,0,2,3])out.push(...p[k],...n,k===1||k===2?1:0,k>1?1:0)}
  quad([[-f,y1,front],[f,y1,front],[b,y1,back],[-b,y1,back]],[0,1,0])
  quad([[-f,y0,front],[f,y0,front],[f,y1,front],[-f,y1,front]],[0,0,1])
  quad([[b,y0,back],[-b,y0,back],[-b,y1,back],[b,y1,back]],[0,0,-1])
  quad([[-b,y0,back],[b,y0,back],[f,y0,front],[-f,y0,front]],[0,-1,0])
  for(const s of [-1,1])quad(s>0?[[f,y0,front],[b,y0,back],[b,y1,back],[f,y1,front]]:[[-b,y0,back],[-f,y0,front],[-f,y1,front],[-b,y1,back]],[s,0,0])
}
function terrace(corner){
  const out=[]
  for(let i=0;i<STAND.rows;i++){const {y,z}=rowAt(i);plank(out,corner,y-.31,z,.62,STAND.run+.02)}
  return out
}
function seats(corner,odd){
  const out=[]
  for(let i=odd;i<STAND.rows;i+=2){
    const {y,z}=rowAt(i),half=across(corner,z)-1.1,n=Math.max(4,Math.round(half*2/2.4))
    // One bench for five people each, with the aisle in the middle left free.
    for(let k=0;k<n;k++){
      const x=((k+.5)/n*2-1)*half
      if(Math.abs(x)<.9)continue
      slab(out,x,y+.23,z+.12,half*2/n-.14,.07,.4)
      slab(out,x,y+.45,z-.14,half*2/n-.14,.42,.06)
    }
  }
  return out
}

// ---- Bulbs and bunting on a wire, one metre long and sagging by .1 in it

const sag=t=>-.4*t*(1-t)
function wire(){
  const p=Array.from({length:9},(_,i)=>vec(i/8-.5,sag(i/8),0)),out=[]
  tube(out,p,p.map(()=>.0016),3)
  return out
}
function bulbs(){
  const out=[]
  for(let i=0;i<9;i++)bulb(out,vec((i+.5)/9-.5,sag((i+.5)/9)-.012,0),.0105)
  return out
}
function pennants(odd){
  const out=[]
  for(let i=odd;i<12;i+=2){
    const a=i/12,b=(i+.86)/12,m=(a+b)/2
    const p=[[a-.5,sag(a),0],[b-.5,sag(b),0],[m-.5,sag(m)-.075,.012]]
    for(const [list,n] of [[[0,2,1],1],[[0,1,2],-1]])for(const k of list)out.push(...p[k],0,.1,n,k/2,k>1?1:0)
  }
  return out
}

// ---- A horse for the carousel, 1.5 m long, its feet above y=0, facing -z

function mare(){
  const out=[]
  const limb=(points,radii,sides=7)=>tube(out,points.map(p=>vec(...p)),radii,sides)
  // Barrel, neck and head follow one line from the croup to the nose.
  limb([[0,.96,.66],[0,1,.52],[0,.97,.25],[0,.95,-.05],[0,1,-.32],[0,1.2,-.52],[0,1.45,-.66],[0,1.6,-.74],[0,1.55,-.92],[0,1.42,-1.07],[0,1.38,-1.11]],
    [.04,.2,.235,.235,.23,.17,.12,.12,.1,.065,.02],10)
  for(const s of [-1,1]){
    limb([[s*.12,.86,-.34],[s*.13,.62,-.6],[s*.13,.42,-.44],[s*.13,.34,-.5]],[.09,.06,.045,.055],6)
    limb([[s*.12,.88,.46],[s*.14,.6,.52],[s*.14,.42,.78],[s*.14,.26,.8]],[.12,.075,.045,.055],6)
    limb([[s*.05,1.68,-.72],[s*.06,1.8,-.74]],[.035,.005],4)
  }
  limb([[0,1,.64],[0,1.02,.8],[0,.82,.92],[0,.56,.9]],[.03,.075,.07,.01],6)
  return out
}
function tack(){
  const out=[]
  slab(out,0,1.2,.08,.34,.07,.46)
  slab(out,0,1.27,.28,.3,.12,.07)
  slab(out,0,1.26,-.12,.12,.12,.08)
  for(const s of [-1,1])slab(out,s*.232,1.0,.08,.02,.34,.5)
  // The mane, and the brass pole that carries it all.
  for(let i=0;i<6;i++){const t=i/5;slab(out,0,1.24+.42*t,-.44-.2*t,.07,.16,.15)}
  return out
}

// ----

let made=null
export function pierShapes(){
  if(made)return made
  const meshes={
    wheelFrame:frame(),wheelArc:arc(),wheelHub:brokenHub(),wheelBulbs:rimBulbs(),wheelStar:starBulbs(),gondola:tub(),gondolaTrim:tubTrim(),
    trestle1:trestle(1),trestle2:trestle(2),trestle3:trestle(3),trestle5:trestle(5),coasterTrack:track(),coasterCar:car(),coasterSeats:carSeats(),
    terrace:terrace(false),terraceCorner:terrace(true),seatsA:seats(false,0),seatsB:seats(false,1),seatsCornerA:seats(true,0),seatsCornerB:seats(true,1),
    wire:wire(),bulbs:bulbs(),pennantsA:pennants(0),pennantsB:pennants(1),mare:mare(),tack:tack()
  }
  made={shapes:{},boxes:{}}
  for(const [name,mesh] of Object.entries(meshes)){
    const box=made.boxes[name]=bounds(mesh)
    // A sheet has no thickness to scale by.
    for(const k of ['x','y','z'])box.s[k]=Math.max(box.s[k],1e-4)
    made.shapes[name]=boxed(mesh,box)
  }
  return made
}
// A baked thing in its own size, or stretched along its axes.
export function piece(name,color,mat=0,{at=vec(),q=ID,sx=1,sy=1,sz=1}={}){
  const {p,s}=pierShapes().boxes[name],middle=vec(p.x*sx,p.y*sy,p.z*sz).applyQuaternion(q).add(at)
  return part(middle.x,middle.y,middle.z,s.x*sx,s.y*sy,s.z*sz,color,mat,q,name)
}
