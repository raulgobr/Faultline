import {Mesh,block,vertex} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'

// Plain versions of kit pieces, with the same names, options and frames. The airport
// has dozens of latches, handles, wipers and lamps, each a few centimetres long, and
// one file has to hold them all.
const TAU=Math.PI*2
// A box with sharp edges between two corners. `skip` leaves faces out that nobody
// sees, such as 'y-' for the bottom.
export function crate(x0,x1,y0,y1,z0,z1,skip=''){
  const mesh=new Mesh(),lo=[x0,y0,z0],hi=[x1,y1,z1]
  for(let a=0;a<3;a++)for(const s of [-1,1]){
    if(skip.includes('xyz'[a]+(s<0?'-':'+')))continue
    const i=(a+1)%3,j=(a+2)%3,n=[0,0,0]
    n[a]=s
    const at=(u,v)=>{
      const p=[0,0,0]
      p[a]=s<0?lo[a]:hi[a];p[i]=u?hi[i]:lo[i];p[j]=v?hi[j]:lo[j]
      return vertex(p,n,p[i],p[j])
    }
    mesh.quad(at(0,0),at(1,0),at(1,1),at(0,1))
  }
  return mesh
}
// `build` returns [[finish, mesh, mesh...], ...] in the frame of the kit piece.
const made=build=>({at,out,up,yaw,pitch,roll,scale,...own}={})=>
  kit.place(build(own).flatMap(([finish,...meshes])=>meshes.map(m=>[finish,m])),{at,out,up,yaw,pitch,roll,scale})
const hoop=(r,wire,n,sides=5)=>kit.tubeMesh(kit.arc(r,0,TAU,n).slice(0,-1),wire,{n:sides,closed:true})

