import {F,SIDES,TAU,crate,facing,k,model,pipe,rod,sheet,slab,steps,stripes,wheel} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'
import {belt} from './terminal-inside.mjs'
import {bag} from './terminal-ramp.mjs'
import {blocks,lampAt} from './ramp-small.mjs'

// What moves on the vehicles of the apron and what crews lay out around a plane. Each
// stands around its own hinge, see PIECES in src/game/ramp-boxes.js.
const HALF=Math.PI/2

export function apronBand(fine){
  const half=3.28
  if(!fine)return blocks([[F.OWN,-.42,-.35,-.11,.12,-half,half],[F.OWN,.35,.42,-.11,.12,-half,half],[F.RUBBER,-.36,.36,.02,.085,-half,half],[F.STEEL,-.425,-.395,.36,.4,-2.5,2.5],[F.STEEL,.395,.425,.36,.4,-2.5,2.5],[F.RUBBER,-.45,-.31,-.1,.14,-half-.1,-half],[F.RUBBER,.31,.45,-.1,.14,-half-.1,-half]])
  const b=model()
  for(const s of SIDES){
    b.slab(F.OWN,...sort(s*.37,s*.42),-.11,.1,-half,half,.01);b.slab(F.ALUMINIUM,...sort(s*.345,s*.43),.1,.125,-half,half,.006)
    for(let i=0;i<9;i++)b.crate(F.DARK_STEEL,...sort(s*.42,s*.432),-.09,.09,-half+.4+i*.8-.02,-half+.4+i*.8+.02)
    b.put(F.STEEL,k.tubeMesh(k.bend([[s*.41,.1,-2.6],[s*.41,.42,-2.5],[s*.41,.42,2.5],[s*.41,.1,2.6]],.1,4),.017,{n:8}));for(const z of [-1.2,0,1.2])b.rod(F.STEEL,[s*.41,.1,z],[s*.41,.42,z],.013,6)
    b.put(F.RED,k.disc(.032,.0,.03,14).turned(1,s*HALF).moved(s*.432,.02,-half+.2),k.disc(.032,.0,.03,14).turned(1,s*HALF).moved(s*.432,.02,half-.2));b.put(F.RUBBER,k.pod([s*.38,0,-half-.06],[.13,.24,.14],.5,12,6))
  }
  b.add(belt(.7,2*half-.1,{pitch:.16}).at({at:[0,.085,0]}));b.crate(F.DARK_STEEL,-.37,.37,-.1,-.08,-half,half)
  for(let i=0;i<12;i++)b.put(F.STEEL,k.spin([[.03,-.36],[.03,.36]],8).turned(2,HALF).moved(0,-.05,-half+.3+i*.54))
  for(const e of SIDES)b.put(F.RUBBER,k.spin([[0,-.36],[.085,-.36],[.085,.36],[0,.36]],16).turned(2,HALF).moved(0,0,e*half))
  return b
}
// A bed of rollers in a frame, `w` wide.
function rollers(m,w,z0,z1,y){
  for(const x of [-w/4,w/4])for(let z=z0;z<z1;z+=.2)m.put(F.STEEL,k.spin([[0,-w*.22],[.04,-w*.22],[.04,w*.22],[0,w*.22]],8).turned(2,HALF).moved(x,y,z))
}
export function apronDeck(fine){
  const m=blocks([[F.OWN,-1.5,-1.32,-.18,.14,-2.62,2.62],[F.OWN,1.32,1.5,-.18,.14,-2.62,2.62],[F.DARK_STEEL,-1.32,1.32,-.14,0,-2.6,2.6],[F.YELLOW,-1.5,1.5,-.12,.06,2.56,2.64]])
  if(!fine){for(let i=0;i<9;i++)m.crate(F.STEEL,-1.26,1.26,0,.05,-2.4+i*.58,-2.2+i*.58);return m}
  rollers(m,2.6,-2.45,2.5,.02)
  for(const s of SIDES){m.add(stripes(5,.1,30).at({out:[s,0,0],at:[s*1.501,-.02,0]}));for(const z of [-2.2,0,2.2]){m.slab(F.YELLOW,...sort(s*1.28,s*1.5),.14,.2,z-.12,z+.12,.01);m.add(k.markerLamp({at:[s*1.501,-.12,z],out:[s,0,0]}))}}
  for(let i=0;i<10;i++)m.slab(F.DARK_STEEL,-1.32,1.32,-.18,-.12,-2.4+i*.53,-2.33+i*.53,.004)
  return m
}
export function apronStage(fine){
  const m=blocks([[F.OWN,-1.5,1.5,-.2,-.02,-1.1,1.1],[F.RUBBER,-1.5,1.5,-.2,.02,-1.15,-1.08],[F.STEEL,-1.0,1.2,-.02,.03,-1,1],[F.OWN,-1.62,-1.18,0,.95,-.2,.3],[F.BLACK,-1.6,-1.2,.95,1.0,-.16,.26]])
  if(!fine){for(const s of SIDES)for(const y of [.55,1.05])m.crate(F.YELLOW,...sort(s*1.6,s*1.63),y-.02,y+.02,-1.05,1.05);return m}
  rollers(m,2.3,-.95,1.0,.0)
  // The desk with levers and dials, the rail around the driver, a lamp on a stalk.
  for(const x of [-1.52,-1.44,-1.36,-1.28])m.add(k.place([[F.CHROME,rod([0,0,0],[0,.12,0],.007,6)],[F.BLACK,k.pod([0,.13,0],[.03,.04,.03],1,8,5)]],{at:[x,1.0,.02]}))
  for(const x of [-1.5,-1.4,-1.3])m.put(F.RED,k.disc(.018,0,.014,10).turned(0,-HALF).moved(x,1.0,.16))
  for(const s of SIDES){m.put(F.YELLOW,k.tubeMesh(k.bend([[s*1.62,-.1,-1.05],[s*1.62,1.08,-1.05],[s*1.62,1.08,1.05],[s*1.62,-.1,1.05]],.08,4),.022,{n:8}),k.tubeMesh([[s*1.62,.52,-1.05],[s*1.62,.52,1.05]],.016,{n:6}));m.rod(F.YELLOW,[s*1.62,-.1,0],[s*1.62,1.08,0],.018,6)}
  m.add(stripes(2.9,.16,18).at({out:[0,0,-1],at:[0,-.1,-1.152]}),lampAt(-1.55,1.1,-1.0,[0,-.3,-1],{lit:true}))
  return m
}
// The lifting box, open at the front, and the platform that slides out of it.
export function apronGalley(fine){
  const m=model(),X=1.22,z0=-1.9,z1=2.8,h=2.3
  // Walls, floor and roof: one can look in from the front.
  m.slab(F.OWN,-X,X,h-.08,h,z0,z1,fine?.03:0);m.crate(F.GALVANISED,-X-.02,X+.02,-.02,.08,z0-.02,z1+.02);m.crate(F.GREY,-X+.05,X-.05,.08,h-.08,1.2,1.24)
  for(const s of SIDES){m.slab(F.OWN,...sort(s*X,s*(X-.06)),0,h,z0,z1,fine?.02:0);m.crate(F.ORANGE,...sort(s*X,s*(X+.006)),.5,.78,z0+.1,z1-.1);m.crate(F.BLUE,...sort(s*X,s*(X+.006)),.8,.88,z0+.1,z1-.1)}
  if(!fine){m.crate(F.ALUMINIUM,-1.05,1.05,.15,2.2,z1,z1+.02);return m}
  for(const s of SIDES){
    for(let i=0;i<11;i++)m.crate(F.OWN,...sort(s*X,s*(X+.012)),.95,2.2,z0+.2+i*.44-.02,z0+.2+i*.44+.02)
    for(const z of [z0+.03,z1-.03])m.slab(F.ALUMINIUM,...sort(s*(X-.07),s*(X+.025)),0,h,z-.05,z+.05,.01)
    m.add(k.markerLamp({at:[s*(X-.1),h-.08,z0-.004],out:[0,0,-1]}),k.markerLamp({at:[s*(X-.1),h-.08,z1],out:[0,0,1]}))
    // Trolleys along the walls.
    for(const z of [-.6,-.05,.5]){const x=s*.93;m.slab(F.ALUMINIUM,x-.2,x+.2,.12,1.14,z-.24,z+.24,.012);m.crate(F.GREY,...sort(x-s*.2,x-s*.21),.2,1.06,z-.2,z+.2);m.add(k.latch({at:[x-s*.21,.7,z+.13],out:[-s,0,0]}))}
  }
  // A roller door behind.
  for(let i=0;i<22;i++)m.slab(F.ALUMINIUM,-1.05,1.05,.15+i*.094,.15+i*.094+.085,z1,z1+.024,.008);m.put(F.STEEL,pipe([[-.3,.3,z1+.02],[-.28,.3,z1+.07],[.28,.3,z1+.07],[.3,.3,z1+.02]],.014,8,.02))
  m.slab(F.WHITE,-X+.05,X-.05,h-.01,h+.03,z0+.05,z1-.05,.012);m.add(lampAt(0,h-.12,z0+.04,[0,-.6,-1],{lit:true}));m.crate(F.LAMP,-.4,.4,h-.1,h-.08,-.6,.6)
  return m
}
export function apronPlatform(fine){
  const long=3.8,m=blocks([[F.GALVANISED,-1.05,1.05,.08,.14,-long,0]])
  for(const s of SIDES){
    if(!fine){for(const y of [.6,1.1])m.crate(F.YELLOW,...sort(s*1.02,s*1.05),y-.02,y+.02,-long+.05,0);continue}
    m.put(F.YELLOW,k.tubeMesh(k.bend([[s*1.03,.1,-long+.06],[s*1.03,1.12,-long+.06],[s*1.03,1.12,-.05],[s*1.03,.1,-.05]],.08,4),.02,{n:8}),k.tubeMesh([[s*1.03,.6,-long+.06],[s*1.03,.6,-.05]],.015,{n:6}))
    for(const z of [-2.8,-1.9,-1])m.rod(F.YELLOW,[s*1.03,.1,z],[s*1.03,1.12,z],.014,6);m.put(F.RUBBER,k.spin([[0,-.3],[.07,-.3],[.07,.3],[0,.3]],14).turned(2,HALF).moved(s*.6,.1,-long-.03));m.slab(F.DARK_STEEL,s*.8-.05,s*.8+.05,0,.08,-long+.05,0,.008)
  }
  if(fine)for(let i=0;i<40;i++)m.crate(F.STEEL,-1.0,1.0,.14,.146,-long+.05+i*.094,-long+.08+i*.094,'y-')
  return m
}
export function apronBoom(fine){
  const m=blocks([[F.OWN,-.13,.13,-.15,.15,-3.4,.1],[F.STEEL,-.09,.09,-.1,.1,-5.3,-3.3]])
  if(!fine)return m
  for(const s of SIDES){m.put(F.BLACK,rod([s*.1,-.2,-.2],[s*.1,-.17,-1.6],.04,10));m.add(stripes(3.2,.1,18).at({out:[s,0,0],at:[s*.131,0,-1.7]}))}
  m.put(F.RUBBER,k.tubeMesh([[0,.18,.05],[0,.18,-3.3],[0,.13,-5.2]],.028,{n:8}));for(const z of [-.6,-1.6,-2.6])m.slab(F.DARK_STEEL,-.15,.15,.14,.2,z-.03,z+.03,.004)
  return m
}
export function apronBasket(fine){
  const m=blocks([[F.OWN,-.6,.6,-.06,.55,-.55,.55]])
  m.crate(F.WINDOW,-.57,.57,.55,1.2,-.52,.52);m.crate(F.OWN,-.62,.62,1.2,1.28,-.57,.57)
  for(const x of [-.58,.58])for(const z of [-.53,.53])m.crate(F.OWN,x-.03,x+.03,.55,1.2,z-.03,z+.03)
  if(fine)m.add(lampAt(-.4,1.3,-.56,[0,-.4,-1],{lit:true}),lampAt(.4,1.3,-.56,[0,-.4,-1],{lit:true}),stripes(1.1,.14,8).at({out:[0,0,-1],at:[0,.12,-.552]}))
  return m
}
export function apronCannon(fine){
  const m=model(),n=fine?16:7
  m.put(F.WHITE,k.tubeMesh([[0,.16,.1],[0,.2,-1.2],[0,.24,-2.3]],t=>.12-.03*t,{n}));m.put(F.CHROME,k.tubeMesh([[0,.24,-2.3],[0,.26,-2.85]],t=>.1-.025*t,{n}))
  m.crate(F.DARK_STEEL,-.26,.26,-.2,.12,-.34,.26);if(!fine)return m
  for(const s of SIDES){m.put(F.STEEL,k.disc(.17,0,.06,20).turned(1,s*HALF).moved(s*.2,.1,0));m.add(k.hose({from:[s*.22,.05,.15],to:[s*.12,.2,-.9],drop:.12,r:.022,fitting:F.STEEL}))}
  for(const t of [-.7,-1.4,-2.1])m.put(F.STEEL,k.tubeMesh([[0,.185-.03*t,t],[0,.187-.03*t,t-.05]],.12,{n}));m.add(lampAt(0,.42,-.3,[0,-.1,-1],{lit:true}));m.slab(F.DARK_STEEL,-.05,.05,.2,.38,-.34,-.26,.01)
  return m
}
// A container for the hold: its lower corner is cut away where the hull curves in.
export function apronUld(fine){
  const m=model(),d=.76,face=[[-1,.06],[-1,1.63],[1,1.63],[1,.62],[.56,.06]]
  const hollow=(a,b,z)=>k.plate(face,{z0:a,z1:b,bevel:fine?.012:0,back:true})
  m.put(F.OWN,hollow(-d,d));m.crate(F.ALUMINIUM,-1.02,.6,0,.06,-.78,.78)
  if(!fine){for(const e of SIDES)m.crate(F.ALUMINIUM,-1.01,1.01,1.58,1.66,e*(d-.03)-.03,e*(d-.03)+.03);m.crate(F.CANVAS,-.8,.5,.2,1.5,d,d+.012);return m}
  // Edges of alloy with rivets, a curtain with straps on one side, folded sheet on the other.
  for(const e of SIDES)for(let i=0;i<face.length;i++){
    const [a,b]=[face[i],face[(i+1)%face.length]]
    m.put(F.ALUMINIUM,rod([a[0],a[1],e*d],[b[0],b[1],e*d],.026,6));if(i<4)m.add(k.rivetRow({from:[a[0]*.96,a[1]*.99+.01,e*(d+.006)],to:[b[0]*.96,b[1]*.99,e*(d+.006)],step:.13,r:.008,out:[0,0,e]}))
  }
  for(const [x,y] of [[-1,1.63],[1,1.63],[1,.62],[.56,.06],[-1,.06]])m.rod(F.ALUMINIUM,[x,y,-d],[x,y,d],.026,6)
  for(let i=0;i<7;i++)m.slab(F.OWN,-.86+i*.25,-.86+i*.25+.05,.7,1.5,-d-.016,-d,.006)
  const cloth=(x,y)=>d+.012+.012*Math.sin(x*8+y*2)*Math.sin(y*3+1)
  m.put(F.CANVAS,facing(sheet(steps(-.86,.52,16),steps(.16,1.54,8),(x,y)=>[x,y,cloth(x,y)]),[0,0,1]))
  for(const x of [-.6,-.15,.3])m.put(F.ORANGE,facing(sheet([x-.022,x+.022],steps(.14,1.55,8),(u,y)=>[u,y,cloth(x,y)+.012]),[0,0,1]));for(const y of [.5,1.1])m.put(F.ORANGE,facing(sheet(steps(-.88,.54,14),[y-.02,y+.02],(x,v)=>[x,v,cloth(x,y)+.014]),[0,0,1]))
  m.put(F.WHITE,k.plate(k.rect(.34,.22,.01),{z0:0,z1:.004}).moved(-.4,1.3,d+.03));m.put(F.BLACK,crate(-.54,-.28,1.3,1.37,d+.034,d+.035));m.put(F.WHITE,k.plate(k.rect(.9,.2,.01),{z0:0,z1:.003}).turned(1,Math.PI).moved(-.1,.45,-d-.004))
  return m
}
export function apronBags(fine){
  const m=model(),paints=[F.BLACK,F.BLUE,F.RED,F.GREEN,F.GREY,F.BLACK,F.OLIVE,F.BLUE,F.SAND,F.BLACK,F.GREEN,F.RED]
  for(let i=0;i<12;i++){
    const s=i%2?1:-1,row=i>>1,y=row>3?.46:0,h=.34+.1*(i*7%3)/2,z=-.86+(row%4)*.58,l=.44+.06*(i*5%3),at=[s*.36,.02+y+h/2,z],yaw=((i*37%11)/11-.5)*.35
    if(!fine){m.put(paints[i],crate(-.28,.28,-h/2,h/2,-l/2,l/2).turned(1,yaw).moved(...at));continue}
    m.put(paints[i],k.pod([0,0,0],[.58,h,l],.24,14,6).turned(1,yaw).moved(...at));m.put(F.BLACK,pipe([[s*.29,.04,-.09],[s*.32,.04,-.08],[s*.32,.04,.08],[s*.29,.04,.09]],.011,5).turned(1,yaw).moved(...at));m.put(F.WHITE,crate(-.05,.02,h/2,h/2+.004,-.06,.08).turned(1,yaw).moved(...at))
  }
  return m
}
// Letters of strokes, five wide and seven high, in units of `u`.
const GLYPHS={F:[[0,0,0,6],[0,6,4,6],[0,3,3,3]],O:[[0,0,0,6],[4,0,4,6],[0,0,4,0],[0,6,4,6]],L:[[0,0,0,6],[0,0,4,0]],W:[[0,0,0,6],[4,0,4,6],[2,0,2,4],[0,0,4,0]],M:[[0,0,0,6],[4,0,4,6],[2,3,2,6],[0,6,4,6]],E:[[0,0,0,6],[0,0,4,0],[0,3,3,3],[0,6,4,6]]}
function word(m,text,u,x,y,z,out){
  let at=x-out*text.length*3*u
  for(const c of text){
    for(const [a,b,e,f] of GLYPHS[c]??[])m.crate(F.LAMP,...sort(at+out*(a-.45)*u,at+out*(e+.45)*u),y+(b-.45)*u,y+(f+.45)*u,z-.004,z+.004)
    at+=out*6*u
  }
}
export function apronSign(fine){
  const m=blocks([[F.BLACK,-.64,.64,.08,.52,-.07,.07],[F.DARK_STEEL,-.5,-.44,0,.1,-.05,.05],[F.DARK_STEEL,.44,.5,0,.1,-.05,.05]])
  for(const e of SIDES){word(m,'FOLLOW',.031,0,.32,e*.074,e);word(m,'ME',.031,0,.12,e*.074,e)}
  if(fine)for(const s of SIDES)m.add(k.beacon({at:[s*.56,.52,0],r:.04,h:.09}))
  return m
}
export function apronBar(fine){
  const m=blocks([[F.BLACK,-.58,.58,0,.03,-.15,.15],[F.GREY,-.1,.1,.03,.13,-.13,.13]])
  for(const s of SIDES){if(fine)m.put(F.BLUE,k.pod([s*.34,.09,0],[.44,.12,.28],.35,16,8));else m.crate(F.BLUE,...sort(s*.12,s*.56),.03,.14,-.14,.14)}
  return m
}
export function apronChock(fine){
  const m=model(),wedge=[[-.11,0],[.11,0],[.04,.17],[-.04,.17]]
  for(const s of SIDES)m.put(F.YELLOW,k.plate(wedge,{z0:-.08,z1:.08,bevel:fine?.012:0,back:true}).turned(1,HALF).moved(s*.2,0,0));m.put(F.ROPE,k.tubeMesh(k.sag([-.2,.14,0],[.2,.14,0],.1,fine?8:3),.012,{n:fine?6:3}))
  return m
}
// The cart that joins the hydrant in the ground to the wing: filter, meter, reels.
export function apronHydrant(fine){
  const m=blocks([[F.OWN,-.6,.6,.28,.4,-.95,.95]])
  if(!fine)return m.add(blocks([[F.STEEL,-.3,.3,.42,1.0,-.2,.6],[F.BLACK,-.5,.5,.42,.86,-.9,-.4],[F.WHITE,-.5,-.34,.4,.95,.1,.5]]))
  for(const s of SIDES)for(const z of [-.7,.7])m.add(wheel(.18,.1,{n:14,nuts:4,tread:false}).at({at:[s*.62,.18,z]}))
  m.put(F.STEEL,k.spin([[0,.42],[.24,.42],[.26,.5],[.26,.92],[.2,1.0],[0,1.02]],24).moved(0,0,.3));m.add(k.place(k.valveWheel({r:.09}),{out:[0,1,0],at:[0,1.03,.3]}),k.place(k.gauge({r:.07}),{at:[0,.8,.57]}),k.place(k.gauge({r:.05}),{at:[-.16,.72,.56]}))
  for(let i=0;i<5;i++)m.put(F.BLACK,k.tubeMesh(Array.from({length:14},(_,j)=>[-.32+i*.16,.66+Math.sin(j/14*TAU)*.21,-.62+Math.cos(j/14*TAU)*.21]),.05,{n:7,closed:true}));for(const s of SIDES)m.put(F.GALVANISED,k.disc(.28,0,.02,20).turned(1,s*HALF).moved(s*.44,.66,-.62))
  m.put(F.YELLOW,pipe([[-.3,.36,-.95],[0,.34,-1.0]],.02,6),pipe([[-.55,.4,.9],[-.55,1.0,.9],[.55,1.0,.9],[.55,.4,.9]],.018,8,.08));m.slab(F.RED,.36,.5,.42,.86,.05,.3,.02)
  return m
}
export function apronBogie(fine){
  // The drive of a passenger bridge, its columns go on above as parts of the game.
  const m=blocks([[F.YELLOW,-1.86,1.86,.56,.88,-.24,.24],[F.YELLOW,-.46,.46,1.02,1.7,-.2,.4]])
  for(const s of SIDES){m.crate(F.GREY,s*1.6-.2,s*1.6+.2,.86,1.85,-.22,.22);m.crate(F.YELLOW,...sort(s*.92,s*1.4),1.06,1.1,-.6,.6)}
  if(!fine)return m
  m.put(F.DARK_STEEL,k.spin([[.42,.88],[.42,.95],[.34,.96],[.34,1.02],[0,1.02]],30))
  for(const s of SIDES){
    m.put(F.CHROME,rod([s*1.6-s*.26,1.0,0],[s*1.6-s*.26,1.84,0],.035,12));m.put(F.BLUE,k.spin([[0,0],[.1,0],[.11,.02],[.11,.26],[.09,.3],[0,.3]],18).moved(s*1.34,.6,0))
    m.add(stripes(.36,.42,4).at({out:[s,0,0],at:[s*1.802,1.25,0]}),stripes(.34,.42,4).at({at:[s*1.6,1.25,.222]}),stripes(.34,.42,4).at({out:[0,0,-1],at:[s*1.6,1.25,-.222]}),k.place(k.louvre({w:.3,h:.2,blades:5}),{at:[s*.21,1.34,.402]}),k.place(k.workLamp({w:.16,h:.12,cells:[2,2],lit:true}),{out:[s*.3,-.3,1],at:[s*1.2,.95,.27]}))
    m.rod(F.DARK_STEEL,[s*.85,.52,0],[s*1.45,.52,0],.08,10)
  }
  m.add(k.beacon({at:[.3,1.7,.1],r:.06,h:.14}))
  return m
}
export function apronWand(fine){
  const m=blocks([[F.BLACK,-.017,.017,0,.13,-.017,.017]])
  m.put(F.LAMP,k.tubeMesh([[0,.13,0],[0,.41,0]],.02,{n:fine?8:5}))
  return m
}

