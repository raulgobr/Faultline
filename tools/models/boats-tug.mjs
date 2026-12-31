import {FINISH as F} from '../../src/game/finishes.js'
import {steps} from '../../src/game/automotive-mesh.js'
import {TAU} from '../../src/game/common.js'
import {disc,streak} from './boats-hull.mjs'
import {canister,circle,conduit,door,flatRim,grab,hoseBox,lifering,louvre,pane,porthole,rimmed,roof,seams,shell,wallAt,wallLamp} from './boats-house.mjs'
import {cowl} from './boats-tug-hull.mjs'
import {Model,bent,block,bolt,brick,drum,framed,lathe,lettering,lying,merge,railing,ringAt,rod,searchlight,slab,tube} from './boats-kit.mjs'

// What stands on the deck of the harbour tug. Each piece can be torn off alone,
// so each carries its own fittings. The boxes are those in src/game/tug-model.js.
const UP=5.0                                // the boat deck on the house
const HELM={r:.07,wide:.05,frame:F.PLASTIC,bolts:0,drip:false,view:'helm'}

export function house(fine){
  const m=new Model(fine),x0=-1.9,x1=6.7,lo=2.38,hi=4.85,z=2.3
  m.put(F.TINT,shell(x0,x1,lo,hi,z,.4,fine?6:3))
  m.put(F.BLACK,shell(x0-.012,x1+.012,lo,lo+.24,z+.012,.41,fine?6:3))
  roof(m,x0-.25,x1+.3,4.92,2.52,.15,F.CREAM)
  m.put(F.ROOFING,brick([-.4,5.0,0],[2.9,.01,4.7]))
  for(const s of [1,-1]){
    const put=wallAt(s,z)
    door(m,put,.15,3.32,.76,1.66)
    for(const x of [1.7,2.95,4.2,5.45])porthole(m,put,x,3.62,.2)
    if(fine||s)m.paint(F.CREAM,put(lettering('BREAKWATER TOWAGE',.25,{z:.01,wide:1.05,bold:.18,bend:12}).moved(0,4.28,0),3.2))
    canister(m,.55,UP+.36,s*1.95)
    railing(m,F,[[-2.1,UP,s*2.42],[1.3,UP,s*2.42]],{height:.95,wires:fine?2:1,every:1.15,post:.019})
    if(!fine)continue
    porthole(m,put,-1.05,3.9,.17)
    louvre(m,put,-1.05,3.1,.7,.5,7)
    grab(m,put,.8,6.2,3.18)
    lifering(m,put,-.62,3.55,.3)
    wallLamp(m,put,.15,4.4)
    wallLamp(m,put,5.9,4.4)
    conduit(m,put,[[s*.4,4.62],[s*5.9,4.62],[s*5.9,4.5]],false)
    m.put(F.TINT,seams(put,[.75,2.35,4.8].map(x=>s*x),lo+.24,hi))
    for(const [x,y,w] of [[1.7,3.34,.3],[4.2,3.34,.3],[.15,2.5,.6],[5.45,3.34,.26]])m.paint(F.RUSTY,put(streak(y,.55,w,x+s*2+6),x))
  }
  const front=wallAt('bow',x1),back=wallAt('stern',x0)
  for(const q of [-1.2,0,1.2])pane(m,front,q,3.72,.86,.62)
  door(m,back,.95,3.3,.8,1.66)
  railing(m,F,[[-2.12,UP,2.42],[-2.12,UP,-2.42]],{height:.95,wires:fine?2:1,every:1.2,post:.019})
  for(const s of [1,-1])cowl(m,-1.35,UP,s*1.7,1.15,.17)
  if(!fine)return m
  grab(m,front,-1.7,1.7,3.12)
  hoseBox(m,back,-.35,3.35)
  wallLamp(m,back,.35,4.35)
  // Ladder to the boat deck.
  for(const d of [-.2,.2])m.put(F.STEEL,bent([[x0,lo+.1,-1.5+d],[x0-.17,lo+.2,-1.5+d],[x0-.17,5.8,-1.5+d],[x0+.2,5.9,-1.5+d],[x0+.25,UP,-1.5+d]],.021,6,.09,2))
  for(let i=0;i<8;i++)m.put(F.STEEL,rod([x0-.17,lo+.38+i*.31,-1.7],[x0-.17,lo+.38+i*.31,-1.3],.015,5,false))
  for(const s of [1,-1])m.put(F.CREAM,brick([5.9,UP+.02,s*1.2],[.5,.04,.9]))
  return m
}

