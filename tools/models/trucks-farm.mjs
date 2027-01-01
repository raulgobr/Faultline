import {FINISH as F} from '../../src/game/finishes.js'
import {steps,block,vertex} from '../../src/game/automotive-mesh.js'
import {Model,cube,tube,can,spin,plate,run,beam} from './trucks-bits.mjs'
import {write,decal,wall} from './trucks-letters.mjs'
import {pane,noise} from './trucks-country.mjs'

// The tractor of a farm: a long bonnet, a cab of glass between four posts, broad
// guards over the rear wheels and a bale of straw on the forks behind.
export const REAR={x:.8,y:.8,z:.72,r:.8,w:.44},FRONT={x:.76,y:.52,z:-1.42,r:.52,w:.32}
const FLOOR=1.12,ROOF=2.62
// The posts of the cab, bottom and top: [x, z below, z above].
const POSTS=[[.6,-.42,-.3],[.62,1.2,1.02]]
export function tractor(fine){
  const m=new Model(),n=fine?9:5
  // Gearbox, axles and the frame under the engine.
  m.put(F.DARK_STEEL,cube([0,.86,-.2],[.46,.44,2.6]),cube([0,.8,REAR.z],[1.2,.3,.36]),cube([0,.56,FRONT.z],[1.24,.15,.2]))
  // Bonnet: narrow, higher towards the cab, with a dark grille around the nose.
  m.put(F.OWN,block([0,1.36,-1.32],[.74,.44,1.66],fine?.09:.05),block([0,1.45,-.62],[.8,.42,.36],.05))
  m.put(F.BLACK,block([0,1.32,-2.1],[.66,.5,.2],.06),cube([0,1.12,-1.3],[.6,.16,1.5]))
  m.put(F.DARK_STEEL,block([0,.84,-2.24],[.62,.34,.34],.05))
  for(const s of [-1,1]){
    m.put(F.LAMP,cube([s*.2,1.42,-2.204],[.17,.09,.012],'z'))
    m.put(F.WHITE,cube([s*.374,1.42,-1.35],[.006,.07,1.36]))
    m.put(F.GAP,cube([s*.372,1.22,-1.45],[.006,.16,.8]))
    if(fine)m.put(F.WHITE,decal(write('AURORA 90',.1,{weight:1.2}),wall(s>0?'x':'X',[s*.374,1.52,-1.5])))
  }
  // Exhaust with a flap, and the filter of the air on the other side.
  m.put(F.CHROME,tube([[.32,1.52,-.95],[.32,2.5,-.95],[.32,2.6,-.88]],.038,{n,bend:.05}))
  m.put(F.DARK_STEEL,tube([[.32,1.56,-.95],[.32,2.06,-.95]],.062,{n}))
  cab(m,fine)
  guards(m,fine)
  forks(m,fine)
  return m
}
function cab(m,fine){
  const n=fine?8:4
  m.put(F.BLACK,cube([0,FLOOR,.34],[1.2,.08,1.62]),cube([0,1.36,1.16],[1.16,.44,.06]))
  for(const s of [-1,1]){
    for(const [x,below,above] of POSTS)m.put(F.BLACK,tube([[s*x,FLOOR,below],[s*(x-.04),ROOF,above]],.034,{n}))
    m.put(F.BLACK,tube([[s*.61,1.62,-.38],[s*.62,1.62,1.16]],.022,{n}))
    // Steps up to the door, a rail beside it.
    if(fine)for(let i=0;i<3;i++)m.put(F.GALVANISED,cube([s*.66,.46+i*.22,-.3],[.3,.03,.24]))
    if(fine)m.put(F.YELLOW,tube([[s*.68,1.2,-.45],[s*.7,1.9,-.4]],.014,{n:6}))
    m.put(F.BLACK,tube([[s*.58,2.3,-.36],[s*.92,2.34,-.5]],.014,{n:5}),block([s*.96,2.16,-.5],[.16,.34,.06],.03))
  }
  m.put(F.OWN,block([0,ROOF+.09,.36],[1.42,.18,1.74],.07))
  for(const s of [-1,1]){
    m.put(F.LAMP,cube([s*.46,ROOF+.08,-.525],[.2,.09,.03]),cube([s*.46,ROOF+.08,1.245],[.18,.08,.03]))
    m.put(F.AMBER_LENS,cube([s*.68,ROOF+.05,-.47],[.08,.07,.08]))
  }
  // A beacon turns on every farm road.
  m.put(F.AMBER_LENS,can([.45,ROOF+.18,1],'y',.06,.13,fine?12:6,{bevel:.03}))
  // Seat, column and wheel can be seen through the glass.
  m.put(F.BLACK,block([0,1.52,.62],[.5,.14,.48],.05),block([0,1.88,.86],[.48,.62,.13],.05))
  m.put(F.PLASTIC,cube([0,1.45,-.3],[.46,.62,.2]),tube([[0,1.7,-.24],[0,1.86,-.02]],.03,{n}))
  if(fine)m.put(F.BLACK,spin([...steps(0,Math.PI*2,6).map(t=>[.19+.016*Math.cos(t),.016*Math.sin(t)])],16,'y',[0,0,0]).turned(0,.6).moved(0,1.87,0))
}
// Guards follow the rear wheels, mud on their edge.
function guards(m,fine){
  const {x,y,z,r}=REAR,arc=(t,q)=>[0,y+q*Math.sin(t),z-q*Math.cos(t)]
  for(const s of [-1,1]){
    const path=steps(.25,2.7,fine?14:7).map(t=>{const p=arc(t,r+.12);return vertex([s*x,p[1],p[2]],[0,Math.sin(t),-Math.cos(t)])})
    m.put(F.OWN,run(path.map(v=>v.slice(0,3)),beam(.54,.03),[0,1,0]))
    m.put(F.OWN,plate([[.62,1.3],[.62,1.68],[.2,1.78],[-.5,1.78],[-.86,1.5],[-.86,1.3]].map(([a,b])=>[a-.06,b]),.02,{back:true}).turned(1,-Math.PI/2).moved(s*.55,-.04,z-.02))
    m.put(F.RED_LENS,cube([s*(x+.12),1.5,z+.76],[.16,.09,.03]))
    m.put(F.REFLECTOR,cube([s*(x-.08),1.5,z+.765],[.08,.08,.02]))
  }
}
function forks(m,fine){
  m.put(F.STEEL,cube([0,.72,1.62],[.9,.1,.1]),cube([0,1.16,1.66],[.86,.08,.08]))
  for(const s of [-1,1]){
    m.put(F.DARK_STEEL,tube([[s*.3,.86,1.1],[s*.36,.72,1.62]],.035,{n:fine?7:4}),tube([[s*.3,1.18,1.1],[s*.34,1.16,1.64]],.028,{n:fine?7:4}))
    m.put(F.STEEL,cube([s*.36,.94,1.66],[.07,.5,.07]),spin([[.032,0],[.028,.9],[.002,1.12]],fine?8:5,'z',[s*.36,.72,1.66]))
  }
}
export function bale(fine){
  const m=new Model(),n=fine?22:10,r=.6,w=1.16,at=[-w/2,1.12,2.36],soft=.07
  m.put(F.STRAW,spin([[0,0],[r-soft,0],[r-soft*.3,soft*.3],[r,soft],[r,w-soft],[r-soft*.3,w-soft*.3],[r-soft,w],[0,w]],n,'x',at))
  if(!fine)return m
  for(let i=0;i<5;i++)m.put(F.CREAM,spin([[r+.003,0],[r+.003,.016]],n,'x',[at[0]+.16+i*.21,at[1],at[2]]))
  for(const s of [-1,1])for(const k of [.35,.6,.85])m.put(F.SAND,spin([[r*k+.012,.002],[r*k,.002]],14,s>0?'x':'X',[s>0?at[0]+w:at[0],at[1],at[2]]))
  // Loose ends stick out all around it.
  for(let i=0;i<26;i++){
    const t=noise(i,1)*6.28,x=at[0]+w*noise(i,2),y=at[1]+r*Math.sin(t),z=at[2]+r*Math.cos(t),l=.05+.08*noise(i,3)
    m.put(F.STRAW,tube([[x,y,z],[x+(noise(i,4)-.5)*.08,y+l*Math.sin(t),z+l*Math.cos(t)]],.004,{n:3,caps:false}))
  }
  return m
}
// Four panes between the posts, and one in the roof line above the bonnet.
export function glass(){
  const m=new Model()
  for(const s of [-1,1])m.put(F.OWN,plate([[-1.14,1.18],[.4,1.18],[.29,ROOF-.02],[-1,ROOF-.02]].map(([a,b])=>[s>0?a:-a,b]),.004).turned(1,s*Math.PI/2).moved(s*.592,0,0))
  m.put(F.OWN,plate([[-.56,1.68],[.56,1.68],[.54,ROOF-.02],[-.54,ROOF-.02]],.004).turned(1,Math.PI).moved(0,0,-.35))
  m.put(F.OWN,plate([[-.57,1.6],[.57,1.6],[.54,ROOF-.02],[-.54,ROOF-.02]],.004).moved(0,0,1.1))
  return m
}