// ---- passenger bridges from afar ----
export function apronTunnel(){
  // One unit each way: ribs, a band of windows, frames at both ends and in the middle.
  const m=blocks([[F.OWN,-.49,.49,-.5,.5,-.5,.5],[F.GALVANISED,-.52,.52,-.56,-.48,-.5,.5],[F.GALVANISED,-.51,.51,.48,.53,-.5,.5]])
  for(const s of SIDES){
    m.crate(F.WINDOW,...sort(s*.49,s*.494),-.05,.31,-.49,.49)
    for(let i=0;i<22;i++)for(const [a,b] of [[-.46,-.07],[.33,.48]])m.crate(F.OWN,...sort(s*.49,s*.503),a,b,-.49+i*.0447,-.49+i*.0447+.022,'y-y+')
    for(let i=0;i<=7;i++)m.crate(F.ALUMINIUM,...sort(s*.49,s*.5),-.05,.31,-.49+i*.14-.004,-.49+i*.14+.004,'y-y+')
  }
  for(const z of [-.49,0,.49])m.crate(F.GALVANISED,-.545,.545,-.54,.54,z-.007,z+.007)
  return m
}
export function apronCab(){
  const y=2.92,m=blocks([[F.OWN,-1.75,1.75,y,y+1.06,-1.24,1.24],[F.WINDOW,-1.72,1.72,y+1.06,y+2.16,-1.24,1.2],[F.OWN,-1.75,1.75,y+2.16,y+2.88,-1.24,1.24],[F.GALVANISED,-1.83,1.83,y+2.86,y+3.04,-1.4,1.4],[F.GALVANISED,-1.8,1.8,y-.3,y,-1.35,1.35]])
  for(let i=0;i<5;i++)m.crate(i%2?F.CANVAS:F.BLACK,-1.68+i*.03,1.68-i*.03,y-.1+i*.03,y+2.9-i*.03,1.3+i*.11,1.38+i*.11)
  for(const x of [-1.72,-.5,.5,1.72])m.crate(F.ALUMINIUM,x-.05,x+.05,y+1,y+2.2,-1.28,-1.2)
  return m
}
export function apronPost(){
  const y=3.95,m=model(),n=14
  m.put(F.CONCRETE,k.spin([[.7,0],[.625,.14],[.625,y-.6],[.9,y-.36],[1.95,y-.34],[1.97,y-.05]],n));m.put(F.OWN,k.spin([[1.88,y-.05],[1.88,y+1.05]],n),k.spin([[1.88,y+2.05],[1.9,y+2.82],[2.02,y+2.86],[2,y+3.02],[0,y+3.1]],n));m.put(F.WINDOW,k.spin([[1.84,y+1.05],[1.84,y+2.05]],n));m.put(F.YELLOW,k.spin([[.634,.5],[.634,1.3]],n))
  return m
}
