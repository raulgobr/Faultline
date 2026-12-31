import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,vertex,steps,cut} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'
import {foil,loft,ringOf,rod,slab,cube,wire,tube,turned,aim,bolt,SIDES,TAU} from './heli-forms.mjs'
import {head} from './heli-hull.mjs'

// A flat disc of six corners, for holes and lights.
const dot=r=>{const mesh=new Mesh(),at=i=>vertex([r*Math.cos(TAU*i/6),r*Math.sin(TAU*i/6),0],[0,0,1]);for(let i=1;i<5;i++)mesh.tri(at(0),at(i),at(i+1));return mesh}
// Stub wings with rocket pods, launch rails and a fuel tank; the gun under the
// nose; the guns in the doors.
const UP=[0,1,0],POD=[2.482,.847],R=.329,FRONT=-1.86,BACK=.16
export function wings(b,fine){
  const n=fine?10:3,row=x=>{const y=1.421-(x-1.963)*.075,z=-.777+(x-1.963)*.183;return {le:[x,y,z-.6],te:[x,y,z+.6],t:.165}}
  b.both('trim',F.TINT,foil([row(1.18),row(1.9),row(2.6),row(3.14),{...row(3.19),t:.05}],UP,{n}))
  pylon(b,fine)
  pod(b,fine)
  rail(b,fine)
  if(fine)wingDetails(b,row)
}
function wingDetails(b,row){
  const thick=t=>2.55*(.2969*Math.sqrt(t)-.126*t-.3516*t*t+.2843*t**3-.1036*t**4)*.165
  const heads=new Mesh(),slots=[],y=(x,k)=>1.421-(x-1.963)*.075+k
  for(const x of [1.42,1.9,2.32,2.7,3.04])for(let i=0;i<10;i++)for(const s of [1,-1]){
    const t=.07+i*.088,h=thick(t)
    head(heads,vertex([x,y(x,s*h),row(x).le[2]+t*1.2],[0,s,0]),.0062)
  }
  b.both('trim',F.TINT,heads)
  // Tread strips on the upper side: the crew climbs over the wing.
  for(let i=0;i<13;i++){const t=.16+i*.042;slots.push(slab([1.56,y(1.56,thick(t)+.002),row(1.56).le[2]+t*1.2],[.42,.005,.022],.0015,[0,0,-.075]))}
  b.both('dark',F.BLACK,...slots)
  // The strut below, its fittings, the seam of the folding joint.
  b.both('trim',F.TINT,foil([{le:[1.24,.93,-.98],te:[1.24,.93,-.8],t:.06},{le:[2.16,1.34,-.86],te:[2.16,1.34,-.68],t:.06}],UP,{n:7}))
  for(const [x,h,z] of [[1.3,.96,-.89],[2.1,1.3,-.77]])b.pair('dark',bolt({r:.022,at:[x,h,z-.1],out:[0,0,-1]}))
  b.both('trim',F.GAP,slab([2.03,y(2.03,.0785),-.77],[.012,.012,1.04],.002),slab([2.03,y(2.03,-.0785),-.77],[.012,.012,1.04],.002))
  b.both('dark',F.RUBBER,tube([[1.3,1.38,-.2],[1.7,1.33,-.13],[2.1,1.3,-.14],[2.42,1.24,-.3]],.014,6,5))
}
function pylon(b,fine){
  const n=fine?9:3
  for(const [x,y0,y1,l] of [[2.482,1.13,1.37,.86],[2.986,1.22,1.33,.98]])
    b.both('dark',F.TINT,foil([{le:[x,y0,-.62-l*.5],te:[x,y0,-.62+l*.5],t:.17},{le:[x,y1,-.6-l*.52],te:[x,y1,-.6+l*.52],t:.19}],[1,0,0],{n}))
  if(!fine)return
  for(const z of [-.93,-.4]){
    // Sway braces: two arms with screwed pads that hold the pod.
    for(const s of SIDES)b.both('dark',F.STEEL,rod([2.482+s*.07,1.19,z],[2.482+s*.2,1.115,z],.017,8),rod([2.482+s*.185,1.175,z],[2.482+s*.17,1.085,z],.011,7),kit.spin([[.03,0],[.03,.012],[0,.012]],10).turned(2,-s*.55).moved(2.482+s*.168,1.085,z))
    b.both('dark',F.DARK_STEEL,slab([2.482,1.16,z],[.05,.09,.07],.008))
  }
  const heads=new Mesh()
  for(const z of steps(-.9,-.35,9))for(const y of [1.2,1.31])for(const s of SIDES)head(heads,vertex([2.482+s*(.0865*(1-Math.abs(z+.62)*.85)),y,z],[s,0,0]),.006)
  b.both('dark',F.TINT,heads)
}
// Nineteen tubes in a honeycomb. Most hold a rocket, some have fired.
const tubes=[[0,0],...Array.from({length:6},(_,i)=>[.124*Math.cos(TAU*i/6),.124*Math.sin(TAU*i/6)]),
  ...Array.from({length:12},(_,i)=>[.246*Math.cos(TAU*(i+.5)/12),.246*Math.sin(TAU*(i+.5)/12)])]
