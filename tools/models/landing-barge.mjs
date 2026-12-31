import {Mesh,merge,sheet,steps,unit,vertex} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {Build,brick,cube,flat,lettering,links,loop,quad,random,rod,runs,spot} from './landing-kit.mjs'

// The stone barge of the tug, from its middle: bow along +X, water line at y 0.
// Hull and load keep to the boxes in barge-model.js, which stop shots.
const L=19,TOP=2.3,LOW=-.5,Z=5.2,RAKE=3,CHIN=1,PITCH=1.9
const ribs=Array.from({length:19},(_,i)=>(i-9)*PITCH)
// The same drawing of a side for both of them. `dir` points to the bow.
const sides=(b,finish,make)=>b.put(finish,make(1),make(-1).turned(1,Math.PI))
// Rivet heads: low pyramids whose corners lean, so that light rounds them off.
function heads(points,r=.026,lift=.014){
  const mesh=new Mesh(),n=[[1,0],[0,1],[-1,0],[0,-1]]
  for(const [x,y,z] of points){
    const tip=vertex([x,y,z+lift],[0,0,1],x,y),foot=n.map(([a,c])=>vertex([x+a*r,y+c*r,z],unit(a,c,.45),x+a*r,y+c*r))
    foot.forEach((v,i)=>mesh.tri(tip,v,foot[(i+1)%4]))
  }
  return mesh
}
// Where the hull begins at the height y: both ends are raked below the chin.
const end=y=>y>CHIN?L:L-RAKE*(CHIN-y)/(CHIN-LOW)
function shell(){
  const side=z=>[[-L,TOP,z],[L,TOP,z],[L,CHIN,z],[end(LOW),LOW,z],[-end(LOW),LOW,z],[-L,CHIN,z]],a=side(Z),mesh=new Mesh()
  const face=(p,n)=>{for(let i=2;i<p.length;i++)mesh.tri(...[p[0],p[i-1],p[i]].map(v=>vertex(v,n,n[0]?v[2]:v[0],n[1]&&!n[0]?v[2]:v[1])))}
  face([...a].reverse(),[0,0,1]);face(side(-Z),[0,0,-1])
  const across=(p,q,n)=>face([[...p,Z],[...q,Z],[...q,-Z],[...p,-Z]],n)
  across([-L,TOP],[L,TOP],[0,1,0]);across([L,TOP],[L,CHIN],[1,0,0]);across([L,CHIN],[end(LOW),LOW],unit(1.5,-3,0))
  across([-end(LOW),LOW],[-L,CHIN],unit(-1.5,-3,0));across([-L,CHIN],[-L,TOP],[-1,0,0])
  return mesh
}
const TYRES=[-14.2,-7.6,0,7.6,14.2]
const ring=(x,y,z,fine)=>kit.tubeMesh(kit.arc(.36,0,kit.TAU,fine?13:7).slice(0,-1).map(([a,c])=>[x+a,y+c,z]),.135,{n:fine?6:4,closed:true})

