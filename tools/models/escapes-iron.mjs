// The fire escape of one storey, in pieces that every storey shares: the cage
// with its brackets, the slats around the hatch, the flight to the next landing.
// Flights change lanes from storey to storey, so each comes up through the
// hatch above it. Slats and flight are the same half turned models then: both
// lanes lie the same distance from the middle at z=1.07.
import {BAY_BOX,F,WALL,aim,between,crate,lathe,model,plus,profile,vertex,Mesh} from './escapes-kit.mjs'

export const DECK=-1.31,HALF=2.24,MIDDLE=1.07
const BACK=.44,FRONT=1.74,INNER=.77,OUTER=1.37,RAIL=-.3

function cage(k){
  // Angle iron all round, its flat side up. The back rests on the window sills.
  const angle=(x0,x1,z,s)=>k.put(F.TINT,profile([[z,DECK+.006],[z,DECK-.1],[z-s*.012,DECK-.1],[z-s*.012,DECK-.006],[z-s*.085,DECK-.006],[z-s*.085,DECK+.006]],x0,x1))
  angle(-HALF,HALF,FRONT+.03,1)
  angle(-HALF,HALF,BACK,-1)
  for(const s of [-1,1]){
    k.crate(F.TINT,s*HALF,DECK-.047,(BACK+FRONT)/2,.012,.106,FRONT-BACK+.06)
    k.crate(F.TINT,s*(HALF-.04),DECK,(BACK+FRONT)/2,.08,.012,FRONT-BACK)
    k.crate(F.TINT,s*HALF,DECK-.047,(BACK+WALL)/2,.012,.1,BACK-WALL)
  }
  for(const x of [-2.06,0,2.06])bracket(k,x)
  railing(k)
}
// A cantilever with a knee brace, a scroll in the corner, and the wall plate it
// is bolted to. Rust begins where the water stands.
function bracket(k,x){
  const foot=x?WALL:WALL+.075
  for(const s of [-1,1])k.crate(F.TINT,x+s*.032,DECK-.13,(foot+FRONT)/2,.01,.06,FRONT-foot)
  k.crate(F.TINT,x,DECK-.105,(foot+FRONT)/2,.074,.01,FRONT-foot,'kf')
  k.beam(F.TINT,[x,DECK-.15,FRONT-.14],[x,DECK-1.02,foot+.02],.05,.05)
  k.box(F.TINT,x,DECK-.56,foot+.008,.13,1.12,.016,.004)
  k.bolts(F.RUSTY,[-.1,-.32,-.8,-1.04].map(v=>[x,DECK+v,foot+.016]),[0,0,1],.021)
  // The scroll: a flat bar wound up twice.
  const scroll=(y,z,r,from,to)=>{
    const m=new Mesh(),n=18
    const at=(t,w)=>{const a=from+(to-from)*t,q=r*(1-.72*t);return [x+w,y+Math.sin(a)*q,z+Math.cos(a)*q]}
    for(let i=0;i<n;i++)for(const side of [1,-1]){
      const [a,b]=[at(i/n,-.014),at((i+1)/n,-.014)],[c,d]=[at((i+1)/n,.014),at(i/n,.014)]
      const u=side*Math.sin(from+(to-from)*(i+.5)/n),v=side*Math.cos(from+(to-from)*(i+.5)/n)
      const off=p=>plus(p,[0,u,v],.005)
      m.quad(...[a,b,c,d].map(p=>vertex(off(p),[0,u,v])))
    }
    k.put(F.TINT,m)
  }
  scroll(DECK-.36,foot+.3,.17,-1.9,6.4)
  scroll(DECK-.26,foot+.66,.1,1.2,-6.6)
  for(const [y,z] of [[-.33,.2],[-.62,.07]])k.ring(F.TINT,[x,DECK+y,foot+z],[1,0,0],.05,.008,12,4)
}
// Square posts with balls, three rails, bars, and a band of rings under the top.
function railing(k){
  const ends=[[-HALF,FRONT],[HALF,FRONT]]
  const post=(x,z)=>{
    k.crate(F.TINT,x,(DECK+RAIL)/2+.02,z,.04,RAIL-DECK+.1,.04)
    k.lathe(F.TINT,x,RAIL+.07,z,[[0,-.01],[.03,-.005],[.032,.008],[.018,.018],[.033,.045],[.026,.07],[0,.082]],10)
  }
  for(let i=-2;i<=2;i++)post(i*HALF/2,FRONT)
  for(const s of [-1,1])post(s*HALF,BACK)
  const lines=[[[-HALF,FRONT],[HALF,FRONT]],...ends.map(([x])=>[[x,BACK],[x,FRONT]])]
  for(const [[ax,az],[bx,bz]] of lines){
    const at=(t,y)=>[ax+(bx-ax)*t,y,az+(bz-az)*t],long=Math.hypot(bx-ax,bz-az),side=ax===bx
    // The top rail is a flat bar with round edges.
    k.tube(F.TINT,[at(0,RAIL),at(1,RAIL)],.021,{n:10})
    for(const [y,h] of [[RAIL-.12,.012],[DECK+.11,.014]])k.beam(F.TINT,at(0,y),at(1,y),.03,h)
    const n=Math.round(long/.112)
    for(let i=1;i<n;i++){
      const [x,y,z]=at(i/n,(DECK+.11+RAIL-.12)/2),rust=(i*7+(side?3:0))%17===4
      k.crate(rust?F.DARK_STEEL:F.TINT,x,y,z,.013,RAIL-DECK-.23,.013,'tb')
      // A collar in the middle of every other bar.
      if(i%2)k.crate(F.TINT,x,y+.02,z,.024,.045,.024)
    }
    const m=Math.round(long/.116)
    for(let i=0;i<m;i++)k.ring(F.TINT,at((i+.5)/m,RAIL-.066),side?[1,0,0]:[0,0,1],.043,.0065,12,4)
  }
  // Stays from the rail back to the wall.
  for(const s of [-1,1]){
    k.tube(F.TINT,[[s*HALF,RAIL,BACK],[s*HALF,RAIL,WALL+.01]],.014,{n:7})
    k.put(F.TINT,aim(lathe([[0,-.006],[.05,-.006],[.05,.006],[0,.006]],10),[s*HALF,RAIL,WALL],[s*HALF,RAIL,WALL+.02]))
  }
}