function pod(b,fine){
  const n=fine?20:7,[x,y]=POD,along=(m,z=0)=>m.moved(x,y,z)
  b.both('trim',F.TINT,along(kit.turn([[R*.9,FRONT],[R*.985,FRONT+.03],[R,FRONT+.1],[R,BACK-.4],[R*.96,BACK-.18],[R*.8,BACK]],n)))
  const faceOf=(z,out,r)=>{
    const mesh=new Mesh()
    for(let i=0;i<n;i++){
      const at=(k,q)=>{const a=TAU*k/n;return vertex([q*Math.cos(a),q*Math.sin(a),z],[0,0,out],q*Math.cos(a),q*Math.sin(a))}
      for(const [p,q] of [[0,.4],[.4,.75],[.75,1]])mesh.quad(at(i,r*p),at(i+1,r*p),at(i+1,r*q),at(i,r*q))
    }
    return mesh
  }
  if(!fine){
    b.both('dark',F.DARK_STEEL,along(faceOf(FRONT+.004,-1,R*.9)),along(faceOf(BACK-.002,1,R*.8)))
    b.both('dark',F.GAP,...tubes.slice(1,7).map(([u,v])=>along(kit.turn([[.045,0],[0,0]],6).turned(1,Math.PI).moved(u*1.3,v*1.3,FRONT-.002))))
    return
  }
  // Open mouths in front; behind, where nobody looks into them, dark discs.
  const z=FRONT+.006,sides=8,ring=(u,v,r)=>Array.from({length:sides},(_,i)=>[u+r*Math.cos(TAU*i/sides),v+r*Math.sin(TAU*i/sides)])
  b.both('dark',F.TINT,along(tubes.reduce((m,[u,v])=>cut(m,ring(u,v,.047))[1],faceOf(z,-1,R*.9))),along(faceOf(BACK-.004,1,R*.8)))
  for(const [i,[u,v]] of tubes.entries()){
    if(i<13)b.both('dark',F.GAP,along(kit.turn([[.043,BACK-.001],[0,BACK-.001]],6,{inward:true}).moved(u*.87,v*.87,0)))
    b.both('dark',F.GAP,along(kit.turn([[.047,z],[.047,z+.2],[0,z+.2]],sides,{inward:true}).moved(u,v,0)))
    b.both('dark',F.STEEL,along(kit.turn([[.047,z-.001],[.0545,z-.006]],sides,{inward:true}).moved(u,v,0)))
  }
  tubes.forEach(([u,v],i)=>{
    if([4,9,15].includes(i))return
    const nose=[[.034,.12],[.034,.05],[.026,.012],[.012,-.034],[0,-.045]].map(([r,z])=>[r,FRONT+z])
    b.both('dark',F.OLIVE,along(kit.turn(nose.slice(1,3),8,{inward:true}).moved(u,v,0)))
    b.both('dark',i%3?F.YELLOW:F.STEEL,along(kit.turn(nose.slice(2),8,{inward:true}).moved(u,v,0)))
  })
  // Bands with clamps, lugs, stencilled stripe, plug and cable to the pylon.
  for(const z of [-1.45,-.93,-.4])b.both('trim',F.TINT,along(kit.turn([[R,z-.02],[R+.008,z-.014],[R+.008,z+.014],[R,z+.02]],n)))
  b.both('dark',F.YELLOW,along(kit.turn([[R+.0012,-1.66],[R+.0012,-1.625]],n)))
  b.both('dark',F.RUBBER,tube([[x+.05,y+R-.01,-.18],[x+.07,1.24,-.12],[x+.04,1.32,-.25]],.013,6,5))
  const bolts=new Mesh()
  for(const z of [-1.8,-.02])for(let i=0;i<16;i++){const a=TAU*i/16,q=z<-1?R*.995:R*.93;head(bolts,vertex([x+q*Math.cos(a),y+q*Math.sin(a),z],[Math.cos(a),Math.sin(a),0]),.0068)}
  b.both('dark',F.STEEL,bolts)
}
// One guided missile on each outer rail, with a clear seeker and four fins.
function rail(b,fine){
  const n=fine?14:6,x=2.986,y=1.075,r=.082,put=m=>m.moved(x,y,0)
  b.both('dark',F.TINT,slab([x,1.2,-.52],[.075,.075,1.35],.012))
  b.both('dark',F.WHITE,put(kit.turn([[r,-1.27],[r,.32]],n)))
  b.both('dark',F.YELLOW,put(kit.turn([[r+.001,-1.1],[r+.001,-1.04]],n)))
  b.both('dark',F.DARK_STEEL,put(kit.turn([[r*.8,-1.4],[r,-1.27]],n,{inward:false})),put(kit.turn([[r,.32],[r*.86,.36],[0,.36]],n)))
  b.both('dark',F.WINDOW,put(kit.dome(r*.8,.075,n,4).turned(1,Math.PI).moved(0,0,-1.4)))
  const fin=(z,span,c)=>[0,1,2,3].map(i=>put(foil([{le:[0,r*.9,z],te:[0,r*.9,z+c],t:.012},{le:[0,r+span,z+c*.45],te:[0,r+span,z+c],t:.006}],[1,0,0],{n:fine?4:2}).turned(2,TAU*(i+.5)/4)))
  b.both('dark',F.GREY,...fin(.08,.13,.22),...(fine?fin(-1.02,.07,.13):[]))
  if(!fine)return
  for(const z of [-.95,-.1])b.both('dark',F.STEEL,slab([x,1.162,z],[.11,.026,.06],.006))
  b.both('dark',F.STEEL,put(kit.turn([[r+.0015,-.62],[r+.003,-.616],[r+.003,-.604],[r+.0015,-.6]],n)))
}
export function fuelTank(b,fine){
  // Only on the left: a slim tank between the pod and the ship.
  const n=fine?28:8,x=-1.79,y=.9,m=kit.turn([[0,-2.02],[.05,-2],[.12,-1.9],[.185,-1.72],[.215,-1.45],[.22,-1.1],[.22,-.45],[.2,-.12],[.13,.16],[.05,.32],[0,.34]],n,{inward:false})
  b.add('trim',F.TINT,m.moved(x,y,0))
  b.add('dark',F.TINT,foil([{le:[x,1.08,-1.2],te:[x,1.08,-.45],t:.1},{le:[x,1.38,-1.22],te:[x,1.38,-.4],t:.12}],[1,0,0],{n:fine?8:3}))
  if(!fine)return
  for(const z of [-1.42,-.62])b.add('trim',F.GAP,kit.turn([[.2215,z-.005],[.2215,z+.005]],n).moved(x,y,0))
  b.add('dark',F.STEEL,kit.disc(.04,0,.012,14).turned(0,-Math.PI/2).moved(x,y+.215,-1.6))
  b.add('dark',F.RED,kit.turn([[.2212,-1.75+.2],[.2212,-1.75+.225]],n).moved(x,y,0))
}
// ---- The gun under the nose ------------------------------------------------
const C=[0,1.032,-4.246]
export function turret(b,fine){
  const n=fine?18:7
  b.add('turret',F.DARK_STEEL,kit.spin([[.33,1.0],[.36,1.0],[.36,1.05],[.31,1.09],[0,1.09]],n).moved(0,0,C[2]))
  b.add('turret',F.TINT,...SIDES.map(s=>loft([[-.2,.09,.05],[-.12,.15,.055],[.1,.17,.055],[.24,.1,.05]].map(([z,h,w])=>ringOf(s*.2,.95,C[2]+z,w,h,.6,fine?10:5)),{caps:true})))
  if(!fine)return
  const bolts=new Mesh()
  for(let i=0;i<14;i++){const a=TAU*i/14;head(bolts,vertex([.345*Math.sin(a),.999,C[2]+.345*Math.cos(a)],[0,-1,0]),.01)}
  b.add('turret',F.STEEL,bolts)
  for(const s of SIDES)b.put('turret',kit.place([[F.STEEL,merge(kit.disc(.06,0,.02,12),...[0,1,2,3,4,5].map(i=>kit.disc(.009,.02,.028,6).moved(.042*Math.cos(TAU*i/6),.042*Math.sin(TAU*i/6),0)))]],{at:[s*.255,.969,C[2]],out:[s,0,0]}))
  // Links of the feed chute curl from the belly into the gun.
  const path=kit.curve([[.3,1.12,-3.96],[.36,.98,-4.0],[.32,.84,-4.12],[.2,.82,-4.24],[.1,.9,-4.3]],5)
  path.slice(0,-1).forEach((p,i)=>b.add('turret',i%2?F.DARK_STEEL:F.STEEL,aim(cube([0,.016,0],[.135,.036,.05]),p,path[i+1])))
  b.add('turret',F.RUBBER,tube([[-.16,1.1,-4.0],[-.24,.96,-4.0],[-.2,.88,-4.14],[-.09,.94,-4.24]],.013,6,6))
}
export function chinGun(b,fine){
  const n=fine?16:6,y=.969,z=v=>C[2]-v,run=(p,at=0,h=0,m=n)=>turned([at,y+h,C[2]],[at,y+h,C[2]-1],p,m)
  // Receiver, cradle, three barrels in two clamps, muzzle ring.
  b.add('gun',F.TINT,slab([0,y,z(-.02)],[.25,.2,.46],.025),slab([0,y,z(.32)],[.19,.17,.26],.02))
  b.add('gun',F.DARK_STEEL,run([[.09,.42],[.098,.44],[.098,.62],[.085,.64],[.075,.7],[0,.7]]))
  for(let i=0;i<3;i++){const a=TAU*i/3+.5;b.add('gun',F.DARK_STEEL,run([[.024,.62],[.022,1.3],[.021,1.46],[.0145,1.46],[.0145,1.3]],.048*Math.cos(a),.048*Math.sin(a),fine?10:5))}
  for(const d of [.92,1.36])b.add('gun',F.STEEL,run([[.02,d],[.082,d],[.086,d+.006],[.086,d+.03],[.082,d+.036],[.02,d+.036]]))
  if(!fine)return
  b.add('gun',F.STEEL,rod([0,y,z(.6)],[0,y,z(1.4)],.014,8))
  for(let i=0;i<5;i++)b.add('gun',F.STEEL,run([[.097,.45+i*.034],[.105,.46+i*.034],[.097,.47+i*.034]]))
  const slots=[]
  for(const s of SIDES)for(let i=0;i<5;i++)slots.push(slab([s*.126,y+.01,z(.14-i*.075)],[.003,.1,.034],.001))
  b.add('gun',F.GAP,...slots)
  for(const s of SIDES)for(const [h,d] of [[.075,.16],[.075,-.2],[-.075,.16],[-.075,-.2]])b.put('gun',bolt({r:.011,at:[s*.125,y+h,z(d)],out:[s,0,0]}))
  b.add('gun',F.BLACK,rod([.06,y-.13,z(-.1)],[.06,y-.13,z(.42)],.03,12))
  b.add('gun',F.CHROME,rod([.06,y-.13,z(.42)],[.06,y-.13,z(.54)],.016,9))
}
// ---- Door gun --------------------------------------------------------------
export const DOOR=[1.709,2.033,-.097]
export function doorGun(b,fine,s){
  const n=fine?14:6,[x,y]=[s*DOOR[0],DOOR[1]],line=(p,m=n,dx=0,dy=0)=>turned([x+dx,y+dy,0],[x+dx,y+dy,-1],p,m)
  b.add('door',F.DARK_STEEL,slab([x,y,-.13],[.12,.15,.62],.012),slab([x,y+.09,-.16],[.105,.045,.4],.01))
  b.add('door',F.DARK_STEEL,line([[.055,.44],[.055,.46],[.05,.47],[.05,1.02],[.034,1.05],[.024,1.06],[.024,1.34],[.034,1.35],[.036,1.47],[.022,1.49],[.013,1.49],[.013,1.4]]))
  b.add('door',F.OLIVE,slab([x+s*.17,y-.1,-.12],[.17,.26,.36],.014))
  if(!fine)return
  const holes=[]
  for(let i=0;i<7;i++)for(let k=0;k<6;k++){const a=TAU*(k+(i%2)*.5)/6;holes.push(dot(.0105).turned(1,Math.PI/2).moved(.0512,0,0).turned(2,a).moved(x,y,-.5-i*.074))}
  b.add('door',F.GAP,...holes)
  // Two grips with triggers, sights, cocking handle, belt of cartridges.
  for(const d of SIDES)b.add('door',F.BLACK,rod([x+d*.075,y-.07,.24],[x+d*.075,y+.07,.24],.017,9))
  b.add('door',F.STEEL,slab([x,y+.075,.235],[.19,.018,.03],.004),slab([x,y-.075,.235],[.19,.018,.03],.004),slab([x,y,.2],[.05,.1,.03],.006),
    slab([x,y+.13,-.98],[.012,.07,.03],.003),slab([x,y+.13,.05],[.05,.06,.012],.003),rod([x-s*.06,y+.02,-.05],[x-s*.12,y+.02,-.05],.009,7))
  const belt=kit.curve([[x+s*.17,y+.03,-.12],[x+s*.15,y+.1,-.12],[x+s*.1,y+.09,-.12],[x+s*.06,y+.05,-.12]],4)
  belt.forEach(([p,q,r])=>{b.add('door',F.BRASS,wire([p,q,r-.045],[p,q,r+.03],.0078,5));b.add('door',F.COPPER,turned([p,q,r-.045],[p,q,r-.07],[[.006,0],[0,.025]],4))})
  b.add('door',F.STEEL,...SIDES.map(d=>slab([x+s*.17+d*.055,y+.035,-.12],[.012,.018,.3],.003)))
  b.add('door',F.YELLOW,slab([x+s*.256,y-.08,-.12],[.002,.03,.22],.001))
  b.put('door',bolt({r:.016,at:[x-s*.062,y-.02,-.16],out:[-s,0,0]}))
}
// The arm in the opening that carries it: does not move with the gun.
export function doorMount(b,fine){
  const [x,y]=DOOR,n=fine?12:5
  b.both('dark',F.BLACK,rod([1.2,1.08,-.02],[1.66,1.72,-.097],.028,n),rod([1.2,1.5,-.42],[1.64,1.7,-.12],.02,n))
  b.both('dark',F.STEEL,rod([x,1.68,-.097],[x,y-.085,-.097],.027,n),slab([x-.02,1.71,-.097],[.13,.05,.09],.01))
  if(!fine)return
  b.both('dark',F.DARK_STEEL,...SIDES.map(d=>slab([x+d*.07,y-.03,-.12],[.012,.13,.1],.004)),slab([x,y-.095,-.12],[.15,.014,.1],.004))
  b.pair('dark',bolt({r:.017,at:[x+.077,y-.02,-.12],out:[1,0,0]}))
}
