import {F,SIDES,TAU,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'

// The control tower, 45 m high, member by member as in controlTower() of
// airport-field.js. OWN is the white concrete of the shaft or the paint of the cab.
const HALF=Math.PI/2,TOP=4.4+.2+5*6.7
const around=(n,make,from=.5)=>{
  const m=model()
  for(let i=0;i<n;i++)m.add(make(i).at({yaw:(i+from)/n*TAU}))
  return m
}

// ---- the building at its foot, 15 x 4.4 x 12 m ----
export function foot(){
  const m=model(),X=7.5,Z=6,H=4.4
  // Walls of cast panels with open joints and the holes of the formwork.
  const wall=(w,out,at,skip=[])=>{
    const p=model(),n=Math.round(w/2.5),h=[.5,1.95]
    for(let i=0;i<n;i++)for(let j=0;j<2;j++){
      const x=-w/2+i*w/n,y=.42+j*2,free=!skip.some(([a,b])=>x+w/n>a&&x<b)
      if(free)p.slab(F.OWN,x+.012,x+w/n-.012,y+.012,y+1.988,-.02,.05,.014)
      if(free)for(const a of [.25,.75])p.put(F.GAP,k.disc(.022,.05,.0505,10).moved(x+a*w/n,y+h[a>.5?1:0]-.05,0))
    }
    p.slab(F.STONE,-w/2-.02,w/2+.02,0,.42,-.02,.09,.02)
    m.add(p.at({out,at}))
  }
  const open=[[-6.5,-1.65],[-1.2,1.2],[1.65,6.5]]
  wall(15,[0,0,1],[0,0,Z],open);wall(15,[0,0,-1],[0,0,-Z]);wall(12,[1,0,0],[X,0,0]);wall(12,[-1,0,0],[-X,0,0])
  // The front between the openings, windows in frames with sills and blinds.
  for(const [a,b,y0,y1] of [[-7.48,-6.4,.42,4.38],[6.4,7.48,.42,4.38],[-6.4,6.4,3.3,4.38],[-6.4,-1.72,.42,1.3],[1.72,6.4,.42,1.3],[-4.4,-3.7,1.3,3.3],[3.7,4.4,1.3,3.3],[-1.72,-1.05,.42,3.3],[1.05,1.72,.42,3.3]])m.slab(F.OWN,a+.008,b-.008,y0+.008,y1-.008,Z-.02,Z+.05,.012)
  for(const x of [-5.4,-2.7,2.7,5.4]){
    m.put(F.ALUMINIUM,k.border(k.rect(2.0,2.0,.02),k.rect(1.84,1.84,.01),{z0:0,z1:.09,bevel:.012}).moved(x,2.3,Z))
    m.crate(F.WINDOW,x-.93,x+.93,1.38,3.22,Z+.036,Z+.041);m.slab(F.ALUMINIUM,x-.025,x+.025,1.38,3.22,Z+.03,Z+.075,.006);m.slab(F.ALUMINIUM,x-.93,x+.93,2.75,2.79,Z+.03,Z+.075,.006)
    for(let i=0;i<9;i++)m.crate(F.WHITE,x-.9,x-.04,3.18-i*.05,3.215-i*.05,Z+.0415,Z+.044);m.slab(F.ALUMINIUM,x-1.04,x+1.04,1.24,1.29,Z-.02,Z+.16,.008)
  }
  for(const s of SIDES)m.add(k.wallLamp({kind:'updown',at:[s*4.05,2.6,Z+.05]}))
  door(m,Z);canopy(m,Z)
  // The edge of the roof, plant with fans, a ladder with a cage and rain pipes.
  for(const [x0,x1,z0,z1] of [[-7.75,7.75,6.0,6.25],[-7.75,7.75,-6.25,-6.0],[-7.75,-7.5,-6,6],[7.5,7.75,-6,6]])m.slab(F.DARK_STEEL,x0,x1,H-.02,H+.27,z0,z1,.02)
  for(const s of SIDES){
    const x=s*4.6
    m.slab(F.GALVANISED,x-1.3,x+1.3,H+.4,H+1.45,-4.1,-1.1,.03);for(const z of [-3.9,-1.3])m.slab(F.DARK_STEEL,x-1.35,x+1.35,H+.26,H+.4,z-.06,z+.06,.01)
    m.add(k.place(k.fan({r:.6,square:true}),{out:[0,1,0],at:[x,H+1.452,-2.6]}))
    m.add(k.place(k.louvre({w:2.2,h:.7,blades:9}),{out:[s,0,0],at:[x+s*1.3,H+.92,-2.6]}))
    m.put(F.GALVANISED,pipe([[x,H+.7,-1.1],[x,H+.7,-.2],[x-s*1.5,H+.7,.1]],.16,16,.4))
    m.put(F.GALVANISED,rod([s*7.3,.1,Z+.12],[s*7.3,H-.02,Z+.12],.05,12));for(const y of [.8,2.2,3.6])m.crate(F.STEEL,s*7.3-.075,s*7.3+.075,y-.02,y+.02,Z+.04,Z+.18)
  }
  m.add(k.place(k.ladder({h:4.9}),{out:[-1,0,0],at:[-7.56,0,2.5]}))
  return m
}
function door(m,Z){
  m.put(F.TINT,k.plate(k.rect(1.72,2.66,.01),{z0:0,z1:.09,bevel:.01}).moved(0,1.36,Z));m.crate(F.GAP,-.83,.83,.04,2.62,Z+.0905,Z+.092)
  for(const s of SIDES){
    m.slab(F.TINT,...sort(s*.82,s*.006),.05,2.61,Z+.09,Z+.115,.008);m.put(F.GAP,k.border(k.rect(.42,1.24,.03),k.rect(.36,1.18,.02),{z0:.115,z1:.12}).moved(s*.42,1.7,Z));m.crate(F.WINDOW,s*.42-.18,s*.42+.18,1.11,2.29,Z+.115,Z+.117)
    m.add(k.grabHandle({at:[s*.09,1.15,Z+.115],w:.45,r:.013,stand:.06}));m.slab(F.STEEL,...sort(s*.78,s*.05),.07,.3,Z+.115,Z+.119,.002)
    for(const y of [.3,1.35,2.35])m.add(k.hinge({at:[s*.83,y,Z+.115]}))
  }
  // Who wants to come in, rings here.
  m.slab(F.STEEL,1.25,1.42,1.2,1.52,Z+.05,Z+.075,.01);m.put(F.GLOSS_BLACK,k.dome(.025,.012,14,3,0).moved(1.335,1.47,Z+.075));for(let i=0;i<5;i++)m.crate(F.GAP,1.29,1.38,1.36+i*.014,1.366+i*.014,Z+.0752,Z+.076)
  m.put(F.CHROME,k.disc(.018,.075,.082,14).moved(1.335,1.28,Z));m.add(k.camera({kind:'dome',at:[-1.35,3.0,Z+.05]}))
}
function canopy(m,Z){
  const y=3.05
  m.slab(F.DARK_STEEL,-2.1,2.1,y-.09,y+.09,Z+.02,Z+1.86,.03);m.slab(F.WHITE,-1.98,1.98,y-.1,y-.085,Z+.1,Z+1.76,.004);for(const x of [-1.2,0,1.2])m.add(k.place([[F.WHITE,k.turn([[.09,0],[.09,.01],[.07,.014],[.065,-.02]],18)],[F.LAMP,k.disc(.065,-.02,-.01,16)]],{out:[0,-1,0],at:[x,y-.1,Z+.95]}))
  for(const s of SIDES){m.rod(F.STEEL,[s*1.8,y+.08,Z+1.6],[s*1.8,y+1.1,Z+.06],.016,8);m.add(bolts([[s*1.8-.06,y+1.1,Z+.05],[s*1.8+.06,y+1.1,Z+.05]],[0,0,1],.012));m.slab(F.STEEL,s*1.8-.05,s*1.8+.05,y+.08,y+.16,Z+1.55,Z+1.66,.008)
    m.put(F.STEEL,k.spin([[.075,0],[.075,.86],[.07,.9],[0,.91]],20).moved(s*2.6,0,Z+1.7));m.put(F.WHITE,k.spin([[.0755,.66],[.0765,.66],[.0765,.78],[.0755,.78]],20).moved(s*2.6,0,Z+1.7))}
  m.crate(F.CARPET,-.9,.9,.002,.016,Z+.14,Z+1.2,'y-')
}

// ---- a length of the shaft: 5.4 m wide, 6.7 m high around its own middle ----
export function shaft(){
  const m=model(),r=2.7,h=6.7/2,n=56
  // Rings of shuttering with grooves, holes for the ties, a slot for the stairs.
  const row=[]
  for(let i=0;i<5;i++){const a=-h+i*1.34,b=a+1.34;row.push([r-.018,a],[r-.018,a+.02],[r,a+.03],[r,b-.03],[r-.018,b-.02],[r-.018,b])}
  m.put(F.OWN,k.spin(row,n));m.put(F.DARK_STEEL,k.spin([[r+.01,-h-.01],[r+.08,-h],[r+.08,-h+.2],[r+.01,-h+.22]],n))
  for(let i=0;i<14;i++)for(let j=0;j<5;j++){const a=(i+.5)/14*TAU;if(Math.abs(Math.sin(a))<.92&&Math.cos(a)<.9)m.put(F.GAP,k.disc(.028,r+.0005,r+.001,8).moved(0,-h+.67+j*1.34,0).turned(1,a))}
  for(const s of SIDES){
    for(let i=0;i<5;i++)m.slab(F.STONE,s*r-.35,s*r+.35,-h+i*1.34+.012,-h+(i+1)*1.34-.012,-.75,.75,.03);m.slab(F.STONE,s*r-.33,s*r+.33,-h,h,-.73,.73,.01)
    m.put(F.COPPER,crate(s*(r+.352)-.004,s*(r+.352)+.004,-h,h,.4,.43));for(let i=0;i<5;i++)m.slab(F.STEEL,s*(r+.355)-.012,s*(r+.355)+.012,-h+.6+i*1.34,-h+.65+i*1.34,.38,.45,.003)
  }
  const z=r+.02,w=.6,tall=(6.7-1.4)/2
  m.put(F.ALUMINIUM,k.border(k.rect(1.36,2*tall+.16,.02),k.rect(1.16,2*tall-.04,.01),{z0:-.1,z1:.1,bevel:.014}).moved(0,0,z))
  m.crate(F.WINDOW,-w,w,-tall,tall,z+.03,z+.036);for(let i=1;i<5;i++)m.slab(F.ALUMINIUM,-w,w,-tall+i*2*tall/5-.025,-tall+i*2*tall/5+.025,z+.03,z+.075,.006);m.slab(F.ALUMINIUM,-.02,.02,-tall,tall,z+.03,z+.07,.006)
  m.slab(F.STONE,-.85,.85,-tall-.2,-tall-.08,z-.1,z+.2,.02)
  return m
}

// ---- the head: rings, the catwalk with its rail ----
export function collar(){
  const m=model(),n=64
  m.put(F.STONE,k.spin([[2.2,TOP],[3.3,TOP+.02],[3.3,TOP+.98]],n));m.put(F.OWN,k.spin([[3.3,TOP+.98],[4.3,TOP+1.0],[4.32,TOP+1.04],[4.32,TOP+1.8],[5.38,TOP+1.84],[5.4,TOP+1.88],[5.4,TOP+2.56]],n));m.put(F.DARK_STEEL,k.spin([[5.4,TOP+2.56],[6.18,TOP+2.58],[6.2,TOP+2.62],[6.2,TOP+2.9],[6.16,TOP+2.92],[4.2,TOP+2.92]],n))
  m.put(F.LAMP,k.spin([[5.41,TOP+2.1],[5.42,TOP+2.1],[5.42,TOP+2.14],[5.41,TOP+2.14]],n))
  m.add(around(16,()=>{const b=model();b.put(F.OWN,k.plate([[4.32,-1.05],[4.5,-1.1],[6.05,-.4],[6.05,-.32],[4.32,-.32]],{z0:-.05,z1:.05,bevel:.01,back:true}).turned(1,-HALF).moved(0,TOP+2.92,0));return b}))
  // Grating, posts, three bars and a board for the feet.
  m.add(around(48,()=>model().crate(F.GALVANISED,-.012,.012,TOP+2.92,TOP+2.945,4.3,6.1,'y-')));for(let r=4.6;r<6.1;r+=.45)m.put(F.GALVANISED,k.spin([[r,TOP+2.92],[r,TOP+2.946],[r+.02,TOP+2.946],[r+.02,TOP+2.92]],n))
  m.add(around(16,()=>{const p=model();p.put(F.GALVANISED,rod([0,TOP+2.92,6],[0,TOP+4.03,6],.03,10));p.slab(F.STEEL,-.08,.08,TOP+2.92,TOP+2.94,5.92,6.08,.004);p.add(bolts([-.055,.055].map(x=>[x,TOP+2.94,5.96]),[0,1,0],.012));return p},0))
  const hoop=(y,r)=>m.put(F.GALVANISED,k.tubeMesh(Array.from({length:48},(_,i)=>[Math.sin(i/48*TAU)*6,TOP+y,Math.cos(i/48*TAU)*6]),r,{n:5,closed:true}))
  hoop(4.03,.032);hoop(3.68,.018);hoop(3.32,.018);m.put(F.YELLOW,k.spin([[5.99,TOP+2.94],[6.0,TOP+2.94],[6.0,TOP+3.08],[5.99,TOP+3.08]],n))
  m.add(around(8,()=>model().add(k.place(k.workLamp({w:.26,h:.18,d:.1,cells:[3,2],lit:true}),{out:[0,-.7,.7],at:[0,TOP+2.4,5.62]}))));m.add(around(4,()=>model().add(k.place(k.camera({kind:'bullet'}),{out:[.3,-.4,1],at:[0,TOP+4.1,6.02]})),.3))
  return m
}

// ---- the cab: leaning glass all around, desks with screens inside ----
export function cab(){
  const m=model(),low=4.4,high=5.5,y0=TOP+3.85,y1=TOP+7.15,n=8,lean=Math.atan((high-low)/(y1-y0))
  m.put(F.OWN,k.spin([[4.3,TOP+2.9],[4.3,TOP+3.76],[4.36,TOP+3.78],[4.36,TOP+3.86],[4.1,TOP+3.9]],48));for(let i=0;i<24;i++)m.put(F.GAP,crate(-.006,.006,TOP+2.95,TOP+3.76,4.3,4.303).turned(1,i/24*TAU))
  // Posts at the corners lean outwards with the glass; seals, a sill and a head.
  const at=(i,r,y)=>[Math.sin((i+.5)/n*TAU)*r,y,Math.cos((i+.5)/n*TAU)*r]
  for(let i=0;i<n;i++){
    const a=at(i,low+.02,y0),b=at(i,high+.02,y1),c=at(i+1,low+.02,y0),d=at(i+1,high+.02,y1)
    m.put(F.DARK_STEEL,k.tubeMesh([a,b],.075,{n:10}),k.tubeMesh([a,c],.07,{n:8}),k.tubeMesh([b,d],.075,{n:8}));m.put(F.RUBBER,k.tubeMesh([k.between(a,c,.02),k.between(b,d,.02)],.03,{n:5}),k.tubeMesh([k.between(a,c,.98),k.between(b,d,.98)],.03,{n:5}))
    for(const t of [1/3,2/3])m.put(F.RUBBER,k.tubeMesh([k.between(a,c,t),k.between(b,d,t)],.014,{n:5}))
    // A wiper with its motor, a rolled blind, a handle for whoever cleans the glass.
    const p=model();p.add(k.place(k.wiper({l:1.5,arm:1.1}),{pitch:lean,at:[.2,y0+.18,low*Math.cos(Math.PI/n)+.09],roll:.9}));p.put(F.DARK_STEEL,k.tubeMesh([[-1.5,y1-.12,high*.924-.14],[1.5,y1-.12,high*.924-.14]],.06,{n:10}));p.put(F.STEEL,pipe([[-1.4,y0+.0,4.2],[-1.4,y0+.06,4.42],[1.4,y0+.06,4.42],[1.4,y0,4.2]],.018,8,.05))
    m.add(p.at({yaw:(i+1)/n*TAU}))
  }
  m.add(around(4,()=>{
    // One desk with three screens, a lamp and a chair.
    const d=model(),y=TOP+3.9
    d.slab(F.BLUE,-1.1,1.1,y,y+.98,2.05,2.85,.03);d.slab(F.WOOD,-1.15,1.15,y+.98,y+1.03,1.75,2.9,.01)
    for(const x of [-.72,0,.72]){d.put(F.BLACK,k.plate(k.rect(.64,.42,.012),{z0:0,z1:.03,bevel:.005,back:true}).turned(1,Math.PI).turned(0,-.2).moved(x,y+1.36,2.6));d.put(F.SCREEN,k.plate(k.rect(.6,.38),{z0:.03,z1:.031}).turned(1,Math.PI).turned(0,-.2).moved(x,y+1.36,2.6));d.rod(F.DARK_STEEL,[x,y+1.03,2.68],[x,y+1.3,2.64],.018,8)}
    for(let i=0;i<14;i++)d.slab(i%5===2?F.RED:i%3?F.GREY:F.GREEN,-1.0+i*.15,-1.0+i*.15+.09,y+1.03,y+1.05,1.95,2.05,.004)
    d.put(F.BLACK,k.pod([0,y+.55,1.2],[.5,.1,.5],.35,16,8),k.pod([0,y+.98,.98],[.46,.62,.1],.35,16,8));d.rod(F.CHROME,[0,y+.05,1.2],[0,y+.5,1.2],.03,10);d.put(F.PLASTIC,k.spin([[.28,y+.03],[.28,y+.06],[.04,y+.09]],16).moved(0,0,1.2))
    return d
  },0))
  m.put(F.CARPET,k.spin([[4.1,TOP+3.9],[0,TOP+3.9]],32));m.put(F.WHITE,k.spin([[5.4,y1-.03],[1.8,y1-.05],[1.75,y1-.14],[0,y1-.14]],40).reversed())
  return m
}

// ---- the roof with its rail and what listens and talks ----
export function roof(){
  const m=model(),n=64
  m.put(F.OWN,k.spin([[5.3,TOP+7.13],[6.2,TOP+7.16],[6.3,TOP+7.22],[6.3,TOP+7.5],[6.26,TOP+7.56],[6.1,TOP+7.57],[6.1,TOP+7.48],[4.7,TOP+7.5]],n));m.put(F.DARK_STEEL,k.spin([[6.301,TOP+7.3],[6.308,TOP+7.3],[6.308,TOP+7.34],[6.301,TOP+7.34]],n))
  m.put(F.GALVANISED,k.spin([[4.7,TOP+7.5],[4.7,TOP+7.88],[4.66,TOP+7.92],[0,TOP+7.98]],48));m.add(around(24,()=>model().crate(F.GALVANISED,-.015,.015,TOP+7.92,TOP+8.0,1.3,4.6)))
  m.put(F.STEEL,k.spin([[1.3,TOP+7.95],[1.3,TOP+8.76],[1.26,TOP+8.8],[0,TOP+8.82]],32));m.add(k.place(k.louvre({w:.9,h:.5}),{out:[0,0,1],at:[0,TOP+8.4,1.29]}))
  m.add(around(20,()=>model().rod(F.GALVANISED,[0,TOP+7.55,6.05],[0,TOP+8.6,6.05],.02,8)));for(const y of [8.6,8.25,7.9])m.put(F.GALVANISED,k.tubeMesh(Array.from({length:40},(_,i)=>[Math.sin(i/40*TAU)*6.05,TOP+y,Math.cos(i/40*TAU)*6.05]),.018,{n:4,closed:true}))
  // Dishes, a white dome, whips and machines for the air.
  const dish=(r)=>{const d=model();d.put(F.WHITE,k.bowl(r,r*.36,16,3),k.bowl(r,r*.36,16,3).reversed());d.put(F.WHITE,k.tubeMesh(k.arc(r,0,TAU,16).slice(0,-1),.018,{n:4,closed:true}));for(let i=0;i<3;i++)d.rod(F.STEEL,[Math.sin(i/3*TAU)*r*.92,Math.cos(i/3*TAU)*r*.92,0],[0,0,r*.72],.009,5);d.put(F.DARK_STEEL,k.turn([[0,r*.62],[.05,r*.62],[.05,r*.8],[0,r*.8]],12),k.turn([[.06,-r*.36],[.06,-r*.36-.2],[0,-r*.36-.2]],12).reversed());return d}
  for(const [a,r,h,p] of [[.6,.62,8.8,.5],[2.5,.48,8.7,.3],[4.3,.75,8.9,.2]]){const x=Math.sin(a)*3.6,z=Math.cos(a)*3.6;m.rod(F.STEEL,[x,TOP+7.9,z],[x,TOP+h,z],.045,10);m.add(dish(r).at({out:[Math.sin(a),p,Math.cos(a)],at:[x+Math.sin(a)*.3,TOP+h,z+Math.cos(a)*.3]}))}
  m.put(F.WHITE,k.spin([[.5,TOP+7.95],[.5,TOP+8.2],[.62,TOP+8.4],[.66,TOP+8.75],[.55,TOP+9.1],[.3,TOP+9.32],[0,TOP+9.38]],28).moved(-3.2,0,-1.6))
  for(let i=0;i<4;i++){const a=i/4*TAU+.2;m.add(k.antenna({kind:'radio',h:1.7+.5*(i%3),at:[Math.sin(a)*5.4,TOP+7.52,Math.cos(a)*5.4]}))}
  m.slab(F.GALVANISED,1.6,3.0,TOP+7.95,TOP+8.8,-2.8,-1.6,.03);m.add(k.place(k.fan({r:.42,square:true}),{out:[0,1,0],at:[2.3,TOP+8.802,-2.2]}),k.place(k.louvre({w:.9,h:.5}),{out:[0,0,-1],at:[2.3,TOP+8.35,-2.801]}))
  return m
}

// ---- the mast ----
export function mast(){
  const m=model(),y0=TOP+7.6,y1=TOP+13,w=t=>.42-.26*t,leg=(i,t)=>[Math.sin(i/3*TAU)*w(t),y0+(y1-y0)*t,Math.cos(i/3*TAU)*w(t)],n=9
  for(let i=0;i<3;i++){m.rod(F.WHITE,leg(i,0),leg(i,1),.03,8);for(let j=0;j<n;j++){m.rod(j%2?F.WHITE:F.ORANGE,leg(i,j/n),leg(i+1,(j+1)/n),.014,5);m.rod(j%2?F.WHITE:F.ORANGE,leg(i,j/n),leg(i+1,j/n),.014,5)}}
  // Folded dipoles on arms, a comb of rods, plates that talk to telephones.
  for(let j=0;j<4;j++)for(const s of SIDES){const y=TOP+9+j*.95,x=s*1.25;m.rod(F.STEEL,[0,y,0],[x,y,0],.02,8);m.put(F.STEEL,k.tubeMesh([...k.arc(.05,0,Math.PI,6,[x,y+.42,0]),...k.arc(.05,Math.PI,TAU,6,[x,y-.42,0])],.011,{n:6,closed:true}))}
  m.rod(F.STEEL,[0,TOP+9.8,-.1],[0,TOP+9.8,2.4],.022,8);for(let i=0;i<9;i++)m.rod(F.STEEL,[-.62+i*.035,TOP+9.8,.35+i*.24],[.62-i*.035,TOP+9.8,.35+i*.24],.009,5)
  m.slab(F.TINT,-2.3,2.3,TOP+9.52,TOP+9.68,-.09,.09,.02);for(const x of [-2.1,-1.1,1.1,2.1]){m.slab(F.WHITE,x-.13,x+.13,TOP+9.1,TOP+10.35,.12,.24,.03);m.rod(F.STEEL,[x,TOP+9.6,.05],[x,TOP+9.6,.14],.025,6);m.add(k.cable({from:[x,TOP+9.1,.16],to:[0,TOP+8.4,.1],drop:.25,r:.013}))}
  m.put(F.DARK_STEEL,k.spin([[.35,TOP+8.95],[.35,TOP+9.0],[0,TOP+9.0]],18));m.add(k.ladder({h:4.6,stand:.05,at:[0,y0,-.3],out:[0,0,-1]}))
  for(let i=0;i<8;i++){const a=i/8*TAU;m.put(F.STEEL,k.tubeMesh(k.curve([[Math.sin(a)*.26,TOP+12.88,Math.cos(a)*.26],[Math.sin(a)*.3,TOP+13.1,Math.cos(a)*.3],[Math.sin(a)*.16,TOP+13.4,Math.cos(a)*.16],[0,TOP+13.45,0]],4),.008,{n:5}))}
  return m
}