export function wheelhouse(fine){
  const m=new Model(fine),x0=1.45,x1=5.35,y0=4.98,y1=7.08,z=1.85,y=6.42,h=.92,cuts=fine?7:3
  m.put(F.TINT,shell(x0,x1,y0,y1,z,.42,cuts))
  m.put(F.WOOD,shell(x0-.014,x1+.014,5.72,5.82,z+.014,.43,cuts))
  const front=wallAt('bow',x1),back=wallAt('stern',x0)
  for(const q of [-.94,0,.94])pane(m,front,q,y,.84,h,HELM)
  for(const q of [-.95,.95])pane(m,back,q,y,.95,h*.9,HELM)
  for(const s of [1,-1]){
    const put=wallAt(s,z)
    for(const x of [4.35,3.3])pane(m,put,x,y,.9,h,HELM)
    door(m,put,2.2,6.0,.74,1.78)
    // Side lamps in their screens.
    m.put(F.BLACK,brick([4.75,7.42,s*2.0],[.62,.34,.03]),brick([4.45,7.42,s*2.08],[.03,.34,.2]))
    m.put(s>0?F.GREEN:F.RED_LENS,fine?drum(.075,.17,9).moved(4.6,7.42,s*2.11):brick([4.6,7.42,s*2.11],[.13,.17,.13]))
    if(!fine)continue
    grab(m,put,2.75,4.9,5.62)
    m.paint(F.BLACK,put(lettering('HERON',.26,{z:.01,bend:12}).moved(0,5.24,0),3.85))
    // The corner posts carry a narrow pane of their own.
    for(const [a,x,b] of [[TAU/8,x1-.42,1],[TAU*3/8,x0+.42,1]]){
      const c=Math.cos(a),k=Math.sin(a),at=mesh=>framed(mesh,[x+c*.42,0,s*(z-.42+k*.42)],[s*k,0,-c],[0,1,0],[c,0,s*k])
      m.put(F.WINDOW,at(slab([[-.13,y-h/2],[.13,y-h/2],[.13,y+h/2],[-.13,y+h/2]],.012*b,.012)))
      m.put(F.PLASTIC,at(flatRim([[-.17,y-h/2-.05],[.17,y-h/2-.05],[.17,y+h/2+.05],[-.17,y+h/2+.05]],[[-.13,y-h/2],[.13,y-h/2],[.13,y+h/2],[-.13,y+h/2]],.022)))
    }
  }
  // Roof with an eyebrow over the panes, rust red like the house.
  m.put(F.TINT,block([3.45,7.15,0],[4.5,.16,4.2],fine?.06:.03))
  m.put(F.ORANGE,block([3.45,7.15,0],[4.54,.07,4.24],.02))
  for(const s of [1,-1])searchlight(m,F,[4.95,7.66,s*.95],.21,s>0?-.12:-.03)
  if(!fine)return m
  m.put(F.ROOFING,brick([3.4,7.235,0],[3.9,.01,3.6]))
  m.paint(F.BLACK,front(lettering('HERON',.24,{z:.01,bend:12}).moved(0,5.3,0)))
  for(const q of [-.94,.94]){
    const put=mesh=>m.put(F.BLACK,front(mesh,q))
    put(block([.1,y+h/2+.08,.05],[.16,.1,.09],.015))
    put(rod([.08,y+h/2+.03,.07],[-.13,y-.2,.045],.009,4))
    put(rod([.12,y+h/2+.03,.07],[-.09,y-.18,.045],.009,4))
    put(brick([-.11,y-.12,.04],[.022,.56,.022]))
  }
  // The screen in the middle spins so fast that no drop stays on it.
  m.put(F.ALUMINIUM,front(rimmed(circle(.25,20),circle(.215,20),.05).moved(0,y+.03,0)))
  m.put(F.PLASTIC,front(merge(lathe([[.05,0],[.05,.03],[.03,.05],[0,.052]],10).turned(0,TAU/4),brick([0,-.11,.03],[.02,.21,.012])).moved(0,y+.03,.02)))
  m.put(F.WHITE,lathe([[.24,0],[.28,.05],[.29,.16],[.26,.3],[.17,.42],[0,.47]],14).moved(2.2,7.24,1.25))
  m.put(F.WHITE,lathe([[.13,0],[.15,.06],[.13,.17],[0,.24]],10).moved(2.2,7.24,-1.4))
  // Horn, loudspeaker, whip aerials, rails to hold on to.
  for(const s of [1,-1]){
    m.put(F.CHROME,framed(lathe([[.02,0],[.026,.34],[.045,.48],[.1,.58],[.08,.57],[.02,.45]],10),[4.2,7.42,s*.3],[0,1,0],[1,0,0],[0,0,1]),brick([4.25,7.32,s*.3],[.05,.16,.05]))
    m.put(F.WHITE,tube([[1.6,7.24,s*1.75],[1.58,8.6,s*1.77],[1.48,10.2,s*1.82]],t=>.014-.009*t,5),bent([[1.6,7.23,s*1.98],[1.6,7.36,s*1.98],[4.1,7.36,s*1.98],[4.1,7.23,s*1.98]],.017,5,.05,1))
  }
  m.paint(F.RUSTY,back(streak(5.95,.8,.5,3),0))
  return m
}

