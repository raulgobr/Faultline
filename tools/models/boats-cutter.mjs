import {FINISH as F} from '../../src/game/finishes.js'
import {sheet,steps} from '../../src/game/automotive-mesh.js'
import {TAU} from '../../src/game/common.js'
import {rimmed} from './boats-house.mjs'
import {Lines,disc,rake,slash,streak} from './boats-hull.mjs'
import {Mesh,Model,bent,block,bollard,bolt,brick,chain,cleat,coil,corner,drum,framed,lathe,lettering,lying,merge,mirrorZ,railing,ringAt,rod,slab,outline,tube,tyre} from './boats-kit.mjs'

// The hull of the harbour cutter: 28 m of plating, bow along +X, water line at 0.
export const lines=new Lines({length:28,beam:6.6,low:-1.5,line:.5,top:3.4})
export const BOX={side:{p:[0,1.95,0],s:[28,2.9,6.6]},keel:{p:[0,-.5,0],s:[28,2,6.6]}}

const TYRES=[-11.4,-7.5,1.2,3.9]
// Things that hang on the side: x along the boat, y over the water, z outwards.
function dressed(model,s){
  const on=(finish,mesh,x)=>model.put(finish,lines.drape(mesh,s,x)),mark=(finish,mesh,x)=>model.paint(finish,lines.drape(mesh,s,x))
  // Livery: a broad stripe and a narrow one lean over the bow.
  mark(F.BLUE,slash(s,5.35,1.15,.95,.53,2.8,model.fine?.018:.035,...(model.fine?[16,4]:[6,2])),0)
  mark(F.ORANGE,slash(s,4.82,.3,.95,.53,2.78,model.fine?.018:.035,...(model.fine?[16,1]:[6,1])),0)
  const z=model.fine?.009:.03,bend=model.fine?3:12
  mark(F.BLACK,lettering('BPA 7',.62,{z,wide:.92,bold:.2,bend}).moved(0,1.22,0),9.15)
  mark(F.BLACK,lettering('PORT AUTHORITY',.44,{z,wide:1.12,bold:.2,bend}).moved(0,1.32,0),-2.8)
  // Half pipe with a rubber face that takes the quay, and a second one aft.
  model.put(F.RUBBER,lines.strake(s,-13.9,5.1,2.13,.095,model.fine?8:4,.8,model.fine?1:2.4))
  model.put(F.RUBBER,lines.strake(s,-13.9,-7,1.12,.075,model.fine?6:3,.8,model.fine?1:2.4))
  if(!model.fine){
    for(const x of TYRES)model.put(F.TYRE,tyre(.42,.2,6).moved(x,1.62,lines.at(x,1.62,s).p[2]+s*.13))
    on(F.GAP,merge(...[-9.2,-6.4,-3.8,-1,1.2].map(x=>slab(outline(.62,.15,.05,1),.03,.03).moved(s*x,2.47,0))),0)
    return
  }
  model.put(F.STEEL,lines.strake(s,-13.9,5.2,2.24,.02,4,.8),lines.strake(s,-13.9,5.2,2.02,.02,4,.8))
  model.put(F.TINT,lines.seams(s))
  // Freeing ports with their frames, and what runs out of them.
  for(const [i,x] of [-11.8,-9.2,-6.4,-3.8,-1,1.2,4.2].entries()){
    on(F.GAP,slab(outline(.62,.15,.05,1),.009,.009).moved(0,lines.deckY(x)+.09,0),x)
    on(F.TINT,frame(.72,.25,.62,.15,.05,.024).moved(0,lines.deckY(x)+.09,0),x)
    on(F.STEEL,merge(...[-.15,.15].map(a=>slab([[a-.01,0],[a+.01,0],[a+.01,.16],[a-.01,.16]],.013,.013).moved(0,lines.deckY(x)+.01,0))),x)
    if(i%2)mark(F.RUSTY,streak(lines.deckY(x)+.02,.62,.4,i+s),x)
  }
  // Tyres on chains, one half worn grey by the wall.
  for(const x of TYRES){
    const {p}=lines.at(x,1.62,s),z=p[2]+s*.14
    model.put(F.TYRE,tyre(.42,.21,14).moved(x,1.62,z))
    // A chain on one side and a rope on the other.
    const from=d=>[x+d*.3,1.98,z],to=d=>[x+d,lines.railY(x/28)+.02,s*(lines.inner(x)+.13)]
    model.put(F.GALVANISED,chain(from(-.2),to(-.2),.21,.017))
    model.put(F.ROPE,tube([from(.2),[x+.17,2.5,z],to(.2)],.02,5))
    model.put(F.GALVANISED,rod([x-.2,lines.railY(x/28)-.02,s*(lines.inner(x)+.14)],[x+.2,lines.railY(x/28)-.02,s*(lines.inner(x)+.14)],.018,6))
  }
  // Draught marks fore and aft, the load line, and zinc by the stern.
  for(const x of [11.35,-13.3])for(let i=0;i<5;i++){
    mark(F.BLACK,lettering(String(12+i*2),.1,{z:.009,bold:.2}).moved(0,.6+i*.2,0),x)
    mark(F.BLACK,slab([[.145,0],[.215,0],[.215,.014],[.145,.014]],.009,.009).moved(0,.594+i*.2,0),x)
  }
  mark(F.BLACK,merge(ringMark(.16,.025).moved(0,1.0,0),brick([0,1.0,.008],[.46,.025,.004]),brick([.5,1.0,.008],[.02,.3,.004]),...[-.12,-.04,.05,.13].map(y=>brick([.57,1+y,.008],[.15,.018,.004]))),-3.1)
  for(const x of [-12.4,-11.7,-11])on(F.GALVANISED,block([0,.64,.03],[.34,.1,.05],.02),x)
  // Outlets: bilge, cooling water, galley.
  for(const [x,y,r] of [[-8.2,.86,.075],[-7.7,.86,.075],[2.7,1.0,.045],[5.6,.92,.045],[-2.4,.95,.04]]){
    on(F.STEEL,lathe([[r*1.3,0],[r*1.3,.02],[r*1.05,.05],[r*1.05,.05],[r*.85,.05]],8).turned(0,TAU/4).moved(0,y,0),x)
    on(F.GAP,disc(r*.86,.03,8).moved(0,y,0),x)
    mark(r>.05?F.BLACK:F.RUSTY,streak(y-r,.42,r*2.4,x),x)
  }
  anchor(model,s)
  boarding(model,s)
}
const frame=(w,h,iw,ih,r,z)=>rimmed(outline(w,h,r*1.4,1),outline(iw,ih,r,1),z)
const ringMark=(r,w)=>{
  const mesh=new Mesh(),n=24,at=(i,q)=>corner([Math.cos(i*TAU/n)*q,Math.sin(i*TAU/n)*q,.009],[0,0,1])
  for(let i=0;i<n;i++)mesh.quad(at(i,r-w),at(i,r),at(i+1,r),at(i+1,r-w))
  return mesh
}
// A stockless anchor drawn up into its pipe.
function anchor(model,s){
  const x=11.0,y=2.2,{p,n}=lines.at(x,y,s),X=[1,0,0],Z=n,Y=[n[1]*X[2]-n[2]*X[1],n[2]*X[0]-n[0]*X[2],n[0]*X[1]-n[1]*X[0]].map(q=>q*s)
  const put=(finish,mesh)=>model.put(finish,framed(mesh,p,X,Y[1]<0?Y.map(q=>-q):Y,Z))
  put(F.STEEL,ringAt([0,.34,.03],.2,.045,'z',14,5))
  put(F.GAP,disc(.2,.02,12).moved(0,.34,0))
  put(F.DARK_STEEL,merge(block([0,.12,.1],[.09,.62,.09],.02),block([0,-.2,.12],[.62,.17,.2],.05)))
  for(const t of [-1,1]){
    const fluke=[[.1,0],[.3,0],[.33,.3],[.2,.62],[.12,.3]].map(([a,b])=>[a*t,b])
    put(F.DARK_STEEL,merge(slab(t>0?fluke:fluke.reverse(),.09,.155).moved(0,-.14,0),slab(t>0?fluke.map(([a,b])=>[a*.96+.01*t,b*.96]):fluke.map(([a,b])=>[a*.96+.01*t,b*.96]),.02,.1).moved(0,-.14,0)))
  }
  put(F.STEEL,merge(bolt([-.24,-.2,.22],.035,.02,[0,0,1]),bolt([.24,-.2,.22],.035,.02,[0,0,1])))
  model.paint(F.RUSTY,lines.drape(streak(1.9,.9,.5,3),s,x))
}
// A gate in the bulwark with steps below it.
function boarding(model,s){
  const x=-8.1
  for(let i=0;i<4;i++){
    const y=.95+i*.33,{p}=lines.at(x,y,s)
    model.put(F.STEEL,bent([[x-.2,y,p[2]-s*.02],[x-.2,y,p[2]+s*.11],[x+.2,y,p[2]+s*.11],[x+.2,y,p[2]-s*.02]],.015,4,.04,1))
  }
  for(const d of [-.42,.42])model.put(F.TINT,lines.drape(brick([0,2.62,.008],[.03,.6,.016]),s,x+d))
}
function stern(model){
  const x=-14,back=mesh=>framed(mesh,[x,0,0],[0,0,1],[0,1,0],[-1,0,0])
  model.paint(F.BLACK,back(lettering('GANNET',.34,{z:.004,bend:12}).moved(0,2.1,0)))
  model.put(F.RUBBER,rod([x-.05,1.4,-2.6],[x-.05,1.4,2.6],.1,model.fine?10:5))
  if(!model.fine)return
  model.paint(F.BLACK,back(lettering('BREAKWATER',.17,{z:.004,bend:12}).moved(0,1.82,0)))
  const z=lines.half(-.5,.4)
  model.put(F.STEEL,rod([x-.07,1.53,-z],[x-.07,1.53,z],.018,6),rod([x-.07,1.27,-z],[x-.07,1.27,z],.018,6))
  // Ladder, exhausts with soot, stern lamp, tow post.
  for(const d of [-.2,.2])model.put(F.STEEL,bent([[x,2.95,1.6+d],[x-.13,2.95,1.6+d],[x-.13,.35,1.6+d],[x,.35,1.6+d]],.018,5,.06,1))
  for(let i=0;i<8;i++)model.put(F.STEEL,rod([x-.13,.55+i*.3,1.4],[x-.13,.55+i*.3,1.8],.013,4,false))
  for(const d of [-1.75,-1.3]){
    model.put(F.DARK_STEEL,lying([[.0,-.05],[.1,-.05],[.1,-.05],[.13,0],[.13,.2],[.13,.2],[.11,.2],[.11,.02]],12).turned(1,TAU/2).moved(x,.8,d))
    model.put(F.GAP,back(disc(.11,.05,14).moved(d,.8,0)))
    model.paint(F.BLACK,back(streak(.72,.2,.24,d)))
  }
  model.put(F.PLASTIC,block([x-.05,2.78,0],[.1,.14,.16],.02))
  model.put(F.LAMP,drum(.045,.07,12).moved(x-.12,2.78,0))
  for(const [y,d] of [[1.72,.8],[1.72,-2.2],[2.6,-1.2],[2.6,1.1]])model.paint(F.RUSTY,back(streak(y,.42,.34,d*3).moved(d,0,0)))
  for(const d of [-2.3,2.3])model.put(F.GAP,back(slab(outline(.4,.14,.05,3),0,.003).moved(d,2.52,0)))
}