export const fittings={
  hose:o=>kit.hose({ribs:0,...o}),
  headlamp:o=>kit.headlamp({...o,n:11}),
  beacon:o=>kit.beacon({flutes:8,n:10,...o}),
  fan:o=>kit.fan({blades:6,...o,n:Math.min(o.n??12,12)}),
  louvre:o=>kit.louvre({screws:false,...o}),
  latch:made(({w=.045,h=.13})=>[[F.DARK_STEEL,crate(-w/2,w/2,-h/2,h/2,0,.004,'z-')],[F.STEEL,block([0,-h*.06,.012],[w*.5,h*.66,.016],.005)]]),
  // A hinge is its pin between two leaves, whatever is behind them.
  hinge:made(({h=.1})=>[[F.STEEL,kit.bar([0,-h/2,.008],[0,h/2,.008],h*.085,6),crate(-h*.4,-.004,-h*.45,h*.45,0,.006,'z-'),crate(.004,h*.4,-h*.45,h*.45,0,.006,'z-')]]),
  grabHandle:made(({w=.24,r=.009,stand=.05,finish=F.STEEL})=>{
    const x=w/2,e=stand*.3
    return [[finish,kit.tubeMesh([[-x,0,0],[-x,0,stand-e],[-x+e,0,stand],[x-e,0,stand],[x,0,stand-e],[x,0,0]],r,{n:5,caps:false})]]
  }),
  wiper:made(({l=.55,arm=.46})=>[[F.BLACK,kit.turn([[.022,0],[.022,.02],[0,.022]],8),kit.bar([0,0,.018],[arm,0,.014],.007,4),crate(arm-l*.6,arm+l*.4,-.007,.007,.002,.014)]]),
  camera:made(({kind='bullet'})=>kind==='dome'?[[F.WHITE,kit.turn([[.07,0],[.07,.03],[.05,.036]],14)],[F.GLOSS_BLACK,kit.dome(.05,.045,12,3,.034)]]:
    [[F.WHITE,block([0,0,.16],[.075,.075,.19],.012),crate(-.045,.045,.038,.044,.06,.29),kit.bar([0,-.02,0],[0,-.02,.1],.016,6)],[F.GLOSS_BLACK,kit.turn([[.028,.255],[.028,.258],[0,.258]],12)]]),
  towHook:made(()=>[[F.STEEL,crate(-.05,.05,-.05,.05,0,.012,'z-'),hoop(.042,.012,12).turned(1,Math.PI/2).moved(0,0,.05)]]),
  valveWheel:made(({r=.09,spokes=4})=>[[F.RED,hoop(r,r*.1,16).moved(0,0,r*.5)],
    [F.STEEL,kit.bar([0,0,0],[0,0,r*.62],r*.16,8),...Array.from({length:spokes},(_,i)=>kit.bar([0,0,r*.5],[Math.cos(i/spokes*TAU)*r,Math.sin(i/spokes*TAU)*r,r*.5],r*.06,4,false))]]),
  ladder:made(({h=3,w=.42,step=.28,stand=.16})=>[[F.GALVANISED,
    ...[-1,1].flatMap(s=>[crate(s*w/2-.012,s*w/2+.012,0,h,stand-.03,stand+.03),...[.35,h-.35].map(y=>crate(s*w/2-.02,s*w/2+.02,y-.02,y+.02,0,stand-.03,'z-z+'))]),
    ...Array.from({length:Math.floor((h-.1)/step)},(_,i)=>kit.bar([-w/2,(i+.7)*step,stand],[w/2,(i+.7)*step,stand],.014,5,false))]]),
  antenna:made(({kind='car',h=.6})=>[[F.DARK_STEEL,kit.spin([[.024,0],[.024,.02],[.01,.06],[0,.06]],8)],[F.BLACK,kit.bar([0,.05,0],[0,h,0],kind==='radio'?.014:.005,5),
    ...kind==='radio'?[.55,.75].map(t=>kit.bar([-.22,h*t,0],[.22,h*t,0],.008,4)):[]]]),
  mudFlap:made(({w=.45,h=.42})=>[[F.RUBBER,crate(-w/2,w/2,-h,0,-.006,.006)],[F.STEEL,crate(-w/2,w/2,-.035,0,-.012,.012)]]),
  exhaustStack:made(({h=1.7,r=.055})=>[[F.STEEL,kit.spin([[r,0],[r,h*.82],[r*.82,h*.86],[r*.82,h],[r*.7,h],[r*.7,h*.9]],12)],[F.GALVANISED,kit.spin([[r*1.45,h*.22],[r*1.5,h*.23],[r*1.5,h*.7],[r*1.45,h*.71]],12)]]),
  extinguisher:made(({h=.5})=>[[F.RED,kit.spin([[h*.13,0],[h*.15,.02],[h*.15,h*.68],[h*.1,h*.8],[h*.04,h*.84]],12).moved(0,0,h*.16)],
    [F.BLACK,crate(-.02,.02,h*.84,h*.93,h*.1,h*.3),kit.tubeMesh([[0,h*.87,h*.28],[h*.14,h*.82,h*.28],[h*.17,h*.3,h*.18]],.009,{n:5})],[F.STEEL,crate(-h*.17,h*.17,h*.35,h*.39,0,h*.34)]]),
  tailLamp:made(({w=.3,h=.13,d=.035})=>[[F.BLACK,block([0,0,d*.3],[w,h,d*.6],.006)],
    ...[[-.46,.08,F.RED_LENS],[.1,.3,F.AMBER_LENS],[.32,.46,F.CLEAR]].map(([a,b,f])=>[f,block([(a+b)/2*w,0,d*.7],[(b-a)*w,h*.84,d*.6],.005)])]),
  markerLamp:made(({w=.1,h=.038,d=.022,finish=F.AMBER_LENS})=>[[F.BLACK,crate(-w/2,w/2,-h/2,h/2,0,d*.4,'z-')],[finish,block([0,0,d*.6],[w*.9,h*.8,d*.8],.005)]]),
  wingMirror:made(()=>[[F.BLACK,block([.2,0,0],[.2,.42,.1],.03)],[F.CHROME,crate(.115,.285,-.17,.17,.05,.053,'z-')],
    ...[.16,-.16].map(y=>[F.DARK_STEEL,kit.bar([0,y,0],[.13,y*.9,0],.012,5)])]),
  // A flood light: housing, lens and three bars before it.
  workLamp:made(({w=.11,h=.11,d=.08,lit=false})=>[[F.BLACK,block([0,0,-d/2],[w,h,d],Math.min(.012,d*.2)),
    ...[-.2,0,.2].map(x=>crate(x*w-.003,x*w+.003,-h*.44,h*.44,.004,.012,'z-'))],[lit?F.LAMP:F.CLEAR,crate(-w*.44,w*.44,-h*.4,h*.4,0,.004,'z-')]])
}
