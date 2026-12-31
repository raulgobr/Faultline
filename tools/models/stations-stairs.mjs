import {GLOBE,GOING,RISE,RUN,STEPS} from '../../src/game/station-shapes.js'
import {F,TAU,Work,beam,bolt,channel,curl,even,flat,pipe,plate,ring,rivets,row,slab,strap,tube,turned} from './stations-kit.mjs'

// Iron stairs down to the street, in flights of seven steps that repeat: strings of
// channel iron, ribbed treads with a yellow nosing, risers with cut-outs, a wooden
// handrail on balusters.
const UP=[0,1,0],SIDE=.75,step=RISE/STEPS,tread=GOING/STEPS,slope=RISE/GOING
// Height of the line through the noses at a place of the flight: z=0 is its lower end.
const line=z=>-z*slope

function treads(w,fine){
  for(let i=0;i<STEPS;i++){
    const z=-(i+.5)*tread,y=(i+.5)*step,front=z+tread/2+.02,back=z-tread/2
    w.put(F.OWN,slab(-SIDE+.03,SIDE-.03,y-.03,y,back,front,fine?'':'xX'))
    if(!fine){w.put(F.YELLOW,slab(-SIDE+.03,SIDE-.03,y-.012,y+.003,front-.045,front+.002,'yzxX'));continue}
    // Ribs along the tread, the nosing with its screws, the angles that carry it.
    for(let k=0;k<5;k++){const a=back+.03+k*.045;w.put(F.STEEL,slab(-SIDE+.05,SIDE-.05,y,y+.004,a,a+.018,'y'))}
    w.put(F.YELLOW,slab(-SIDE+.032,SIDE-.032,y-.022,y+.005,front-.045,front+.004))
    w.put(F.STEEL,rivets(even(1.4,6).map(x=>[x,y+.005,front-.022]),UP,.007,6))
    for(const s of [-1,1])w.put(F.OWN,slab(s*(SIDE-.03)-.02,s*(SIDE-.03)+.02,y-.07,y-.03,back+.03,front-.05),rivets([[s*(SIDE-.05),y-.05,z-.06],[s*(SIDE-.05),y-.05,z+.06]],[-s,0,0],.01,5))
    // Riser: a plate with a row of cut-outs that lets the light through.
    const holes=even(1.36,8).map(x=>Array.from({length:6},(_,k)=>[x+.05*Math.cos(TAU*k/6),y-.03-step/2+.012+.038*Math.sin(TAU*k/6)]))
    w.put(F.OWN,plate([[-SIDE+.03,y-step+.006],[SIDE-.03,y-step+.006],[SIDE-.03,y-.03],[-SIDE+.03,y-.03]],back+.012,back+.02,{holes}))
  }
}
function strings(w,fine){
  const o=fine?channel(.075,.34):[[-.03,-.17],[.03,-.17],[.03,.17],[-.03,.17]]
  for(const s of [-1,1]){
    const a=[s*SIDE,line(0)-.03,0],b=[s*SIDE,line(-GOING)-.03,-GOING]
    // The flanges look outward on both sides.
    w.put(F.OWN,beam(a,b,s<0?o:o.map(([x,y])=>[-x,y]),{caps:false}))
    if(!fine)continue
    for(const h of [.13,-.13])w.put(F.OWN,rivets(even(GOING,STEPS*2).map(z=>[s*(SIDE+.026),line(z-GOING/2)-.03+h,z-GOING/2]),[s,0,0],.0105,5))
  }
}
function handrails(w,fine){
  for(const s of [-1,1]){
    const x=s*(SIDE+.02),up=(z,h)=>[x,line(z)+h,z]
    w.put(F.WOOD,pipe(up(0,1),up(-GOING,1),.031,fine?12:5))
    w.put(F.OWN,flat(up(0,.955),up(-GOING,.955),.036,.01,{caps:false}),flat(up(0,.2),up(-GOING,.2),.034,.012,{caps:false}))
    const n=fine?STEPS*2:STEPS
    for(let i=0;i<n;i++){
      const z=-(i+.5)*GOING/n,main=i===Math.floor(n/2)
      w.put(F.OWN,main?slab(x-.024,x+.024,line(z)-.05,line(z)+.96,z-.024,z+.024,'yY'):slab(x-.008,x+.008,line(z)+.2,line(z)+.95,z-.008,z+.008,'yY'))
      if(!fine)continue
      if(main){
        w.put(F.OWN,slab(x-.034,x+.034,line(z)+.5,line(z)+.53,z-.034,z+.034),slab(x-.04,x+.04,line(z)-.1,line(z)+.1,z-.04,z+.04),
          turned([x,line(z)+.93,z],UP,[[.036,0],[.04,.014],[.03,.03],[.014,.045]],10))
        w.put(F.DARK_STEEL,bolt([x+s*.04,line(z)+.05,z],[s,0,0],.013),bolt([x+s*.04,line(z)-.05,z],[s,0,0],.013))
        continue
      }
      // A ring in every other gap and a collar on the bar.
      w.put(F.OWN,turned([x,line(z)+.6,z],UP,[[.008,-.022],[.018,0],[.008,.022]],5))
      if(i%2)w.put(F.OWN,strap(Array.from({length:10},(_,k)=>[x,line(z)+.8+.054*Math.sin(TAU*k/9)-GOING/n/2*-slope,z-GOING/n/2+.054*Math.cos(TAU*k/9)]),.012,.007,[1,0,0]))
    }
    if(!fine)continue
    // A second, lower rail for children, on the inside.
    const y=x-s*.085,low=z=>[y,line(z)+.62,z]
    w.put(F.STEEL,pipe(low(0),low(-GOING),.017,8))
    for(const z of [-GOING*.27,-GOING*.73])w.put(F.DARK_STEEL,tube([[x,line(z)+.55,z],[y+s*.01,line(z)+.55,z],[y,line(z)+.6,z]],.007,6))
  }
}
export function flight(fine){
  const w=new Work()
  treads(w,fine)
  strings(w,fine)
  handrails(w,fine)
  return w.parts
}

