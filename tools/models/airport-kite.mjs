import {cut,dense,pod,rounded,spline} from '../../src/game/automotive-mesh.js'
import {F,TAU,Mesh,beam,bead,bolt,box,face,hide,hose,model,patch,rect,rod,slab,steps,surface,trace,turnedX,turnedY,turnedZ,wheel} from './airport-kit.mjs'
import {wing} from './airport-wings.mjs'

// The propeller plane for four, from close by. Its windows are open: behind them are
// seats, wheels to steer with and a panel of instruments.
const {PI,cos,sin}=Math,SIDES=[1,-1]
// [front to back, middle, half width, half height, how square]
const line=[[-3.3,1.32,.17,.17,2],[-3.2,1.305,.36,.33,2.5],[-2.9,1.29,.47,.42,2.8],[-2.3,1.28,.52,.465,3],[-1.4,1.335,.555,.55,3.2],[-.74,1.5,.57,.735,3.5],
  [.7,1.52,.56,.735,3.3],[1.75,1.53,.39,.49,2.7],[3.2,1.6,.2,.26,2.2],[4.2,1.68,.05,.1,2]]
const flow=spline(line.map(a=>a[0]),line.map(a=>a.slice(1)))
const at=(a,z)=>{
  const [y,w,h,e]=flow(Math.max(-3.3,Math.min(4.2,z))),c=cos(a),s=sin(a),r=(Math.abs(c)**e+Math.abs(s)**e)**(-1/e)
  return [c*r*w,y+s*r*h,z]
}
const skin=surface(at,p=>[p[0],p[1]-flow(Math.max(-3.3,Math.min(4.2,p[2])))[0],0])
const flank=s=>surface((a,z)=>at(s>0?a:PI-a,z),p=>[p[0],p[1]-1.5,0])
// Openings as [angle from, to, front, back], and the same on the other side.
const SCREEN=[[.5,-1.31],[PI-.5,-1.31],[PI-.42,-.8],[.42,-.8]]
const PANES=[[[.17,-.60],[.80,-.52],[.80,-.03],[.17,-.03]],[[.17,.07],[.80,.07],[.80,.62],[.17,.64]],[[.2,.76],[.76,.74],[.66,1.12],[.2,1.24]]]
const mirror=list=>list.map(([a,z])=>[PI-a,z]).reverse()

