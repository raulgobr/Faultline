import {FINISH as F} from '../../src/game/finishes.js'
import {sheet,steps} from '../../src/game/automotive-mesh.js'
import {TAU} from '../../src/game/common.js'
import {disc,streak} from './boats-hull.mjs'
import {canister,circle,conduit,door,grab,hoseBox,lifering,louvre,pane,porthole,rimmed,roof,seams,shell,wallAt,wallLamp} from './boats-house.mjs'
import {hatch,lines,mushroom} from './boats-cutter.mjs'
import {Mesh,Model,bent,block,bolt,brick,coil,corner,drum,framed,lathe,lettering,lying,merge,outline,railing,ringAt,rod,searchlight,slab,tube} from './boats-kit.mjs'

// Everything of the harbour cutter that stands on its deck. Each of these can be
// torn off by itself, so each carries its own fittings.
export const BOX={
  aft:{p:[-5.55,3.35,0],s:[6.3,2.2,4.9]},fore:{p:[.75,3.35,0],s:[6.3,2.2,4.9]},bridge:{p:[1.2,5.6,0],s:[5.4,2.1,4.3]},
  funnel:{p:[-5.2,5.4,0],s:[2.2,1.8,2]},mast:{p:[-.8,9,0],s:[.24,4.4,.24]},tender:{p:[-10.2,2.95,0],s:[5.2,1,2]},
  davit:{p:[-7.6,3.9,2],s:[.4,3,.4]},mount:{p:[8.2,2.7,0],s:[1.9,1,1.9]},
  gun:{p:[8,3.75,0],s:[2.5,1.25,1.9]},barrel:{p:[11.2,3.75,0],s:[4.2,.3,.3]}
}
const LOW=2.25,HIGH=4.45,Z=2.45,UP=4.6    // walls of the house, and its upper deck

export function aft(fine){
  const m=new Model(fine),x0=-8.7,x1=-2.4
  m.put(F.TINT,shell(x0,x1+.15,LOW,HIGH,Z,.16,fine?5:2))
  roof(m,x0-.3,x1,4.52,2.7)
  m.put(F.ROOFING,...[[-8.8,-7.1],[-4.0,-2.5]].map(([a,b])=>brick([(a+b)/2,4.598,0],[b-a,.008,4.7])))
  for(const s of [1,-1]){
    const put=wallAt(s,Z)
    door(m,put,-7.7,3.28,.76,1.66)
    porthole(m,put,-6.75,3.72,.18)
    pane(m,put,-5.3,3.74,.95,.56,{rust:s+3})
    pane(m,put,-3.6,3.74,.95,.56)
    if(!fine)continue
    louvre(m,put,-6.5,2.98,.62,.42,6)
    grab(m,put,-5.95,-2.7,3.24)
    wallLamp(m,put,-7.05,4.2)
    lifering(m,put,-4.45,3.72,.33)
    conduit(m,put,[[s*-5.9,4.36],[s*-6.4,4.36],[s*-6.4,3.45],[s*-6.1,3.45]])
    m.put(F.TINT,seams(put,[-4.45,-6.25].map(x=>s*x),LOW,HIGH))
    m.paint(F.BLACK,put(lettering('ENGINE ROOM',.07,{z:.004,bend:12}).moved(0,4.22,0),-7.7))
    m.paint(F.RUSTY,put(streak(2.9,.5,.5,s+2),-7.7),put(streak(4.4,.5,.3,s+5),-2.9))
  }
  const back=wallAt('stern',x0)
  door(m,back,0,3.25,.8,1.6,{window:false})
  if(fine){
    hoseBox(m,back,-1.2,3.3)
    louvre(m,back,1.25,3.5,.9,.6,7)
    wallLamp(m,back,.75,4.15)
    // Ladder to the upper deck.
    for(const d of [-.19,.19])m.put(F.STEEL,bent([[x0,LOW+.1,2.1+d],[x0-.16,LOW+.2,2.1+d],[x0-.16,5.4,2.1+d],[x0+.25,5.5,2.1+d],[x0+.3,UP,2.1+d]],.02,5,.08,1))
    for(let i=0;i<7;i++)m.put(F.STEEL,rod([x0-.16,LOW+.4+i*.3,1.91],[x0-.16,LOW+.4+i*.3,2.29],.014,4,false))
  }
  // The upper deck: rafts, vents, rail.
  for(const s of [1,-1]){
    canister(m,-3.35,UP+.36,s*2.12)
    railing(m,F,[[-8.85,UP,s*2.56],[-2.5,UP,s*2.56]],{height:.95,wires:2,every:1.25,post:.018})
  }
  railing(m,F,[[-8.88,UP,1.75],[-8.88,UP,-2.5]],{height:.95,wires:2,every:1.05,post:.018})
  mushroom(m,-7.6,UP,1.3,.15)
  mushroom(m,-7.6,UP,-1.3,.15)
  hatch(m,-7.55,UP-.02,0,.8,F.TINT)
  if(fine)m.put(F.ROPE,coil(.26).moved(-3.0,UP,1.1))
  return m
}
export function fore(fine){
  const m=new Model(fine),x0=-2.4,x1=3.9
  m.put(F.TINT,shell(x0-.15,x1,LOW,HIGH,Z,.16,fine?5:2))
  roof(m,x0,x1+.3,4.52,2.7)
  if(fine)m.put(F.ROOFING,brick([4.03,4.598,0],[.2,.008,4.9]),...[1,-1].map(s=>brick([.9,4.598,s*2.42],[6,.008,.42])))
  for(const s of [1,-1]){
    const put=wallAt(s,Z)
    for(const x of [-1.55,.95,2.75])pane(m,put,x,3.74,1.0,.6,{rust:x>2?s+4:0})
    if(!fine)continue
    grab(m,put,-2.2,3.5,3.24)
    lifering(m,put,-.3,3.7,.34)
    wallLamp(m,put,1.85,4.18)
    conduit(m,put,[[-2.2*s,4.36],[1.85*s,4.36],[1.85*s,4.3]],false)
    m.put(F.TINT,seams(put,[.1,1.85].map(x=>s*x),LOW,HIGH))
    railing(m,F,[[-2.3,UP,s*2.56],[4.05,UP,s*2.56]],{height:.95,wires:2,every:1.25,post:.018})
    m.paint(F.RUSTY,put(streak(4.42,.6,.3,s+7),.1))
  }
  const front=wallAt('bow',x1)
  for(const z of [-1.45,0,1.45])pane(m,front,z,3.74,.95,.6)
  if(!fine)return m
  railing(m,F,[[4.08,UP,2.5],[4.08,UP,-2.5]],{height:.95,wires:2,every:1.25,post:.018})
  m.put(F.TINT,seams(front,[-.72,.72],LOW,HIGH))
  grab(m,front,-2,2,3.24)
  // Port authority badge on the front: an anchor in a ring.
  const badge=(finish,mesh)=>m.paint(finish,front(mesh.moved(0,2.86,0)))
  badge(F.BLUE,slab(circle(.3,18),0,.012))
  badge(F.WHITE,rimmed(circle(.3,18),circle(.265,18),.018,.012))
  badge(F.WHITE,merge(brick([0,.0,.016],[.03,.32,.006]),brick([0,.1,.016],[.17,.03,.006]),ringAt([0,.18,.016],.03,.009,'z',12,4),
    tube(steps(-2.5,-.64,8).map(a=>[Math.cos(a)*.17,.02+Math.sin(a)*.17,.016]),.012,5)))
  return m
}