// Flat bars on edge with a hatch where the flight from below arrives: in the
// inner lane, beside the foot of the next one.
function slats(k){
  const x0=-1.56,x1=.14,n=30,from=BACK+.03,to=2*MIDDLE-from
  for(let i=0;i<=n;i++){
    const z=from+(to-from)*i/n,open=Math.abs(z-INNER)<.31
    for(const [a,b] of open?[[-HALF,x0],[x1,HALF]]:[[-HALF,HALF]])
      k.crate(i%11===7?F.DARK_STEEL:F.TINT,(a+b)/2,DECK-.019,z,b-a,.036,.008,'lr')
  }
  // Twisted cross bars hold the slats, a frame trims the hatch.
  for(let i=-9;i<=9;i++){
    const x=i*.24,cut=x>x0-.02&&x<x1+.02
    const [a,b]=cut?[INNER+.32,to]:[from,to]
    k.crate(F.TINT,x,DECK-.006,(a+b)/2,.009,.014,b-a)
  }
  for(const x of [x0,x1])k.crate(F.TINT,x,DECK-.045,INNER,.014,.1,.64)
  k.crate(F.TINT,(x0+x1)/2,DECK-.045,INNER+.32,x1-x0,.1,.014)
  k.crate(F.TINT,(x0+x1)/2,DECK-.045,from,x1-x0,.1,.014)
  // A rail keeps people out of the hatch.
  const z=INNER+.33
  k.tube(F.TINT,[[x0,DECK,z],[x0,RAIL-.02,z],[x1,RAIL-.02,z],[x1,DECK,z]],.016,{n:8,turn:.09})
  k.tube(F.TINT,[[x0,DECK+.5,z],[x1,DECK+.5,z]],.011,{n:6})
  for(const x of [x0+.57,x0+1.13])k.rod(F.TINT,[x,DECK,z],[x,RAIL-.03,z],.012,6)
}
// Two channels, thirteen treads of flat bars, and handrails on their posts.
function flight(k){
  const z=OUTER,p=[-1.46,DECK,z],q=[1.46,DECK+4,z],n=14,at=(t,y=0,e=0)=>plus(between(p,q,t),[0,y,e])
  for(const e of [-.29,.29]){
    const s=Math.sign(e)
    k.beam(F.TINT,at(0,-.03,e),at(1,-.06,e),.01,.17,[0,0,1])
    for(const y of [.1,-.17])k.beam(F.TINT,at(0,y,e+s*.018),at(1,y-.03,e+s*.018),.04,.01,[0,0,1])
    k.tube(F.TINT,[at(-.01,.55,e),at(.02,.93,e),at(.985,.9,e),at(1,.62,e)],.019,{n:9,turn:.12})
    k.tube(F.TINT,[at(.02,.5,e),at(.985,.47,e)],.011,{n:6})
    for(let i=0;i<=5;i++){
      const t=.035+i*.185
      k.rod(F.TINT,at(t,.02,e),at(t,.92,e),.013,7)
      k.bolts(F.STEEL,[at(t,.02,e+s*.012)],[0,0,s],.013)
    }
  }
  for(let i=1;i<n;i++){
    const [x,y]=at(i/n)
    for(let j=0;j<4;j++)k.crate(j===3?F.STEEL:(i*5+j)%13===2?F.DARK_STEEL:F.TINT,x-.09+j*.058,y,z,.036,.009,.56,'kf')
    k.crate(F.TINT,x+.106,y-.014,z,.008,.036,.56,'kf')
    for(const e of [-.272,.272]){
      k.crate(F.TINT,x,y-.018,z+e,.2,.026,.012)
      k.bolts(F.RUSTY,[[x-.06,y-.02,z+e*1.045],[x+.06,y-.02,z+e*1.045]],[0,0,Math.sign(e)],.011)
    }
  }
  // Feet on the landing.
  for(const e of [-.29,.29])k.box(F.TINT,p[0]+.03,DECK+.012,z+e,.16,.02,.1,.004)
}
// From the last landing a ladder leads over the cornice on to the roof.
function gooseneck(k){
  const x=1.2,z=1.5,top=3.42
  for(const e of [-.21,.21]){
    k.tube(F.TINT,[[x+e,DECK,z],[x+e,top,z],[x+e,top,-.22],[x+e,2.42,-.22]],.022,{n:10,turn:.42})
    k.box(F.TINT,x+e,DECK+.01,z,.1,.02,.1,.004)
    for(const y of [.1,1.5])k.beam(F.TINT,[x+e,y,z],[x+e,y,WALL],.04,.012)
  }
  for(let i=1;i<=14;i++)k.rod(F.TINT,[x-.21,DECK+i*.3,z],[x+.21,DECK+i*.3,z],.0125,8)
  // Hoops against falling backwards.
  for(const y of [1,1.7,2.4])k.tube(F.TINT,[[x-.21,y,z],[x-.34,y,z+.3],[x-.2,y,z+.62],[x+.2,y,z+.62],[x+.34,y,z+.3],[x+.21,y,z]],.011,{n:6,turn:.2})
  for(const [e,d] of [[-.3,.36],[0,.62],[.3,.36]])k.beam(F.TINT,[x+e,1,z+d],[x+e,2.4,z+d],.03,.008)
}
// The ladder to the street hangs drawn up in its rails, held by a hook.
function dropLadder(k){
  const z=FRONT+.1,x=1.35
  for(const e of [-.21,.21]){
    k.crate(F.TINT,x+e,-1.02,z,.012,3.3,.055)
    k.crate(F.TINT,x+e*1.16,-.86,z,.03,1.5,.02)
    k.crate(F.TINT,x+e*1.23,-.86,z,.012,1.5,.075)
    for(const y of [-1.45,-.3])k.box(F.TINT,x+e*1.2,y,z-.03,.07,.06,.09,.006)
  }
  for(let i=0;i<=10;i++)k.rod(F.TINT,[x-.21,-2.56+i*.3,z],[x+.21,-2.56+i*.3,z],.0125,8)
  // Pulleys, chains and the counterweight.
  k.tube(F.TINT,[[x-.27,.62,z],[x-.27,.8,z],[x+.27,.8,z],[x+.27,.62,z]],.02,{n:8,turn:.07})
  for(const e of [-.12,.12]){
    k.ring(F.RUSTY,[x+e,.72,z],[1,0,0],.05,.014,14,5)
    k.rod(F.STEEL,[x+e,.72,z+.05],[x+e,-.2,z+.05],.005,5)
  }
  k.box(F.DARK_STEEL,x,-.32,z+.07,.32,.24,.07,.012)
  k.box(F.RED,x,-2.62,z,.5,.05,.03,.006)
  // Its foot stays above the canopy of an entrance below.
  for(const [finish,mesh] of k.bins)k.bins.set(finish,mesh.moved(0,.44,0))
}
export function* iron(){
  yield model('escapeCage',...BAY_BOX,cage,{reach:.3})
  yield model('escapeSlats',...BAY_BOX,slats,{reach:.25})
  yield model('escapeFlight',...BAY_BOX,flight,{reach:.25})
  yield model('escapeGoose',...BAY_BOX,gooseneck,{reach:.2})
  yield model('escapeDrop',...BAY_BOX,dropLadder,{reach:.2})
}
