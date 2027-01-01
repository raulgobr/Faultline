import {FINISH as F} from '../../src/game/finishes.js'
import {Work,add,polar,span,TAU} from './power-work.mjs'
import {boltRow,cupboard,dial} from './power-yard.mjs'

// What stands in the yards of the station and in its halls: casks, cameras, sirens,
// the turbine, the consoles of the control room, a cooling tower for the visitors.

// The sign for radiation, on a plate that looks along `t`.
function trefoil(w,at,t,r){
  const o=polar(t,1),x=polar(t+TAU/4,1),q=(a,d,h)=>add(add(add(at,x,Math.sin(a)*d),[0,1,0],Math.cos(a)*d),o,h)
  const disc=(f,d,h,n)=>w.face(f,span(0,TAU,n).slice(0,n).map(a=>q(a,d,h)),o)
  w.face(F.YELLOW,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(add(add(at,x,i*r*1.25),[0,1,0],j*r*1.25),o,.004)),o)
  disc(F.BLACK,r*.2,.009,12)
  for(let i=0;i<3;i++){
    const m=i*TAU/3+TAU/6,arc=span(m-TAU/12,m+TAU/12,5)
    w.face(F.BLACK,[...arc.map(a=>q(a,r,.009)),...arc.slice().reverse().map(a=>q(a,r*.32,.009))].filter((_,k)=>k<12),o)
  }
}
// A cask with old fuel: a drum of concrete with air inlets, on its pad. The middle is 0.
export function cask(close){
  const w=new Work(),n=close?44:20,H=2.85
  w.turn(F.CONCRETE,[[0,-H],[1.62,-H],[1.62,-H+.24],[1.56,-H+.3],[1.56,-H+.8],[1.56,-H+1.1],[1.56,H-1.5],[1.56,H-1.2],[1.56,H-.62],[1.48,H-.5],[1.48,H-.42]],{n})
  w.turn(F.STEEL,[[1.2,H-.44],[1.5,H-.44],[1.5,H-.2],[1.42,H-.12],[0,H-.08]],{n})
  for(let i=0;i<4;i++){
    const t=i*TAU/4+TAU/8,o=polar(t,1),up=[0,1,0],x=polar(t+TAU/4,1)
    for(const [y,high,wide] of [[-H+.36,.5,.9],[H-.94,.26,.8]]){
      const c=polar(t,1.52,y)
      w.box(F.GAP,c,[wide,high,.12],{x,y:up,z:o});w.box(F.DARK_STEEL,add(c,[0,high/2+.03,0]),[wide+.14,.06,.2],{x,y:up,z:o})
      if(close)for(let k=0;k<9;k++)w.box(F.GALVANISED,add(add(c,x,(k-4)*wide/9),o,.07),[.02,high,.02],{x,y:up,z:o})
    }
    // Trunnions to lift it by.
    const p=polar(t-TAU/8,1.5,H-1.5)
    w.turn(F.STEEL,[[.2,0],[.2,.06],[.13,.06],[.13,.12],[.17,.12],[.17,.16],[0,.16]],{at:p,axis:polar(t-TAU/8,1),n:close?16:8})
  }
  if(close){
    w.bolts(F.DARK_STEEL,[0,H-.12,0],[0,1,0],1.3,20,.05,{h:.08})
    for(let i=0;i<2;i++)trefoil(w,polar(i*Math.PI,1.565,.55),i*Math.PI,.22)
    for(const y of [-1.2,0,1.2])w.turn(F.CONCRETE,[[1.56,y-.02],[1.575,y-.01],[1.575,y+.01],[1.56,y+.02]],{n})
    w.box(F.WHITE,polar(Math.PI/2,1.57,.5),[.02,.34,.5]);w.box(F.BLACK,polar(Math.PI/2,1.584,.56),[.004,.09,.36]);w.box(F.BLACK,polar(Math.PI/2,1.584,.42),[.004,.05,.28])
  }else for(let i=0;i<2;i++)w.box(F.YELLOW,polar(i*Math.PI,1.56,.55),[.5,.5,.03])
  return w.parts()
}
// A camera on a bracket that looks along +z.
export function camera(close){
  const w=new Work()
  w.box(F.WHITE,[0,0,.2],[.2,.2,.52]);w.box(F.WHITE,[0,.12,.24],[.26,.03,.66])
  w.turn(F.GLOSS_BLACK,[[.085,0],[.085,.02],[0,.02]],{at:[0,0,.46],axis:[0,0,1],n:close?16:8})
  w.tube(F.GALVANISED,[0,-.1,.1],[0,-.28,-.06],.035,{n:close?8:5})
  if(close){
    w.turn(F.CHROME,[[.06,.02],[.06,.03],[.045,.022]],{at:[0,0,.46],axis:[0,0,1],n:16});w.box(F.RED_LENS,[.07,-.07,.462],[.02,.02,.01])
    w.pipe(F.RUBBER,[[0,-.02,-.06],[0,-.04,-.14],[0,-.2,-.16]],.012,{n:5});for(const s of [-1,1])w.bolt(F.GALVANISED,[s*.07,.07,-.062],[0,0,-1],.012)
  }
  return w.parts()
}
// Four horns around a drum, on the head of a mast.
export function horns(close){
  const w=new Work(),n=close?22:10
  w.turn(F.TINT,[[0,-.5],[.3,-.5],[.3,.5],[.42,.56],[.42,.62],[0,.8]],{n})
  for(let i=0;i<4;i++){
    const t=i*TAU/4+.4,o=polar(t,1)
    w.turn(F.TINT,[[.12,.24],[.16,.5],[.3,.8],[.52,1.06],[.56,1.06],[.56,1.1],[.5,1.1],[.28,.8]],{at:[0,.05,0],axis:o,n,smooth:false})
    w.turn(F.GAP,[[.29,.82],[0,.7]],{at:[0,.05,0],axis:o,n})
    if(close)w.turn(F.DARK_STEEL,[[.08,.7],[.08,.95],[0,1]],{at:[0,.05,0],axis:o,n:10})
  }
  w.box(F.RED_LENS,[0,.88,0],[.16,.2,.16]);w.tube(F.GALVANISED,[0,-.5,0],[0,-1.05,0],.1,{n:8})
  return w.parts()
}
// A cooling tower as high as a man.
export function tower(){
  const w=new Work(),profile=span(0,1,10).map(t=>[.38+.24*Math.pow(1-t,1.7)+(t>.8?(t-.8)*.22:0),.18+t*1.6])
  w.turn(F.WHITE,profile,{n:24,smooth:true})
  w.turn(F.GREY,profile.map(([r,y])=>[r-.03,y]).reverse(),{n:24,smooth:true})
  for(let i=0;i<14;i++){const t=i/14*TAU;for(const s of [-1,1])w.tube(F.WHITE,polar(t,.61,.2),polar(t+s*TAU/28,.61,0),.014,{n:4})}
  w.turn(F.BLUE,[[.62,.012],[0,.012]],{n:20})
  return w.parts()
}
// The turbine: a slim casing for the hot steam, two wide ones, the generator and its
// exciter in one line along x, with the pipes of the steam over it. The floor is 0.
export function turbine(close){
  const w=new Work(),n=close?34:16,axis=[1,0,0],y=1.42
  w.box(F.CONCRETE,[0,.22,0],[16.8,.44,3.7]);if(close)w.box(F.YELLOW,[0,.445,1.8],[16.8,.012,.09]),w.box(F.YELLOW,[0,.445,-1.8],[16.8,.012,.09])
  const casing=(x0,x1,r,f=F.TINT)=>{
    const m=(x1-x0)/2,c=(x0+x1)/2
    w.turn(f,[[.34,-m],[r*.72,-m],[r*.96,-m*.72],[r*.985,-m*.56],[r,-m*.4],[r,-m*.2],[r,0],[r,m*.2],[r,m*.4],[r*.985,m*.56],[r*.96,m*.72],[r*.72,m],[.34,m]],{at:[c,y,0],axis,n})
    // The two halves meet in a flange with bolts.
    for(const s of [-1,1]){
      w.box(F.TINT,[c,y,s*(r+.06)],[(x1-x0)*.78,.2,.3])
      if(close)boltRow(w,F.DARK_STEEL,[c-m*.72,y+.1,s*(r+.1)],[c+m*.72,y+.1,s*(r+.1)],[0,1,0],.26,.05,.09)
    }
    for(const u of close?[-.4,0,.4]:[0])w.turn(F.TINT,[[r,-.05],[r+.06,-.05],[r+.06,.05],[r,.05]],{at:[c+u*m,y,0],axis,n})
    for(const s of [-1,1])w.box(F.DARK_STEEL,[c+s*m*.78,.75,0],[.4,.75,r*1.7])
  }
  casing(-8,-5.6,.86);casing(-5,-1.7,1.36);casing(-1.2,2.1,1.36)
  for(const x of [-5.3,-1.45,2.5,6.4]){w.box(F.STEEL,[x,1.1,0],[.5,1.4,1.1]);w.turn(F.STEEL,[[.42,-.26],[.5,-.26],[.5,.26],[.42,.26]],{at:[x,y,0],axis,n:close?20:10})}
  w.tube(F.CHROME,[-8.2,y,0],[7.4,y,0],.2,{n:close?14:8,caps:'ab'})
  // The generator: a smooth drum with ribs and coolers in another colour.
  w.turn(F.BLUE,[[.3,-1.75],[1.12,-1.75],[1.2,-1.6],[1.2,1.6],[1.12,1.75],[.3,1.75]],{at:[4.5,y,0],axis,n})
  for(const u of close?[-1.2,-.4,.4,1.2]:[-.8,.8])w.turn(F.BLUE,[[1.2,-.04],[1.28,-.04],[1.28,.04],[1.2,.04]],{at:[4.5+u,y,0],axis,n})
  w.box(F.BLUE,[4.5,2.72,0],[2.6,.26,1]);w.box(F.DARK_STEEL,[4.5,.7,0],[3.2,.6,2.1])
  w.turn(F.BLUE,[[0,-.5],[.62,-.5],[.62,.4],[.5,.5],[0,.5]],{at:[7.3,y,0],axis,n});w.box(F.DARK_STEEL,[7.3,.65,0],[1,.5,1])
  // Steam over the top from casing to casing, and in at the front.
  for(const s of [-1,1]){
    w.pipe(F.ALUMINIUM,[[-6.4,2.1,s*.5],[-6.4,3.2,s*.72],[-3.35,3.2,s*.72],[-3.35,2.6,s*.6]],.27,{n:close?14:8,bend:.5})
    w.pipe(F.ALUMINIUM,[[-3.2,3.2,s*.72],[.45,3.2,s*.72],[.45,2.6,s*.6]],.27,{n:close?14:8,bend:.5})
    w.pipe(F.ALUMINIUM,[[-7.4,2,s*.36],[-7.4,2.5,s*1],[-7.4,2.5,s*1.72],[-7.4,.44,s*1.72]],.2,{n:close?12:7,bend:.4})
  }
  if(close){
    for(const s of [-1,1])for(const x of [-6.8,-3.4,.4,4.5]){w.box(F.GREY,[x,1.1,s*1.72],[.5,.9,.24]);dial(w,[x-.12,1.3,s*1.84],[0,0,s],.08);dial(w,[x+.12,1.3,s*1.84],[0,0,s],.08);w.box(F.LAMP,[x,1.02,s*1.845],[.05,.05,.01])}
    for(const s of [-1,1])w.pipe(F.COPPER,[[-8,.6,s*1.5],[2.4,.6,s*1.5],[2.4,1,s*1.1],[6.8,1,s*1.1]],.035,{n:6});w.wheel(F.RED,[-7.4,2.5,1.98],[0,0,1],.2)
  }
  cupboard(w,F.GREY,[7.9,1.25,1.3],[.7,1.6,.5],close)
  return w.parts()
}
// A console of the control room: a slope with keys and lamps, and screens above it.
// Whoever sits at it looks along -z.
export function desk(close){
  const w=new Work()
  w.box(F.TINT,[0,.36,-.1],[2.56,.72,.9]);w.box(F.GREY,[0,.75,.1],[2.6,.05,1.24])
  w.plate(F.GREY,[[-1.28,.79,.05],[1.28,.79,.05],[1.28,1.08,-.42],[-1.28,1.08,-.42]],.04)
  w.box(F.TINT,[0,.98,-.52],[2.56,.42,.2])
  for(let i=0;i<3;i++){
    const x=(i-1)*.82
    w.box(F.GLOSS_BLACK,[x,1.46,-.5],[.76,.5,.05]);w.box(F.SCREEN,[x,1.46,-.472],[.71,.45,.006]);w.box(F.DARK_STEEL,[x,1.2,-.54],[.1,.2,.05])
    // Lines and bars that shine on the screens.
    if(close)for(let k=0;k<6;k++)w.box([F.LAMP,F.GREEN,F.LAMP,F.AMBER_LENS,F.LAMP,F.BLUE][k],[x-.28+k*.09+(i*.02),1.36+.05*((k*5+i*3)%4),-.467],[.035,.08+.06*((k*3+i)%4),.004])
    else w.box(F.LAMP,[x,1.42,-.467],[.5,.05,.004])
  }
  const slope=(x,t)=>[x,.815+.29*t,.05-.47*t]
  for(let i=0;i<(close?26:8);i++)for(let k=0;k<(close?4:2);k++){
    const p=slope(-1.18+2.36*(i+.5)/(close?26:8),.14+.74*(k+.5)/(close?4:2)),q=(i*7+k*11)%9
    w.box(q===0?F.LAMP:q===1?F.RED:q===2?F.GREEN:q===3?F.YELLOW:F.WHITE,p,close?[.045,.03,.045]:[.12,.02,.07])
  }
  if(close){
    w.box(F.GLOSS_BLACK,[-.4,.79,.42],[.46,.02,.17]);for(let i=0;i<12;i++)for(let k=0;k<4;k++)w.box(F.GREY,[-.6+i*.036,.804,.36+k*.036],[.028,.012,.028])
    w.box(F.WHITE,[.35,.777,.45],[.21,.004,.3]);w.box(F.WHITE,[.6,.779,.42],[.21,.004,.3]);w.box(F.RED,[1.08,.82,.46],[.09,.09,.2]);w.turn(F.WHITE,[[.035,0],[.04,.09],[.034,.09],[.03,.01],[0,.01]],{at:[.86,.775,.5],n:12})
    for(let i=0;i<5;i++)w.turn(F.BLACK,[[.03,0],[.026,.05],[0,.05]],{at:slope(-1+i*.5,.96),n:10})
  }
  return w.parts()
}
// A cabinet as high as the door: dials, recorders, switches, and rows of small lamps.
export function panel(close){
  const w=new Work(),z=.26
  w.box(F.TINT,[0,1.25,0],[2.36,2.42,.5]);w.box(F.DARK_STEEL,[0,.05,0],[2.4,.1,.54])
  for(const x of [-.79,0,.79])w.box(F.GAP,[x+.395,1.3,z-.005],[.014,2.3,.012])
  for(let c=0;c<3;c++){
    const x=(c-1)*.79
    for(let i=0;i<(close?3:1);i++)for(let k=0;k<(close?2:1);k++)if(close)dial(w,[x-.22+i*.22,1.95-k*.24,z],[0,0,1],.085)
    else w.box(F.WHITE,[x,1.85,z],[.6,.3,.01])
    w.box(F.GLOSS_BLACK,[x,1.38,z],[.62,.24,.02]);w.box(F.LAMP,[x-.1,1.38,z+.012],[.3,.02,.006]);w.box(F.GREEN,[x+.1,1.43,z+.012],[.34,.015,.006])
    for(let i=0;i<(close?9:4);i++)for(let k=0;k<(close?3:1);k++){const q=(i*5+k*3+c)%7;w.box(q===0?F.LAMP:q===1?F.RED_LENS:q===2?F.AMBER_LENS:F.GREEN,[x-.28+.56*i/(close?8:3),1.14-k*.07,z+.006],[.034,.034,.012])}
    for(let i=0;i<(close?5:2);i++){
      const p=[x-.24+.48*i/(close?4:1),.82,z]
      if(close){w.turn(F.BLACK,[[.045,0],[.045,.02],[.022,.03],[.018,.07],[0,.07]],{at:p,axis:[0,0,1],n:12});w.box(F.WHITE,add(p,[0,.075,.002]),[.08,.02,.004])}else w.box(F.BLACK,p,[.08,.08,.05])
    }
    if(close){w.box(F.YELLOW,[x,2.32,z+.004],[.5,.06,.008]);w.box(F.BLACK,[x,2.32,z+.009],[.4,.022,.004]);for(let k=0;k<6;k++)w.box(F.GAP,[x,.3+k*.045,z],[.56,.016,.01])}
  }
  return w.parts()
}
// The station as a diagram, nine metres wide: both reactors, their pipes, turbines, the
// grid, and lamps for every pump. Middle at 0, it looks along +z.
export function mimic(close){
  const w=new Work(),z=.05,line=(f,points,r=.035)=>points.forEach((b,i)=>{if(i){const a=points[i-1];w.box(f,[(a[0]+b[0])/2,(a[1]+b[1])/2,z+.02],[Math.abs(a[0]-b[0])+r*2,Math.abs(a[1]-b[1])+r*2,.014])}})
  w.box(F.CREAM,[0,0,-.02],[9.5,2.9,.12]);for(const s of [-1,1]){w.box(F.DARK_STEEL,[0,s*1.47,0],[9.6,.06,.2]);w.box(F.DARK_STEEL,[s*4.77,0,0],[.06,3,.2])}
  if(close)for(let i=1;i<8;i++)w.box(F.GAP,[-4.75+i*1.1875,0,.041],[.008,2.88,.004])
  const lampAt=(x,y,k,r=.05)=>w.turn([F.LAMP,F.RED_LENS,F.AMBER_LENS][k%3],[[r,0],[r*.8,.03],[0,.035]],{at:[x,y,z],axis:[0,0,1],n:close?12:6})
  for(const s of [-1,1]){
    const x=s*3.35
    // The dome with the vessel and two generators, hot red, cold blue.
    w.face(F.GREY,[...span(-Math.PI/2,Math.PI/2,16).map(a=>[x+Math.sin(a)*.95,.25+Math.cos(a)*.95,z]).reverse(),[x-.95,-1.05,z],[x+.95,-1.05,z]],[0,0,1])
    w.face(F.WHITE,[...span(-Math.PI/2,Math.PI/2,16).map(a=>[x+Math.sin(a)*.87,.25+Math.cos(a)*.87,z+.004]).reverse(),[x-.87,-.97,z+.004],[x+.87,-.97,z+.004]],[0,0,1])
    w.box(F.ORANGE,[x,-.45,z+.02],[.4,.8,.03]);if(close)for(let i=0;i<5;i++)w.box(F.LAMP,[x-.14+i*.07,-.42,z+.04],[.02,.56,.008])
    for(const k of [-1,1]){w.box(F.BLUE,[x+k*.58,.15,z+.02],[.24,.9,.03]);line(F.RED,[[x+k*.2,-.3],[x+k*.58,-.3]]);line(F.BLUE,[[x+k*.2,-.7],[x+k*.58,-.7],[x+k*.58,-.3]]);lampAt(x+k*.4,-.7,0)}
    line(F.RED,[[x-.58,.6],[x-.58,.8],[x+.58,.8],[x+.58,.6]]);line(F.RED,[[x,.8],[x,1.32],[s*1.75,1.32],[s*1.75,.75]]);line(F.BLUE,[[s*1.75,.1],[s*1.75,-1.25],[x,-1.25],[x,-.97]])
    for(let i=0;i<3;i++)w.face(F.GREEN,[[s*(1.95-.02)-s*i*.42,.62,z+.03],[s*1.6-s*i*.42,.78,z+.03],[s*1.6-s*i*.42,.1,z+.03],[s*(1.95-.02)-s*i*.42,.26,z+.03]].slice(0)[s>0?'slice':'reverse'](),[0,0,1])
    for(let i=0;i<4;i++){lampAt(x-.6+i*.4,-1.15,i===2?2:0);lampAt(s*1.2,-.2-i*.25,i%2?0:1)}
    line(F.BLACK,[[s*.55,.44],[s*.25,.44],[s*.25,-.2],[0,-.2]],.02)
  }
  line(F.BLACK,[[-.9,-.2],[.9,-.2]],.03);for(let i=0;i<4;i++){line(F.BLACK,[[-.75+i*.5,-.2],[-.75+i*.5,-1.1]],.018);lampAt(-.75+i*.5,-.62,0,.06)}
  w.box(F.GLOSS_BLACK,[0,1.1,z+.02],[1.5,.4,.04]);for(let i=0;i<4;i++)w.box(F.RED_LENS,[-.45+i*.3,1.1,z+.045],[.16,.26,.008])
  return w.parts()
}