// The wheelhouse leans forward over its sill, so the panes throw no sky into the
// eyes of the helmsman.
export function bridge(fine){
  const m=new Model(fine),x0=-1.5,x1=3.68,y0=4.55,y1=6.62,z=2.12,sill=5.42,lean=.2
  const tilt=mesh=>mesh.map(v=>{const t=(v[1]-sill)/(y1-sill);if(t>0&&v[0]>x1-.5)v[0]+=lean*t*Math.min(1,(v[0]-x1+.5)/.5)})
  m.put(F.TINT,tilt(merge(shell(x0,x1,y0,sill,z,.14,fine?5:2),shell(x0,x1,sill,y1,z,.14,fine?5:2))))
  const at=(which,where)=>{const put=wallAt(which,where);return (mesh,x)=>tilt(put(mesh,x))}
  const front=at('bow',x1),y=5.98,h=.86
  const panes=[-1.52,-.52,.52,1.52]
  for(const q of panes)pane(m,front,q,y,.9,h,{r:.06,wide:.045,frame:F.PLASTIC,bolts:0,drip:false,view:'helm'})
  for(const s of [1,-1]){
    const put=at(s,z)
    for(const x of [2.85,1.72])pane(m,put,x,y,.95,h,{r:.06,wide:.045,frame:F.PLASTIC,bolts:0,drip:false,view:'helm'})
    door(m,put,.55,5.52,.74,1.74)
    pane(m,put,-.65,y,.95,h,{r:.06,wide:.045,frame:F.PLASTIC,bolts:0,drip:false,view:'helm'})
    if(fine)m.paint(F.BLACK,put(lettering('BPA 7',.3,{z:.008,bend:12}).moved(0,4.86,0),2.3))
    // Side lamps in their screens.
    m.put(F.BLACK,block([2.9,6.98,s*2.42],[.62,.34,.03],.008),block([2.6,6.98,s*2.5],[.03,.34,.2],.008))
    m.put(s>0?F.GREEN:F.RED_LENS,fine?drum(.075,.17,9).moved(2.74,6.98,s*2.53):brick([2.74,6.98,s*2.53],[.13,.17,.13]))
    if(!fine)continue
    grab(m,put,1.2,3.35,5.36)
    lifering(m,put,-.65,5.05,.3)
    m.put(F.TINT,seams(put,[1.1*s],y0,sill))
  }
  const back=wallAt('stern',x0)
  for(const q of [-1.2,1.2])pane(m,back,q,y,1.1,.7,{r:.06,wide:.045,frame:F.PLASTIC,bolts:0,drip:false,view:'helm'})
  // Roof with an eyebrow over the panes.
  m.put(F.TINT,block([1.2,6.75,0],[6.1,.2,5],fine?.06:.03))
  m.put(F.OWN,block([4.32,6.7,0],[.2,.1,4.7],.03))
  if(!fine)return m
  m.put(F.ROOFING,block([1.1,6.853,0],[5.3,.01,4.2],.003))
  m.paint(F.RUSTY,back(streak(5.4,.7,.4,3),0))
  // Wipers, and a screen that spins so fast that no drop stays on it.
  for(const q of panes){
    const put=mesh=>m.put(F.BLACK,front(mesh,q))
    if(q===-.52){
      m.put(F.ALUMINIUM,front(rimmed(circle(.235,20),circle(.2,20),.05).moved(.05,y+.03,0),q))
      m.put(F.WINDOW,front(slab(circle(.2,20),0,.028).moved(.05,y+.03,0),q))
      m.put(F.PLASTIC,front(merge(lathe([[.05,0],[.05,.03],[.03,.05],[0,.052]],14).turned(0,TAU/4),brick([0,-.1,.03],[.02,.2,.012])).moved(.05,y+.03,.02),q))
      continue
    }
    put(block([.12,y+h/2+.07,.05],[.16,.1,.09],.015))
    put(rod([.1,y+h/2+.02,.07],[-.13,y-.2,.045],.009,5))
    put(rod([.14,y+h/2+.02,.07],[-.09,y-.18,.045],.009,5))
    put(brick([-.11,y-.14,.04],[.022,.56,.022]))
  }
  // Lamps, horns, domes and whips on the roof.
  for(const s of [1,-1]){
    searchlight(m,F,[3.75,7.24,s*1.35],.2,s>0?-.12:-.02)
    m.put(F.WHITE,lathe([[.17,0],[.19,.06],[.19,.16],[.13,.28],[0,.32]],fine?12:6).moved(.1,6.86,s*1.5))
    m.put(F.WHITE,rod([-1.2,6.85,s*2.1],[-1.2,6.98,s*2.1],.035,8),tube([[-1.2,6.98,s*2.1],[-1.24,8.4,s*2.12],[-1.34,9.9,s*2.16]],t=>.013-.009*t,5))
    m.put(F.CHROME,framed(lathe([[.02,0],[.024,.3],[.04,.42],[.085,.5],[.085,.5],[.07,.49],[.02,.4]],10),[3.0,7.02,s*.28],[0,1,0],[1,0,0],[0,0,1]))
    m.put(F.CHROME,brick([3.05,6.93,s*.28],[.05,.14,.05]))
    m.put(F.WHITE,bent([[-1.3,6.85,s*2.3],[-1.3,6.95,s*2.3],[3.5,6.95,s*2.3],[3.5,6.85,s*2.3]],.016,5,.05,1))
  }
  m.put(F.WHITE,lathe([[.3,0],[.34,.05],[.36,.2],[.33,.4],[.22,.55],[0,.62]],fine?16:8).moved(1.7,6.86,-.95))
  m.put(F.DARK_STEEL,brick([2.4,6.94,0],[.5,.14,.7]),rod([2.4,7,0],[2.4,7.2,0],.03,8))
  m.put(F.BLACK,framed(lathe([[.04,0],[.05,.12],[.15,.34],[.15,.34],[.12,.33],[.03,.14]],12),[2.3,7.26,0],[0,1,0],[1,0,0],[0,0,1]))
  return m
}