export function hull(fine){
  const b=new Build(fine)
  b.put(F.OWN,shell())
  // Frames outside the plating between two rubbing strakes, the upper one of timber.
  sides(b,F.OWN,()=>merge(...ribs.filter((_,i)=>fine||i%2<1).map(x=>cube(fine,[x,1.12,Z+.045],[.13,1.62,.09],.02))))
  sides(b,F.DARK_STEEL,()=>merge(cube(fine,[0,.32,Z+.07],[36,.13,.15],.03),cube(fine,[0,2.24,Z+.05],[38,.09,.12],.02)))
  sides(b,F.WOOD_TINT,()=>merge(...(fine?[-15.2,-9.12,-3.04,3.04,9.12,15.2]:[0]).map(x=>cube(fine,[x,1.98,Z+.1],[fine?6.04:36.4,.24,.2],.03))))
  sides(b,F.WHITE,dir=>merge(lettering('HB 14',.8,{x:dir*11.4,y:.72,z:Z+.094}),fine?marks(dir):new Mesh()))
  for(const s of [-1,1])b.put(F.TYRE,...TYRES.map(x=>ring(x+s*.95,1.22,s*(Z+.24),fine)))
  for(const s of [-1,1])b.put(F.DARK_STEEL,...[-3.1,3.1].map(z=>cube(fine,[s*(L+.09),1.62,z],[.2,1.3,.42],.04)))
  if(!fine)return b
  sides(b,F.OWN,()=>heads([...ribs.flatMap(x=>[-.13,.13].flatMap(d=>[.56,.82,1.08,1.34,1.6].map(y=>[x+d,y,Z]))),
    ...steps(-18.8,18.8,84).map(x=>[x,1.8,Z])]))
  // Slings of the tyres, rust below the frames, bare patches where quays rub.
  for(const s of [-1,1])b.put(F.RUSTY,...TYRES.flatMap(x=>[-1,1].map(d=>rod([x+s*.95+d*.05,1.5,s*(Z+.24)],[x+s*.95+d*.3,2.3,s*(Z+.06)],.017,5,false))))
  sides(b,F.RUSTY,dir=>merge(...ribs.filter((_,i)=>i%3===1).map((x,i)=>runs(x+.3,1.76,Z+.004+i*.0002,.5,.5+.12*(i%4),i+3+dir,4)),
    ...[-16.4,-5,3.4,10.2].map((x,i)=>spot(x,.75+.3*(i%2),Z+.003,.9,.36,i+5+dir))))
  sides(b,F.STEEL,dir=>merge(...[-11,-2.2,6.1].map((x,i)=>spot(x*dir,2.02,Z+.2015,1.5,.13,i+2))))
  // Rungs to the deck, and the name of the port on the stern.
  sides(b,F.STEEL,dir=>merge(...[.62,.92,1.22,1.52,1.82].map(y=>kit.tubeMesh([[dir*-17-.2,y,Z],[dir*-17-.2,y,Z+.15],[dir*-17+.2,y,Z+.15],[dir*-17+.2,y,Z]],.015,{n:5}))))
  b.put(F.WHITE,lettering('BREAKWATER',.36,{y:1.62,z:L+.006}).turned(1,-Math.PI/2),lettering('HB 14',.42,{y:1.6,z:L+.006}).turned(1,Math.PI/2))
  for(const s of [-1,1])b.put(F.OWN,heads(steps(-4.9,4.9,24).flatMap(z=>[[z,2.16,L],[z,1.1,L]])).turned(1,s*Math.PI/2))
  return b
}
// Draught marks near both ends, in decimetres.
const marks=dir=>merge(...[-1,1].flatMap(e=>[[.62,'10'],[.92,'12'],[1.22,'14'],[1.52,'16']].flatMap(([y,t])=>
  [lettering(t,.17,{x:e*17.72,y,z:Z+.012}),brick([e*18.1,y-.0,Z+.008],[.16,.03,.006])])))

// --- the load ---------------------------------------------------------------------------

