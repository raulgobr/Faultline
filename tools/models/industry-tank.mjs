import {FINISH as F} from '../../src/game/finishes.js'
import {Work,angleL,channelU,flat,span,add,mid,norm,polar} from './industry-work.mjs'

// Oil tanks: the wall in eighths or quarters, stairs that wind up in four flights,
// what is bolted to a wall, and the two kinds of roof. A tank is modelled 34 (or 14)
// metres wide and 15 high and is stretched to its size.
const QUARTER=Math.PI/2,COURSES=6
// A strip round the upright axis, centred on +z. `profile` runs upwards on the outside.
const arc=(w,f,profile,half,n,smooth=false)=>w.turn(f,profile,{n,smooth,from:QUARTER-half,to:QUARTER+half})
const facing=a=>({x:[Math.cos(a),0,-Math.sin(a)],z:[Math.sin(a),0,Math.cos(a)]})

// Thin plates never stay round: they give a little between the welds.
function shell(w,R,H,half,close){
  if(!close)return arc(w,F.OWN,[[R,0],[R,H]],half,Math.round(half*28))
  const nx=30,ny=COURSES*5,swell=(a,y)=>{
    const tier=Math.floor(y/H*COURSES-1e-6),u=(a/half+(tier%2?.5:0))*2,v=y/H*COURSES-tier
    return .014*Math.sin(v*Math.PI)*(Math.sin(u*Math.PI)**2*(.6+.4*Math.sin(tier*2.7+Math.floor(u)*4.1)))
  }
  const point=(a,y)=>{const r=R+swell(a,y);return [Math.sin(a)*r,y,Math.cos(a)*r]}
  const rings=span(-half,half,nx).map(a=>span(0,H,ny).map(y=>{
    const e=.002,k=.02,o=polar(a,1),slopeA=(swell(a+e,y)-swell(a-e,y))/(2*e*R),slopeY=(swell(a,Math.min(H,y+k))-swell(a,Math.max(0,y-k)))/(2*k)
    return [point(a,y),norm(add(add(o,[Math.cos(a),0,-Math.sin(a)],-slopeA),[0,1,0],-slopeY))]
  }))
  w.skin(F.OWN,rings,false)
  // The welds between the courses, and the upright ones, staggered like bricks.
  const bead=.013
  for(let i=1;i<COURSES;i++){
    const y=H*i/COURSES
    arc(w,F.OWN,[[R,y-.022],[R+bead,y-.008],[R+bead,y+.008],[R,y+.022]],half,30,true)
  }
  for(let i=0;i<COURSES;i++)for(const t of i%2?[-.5,.5]:[0]){
    const a=t*half,o=polar(a,1),x=facing(a).x,at=(s,y,r)=>add(polar(a,R+r,y),x,s)
    w.skin(F.OWN,[H*i/COURSES,H*(i+1)/COURSES].map(y=>[[at(-.02,y,0),norm(add(o,x,-1))],[at(0,y,bead),o],[at(.02,y,0),norm(add(o,x))]]),false)
  }
}
// The foot: the plate that sticks out below, and the chairs of the anchor bolts.
function foot(w,R,half,close){
  arc(w,F.DARK_STEEL,[[R,0],[R+.16,0],[R+.16,.03],[R,.03]],half,close?30:10)
  if(!close)return
  arc(w,F.OWN,[[R+.03,.03],[R,.065]],half,30)
  const n=Math.round(half*2*R/2.2)
  for(let i=0;i<n;i++){
    const a=-half+(i+.5)/n*2*half,{x,z}=facing(a),o=polar(a,R+.1)
    for(const s of [-1,1])w.box(F.TINT,add(add(o,[0,.17,0]),x,s*.075),[.014,.28,.2],{x,z,skip:'-y+y-z'})
    w.box(F.TINT,add(o,[0,.32,0]),[.2,.025,.22],{x,z,skip:'-z'})
    w.tube(F.STEEL,add(o,z,.02,0),add(add(o,z,.02),[0,.42,0]),.018,{n:6})
    w.bolt(F.STEEL,add(add(o,z,.02),[0,.333,0]),[0,1,0],.034,.04)
  }
}
// The gangway below the rim of a tank whose roof floats, with its railing.
const WALK=.55
function gangway(w,R,H,half,close){
  const y=H-WALK,out=R+.78,n=close?30:12,arms=Math.round(half*2*R/(close?1.15:2.3))
  arc(w,F.GALVANISED,[[out-.02,y],[R,y]],half,n)
  arc(w,F.DARK_STEEL,[[R,y-.03],[out-.02,y-.03]],half,n)
  arc(w,F.TINT,[[out-.02,y-.17],[out,y-.17],[out,y+.16],[out-.008,y+.16],[out-.008,y+.004]],half,n)
  for(const [h,t] of [[1.1,.026],[.62,.02]])arc(w,F.TINT,Array.from({length:close?7:5},(_,k)=>{
    const b=-k/(close?6:4)*Math.PI*2-Math.PI/2
    return [out-.02+Math.cos(b)*-t,y+h+Math.sin(b)*t]
  }).reverse(),half,n,true)
  for(let i=0;i<arms;i++){
    const a=-half+(i+.5)/arms*2*half,{x,z}=facing(a)
    w.tube(F.TINT,polar(a,out-.02,y),polar(a,out-.02,y+1.1),.024,{n:close?6:4})
    // Below, a bracket: a bar out and a strut back to the wall.
    w.bar(F.TINT,flat(.05,.09),polar(a,R,y-.075),polar(a,out-.03,y-.075))
    w.bar(F.TINT,close?angleL(.06,.06,.008):flat(.05,.05),polar(a,R,y-.95),polar(a,out-.2,y-.1),{up:x})
    if(!close)continue
    w.box(F.TINT,polar(a,R+.012,y-.55),[.2,1.05,.014],{x,z,skip:'-z'})
    for(const [s,h] of [[-1,-.95],[1,-.95],[-1,-.12],[1,-.12]])w.bolt(F.STEEL,add(polar(a,R+.02,y+h),x,s*.07),z,.016,.012)
  }
  if(close)for(let k=1;k<9;k++)arc(w,F.GAP,[[R+k*.084+.014,y+.003],[R+k*.084-.014,y+.003]],half,n)
}
// Cooling water: a red ring of pipe with a spray head every metre and a half.
function drencher(w,R,y,half,close){
  const n=close?30:12,t=.045,sides=close?7:4,r=R+.3
  arc(w,F.RED,Array.from({length:sides+1},(_,k)=>{const b=Math.PI*2*k/sides;return [r+Math.sin(b)*t,y-Math.cos(b)*t]}),half,n,true)
  const heads=Math.round(half*2*R/1.6)
  for(let i=0;close&&i<heads;i++){
    const a=-half+(i+.5)/heads*2*half,p=polar(a,r-.02,y)
    w.tube(F.BRASS,p,polar(a,r-.09,y-.09),.016,{n:5})
    w.turn(F.BRASS,[[.012,0],[.045,.03],[.045,.036]],{at:polar(a,r-.09,y-.09),axis:norm(add(polar(a,-1),[0,-1,0])),n:7})
    if(i%2)w.bar(F.GALVANISED,flat(.04,.012),polar(a,R,y+.02),polar(a,r+.05,y+.02))
  }
}
export function wall({R,H,half,floating}){
  return close=>{
    const w=new Work()
    shell(w,R,H,half,close)
    foot(w,R,half,close)
    // A ring of angle iron keeps the wall round, another one closes the rim.
    for(const [y,k] of [[H*.5,.13],[H-.02,.09]])arc(w,F.TINT,[[R,y-.012],[R+k,y-.012],[R+k,y+.012],[R,y+.012]],half,close?30:10)
    arc(w,F.TINT,[[R+.1,H*.5-.1],[R+.13,H*.5-.1],[R+.13,H*.5]],half,close?30:10)
    arc(w,F.DARK_STEEL,[[R-.012,H],[R-.012,H-1]],half,close?30:10)
    if(floating){gangway(w,R,H,half,close);drencher(w,R,H-1.75,half,close)}
    else drencher(w,R,H-.35,half,close)
    return w.parts()
  }
}

