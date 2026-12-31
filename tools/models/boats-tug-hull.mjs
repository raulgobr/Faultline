import {FINISH as F} from '../../src/game/finishes.js'
import {sheet,steps,unit} from '../../src/game/automotive-mesh.js'
import {TAU} from '../../src/game/common.js'
import {disc,streak} from './boats-hull.mjs'
import {flatRim} from './boats-house.mjs'
import {hatch,locker,mushroom} from './boats-cutter.mjs'
import {Mesh,Model,bent,block,bollard,bolt,brick,chain,cleat,coil,corner,drum,framed,lathe,lettering,lying,merge,outline,ringAt,rod,slab,tube,tyre} from './boats-kit.mjs'

// The hull of the harbour tug: an oval of 20 by 7.1 m with upright sides, like
// the drum that stands for it when something hits it, so that holes lie on the
// plating. Bow along +X, water line at 0. Angles run from the bow (0) by the
// side (a quarter turn) to the stern (half a turn).
const L=10,B=3.55,OUT=.02,HALF=Math.PI/2
export const DECK=2.41,BAND=2.08
export const wide=x=>B*Math.sqrt(Math.max(0,1-(x/L)**2))
const railY=x=>3.02+.62*Math.max(0,x/L)**2+.1*Math.max(0,-x/L)**2
// How far the plating stands out of the oval: the bulwark leans outwards, most at the bow.
const flare=(x,y)=>OUT+Math.max(0,(y-2.35)/(railY(x)-2.35))*(.05+.3*Math.max(0,x/L)**2)
function on(a,s,y,lift=0){
  const c=Math.cos(a),k=Math.sin(a),l=Math.hypot(c/L,k/B),n=[c/L/l,0,k/B/l],out=flare(c*L,y)+lift
  return {p:[c*L+n[0]*out,y,s*(k*B+n[2]*out)],n:[n[0],0,s*n[2]]}
}
// Lengths along the oval, to lay flat things on it without stretching them.
const N=500,arc=[0]
for(let i=1;i<=N;i++){
  const [a,b]=[i-1,i].map(k=>on(k*Math.PI/N,1,0).p)
  arc.push(arc[i-1]+Math.hypot(b[0]-a[0],b[2]-a[2]))
}
const lengthTo=a=>{const q=a/Math.PI*N,i=Math.min(N-1,Math.floor(q));return arc[i]+(arc[i+1]-arc[i])*(q-i)}
function angleAt(l){
  let lo=0,hi=N
  while(hi-lo>1){const k=lo+hi>>1;if(arc[k]<l)lo=k;else hi=k}
  return (lo+(l-arc[lo])/(arc[hi]-arc[lo]))*Math.PI/N
}
const angleOf=x=>Math.acos(Math.max(-1,Math.min(1,x/L)))
// x to the right, y the height, z out of the plating, on side s around x.
const drape=(mesh,s,x)=>mesh.map(w=>{
  const {p,n}=on(angleAt(Math.max(.01,Math.min(arc[N]-.01,lengthTo(angleOf(x))-s*w[0]))),s,w[1],w[2]),[a,b,c]=[w[3],w[4],w[5]]
  w[0]=p[0];w[1]=p[1];w[2]=p[2]
  w[3]=n[2]*a+n[0]*c;w[4]=b;w[5]=-n[0]*a+n[2]*c
})
const round=(from,to,n,y,lift=0)=>steps(from,to,n).map(q=>on(Math.abs(q),q<0?-1:1,typeof y==='function'?y(Math.cos(q)*L):y,lift).p)