function seat(x,z){
  const m=model()
  m.put(F.LEATHER,slab(x-.2,x+.2,1.16,1.27,z-.22,z+.22,.05),slab(x-.19,x+.19,1.24,1.78,z+.16,z+.27,.05).map(v=>{v[2]+=(v[1]-1.24)*.16}),slab(x-.11,x+.11,1.82,1.97,z+.26,z+.33,.03))
  return m.put(F.DARK_STEEL,box(x-.17,x+.17,.96,1.16,z-.16,z+.16)).put(F.GREY,box(x+.1,x+.14,1.28,1.8,z+.12,z+.15))
}
function cabin(){
  const m=model().put(F.CARPET,box(-.5,.5,.94,.965,-1.35,1.3))
  for(const x of [-.25,.25])m.add(seat(x,-.3),seat(x,.55))
  m.put(F.BLACK,slab(-.5,.5,1.42,1.83,-1.16,-1.02,.03),slab(-.52,.52,1.8,1.86,-1.3,-.96,.03))
  for(const [x,y] of [[-.3,1.7],[-.1,1.7],[.24,1.68]])m.put(F.SCREEN,box(x-.075,x+.075,y-.06,y+.06,-1.018,-1.014))
  for(let i=0;i<8;i++)m.put(F.CHROME,turnedZ([[-1.02,.024],[-1.0,.022],[-1.0,0]],10).moved(-.36+(i%4)*.11+(i>3?.38:0),1.52,0))
  for(const x of [-.25,.25]){
    m.put(F.BLACK,rod([x,1.5,-1.05],[x,1.5,-.82],.012,6),hose([[x-.14,1.58,-.83],[x-.15,1.5,-.82],[x-.05,1.47,-.82],[x+.05,1.47,-.82],[x+.15,1.5,-.82],[x+.14,1.58,-.83]],.013,6))
  }
  return m
}
function body(fine){
  const zs=[...steps(-3.3,-3.1,4),...steps(-3,-1.4,8),...steps(-1.31,-.74,6),...steps(-.6,.7,9),...steps(.8,1.8,7),...steps(2,4.2,8)]
  let shell=hide(skin,steps(0,TAU,56),zs)
  const m=model(),glass=new Mesh()
  const holes=[SCREEN,...PANES,...PANES.map(mirror)].map(h=>rounded(h,.09,3))
  for(const h of holes){
    const area=h.reduce((s,p,i)=>{const q=h[(i+1)%h.length];return s+p[0]*q[1]-q[0]*p[1]},0),[inside,rest]=cut(shell,area>0?h:h.slice().reverse())
    glass.add(inside)
    shell=rest
  }
  m.put(F.OWN,shell).put(F.CLEAR,glass)
  // The lining is the skin again, turned inside out.
  const near=new Mesh()
  for(let i=0;i<shell.v.length;i+=3)if(shell.v[i][2]>-1.5&&shell.v[i][2]<1.95)near.v.push(shell.v[i],shell.v[i+1],shell.v[i+2])
  m.put(F.GREY,near.raised(-.018).reversed()).add(cabin())
  for(const h of holes)m.put(F.RUBBER,bead(skin,dense(h,.12),.035,.01,{lift:.002}))
  m.put(F.GAP,trace(skin,steps(0,TAU,56).slice(0,-1).map(a=>[a,-1.45]),.008,{lift:.003}),trace(skin,steps(0,TAU,40).slice(0,-1).map(a=>[a,-2.62]),.006,{lift:.003}),trace(skin,steps(0,TAU,40).slice(0,-1).map(a=>[a,1.72]),.006,{lift:.003}))
  for(const s of SIDES){
    const S=flank(s)
    // Doors with hinges and handle, the seam of the cowling and its screws.
    m.put(F.GAP,trace(S,dense(rounded([[-.72,-.66],[.9,-.58],[.9,.02],[-.72,.02]],.09,3),.16),.011,{lift:.0035}),trace(S,steps(-3.12,-1.46,8).map(z=>[-.12,z]),.008,{closed:false,lift:.0035}))
    m.put(F.CHROME,bead(S,[[-.12,-.14],[-.12,-.02]],.035,.02,{closed:false,lift:.004})).put(F.STEEL,...[-.4,.05].map(a=>bead(S,[[a,-.72],[a,-.64]],.05,.014,{closed:false})))
    for(let i=0;i<9;i++)m.put(F.STEEL,bolt(S.at(-.05,-3.05+i*.19,0),S.normal(-.05,-3.05+i*.19),.009,.004))
    m.put(F.GAP,...[0,1,2,3,4].map(i=>patch(S,rect(-.62,-2.25+i*.09,.3,.035,.01),.004)))
    // Air for the cylinders.
    m.put(F.BLACK,pod([s*.2,1.36,-3.21],[.2,.17,.1],.7,12,6)).put(F.ALUMINIUM,...[0,1,2].map(i=>box(s*.2-.075,s*.2+.075,1.31+i*.045,1.322+i*.045,-3.27,-3.2)))
    m.put(F.BLACK,box(s*.3-.09,s*.3+.09,.72,.735,-.35,-.2),beam([s*.32,.86,-.28],[s*.32,.73,-.28],.02,.03))
  }
  m.put(F.RUSTY,hose([[-.2,.98,-2.2],[-.22,.84,-2.12],[-.22,.76,-1.95]],.036,10)).put(F.BLACK,pod([0,.98,-3.05],[.3,.14,.2],.7,12,6)).put(F.CLEAR,pod([0,1.08,-3.27],[.15,.1,.05],.8,12,6)).put(F.REFLECTOR,pod([0,1.08,-3.25],[.13,.085,.04],.8,12,6))
  // Aerials, a lamp on the roof line, the step at the tail.
  m.put(F.WHITE,beam([0,2.24,.55],[0,2.42,.72],.012,.12)).put(F.BLACK,rod([.1,2.24,.2],[.16,2.62,.5],.005,4),rod([-.12,2.24,1.1],[-.12,2.5,1.36],.005,4))
  m.put(F.STEEL,hose([[0,1.4,3.5],[0,1.18,3.62],[0,1.2,3.78],[0,1.46,3.86]],.014,6))
  return m
}
// One broad line of the second colour from the propeller to the tail.
function stripe(fine){
  const m=model(),zs=steps(-3.12,4.05,fine?30:12)
  for(const s of SIDES)for(const [a,b] of [[[-.34,-.02],[-.02,.12]],[[-.44,-.09],[-.4,-.03]]]){
    const S=surface((k,z)=>{const t=(z+3.12)/7.17,lo=a[0]+(b[0]-a[0])*t,hi=a[1]+(b[1]-a[1])*t,q=lo+(hi-lo)*k;return at(s>0?q:PI-q,z)},p=>[p[0],0,0])
    m.put(F.OWN,hide(S,[0,.5,1],zs,.003))
  }
  return m
}
function glass(fine){
  // Close by the windows belong to the body.
  return fine?model():null
}
function gear(fine){
  const m=model(),spat=(x,y,z,r,long)=>m.put(F.OWN,pod([x,y+r*.34,z],[r*.78,r*1.5,long],.82,fine?20:8,fine?10:5))
  for(const s of SIDES){
    m.add(wheel(.27,.16,{fine,sides:fine?28:10,holes:3}).moved(s*1.12,.27,.35))
    spat(s*1.12,.27,.39,.27,.98)
    m.put(F.OWN,beam([s*1.04,.33,.35],[s*.36,1.02,.2],.035,.13))
    if(fine)m.put(F.DISC,turnedX([[-.01,.05],[-.01,.12],[.01,.12],[.01,.05]],18).moved(s*1.01,.27,.35)).put(F.RUBBER,hose([[s*1.02,.36,.4],[s*.8,.6,.36],[s*.4,1,.27]],.008,5))
  }
  m.add(wheel(.24,.14,{fine,sides:fine?28:10,holes:3}).moved(0,.24,-2.45))
  spat(0,.24,-2.41,.24,.86)
  m.put(F.GREY,rod([0,.5,-2.45],[0,1,-2.55],.036,fine?12:6))
  if(fine)m.put(F.CHROME,rod([0,.46,-2.44],[0,.66,-2.48],.03,12)).put(F.STEEL,...SIDES.map(s=>beam([s*.09,.24,-2.45],[s*.075,.52,-2.44],.018,.05)),rod([-.09,.24,-2.45],[.09,.24,-2.45],.016,8),rod([.05,.8,-2.5],[.2,.86,-2.3],.014,6),beam([0,.62,-2.41],[0,.7,-2.31],.05,.02),beam([0,.8,-2.44],[0,.7,-2.31],.05,.02))
  return m
}
function propeller(fine){
  const m=model()
  for(const s of SIDES){
    const S=k=>surface((r,c)=>{const t=(r-.12)/.85,w=.115*(1-.45*t)*Math.sin(Math.min(PI/2,.55+t*3)),a=1.15-.85*t;return [s*(c*w*cos(a)),s*r,c*w*sin(a)+k*.012*(1-c*c)*(1.4-t)]},()=>[0,0,k])
    for(const k of [1,-1])m.put(F.BLACK,hide(S(k),steps(.12,.86,fine?8:3),fine?[-1,-.5,.2,1]:[-1,1])).put(F.YELLOW,hide(S(k),steps(.86,.97,2),fine?[-1,-.5,.2,1]:[-1,1]))
  }
  m.put(F.OWN,turnedZ([[-.24,0],[-.225,.04],[-.17,.09],[-.09,.135],[.0,.155],[.05,.158]],fine?28:12))
  if(fine)m.put(F.STEEL,turnedZ([[.05,.162],[.07,.162],[.07,.05]],28)).put(F.GAP,...SIDES.map(s=>pod([0,s*.14,-.01],[.12,.05,.07],.7,12,5)))
  return m
}
function strut(fine){
  const m=model().put(F.OWN,hide(surface((a,t)=>[.5+2.2*t+.0*a,1.06+1.18*t+.022*sin(a),-.2+.05*t+.075*cos(a)],p=>[0,p[1]-1.06-1.18*(p[0]-.5)/2.2,p[2]+.18]),steps(0,TAU,fine?14:6),steps(0,1,fine?6:1)))
  if(fine)m.put(F.OWN,pod([.55,1.09,-.2],[.14,.12,.22],.8,10,6),pod([2.66,2.21,-.15],[.2,.1,.24],.8,10,6)).put(F.STEEL,bolt([2.5,2.13,-.08],[0,0,1],.014,.01))
  return m
}
const KITEWING=[[0,-.74,1.56,0,.19],[2.6,-.74,1.56,0,.19],[5.36,-.52,1.12,0,.135]]
function kiteWing(fine){
  const m=wing(KITEWING,{fine,flap:.7,slat:.06,cuts:[.55,2.62,5.1],spoil:[],covers:[],moving:[1.2,2.1,3.2,4.4],n:8}).as(F.ALUMINIUM,F.OWN)
  m.put(F.OWN,pod([5.37,0,.02],[.16,.12,1.06],.9,fine?16:8,fine?8:4))
  if(!fine)return m
  // Pressed ribs keep the thin sheet of flaps and ailerons stiff.
  for(const s of SIDES)for(let x=.75;x<5;x+=.19){
    const c=x<2.6?1:1-(x-2.6)/2.76*.28,z0=(x<2.6?-.74:-.74+(x-2.6)/2.76*.22)+1.56*c*.74
    const S=surface((u,z)=>{const k=(z-z0)/(1.56*c*.26);return [u,s*(.052*c*(1-k)+.002),z]},()=>[0,s,0])
    m.put(F.OWN,bead(S,[[x,z0+.03],[x,z0+1.56*c*.22]],.05,.007,{closed:false}))
  }
  m.put(F.RED,...SIDES.map(s=>turnedY([[0,.05],[.012,.046],[.012,0]],14).turned(0,s>0?0:PI).moved(1.5,s*.088,-.15)))
  m.put(F.STEEL,hose([[3.1,-.07,-.55],[3.1,-.17,-.58],[3.1,-.17,-.85]],.01,6))
  return m
}
function ties(){
  const m=model()
  for(const [a,b] of [[[3.3,2.18,.1],[3.7,.02,.5]],[[-3.3,2.18,.1],[-3.7,.02,.5]],[[0,1.2,3.7],[0,.02,4.6]]]){
    const mid=a.map((x,i)=>(x+b[i])/2)
    m.put(F.ROPE,hose([a,[mid[0],mid[1]-.07,mid[2]],b],.013,6),hose([[b[0]-.05,.14,b[2]-.02],[b[0]+.04,.2,b[2]-.04],[b[0]+.02,.1,b[2]]],.016,6))
    m.put(F.STEEL,hose(steps(0,TAU,10).map(t=>[b[0]+.05*cos(t),.045+.05*sin(t),b[2]]),.011,6)).put(F.CONCRETE,turnedY([[0,.2],[.02,.19],[.02,0]],14).moved(b[0],0,b[2]))
  }
  for(const s of SIDES)for(const d of SIDES)m.put(F.YELLOW,face([[s*1.12-.16,0,.35+d*.2],[s*1.12+.16,0,.35+d*.2],[s*1.12+.16,.13,.35+d*.3],[s*1.12-.16,.13,.35+d*.3]],[0,.5,-d]),box(s*1.12-.16,s*1.12+.16,0,.13,Math.min(.35+d*.3,.35+d*.38),Math.max(.35+d*.3,.35+d*.38)))
  return m
}

export function* kite(){
  yield {name:'kiteBody+',model:body(true),shade:{reach:.35}}
  yield {name:'kiteGlass+',model:glass(true),shade:false}
  for(const fine of [true,false]){
    const plus=fine?'+':''
    yield {name:'kiteStripe'+plus,model:stripe(fine),shade:false}
    yield {name:'kiteGear'+plus,model:gear(fine),shade:{reach:.25}}
    yield {name:'kiteProp'+plus,model:propeller(fine),shade:{reach:.15}}
    yield {name:'kiteStrut'+plus,model:strut(fine),shade:false}
    yield {name:'kiteWing'+plus,model:kiteWing(fine),shade:false}
  }
  yield {name:'kiteTies',model:ties(),shade:false}
}