// ---- a camper: a van with a house on its back ----
const FROM=-.72,TO=2.78,WIDE=1.12,LOW=.86,TOP=2.98,AXLE=1.62
export function camper(fine){
  const m=new Model(),mid=(FROM+TO)/2,x=WIDE+.002
  m.put(F.WHITE,block([0,(LOW+TOP)/2,mid],[WIDE*2,TOP-LOW,TO-FROM],fine?.07:.04))
  // The bed over the cab, drawn in towards the front.
  m.put(F.WHITE,block([0,2.7,-1.12],[2.08,.56,1.36],fine?.17:.1))
  // A skirt that leaves the rear wheels free.
  for(const s of [-1,1])for(const [a,b] of [[FROM+.02,AXLE-.44],[AXLE+.44,TO-.04]])m.put(F.WHITE,cube([s*(WIDE-.05),.66,(a+b)/2],[.08,.46,b-a]))
  m.put(F.PLASTIC,cube([0,.55,TO-.1],[2.1,.2,.2]))
  for(const s of [-1,1]){
    const face=s>0?'x':'X',flip=q=>s>0?q.map(([a,b])=>[-a,b]).reverse():q
    // Two waves in the colour of the van run along the side.
    const wave=(y0,h,c)=>m.put(c,decal(steps(0,1,fine?12:5).slice(0,-1).map((t,i)=>{
      const k=1/(fine?12:5),f=q=>y0+.24*q*q*(3-2*q),a=FROM+.1+t*3.3,b=FROM+.1+(t+k)*3.3
      return flip([[a-mid,f(t)-1.4],[b-mid,f(t+k)-1.4],[b-mid,f(t+k)+h*(1-.6*(t+k))-1.4],[a-mid,f(t)+h*(1-.6*t)-1.4]])
    }),wall(face,[s*x,1.4,mid]),.6))
    wave(1.12,.15,F.ORANGE);wave(1.0,.07,F.BLUE)
    for(const [w,h,y,z] of s>0?[[.8,.5,2.06,2.1],[.5,.34,2.62,-1.1]]:[[1.1,.5,2.06,.4],[.7,.5,2.06,2.0],[.5,.34,2.62,-1.1]]){
      const out=z<-1?1.042:x
      m.put(F.BLACK,pane(w+.07,h+.07,[s*out,y,z],face,.08))
      m.put(F.WINDOW,pane(w,h,[s*(out+.007),y,z],face,.06))
    }
  }
  // Door with its step, and the awning rolled up over it.
  m.put(F.GREY,pane(.64,1.72,[x+.001,1.78,.5],'x',.06));m.put(F.WINDOW,pane(.34,.42,[x+.008,2.25,.5],'x',.05))
  m.put(F.GREY,run([[WIDE+.05,2.86,-.4],[WIDE+.05,2.86,2.4]],beam(.1,.11)))
  back(m,fine)
  if(!fine)return m
  m.put(F.BLACK,cube([x+.02,1.7,.76],[.03,.1,.03]));m.put(F.GALVANISED,cube([WIDE+.02,.6,.5],[.24,.03,.6]))
  m.put(F.GLOSS_BLACK,block([-.1,TOP+.03,1.9],[1.1,.03,.7],.01))
  for(const z of [.3,1.1])m.put(F.GREY,block([.1,TOP+.05,z],[.42,.1,.42],.03))
  return m
}
// Two bicycles on a rack, a ladder and the lamps.
function back(m,fine){
  const z=TO+.002,n=fine?16:8
  m.put(F.BLACK,pane(1.0,.5,[.1,2.2,z],'z',.08));m.put(F.WINDOW,pane(.93,.43,[.1,2.2,z+.007],'z',.06))
  for(const s of [-1,1]){
    m.put(F.RED_LENS,cube([s*.98,.98,z+.01],[.16,.12,.03]));m.put(F.AMBER_LENS,cube([s*.98,1.1,z+.01],[.16,.08,.03]))
    m.put(F.GALVANISED,tube([[s*.5,.95,z],[s*.5,.95,z+.42]],.016,{n:5}))
  }
  for(const x of [-.92,-.62])m.put(F.ALUMINIUM,tube([[x,1.2,z+.05],[x,TOP+.06,z+.05],[x,TOP+.06,z-.3]],.014,{n:5}))
  if(fine)for(let i=0;i<6;i++)m.put(F.ALUMINIUM,tube([[-.92,1.34+i*.28,z+.05],[-.62,1.34+i*.28,z+.05]],.012,{n:5}))
  for(const [d,c] of [[.16,F.RED],[.33,F.GREEN]]){
    const at=z+d,wheel=x=>m.put(F.RUBBER,spin([[.33,-.014],[.345,0],[.33,.014],[.315,0],[.33,-.014]],n,'z',[x,1.32,at]))
    wheel(-.52);wheel(.52)
    const rod=(a,b)=>m.put(c,tube([[a[0],a[1],at],[b[0],b[1],at]],.016,{n:fine?6:4}))
    rod([-.52,1.32],[-.2,1.74]);rod([-.2,1.74],[.36,1.76]);rod([-.2,1.74],[0,1.3]);rod([0,1.3],[.36,1.76]);rod([.36,1.86],[.52,1.32]);rod([-.52,1.32],[0,1.3])
    m.put(F.BLACK,cube([-.24,1.82,at],[.24,.04,.09]),tube([[.34,1.9,at-.12],[.34,1.9,at+.12]],.013,{n:5}))
  }
}