// One end of the hull: its plating, bulwark, fender and what hangs on them.
function end(fine,bow){
  const m=new Model(fine),[from,to]=bow?[0,HALF]:[HALF,Math.PI],n=fine?26:13
  const skin=(s,levels,out)=>sheet(steps(from,to,n),levels,(a,y)=>on(Math.min(Math.PI,Math.max(0,a)),s,y,fine?-.007*Math.sin(a*30)**2*Math.sin((y+.6)*1.3)**2:0).p,{flip:out*s>0})
  for(const s of [1,-1]){
    m.put(F.RED,skin(s,[-.66,.1],1))
    m.put(F.TINT,skin(s,fine?[.1,.8,1.5,2.35]:[.1,2.35],1),sheet(steps(from,to,n),[0,1],(a,v)=>{const x=Math.cos(a)*L;return on(a,s,2.35+v*(railY(x)-2.35)).p},{flip:s>0}))
    m.put(F.SAND,sheet(steps(from,to,n),[0,1],(a,v)=>{const x=Math.cos(a)*L;return on(a,s,DECK-.02+v*(railY(x)-DECK+.02),-.08).p},{flip:s<0}))
    m.paint(F.WHITE,sheet(steps(from,to,n),[.12,.2],(a,y)=>on(a,s,y,.008).p,{flip:s>0}))
  }
  // Around the end: from port over the bow or the stern to starboard.
  const ring=(k,y,lift)=>bow?round(-HALF,HALF,k,y,lift):steps(HALF,Math.PI*2-HALF,k).map(q=>on(q>Math.PI?TAU-q:q,q>Math.PI?-1:1,typeof y==='function'?y(Math.cos(q)*L):y,lift).p)
  m.put(F.RUBBER,tube(ring(fine?40:14,BAND,.03),.17,fine?8:5))
  m.put(F.BLACK,tube(ring(fine?40:14,x=>railY(x)+.03,-.04),.065,fine?7:4))
  sides(m,bow)
  if(bow)pudding(m)
  else for(const [text,h,y] of [['HERON',.34,2.55],['BREAKWATER',.16,1.55]])m.paint(F.WHITE,sternText(text,h,y))
  return m
}
const sternText=(text,h,y)=>lettering(text,h,{z:.014}).moved(0,y,0).map(w=>{
  const side=w[0]>0?1:-1,{p,n}=on(angleAt(arc[N]-Math.min(arc[N]-.01,Math.max(.0,Math.abs(w[0])))),side,w[1],w[2])
  w[0]=p[0];w[1]=p[1];w[2]=p[2];w[3]=n[0];w[4]=0;w[5]=n[2]
})
export const bow=fine=>end(fine,true)
export const stern=fine=>end(fine,false)