export function side(fine){
  const m=new Model(fine)
  m.put(F.TINT,lines.plating(fine),lines.transom(),lines.bulwark(fine))
  m.put(F.WOOD,lines.cap(fine))
  for(const s of [1,-1])dressed(m,s)
  stern(m)
  for(const s of [1,-1]){
    const path=steps(-13.75,5.2,fine?14:6).map(x=>[x,lines.railY(x/28)+.04,s*(lines.inner(x)+.06)])
    railing(m,F,path,{height:.52,wires:fine?2:1,every:1.35,post:.017,r:.021,foot:false})
  }
  railing(m,F,[[-13.86,lines.railY(-.49)+.04,2.8],[-13.86,lines.railY(-.49)+.04,-2.8]],{height:.52,every:1.1,post:.017,r:.021})
  if(!fine)return m
  m.put(F.TINT,lines.stays())
  // Rollers where the mooring lines leave the boat.
  for(const s of [1,-1])for(const x of [12,3,-13]){
    const y=lines.railY(x/28)+.04,z=s*(lines.inner(x)+.06),post=lathe([[.055,0],[.035,.1],[.055,.2],[0,.2]],6)
    m.put(F.STEEL,brick([x,y+.012,z],[.42,.025,.13]),post.moved(x-.13,y,z),post.moved(x+.13,y,z))
  }
  return m
}
export function keel(fine){
  const m=new Model(fine),{length}=lines
  const f=(s,v,u)=>{
    const a=lines.side(u,0,1)[2],b=v<.45?a*(.12+.72*(v/.45)**.8):a*(.84+.16*((v-.45)/.55)**.7)
    return [(rake(u,0)-(u>0?.05*(1-v)*(u/.5)**4:0))*length,-1.5+2*v,s*b]
  }
  const us=fine?steps(-.5,.5,28):[-.5,-.3,0,.2,.35,.45,.5],vs=fine?[0,.2,.45,.45,.7,.85,1]:[0,.45,.45,1]
  for(const s of [1,-1])m.put(F.TINT,sheet(us,vs,(u,v)=>f(s,v,Math.min(.5,Math.max(-.5,u))),{flip:s<0}))
  const flat=new Mesh(),n=[-1,0,0]
  for(let i=1;i<vs.length;i++)if(vs[i]!==vs[i-1])flat.quad(...[[vs[i-1],-1],[vs[i-1],1],[vs[i],1],[vs[i],-1]].map(([v,s])=>corner(f(s,v,-.5),n)))
  m.put(F.TINT,flat)
  m.put(F.TINT,block([-1,-1.55,0],[22,.3,.22],.03))
  if(!fine)return m
  for(const s of [1,-1]){
    m.put(F.STEEL,rod([-7,-1.05,s*1.35],[-12.35,-1.35,s*1.35],.06,10))
    const blades=new Mesh()
    for(let i=0;i<4;i++)blades.add(sheet(steps(.1,.52,5),steps(-1,1,4),(r,t)=>[t*.12*(1-r*.6),r*Math.cos(t*.42),r*Math.sin(t*.42)],{}).turned(0,i*TAU/4))
    m.put(F.BRASS,merge(blades,blades.reversed(),lying([[0,-.2],[.09,-.1],[.11,.05],[.1,.16],[0,.16]],14)).moved(-12.5,-1.36,s*1.35))
    m.put(F.TINT,block([-13.2,-1.05,s*1.35],[.62,1.3,.09],.04),block([-12.1,-1.0,s*1.35],[.3,.7,.07],.03))
  }
  return m
}