// The landing between a platform and the stairs, 7.3 m long: planks in an iron frame.
export function landing(fine){
  const w=new Work(),half=3.655,n=fine?50:12,pitch=2*half/n
  for(let i=0;i<n;i++){
    const x=-half+(i+.5)*pitch,g=fine?.004:.003
    w.put(F.WOOD,slab(x-pitch/2+g,x+pitch/2-g,-.045,fine?((i*7)%5-2)*.001:0,-.52,.52,fine?'':'xXzZ').map(v=>{v[6]+=i*2.9;v[7]+=i*1.3}))
    if(fine)w.put(F.DARK_STEEL,rivets([[x-.03,.002,-.44],[x+.03,.002,-.44],[x-.03,.002,.44],[x+.03,.002,.44]],UP,.0075,5))
  }
  for(const s of [-1,1]){
    const a=[-half,-.17,s*.53],b=[half,-.17,s*.53]
    w.put(F.OWN,beam(a,b,fine?channel(.06,.3).map(([x,y])=>[x*s,y]):[[-.02,-.15],[.02,-.15],[.02,.15],[-.02,.15]]))
    if(fine)w.put(F.OWN,row([-half,-.06,s*.561],[half,-.06,s*.561],36,[0,0,s],.011,5),row([-half,-.28,s*.561],[half,-.28,s*.561],36,[0,0,s],.011,5))
    w.put(F.STEEL,slab(-half,half,-.02,.004,Math.min(s*.52,s*.55),Math.max(s*.52,s*.55)))
  }
  for(let i=0;i<8;i++){
    const x=-half+.04+i*(2*half-.08)/7
    w.put(F.OWN,beam([x,-.12,-.52],[x,-.12,.52],fine?channel(.05,.14):[[-.025,-.07],[.025,-.07],[.025,.07],[-.025,.07]]))
  }
  if(fine)w.put(F.GALVANISED,pipe([-half,-.24,.3],[half,-.24,.3],.02,8))
  return w.parts
}

