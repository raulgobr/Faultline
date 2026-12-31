import {Mesh,bar,rounded,steps,strip,sweep,vertex} from '../../src/game/automotive-mesh.js'
import {plate} from './kit.mjs'
import {bench,rail} from './ferry-deck.mjs'
import {Build,F,can,cube,disc,door,ladder,lampOf,lifeRing,louvre,onWall,pipe,rod,slab,torus,turned,vent} from './ferry-kit.mjs'

// The bays of the passengers' saloon with their piece of the top deck. Built for
// the side at +Z, x from the middle of the bay, otherwise in the ship's frame.
const L=6,W=3.8,FLOOR=5.625,HEAD=8.04,TOP=8.26,EDGE=4.2,LOW=5.55,both=[-1,1]
// Panes sit where the material of a deckhouse lights its windows at night.
const PANE=[1.2,1.08],SILL=6.46
const box=(w,h,r,x=0,y=0,n=3)=>{
  const four=[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
  return r?rounded(four,r,n):four
}
const loop=(w,h,r,z,n=3)=>box(w,h,r,0,0,n).map(([p,q])=>vertex([p,q,z],[0,0,1]))
// A pane of the part's own material: `low` and `high` are the ends of the part.
export function lit(w,h,y,low,high){
  const m=new Mesh(),at=(p,q)=>vertex([p*w/2,q*h/2,0],[0,0,1],p*.5+.5,(y+q*h/2-low)/(high-low))
  m.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  return m
}
// Frame, seal, glass and rain hood of one window, around its own middle.
export function pane(w,h,{fine,r=.13,n=3,frame=F.ALUMINIUM,hood=true,split=false}){
  const b=new Build(fine)
  b.add(frame,sweep(loop(w,h,fine?r:0,0,n),fine?bar(.085,.035):strip(.12,.03),{closed:true}))
  if(!fine)return b
  b.add(F.RUBBER,sweep(loop(w-.07,h-.07,r*.8,-.03,n),strip(.05,.02),{closed:true})).add(F.CLEAR,slab(w-.06,h-.06,-.03,r*.8,2))
  if(split)b.add(frame,cube(0,h*.22,-.01,w-.05,.045,.05)).add(F.STEEL,cube(0,h*.22-.05,.02,.12,.03,.03))
  if(hood)b.add(F.TINT,cube(0,h/2+.085,.06,w+.14,.016,.12,'-z'))
  return b
}
function side(b,fine,holes){
  const y0=FLOOR+.02,all=[-2.25,-.75,.75,2.25].filter(x=>holes.includes(x)),mid=SILL+PANE[1]/2,wall=[[-L/2,y0],[L/2,y0],[L/2,HEAD],[-L/2,HEAD]]
  if(fine)b.add(F.TINT,plate(wall,{z0:W-.08,z1:W,holes:all.map(x=>box(PANE[0],PANE[1],.13,x,mid)),back:true}))
  else b.add(F.TINT,cube(0,(y0+HEAD)/2,W-.04,L,HEAD-y0,.08,'-z-x+x-y+y'))
  for(const [i,x] of all.entries()){
    b.take(pane(PANE[0],PANE[1],{fine,split:i%2===0}),onWall('+z',x,mid,W))
    if(!fine)b.add(F.OWN,lit(PANE[0],PANE[1],mid,LOW,LOW+2.5).moved(x,mid,W+.006))
  }
  if(!fine){b.add(F.WOOD,cube(0,SILL-.2,W+.02,L,.08,.04,'-z-x+x'));return}
  // A varnished rubbing strip, panels under the windows, a gutter, a hand rail.
  b.add(F.WOOD,cube(0,SILL-.17,W+.022,L,.09,.044,'-z-x+x')).add(F.TINT,cube(0,y0+.07,W+.012,L,.14,.024,'-z-x+x'),cube(0,HEAD-.09,W+.02,L,.03,.04,'-z-x+x'))
  for(const x of all)b.add(F.TINT,sweep(box(1.24,.44,.03,x,y0+.4,1).map(([p,q])=>vertex([p,q,W],[0,0,1])),bar(.045,.018),{closed:true}))
  for(const x of [-3,-1.5,0,1.5,3])b.add(F.TINT,cube(Math.max(-2.985,Math.min(2.985,x)),(y0+HEAD)/2,W+.004,.03,HEAD-y0,.01,'-z-y+y'))
}
// Floor, ceiling with its lamps, benches, and luggage racks behind the panes.
function room(b,fine,seats){
  if(!fine)return
  b.add(F.TILE,cube(0,FLOOR+.012,1.86,L,.02,3.72,'-y-x+x-z+z')).add(F.CREAM,cube(0,HEAD-.03,1.86,L,.02,3.72,'+y-x+x-z+z'))
  for(const x of [-1.5,1.5])b.add(F.LAMP,cube(x,HEAD-.07,1.9,1.1,.05,.12,'+y')).add(F.ALUMINIUM,cube(x,HEAD-.055,1.9,1.2,.04,.2,'+y'))
  for(const x of seats)bench(b,x,FLOOR+.02,2.75,false)
  b.add(F.BRASS,rod([-3,FLOOR+1.95,1.75],[3,FLOOR+1.95,1.75],.018,6))
  for(const x of [-2,0,2])b.add(F.BRASS,rod([x,FLOOR,1.75],[x,HEAD-.03,1.75],.02,6))
}
// The deck over the saloon with its gutter and rail.
function roof(b,fine,to=L/2){
  const l=to+L/2,mid=(to-L/2)/2
  b.add(F.GREY,cube(mid,TOP-.02,EDGE/2,l,.04,EDGE,'-y-x-z+z')).add(F.TINT,cube(mid,(HEAD+TOP)/2,EDGE-.02,l,TOP-HEAD,.04,'-z-x+x'),cube(mid,HEAD,(EDGE+W)/2,l,.01,EDGE-W,'+y-x+x-z+z'))
  rail(b,[-L/2,TOP,EDGE-.15],[to>L/2?to-.2:to,TOP,EDGE-.15],fine,{high:.98})
  if(!fine)return
  b.add(F.TINT,cube(mid,TOP+.02,EDGE-.02,l,.06,.05,'-y-x+x'),cube(mid,HEAD+.03,EDGE+.01,l,.05,.03,'-z-x+x'))
  for(const x of [-3,-1.5,0,1.5,3])b.add(F.GREY,cube(Math.max(-2.98,x),TOP+.002,EDGE/2,.035,.01,EDGE-.1,'-y'))
  b.add(F.GREY,cube(mid,TOP+.002,2.4,l,.01,.035,'-y'))
  // A brass scupper and a pipe that leads the rain down.
  b.add(F.GALVANISED,pipe([[-2.9,HEAD+.05,EDGE-.1],[-2.9,HEAD-.12,EDGE-.14],[-2.9,HEAD-.32,W+.07],[-2.9,FLOOR+.1,W+.07]],.035,7))
  for(const y of [.4,1.5])b.add(F.STEEL,cube(-2.9,FLOOR+y,W+.05,.13,.03,.1))
}
// A cowl ventilator, its red mouth to the wind.
export function cowl(b,x,z,{y=TOP,h=1.05,r=.2,fine=true,way=1}={}){
  const n=fine?12:6
  b.add(F.WHITE,turned([[r*.82,0],[r*.82,.05],[r*.62,.08],[r*.62,h*.6]],[x,y,z],n))
  const k=steps(0,1,fine?6:3).map(t=>{const a=t*Math.PI/2;return vertex([x+way*r*1.1*(1-Math.cos(a)),y+h*.6+r*1.1*Math.sin(a),z],[way*-Math.cos(a),Math.sin(a),0])})
  const grow=t=>r*(.62+.55*t*t),m=new Mesh(),rings=k.map((v,i)=>Array.from({length:n+1},(_,j)=>{
    const a=2*Math.PI*j/n,g=grow(i/(k.length-1)),u=[v[3],v[4],0],c=Math.cos(a),s=Math.sin(a)
    return vertex([v[0]+u[0]*c*g,v[1]+u[1]*c*g,v[2]+s*g],[u[0]*c,u[1]*c,s])
  }))
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++)m.quad(rings[i-1][j],rings[i][j],rings[i][j+1],rings[i-1][j+1])
  const tip=k.at(-1),g=grow(1)
  b.add(F.WHITE,m).add(F.RED,disc([tip[0]-way*.02,tip[1],z],g*.97,'x',n,way))
  if(fine)b.add(F.GAP,disc([tip[0]-way*.012,tip[1],z],g*.55,'x',n,way)).add(F.WHITE,torus([tip[0],tip[1],z],g,.018,'x',n,4))
}
const locker=(b,x,z,w,fine)=>{
  b.add(F.WHITE,cube(x,TOP+.27,z,w,.5,.62,'-y')).add(F.ORANGE,cube(x,TOP+.545,z,w+.06,.05,.68))
  if(fine)b.add(F.STEEL,...[-.3,.3].map(k=>cube(x+k*w,TOP+.5,z+.325,.05,.12,.02))).add(F.BLACK,cube(x,TOP+.3,z+.312,w*.5,.09,.006,'-z'))
}

