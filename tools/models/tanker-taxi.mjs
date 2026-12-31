import {FINISH as F} from '../../src/game/finishes.js'
import {coach} from '../../src/game/automotive-coach.js'
import {BAND,SIGN,roofAt} from '../../src/game/automotive-taxi.js'
import {steps,block,pod,mix} from '../../src/game/automotive-mesh.js'
import {Model,cube,tube,can,bolt,spin,plate,run,beam} from './tanker-bits.mjs'
import {write,decal,box} from './tanker-letters.mjs'

const TAU=Math.PI*2
const shift=(quads,x,y)=>quads.map(q=>q.map(([a,b])=>[a+x,b+y]))
const circle=(r0,r1,x=0,y=0,n=26)=>steps(0,TAU,n).slice(0,-1).map((t,i)=>{
  const u=t+TAU/n,c=(r,a)=>[x+r*Math.cos(a),y+r*Math.sin(a)]
  return [c(r0,t),c(r1,t),c(r1,u),c(r0,u)]
})

// ---- Marks on the bodywork, cut from foil -----------------------------------
// A point of the body side beside z on either side of the car, for text that
// reads from left to right on both.
function onBody(s,z,y,lift=.004){
  const {skin}=coach('saloon').body
  return (u,v)=>{
    const p=skin.on(skin.find(['z',z-s*u]),y+v,lift)
    return {p:[s*p[0],p[1],p[2]],n:[s*p[3],p[4],p[5]]}
  }
}
function onTail(y,lift=.0035){
  const {skin}=coach('saloon').body
  return (u,v)=>{const p=skin.on(skin.length-Math.abs(u),y+v,lift),s=u<0?-1:1;return {p:[s*p[0],p[1],p[2]],n:[s*p[3],p[4],p[5]]}}
}
export function marks(fine){
  const m=new Model(),step=fine?.09:.3
  const {from,to,low,high}=BAND,tall=high-low,cell=tall/2
  for(const s of [-1,1]){
    // Two rows of checks between two lines, cut at the gap between the doors.
    const at=onBody(s,0,low),checks=[]
    for(const [a,b] of [[from,.243],[.257,to]]){
      const n=Math.round((b-a)/cell),k=(b-a)/n
      for(let i=0;i<n;i++)checks.push(box(k,cell,-s*(a+(i+.5)*k),cell*(i%2?.5:1.5)))
      for(const y of [-.009,tall+.009])checks.push(...steps(a,b,fine?10:4).slice(0,-1).map((q,i,all)=>box((b-a)/all.length,.007,-s*(q+(b-a)/all.length/2),y)))
    }
    m.put(F.OWN,decal(checks,at,step))
    const front=onBody(s,-.27,.565),rear=onBody(s,.62,.553)
    m.put(F.OWN,decal([...write('BREAKWATER',.083,{weight:1.4,space:1.7}),...shift(write('CAB COMPANY',.045,{weight:1.2,space:2.2}),0,-.078),
      ...shift(write('555-0148',.034,{weight:1.2}),0,-.135)],front,step))
    m.put(F.OWN,decal(write('TAXI',.125,{weight:1.7,space:1.7,stretch:1.25}),rear,step))
    if(!fine)continue
    // Fares on a white card, the number of the cab, and the mark of the company.
    m.put(F.WHITE,decal([box(.33,.098)],onBody(s,.62,.432),.05))
    m.put(F.BLACK,decal([...shift(write('START 3.20',.0185,{weight:1.2}),-.07,.03),...shift(write('PER KM 1.90',.0185,{weight:1.2}),-.07,0),
      ...shift(write('WAITING 0.60',.0185,{weight:1.2}),-.07,-.03),...shift(write('417',.05,{weight:1.4}),.1,0),box(.003,.08,.036)],onBody(s,.62,.432,.0055),.05))
    const mark=onBody(s,-1.36,.8),wave=y=>steps(-.04,.04,8).slice(0,-1).map(x=>{
      const h=v=>y+.008*Math.sin(v*110),e=x+.01
      return [[x,h(x)-.005],[e,h(e)-.005],[e,h(e)+.005],[x,h(x)+.005]]
    })
    m.put(F.OWN,decal([...circle(.052,.062),...wave(.02),...wave(0),...wave(-.02)],mark,.05))
    m.put(F.OWN,decal(write('417',.05,{weight:1.4}),onBody(s,-1.93,.56),.05))
  }
  if(fine)m.put(F.OWN,decal(write('BREAKWATER CAB',.034,{weight:1.3,space:1.8}),onTail(.905),.05),decal(write('417',.05,{weight:1.4}),onTail(.51),.05))
  return m
}

