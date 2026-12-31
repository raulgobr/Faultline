import {F,TAU,at,ball,both,bulb,bulbs,bx,cloth,each,egg,gather,kit,panel,pipe,rod,spin,sheet,steps,nut,course} from './pier-tools.mjs'
import {TUB,WHEEL} from '../../src/game/areas/pier-shapes.js'

// The big wheel: a gondola as whoever boards it sees it, and a tenth of the wheel
// with its lattice, joints and bolts. The wheel turns about X, angle 0 is at the top.
const {floor:Y,radius:R}=TUB,{radius:OUT,inner:IN,half:HALF,count:COUNT}=WHEEL
const round=(r,y,n=40)=>kit.arc(r,0,TAU,n).slice(0,-1).map(([x,z])=>[x,y,z])
const hoop=(f,r,y,w,n=40,m=6)=>pipe(f,round(r,y,n),w,m,{closed:true})

// ---- The gondola. Its pivot is the origin.
export function tub(){
  const s=[],top=Y+.95
  // The bowl in pressed gores with a painted belt and a rolled rim.
  const wall=(r,out)=>[[r*.66,Y-.02],[r*.74,Y],[r*.9,Y+.1],[r*.985,Y+.26],[r+(out?.012:0),Y+.42],[r,Y+.7],[r,top]]
  s.push(...spin(F.TINT,wall(R,1),36,[0,0,0]),...spin(F.TINT,[[0,Y-.03],[R*.66,Y-.03],[R*.66,Y-.02]],32),
    ...spin(F.CREAM,[[R-.05,Y+.32],[R-.045,Y+.6],[R-.05,top]],40,[0,0,0],{inward:true}))
  s.push(...each(16,i=>{const a=(i+.5)/16*TAU;return pipe(F.TINT,[[.7,Y+.0],[.9,Y+.1],[.99,Y+.26],[1.012,Y+.42]].map(([k,y])=>[Math.sin(a)*R*k,y,Math.cos(a)*R*k]),.016,5)}))
  s.push(...spin(F.CREAM,[[R+.008,Y+.5],[R+.02,Y+.51],[R+.02,Y+.8],[R+.008,Y+.81]],36),...hoop(F.CHROME,R+.02,Y+.5,.012,30,4),...hoop(F.CHROME,R+.02,Y+.81,.012,30,4))
  // Suns on the belt, between them small studs.
  s.push(...each(12,i=>{const a=(i+.5)/12*TAU,o=[Math.sin(a),0,Math.cos(a)];return [...kit.place([[F.TINT,kit.plate(Array.from({length:16},(_,k)=>{const b=k/16*TAU,q=k%2?.055:.1;return [Math.cos(b)*q,Math.sin(b)*q]}),{z1:.012,bevel:.003})],[F.YELLOW,kit.dome(.04,.022,8,2,.01)]],{at:[o[0]*(R+.018),Y+.655,o[2]*(R+.018)],out:o}),
    ...nut({r:.012,at:[Math.sin(a+TAU/24)*(R+.02),Y+.655,Math.cos(a+TAU/24)*(R+.02)],out:[Math.sin(a+TAU/24),0,Math.cos(a+TAU/24)]})]}))
  s.push(...door())
  // Inside: a round bench in red leather with a back rest, the wheel that turns the tub.
  s.push(...spin(F.WOOD,[[.56,Y+.42],[.56,Y+.36],[R-.06,Y+.36]],32,[0,0,0],{inward:true}),...spin(F.CREAM,[[.56,Y+.36],[.54,Y+.1]],32,[0,0,0],{inward:true}),
    ...each(10,i=>{const a=(i+.75)/11*TAU,b=(i+1.75)/11*TAU,f=(u,v)=>{const w=a+.012+(b-a-.024)*u,p=[[.58,.40],[.555,.44],[.58,.475],[.75,.485],[.93,.475],[1.01,.46]],[r,y]=course(p,v),puff=.012*Math.sin(u*Math.PI);return [Math.sin(w)*r,Y+y+puff,Math.cos(w)*r]}
      const g=(u,v)=>{const w=a+.012+(b-a-.024)*u,r=R-.05-.075*Math.sin(Math.PI*Math.min(1,v*1.1+.05))**.6-.01*Math.sin(u*Math.PI);return [Math.sin(w)*r,Y+.5+v*.37,Math.cos(w)*r]}
      return [[F.RED,sheet(steps(0,1,4),steps(0,1,5),f,{up:true})],[F.RED,sheet(steps(0,1,4),steps(0,1,4),g,{flip:true})],
        ...each(2,k=>{const w=a+(b-a)*(k+.5)/2,r=R-.135;return kit.place([[F.BRASS,kit.dome(.012,.008,6,2)]],{at:[Math.sin(w)*r,Y+.68,Math.cos(w)*r],out:[-Math.sin(w),0,-Math.cos(w)]})})]}))
  s.push(...spin(F.ALUMINIUM,[[R-.1,Y+.03],[0,Y+.03]],32),...each(4,i=>spin(F.STEEL,[[.2+i*.12,Y+.031],[.205+i*.12,Y+.036],[.21+i*.12,Y+.031]],20)))
  s.push(...hoop(F.CHROME,.3,Y+.8,.017,28,7),...each(4,i=>rod(F.CHROME,[0,Y+.79,0],[Math.sin(i*TAU/4)*.3,Y+.8,Math.cos(i*TAU/4)*.3],.011,6)),...spin(F.CHROME,[[.09,Y+.03],[.06,Y+.08],[.045,Y+.1],[.045,Y+.76],[.075,Y+.79],[.05,Y+.83],[0,Y+.84]],16))
  // The canopy: twelve gores in two colours, dished like an umbrella.
  const roof=(u,v)=>{const a=u*TAU,r=.1+1.34*v,k=Math.abs(Math.sin(u*Math.PI*12)),y=-.03-.5*Math.max(0,v)**1.55-.028*k*Math.sin(v*Math.PI*.9);return [Math.sin(a)*r,y,Math.cos(a)*r]}
  s.push(...cloth(12,[F.TINT,F.CREAM],roof,{across:4,down:5,flip:false,thick:.012}))
  s.push(...each(12,i=>{const f=(u,v)=>{const a=(i+u)/12*TAU,c=Math.sin(u*Math.PI),r=1.44+.012*v;return [Math.sin(a)*r,-.53-v*(.07+.11*c),Math.cos(a)*r]};return cloth(1,[i%2?F.CREAM:F.TINT],f,{across:6,down:1,flip:true})}))
  return gather(s)
}
// The door with its gap, two hinges, a sprung latch and the number of the tub.
function door(){
  const s=[],turn=Math.PI/2,arc=.46,on=(a,y,r)=>[Math.sin(a)*r,y,Math.cos(a)*r]
  for(const k of [-1,1])s.push(...pipe(F.GAP,[Y+.2,Y+.42,Y+.7,Y+.95].map((y,i)=>on(turn+k*arc,y,[R*.955,R+.012,R+.004,R+.002][i])),.011,4))
  s.push(...pipe(F.GAP,Array.from({length:11},(_,i)=>on(turn-arc+i*arc/5,Y+.2,R*.955)),.01,4))
  for(const y of [Y+.44,Y+.86])s.push(...kit.place(kit.hinge({kind:'heavy',h:.09,leaf:.2,finish:F.CHROME}),{at:on(turn-arc+.0,y,R+.018),out:[Math.sin(turn-arc),0,Math.cos(turn-arc)]}))
  s.push(...kit.place([...bx(F.CHROME,.16,.07,.03,0,0,.015,{bevel:.008}),...kit.grabHandle({w:.13,r:.009,stand:.045,at:[0,0,.03],finish:F.CHROME}),...bx(F.RED,.05,.05,.03,.12,0,.02)],{at:on(turn+arc-.06,Y+.87,R+.004),out:on(turn+arc-.06,0,1)}))
  s.push(...kit.place([...panel(F.WHITE,.24,.2,0,.012,.03),[F.RED,kit.border(kit.rect(.24,.2,.03),kit.rect(.215,.175,.022),{z0:.012,z1:.016,bevel:.001})]],{at:on(turn,Y+.655,R+.034),out:[1,0,0]}))
  return s
}
export function tubTrim(){
  const s=[],top=Y+.95
  // Six posts with collars, a grab rail on stanchions, the king post.
  for(let i=0;i<6;i++){
    const a=i/6*TAU,x=Math.sin(a),z=Math.cos(a),p=[[R-.02,top-.02],[R+.005,top+.25],[R+.06,-1.0],[1.36,-.56]].map(([r,y])=>[x*r,y,z*r])
    s.push(...pipe(F.TINT,kit.curve(p,3),.026,6),...spin(F.CHROME,[[.05,0],[.045,.03],[.03,.05]],12,[x*(R-.02),top,z*(R-.02)]),...spin(F.CHROME,[[.036,0],[.036,.03]],12,[x*(R+.035),-1.16,z*(R+.035)]))
    s.push(...rod(F.CHROME,[x*1.34,-.55,z*1.34],[0,-.12,0],.014,6))
  }
  s.push(...hoop(F.TINT,R-.02,top+.0,.036,36,6),...hoop(F.CHROME,R-.01,top+.2,.017,36,5),...hoop(F.TINT,1.4,-.555,.022,36,5))
  s.push(...each(12,i=>{const a=(i+.5)/12*TAU;return rod(F.CHROME,[Math.sin(a)*(R-.02),top,Math.cos(a)*(R-.02)],[Math.sin(a)*(R-.01),top+.2,Math.cos(a)*(R-.01)],.008,5)}))
  s.push(...spin(F.TINT,[[.055,Y+.84],[.055,-.4],[.11,-.3],[.12,-.12],[.05,-.02]],14))
  // A hanger of two plates round the axle of the wheel, with its nuts.
  for(const x of [-.17,.17])s.push(...bx(F.TINT,.035,.42,.2,x,-.08,0,{bevel:.012}),...nut({r:.045,at:[x*1.12,0,0],out:[Math.sign(x),0,0]}))
  s.push(...rod(F.DARK_STEEL,[-.34,0,0],[.34,0,0],.05,12),...spin(F.TINT,[[.1,-.02],[.13,.0],[.1,.05]],14))
  // Lights along the edge of the roof, one below every rib.
  s.push(...bulbs(12,.034,i=>{const a=(i+.5)/12*TAU;return [Math.sin(a)*1.445,-.555,Math.cos(a)*1.445]},i=>[Math.sin((i+.5)/12*TAU),-.35,Math.cos((i+.5)/12*TAU)]))
  return gather(s)
}

