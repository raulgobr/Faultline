import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,steps,vertex} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'
import {loft,ringOf,slab,cube,wire,latch,hinge,turned,aim,TAU} from './heli-forms.mjs'
import {head} from './heli-hull.mjs'

// Two turbines in cowlings on the roof, the gearbox between them, intakes with
// screens in front, exhausts with cooling fins behind.
const X=.9,Y=3.2,HW=.445,HH=.4
const cowl=[[-1.36,.93],[-1.3,1],[-1.1,1.02],[-.4,1.03],[.6,1.03],[1.3,1],[1.75,.92],[2.02,.8]]
const cowlRing=(z,k,n,grow=0)=>ringOf(X,Y,z,HW*k+grow,HH*k+grow,.6,n)
const face=(z,a,grow=0)=>{
  // A place on the cowling: a is the angle around it, 0 outwards, up at PI/2.
  let i=0
  while(i<cowl.length-2&&z>cowl[i+1][0])i++
  const [z0,k0]=cowl[i],[z1,k1]=cowl[i+1],k=k0+(k1-k0)*(z-z0)/(z1-z0),e=.6,p=v=>Math.sign(v)*Math.abs(v)**e
  const c=Math.cos(a),s=Math.sin(a),n=[Math.abs(c)**(2-e)*Math.sign(c)/HW,Math.abs(s)**(2-e)*Math.sign(s)/HH,0],l=Math.hypot(...n)
  return vertex([X+(HW*k+grow)*p(c),Y+(HH*k+grow)*p(s),z],n.map(x=>x/l))
}
const lay=(points,w,h=.002)=>{
  const mesh=new Mesh()
  for(let i=0;i<points.length-1;i++){
    const [p,q]=[points[i],points[i+1]],d=[0,1,2].map(k=>q[k]-p[k]),l=Math.hypot(...d)||1
    const side=(v)=>{const n=[v[3],v[4],v[5]];return [(n[1]*d[2]-n[2]*d[1])/l,(n[2]*d[0]-n[0]*d[2])/l,(n[0]*d[1]-n[1]*d[0])/l]}
    const at=(v,s)=>{const t=side(v);return vertex([0,1,2].map(k=>v[k]+v[3+k]*h+t[k]*s*w/2),[v[3],v[4],v[5]])}
    mesh.quad(at(p,-1),at(q,-1),at(q,1),at(p,1))
  }
  return mesh
}
export function engines(b,fine){
  const n=fine?28:8
  b.both('trim',F.TINT,loft((fine?cowl:[cowl[0],cowl[5],cowl[7]]).map(([z,k])=>cowlRing(z,k,n))))
  intake(b,fine)
  exhaust(b,fine)
  gearbox(b,fine)
  if(fine){cowlDetails(b);louvres(b)}
  else b.both('dark',F.GAP,slab([X+HW+.004,3.17,.55],[.012,.36,1.2],.002))
}
function intake(b,fine){
  const n=fine?28:8,z=-1.36,R=.35
  const lipRing=(dz,g)=>ringOf(X,Y,z+dz,HW*.93+g,HH*.93+g,.6,n)
  const mouth=(dz,r,e=1)=>ringOf(X,Y,z+dz,r,r*.94,e,n)
  // The lip rolls from the cowling into a round duct.
  b.both('trim',F.TINT,loft([lipRing(0,0),lipRing(-.035,-.012),mouth(-.045,R+.025,.8),mouth(-.02,R-.005,.92),mouth(.03,R-.02)],{towards:[0,0,-1]}))
  b.both('dark',F.DARK_STEEL,loft([mouth(.03,R-.02),mouth(.4,R-.07)],{inward:true}))
  b.both('dark',F.GAP,kit.turn([[R-.06,0],[0,0]],n).turned(1,Math.PI).moved(X,Y,z+.4))
  if(!fine)return
  // Screen of wires in a bolted ring, spinner and vanes behind it.
  const wires=[]
  for(let i=-7;i<=7;i++){
    const d=i*.044,h=Math.sqrt(Math.max(0,(R-.02)**2-d*d))
    if(h<.05)continue
    wires.push(wire([X+d,Y-h*.94,z+.012],[X+d,Y+h*.94,z+.012],.0036),wire([X-h,Y+d*.94,z+.018],[X+h,Y+d*.94,z+.018],.0036))
  }
  b.both('dark',F.STEEL,...wires)
  const v=[]
  for(let i=0;i<14;i++){const a=TAU*i/14;v.push(slab([0,.19,0],[.012,.22,.09],.002,[0,.5,0]).turned(2,a).moved(X,Y,z+.2))}
  b.both('dark',F.STEEL,...v)
  b.both('dark',F.ALUMINIUM,kit.dome(.1,.14,12,3).turned(1,Math.PI).moved(X,Y,z+.2))
  const bolts=new Mesh()
  for(let i=0;i<20;i++){const a=TAU*i/20;head(bolts,vertex([X+(R+.02)*Math.cos(a),Y+(R+.02)*.94*Math.sin(a),z-.043],[0,0,-1]),.0085)}
  b.both('dark',F.STEEL,bolts)
}
function exhaust(b,fine){
  const n=fine?16:6,a=[X+.02,Y-.01,1.92],e=[X+.32,Y+.05,2.62]
  // Hot pipe, a cooler shroud around its first half and a ring of fins.
  b.both('dark',F.DARK_STEEL,turned(a,e,[[.27,0],[.29,.1],[.285,.6],[.3,.74],[.3,.76],[.275,.76]],n))
  const inner=turned(a,e,[[.275,.76],[.25,.3],[0,.3]],n)
  b.both('dark',F.GAP,flipped(inner,a,e))
  if(!fine)return
  b.both('dark',F.DARK_STEEL,turned(a,e,[[.33,-.06],[.345,-.02],[.345,.3],[.33,.33],[.3,.33]],n))
  const fins=[]
  for(let i=0;i<15;i++)fins.push(aim(slab([0,.17,.36],[.006,.3,.05],.001).turned(1,TAU*i/15),a,e))
  b.both('dark',F.DARK_STEEL,...fins)
  for(const t of [.42,.5,.58,.66])b.both('dark',F.RUSTY,turned(a,e,[[.288,t],[.303,t+.01],[.288,t+.02]],n))
  b.both('dark',F.RUSTY,aim(kit.dome(.1,.3,9,3).turned(0,-Math.PI/2).moved(0,.3,0),a,e))
  const spokes=[]
  for(let i=0;i<5;i++)spokes.push(aim(slab([.17,.42,0],[.2,.09,.012],.002).turned(1,TAU*i/5),a,e))
  b.both('dark',F.DARK_STEEL,...spokes)
}
const flipped=mesh=>mesh.reversed()
function gearbox(b,fine){
  // The hump between the engines rises from the windscreen to the mast.
  const n=fine?14:5,keys=[[-2.35,.34,.02],[-2.2,.4,.12],[-1.8,.46,.3],[-1.2,.5,.45],[-.5,.52,.56],[.5,.52,.57],[1.3,.48,.5],[2.1,.4,.34],[2.7,.28,.14],[3,.18,.03]]
  const list=fine?keys:keys.filter((_,i)=>i%2===0||i===9)
  b.add('trim',F.TINT,loft(list.map(([z,w,h])=>Array.from({length:n+1},(_,i)=>{
    const a=Math.PI*i/n,p=v=>Math.sign(v)*Math.abs(v)**.62
    return [w*p(Math.cos(a)),3.06+h*p(Math.sin(a)),z]
  })),{closed:false}))
  b.add('trim',F.TINT,kit.spin([[.44,3.56],[.4,3.62],[.27,3.7],[.235,3.78],[.2,3.8],[0,3.8]],fine?28:10))
  if(!fine)return
  // Cooling air for the gearbox: a grille in the front of the hump.
  b.put('dark',kit.place(kit.louvre({w:.46,h:.19,blades:6,d:.03,finish:F.TINT}),{at:[0,3.315,-1.88],out:[0,.72,-1],up:[0,1,.72]}))
  const bolts=new Mesh()
  for(let i=0;i<18;i++){const a=TAU*i/18;head(bolts,vertex([.35*Math.sin(a),3.662,.35*Math.cos(a)],[.5*Math.sin(a),.85,.5*Math.cos(a)]),.011)}
  b.add('dark',F.STEEL,bolts)
}
function cowlDetails(b){
  const seams=[],heads=new Mesh()
  const loop=(z,a0,a1,n=14)=>steps(a0,a1,n).map(a=>face(z,a))
  const line=(a,z0,z1,n=6)=>steps(z0,z1,n).map(z=>face(z,a))
  for(const z of [-.98,.02,1.24])seams.push(lay(loop(z,-.75,2.6,18),.012))
  for(const a of [-.5,1.05])seams.push(lay(line(a,-1.28,1.98),.012))
  b.both('trim',F.GAP,...seams)
  for(const z of [-.95,-.01,.05,1.27])for(const a of steps(-.7,2.5,13))head(heads,face(z,a,.001),.006)
  for(const a of [-.44,1.11])for(const z of steps(-1.25,1.95,20))head(heads,face(z,a,.001),.006)
  b.both('trim',F.TINT,heads)
  // Toggle latches along the lower edge, hinges along the upper one.
  for(const z of [-.75,-.25,.3,.95,1.6]){
    const v=face(z,-.5,.001),h=face(z,1.05,.001)
    b.pair('trim',kit.place(latch(.036,.1),{at:[v[0],v[1],v[2]],out:[v[3],v[4],v[5]]}))
    b.pair('trim',kit.place(hinge(.06,.09),{at:[h[0],h[1],h[2]],out:[h[3],h[4],h[5]],up:[0,0,1]}))
  }
  // Oil sight glass, a drain mast and a small scoop.
  const v=face(-.62,.3)
  b.pair('trim',kit.place([[F.STEEL,kit.border(kit.circle(.045,18),kit.circle(.03,18),{z1:.012,bevel:.003})],[F.WINDOW,kit.disc(.03,0,.005,16)]],{at:[v[0],v[1],v[2]],out:[v[3],v[4],v[5]]}))
  const s=face(.9,1.3)
  b.pair('trim',kit.place([[F.TINT,loftScoop()],[F.GAP,kit.box(.13,.05,.004,[0,.03,.121],.001)]],{at:[s[0],s[1]-.004,s[2]],out:[0,0,-1],up:[s[3],s[4],s[5]]}))
}
const loftScoop=()=>loft([[.12,1],[.1,1],[-.05,.8],[-.2,.05]].map(([z,k])=>[[-.08,0,z],[-.08,.05*k,z],[-.06,.07*k,z],[.06,.07*k,z],[.08,.05*k,z],[.08,0,z]]),{closed:false})
function louvres(b){
  // A bank of slats on the outer flank breathes for the compressor.
  for(const [z0,w] of [[.12,.5],[.68,.5]]){
    b.both('trim',F.GAP,slab([X+HW*1.03+.001,3.17,z0+w/2],[.006,.36,w],.001))
    const slats=[]
    for(let i=0;i<9;i++)slats.push(cube([0,0,0],[.034,.007,w-.03]).turned(2,-.5).moved(X+HW*1.03+.014,3.02+i*.0375,z0+w/2))
    slats.push(slab([X+HW*1.03+.008,3.17,z0+.008],[.022,.375,.018],.003),slab([X+HW*1.03+.008,3.17,z0+w-.008],[.022,.375,.018],.003),
      slab([X+HW*1.03+.008,2.985,z0+w/2],[.022,.016,w],.003),slab([X+HW*1.03+.008,3.355,z0+w/2],[.022,.016,w],.003))
    // Black, or the whole bank flashes white when the sun stands behind the eye.
    b.both('dark',F.BLACK,...slats.slice(0,-4)).both('trim',F.TINT,...slats.slice(-4))
  }
}