const noise=random(7)
// Grabs of stone, dropped one beside the other. They fall away to the coaming.
const heap=(x,z)=>{
  const crest=.5+.5*Math.cos((x+1.2)*Math.PI/5.5),edge=Math.min(1,(4.1-Math.abs(z))/2.4),tail=Math.min(1,(16.5-Math.abs(x))/2.6)
  const bump=.07*Math.sin(x*2.3+z*1.7)+.05*Math.sin(x*4.1-z*3.3)
  return 2.62+Math.max(0,edge*tail)**.62*(.72+.36*crest+bump)
}
const ICO=(()=>{
  const g=1.618,v=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(p=>unit(...p))
  return {v,f:[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]}
})()
// A broken stone with flat faces, lying on (x,y,z).
function boulder(x,y,z,size,seed){
  const mesh=new Mesh(),f=random(seed+.37),turn=f(1)*kit.TAU,c=Math.cos(turn),s=Math.sin(turn),form=[1+.45*f(2),.62+.3*f(3),.75+.35*f(4)]
  const at=ICO.v.map((v,i)=>{const r=size*(.78+.42*f(i+9)),a=v[0]*r*form[0],d=v[2]*r*form[2];return [x+a*c-d*s,y+v[1]*r*form[1],z+a*s+d*c]})
  for(const [i,j,k] of ICO.f){
    const [p,q,o]=[at[i],at[j],at[k]],u=q.map((e,m)=>e-p[m]),w=o.map((e,m)=>e-p[m]),n=unit(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])
    if(n[1]<-.55)continue
    mesh.tri(...[p,q,o].map(v=>vertex(v,n,v[0]+v[1]*.3,v[2]+v[1]*.3)))
  }
  return mesh
}
// The heap itself: a net with uneven knots, every field of it a flat face of its
// own kind of stone, so that it reads as blocks lying close together.
function rubble(put,nx,nz,rough){
  const knot=(i,j)=>{
    const rim=j===0||j===nz||i===0||i===nx,k=i*37+j,x=-16.5+33*i/nx+(rim?0:.36*(noise(k)-.5)*33/nx),z=-4.1+8.2*j/nz+(rim?0:.5*(noise(k+7e3)-.5)*8.2/nz)
    return [x,heap(x,z)+(rim?0:rough*(noise(k+3e3)-.5)),z]
  }
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const [a,b,c,d]=[knot(i,j),knot(i,j+1),knot(i+1,j+1),knot(i+1,j)],mesh=new Mesh()
    for(const [p,q,o] of (i+j)%2?[[a,b,c],[a,c,d]]:[[a,b,d],[b,c,d]]){
      const u=q.map((e,m)=>e-p[m]),w=o.map((e,m)=>e-p[m]),n=unit(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])
      mesh.tri(...[p,q,o].map(v=>vertex(v,n,v[0],v[2])))
    }
    put(noise(i*91+j*13+40),mesh)
  }
}
const KINDS=[F.OWN,F.CONCRETE,F.SLATE,F.GRAVEL]
export function stone(fine){
  const b=new Build(fine),n=fine?205:36,kinds=KINDS.map(()=>[])
  rubble((r,mesh)=>kinds[r<.62?0:r<.82?3:r<.95?1:2].push(mesh),fine?56:22,fine?14:6,fine?.34:.3)
  for(let i=0;i<n;i++){
    const x=-16+32*((i*.61803+.05*noise(i))%1),z=-3.7+7.4*noise(i+500),size=(fine?.2:.36)+(fine?.3:.2)*noise(i+900)**2
    kinds[i%11===0?2:i%4===0?1:0].push(boulder(x,heap(x,z)+size*.2,z,size,i))
  }
  kinds.forEach((list,i)=>b.put(KINDS[i],merge(...list)))
  return b
}

// --- decks, coaming and gear ------------------------------------------------------------