// ---- The sign on the roof ---------------------------------------------------
const {z:Z,w:W,h:H,d:D,round:E}=SIGN,TOP=roofAt(0)[1],MIDDLE=TOP+.066+H/2
// Where the face of the housing lies at x, y from its middle.
const housing=(x,y)=>{const r=2/E;return D/2*Math.max(0,1-Math.abs(x*2/W)**r-Math.abs(y*2/H)**r)**(1/r)}
const front=(dir,lift=.0012)=>(u,v)=>({p:[dir*u,MIDDLE+v,Z+dir*(housing(u,v)+lift)],n:[0,0,dir]})
// The last row of a pod stops short of its pole and leaves a slit, hence the lid.
export const lamp=fine=>new Model().put(F.OWN,pod([0,MIDDLE,Z],[W,H,D],E,fine?44:18,fine?18:8),cube([0,MIDDLE+H/2-.0033,Z],[W*.104,.006,D*.104]))
// The roof under the feet and straps, as the triangles of the shell have it.
let shell=null
function onRoof(x,z){
  const {shapes,boxes}=coach('saloon'),tris=shell??=['Shell','Cage'].filter(n=>shapes['saloon'+n]).flatMap(n=>{
    const a=shapes['saloon'+n],{p,s}=boxes[n],out=[]
    for(let i=0;i<a.length;i+=24){
      const t=[0,8,16].map(o=>[0,1,2].map(k=>a[i+o+k]*s[k]+p[k]))
      if(t.every(q=>q[1]>1.15))out.push(t)
    }
    return out
  })
  let top=0
  for(const [a,b,c] of tris){
    const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2])
    if(Math.abs(det)<1e-9)continue
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)top=Math.max(top,u*a[1]+v*b[1]+(1-u-v)*c[1])
  }
  return top
}
// How far out the roof goes before it falls off towards the door.
const eaves=z=>steps(.45,.85,80).findLast(x=>onRoof(x,z)>TOP-.075)??.55
export function base(fine){
  const m=new Model(),y=TOP+.04
  m.put(F.PLASTIC,block([0,y,Z],[.8,.045,.25],.014))
  for(const dir of [-1,1])m.put(F.BLACK,decal([...write('TAXI',.088,{weight:1.6,space:1.9,stretch:1.5}),...(fine?[box(.56,.005,0,.056),box(.56,.005,0,-.056)]:[])],front(dir),fine?.05:.4))
  if(!fine){for(const x of [-.3,.3])m.put(F.RUBBER,block([x,TOP+.008,Z],[.07,.05,.2],.01));return m}
  // A lip with a gasket holds the housing, on six screws.
  m.put(F.GLOSS_BLACK,block([0,y+.024,Z],[.755,.014,.222],.006));m.put(F.RUBBER,block([0,y+.03,Z],[.735,.01,.206],.004))
  for(const x of [-.375,0,.375])for(const d of [-1,1])m.put(F.STEEL,can([x,y+.022,Z+d*.114],'y',.0065,.006,8))
  // The ends say when the driver goes home. They are dark while he works.
  for(const s of [-1,1]){
    m.put(F.AMBER_LENS,pod([s*.366,MIDDLE-.008,Z],[.05,.1,.13],.45,14,8));m.put(F.GLOSS_BLACK,pod([s*.355,MIDDLE-.008,Z],[.045,.118,.15],.4,14,6))
    m.put(F.BLACK,decal([...shift(write('OFF',.026,{weight:1.3}),0,.016),...shift(write('DUTY',.026,{weight:1.3}),0,-.02)],(u,v)=>({p:[s*.3915,MIDDLE-.008+v,Z-s*u],n:[s,0,0]})))
  }
  // Feet of rubber, and steel straps that hook into the gutter over the doors.
  for(const x of [-.29,.29])for(const d of [-.075,.075]){
    const h=onRoof(x,Z+d)
    m.put(F.RUBBER,spin([[.034,0],[.036,.006],[.028,.016],[.024,TOP+.022-h]],16,'y',[x,h-.001,Z+d]))
  }
  for(const s of [-1,1])for(const d of [-.07,.07]){
    const wide=eaves(Z+d),way=steps(.435,wide,8).map(x=>[s*x,onRoof(x,Z+d)+.004,Z+d])
    m.put(F.STEEL,run([[s*.385,y+.004,Z+d],[s*.41,y-.012,Z+d],...way],beam(.024,.0025)),block([s*wide,way[8][1]+.001,Z+d],[.022,.012,.034],.003))
    m.put(F.DARK_STEEL,block([s*.385,y+.008,Z+d],[.03,.012,.04],.003),bolt([s*.385,y+.014,Z+d],'y',.009,.008))
    m.put(F.CHROME,can([s*.5,onRoof(.5,Z+d)+.005,Z+d],'y',.007,.009,6))
  }
  // Its cable runs back over the roof to the rear screen under small clips.
  const cable=steps(0,1,12).map(t=>{const q=mix(Z+.15,.98,t),x=.05+.05*Math.sin(t*3);return [x,onRoof(x,q)+.004,q]})
  m.put(F.BLACK,tube([[.05,y,Z+.115],...cable],.0042,{n:6}))
  for(const i of [3,7,11])m.put(F.PLASTIC,cube([cable[i][0],cable[i][1]+.002,cable[i][2]],[.024,.007,.01]))
  // A stub of an aerial for the dispatcher, and the plate of the maker.
  m.put(F.PLASTIC,spin([[.022,0],[.02,.01],[.007,.018],[.0045,.03],[.0035,.2],[.006,.202],[.006,.21],[0,.213]],12,'y',[-.18,onRoof(.18,.72)-.001,.72]))
  m.put(F.ALUMINIUM,cube([.24,y+.006,Z+.126],[.05,.018,.002]))
  return m
}