// ---- A tenth of the wheel around angle 0, with an arm in its middle.
const P=(a,r,x)=>[x,Math.cos(a)*r,Math.sin(a)*r]
const STEP=TAU/COUNT,BAYS=8
function gusset(a,r,x,size,out,bolts=3){
  const outline=[[-size,-.1],[size,-.1],[size*.55,size*.72],[-size*.55,size*.72]]
  const plate=[[F.TINT,kit.plate(outline,{z0:-.012,z1:.012,bevel:.004,back:true})],...each(bolts,i=>nut({r:.019,washer:true,at:[(i%3-1)*size*.52*(i>2?.62:1),i>2?size*.46:.02,.012]}))]
  return kit.place(plate,{at:P(a,r,x),out:[out,0,0],up:[0,-Math.cos(a),-Math.sin(a)]})
}
export function bay(){
  const s=[],from=-STEP,to=STEP,step=(to-from)/BAYS
  for(const side of [-1,1]){
    const x=side*HALF,arcOf=(r,n)=>Array.from({length:n+1},(_,i)=>P(from+(to-from)*i/n,r,x))
    s.push(...pipe(F.TINT,arcOf(OUT,12),.14,10,{caps:false}),...pipe(F.TINT,arcOf(IN,10),.1,8,{caps:false}))
    // Flanged joints where the segments of the rim meet, with a ring of bolts.
    for(const r of [OUT,IN]){
      const w=r===OUT?.23:.17,a=-STEP*.5
      s.push(...kit.place([[F.TINT,kit.disc(w,-.035,.035,18,.008)],...kit.ring(nut({r:.026,at:[w*.8,0,.035]}),6)],{at:P(a,r,x),out:[0,-Math.sin(a),Math.cos(a)]}))
    }
    for(let i=0;i<BAYS;i++){
      const a=from+i*step,b=a+step,[p,q]=i%2?[P(a,OUT,x),P(b,IN,x)]:[P(a,IN,x),P(b,OUT,x)]
      s.push(...rod(F.TINT,p,q,.05,6),...rod(F.TINT,P(b,IN,x),P(b,OUT,x),.034,5),...gusset(b,i%2?IN+.02:OUT-.02,x+side*.02,.26,side))
    }
    // The lead of the bulbs runs in clips along the outer edge.
    s.push(...pipe(F.RUBBER,arcOf(OUT,12).map(([px,y,z])=>[px+side*.165,y,z]),.014,4,{caps:false}),...each(6,i=>{const a=from+(i+.5)/6*(to-from);return kit.place([[F.BRASS,kit.disc(.055,0,.05,7,0)]],{at:P(a,OUT-.1,x+side*.12),out:[side,0,0]})}))
  }
  // Struts from side to side: the ones that a gondola hangs from have bearings.
  for(const a of [-STEP*.5,STEP*.5]){
    s.push(...rod(F.TINT,P(a,IN,-HALF),P(a,IN,HALF),.06,8),...rod(F.STEEL,P(a-.02,OUT,-HALF),P(a+.02,IN,HALF),.02,5),...rod(F.STEEL,P(a-.02,OUT,HALF),P(a+.02,IN,-HALF),.02,5))
  }
  for(const a of [0,STEP]){
    s.push(...rod(F.TINT,P(a,OUT,-HALF),P(a,OUT,HALF),.085,12),...rod(F.TINT,P(a,IN,-HALF),P(a,IN,HALF),.065,8))
    for(const x of [-1,1]){
      s.push(...kit.place([[F.TINT,kit.disc(.24,-.03,.03,14,.006)],...kit.ring(nut({r:.03,at:[.18,0,.03]}),6)],{at:P(a,OUT,x*(HALF-.18)),out:[-x,0,0]}),
        ...kit.place([[F.RED,kit.disc(.17,0,.16,18,.02)],[F.CHROME,kit.dome(.06,.03,10,3,.16)]],{at:P(a,OUT,x*.3),out:[-x,0,0]}),...rod(F.TINT,P(a,OUT,x*1.0),P(a,IN,x*HALF),.04,7))
    }
  }
  s.push(...arm(0),...stay(STEP))
  return gather(s)
}
// A lattice arm from the hub to the rim, on both sides, painted in rungs.
function arm(a){
  const s=[],x=(t,k)=>k*(HALF+.75-.75*t),n=9
  for(const k of [-1,1]){
    const rail=(side,t)=>P(a+side*(.09-.052*t),1.45+(IN-1.45)*t,x(t,k))
    for(const side of [-1,1])s.push(...rod(F.TINT,rail(side,0),rail(side,1),.08,9),...kit.place([[F.TINT,kit.disc(.15,-.03,.03,14)],...kit.ring(nut({r:.016,at:[.115,0,.03]}),6)],{at:rail(side,.5),out:[0,Math.cos(a),Math.sin(a)]}))
    for(let i=0;i<n;i++)s.push(...rod(F.TINT,rail(-1,(i+.1)/n),rail(1,(i+.1)/n),.036,5),...rod(F.TINT,rail(i%2?1:-1,(i+.12)/n),rail(i%2?-1:1,(i+1.05)/n),.03,5))
  }
  return s
}
// A pair of wire ropes with a turnbuckle each.
function stay(a){
  const s=[]
  for(const k of [-1,1])for(const o of [-.012,.012]){
    const p=P(a+o*4,1.5,k*(HALF+.75)),q=P(a+o,IN,k*HALF),m=t=>p.map((v,i)=>v+(q[i]-v)*t),dir=kit.minus(q,p)
    s.push(...rod(F.GALVANISED,p,q,.026,6),...rod(F.STEEL,m(.86),m(.89),.05,8),...kit.place([[F.DARK_STEEL,kit.turn([[.03,0],[.062,.02],[.062,.1],[.03,.12]],8)]],{at:m(.9),out:dir}))
  }
  return s
}
export function nave(){
  const s=[],w=HALF+.9
  // Two flanged discs with ribs and a crown of bolts on a drum with a painted star.
  for(const k of [-1,1])s.push(...kit.place([[F.TINT,kit.turn([[1.05,-.55],[1.05,-.5],[1.7,-.34],[1.74,-.3],[1.74,-.02],[1.7,.02],[1.2,.03],[1.15,.08],[.75,.1]],48)],[F.RED,kit.turn([[1.5,.034],[1.44,.045],[1.26,.045],[1.2,.034]],48)],
    ...kit.ring(nut({r:.042,at:[1.6,0,.025]}),24),...kit.ring(nut({r:.05,at:[.92,0,.09]}),12),...kit.ring(bx(F.TINT,.42,.05,.16,1.36,0,-.4),20),[F.YELLOW,kit.plate(Array.from({length:32},(_,i)=>{const a=i/32*TAU,q=i%2?.5:.74;return [Math.cos(a)*q,Math.sin(a)*q]}),{z0:.09,z1:.13,bevel:.01})],
    [F.DARK_STEEL,kit.turn([[.57,.1],[.57,.5],[.55,2.6]],24)],...kit.ring(nut({r:.03,at:[.66,0,.13]}),10)],{at:[k*w,0,0],out:[k,0,0]}))
  s.push(...kit.place([[F.TINT,kit.turn([[1.05,-w+.5],[1.05,w-.5]],40)],...kit.ring([[F.TINT,kit.box(.12,.05,w*1.6,[1.08,0,0],.01)]],12)],{out:[1,0,0]}))
  return gather(s)
}
// All bulbs of a ring, round enough to look at, each in its socket.
export const ringBulbs=n=>gather(each(2,j=>each(n,k=>{
  const x=(j?1:-1),a=k/n*TAU
  return [[F.OWN,kit.place(egg(F.OWN,.24,.24,.24,[0,0,.16],1,8,4),{at:P(a,OUT-.1,x*(HALF+.12)),out:[x,0,0]})[0][1]],...kit.place([[F.BRASS,kit.turn([[.1,0],[.1,.05],[.075,.09]],7)]],{at:P(a,OUT-.1,x*(HALF+.1)),out:[x,0,0]})]
})))
export {ball,both,bulb}