function sides(m,bow){
  const {fine}=m,tyres=bow?[1.3,4.3,7.0]:[-1.7,-4.7,-7.3]
  for(const s of [1,-1]){
    for(const x of tyres){
      const {p,n}=on(angleOf(x),s,1.28,.21),X=[n[2],0,-n[0]],hung=mesh=>framed(mesh,p,X,[0,1,0],n)
      m.put(F.TYRE,hung(tyre(.46,.24,fine?14:6)))
      if(!fine)continue
      m.put(F.GALVANISED,hung(chain([-.1,.36,0],[-.26,railY(x)-1.3,-.1],.2,.018)),hung(chain([.1,.36,0],[.26,railY(x)-1.3,-.1],.2,.018)))
    }
    // Upright rubber bars below the great fender.
    for(const x of bow?[2.8,5.7,8.2]:[-.2,-3.2,-6.1,-8.6]){const a=angleOf(x);m.put(F.RUBBER,rod(on(a,s,.42,.03).p,on(a,s,1.95,.03).p,.09,fine?7:4))}
    const put=(finish,mesh,x)=>m.put(finish,drape(mesh,s,x)),mark=(finish,mesh,x)=>m.paint(finish,drape(mesh,s,x))
    if(bow)mark(F.WHITE,lettering('HERON',.36,{z:.016,wide:1.1,bold:.2,bend:fine?3:12}).moved(0,2.56,0),6.6)
    const ports=bow?[.9,3.3,5.4]:[-1.4,-3.9,-6.2]
    for(const [i,x] of ports.entries()){
      if(!(bow&&x>5))put(F.GAP,slab(outline(.66,.18,.06,1),.012,.012).moved(0,2.53,0),x)
      if(fine&&!(bow&&x>5)){
        put(F.TINT,flatRim(outline(.76,.28,.08,1),outline(.66,.18,.06,1),.022).moved(0,2.53,0),x)
        mark(F.RUSTY,streak(2.42,.3,.4,i*2+s+5),x)
      }
    }
    if(!fine)continue
    // Welds, draught marks, zinc, outlets.
    for(let l=.9;l<arc[N/2];l+=1.55){
      const a=bow?angleAt(l):Math.PI-angleAt(l)
      m.put(F.TINT,tube([-.5,.6,1.9].map(y=>on(a,s,y,.001).p),.008,3,{caps:false}),tube([2.36,railY(Math.cos(a)*L)].map(y=>on(a,s,y,.001).p),.008,3,{caps:false}))
    }
    const x=bow?8.9:-9.1
    for(let i=0;i<4;i++)mark(F.WHITE,lettering(String(10+i*2),.11,{z:.012,bold:.2}).moved(0,.3+i*.26,0),x)
    for(const [q,y,r] of bow?[[3.5,.75,.05]]:[[-2.6,.7,.09],[-5.6,.62,.07],[-6.6,.85,.05]]){
      put(F.STEEL,lathe([[r*1.35,0],[r*1.35,.03],[r*.9,.05]],9).turned(0,TAU/4).moved(0,y,0),q)
      put(F.GAP,disc(r*.9,.035,9).moved(0,y,0),q)
      mark(F.RUSTY,streak(y-r,.4,r*2.6,q+s),q)
    }
    if(bow)anchor(m,s)
  }
  if(!fine)return
  // Steel strips that hold the fender, its joints, and brackets of the bulwark.
  const span=bow?[0,HALF]:[HALF,Math.PI]
  for(const s of [1,-1]){
    for(const y of [BAND-.2,BAND+.2])m.put(F.DARK_STEEL,tube(steps(...span,22).map(a=>on(a,s,y,.135).p),.026,4,{caps:false}))
    for(let l=.6;l<arc[N/2];l+=1.15){
      const a=bow?angleAt(l):Math.PI-angleAt(l),{p,n}=on(a,s,BAND,.2),x=Math.cos(a)*L
      m.put(F.GAP,framed(brick([0,0,-.02],[.018,.24,.05]),p,[n[2],0,-n[0]],[0,1,0],n))
      const foot=on(a,s,DECK,-.09).p,top=on(a,s,railY(x)-.04,-.09).p,inn=on(a,s,DECK,-.36).p,k=[n[2],0,-n[0]]
      for(const t of [1,-1])m.put(F.SAND,plate3(foot,inn,top,k.map(q=>q*t)))
    }
  }
}
const plate3=(a,b,c,n)=>{
  const mesh=new Mesh(),u=b.map((q,i)=>q-a[i]),v=c.map((q,i)=>q-a[i]),w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  const list=w[0]*n[0]+w[1]*n[1]+w[2]*n[2]>0?[a,b,c]:[a,c,b]
  mesh.tri(...list.map(p=>corner(p,n)))
  return mesh
}
// The rope fender on the stem, with its beard down to the water.
function pudding(m){
  const {fine}=m,path=k=>round(-.62,.62,k,x=>railY(x)-.24,.2)
  m.put(F.ROPE,tube(path(fine?22:8),t=>.1+.24*Math.sin(Math.PI*t)**.7,fine?10:5))
  if(!fine){m.put(F.ROPE,...[-.16,0,.16].map(q=>rod(on(Math.abs(q),q<0?-1:1,2.8,.2).p,on(Math.abs(q),q<0?-1:1,1.1,.16).p,.13,4)));return}
  const line=path(26)
  for(let i=2;i<25;i++){
    const r=.115+.24*Math.sin(Math.PI*i/26)**.7,t=unit(line[i+1][0]-line[i-1][0],0,line[i+1][2]-line[i-1][2]),b=[t[2],0,-t[0]]
    m.put(F.CANVAS,tube(steps(0,TAU,9).slice(1).map(q=>line[i].map((v,k)=>v+(k===1?Math.sin(q)*r:b[k]*Math.cos(q)*r))),.028,4,{closed:true}))
  }
  for(let i=0;i<15;i++){
    const q=(i-7)*.047,side=q<0?-1:1,low=.95+.09*Math.abs(i-7)+(i%3)*.12,a=Math.abs(q)
    m.put(F.ROPE,tube([on(a,side,2.85,.36).p,on(a,side,2.2,.4).p,on(a,side,low+.4,.26).p,on(a,side,low,.2).p],t=>.075-.03*t,6))
  }
}
function anchor(m,s){
  const put=(finish,mesh)=>m.put(finish,drape(mesh.moved(0,1.35,0),s,8.0))
  put(F.STEEL,ringAt([0,.38,.03],.17,.04,'z',12,5))
  put(F.GAP,disc(.17,.02,12).moved(0,.38,0))
  put(F.DARK_STEEL,merge(block([0,.14,.1],[.08,.56,.08],.015),block([0,-.16,.11],[.52,.15,.17],.04)))
  for(const t of [-1,1]){
    const fluke=[[.09,0],[.25,0],[.28,.26],[.17,.52],[.1,.26]].map(([a,b])=>[a*t,b])
    put(F.DARK_STEEL,slab(t>0?fluke:fluke.reverse(),.05,.14).moved(0,-.12,0))
  }
  m.paint(F.RUSTY,drape(streak(1.12,.8,.4,4),s,8.0))
}