export function deck(fine){
  const m=new Model(fine),y=x=>lines.deckY(x)
  m.put(F.TINT,lines.deck(fine))
  // Non-slip mats with bare plating between them.
  const mats=[]
  if(fine){
    for(let i=0;i<4;i++)for(const [a,b] of [[-2.9,-1.55],[-1.48,-.04],[.04,1.48],[1.55,2.9]])mats.push([-13.6+i*1.22,-12.44+i*1.22,a,b])
    for(let i=0;i<9;i++)for(const s of [1,-1])mats.push([-8.6+i*1.4,-7.27+i*1.4,s>0?2.5:-3.2,s>0?3.2:-2.5])
    for(const [x,w] of [[4.1,1.2],[5.4,1.2]])for(const [a,b] of [[-2.9,-1.0],[-.93,.93],[1,2.9]])mats.push([x,x+w,a,b])
    for(const s of [1,-1])mats.push([6.7,7.9,s>0?1.15:-2.8,s>0?2.8:-1.15],[7.98,9.2,s>0?1.15:-2.6,s>0?2.6:-1.15],[9.3,10.6,s>0?.55:-2.1,s>0?2.1:-.55])
  }else mats.push([-13.6,-8.8,-2.8,2.8],[4.1,6.6,-2.8,2.8],[9.4,10.6,-1.9,1.9])
  m.put(F.ROOFING,...mats.map(([a,b,c,d])=>lines.pad(a,b,c,d,.007)))
  windlass(m,y)
  for(const s of [1,-1]){
    if(!fine){m.put(F.BLACK,brick([-12.7,y(-12.7)+.18,s*2.25],[.62,.36,.2]));continue}
    m.put(F.BLACK,bollard(.1,.36,.4).moved(-12.7,y(-12.7),s*2.25),bollard(.1,.36,.4).turned(1,s*.35).moved(9.6,y(9.6),s*1.75))
    m.put(F.BLACK,framed(cleat(.42),[3,y(3),s*2.95],[1,0,0],[0,1,0]),framed(cleat(.42),[-6,y(-6),s*2.95],[1,0,0],[0,1,0]))
    m.put(F.ROPE,coil(.34).moved(-11.6,y(-11.6),s*2.35),coil(.28).moved(8.6,y(8.6),s*2.15))
    for(const [x,z] of [[5.0,2.5],[7.0,1.9]])mushroom(m,x,y(x),s*z)
    locker(m,6.1,y(6.1),s*2.1)
    for(const x of [-10,-4.5,2.2])m.put(F.BRASS,slab(Array.from({length:10},(_,i)=>[Math.cos(i*TAU/10)*.06,Math.sin(i*TAU/10)*.06]),0,.02).turned(0,-TAU/4).moved(x,y(x)+.01,s*2.6))
  }
  hatch(m,5.55,y(5.55),0,.85)
  hatch(m,-9.3,y(-9.3),1.75,.7)
  if(!fine)return m
  hatch(m,10.0,y(10),0,.62)
  hatch(m,-13.1,y(-13.1),.0,.6)
  // Tow hook on its frame behind the house, eyes along the edge, cradle of the tender.
  m.put(F.YELLOW,bent([[-8.95,y(-9),-.9],[-8.95,3.35,-.9],[-8.95,3.35,.9],[-8.95,y(-9),.9]],.05,6,.16,3))
  m.put(F.DARK_STEEL,block([-9.02,2.95,0],[.2,.3,.24],.04),tube(steps(-.4,3.6,9).map(a=>[-9.22-.13*Math.cos(a),2.9+.13*Math.sin(a),0]),t=>.04-.018*t,6))
  for(let x=-13;x<9;x+=5.5)for(const s of [1,-1])m.put(F.GALVANISED,ringAt([x,y(x)+.05,s*(lines.inner(x)-.2)],.05,.011,'x',8,3),brick([x,y(x)+.008,s*(lines.inner(x)-.2)],[.1,.016,.07]))
  for(const x of [-11.8,-9.1])for(const s of [1,-1])m.put(F.GREY,brick([x,2.55,s*.62],[.14,.34,.5]))
  // Fire hose across the deck to its hydrant.
  m.put(F.RED,drum(.07,.5,8).moved(-8.95,2.6,-1.75),rod([-8.95,2.72,-1.75],[-8.95,2.72,-1.98],.045,10),ringAt([-8.95,2.9,-1.75],.09,.014,'y',10,4))
  m.put(F.CANVAS,tube([[-8.95,2.72,-1.98],[-9.1,2.5,-2.2],[-9.4,2.42,-2.32],[-10.2,2.41,-2.18],[-11.0,2.41,-2.42],[-11.8,2.41,-2.0],[-12.2,2.41,-1.4],[-12.0,2.41,-1.15]],.034,5))
  m.put(F.BRASS,rod([-12.0,2.42,-1.15],[-11.78,2.43,-.95],.04,10))
  return m
}
function windlass(m,y){
  const x=11.55,h=y(x),fine=m.fine
  m.put(F.GREY,block([x,h+.05,0],[.7,.1,1.1],.02),block([x,h+.32,0],[.36,.5,.34],.05))
  const head=lying([[0,0],[.17,0],[.17,.03],[.11,.07],[.1,.16],[.13,.24],[.18,.28],[.18,.31],[0,.31]],fine?12:6,'z').moved(0,0,.24)
  for(const s of [1,-1]){
    m.put(F.DARK_STEEL,(s>0?head:mirrorZ(head)).moved(x,h+.36,0))
    if(!fine)continue
    m.put(F.STEEL,chain([x+.02,h+.52,s*.36],[12.35,h+.3,s*.5],.17,.017),chain([x+.02,h+.2,s*.36],[x-.35,h+.02,s*.4],.17,.017))
    m.put(F.STEEL,ringAt([x-.36,h+.02,s*.4],.07,.02,'y',10,4))
    m.put(F.GAP,framed(disc(.07,.01,12),[x-.36,h+.003,s*.4],[1,0,0],[0,0,-1],[0,1,0]))
    for(const a of [-.28,.28])m.put(F.STEEL,bolt([x+a,h+.1,s*.45],.025,.02))
  }
  if(fine)m.put(F.RED,ringAt([x-.24,h+.42,0],.14,.014,'x',12,4),rod([x-.24,h+.42,-.14],[x-.24,h+.42,.14],.01,6),rod([x-.24,h+.28,0],[x-.24,h+.56,0],.01,6))
}
export function mushroom(m,x,y,z,r=.13){
  const n=m.fine?12:7
  m.put(F.TINT,lathe([[r*.7,0],[r*.7,.3]],n).moved(x,y,z))
  m.put(F.YELLOW,lathe(m.fine?[[r*1.25,.27],[r*1.3,.31],[r*1.1,.38],[r*.6,.42],[0,.43]]:[[r*1.3,.27],[r*1.1,.38],[0,.43]],n).moved(x,y,z))
  if(!m.fine)return
  m.put(F.BLACK,lathe([[0,.27],[r*1.25,.27]],n).reversed().moved(x,y,z))
}
// Steel lid with a rim, hinges, clamps and a grab handle.
export function hatch(m,x,y,z,w,finish=F.TINT){
  if(!m.fine){m.put(finish,brick([x,y+.11,z],[w*1.05,.22,w*1.05]));return}
  m.put(finish,block([x,y+.09,z],[w,.18,w],.02),block([x,y+.2,z],[w*1.08,.05,w*1.08],.018))
  m.put(F.RUBBER,brick([x,y+.172,z],[w*1.03,.014,w*1.03]))
  m.put(F.ROOFING,brick([x,y+.226,z],[w*.8,.006,w*.8]))
  for(const s of [-1,1]){
    m.put(F.STEEL,brick([x-w*.56,y+.19,z+s*w*.28],[.05,.05,.12]),rod([x-w*.57,y+.215,z+s*w*.28-.07],[x-w*.57,y+.215,z+s*w*.28+.07],.018,5))
    m.put(F.STEEL,rod([x+w*.52,y+.23,z+s*w*.3],[x+w*.6,y+.12,z+s*w*.3],.013,6),brick([x+w*.55,y+.11,z+s*w*.3],[.05,.05,.07]))
  }
  m.put(F.STEEL,bent([[x+w*.3,y+.22,z-.09],[x+w*.3,y+.28,z-.09],[x+w*.3,y+.28,z+.09],[x+w*.3,y+.22,z+.09]],.012,4,.03,1))
}
export function locker(m,x,y,z,w=.95,h=.55,d=.5,finish=F.GREY){
  if(!m.fine){m.put(finish,brick([x,y+h*.5,z],[w,h,d]));return}
  m.put(finish,block([x,y+h*.48,z],[w,h*.96,d],.02),block([x,y+h,z],[w*1.04,.05,d*1.06],.02))
  const s=Math.sign(z)||1
  for(const t of [-1,1])m.put(F.STEEL,block([x+t*w*.3,y+h*.86,z-s*d*.53],[.06,.13,.03],.008),brick([x+t*w*.32,y+h*.98,z+s*d*.53],[.09,.04,.02]))
}