export function funnel(fine){
  const m=new Model(fine),x0=-1.95,x1=-.45,z=.75,cuts=fine?8:3,ring=(y0,y1,k=0)=>shell(x0-k,x1+k,y0,y1,z+k,.42+k,cuts)
  m.put(F.TINT,ring(4.98,7.15))
  m.put(F.CREAM,ring(6.12,6.62,.008))
  m.put(F.ORANGE,ring(6.02,6.12,.01),ring(6.62,6.72,.01))
  m.put(F.BLACK,ring(7.1,7.42,.04),slab(roundPlan(x0-.04,x1+.04,z+.04,.46,cuts),0,0).turned(0,-TAU/4).moved(0,7.42,0))
  for(const [x,d,h,r] of [[-1.45,-.3,8.25,.13],[-1.45,.3,8.25,.13],[-.85,0,7.95,.09]]){
    m.put(F.DARK_STEEL,bent([[x,7.3,d],[x,h-.3,d],[x-.32,h,d]],r,fine?12:5,.24,fine?3:1))
    if(fine)m.put(F.GAP,framed(disc(r*.86,.004,12),[x-.32,h,d],[0,0,1],[.68,.73,0],[-.73,.68,0])),m.put(F.STEEL,ringAt([x,7.62,d],r+.01,.014,'y',14,4))
  }
  if(!fine)return m
  for(const s of [1,-1]){
    const put=wallAt(s,z)
    louvre(m,put,-1.2,5.45,.85,.6,8,F.GREY)
    // The mark of the tug company: a ring with a wave.
    m.paint(F.BLUE,put(flatRim(circle(.2,18),circle(.15,18),.018).moved(0,6.37,0),-1.2),put(tube(steps(-.12,.12,8).map(x=>[x,6.37+.035*Math.sin(x*42),.02]),.016,4),-1.2))
    m.paint(F.BLACK,put(streak(7.08,.7,.7,s+3),-1.2))
  }
  for(let i=0;i<7;i++)m.put(F.STEEL,bent([[x0+.02,5.2+i*.3,-.17],[x0-.11,5.2+i*.3,-.17],[x0-.11,5.2+i*.3,.17],[x0+.02,5.2+i*.3,.17]],.013,4,.03,1))
  m.put(F.TINT,shell(x0-.05,x1+.05,4.98,5.07,z+.05,.46,8))
  return m
}
const roundPlan=(x0,x1,z,r,cuts)=>[[x1-r,z-r,0],[x0+r,z-r,.25],[x0+r,-z+r,.5],[x1-r,-z+r,.75]].flatMap(([a,b,from])=>
  Array.from({length:cuts+1},(_,k)=>{const q=(from+.25*k/cuts)*TAU;return [a+Math.cos(q)*r,b+Math.sin(q)*r]}))