// A length of railing with balusters, rings and a wooden rail on top.
export function railing(fine){
  const w=new Work(),h=RUN/2,n=fine?9:5
  w.put(F.WOOD,pipe([0,1.03,-h],[0,1.03,h],.031,fine?12:5))
  w.put(F.OWN,slab(-.018,.018,.98,.99,-h,h,'zZ'),slab(-.017,.017,.1,.115,-h,h,'zZ'))
  if(fine)w.put(F.OWN,slab(-.014,.014,.8,.81,-h,h,'zZ'),slab(-.006,.006,0,.09,-h,h,'zZ'))
  even(RUN,n).forEach((z,i)=>{
    const main=i===(n-1)/2
    w.put(F.OWN,main?slab(-.025,.025,0,1,z-.025,z+.025,'yY'):slab(-.008,.008,.11,fine?.8:.98,z-.008,z+.008,'yY'))
    if(!fine)return
    if(main){
      w.put(F.OWN,slab(-.05,.05,0,.014,z-.05,z+.05),slab(-.034,.034,.48,.51,z-.034,z+.034))
      for(const a of [-.036,.036])w.put(F.DARK_STEEL,bolt([a,.014,z-.036],UP,.009),bolt([a,.014,z+.036],UP,.009))
      return
    }
    w.put(F.OWN,turned([0,.46,z],UP,[[.008,-.022],[.017,-.01],[.017,.01],[.008,.022]],6))
  })
  if(fine)for(const z of even(RUN,n-1))w.put(F.OWN,strap(Array.from({length:15},(_,k)=>[0,.89+.068*Math.sin(TAU*k/14),z+.068*Math.cos(TAU*k/14)]),.014,.007,[1,0,0]))
  return w.parts
}