export function windowBay(fine){
  const b=new Build(fine)
  side(b,fine,[-2.25,-.75,.75,2.25])
  room(b,fine,[-1.5,0,1.5])
  roof(b,fine)
  bench(b,1.9,TOP,1.25,fine)
  bench(b,.2,TOP,1.25,fine)
  if(!fine){b.add(F.WHITE,can([-2.1,TOP+.3,1.5],.22,.6,7));return b}
  b.take(vent([-2.1,TOP,1.5],{h:.72,r:.26})).take(vent([-1.4,TOP,.62],{h:.5,r:.18}))
  b.take(lifeRing(),m=>m.moved(2.6,TOP+.52,EDGE-.1)).take(lampOf(),onWall('+z',0,HEAD-.24,W))
  b.add(F.GALVANISED,cube(0,TOP+.05,.35,L,.04,.2,'-x+x')).add(F.RUBBER,...[-.06,-.02,.02,.06].map(z=>rod([-3,TOP+.08,.35+z],[3,TOP+.08,.35+z],.014,4)))
  return b
}
// Two doors to the walkway, a plate with the rules, a skylight on the roof.
export function doorBay(fine){
  const b=new Build(fine)
  side(b,fine,[-2.25,2.25])
  room(b,fine,[-1.6,1.6])
  roof(b,fine)
  for(const s of both)b.take(door({fine,color:F.WOOD,wheel:false,w:.86,h:1.96}),onWall('+z',s*.5,FLOOR+1.06,W-.02))
  b.add(F.GLOSS_BLACK,cube(0,TOP+.36,1.1,1.5,.05,1)).add(F.WHITE,cube(0,TOP+.16,1.1,1.6,.36,1.1,'-y'))
  if(!fine)return b
  for(const x of [-.4,0,.4])b.add(F.ALUMINIUM,cube(x,TOP+.4,1.1,.03,.03,1.02))
  b.take(lampOf(),onWall('+z',0,HEAD-.24,W))
  b.add(F.BLUE,cube(1.28,FLOOR+1.42,W+.02,.44,.6,.02,'-z')).add(F.WHITE,cube(1.28,FLOOR+1.6,W+.032,.34,.05,.004,'-z'),cube(1.28,FLOOR+1.42,W+.032,.34,.2,.004,'-z'),cube(1.28,FLOOR+1.24,W+.032,.34,.05,.004,'-z'))
  b.take(lifeRing(),onWall('+z',-1.3,FLOOR+1.42,W))
  b.add(F.GALVANISED,cube(2.2,TOP+.36,1,.95,.62,.8,'-y')).take(louvre(.7,.44),onWall('+z',2.2,TOP+.38,1.4)).take(louvre(.6,.44),onWall('-x',1.72,TOP+.38,1))
  b.add(F.TINT,pipe([[2.6,TOP+.3,1.4],[2.9,TOP+.3,1.4],[2.9,TOP,1.4]],.06,8))
  return b
}
// The last bay of the saloon, its end wall towards the benches. `way` as for the
// portal of the car deck.
export function endBay(fine,way){
  const b=new Build(fine),x=L/2,y0=FLOOR+.02,mid=SILL+PANE[1]/2,z=2.85
  side(b,fine,[-2.25,-.75,.75,2.25])
  room(b,fine,[-1.5,0,1.5])
  roof(b,fine,L/2+1)
  // End wall, a wide window and one leaf of a double door.
  const wall=plate([[-W,y0],[0,y0],[0,HEAD],[-W,HEAD]],{z0:-.08,z1:0,holes:fine?[box(1.46,PANE[1],.13,-z,mid)]:[],back:fine})
  b.add(F.TINT,wall.turned(1,Math.PI/2).moved(x,0,0))
  b.take(pane(1.46,PANE[1],{fine,split:true}),onWall('+x',x,mid,z))
  if(!fine)b.add(F.OWN,lit(1.46,PANE[1],mid,LOW,LOW+2.5).turned(1,Math.PI/2).moved(x+.006,mid,z))
  b.take(door({fine,color:F.WOOD,wheel:false,w:.8,h:1.96}),onWall('+x',x-.02,FLOOR+1.06,.46))
  rail(b,[x+.8,TOP,EDGE-.15],[x+.8,TOP,0],fine,{high:.98})
  b.add(F.TINT,cube(x+1-.02,(HEAD+TOP)/2,EDGE/2,.04,TOP-HEAD,EDGE,'-x-z'),cube(x+.5,HEAD,EDGE/2,1,.01,EDGE,'+y-x+x-z+z'))
  cowl(b,-2.2,3.25,{fine})
  locker(b,1.2,3.42,1.5,fine)
  if(fine){
    b.add(F.TINT,ladder([x+.66,FLOOR,3.3],[x+.66,TOP+.9,3.3],[0,0,1],{wide:.46}))
    b.take(lampOf(),onWall('+x',x,HEAD-.2,1.4)).take(lampOf(),onWall('+z',0,HEAD-.24,W)).take(lifeRing(),onWall('+x',x,FLOOR+1.4,1.42))
    for(const y of [.6,1.7])b.add(F.TINT,cube(x+.33,FLOOR+y,3.09,.66,.04,.04),cube(x+.33,FLOOR+y,3.51,.66,.04,.04))
    for(const [px,pz] of [[x+.92,EDGE-.08],[-.4,EDGE-.08]])b.add(F.TINT,rod([px,FLOOR+1,pz+.55],[px,HEAD,pz],.035,7))
  }
  if(way>0)return b
  return new Build(fine).take(b,k=>k.mirrored())
}