// The stairs keep clear of the gangway, at whose edge they end.
// A quarter of them, from the angle 0 on: eighteen treads between two
// stringers that stand on brackets, .2875 radians further and 3.75 m higher.
export const FLIGHT={turn:.2875,rise:3.75,steps:18}
export function stair(close){
  const w=new Work(),{turn,rise,steps}=FLIGHT,r0=17.84,r1=18.66,a=t=>turn*t,y=t=>rise*t,n=close?36:12
  const at=(t,r,h)=>polar(a(t),r,y(t)+h)
  // Stringers as deep as a hand is long, with a flange on the upper edge.
  for(const [r,s] of [[r0,-1],[r1,1]]){
    const face=(f,rr,n0,n1)=>w.skin(f,span(0,1,n).map(t=>[[at(t,rr,-.2),[Math.sin(a(t))*n0,0,Math.cos(a(t))*n0]],[at(t,rr,.1),[Math.sin(a(t))*n1,0,Math.cos(a(t))*n1]]]),false)
    face(F.TINT,r+.008*s,s,s);face(F.TINT,r-.008*s,-s,-s)
    w.skin(F.TINT,span(0,1,n).map(t=>[[at(t,r-.03,.1),[0,1,0]],[at(t,r+.03,.1),[0,1,0]]]),false)
    w.skin(F.TINT,span(0,1,n).map(t=>[[at(t,r-.03,-.2),[0,-1,0]],[at(t,r+.03,-.2),[0,-1,0]]]),false)
  }
  for(let i=0;i<steps;i++){
    const t=(i+.5)/steps,{x,z}=facing(a(t)),p=polar(a(t),(r0+r1)/2,y(t)),wide=r1-r0-.02
    w.box(F.GALVANISED,add(p,[0,-.018,0]),[.27,.035,wide],{x,z,skip:'-z+z'})
    w.box(F.TINT,add(add(p,[0,-.012,0]),x,-.14),[.02,.05,wide],{x,z,skip:'-z+z'})
    if(!close)continue
    for(let k=0;k<6;k++){
      const c=add(add(p,x,-.1+k*.04),[0,.0015,0]),u=k%2?.36:.38
      w.face(F.GAP,[[-.011,-u],[.011,-u],[.011,u],[-.011,u]].map(([b,d])=>add(add(c,x,b),z,d)),[0,1,0])
    }
    for(const s of [-1,1])for(const d of [-.08,.08])w.bolt(F.STEEL,add(add(add(p,z,s*(wide/2+.02)),x,d),[0,-.03,0]),z.map(v=>v*s),.013,.01)
  }
  // Posts, two rails, and the knees that carry the outer stringer.
  const posts=close?9:4,tube=(h,k,sides)=>w.skin(F.TINT,span(0,1,n).map(t=>Array.from({length:sides},(_,j)=>{
    const b=j/sides*Math.PI*2,o=polar(a(t),1),m=[o[0]*Math.cos(b),Math.sin(b),o[2]*Math.cos(b)]
    return [add(at(t,r1+.02,h),m,k),m]
  })))
  tube(1.05,.026,close?7:4);tube(.58,.02,close?6:3)
  for(let i=0;i<posts;i++)w.tube(F.TINT,at(i/posts,r1+.02,-.12),at(i/posts,r1+.02,1.05),.022,{n:close?6:4})
  for(const t of close?[.08,.33,.58,.83]:[.33,.83]){
    w.bar(F.TINT,close?angleL(.07,.07,.009):flat(.06,.06),at(t,16.98,-.25),at(t,r1+.03,-.25))
    w.bar(F.TINT,close?angleL(.06,.06,.008):flat(.05,.05),at(t,16.98,-1.0),at(t,r1-.15,-.26))
    const {x,z}=facing(a(t))
    if(close)w.box(F.TINT,at(t,17.012,-.62),[.18,.9,.014],{x,z,skip:'-z'})
  }
  return w.parts()
}