// The way in at the foot of the stairs: two iron posts with globes, a sign between
// them, cresting on top, and a folding gate that is pushed back on both sides.
export function portal(fine){
  const w=new Work(),n=fine?20:8
  for(const s of [-1,1]){
    const at=[s*GLOBE.x,0,0]
    w.put(F.OWN,slab(at[0]-.115,at[0]+.115,0,.34,-.115,.115,'y'),turned(at,UP,(fine
      ?[[.15,.34],[.15,.37],[.12,.4],[.105,.46],[.1,.9],[.12,.93],[.12,.97],[.085,1.02],[.07,2.68],[.09,2.72],[.09,2.76],[.07,2.8],[.07,3.3],[.1,3.34],[.13,3.4],[.13,3.43],[.06,3.46],[.06,3.52],[.1,3.55],[.1,3.57]]
      :[[.15,.34],[.105,.46],[.1,.95],[.075,1.02],[.07,3.3],[.13,3.42],[.08,3.57]]).map(([r,h])=>[r*.78,h-.04]),n))
    if(!fine)continue
    for(const z of [-1,1])w.put(F.OWN,plate([[-.09,.05],[.09,.05],[.09,.29],[-.09,.29]],0,.008,{holes:[[[-.068,.072],[.068,.072],[.068,.268],[-.068,.268]]],back:false}).turned(1,z>0?0:Math.PI).moved(at[0],0,z*.115))
    for(const a of [-.095,.095])for(const z of [-.095,.095])w.put(F.DARK_STEEL,bolt([at[0]+a,.34,z],UP,.012))
    for(let i=0;i<8;i++){const a=TAU*i/8;w.put(F.OWN,slab(-.006,.006,1.02,2.6,.054,.063,'zyY').turned(1,a).moved(at[0],0,0))}
    // The ring that holds the globe, four claws, a finial.
    const g=[at[0],GLOBE.y,0]
    w.put(F.BRASS,turned([g[0],GLOBE.y-GLOBE.r,0],UP,[[.082,-.02],[.09,-.006],[.09,.012],[.078,.022]],n))
    for(let i=0;i<4;i++)w.put(F.OWN,strap(Array.from({length:7},(_,k)=>{const a=-1.05+k*.33;return [(GLOBE.r+.008)*Math.cos(a),(GLOBE.r+.008)*Math.sin(a),0]}),.016,.006).turned(1,TAU*(i+.5)/4).moved(...g))
    w.put(F.BRASS,turned([g[0],g[1]+GLOBE.r,0],UP,[[.03,-.006],[.034,.006],[.014,.02],[.022,.04],[.022,.05],[.006,.075],[0,.09]],12))
  }
  // Sign: a board in a frame with rounded corners.
  w.put(F.TINT,slab(-.79,.79,2.86,3.28,-.045,.045))
  const frame=(z0,z1)=>[slab(-.83,.83,2.82,2.87,z0,z1),slab(-.83,.83,3.27,3.32,z0,z1),slab(-.83,-.78,2.87,3.27,z0,z1),slab(.78,.83,2.87,3.27,z0,z1)]
  w.put(F.OWN,...frame(-.062,.062))
  if(!fine)return w.parts
  for(const s of [-1,1]){
    const z=s*.0465
    for(const [a,b,c,d] of [[-.755,.755,2.892,2.9],[-.755,.755,3.24,3.248],[-.755,-.747,2.9,3.24],[.747,.755,2.9,3.24]])w.put(F.CREAM,slab(a,b,c,d,Math.min(z,s*.044),Math.max(z,s*.044)))
    w.put(F.BRASS,rivets([-.8,-.4,0,.4,.8].flatMap(x=>[[x,2.845,s*.062],[x,3.295,s*.062]]),[0,0,s],.009))
    // Brackets below the sign, scrolls above it.
    w.put(F.OWN,strap(curl([0,0,0],.12,1.35,18,'x',s>0?0:Math.PI,s).map(([x,y])=>[x+s*.62,y+3.47,0]),.026,.01),
      strap(curl([0,0,0],.095,1.3,16,'x',s>0?Math.PI:0,-s).map(([x,y])=>[x+s*.34,y+3.44,0]),.024,.01),
      strap([[s*.82,2.5,0],[s*.76,2.64,0],[s*.64,2.75,0],[s*.46,2.82,0]],.03,.012),strap(curl([0,0,0],.06,1.2,12,'x',Math.PI/2,-s).map(([x,y])=>[x+s*.7,y+2.66,0]),.024,.009))
  }
  w.put(F.OWN,strap([[-.2,3.33,0],[-.17,3.45,0],[-.09,3.56,0],[0,3.6,0],[.09,3.56,0],[.17,3.45,0],[.2,3.33,0]],.028,.011),turned([0,3.6,0],UP,[[.03,0],[.03,.012],[.012,.03],[.024,.056],[.024,.068],[0,.11]],12),
    turned([0,3.44,-.016],[0,0,1],[[.052,0],[.062,.008],[.062,.024],[.052,.032],[0,.032]],16))
  gates(w)
  return w.parts
}
// Lattice gates, folded together against the posts.
function gates(w){
  for(const s of [-1,1])for(const k of [0,1,2,3]){
    const x=s*(.77-k*.034),z=k%2?.03:-.012
    w.put(F.DARK_STEEL,slab(x-.006,x+.006,.12,2.3,z-.011,z+.011))
    if(k>2)continue
    const next=s*(.77-(k+1)*.034),there=k%2?-.012:.03
    for(let i=0;i<6;i++){
      const y=.2+i*.34
      w.put(F.STEEL,flat([x,y,z+.014],[next,y+.3,there+.014],.014,.004),flat([x,y+.3,z-.014],[next,y,there-.014],.014,.004))
    }
  }
  for(const s of [-1,1])w.put(F.BRASS,turned([s*.655,1.05,-.0],[-s,0,0],[[.02,0],[.02,.012],[.012,.02],[.018,.036],[0,.044]],10))
  w.put(F.DARK_STEEL,slab(-.8,.8,2.32,2.35,-.05,.05))
}
