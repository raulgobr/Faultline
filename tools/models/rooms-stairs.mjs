import {F,TAU} from './rooms-kit.mjs'
import {RISERS,RISE,GOING,FLIGHT} from '../../src/game/stairs.js'

// One flight of the stairs as it is seen from nearby, in place of the forty
// plain parts that stairs.js lists. x runs across, the gap between the flights
// is at +x, z along the way up. A shorter flight squeezes it along z.
export const RUN=(RISERS-1)*GOING,RISING=RISERS*RISE
const RAIL=.95,half=FLIGHT/2,lean=RISE/GOING
const line=z=>z*lean
function steps(m,side){
  for(let n=1;n<=RISERS;n++){
    const y=n*RISE,z=(n-1)*GOING
    m.card(F.OWN,[half,y-RISE,z],[-half,y-RISE,z],[-half,y-.03,z],[half,y-.03,z])
    if(n===RISERS)break
    // Treads with a round nose, two strips against slipping and a metal edge.
    m.board(F.OWN,0,y-.0175,z+GOING/2-.011,FLIGHT-.012,.035,GOING+.022,.007)
    for(const k of [.022,.040])m.box(F.BLACK,0,y+.0004,z+k,FLIGHT-.16,.0012,.0085,'yxX')
    m.box(F.ALUMINIUM,0,y+.0004,z-.006,FLIGHT-.12,.0014,.017,'yxX')
  }
  // The slab below and the strings on both sides, which end on the landings.
  const slab=(over,under,x0,x1,f)=>m.profile(f,[[0,-under],[0,over],[RUN,line(RUN)+over],[RUN,line(RUN)-under]].map(([z,y])=>[z,y]),x0,x1,{closed:true})
  slab(-.02,.15,-half+.01,half-.01,F.WHITE)
  for(const s of [-1,1])slab(RISE+.075,.17,s*half-(s>0?.004:.016),s*half+(s>0?.016:.004),s===side?F.DARK_STEEL:F.WHITE)
}
function railing(m,side){
  const x=side*(half+.03),z0=-.06,z1=RUN,y0=RISE-.035,y1=RISING,at=z=>y0+(y1-y0)*(z-z0)/(z1-z0)
  // A bar on each half of a tread, between a rail above the strings and the grip.
  for(let i=0;i<22;i++){
    const z=(i+.55)*GOING/2,foot=line(z)+RISE+.03
    m.bar(F.DARK_STEEL,.0075,[[x,foot-.03,z],[x,at(z)+RAIL-.05,z]],7,{ends:false})
    if(i%2)m.ball(F.DARK_STEEL,x,(foot+at(z)+RAIL-.05)/2,z,.015,8)
  }
  m.bar(F.DARK_STEEL,.013,[[x,at(z0)+.135,z0],[x,at(z1)+.135,z1]],6,{flat:.6}).bar(F.DARK_STEEL,.017,[[x,at(z0)+RAIL-.045,z0],[x,at(z1)+RAIL-.045,z1]],6,{flat:.5})
  // Posts at both ends with a cap, a foot and its screws.
  for(const z of [z0,z1-.02]){
    const foot=z===z0?0:RISING-.02
    m.board(F.DARK_STEEL,x,(foot+at(z)+RAIL-.03)/2,z,.042,at(z)+RAIL-.03-foot,.042,.004).board(F.DARK_STEEL,x,foot+.006,z,.09,.012,.09,.003)
    for(const a of [-1,1])for(const b of [-1,1])m.drum(F.STEEL,x+a*.032,foot+.012,z+b*.032,.006,.006,6)
  }
  m.bar(F.WOOD,[.022,.027,.027,.027,.027,.022],[[x,at(z0)+RAIL-.10,z0-.075],[x,at(z0)+RAIL-.028,z0-.05],[x,at(z0)+RAIL-.006,z0],[x,at(z1)+RAIL-.006,z1-.02],[x,at(z1)+RAIL-.004,z1+.05],[x,at(z1)+RAIL-.012,z1+.075]],12,{flat:.86})
}
function wallRail(m,side){
  const x=-side*(half-.075),y=z=>line(z)+RISE+.86
  m.bar(F.WOOD,.021,[[-side*(half-.012),y(.02),.02],[x,y(.05),.05],[x,y(RUN-.05),RUN-.05],[-side*(half-.012),y(RUN-.02),RUN-.02]],10)
  for(const t of [.1,.37,.63,.9]){
    const z=t*RUN,w=-side*(half-.002)
    m.bar(F.STEEL,.0065,[[x,y(z)-.02,z],[x,y(z)-.05,z],[w,y(z)-.075,z]],7)
    m.put(w,y(z)-.075,z,[0,0,side*-TAU/4],()=>m.drum(F.STEEL,0,0,0,.03,.006,14))
  }
}
// From afar the plain parts are drawn, so the plain model is a mere ramp of steps.
export const flight=side=>m=>{
  if(!m.fine){for(let n=1;n<RISERS;n++)m.box(F.OWN,0,(n-.5)*RISE,(n-.5)*GOING,FLIGHT,RISE,GOING);return}
  steps(m,side)
  railing(m,side)
  wallRail(m,side)
}