export function funnel(fine){
  const m=new Model(fine),n=fine?24:10,lean=.16
  const ring=(y,k)=>Array.from({length:n+1},(_,i)=>{
    const a=i*TAU/n,c=Math.cos(a),s=Math.sin(a),p=Math.abs(c)**.72*Math.sign(c),q=Math.abs(s)**.72*Math.sign(s),l=Math.hypot(c/1.05,s)
    return corner([-5.2+p*1.05*k-(y-4.5)*lean,y,q*.88*k],[c/1.05/l,.08,s/l],i/n,y)
  })
  const tube2=(ys,k=()=>1)=>{const mesh=new Mesh(),rows=ys.map(y=>ring(y,k(y)));for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++)mesh.quad(rows[j-1][i],rows[j-1][i+1],rows[j][i+1],rows[j][i]);return mesh}
  const lid=(y,k,up=1)=>{const mesh=new Mesh(),r=ring(y,k).map(v=>corner(v,[0,up,0],v[0],v[2]));for(let i=2;i<n;i++)mesh.tri(r[0],r[i-1],r[i]);return mesh}
  m.put(F.TINT,tube2([4.5,5.45,6.2]))
  m.put(F.ORANGE,tube2([5.86,5.98],()=>1.006),tube2([5.44,5.5],()=>1.006))
  m.put(F.BLACK,tube2([6.2,6.42,6.5],y=>y>6.45?1.02:1.045),lid(6.5,1.02),lid(6.2,1.045,-1))
  for(const d of [-.36,.36]){
    m.put(F.DARK_STEEL,bent([[-5.45,6.4,d],[-5.52,6.95,d],[-5.8,7.12,d]],.13,fine?14:7,.2,3))
    m.put(F.GAP,framed(disc(.115,.004,12),[-5.8,7.12,d],[0,0,1],[.52,.855,0],[-.855,.52,0]))
  }
  if(!fine)return m
  m.put(F.TINT,tube2([4.5,4.58],()=>1.05),lid(4.58,1.05))
  for(const s of [1,-1]){
    const put=mesh=>framed(mesh,[-5.28,0,s*.885],[s,0,0],[-lean,1,0],[0,0,s])
    louvre(m,put,0,4.98,.95,.62,8)
    m.put(F.WHITE,put(slab(circle(.27,18),0,.012).moved(0,5.68,0)))
    m.put(F.BLUE,put(merge(brick([0,5.67,.016],[.03,.3,.006]),brick([0,5.77,.016],[.17,.03,.006]),ringAt([0,5.85,.016],.03,.009,'z',12,4),tube(steps(-2.5,-.64,8).map(a=>[Math.cos(a)*.17,5.69+Math.sin(a)*.17,.016]),.012,5))))
  }
  // Rungs up the after side, soot below the pipes.
  for(let i=0;i<6;i++){const y=4.75+i*.27,x=-6.27-(y-4.5)*lean;m.put(F.STEEL,bent([[x+.03,y,-.17],[x-.1,y,-.17],[x-.1,y,.17],[x+.03,y,.17]],.012,4,.03,1))}
  for(const d of [-.36,.36])m.put(F.STEEL,ringAt([-5.49,6.7,d],.137,.014,'y',12,3))
  m.put(F.STEEL,...[.4,2.1,3.7,5.3].map(a=>ringAt([-5.35+Math.cos(a)*.95,6.53,Math.sin(a)*.78],.04,.01,'z',8,3)))
  return m
}