// --- the deck -------------------------------------------------------------------

function plates(m,from,to){
  const n=m.fine?Math.round((to-from)*2):5,mesh=new Mesh(),up=[0,1,0]
  const p=(x,s)=>{const q=Math.max(-9.96,Math.min(9.96,x));return corner([q,DECK,s*Math.max(.02,wide(q)-.05)],up,q,s)}
  steps(from,to,n).forEach((x,i,all)=>{if(i)mesh.quad(p(all[i-1],1),p(x,1),p(x,-1),p(all[i-1],-1))})
  m.put(F.TINT,mesh)
}
const mat=(m,x,z,w,d)=>m.put(F.ROOFING,brick([x,DECK+.004,z],[w,.012,d]))
// Two posts and a bar across, made for the pull of a ship.
function bitts(m,x,gap,h,r){
  const n=m.fine?16:6
  for(const s of [1,-1])m.put(F.YELLOW,lathe([[r*1.5,0],[r*1.5,.04],[r,.05],[r,h*.86],[r*1.3,h*.9],[r*1.3,h],[0,h+.03]],n).moved(x,DECK,s*gap))
  m.put(F.YELLOW,rod([x,DECK+h*.55,-gap-r*3],[x,DECK+h*.55,gap+r*3],r*.62,m.fine?12:5))
}
export function foredeck(fine){
  const m=new Model(fine)
  plates(m,0,9.96)
  bitts(m,7.75,.5,.85,.13)
  if(!fine){mat(m,7.4,0,1.1,3.2);return m}
  for(const z of [-1.55,-.5,.55,1.6])mat(m,7.3,z,.95,.92)
  for(const s of [1,-1]){
    for(let x=.3;x<6;x+=1.1)mat(m,x,s*(wide(x+.5)+2.3)/2,.98,Math.max(.2,wide(x+.6)-2.62))
    m.put(F.BLACK,bollard(.09,.34,.36).turned(1,s*.7).moved(6.9,DECK,s*2.05))
    m.put(F.BLACK,framed(cleat(.4),[3.4,DECK,s*(wide(3.4)-.3)],[1,0,0],[0,1,0]))
  }
  // Windlass with its chains to the pipes, a rope coil, a hatch to the locker.
  m.put(F.GREY,block([8.65,DECK+.22,0],[.42,.44,.5],.04))
  for(const s of [1,-1]){
    m.put(F.DARK_STEEL,lying([[0,-.15],[.17,-.15],[.13,-.05],[.13,.05],[.17,.15],[0,.15]],14,'z').moved(8.65,DECK+.3,s*.4))
    m.put(F.STEEL,chain([8.75,DECK+.42,s*.4],[9.15,DECK+.1,s*.62],.11,.016))
  }
  m.put(F.ROPE,coil(.3).moved(7.35,DECK+.01,1.15),...[0,1,2,3].map(k=>ringAt([7.75,DECK+.12+k*.07,.5],.165,.036,'y',14,5)))
  hatch(m,7.0,DECK,-.85,.6)
  return m
}
export function aftdeck(fine){
  const m=new Model(fine)
  plates(m,-9.96,0)
  bitts(m,-8.45,.62,.95,.15)
  // Arches that carry the tow line over the heads of the crew.
  for(const [x,h] of [[-4.35,3.95],[-7.45,3.75],[-9.15,3.45]]){
    const w=wide(x)-.16
    m.put(F.YELLOW,bent([[x,DECK,-w],[x,h-.35,-w],[x,h,-w*.62],[x,h,w*.62],[x,h-.35,w],[x,DECK,w]],.055,fine?9:4,.3,fine?4:1))
    if(fine)for(const s of [1,-1])m.put(F.YELLOW,block([x,DECK+.03,s*w],[.24,.06,.2],.015),rod([x,h-.62,s*w],[x,h-.05,s*w*.62],.03,6))
  }
  hatch(m,-3.35,DECK,0,1.35)
  for(const s of [1,-1]){
    mushroom(m,-2.55,DECK,s*2.1,.16)
    cowl(m,-4.7,DECK,s*1.75,1.15,.15)
    locker(m,-2.7,DECK,s*2.85,1.1,.6,.42)
    m.put(F.BLACK,bollard(.1,.38,.4).turned(1,-s*.35).moved(-6.9,DECK,s*2.1))
    if(!fine)continue
    m.put(F.BLACK,framed(cleat(.42),[-5.2,DECK,s*(wide(-5.2)-.32)],[1,0,0],[0,1,0]))
    m.put(F.ROPE,coil(.34).moved(-7.9,DECK+.01,s*1.45))
    for(const x of [-1,-1.98])mat(m,x,s*2.9,.9,.72)
    for(const x of [-4.2,-5.25])mat(m,x,s*1.0,.95,.85)
    for(const x of [-6.35,-7.4])mat(m,x,s*1.72,.95,.6)
    m.put(F.STEEL,ringAt([-8.6,DECK+.05,s*1.25],.06,.013,'x',9,4))
  }
  if(!fine)return m
  for(const x of [-9.0,-9.5])mat(m,x,0,.42,1.1)
  for(let i=0;i<4;i++)m.put(F.ROPE,ringAt([-8.45,DECK+.14+i*.075,-.62],.19,.038,'y',14,5))
  // The roller in the stern over which the line leaves.
  m.put(F.STEEL,rod([-9.82,3.2,-.62],[-9.82,3.2,.62],.1,14))
  for(const s of [1,-1])m.put(F.DARK_STEEL,block([-9.82,3.1,s*.7],[.3,.42,.1],.02),rod([-9.72,3.12,s*.6],[-9.72,3.6,s*.6],.055,10))
  m.put(F.RED,drum(.07,.5,9).moved(-2.2,DECK+.25,1.5),rod([-2.2,DECK+.38,1.5],[-2.45,DECK+.38,1.5],.045,8))
  return m
}
// A ventilator with a bell mouth that looks for the wind.
export function cowl(m,x,y,z,h,r,finish=F.CREAM){
  const n=m.fine?14:6,path=[[x,y,z],[x,y+h*.72,z],[x+r*.35,y+h*.93,z],[x+r*1.25,y+h,z]]
  m.put(finish,tube(path,t=>r*(t>.99?1.75:t>.6?1.3:1),n,{caps:false}))
  m.put(F.RED,framed(disc(r*1.6,0,n),[x+r*1.12,y+h,z],[0,0,-1],[0,1,0],[1,0,0]))
  if(m.fine)m.put(finish,ringAt([x+r*1.25,y+h,z],r*1.75,.018,'x',n,5),lathe([[r*1.4,0],[r*1.4,.04],[r,.06]],n).moved(x,y,z))
}