// What the wall has at its foot, all of it bolted: the manhole with its davit, the
// line that empties the tank, a drain, a plate with the sign for fire.
export function fittings(close){
  const w=new Work(),n=close?28:14,Z=[0,0,1]
  w.turn(F.OWN,[[.62,-.25],[.62,.02],[.4,.02]],{at:[0,.95,0],axis:Z,n})
  w.turn(F.OWN,[[.38,0],[.38,.26],[.52,.26],[.52,.3]],{at:[0,.95,0],axis:Z,n})
  w.turn(F.TINT,[[.52,.308],[.52,.35],[.5,.355],[0,.355]],{at:[0,.95,0],axis:Z,n})
  w.pipe(F.TINT,[[.62,.4,.3],[.62,1.72,.3],[0,1.72,.42],[0,1.5,.42]],.026,{n:close?7:4,bend:.14})
  // The line out of the tank, a slide valve in it, and down into the ground.
  const y=.62
  w.pipe(F.OWN,[[-1.55,y,-.2],[-1.55,y,.32]],.17,{n:close?18:10})
  w.pipe(F.GALVANISED,[[1.5,.42,-.2],[1.5,.42,.42],[1.5,0,.42]],.055,{n:close?10:6})
  w.turn(F.OWN,[[.36,-.25],[.36,.02],[.19,.02]],{at:[-1.55,y,0],axis:Z,n})
  w.flanges(F.GREY,[-1.55,y,.3],Z,.17,{n:close?20:10,bolts:close?F.STEEL:null,studs:10})
  w.wheel(F.RED,[1.5,.72,.42],[0,1,0],.09,{n:close?14:8})
  w.tube(F.BRASS,[1.5,.42,.42],[1.5,.74,.42],.02,{n:5})
  w.box(F.WHITE,[2.05,1.55,.04],[.56,.42,.012]);w.box(F.ORANGE,[2.05,1.55,.05],[.27,.27,.008],{x:[.707,.707,0],y:[-.707,.707,0]})
  if(!close)return w.parts()
  w.bolts(F.STEEL,[0,.95,.355],Z,.455,20,.022)
  w.bolts(F.STEEL,[0,.95,.255],[0,0,-1],.455,20,.022)
  for(const s of [-1,1])w.pipe(F.STEEL,[[s*.1,.95,.35],[s*.1,.95,.43],[s*.1,1.12,.43],[s*.1,1.12,.35]],.012,{n:6,bend:.03})
  w.turn(F.GAP,[[.09,.056],[0,.056]],{at:[2.05,1.55,0],axis:Z,n:4});w.turn(F.GAP,[[.05,.0575],[0,.0575]],{at:[2.05,1.63,0],axis:Z,n:3})
  for(const [x,h] of [[1.81,1.38],[2.29,1.38],[1.81,1.72],[2.29,1.72]])w.bolt(F.STEEL,[x,h,.046],Z,.011,.006)
  for(const s of [-1,1])w.box(F.GALVANISED,[2.05+s*.2,1.55,.015],[.04,.5,.04])
  w.turn(F.STEEL,[[.03,-.03],[.045,0],[.03,.03]],{at:[1.5,.42,.2],axis:Z,n:8,smooth:true})
  // Its earthing cable.
  w.pipe(F.COPPER,[[.95,.02,.2],[.95,.35,.06],[.95,.5,.02]],.012,{n:5,bend:.12});w.bolt(F.BRASS,[.95,.5,.03],Z,.02)
  return w.parts()
}
// Lines up the wall: foam for the fire brigade with its chamber below the rim, a pipe
// for samples, and the board that shows how full the tank is.
export function risers(close){
  const w=new Work(),n=close?10:6,H=15
  for(const x of [-.55,-.3])w.pipe(F.RED,[[x,.55,.62],[x,.55,.2],[x,H-1.5,.2]],.05,{n,bend:.16})
  for(const x of [-.55,-.3])w.turn(F.BRASS,[[.05,0],[.075,.02],[.075,.09],[.05,.1],[0,.1]],{at:[x,.55,.6],axis:[0,0,1],n})
  w.box(F.RED,[-.42,H-1.25,.2],[.5,.5,.34]);w.pipe(F.RED,[[-.42,H-1.02,.2],[-.42,H-.55,.2],[-.42,H-.55,-.1]],.09,{n,bend:.2})
  w.box(F.WHITE,[.38,H*.5,.1],[.34,H-3,.018],{skip:'-z'})
  w.box(F.RED,[.38,H*.38,.115],[.5,.12,.012]);w.tube(F.STEEL,[.38,H*.38,.12],[.38,H-1.2,.12],.006,{n:3})
  w.tube(F.GALVANISED,[.72,.4,.12],[.72,H-.8,.12],.04,{n})
  for(let y=1.6;y<H-1.6;y+=2.4){
    w.box(F.GALVANISED,[-.42,y,.09],[.5,.05,.18]);w.box(F.GALVANISED,[.55,y,.04],[.5,.05,.08])
    if(!close)continue
    for(const x of [-.55,-.3])w.turn(F.STEEL,[[.052,-.02],[.058,-.02],[.058,.02],[.052,.02]],{at:[x,y,.2],n})
  }
  // The scale: a long mark every metre, short ones between.
  for(let y=2;y<H-1.6;y+=close?.25:1){
    const whole=Math.abs(y-Math.round(y))<.01
    w.box(F.BLACK,[.38-(whole?.05:.1),y,.111],[whole?.22:.12,.035,.004],{skip:'-z-x+x-y+y'})
  }
  if(close){
    w.wheel(F.STEEL,[.38,H-1.15,.12],[0,0,1],.07,{n:10,spokes:3});w.wheel(F.RED,[.72,1.25,.2],[0,0,1],.09,{n:12})
    w.turn(F.BRASS,[[.04,-.09],[.06,-.05],[.06,.05],[.04,.09]],{at:[.72,1.25,.12],n:8,smooth:true})
    for(const x of [-.6,-.24])for(const h of [-1.42,-1.08])w.bolt(F.STEEL,[x,H+h,.37],[0,0,1],.014)
  }
  return w.parts()
}