export function mast(fine){
  const m=new Model(fine),x=3.2,n=fine?12:5
  m.put(F.WHITE,tube([[x,7.2,0],[x,9.4,0],[x,11.3,0]],t=>.12-.07*t,n))
  for(const s of [1,-1])m.put(F.WHITE,tube([[x-1.0,7.22,s*.8],[x-.05,9.3,s*.06]],.05,fine?8:4))
  m.put(F.WHITE,tube([[x,9.85,-1.3],[x,9.92,0],[x,9.85,1.3]],t=>.026+.026*(1-Math.abs(t*2-1)),fine?8:4))
  m.put(F.TINT,block([x+.42,8.3,0],[.85,.05,.55],.012))
  m.put(F.WHITE,lathe([[.18,0],[.18,.18],[.11,.28],[0,.3]],fine?14:6).moved(x+.48,8.33,0),framed(block([0,0,0],[.15,.18,2.1],.05),[x+.48,8.74,0],[.9,0,.44],[0,1,0]))
  // Three white lamps in a row: a tug with a long tow. Red ones for the night.
  for(const y of [10.95,10.45,9.95,9.3])m.put(y<9.5?F.RED_LENS:F.LAMP,fine?lathe([[.055,-.08],[.062,0],[.055,.08]],9).moved(x+.17,y,0):brick([x+.17,y,0],[.1,.16,.1]))
  if(!fine)return m
  for(const y of [10.95,10.45,9.95,9.3])m.put(F.BLACK,rod([x+.17,y-.125,0],[x+.17,y-.078,0],.07,9),rod([x+.17,y+.08,0],[x+.17,y+.12,0],.07,9),brick([x+.09,y-.1,0],[.14,.03,.05]))
  m.put(F.BLACK,framed(brick([.078,0,0],[.004,.045,1.3]),[x+.48,8.74,0],[.9,0,.44],[0,1,0]))
  for(const s of [1,-1]){
    m.put(F.STEEL,rod([x,10.9,s*.03],[x-1.75,7.25,s*1.6],.008,4,false),rod([x,9.85,s*1.1],[x-.6,7.25,s*1.7],.005,3,false))
    m.put(F.WHITE,tube([[x,9.86,s*.75],[x,10.9,s*.77],[x-.04,11.9,s*.8]],t=>.012-.008*t,5))
    m.put(F.BLACK,drum(.05,.05,8).moved(x,9.75,s*1.2)),m.put(F.LAMP,drum(.045,.1,8).moved(x,9.67,s*1.2))
    m.put(F.DARK_STEEL,framed(block([0,0,0],[.12,.2,.28],.03),[x-.25,8.35,s*.32],[-.8,-.6,0],[-.6,.8,0]))
    m.put(F.LAMP,framed(brick([.062,0,0],[.004,.15,.23]),[x-.25,8.35,s*.32],[-.8,-.6,0],[-.6,.8,0]))
  }
  for(let i=0;i<9;i++)m.put(F.STEEL,bent([[x-.1,7.5+i*.3,-.13],[x-.2,7.5+i*.3,-.13],[x-.2,7.5+i*.3,.13],[x-.1,7.5+i*.3,.13]],.012,4,.03,1))
  m.put(F.BLACK,rod([x,11.3,0],[x,11.6,0],.012,5),rod([x-.18,11.6,0],[x+.2,11.6,0],.009,5),brick([x-.2,11.62,0],[.14,.12,.008]),...[-.03,.03].map(d=>tube([[x+.1,7.24,d],[x+.12,8.4,d],[x+.08,9.8,d]],.011,4)))
  return m
}