const LAMPS=[8.05,9.55,10.2,10.75]
export function mast(fine){
  const m=new Model(fine),x=-.8,n=fine?14:6
  m.put(F.WHITE,tube([[x,6.8,0],[x,9.4,0],[x,11.2,0]],t=>.13-.075*t,n))
  for(const s of [1,-1])m.put(F.WHITE,tube([[x-1.15,6.85,s*.95],[x-.06,9.2,s*.07]],.055,fine?10:4))
  m.put(F.WHITE,tube([[x-.55,8.0,-.45],[x-.55,8.0,.45]],.035,fine?8:3))
  // Yard with lamps and halyards, platform with the turning radar.
  m.put(F.WHITE,tube([[x,9.62,-1.55],[x,9.7,0],[x,9.62,1.55]],t=>.028+.03*(1-Math.abs(t*2-1)),fine?10:4))
  m.put(F.TINT,block([x+.45,7.9,0],[.9,.05,.6],.012))
  m.put(F.WHITE,lathe([[.2,0],[.2,.2],[.12,.3],[.12,.34],[0,.34]],fine?14:6).moved(x+.5,7.93,0))
  m.put(F.WHITE,framed(block([0,0,0],[.16,.2,2.5],.05),[x+.5,8.38,0],[.94,0,.34],[0,1,0]))
  m.put(F.TINT,block([x+.38,9.0,0],[.76,.04,.46],.01))
  m.put(F.WHITE,lathe([[.26,0],[.29,.08],[.29,.2],[.2,.36],[0,.42]],fine?16:7).moved(x+.42,9.03,0))
  if(!fine){flag(m);return m}
  m.put(F.BLACK,framed(brick([.083,0,0],[.004,.05,1.5]),[x+.5,8.38,0],[.94,0,.34],[0,1,0]))
  // Lamps one above the other.
  for(const y of LAMPS){
    m.put(F.BLACK,rod([x+.17,y-.125,0],[x+.17,y-.075,0],.07,8),rod([x+.17,y+.08,0],[x+.17,y+.12,0],.07,8),brick([x+.09,y-.1,0],[.14,.03,.05]))
    m.put(y>10&&y<10.5?F.RED_LENS:F.LAMP,lathe([[.055,-.08],[.06,0],[.055,.08]],8).moved(x+.17,y,0))
  }
  for(const s of [1,-1]){
    m.put(F.BLACK,drum(.05,.05,7).moved(x,9.5,s*1.4))
    m.put(F.LAMP,drum(.045,.1,7).moved(x,9.42,s*1.4))
    // Stays with turnbuckles, halyards, whip aerials, floodlights on the deck.
    m.put(F.STEEL,rod([x,10.7,s*.03],[x-3.2,6.9-2.2,s*2.4],.008,4,false),rod([x,9.6,s*1.3],[x-.9,6.9,s*1.9],.005,3,false),rod([x,9.6,s*1.05],[x-.75,6.9,s*1.75],.005,3,false))
    m.put(F.BRASS,rod([x-2.95,6.9-1.9,s*2.21],[x-3.13,6.9-2.12,s*2.35],.02,6))
    m.put(F.WHITE,tube([[x,9.63,s*.8],[x,10.7,s*.82],[x-.05,11.9,s*.85]],t=>.013-.009*t,5),rod([x,9.6,s*.8],[x,9.85,s*.8],.022,7))
    m.put(F.DARK_STEEL,framed(block([0,0,0],[.12,.2,.28],.03),[x-.3,8.0,s*.34],[-.8,-.6,0],[-.6,.8,0]))
    m.put(F.LAMP,framed(brick([.062,0,0],[.004,.15,.23]),[x-.3,8.0,s*.34],[-.8,-.6,0],[-.6,.8,0]))
  }
  for(let i=0;i<9;i++)m.put(F.STEEL,bent([[x-.1,7.05+i*.28,-.13],[x-.2,7.05+i*.28,-.13],[x-.2,7.05+i*.28,.13],[x-.1,7.05+i*.28,.13]],.011,5,.03,1))
  // Wind vane, cable bundle, horn speaker.
  m.put(F.BLACK,rod([x,11.2,0],[x,11.5,0],.012,6),rod([x-.18,11.5,0],[x+.2,11.5,0],.009,6),brick([x-.2,11.52,0],[.14,.12,.008]),...[0,1,2].map(i=>rod([x+Math.cos(i*TAU/3)*.1,11.4,Math.sin(i*TAU/3)*.1],[x+Math.cos(i*TAU/3)*.1,11.44,Math.sin(i*TAU/3)*.1],.03,5)))
  m.put(F.BLACK,...[-.03,0,.03].map(d=>tube([[x+.1,6.85,d],[x+.12,8.2,d],[x+.08,9.7,d]],.011,5)))
  m.put(F.GREY,...[7.2,7.8,8.5,9.2].map(y=>ringAt([x,y,0],.13-.018*(y-6.8),.012,'y',10,3)))
  flag(m)
  return m
}
// The flag of the port: a white disc with an anchor on blue. Two sides.
function flag(m){
  const x=-2.02,y=9.35,nx=m.fine?14:4
  m.put(F.WHITE,tube([[-1.0,8.55,0],[x+.1,9.9,0]],.022,m.fine?8:3))
  const wave=(u,v)=>{const a=u*1.35;return [x-a*.96,y-v*.82-a*.13+.03*Math.sin(u*6),.11*Math.sin(u*7.5+v)*u]}
  const cloth=sheet(steps(0,1,nx),steps(0,1,m.fine?6:2),wave,{k:.01,h:.01})
  m.put(F.BLUE,cloth,cloth.reversed())
  if(!m.fine)return
  const spot=s=>{const mesh=new Mesh(),n=20,at=(r,i)=>{const p=wave(.5+Math.cos(i*TAU/n)*r/1.35,.5+Math.sin(i*TAU/n)*r/.82);p[2]+=s*.006;return corner(p,[0,0,s])}
    for(let i=0;i<n;i++)mesh.tri(at(0,0),at(.26,i),at(.26,i+1))
    return mesh}
  m.put(F.WHITE,spot(1),spot(-1))
}