// A hose on its reel in a red cabinet. The wall is z=0, y=0 the middle.
export function hoseCabinet(m){
  const w=.66,h=.72,d=.17
  if(!m.fine){m.box(F.RED,0,0,d/2,w,h,d);return}
  for(const s of [-1,1])m.board(F.RED,s*(w/2-.008),0,d/2,.016,h,d,.002).board(F.RED,0,s*(h/2-.008),d/2,w,.016,d,.002)
  m.box(F.WHITE,0,0,.006,w-.02,h-.02,.008)
  // The frame of its door.
  for(const s of [-1,1])m.board(F.RED,s*(w/2-.03),0,d+.007,.06,h,.014,.003).board(F.RED,0,s*(h/2-.03),d+.007,w-.12,.06,.014,.003)
  m.board(F.WHITE,.0,h/2-.03,d+.0145,.2,.036,.002,.0005).box(F.RED,0,h/2-.03,d+.0158,.15,.012,.0008)
  m.board(F.STEEL,w/2-.03,0,d+.022,.018,.07,.016,.004)
  m.put(0,-.02,0,[TAU/4,0,0],()=>{
    m.lathe(F.RED,0,.02,0,[[0,.0],[.235,0],[.235,.004],[0,.004]],28).lathe(F.RED,0,.115,0,[[0,0],[.10,0],[.12,.006],[.235,.006],[.235,.010],[.12,.010],[.05,.02],[0,.02]],28)
    for(const [r,y] of [[.21,.04],[.21,.078],[.172,.045],[.172,.085]])m.bar(F.BLACK,.0185,Array.from({length:25},(_,i)=>[Math.sin(i/24*TAU)*r,y+.0,Math.cos(i/24*TAU)*r]),7,{ends:false})
    m.drum(F.STEEL,0,.13,0,.02,.02,12)
  })
  m.cord(F.BLACK,.0125,[[.2,-.1,.12],[.25,-.22,.125],[.2,-.3,.12],[.05,-.31,.12],[-.1,-.305,.12]],7,4).put(-.1,-.305,.12,[0,0,TAU/4],()=>m.lathe(F.BRASS,0,0,0,[[.015,0],[.016,.03],[.010,.06],[.013,.1],[0,.1]],10))
  m.bar(F.BRASS,.012,[[-.25,.34,.09],[-.25,.22,.09],[-.16,.16,.09]],8).put(-.25,.25,.105,[TAU/4,0,0],()=>m.lathe(F.RED,0,0,0,[[0,0],[.036,0],[.04,.008],[.036,.016],[0,.016]],14))
}