const lying=(mesh,x,y,z)=>mesh.turned(0,Math.PI/2).moved(x,y,z)
function bitts(b,fine,x,z){
  b.put(F.OWN,cube(fine,[x,TOP+.03,z],[1.15,.06,.42],.015))
  for(const d of [-.33,.33])b.put(F.BLACK,kit.spin(fine?[[.12,0],[.12,.42],[.18,.45],[.18,.52],[.14,.56],[0,.57]]:[[.13,0],[.17,.5],[0,.55]],fine?10:6).moved(x+d,TOP+.05,z))
}
function coaming(b,fine){
  for(const s of [-1,1]){
    b.put(F.OWN,cube(fine,[0,2.66,s*4.16],[33.2,.74,.09],.015),cube(fine,[s*16.56,2.66,0],[.09,.74,8.4],.015))
    b.put(F.YELLOW,cube(fine,[0,3.05,s*4.18],[33.4,.05,.2],.015),cube(fine,[s*16.6,3.05,0],[.2,.05,8.5],.015))
    if(fine)b.put(F.OWN,...ribs.filter(x=>Math.abs(x)<16.5).map(x=>kit.plate([[0,0],[.34,0],[.03,.62],[0,.62]],{z0:-.012,z1:.012,back:true}).turned(1,s>0?-Math.PI/2:Math.PI/2).moved(x,TOP+.02,s*4.2)))
  }
}
function manhole(b,x,z){
  b.put(F.OWN,kit.spin([[.29,0],[.29,.1],[.33,.11],[.33,.15],[.28,.165],[0,.17]],10).moved(x,TOP+.01,z))
  b.put(F.STEEL,...[0,1,2,3].map(i=>{const a=i*kit.TAU/4+.5;return brick([x+Math.cos(a)*.31,TOP+.175,z+Math.sin(a)*.31],[.07,.05,.07])}),kit.tubeMesh([[x-.1,TOP+.17,z],[x-.1,TOP+.24,z],[x+.1,TOP+.24,z],[x+.1,TOP+.17,z]],.013,{n:5}))
}
export function deck(fine){
  const b=new Build(fine),up=[0,1,0],plate=(x0,x1,z0,z1,y=TOP+.012)=>quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],up)
  b.put(F.OWN,plate(-18.95,18.95,4.2,5.15),plate(-18.95,18.95,-5.15,-4.2),plate(16.6,18.95,-4.2,4.2),plate(-18.95,-16.6,-4.2,4.2))
  coaming(b,fine)
  for(const x of [-17.75,17.75])for(const z of [-3.55,3.55])bitts(b,fine,x,z)
  // Lamps on posts at both ends.
  for(const s of [-1,1])b.put(F.WHITE,rod([s*18.6,TOP,-1.7*s],[s*18.6,TOP+1.5,-1.7*s],.03,fine?7:4)).put(F.LAMP,cube(fine,[s*18.6,TOP+1.58,-1.7*s],[.13,.17,.13],.03))
  if(!fine)return b
  for(const s of [-1,1])for(const x of [-14.25,-4.75,4.75,14.25])manhole(b,x+s*.5,s*4.78)
  // Vents with a bent neck, seams of the deck plates, worn walkways.
  for(const s of [-1,1])for(const x of [-9.5,9.5])b.put(F.TINT,kit.tubeMesh(kit.curve([[x,TOP,s*4.45],[x,TOP+.5,s*4.45],[x+.12,TOP+.62,s*4.45],[x+.26,TOP+.5,s*4.45],[x+.26,TOP+.4,s*4.45]],2),.055,{n:7}))
  for(const s of [-1,1])b.put(F.DARK_STEEL,...ribs.filter((_,i)=>i%2).map(x=>brick([x,TOP+.014,s*4.68],[.03,.012,.92])))
  for(const s of [-1,1])b.put(F.RUSTY,...[-15,-8.2,-1.5,5.6,12.1].map((x,i)=>flat(spot(x,-s*4.72,0,1.3,.4,i+s+4),TOP+.0135)))
  b.put(F.STEEL,...[-1,1].map(s=>flat(spot(s*17.6,.4,0,1.5,2.3,s+9),TOP+.0138)))
  gear(b)
  // Stone that fell on the side decks.
  b.put(F.CONCRETE,...Array.from({length:9},(_,i)=>boulder(-15+30*noise(i+60),TOP+.05,(i%2?1:-1)*(4.4+.5*noise(i+80)),.06+.07*noise(i+70),i+300)))
  return b
}
function gear(b){
  // Bridle of chain to a ring on the tow line, which ends on the bitt amidships.
  for(const s of [-1,1]){
    b.put(F.GALVANISED,links([[18.7,TOP+.12,s*3],[20.1,TOP-.1,s*1.45],[21.5,TOP,s*.08]],.4,.034))
    b.put(F.BLACK,cube(true,[18.62,TOP+.08,s*3],[.4,.16,.26],.03))
  }
  b.put(F.STEEL,lying(loop(.13,.028,12,6),21.6,TOP,0))
  b.put(F.BLACK,kit.spin([[.17,0],[.17,.5],[.25,.54],[.25,.6],[.2,.65],[0,.66]],14).moved(17.7,TOP,0))
  b.put(F.ROPE,...[0,1,2].map(i=>lying(loop(.2,.045,11,4),17.7,TOP+.2+i*.085,0)))
  // Hand windlass with its drum of wire, a chest and a lifebuoy at the stern.
  const across=(profile,n)=>kit.spin(profile,n).turned(0,Math.PI/2)
  b.put(F.DARK_STEEL,across([[.05,-.42],[.24,-.42],[.24,-.38],[.14,-.36],[.14,.36],[.24,.38],[.24,.42],[.05,.42]],14).moved(-17.7,TOP+.42,0))
  b.put(F.GREEN,...[-.5,.5].map(z=>kit.plate([[-.34,0],[.34,0],[.1,.62],[-.1,.62]],{z0:-.02,z1:.02,back:true}).moved(-17.7,TOP+.01,z)),cube(true,[-17.75,TOP+.24,1.75],[.62,.46,1.1],.03))
  b.put(F.STEEL,loop(.3,.018,16,5).moved(-17.7,TOP+.42,.62),...[0,1].map(i=>rod([-.3,0,0],[.3,0,0],.013,5,false).turned(2,i*Math.PI/2).moved(-17.7,TOP+.42,.62)))
  b.put(F.ORANGE,kit.tubeMesh(kit.arc(.3,0,kit.TAU,17).slice(0,-1).map(([y,z])=>[-16.72,TOP+.42+y,-2.6+z]),.065,{n:7,closed:true}))
  b.put(F.ROPE,...[0,1,2,3].map(i=>lying(loop(.34-.02*(i%2),.034,13,4),17.6,TOP+.045+i*.055,-1.9)))
}