// Rigid inflatable: a V hull with fat tubes, console, seat and outboard.
export function tender(fine){
  const m=new Model(fine),c=[-10.2,2.95],n=fine?14:6
  const path=[[-2.45,.0,.72],[-1.2,.0,.76],[.4,.02,.76],[1.5,.08,.62],[2.1,.17,.36],[2.4,.24,0],[2.1,.17,-.36],[1.5,.08,-.62],[.4,.02,-.76],[-1.2,0,-.76],[-2.45,0,-.72]]
  const tubes=tube(path.map(([x,y,z])=>[c[0]+x,c[1]+y,z]),t=>.235*(t<.02||t>.98?.55:1),n)
  m.put(F.ORANGE,tubes)
  const hull=s=>sheet(steps(-2.3,2.25,fine?14:4),[0,.55,1],(x,v)=>{const w=.66*(x>.4?Math.max(.02,1-((x-.4)/1.95)**2):1);return [c[0]+x,c[1]-.05-(1-v)*(.42-(x>1?(x-1)*.2:0)),s*w*v**.8]},{flip:s<0,k:.02})
  m.put(F.GREY,hull(1),hull(-1),block([c[0]-.1,c[1]-.08,0],[4.4,.05,1.2],.01),block([c[0]-2.35,c[1]+.02,0],[.09,.5,1.05],.02))
  // Console with wheel and screen, seat, outboard.
  m.put(F.WHITE,block([c[0]+.45,c[1]+.32,0],[.42,.72,.62],.06))
  m.put(F.BLACK,block([c[0]-.35,c[1]+.22,0],[.62,.5,.5],.06),block([c[0]-.62,c[1]+.62,0],[.1,.42,.48],.04))
  m.put(F.BLACK,block([c[0]-2.62,c[1]+.52,0],[.5,.46,.4],.12),block([c[0]-2.66,c[1]-.05,0],[.2,.8,.14],.05))
  if(!fine)return m
  m.put(F.WINDOW,framed(slab(outline(.56,.3,.06,3),-.006,.006),[c[0]+.56,c[1]+.83,0],[0,0,-1],[-.4,.9,0],[.9,.4,0]),framed(slab(outline(.56,.3,.06,3),-.006,.006),[c[0]+.56,c[1]+.83,0],[0,0,1],[-.4,.9,0],[-.9,-.4,0]))
  m.put(F.SCREEN,brick([c[0]+.235,c[1]+.56,.14],[.012,.12,.18]))
  m.put(F.STEEL,framed(merge(ringAt([0,0,0],.15,.013,'y',20,6),rod([-.15,0,0],[.15,0,0],.008,5),rod([0,0,-.15],[0,0,.15],.008,5),rod([0,-.12,0],[0,0,0],.02,8)),[c[0]+.17,c[1]+.6,-.1],[.5,.86,0],[-.86,.5,0]))
  for(const s of [1,-1]){
    m.put(F.ROPE,tube(steps(-2.2,1.6,26).map((x,i)=>{const w=x>.4?.76-.15*((x-.4)/1.1)**2:.75;return [c[0]+x,c[1]+.13-.05*Math.abs(Math.sin(i*TAU/8.67)),s*(w+.215)]}),.01,4))
    m.put(F.BLACK,tube(path.slice(0,5).map(([x,y,z])=>[c[0]+x,c[1]+y,s*(z+.225)]),.03,6))
    m.put(F.STEEL,bent([[c[0]+.5,c[1]+.62,s*.33],[c[0]+.42,c[1]+1.02,s*.33],[c[0]+.32,c[1]+1.02,0]],.014,6,.06,2))
    m.put(F.WOOD,rod([c[0]-1.5,c[1],s*.45],[c[0]-.1,c[1]+.02,s*.45],.018,6))
  }
  m.put(F.RED,block([c[0]-1.7,c[1]+.1,0],[.4,.26,.5],.04))
  m.put(F.BLACK,drum(.04,.05,10).moved(c[0]-1.7,c[1]+.25,.1),tube([[c[0]-1.75,c[1]+.24,.0],[c[0]-2.0,c[1]+.32,.05],[c[0]-2.4,c[1]+.42,.1]],.014,5))
  m.put(F.WHITE,brick([c[0]-2.62,c[1]+.58,0],[.42,.03,.402]),framed(lettering('BPA',.2,{z:.01}),[c[0]-.6,c[1]-.1,1.005],[1,0,0],[0,1,0]),framed(lettering('BPA',.2,{z:.01}),[c[0]-.6,c[1]-.1,-1.005],[-1,0,0],[0,1,0],[0,0,-1]))
  m.put(F.DARK_STEEL,block([c[0]-2.72,c[1]-.42,0],[.3,.05,.2],.01),lying([[0,-.1],[.05,-.08],[.055,.08],[0,.12]],12).moved(c[0]-2.7,c[1]-.52,0))
  // Lashings over the tubes to the deck.
  for(const x of [-1.3,1.1])m.put(F.CANVAS,tube([[c[0]+x,2.42,1.15],[c[0]+x,c[1]+.12,.99],[c[0]+x,c[1]+.26,.76],[c[0]+x,c[1]+.3,.3],[c[0]+x,c[1]+.3,-.3],[c[0]+x,c[1]+.26,-.76],[c[0]+x,c[1]+.12,-.99],[c[0]+x,2.42,-1.15]],.02,4))
  return m
}