// The roof that floats: a ring of pontoons, plates in the middle, legs for the day the
// tank is empty, and a rubber seal against the wall.
export function floating(close){
  const w=new Work(),n=close?96:40,R=16.75
  w.turn(F.RUBBER,[[R-.28,.12],[R-.1,.3],[R+.02,.26]].reverse(),{n,smooth:true})
  w.turn(F.OWN,[[R-.3,.3],[R-.32,.42],[14.2,.36],[14.2,.1]],{n})
  w.turn(F.OWN,[[14.2,.1],[.9,.04],[.9,-.2],[0,-.2]],{n})
  w.turn(F.GREY,[[R-1,.42],[R-1,.75]],{n});w.turn(F.GREY,[[R-1.02,.75],[R-1.02,.42]],{n})
  const pontoons=close?20:12
  for(let i=0;i<pontoons;i++){
    const a=i/pontoons*Math.PI*2,b=a+Math.PI/pontoons,{x,z}=facing(a)
    w.box(F.OWN,polar(a,15.3,.405),[.05,.03,2.2],{x,z,skip:'-y-z+z'})
    w.turn(F.TINT,[[.32,.3],[.32,.58],[.36,.58],[.36,.62],[0,.66]],{at:polar(b,15.1),n:close?14:8})
    w.tube(F.GALVANISED,polar(b+.06,14.7,.3),polar(b+.06,14.7,1.05),.05,{n:close?8:5,caps:'b'})
  }
  for(const [r,k] of [[5,6],[10,12]])for(let i=0;i<k;i++){
    const p=polar((i+.5)/k*Math.PI*2,r)
    w.tube(F.GALVANISED,p,add(p,[0,.95,0]),.05,{n:close?8:4,caps:'b'})
    if(close)w.turn(F.DARK_STEEL,[[.22,.075],[.22,.1],[.05,.1]],{at:p,n:10})
  }
  // The welds of the plates, and the rails on which the ladder rolls.
  for(let i=0;close&&i<24;i++){
    const a=i/24*Math.PI*2,{x,z}=facing(a)
    w.box(F.DARK_STEEL,polar(a,7.6,.075),[.05,.012,13],{x,z,skip:'-y-z+z'})
  }
  for(const s of [-1,1])w.bar(F.DARK_STEEL,flat(.08,.12),[1,.2,s*.45],[13.5,.2,s*.45])
  return w.parts()
}
// A shallow cone of plates, welded over rafters, with everything that breathes.
export function cone(close){
  const w=new Work(),R=8.15,H=1.2,n=close?48:28,y=r=>H*(1-r/R)
  w.turn(F.OWN,[[R,0],[.5,y(.5)],[0,y(.5)]],{n})
  w.turn(F.TINT,[[R,-.1],[R+.05,-.1],[R+.05,.03],[R-.1,.05]],{n})
  for(let i=0;i<(close?24:12);i++){
    const a=i/(close?24:12)*Math.PI*2,p=polar(a,R-.05,y(R-.05)+.012),q=polar(a,.7,y(.7)+.012)
    w.bar(F.TINT,flat(.045,.02),p,q)
  }
  // The vent in the middle, a hatch, two valves that breathe, and the way to them.
  w.turn(F.GALVANISED,[[.3,H-.1],[.3,H+.55],[.52,H+.55],[.52,H+.62],[0,H+.85]],{n:close?20:10})
  for(const [a,r] of [[.7,3.4],[2.5,3.4]]){
    const p=polar(a,r,y(r))
    w.turn(F.GREY,[[.16,0],[.16,.5],[.27,.5],[.27,.56],[.2,.62],[.2,.8],[.32,.84],[0,1]],{at:p,n:close?16:8})
    if(close)w.bolts(F.STEEL,add(p,[0,.56,0]),[0,1,0],.235,8,.014)
  }
  const hatch=polar(-1.2,5.6,y(5.6))
  w.turn(F.TINT,[[.4,0],[.4,.32],[.5,.32],[.5,.36],[0,.4]],{at:hatch,n:close?20:10})
  if(close)w.bolts(F.STEEL,add(hatch,[0,.37,0]),[0,1,0],.45,14,.016)
  for(const s of [-1,1])w.bar(F.GALVANISED,flat(.05,.03),polar(.02*s+3.6,R-.2,y(R-.2)+.13),polar(.2*s+3.6,1,y(1)+.13))
  for(let i=0;i<(close?26:9);i++){
    const r=R-.3-i*(R-1.4)/(close?26:9),{x,z}=facing(3.6)
    w.box(F.GALVANISED,polar(3.6,r,y(r)+.12),[.62,.02,close?.2:.5],{x,z,skip:'-y'})
  }
  return w.parts()
}