// The towing winch: a drum full of wire between two frames, its engine beside it,
// and the hook behind it.
export function winch(fine){
  const m=new Model(fine),x=-6,y=3.05,n=fine?26:9
  for(const s of [1,-1])m.put(F.TINT,slab([[-.75,2.42],[.75,2.42],[.62,2.75],[.3,3.55],[-.3,3.55],[-.62,2.75]],-.04,.04).moved(x,0,s*.78),slab([[-.75,2.42],[.75,2.42],[.62,2.75],[.3,3.55],[-.3,3.55],[-.62,2.75]],-.04,.04).turned(1,Math.PI).moved(x,0,s*.78))
  m.put(F.DARK_STEEL,lying([[0,-.72],[.62,-.72],[.62,-.66],[.3,-.64]],n,'z').moved(x,y,0),lying([[.3,.64],[.62,.66],[.62,.72],[0,.72]],n,'z').moved(x,y,0))
  if(!fine)m.put(F.GALVANISED,lying([[.5,-.64],[.5,.64]],n,'z').moved(x,y,0))
  else m.put(F.GALVANISED,tube(steps(0,1,21*18).map(t=>{const a=t*TAU*21;return [x+Math.cos(a)*.485,y+Math.sin(a)*.485,-.62+1.24*t]}),.031,5))
  m.put(F.TINT,block([x+.1,2.85,1.0],[.95,.8,.34],.05))
  m.put(F.GREY,lying([[0,-.36],[.2,-.36],[.22,-.3],[.22,.3],[.2,.36],[0,.36]],fine?14:6).moved(x+.35,3.42,-1.0))
  m.put(F.TINT,brick([x,2.44,0],[1.6,.1,2.15]))
  // The wire over the roller in the stern, down to the tow line.
  m.put(F.GALVANISED,tube([[x-.1,y+.5,.1],[-8.4,3.42,.04],[-9.8,3.34,0],[-10.12,3.22,0],[-10.3,2.9,0],[-10.36,2.3,0]],.036,fine?7:4))
  if(!fine)return m
  for(const s of [1,-1])for(const [a,b] of [[-.6,2.5],[.6,2.5],[-.45,2.95],[.45,2.95],[0,3.42]])m.put(F.STEEL,bolt([x+a,b,s*.825],.032,.03,[0,0,s]))
  m.put(F.RED,ringAt([x-.15,3.45,1.24],.17,.016,'z',16,5),...[0,1].map(i=>framed(rod([-.17,0,0],[.17,0,0],.011,5),[x-.15,3.45,1.24],[Math.cos(i*TAU/4),Math.sin(i*TAU/4),0],[-Math.sin(i*TAU/4),Math.cos(i*TAU/4),0])),rod([x-.15,3.45,1.1],[x-.15,3.45,1.25],.02,6))
  m.put(F.STEEL,ringAt([x,y,.685],.645,.03,'z',24,4))
  m.put(F.BLACK,...[-.12,0,.12].map(d=>bent([[x+.55,3.4+d*.3,-1.0+d],[x+.85,3.3,-1.0+d],[x+.85,2.44,-1.0+d]],.017,5,.15,2)))
  m.paint(F.YELLOW,...[0,1,2,3].map(i=>slab([[-.36+i*.2,2.62],[-.27+i*.2,2.62],[-.17+i*.2,2.74],[-.26+i*.2,2.74]],1.176,1.176).moved(x+.1,0,0)))
  // Hook on a swivel in front of the winch.
  m.put(F.DARK_STEEL,block([x+1.05,2.75,0],[.2,.66,.3],.03),rod([x+1.05,2.95,0],[x+.86,2.95,0],.07,10),tube(steps(-.5,3.7,10).map(a=>[x+.78-.12*Math.cos(a),2.93+.12*Math.sin(a),0]),t=>.042-.018*t,7))
  return m
}