// Knuckle crane beside the tender, folded over it with the hook made fast.
export function davit(fine){
  const m=new Model(fine),x=-7.6,z=2,n=fine?10:5
  m.put(F.YELLOW,lathe([[.26,2.34],[.26,2.4],[.17,2.46],[.15,2.5],[.15,4.4],[.2,4.44],[.2,4.62],[0,4.62]],n+1).moved(x,0,z))
  const beam=(a,b,w,h)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),X=[0,1,2].map(k=>(b[k]-a[k])/l),Z=[-X[2],0,X[0]].map(q=>q/Math.hypot(X[0],X[2])),Y=[Z[1]*X[2]-Z[2]*X[1],Z[2]*X[0]-Z[0]*X[2],Z[0]*X[1]-Z[1]*X[0]]
    return framed(block([l/2,0,0],[l,h,w],.02),a,X,Y,Z)}
  const a=[x,4.62,z],b=[x-.3,5.5,z-.3],c=[-10.3,5.55,.35]
  m.put(F.YELLOW,beam(a,b,.2,.24),beam(b,c,.15,.2))
  m.put(F.STEEL,rod([x-.02,4.2,z-.1],[x-.75,5.2,z-.52],.045,n),rod([x-.05,4.3,z-.12],[x-.4,4.75,z-.32],.07,n))
  if(!fine){m.put(F.DARK_STEEL,rod(c,[c[0],4.3,c[2]],.02,3));return m}
  m.put(F.DARK_STEEL,drum(.075,.3,14).turned(0,TAU/4).moved(...b),drum(.06,.2,12).turned(0,TAU/4).moved(...c))
  m.put(F.STEEL,rod([c[0],5.45,c[2]],[c[0],4.35,c[2]],.008,4,false),rod([c[0]+.05,5.45,c[2]],[c[0]+.05,4.35,c[2]],.008,4,false))
  m.put(F.RED,block([c[0]+.02,4.25,c[2]],[.12,.22,.09],.03))
  m.put(F.STEEL,tube(steps(-.6,3.4,12).map(t=>[c[0]+.02+.07*Math.cos(t),4.06+.07*Math.sin(t),c[2]]),q=>.02-.008*q,8))
  for(let i=0;i<8;i++){const t=i*TAU/8;m.put(F.STEEL,bolt([x+Math.cos(t)*.21,2.4,z+Math.sin(t)*.21],.02,.025))}
  m.put(F.BLACK,...[.02,.06].map(d=>bent([[x+.1,3.2,z-.16],[x+.05,4.5,z-.2-d],[b[0],b[1]+.18+d,b[2]],[c[0]+1.2,5.72+d,c[2]+.7]],.013,5,.2,3)))
  m.put(F.GREY,block([x+.26,3.3,z],[.16,.4,.3],.02),...[-.08,0,.08].map(d=>rod([x+.3,3.5,z+d],[x+.33,3.66,z+d],.01,5)))
  return m
}

