import {hullAt} from '../../src/game/areas/airport-mesh.js'
import {dense,pod} from '../../src/game/automotive-mesh.js'
import {F,TAU,Mesh,beam,bead,bolt,box,face,hide,hose,model,patch,rect,rim,rod,slab,steps,surface,trace,turnedX,turnedZ,wheel} from './airport-kit.mjs'
import {broken,round} from './airport-liner.mjs'

// What only the freighter has: engines with six curved blades, a hold with rollers
// and freight, doors for its crew. In the metres of the freighter, axis at y=3.2.
const {PI,cos,sin}=Math,SIDES=[1,-1]
const BIG={x:1.26,y:1.26,z:1.05,up:-1.36}
const skin=(a,z)=>{const {r,y}=hullAt(z/BIG.z);return [cos(a)*r*BIG.x,(y+sin(a)*r*1.03)*BIG.y+BIG.up,z]}
const outside=p=>[p[0],p[1]-3.2,0],R=1.95*BIG.x
const flank=s=>surface((u,z)=>skin(s>0?u/R:PI-u/R,z),outside)

function engine(fine){
  const m=model(),n=fine?28:12
  // [along, up, half width, half height]
  const list=[[-2.12,.02,.42,.46],[-2,.0,.52,.62],[-1.2,-.02,.6,.72],[0,.02,.62,.68],[1.2,.1,.5,.52],[2.2,.2,.3,.3],[2.9,.28,.06,.08]]
  const at=(a,t)=>{const i=Math.min(list.length-2,Math.max(0,Math.floor(t))),q=t-i,[z,y,w,h]=list[i].map((x,j)=>x+(list[i+1][j]-x)*q),e=.72,p=x=>Math.sign(x)*Math.abs(x)**e;return [p(cos(a))*w,y+p(sin(a))*h,z]}
  const S=surface(at,p=>[p[0],p[1]-.05,0])
  m.put(F.OWN,hide(S,steps(0,TAU,n),fine?steps(0,6,24):steps(0,6,6)))
  m.put(F.RED,turnedZ([[-2.95,0],[-2.92,.09],[-2.8,.2],[-2.55,.33],[-2.25,.4],[-2.14,.41]],fine?28:12)).put(F.GAP,turnedZ([[-2.14,.41],[-2.1,.36]],fine?28:12))
  m.put(F.BLACK,pod([0,-.5,-2.08],[.62,.26,.12],.7,fine?16:8,fine?8:4)).put(F.ALUMINIUM,pod([0,-.5,-2.03],[.72,.36,.16],.7,fine?16:8,fine?8:4))
  for(let i=0;i<6;i++){
    const t=i*TAU/6+.26
    const blade=k=>surface((r,c)=>{const q=(r-.36)/1.66,w=.15*(.72+.9*q-1.25*q*q),a=1.1-.75*q,b=.18*q*q;return [c*w*cos(a)+b,r,-2.42+c*w*sin(a)+k*.018*(1-c*c)*(1.3-q)]},()=>[0,0,k])
    const flat=model()
    for(const k of [1,-1])flat.put(F.BLACK,hide(blade(k),steps(.36,1.82,fine?8:3),fine?[-1,-.4,.3,1]:[-1,1])).put(F.WHITE,hide(blade(k),[1.82,1.92,2.02],fine?[-1,-.4,.3,1]:[-1,1]))
    if(fine)flat.put(F.STEEL,rod([0,.3,-2.42],[0,.44,-2.42],.07,10))
    m.add(flat.turned(2,t))
  }
  if(!fine)return m
  for(const t of [2.1,3.05,4.2])m.put(F.GAP,trace(S,steps(0,TAU,n).slice(0,-1).map(a=>[a,t]),.018,{lift:.004}))
  for(const a of [.5,PI-.5,-.55,PI+.55])m.put(F.GAP,trace(S,steps(1.15,3.9,12).map(t=>[a,t]),.02,{closed:false,lift:.004}))
  for(const s of SIDES){
    m.put(F.RUSTY,hose([[s*.45,-.3,.5],[s*.66,-.34,.72],[s*.72,-.36,1.05]],.12,12)).put(F.BLACK,turnedZ([[1.051,.1],[1.051,0]],12).reversed().moved(s*.72,-.36,0))
    for(let i=0;i<5;i++)m.put(F.GAP,box(s>0?.6:-.625,s>0?.625:-.6,.2,.34,-.7+i*.1,-.66+i*.1))
  }
  return m
}
// The hold behind the ramp: a lit tunnel with rollers in its floor and freight in nets.
function hold(){
  const m=model(),x0=-1.5,x1=1.5,y0=.86,y1=3.5,z0=6.4,z1=14.1
  const wall=(p,n)=>face(p,n)
  m.put(F.GREY,wall([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[1,0,0]),wall([[x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0]],[-1,0,0]),wall([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],[0,-1,0]),wall([[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]],[0,0,1]))
  m.put(F.ALUMINIUM,wall([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,1,0]))
  // The skin of this box from outside, so that nobody looks through it.
  m.put(F.TINT,wall([[x0-.02,y0,z0],[x0-.02,y0,z1],[x0-.02,y1,z1],[x0-.02,y1,z0]],[-1,0,0]),wall([[x1+.02,y0,z0],[x1+.02,y0,z1],[x1+.02,y1,z1],[x1+.02,y1,z0]],[1,0,0]),wall([[x0,y0-.02,z0],[x1,y0-.02,z0],[x1,y0-.02,z1],[x0,y0-.02,z1]],[0,-1,0]))
  // A wedge leads the wind from the round belly to the flat bottom of the hold.
  m.put(F.TINT,wall([[x0,y0-.02,z0],[x1,y0-.02,z0],[x1,1.35,z0-1.5],[x0,1.35,z0-1.5]],[0,-.95,-.3]),...SIDES.map(s=>wall([[s*1.5,y0-.02,z0],[s*1.5,1.35,z0],[s*1.5,1.35,z0-1.5]],[s,0,0])))
  // Around its mouth a frame closes the hull, or one would look through to the front.
  const mid=(y0+y1)/2,frame=steps(0,TAU,48).map(a=>{
    const c=cos(a),s=sin(a),edge=Math.min(x1/Math.max(1e-6,Math.abs(c)),(y1-mid)/Math.max(1e-6,Math.abs(s))),d=mid-3.2,b=d*s
    return [edge,Math.max(edge,-b+Math.sqrt(b*b-d*d+2.44*2.44))].map(k=>[k*c,mid+k*s,11.5])
  })
  for(let i=1;i<frame.length;i++)m.put(F.GREEN,wall([frame[i-1][0],frame[i][0],frame[i][1],frame[i-1][1]],[0,0,1]))
  for(let z=z0+.3;z<z1;z+=.62)for(const s of SIDES)m.put(F.GREEN,box(s>0?x1-.09:x0,s>0?x1:x0+.09,y0,y1,z-.035,z+.035))
  for(let z=z0+.3;z<z1;z+=.62)m.put(F.GREEN,box(x0,x1,y1-.09,y1,z-.035,z+.035))
  for(const s of SIDES){
    m.put(F.LAMP,box(s*.8-.05,s*.8+.05,y1-.13,y1-.095,z0+.4,z1-.4)).put(F.RED,box(s*1.41-.03,s*1.41+.03,y0+1.05,y0+1.1,z0+.2,z1-.2))
    for(const x of [.25,.9]){
      m.put(F.DARK_STEEL,box(s*x-.13,s*x-.11,y0,y0+.06,z0,z1),box(s*x+.11,s*x+.13,y0,y0+.06,z0,z1))
      for(let z=z0+.1;z<z1;z+=.24)m.put(F.STEEL,rod([s*x-.11,y0+.05,z],[s*x+.11,y0+.05,z],.03,6,{caps:false}))
    }
  }
  // Two pallets below nets, held by straps.
  for(const [z,h,f] of [[8,1.9,F.CREAM],[10.6,1.5,F.WOOD]]){
    m.put(F.ALUMINIUM,slab(-1.12,1.12,y0+.08,y0+.14,z-1.05,z+1.05,.01))
    for(const [a,b,c,d] of [[-1.05,-.05,0,.52*h],[.0,1.05,0,.6*h],[-1.05,.2,.53*h,h],[.25,1.05,.61*h,.94*h]])m.put(f,slab(a,b,y0+.15+c,y0+.15+d,z-.95,z+.95,.02))
    for(let i=0;i<7;i++){const x=-1.05+i*.35;m.put(F.ORANGE,box(x-.016,x+.016,y0+.1,y0+.18+h,z+.955,z+.965))}
    for(let i=1;i<6;i++)m.put(F.ORANGE,box(-1.07,1.07,y0+.1+h*i/6-.016,y0+.1+h*i/6+.016,z+.955,z+.968))
  }
  return m
}
function ramp(){
  const m=model()
  m.put(F.TINT,slab(-1.5,1.5,-.08,.05,-2.1,2.1,.02))
  for(const s of SIDES){
    m.put(F.ORANGE,slab(s*1.52-.05,s*1.52+.05,-.1,.2,-2.1,2.1,.02)).put(F.CHROME,rod([s*1.62,.1,-.4],[s*1.62,1.9,-2.5],.045,12)).put(F.GREY,rod([s*1.62,1.0,-1.45],[s*1.62,1.95,-2.56],.075,12))
    for(const x of [.42,1.05])m.put(F.BLACK,box(s*x-.24,s*x+.24,.05,.062,-2.05,2.05))
  }
  for(let i=0;i<14;i++)m.put(F.STEEL,box(-1.4,1.4,.05,.075,-1.95+i*.3,-1.91+i*.3))
  for(let i=0;i<8;i++)m.put(i%2?F.BLACK:F.YELLOW,box(-1.5+i*.375,-1.125+i*.375,.05,.066,2.0,2.1))
  return m
}
// Crew door, doors for freight handlers, small round windows, seams, aerials.
function fittings(fine,from,to){
  const m=model(),here=z=>z>from&&z<to
  for(const s of SIDES){
    const S=flank(s),ring=(u,z,h,w,r,n=4)=>dense(rect(u,z,h,w,r,n),.2)
    for(const [u,z,h,w] of [[-.35,-11.4,1.75,.9],[-.3,8.3,1.9,1]])if(here(z)){
      m.put(F.GAP,trace(S,ring(u,z,h,w,.14),fine?.025:.04,{lift:.012}))
      if(!fine)continue
      m.put(F.YELLOW,trace(S,ring(u,z,h+.2,w+.2,.2),.05,{lift:.008}),patch(S,rect(u+h/2+.22,z,.06,.5),.009)).put(F.CHROME,bead(S,[[u-.05,z+w*.18],[u-.05,z+w*.4]],.05,.03,{closed:false})).put(F.ALUMINIUM,...[-.6,0,.6].map(k=>bead(S,[[u+k-.1,z-w/2],[u+k+.1,z-w/2]],.12,.025,{closed:false})))
    }
    for(const z of [-11.4,-9,-6.4,5.6,7,8.3])if(here(z)){
      const w=k=>rect(.62,z,k,k,k*.48,3)
      m.put(F.WINDOW,patch(S,w(.34),.012))
      if(fine)m.put(F.STEEL,rim(S,w(.5),w(.42),.003,.022),rim(S,w(.42),w(.34),.022,.012)).put(F.DARK_STEEL,...Array.from({length:10},(_,i)=>bolt(S.at(.62+.23*cos(i*TAU/10),z+.23*sin(i*TAU/10),.012),S.normal(.62,z),.011,.006)))
    }
    if(!fine)continue
    for(const u of [1.9,-1.3])m.put(F.GAP,trace(S,steps(from,to,10).map(z=>[u,z]),.01,{closed:false,lift:.0115}))
    for(const [u,z,h,w] of [[-1.7,-9.5,.5,.8],[-1.75,-6,.4,.6],[-1.6,6.2,.5,.7],[1.2,9.6,.4,.5]])if(here(z))m.put(F.GAP,trace(S,ring(u,z,h,w,.06),.012,{lift:.0115}))
  }
  const whole=surface(skin,outside)
  for(const z of fine?[-10.6,-8.6,-6.6,5.4,7.6,9.6]:[-8.6,5.4,9.6])if(here(z))m.put(F.GAP,trace(whole,steps(0,TAU,fine?64:32).slice(0,-1).map(a=>[a,z]),fine?.012:.03,{lift:.0115}))
  if(fine)for(const z of [-9.6,-7.4,9.2])if(here(z))for(const s of SIDES)m.put(F.WHITE,face([[s*.012,5.6,z-.2],[s*.012,5.6,z+.2],[s*.012,6.05,z+.28],[s*.012,6.05,z+.1]],[s,0,0]))
  return m
}

// Tube and tail without the wall between them, and the opening above the ramp.
function tube(fine){
  const zs=steps(-12,-4.5,fine?5:1)
  return model().put(F.OWN,hide(round,steps(0,TAU,fine?72:36),zs)).add(broken(-12,-1))
}
function tail(fine){
  const m=model(),n=fine?72:36,zs=steps(11,18,fine?20:10),us=steps(0,TAU,n),out=new Mesh(),inside=new Mesh()
  const lid=u=>{const a=u*360/TAU;return a>222&&a<318}
  for(let i=1;i<us.length;i++)for(let j=1;j<zs.length;j++){
    if(lid((us[i]+us[i-1])/2)&&zs[j]<16.3)continue
    const cell=hide(round,[us[i-1],us[i]],[zs[j-1],zs[j]])
    out.add(cell)
    if(zs[j]<16.4)inside.add(hide(round,[us[i-1],us[i]],[zs[j-1],zs[j]],-.05).reversed())
  }
  m.put(F.OWN,out).put(F.GREY,inside)
  // The end of the cone is shut, with an outlet in it.
  const end=us.slice(0,-1).map(u=>round.at(u,18,0)),heart=end.reduce((a,p)=>a+p[1],0)/end.length
  m.put(F.OWN,face(end,[0,0,1])).put(F.DARK_STEEL,turnedZ([[18.01,.13],[18.12,.12],[18.12,.09],[18.03,.09],[18.03,0]],fine?18:8).moved(0,heart,0))
  const edge=[...steps(11.05,16.1,8).map(z=>[222*TAU/360,z]),...steps(16.1,11.05,8).map(z=>[318*TAU/360,z])]
  m.put(F.STEEL,bead(round,edge,.05,.03,{closed:false,lift:-.03}))
  if(fine){
    for(const z of [12.6,16.6])m.put(F.GAP,trace(round,us.filter(u=>!lid(u)||z>16.3).slice(z>16.3?1:0).map(u=>[u,z]).sort((a,b)=>((a[0]-318*TAU/360+TAU)%TAU)-((b[0]-318*TAU/360+TAU)%TAU)),.01,{closed:false,lift:.0095}))
    for(let z=11.5;z<16;z+=.6)m.put(F.GREEN,...us.filter((_,i)=>i%2===0).slice(1).map((u,i)=>[us[i*2],u]).filter(([a,b])=>!lid((a+b)/2)).map(([a,b])=>beam(round.at(a,z,-.08),round.at(b,z,-.08),.05,.05,false)))
  }
  return m
}
// Two axles on one beam.
function gear(fine){
  const m=model(),r=.62
  for(const z of [-.8,.8]){
    for(const s of SIDES)m.add(wheel(r,.44,{fine,sides:fine?22:9}).moved(s*.34,r,z))
    m.put(F.DARK_STEEL,rod([-.34,r,z],[.34,r,z],.08,fine?12:6))
    if(fine)m.put(F.DISC,turnedX([[-.05,.14],[-.05,.31],[.05,.31],[.05,.14]],22).moved(0,r,z)).put(F.RUBBER,hose([[.06,r+.2,z],[.1,1.1,z*.7],[.06,1.5,z*.2]],.014,6))
  }
  m.put(F.STEEL,beam([0,r,-.85],[0,r,.85],.14,.16)).put(F.CHROME,rod([0,r,0],[0,1.25,0],.1,fine?16:8)).put(F.GREY,rod([0,1.15,0],[0,2,0],.14,fine?16:8),beam([0,1.5,-.05],[0,1.9,-.9],.08,.08))
  if(fine)for(const s of SIDES)for(const d of SIDES)m.put(F.YELLOW,box(s*.34-.2,s*.34+.2,0,.15,Math.min(d*1.26,d*1.42),Math.max(d*1.26,d*1.42)))
  return m
}

export function* cargo(){
  for(const fine of [true,false]){
    const plus=fine?'+':''
    yield {name:'cargoEngine'+plus,model:engine(fine),shade:{reach:.4}}
    yield {name:'cargoFront'+plus,model:fittings(fine,-12.4,-4.8),shade:false}
    yield {name:'cargoRear'+plus,model:fittings(fine,4.8,11.4),shade:false}
    yield {name:'cargoTube'+plus,model:tube(fine),shade:false}
    yield {name:'cargoTail'+plus,model:tail(fine),shade:false}
    yield {name:'cargoGear'+plus,model:gear(fine),shade:{reach:.4}}
  }
  yield {name:'cargoHold',model:hold(),shade:{reach:.5}}
  yield {name:'cargoRamp',model:ramp(),shade:false}
}
