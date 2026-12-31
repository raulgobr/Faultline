import {Mesh,bar,rounded,strip,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'
import {FERRY_BAY} from '../../src/game/ferry-model.js'
import {plate} from './kit.mjs'
import {DECK} from './ferry-hull.mjs'
import {Build,F,can,cube,disc,door,ladder,lampOf,letters,lifeRing,louvre,onWall,pipe,porthole,rod,torus} from './ferry-kit.mjs'

// The bays beside the car deck, each with its piece of the passengers' deck and
// its rail on top. Built for the side at +Z, x from the middle of the bay, in
// the frame of the ship otherwise.
const L=FERRY_BAY,W=4.6,HEAD=5.375,PROM=5.625,EDGE=4.9,both=[-1,1]
const box=(w,h,r,x=0,y=0,n=3)=>{
  const four=[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
  return n?rounded(four,r,n):four
}
const ring=(w,h,r,x,y,z,n=3)=>box(w,h,r,x,y,n).map(([p,q])=>vertex([p,q,z],[0,0,1]))

// The outer wall with openings, a rolled rim around each of them, and stiffeners.
function wall(b,openings,fine){
  const lo=DECK+.02,mid=(lo+HEAD)/2,outline=[[-L/2,lo],[L/2,lo],[L/2,HEAD],[-L/2,HEAD]]
  b.add(F.TINT,plate(outline,{z0:W-.1,z1:W,holes:openings.map(o=>box(o.w,o.h,o.r,o.x,o.y,fine?3:0)),back:fine}))
  if(fine)for(const o of openings){
    b.add(F.TINT,sweep(ring(o.w,o.h,o.r,o.x,o.y,W),bar(.11,.05),{closed:true}))
    b.add(F.STEEL,rod([o.x-o.w/2,o.y-.12,W-.05],[o.x+o.w/2,o.y-.12,W-.05],.022,6))
    b.add(F.TINT,cube(o.x,o.y+o.h/2+.1,W+.06,o.w+.1,.02,.13,'-z'))
  }
  b.add(F.TINT,cube(0,lo+.14,W+.012,L,.26,.024,'-z-x+x'))
  if(!fine)return
  // Weld beads around the plates, frames on the inside, a gutter along the top.
  for(const x of [-L/2+.02,L/2-.02])b.add(F.TINT,cube(x,mid,W+.004,.03,HEAD-lo,.01,'-z-y+y'))
  b.add(F.TINT,cube(0,HEAD-.16,W+.02,L,.035,.04,'-z-x+x'))
  for(let x=-L/2+.43;x<L/2;x+=.861)if(openings.every(o=>Math.abs(x-o.x)>o.w/2+.06))b.add(F.TINT,cube(x,mid,W-.17,.03,HEAD-lo,.14,'+z-y+y'))
}
// Beams, pipes, cables and lamps under the deck, and the strip of deck below.
function inside(b,fine){
  b.add(F.TINT,cube(0,HEAD-.004,2.25,L,.008,4.5,'+y-x+x-z+z'))
  b.add(F.LAMP,cube(0,HEAD-.26,2.6,1.3,.05,.1,'+y'))
  if(!fine)return
  for(let i=0;i<6;i++){
    const x=-L/2+L*(i+.5)/6
    b.add(F.TINT,cube(x,HEAD-.11,2.25,.02,.2,4.5,'+y-z+z'),cube(x,HEAD-.21,2.25,.12,.02,4.5,'-z+z'))
  }
  b.add(F.TINT,cube(0,HEAD-.16,1.3,L,.3,.03,'+y-x+x'),cube(0,HEAD-.31,1.3,L,.02,.18,'-x+x'))
  b.add(F.GALVANISED,cube(0,HEAD-.235,2.6,1.42,.03,.18)).add(F.RED,rod([-L/2,HEAD-.3,3.45],[L/2,HEAD-.3,3.45],.045,7))
  for(let i=0;i<3;i++)b.add(F.BRASS,rod([-1.7+i*1.7,HEAD-.3,3.45],[-1.7+i*1.7,HEAD-.42,3.45],.016,5),disc([-1.7+i*1.7,HEAD-.42,3.45],.03,'y',6,-1))
  b.add(F.GALVANISED,rod([-L/2,HEAD-.3,3.7],[L/2,HEAD-.3,3.7],.028,6),cube(0,HEAD-.28,3.98,L,.02,.26,'-x+x'))
  for(let i=0;i<4;i++)b.add(F.RUBBER,rod([-L/2,HEAD-.255,3.89+i*.055],[L/2,HEAD-.255,3.89+i*.055],.018,4))
}
// The planks of the deck above, its white edge with the gutter, and the rail.
export function promenade(b,fine,{from=-L/2,to=L/2,inner=0}={}){
  const mid=(from+to)/2,l=to-from
  b.add(F.TINT,cube(mid,(HEAD+PROM)/2,EDGE-.03,l,PROM-HEAD,.06,'-z-x+x'),cube(mid,HEAD,(EDGE+W)/2,l,.01,EDGE-W,'+y-x+x-z+z'))
  if(!fine)b.add(F.WOOD,cube(mid,PROM-.02,(inner+EDGE)/2-.03,l,.02,EDGE-inner-.06,'-y-x+x-z+z'))
  else{
    b.add(F.GAP,cube(mid,PROM-.024,(inner+EDGE)/2-.03,l,.02,EDGE-inner-.06,'-y-x+x-z+z'))
    // Planks with a black seam between them, butted here and there.
    const wide=.142,n=Math.round((EDGE-.12-inner)/wide)
    for(let i=0;i<n;i++){
      const z=inner+(i+.5)*(EDGE-.12-inner)/n,cutAt=from+l*((i*.382+.21)%1)
      for(const [a,c] of [[from,cutAt-.004],[cutAt+.004,to]])if(c-a>.05)b.add(F.WOOD,cube((a+c)/2,PROM-.01,z,c-a,.02,(EDGE-.12-inner)/n-.012,'-y-x+x'))
    }
    b.add(F.TINT,cube(mid,PROM+.02,EDGE-.03,l,.06,.06,'-y-x+x'),cube(mid,HEAD+.03,EDGE+.012,l,.05,.03,'-z-x+x'))
  }
  rail(b,[from,PROM,EDGE-.13],[to>L/2?to-.1:to,PROM,EDGE-.13],fine)
}
// Stanchions on their feet, four round bars and a varnished hand rail.
export function rail(b,p,q,fine,{high=1.08,step=1.29,finish=F.TINT}={}){
  const l=Math.hypot(q[0]-p[0],q[2]-p[2]),n=Math.max(1,Math.round(l/(fine?step:step*2))),at=(t,h)=>[p[0]+(q[0]-p[0])*t,p[1]+h,p[2]+(q[2]-p[2])*t]
  const up=unit(q[0]-p[0],0,q[2]-p[2]),across=[-up[2],0,up[0]]
  if(!fine){
    b.add(F.WOOD,rod(at(0,high),at(1,high),.04,4))
    b.add(finish,rod(at(0,.55),at(1,.55),.03,3))
    for(let i=0;i<=n;i++)b.add(finish,rod(at(i/n,0),at(i/n,high),.026,4))
    return
  }
  b.add(F.WOOD,sweep([0,1].map(t=>vertex(at(t,high),[0,1,0])),[[-.045,-.012,-1,-.2],[-.05,.012,-1,.2],[-.034,.032,-.6,.8],[0,.038,0,1],[.034,.032,.6,.8],[.05,.012,1,.2],[.045,-.012,1,-.2],[-.045,-.012,0,-1]]))
  for(const h of [.24,.46,.68,.88])b.add(finish,rod(at(0,h),at(1,h),.013,4))
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,foot=at(t,0)
    b.add(finish,cube(foot[0],foot[1]+high/2,foot[2],Math.abs(up[0])>.5?.05:.016,high,Math.abs(up[0])>.5?.016:.05,'-y+y'),cube(foot[0],foot[1]+.012,foot[2],.13,.024,.11,'-y'))
    // A knee stands behind every other post.
    if(i%2)b.add(finish,rod(at(t,high*.72),[foot[0]-across[0]*.26,foot[1],foot[2]-across[2]*.26],.014,5))
  }
}
// A car on the deck: a body in three curves, glass, wheels, lamps.
export function car(b,x,z,color,fine,{van=false,way=1}={}){
  const l=van?5:4.5,w=1.78,y=DECK,out=new Build(fine)
  const line=van?[[-.5,.3],[-.5,.62],[-.49,1.6],[-.45,1.96],[-.1,2],[.22,1.95],[.36,1.2],[.47,1.05],[.5,.72],[.5,.3]]
    :[[-.5,.32],[-.505,.6],[-.49,.86],[-.38,.94],[-.29,1.3],[-.18,1.43],[.02,1.43],[.12,1.33],[.24,.98],[.42,.86],[.49,.7],[.5,.32]]
  const section=(k,h)=>line.map(([p,q])=>[p*l*(1-.03*k),.3+(q-.3)*h])
  const m=new Mesh(),rows=[[w/2,0],[w/2-.02,.06],[w/2-.16,.14]]
  // Over the body from side to side, narrower above the belt.
  const path=section(0,1),inset=q=>q>1?.12+(q-1)*.32:q>.8?.03:0
  for(let i=1;i<path.length;i++){
    const [p,q]=path[i-1],[r,t]=path[i],n=unit(-(t-q),r-p,0),a=w/2-inset(q),c=w/2-inset(t)
    const glass=!van?(i===4||i===8):(i===6),flat=(u,v,s)=>vertex([u,v,s],n)
    ;(glass?out.by.get(F.WINDOW)??(out.add(F.WINDOW,new Mesh()),out.by.get(F.WINDOW)):m).quad(flat(p,q,-a),flat(r,t,-c),flat(r,t,c),flat(p,q,a))
  }
  for(const s of both){
    const side=(u,v)=>vertex([u,v,s*(w/2-inset(v))],unit(0,v>1?.35:0,s))
    for(let i=1;i<path.length;i++){
      const [p,q]=path[i-1],[r,t]=path[i]
      m.quad(side(p,.3),side(r,.3),side(r,t),side(p,q))
    }
    const belt=van?1.18:.98,top=van?1.72:1.34,[g0,g1]=van?[-1.9,1.35]:[-1.28,.86],g=(u,v)=>vertex([u,v,s*(w/2-inset(v)+.006)],unit(0,.35,s))
    if(van)out.add(F.WINDOW,(()=>{const k=new Mesh();k.quad(g(.55,belt),g(1.5,belt),g(1.12,top),g(.6,top));return k})())
    else{const k=new Mesh();k.quad(g(g0,belt),g(-.2,belt),g(-.24,top),g(-.86,top));k.quad(g(-.12,belt),g(g1+.1,belt),g(.4,top),g(-.16,top));out.add(F.WINDOW,k)}
    for(const e of both){
      const cx=e*l*.305
      if(fine)out.add(F.GAP,disc([cx,.36,s*(w/2+.003)],.37,'z',10,s)).add(F.TYRE,disc([cx,.32,s*(w/2+.012)],.32,'z',12,s)).add(F.ALUMINIUM,disc([cx,.32,s*(w/2+.022)],.2,'z',9,s))
    }
    if(fine){
      out.add(F.GAP,cube(-.16,.72,s*(w/2+.002),.012,.52,.004),cube(.86,.68,s*(w/2+.002),.012,.42,.004)).add(F.PLASTIC,cube(0,.33,s*(w/2+.006),l*.5,.09,.02),cube(.72,1.02,s*(w/2+.1),.16,.12,.17))
      out.add(F.STEEL,cube(-.34,.84,s*(w/2+.012),.16,.024,.02),cube(.66,.84,s*(w/2+.012),.16,.024,.02))
    }
  }
  out.add(color,m)
  if(fine)for(const s of both)out.add(F.REFLECTOR,cube(l*.485,van?.86:.68,s*.62,.06,.13,.34)).add(F.RED_LENS,cube(-l*.497,van?1:.78,s*.68,.04,van?.3:.14,.26))
  if(fine)out.add(F.PLASTIC,cube(l*.5,.44,0,.05,.18,1.5),cube(-l*.505,.42,0,.05,.16,1.6)).add(F.WHITE,cube(-l*.515,.62,0,.02,.11,.42),cube(l*.512,.5,0,.02,.11,.42))
  b.take(out,k=>(way<0?k.turned(1,Math.PI):k).moved(x,y,z))
}

// Two wide openings, a life ring between them, and a car behind.
export function windowBay(fine){
  const b=new Build(fine),y=DECK+1.62
  wall(b,[{x:-1.25,y,w:1.95,h:1.24,r:.3},{x:1.25,y,w:1.95,h:1.24,r:.3}],fine)
  inside(b,fine)
  promenade(b,fine,{inner:3.7})
  car(b,.1,2.75,F.BLUE,fine)
  if(!fine){b.add(F.ORANGE,torus([0,DECK+1.6,W+.05],.29,.1,'z',8,3));return b}
  b.take(lifeRing(),onWall('+z',0,DECK+1.6,W))
  b.take(lampOf(),onWall('+z',0,HEAD-.34,W))
  b.add(F.TINT,rod([-L/2+.1,DECK+.72,W+.09],[L/2-.1,DECK+.72,W+.09],.02,6))
  for(let i=0;i<5;i++)b.add(F.TINT,rod([-2.2+i*1.1,DECK+.72,W],[-2.2+i*1.1,DECK+.72,W+.09],.012,5))
  lifeBuoyRope(b)
  return b
}
const lifeBuoyRope=b=>b.add(F.ROPE,rod([.26,DECK+1.36,W+.08],[.3,DECK+.86,W+.06],.009,4),torus([.3,DECK+.8,W+.05],.07,.01,'z',10,4))
// A door to the stairs, portholes, a fire box and a louvre.
export function doorBay(fine){
  const b=new Build(fine)
  wall(b,[{x:1.55,y:DECK+1.62,w:1.5,h:1.24,r:.3}],fine)
  inside(b,fine)
  promenade(b,fine,{inner:3.7})
  // The casing with the stairs, seen through the opening.
  b.add(F.TINT,cube(-.9,(DECK+HEAD)/2,3.35,3.3,HEAD-DECK,.08,'-y+y'),cube(.75,(DECK+HEAD)/2,3.95,.08,HEAD-DECK,1.2,'-y+y+z'))
  b.take(door({fine,color:F.WOOD}),onWall('+z',-.55,DECK+1.12,W))
  if(!fine){b.add(F.GAP,cube(-1.85,DECK+1.8,W+.01,.7,.6,.02));return b}
  b.take(louvre(.8,.62),onWall('+z',-1.86,DECK+1.92,W))
  b.take(porthole(.17,{rim:F.TINT}),onWall('+z',.38,DECK+1.72,W))
  b.add(F.RED,cube(-1.86,DECK+.88,W+.1,.58,.72,.2,'-z')).add(F.CLEAR,cube(-1.86,DECK+.92,W+.205,.42,.42,.012)).add(F.WHITE,cube(-1.86,DECK+1.16,W+.207,.4,.07,.006,'-z'))
  b.add(F.CANVAS,torus([-1.86,DECK+.92,W+.15],.13,.05,'z',14,5)).add(F.STEEL,cube(-1.6,DECK+.86,W+.21,.03,.12,.02))
  b.add(F.GREEN,cube(.38,DECK+2.14,W+.02,.5,.16,.02,'-z')).add(F.WHITE,letters('DECK 2',.075,{lift:.006,fine:false}).moved(.38,DECK+2.14,W+.032))
  b.take(lifeRing(),onWall('+z',.38,DECK+1.02,W))
  b.add(F.TINT,cube(-.55,DECK+.1,W+.2,1.1,.04,.4)).add(F.RUBBER,cube(-.55,DECK+.125,W+.2,1.02,.012,.34,'-y'))
  car(b,1.2,1.95,F.RED,fine)
  return b
}
// Ventilators of the engine room beside one opening.
export function ventBay(fine){
  const b=new Build(fine)
  wall(b,[{x:-1.35,y:DECK+1.62,w:1.75,h:1.24,r:.3}],fine)
  inside(b,fine)
  promenade(b,fine,{inner:3.7})
  car(b,-.2,2.75,F.GREY,fine,{van:true})
  for(const x of [.55,1.55])b.take(louvre(.82,1.15,{fine,color:F.TINT}),onWall('+z',x,DECK+1.62,W))
  if(!fine)return b
  b.add(F.TINT,cube(1.05,DECK+2.3,W+.12,2.1,.03,.26,'-z'),pipe([[2.28,DECK+.1,W+.09],[2.28,HEAD-.06,W+.09]],.05,8))
  for(const y of [.5,1.4,2.3])b.add(F.STEEL,cube(2.28,DECK+y,W+.05,.16,.04,.12))
  b.add(F.YELLOW,cube(.55,DECK+.78,W+.014,.3,.26,.012,'-z')).add(F.BLACK,letters('EL 4',.09,{lift:.004,fine:false}).moved(.55,DECK+.78,W+.022))
  b.take(lampOf(),onWall('+z',-.1,HEAD-.34,W))
  b.add(F.STEEL,ladder([-2.42,DECK+.2,W+.12],[-2.42,PROM-.1,W+.12],[1,0,0],{wide:.34,step:.29}))
  return b
}
// The last bay before the open apron. `way` 1 has the portal at +X.
export function portalBay(fine,way){
  const b=new Build(fine),out=L/2
  // Made for +X, mirrored for the other end of the side.
  wall(b,[{x:-1.1,y:DECK+1.62,w:1.9,h:1.24,r:.3}],fine)
  inside(b,fine)
  promenade(b,fine,{to:out+1,inner:0})
  car(b,-.2,2.5,F.WHITE,fine)
  // Post and beam of the portal, striped where a lorry would touch.
  b.add(F.TINT,cube(out-.12,(DECK+HEAD)/2,W-.3,.34,HEAD-DECK,.6,'-y+y'),cube(out-.02,HEAD-.24,W/2,.2,.5,W,'-z'))
  b.add(F.TINT,cube(out+1-.03,(HEAD+PROM)/2,EDGE/2,.06,PROM-HEAD,EDGE,'-x-z+z'),cube(out+.5,HEAD,EDGE/2,1,.01,EDGE,'+y-x+x-z+z'))
  const stripes=fine?8:4
  for(let i=0;i<stripes;i++){
    const y=DECK+.1+i*(2/stripes),h=2/stripes
    b.add(i%2?F.YELLOW:F.BLACK,(()=>{const m=new Mesh(),at=(z,v)=>vertex([out+.054,v,z],[1,0,0]);m.quad(at(W-.6,y),at(W,y+.2),at(W,y+.2+h),at(W-.6,y+h));return m})())
  }
  // The stairs from the apron come up through a gap in the rail.
  for(const [z,to] of way>0?[[EDGE-.13,3.86],[3.14,0]]:[[EDGE-.13,0]])rail(b,[out+.88,PROM,z],[out+.88,PROM,to],fine)
  // Benches for the view over the bow.
  for(const [x,z] of [[out-1.3,1.25],[out-1.3,3.35],[out-.1,1.25],[out-.1,3.35]])bench(b,x,PROM,z,fine)
  if(!fine)return mirrored(b,way)
  b.add(F.YELLOW,cube(out+.09,HEAD-.24,1.1,.02,.34,1.7,'-x'))
  for(const z of [2.6,3.7]){
    b.add(F.DARK_STEEL,cube(out+.2,HEAD-.12,z,.14,.2,.32)).add(F.REFLECTOR,cube(out+.275,HEAD-.13,z,.01,.15,.26,'-x')).add(F.LAMP,cube(out+.283,HEAD-.13,z,.006,.09,.2,'-x'))
  }
  b.add(F.BLACK,cube(out+.14,HEAD-.75,W-.3,.16,.58,.22)).add(F.RED_LENS,disc([out+.225,HEAD-.6,W-.3],.075,'x',12)).add(F.GREEN,disc([out+.225,HEAD-.88,W-.3],.075,'x',12))
  b.take(lifeRing(),m=>m.turned(1,Math.PI/2).moved(out+.9,PROM+.62,1))
  b.take(lampOf(),onWall('+z',.5,HEAD-.34,W))
  b.add(F.WHITE,cube(out-.75,PROM+.24,.0,.6,.48,.5,'-y')).add(F.ORANGE,cube(out-.75,PROM+.5,0,.66,.05,.56))
  b.take(lifeRing(),onWall('+z',.55,DECK+1.6,W))
  return mirrored(b,way)
}
// The other end of the same side. Letters come last, so they stay readable.
function mirrored(b,way){
  const m=way>0?b:new Build(b.fine).take(b,k=>k.mirrored())
  return b.fine?m.add(F.BLACK,letters('MAX 2 M',.2,{lift:.006,fine:false}).turned(1,way*Math.PI/2).moved(way*(L/2+.102),HEAD-.24,1.1)):m
}
// Slats on iron feet, back to back.
export function bench(b,x,y,z,fine){
  if(!fine)return b.add(F.WOOD,cube(x,y+.44,z,.86,.06,1.7),cube(x,y+.7,z,.07,.46,1.7))
  for(const s of both){
    for(let i=0;i<3;i++)b.add(F.WOOD,cube(x+s*(.13+i*.13),y+.45,z,.11,.035,1.7,'-y'))
    for(let i=0;i<2;i++)b.add(F.WOOD,cube(x+s*(.05+i*.015),y+.64+i*.17,z,.03,.13,1.7,s>0?'-x':'+x'))
    for(const e of both)b.add(F.DARK_STEEL,cube(x+s*.38,y+.22,z+e*.7,.045,.44,.045,'-y+y'),cube(x+s*.22,y+.415,z+e*.7,.44,.03,.05),cube(x+s*.38,y+.012,z+e*.7,.12,.024,.12,'-y'))
  }
  for(const e of both)b.add(F.DARK_STEEL,cube(x,y+.68,z+e*.7,.03,.52,.05))
}