// Barbette of the deck gun, with its lockers for ready ammunition.
export function mount(fine){
  const m=new Model(fine),[x,,z]=BOX.mount.p,n=fine?24:10
  m.put(F.TINT,lathe([[1.02,2.3],[1.02,2.38],[1.02,2.38],[.9,2.4],[.86,2.44],[.82,3.02],[.82,3.02],[.9,3.04],[.9,3.12],[.9,3.12],[0,3.12]],n).moved(x,0,z))
  if(!fine)return m
  for(let i=0;i<12;i++){const a=i*TAU/12;m.put(F.STEEL,bolt([x+Math.cos(a)*.96,2.38,Math.sin(a)*.96],.026,.026))}
  m.put(F.STEEL,lathe([[.78,3.12],[.78,3.16],[.62,3.16],[.62,3.12]],24).moved(x,0,0))
  for(const s of [1,-1])for(const d of [-.7,.7]){
    const a=Math.atan2(s*.9,d),put=mesh=>framed(mesh,[x+Math.cos(a)*.84,0,Math.sin(a)*.84],[-Math.sin(a),0,Math.cos(a)].map(q=>-q),[0,1,0],[Math.cos(a),0,Math.sin(a)])
    m.put(F.GREY,put(block([0,2.72,.1],[.46,.5,.22],.02)))
    m.put(F.STEEL,put(merge(brick([0,2.86,.215],[.05,.12,.02]),brick([-.23,2.6,.2],[.03,.08,.05]),brick([-.23,2.86,.2],[.03,.08,.05]))))
    m.put(F.YELLOW,put(slab([[-.06,2.6],[.06,2.6],[0,2.71]],.21,.213)))
  }
  return m
}
export function gun(fine){
  const m=new Model(fine),y=3.75
  // Shield of flat plates around the cradle, open at the back.
  const plate=(...p)=>{const u=[0,1,2].map(k=>p[1][k]-p[0][k]),v=[0,1,2].map(k=>p[3][k]-p[0][k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,k=n.map(q=>q/l),mesh=new Mesh(),b=p.map(q=>q.map((t,i)=>t-k[i]*.03))
    mesh.quad(...p.map(q=>corner(q,k)));mesh.quad(...b.map(q=>corner(q,k.map(t=>-t))))
    for(let i=0;i<4;i++){const j=(i+1)%4,e=[0,1,2].map(t=>p[j][t]-p[i][t]),o=[e[1]*k[2]-e[2]*k[1],e[2]*k[0]-e[0]*k[2],e[0]*k[1]-e[1]*k[0]],q=Math.hypot(...o)||1;mesh.quad(...[p[i],p[j],b[j],b[i]].map(t=>corner(t,o.map(x=>x/q))))}
    return mesh}
  for(const s of [1,-1]){
    const w=s>0?q=>q:q=>[q[1],q[0],q[3],q[2]]
    const f=(x,yy,z)=>[x,yy,s*z],face=(a,b,c,d)=>plate(...w([a,b,c,d]))
    m.put(F.TINT,face(f(9.15,3.2,.25),f(9.15,3.2,.25+.6),f(8.85,4.3,.25+.52),f(8.85,4.3,.25)))
    m.put(F.TINT,face(f(9.15,3.2,.85),f(7.0,3.2,.95),f(7.1,4.36,.8),f(8.85,4.3,.77)))
  }
  m.put(F.TINT,plate([8.85,4.3,.77],[8.85,4.3,-.77],[7.1,4.36,-.8],[7.1,4.36,.8]))
  m.put(F.TINT,plate([9.0,3.95,-.25],[8.85,4.3,-.25],[8.85,4.3,.25],[9.0,3.95,.25]),block([8.1,3.24,0],[2.0,.12,1.5],.02))
  m.put(F.DARK_STEEL,block([8.3,3.72,0],[1.5,.4,.36],.05),block([9.15,3.74,0],[.4,.56,.42],.04))
  if(!fine)return m
  m.put(F.STEEL,...[1,-1].map(s=>drum(.17,.12,20).turned(0,TAU/4).moved(8.2,3.72,s*.27)))
  m.put(F.PLASTIC,block([7.5,3.9,.42],[.3,.34,.24],.03),block([7.75,4.52,.3],[.42,.2,.24],.04),rod([7.75,4.36,.3],[7.75,4.44,.3],.05,8))
  m.put(F.WINDOW,brick([7.965,4.53,.3],[.012,.12,.16]))
  m.put(F.OLIVE,block([8.0,3.5,-.5],[.75,.42,.32],.02))
  m.put(F.BRASS,...Array.from({length:7},(_,i)=>rod([8.05+i*.055,3.74+Math.sin(i*.5)*.07,-.42+i*.035],[8.05+i*.055,3.74+Math.sin(i*.5)*.07,-.2+i*.02],.018,7)))
  m.put(F.STEEL,...[1,-1].flatMap(s=>[[8.9,3.3],[8.75,4.16],[7.3,3.32],[7.35,4.2]].map(([x,yy])=>bolt([x,yy,s*(yy<3.6?.905:.815)],.022,.02,[0,0,s]))))
  m.put(F.STEEL,...[1,-1].map(s=>bent([[7.55,4.36,s*.6],[7.55,4.43,s*.6],[7.95,4.43,s*.6],[7.95,4.36,s*.6]],.012,6,.03,2)))
  m.put(F.LEATHER,block([7.05,3.55,.1],[.36,.1,.36],.03),block([6.9,3.78,.1],[.07,.36,.34],.03))
  m.put(F.STEEL,rod([7.05,3.28,.1],[7.05,3.5,.1],.03,8),...[-.16,.16].map(d=>bent([[7.55,3.72,d],[7.32,3.72,d],[7.3,3.84,d]],.014,6,.04,2)))
  m.put(F.BLACK,...[-.16,.16].map(d=>rod([7.31,3.76,d],[7.3,3.88,d],.02,8)))
  return m
}
export function barrel(fine){
  const m=new Model(fine),y=3.75,n=fine?14:6
  const run=(profile,k=n)=>lying(profile,k).moved(0,y,0)
  m.put(F.DARK_STEEL,run([[0,9.1],[.12,9.1],[.13,9.2],[.13,9.72],[.13,9.72],[.1,9.76],[.082,9.8],[.075,10.6],[.075,10.6],[.062,10.62],[.056,12.75],[.056,12.75],[.09,12.78],[.09,13.22],[.09,13.22],[.07,13.26],[.045,13.26]]))
  m.put(F.GAP,framed(disc(.047,.002,14),[13.255,y,0],[0,0,-1],[0,1,0],[1,0,0]))
  if(!fine)return m
  m.put(F.STEEL,tube(steps(0,1,54).map(t=>[9.82+t*.72,y+Math.cos(t*TAU*9)*.092,Math.sin(t*TAU*9)*.092]),.012,3))
  m.put(F.GAP,...[0,1,2].flatMap(i=>[1,-1].map(s=>framed(slab(outline(.09,.05,.02,2),0,.003),[12.88+i*.12,y,s*.089],[s,0,0],[0,1,0],[0,0,s]))))
  m.put(F.STEEL,ringAt([10.62,y,0],.08,.012,'x',12,3),ringAt([12.0,y,0],.06,.01,'x',12,3))
  return m
}

// The mooring lines from the rail to the bollards on the quay: each sags, lies in
// an eye over its bollard and wears a sleeve where it crosses the edge. One model
// for each, because a hit cuts them one by one. The ends are those of quayParts()
// in vessels.js, with the quay to starboard.
const ENDS={cutterLineBow:[12,1.4,17],cutterLineStern:[-13,2.6,-19],cutterLineSpring:[3,3.2,-3]}
// Where each is made fast on deck.
const BITTS={cutterLineBow:[9.8,1.75],cutterLineStern:[-12.5,2.25],cutterLineSpring:[3,2.95]}
export const LINES=Object.fromEntries(Object.entries(ENDS).map(([name,[x,z,to]])=>
  [name,{p:[(x+to)/2,3.7,(z+6.4)/2],s:[Math.abs(to-x)+.1,1.5,6.5-z]}]))
export function mooring(name,fine){
  const m=new Model(fine),r=.034,[x,,to]=ENDS[name]
  // From the roller on the rail.
  const a=[x,lines.railY(x/28)+.14,lines.inner(x)+.06],b=[to,4.36,6.4],l=Math.hypot(b[0]-a[0],b[2]-a[2]),sag=.045*l
  // The coping of the sea wall ends 4.7 m from the middle of the boat, 4.13 m high.
  const edge=(4.7-a[2])/(b[2]-a[2]),high=4.2,height=t=>t<edge?a[1]+(high-a[1])*t/edge-sag*4*t/edge*(1-t/edge):high+(b[1]-high)*(t-edge)/(1-edge)
  const at=t=>[a[0]+(b[0]-a[0])*t,height(t),a[2]+(b[2]-a[2])*t],along=[...steps(0,edge,fine?10:4),...steps(edge,1,2).slice(1)]
  const way=Math.atan2(b[2]-a[2],b[0]-a[0]),X=Math.sin(way),Z=Math.cos(way)
  const eye=steps(-Math.PI*.92,Math.PI*.92,fine?12:5).map(q=>[b[0]+Math.cos(way+q)*.26,b[1]+.02*Math.cos(q),b[2]+Math.sin(way+q)*.26])
  m.put(F.ROPE,tube(along.map(at),r,fine?5:3),tube(eye,r,fine?5:3))
  if(!fine)return m
  // Inboard it goes down to a bollard and around it, or around a cleat.
  const [c,d]=BITTS[name],y=lines.deckY(c),turns=[0,1,2].map(k=>ringAt([c,y+.13+k*.055,d],name==='cutterLineSpring'?.09:.13,.03,'y',10,4))
  m.put(F.ROPE,tube([a,[(a[0]+c)/2,(a[1]+y+.2)/2-.05,(a[2]+d)/2],[c,y+.22,d+.12]],r,6),...turns)
  // Two strands wind around the line.
  for(let k=0;k<2;k++)m.put(F.ROPE,tube(steps(0,1,Math.round(l*4.4)).map(t=>{
    const p=at(t),q=t*l*9+k*Math.PI,c=Math.cos(q)*.014
    return [p[0]-X*c,p[1]+Math.sin(q)*.014,p[2]+Z*c]
  }),.027,3,{caps:false}))
  return m.put(F.RUBBER,tube(steps(0,.09,4).map(at),.05,8),tube([edge-.07,edge,edge+.12].map(at),.05,8))
}
