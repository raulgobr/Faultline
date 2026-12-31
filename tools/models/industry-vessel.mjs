import {FINISH as F} from '../../src/game/finishes.js'
import {Work,angleL,flat,span,add,mid,norm,polar,sub} from './industry-work.mjs'
import {clad} from './industry-rack.mjs'

// Vessels under pressure: the legs of a gas sphere and all that sits on its ball, the
// long bullets on their saddles, and the trim of a distillation column.
const Y=[0,1,0],Z=[0,0,1]
const facing=a=>({x:[Math.cos(a),0,-Math.sin(a)],z:[Math.sin(a),0,Math.cos(a)]})

// Two legs of a sphere of 19 m and the crossed rods between them. The lower half of a
// leg is cased in concrete, so that a fire on the ground does not fold it.
export function legs(close){
  const w=new Work(),n=close?16:9,at=[-1,1].map(s=>polar(s*Math.PI/8,9.12))
  for(const p of at){
    w.plinth(F.CONCRETE,p,[1.5,.62,1.5],.07)
    w.turn(F.CONCRETE,[[.5,.7],[.5,5.2],[.32,5.4]],{at:p,n})
    w.tube(F.OWN,add(p,[0,5.3,0]),add(p,[0,12.1,0]),.31,{n})
    w.turn(F.OWN,[[.62,.62],[.62,.68],[.45,.68]],{at:p,n})
    if(!close)continue
    w.bolts(F.STEEL,add(p,[0,.68,0]),Y,.555,8,.04)
    w.turn(F.OWN,[[.31,7],[.34,7.03],[.31,7.06]],{at:p,n,smooth:true})
    w.box(F.OWN,add(p,[0,11.5,0]),[.03,1.6,1.1],{...facing(p[0]>0?Math.PI/8:-Math.PI/8)})
    w.box(F.COPPER,add(p,[.52,.5,0]),[.006,.9,.04])
  }
  const [a,b]=at,gusset=(p,y,o)=>w.plate(F.OWN,[add(p,[0,y-.3,0]),add(p,[0,y+.3,0]),add(add(p,[0,y+.12,0]),o,.75),add(add(p,[0,y-.12,0]),o,.75)],.03)
  const way=norm(sub(b,a))
  for(const [p,q,o] of [[a,b,way],[b,a,way.map(v=>-v)]]){
    const from=add(add(p,[0,5.9,0]),o,.6),to=add(add(q,[0,11.1,0]),o,-.6)
    w.tube(F.GALVANISED,from,to,.055,{n:close?8:5})
    gusset(p,5.9,o);gusset(q,11.1,o.map(v=>-v))
    if(!close)continue
    // Forks and a turnbuckle, with which the rods are tightened.
    for(const t of [.03,.97]){w.tube(F.STEEL,mid(from,to,t-.03),mid(from,to,t+.03),.09,{n:8});w.bolt(F.STEEL,add(t<.5?from:to,polar(0,.07)),Z,.05)}
    w.tube(F.STEEL,mid(from,to,.3),mid(from,to,.36),.095,{n:6})
  }
  w.tube(F.OWN,add(a,[0,5.7,0]),add(b,[0,5.7,0]),.12,{n:close?10:6})
  return w.parts()
}
// Round the ball: the welds of its petals, three rings that cool it, a gangway at the
// equator and the stairs over its back.
export function ball(close){
  const w=new Work(),R=9.5,rows=close?28:14,on=(a,b,r)=>[Math.sin(a)*Math.cos(b)*r,Math.sin(b)*r,Math.cos(a)*Math.cos(b)*r]
  for(let i=0;i<14;i++){
    const a=i/14*Math.PI*2,{x}=facing(a)
    w.skin(F.OWN,span(-1.25,1.25,rows).map(b=>[-.05,0,.05].map(s=>[add(on(a,b,R+(s?0:.02)),x,s),norm(add(on(a,b,1),x,s*12))])),false)
  }
  for(const b of [-.72,.72])w.turn(F.OWN,[[Math.cos(b-.006)*R,Math.sin(b-.006)*R],[Math.cos(b)*(R+.02),Math.sin(b)*(R+.02)],[Math.cos(b+.006)*R,Math.sin(b+.006)*R]],{n:close?72:36,smooth:true})
  // The gangway.
  const n=close?72:36
  w.turn(F.GALVANISED,[[R+1,.02],[R-.02,.02]],{n});w.turn(F.DARK_STEEL,[[R-.02,-.02],[R+1,-.02]],{n})
  w.turn(F.YELLOW,[[R+1,-.16],[R+1.03,-.16],[R+1.03,.16],[R+1.015,.16]],{n})
  for(const [h,t] of [[1.1,.03],[.58,.024]])w.turn(F.YELLOW,Array.from({length:close?7:5},(_,k)=>{const b=k/(close?6:4)*Math.PI*2;return [R+1.01+Math.sin(b)*t,h-Math.cos(b)*t]}),{n,smooth:true})
  for(let i=0;i<(close?36:18);i++){
    const a=i/(close?36:18)*Math.PI*2,p=polar(a,R+1.01)
    w.tube(F.YELLOW,p,add(p,[0,1.1,0]),.026,{n:close?6:4})
    w.bar(F.YELLOW,flat(.06,.1),polar(a,R-.05,-.08),polar(a,R+1,-.08))
    if(close||i%2)w.bar(F.YELLOW,flat(.05,.05),polar(a,R-.1,-1),polar(a,R+.9,-.12))
  }
  // Pipes with spray heads.
  for(const b of [.95,.35,-.5]){
    const r=Math.cos(b)*(R+.35),y=Math.sin(b)*(R+.35),t=.05
    w.turn(F.RED,Array.from({length:close?7:5},(_,k)=>{const c=k/(close?6:4)*Math.PI*2;return [r+Math.sin(c)*t,y-Math.cos(c)*t]}),{n,smooth:true})
    for(let i=0;i<(close?24:8);i++){
      const a=i/(close?24:8)*Math.PI*2,p=on(a,b,R+.35)
      w.tube(F.RED,p,on(a,b,R),.018,{n:4})
      if(close)w.turn(F.BRASS,[[.014,0],[.05,.04],[.05,.048]],{at:on(a+.03,b,R+.31),axis:on(a,b,-1),n:7})
    }
  }
  // Steps from the gangway to the top. Their railing follows the curve.
  const steps=34,back=2.2,{x}=facing(back),deg=i=>Math.asin(Math.min(.985,i/steps*.985))
  for(let i=1;i<=steps;i++){
    const b=deg(i),p=on(back,b,R+.16),deep=Math.min(.6,.12+.5*Math.sin(b)**3)
    w.box(F.GALVANISED,p,[.8,.035,Math.max(.2,deep)],{...facing(back),skip:close?'':'-x+x'})
  }
  for(const s of [-1,1])for(const [h,t] of [[.18,.05],[1.15,.024],[.68,.02]]){
    const path=span(0,steps,close?20:8).map(i=>add(on(back,deg(i),R+.1),add(add([0,0,0],Y,h*.75),add(on(back,deg(i),h*.25),x,s*.43))))
    w.pipe(F.YELLOW,path,t,{n:close?6:4,bend:.4,steps:1})
  }
  for(let i=0;i<=steps;i+=close?3:8)for(const s of [-1,1]){const p=add(on(back,deg(i),R+.12),x,s*.43);w.tube(F.YELLOW,p,add(add(p,Y,.87),on(back,deg(i),.29)),.02,{n:close?6:4})}
  // On top: a manhole, two safety valves with their stacks. Below: the outlet.
  w.turn(F.GREY,[[.45,R-.1],[.45,R+.45],[.6,R+.45],[.6,R+.58],[0,R+.58]],{n:close?24:12})
  if(close)w.bolts(F.STEEL,[0,R+.58,0],Y,.525,16,.026)
  for(const s of [-1,1]){
    w.tube(F.GREY,[s*1.1,R-.2,.5],[s*1.1,R+.9,.5],.11,{n:close?12:6});w.turn(F.RED,[[.11,0],[.2,.1],[.2,.5],[.1,.62],[.06,.9],[0,.9]],{at:[s*1.1,R+.9,.5],n:close?14:7})
    w.pipe(F.GALVANISED,[[s*1.1,R+1.2,.5],[s*1.1,R+1.2,1],[s*1.1,R+3.6,1]],.13,{n:close?12:6,bend:.2})
  }
  w.tube(F.GREY,[0,-R+.1,0],[0,-R-1.1,0],.2,{n:close?16:8});w.flanges(F.GREY,[0,-R-.55,0],Y,.2,{n:close?16:8,bolts:close?F.STEEL:null})
  w.pipe(F.GALVANISED,[[0,-R-1,0],[0,-R-1.35,0],[7,-R-1.35,0]],.2,{n:close?16:8,bend:.35})
  return w.parts()
}

// Everything on and under a bullet of 21 by 3.6 m but the shell between its ends.
export function bullet(close){
  const w=new Work(),r=1.8,y0=3.3,n=close?40:20,X=[1,0,0],end=9.42
  for(const s of [-1,1])w.turn(F.OWN,span(0,1,close?9:5).map(t=>[r*Math.cos(t*Math.PI/2),Math.sin(t*Math.PI/2)*1.08]),{at:[s*end,y0,0],axis:[s,0,0],n,smooth:true})
  for(const x of [-end,-6.2,-3.1,0,3.1,6.2,end])w.turn(F.OWN,[[r,-.03],[r+.014,-.01],[r+.014,.01],[r,.03]],{at:[x,y0,0],axis:X,n,smooth:true})
  for(const s of [-1,1]){
    const x=s*6.3,half=.98
    w.plinth(F.CONCRETE,[x,0,0],[1.1,1.15,3.4],.06)
    // The saddle: a plate bent round the belly, ribs under it.
    const from=-Math.PI/2-half,sides=span(0,1,close?20:10).map(t=>-Math.PI/2+(t*2-1)*half)
    for(const [rr,k] of [[r+.03,1]])w.skin(F.GREY,sides.map(a=>[-.42,.42].map(d=>[[x+d,y0+Math.sin(a)*rr,Math.cos(a)*rr],[0,Math.sin(a)*k,Math.cos(a)*k]])),false)
    for(const z of [-1.35,-.7,0,.7,1.35]){const top=y0-Math.sqrt((r+.03)**2-z*z);w.box(F.GREY,[x,(1.2+top)/2,z],[.7,top-1.2,.03],{skip:'-y+y'})}
    w.box(F.GREY,[x,1.6,0],[.03,.75,2.7],{skip:'-y+y'});w.box(F.GREY,[x,1.18,0],[1,.05,3.2])
    if(close)for(const d of [-.4,.4])for(const z of [-1.45,-.35,.35,1.45])w.bolt(F.STEEL,[x+d,1.205,z],Y,.035,.04)
  }
  const top=y0+r
  // Manhole, two relief valves, the pipe that drenches it.
  w.turn(F.GREY,[[.34,-.12],[.34,.3],[.48,.3],[.48,.42],[0,.42]],{at:[-1.6,top,0],n:close?22:12})
  if(close)w.bolts(F.STEEL,[-1.6,top+.42,0],Y,.42,14,.022)
  for(const x of [2.6,4]){
    w.turn(F.GREY,[[.1,-.1],[.1,.3],[.17,.3],[.17,.4]],{at:[x,top,0],n:close?12:7});w.turn(F.RED,[[.12,.4],[.16,.5],[.16,.8],[.08,.92],[.05,1.1],[0,1.1]],{at:[x,top,0],n:close?12:7})
    w.pipe(F.GALVANISED,[[x,top+.65,0],[x,top+.65,.35],[x,top+2.2,.35]],.085,{n:close?10:6,bend:.12})
  }
  w.tube(F.RED,[-9.4,top+.32,-.5],[9.4,top+.32,-.5],.045,{n:close?8:5})
  for(let x=-9;x<9.2;x+=close?1.5:4.5){w.tube(F.RED,[x,top+.32,-.5],[x,top-.08,-.5],.016,{n:4});if(close)w.turn(F.BRASS,[[.012,0],[.045,.035],[.045,.04]],{at:[x,top+.28,-.45],axis:[0,-1,.5],n:7})}
  // A gangway along the top, with rails on both sides, and the ladder up to it.
  w.box(F.GALVANISED,[-4.6,top+.12,.62],[7.6,.04,.75]);for(const s of [-1,1])w.box(F.YELLOW,[-4.6,top+.09,.62+s*.39],[7.6,.16,.02])
  for(const z of [.25,1.0])for(const h of [.6,1.1])w.tube(F.YELLOW,[-8.4,top+.12+h,z],[-.8,top+.12+h,z],.022,{n:close?6:4})
  for(let x=-8.4;x<-.7;x+=1.9)for(const z of [.25,1.0])w.tube(F.YELLOW,[x,top+.1,z],[x,top+1.22,z],.022,{n:close?6:4})
  for(let x=-8;x<-1;x+=1.75)w.bar(F.YELLOW,flat(.05,.05),[x,top+.05,1],[x,y0+r*.72,r*.69])
  for(const s of [-1,1])w.box(F.YELLOW,[-8.75,2.7,2.05+s*.22],[.05,5.4,.012],{skip:'-y+y'})
  for(let y=.3;y<5.3;y+=close?.3:.6)w.tube(F.GALVANISED,[-8.75,y,1.83],[-8.75,y,2.27],.012,{n:close?5:3})
  // The outlet below, a valve in it, and the gauge at the end.
  w.pipe(F.GREY,[[3.2,y0-r+.05,0],[3.2,.75,0],[3.2,.75,2.5]],.11,{n:close?12:7,bend:.22})
  w.flanges(F.GREY,[3.2,.75,.8],Z,.11,{n:close?14:8,bolts:close?F.STEEL:null,studs:8});w.wheel(F.RED,[3.2,1.2,1.4],Y,.2,{n:close?16:9,spokes:4});w.tube(F.STEEL,[3.2,.75,1.4],[3.2,1.24,1.4],.025,{n:6})
  w.turn(F.GREY,[[.11,-.22],[.2,-.14],[.2,.14],[.11,.22]],{at:[3.2,.75,1.4],axis:Z,n:close?14:8,smooth:true})
  w.tube(F.STEEL,[-10.62,2.3,.5],[-10.62,4.3,.5],.03,{n:6});w.box(F.WHITE,[-10.66,3.3,.5],[.02,1.7,.14])
  for(const y of [2.4,4.2])w.tube(F.STEEL,[-10.62,y,.5],[-9.9,y,.5],.025,{n:5})
  for(let y=2.6;close&&y<4.1;y+=.1)w.box(F.RED,[-10.672,y,.5],[.004,.045,.1],{skip:'+x-y+y-z+z'})
  w.box(F.ALUMINIUM,[-10.35,3.3,-.5],[.02,.3,.42],{x:norm([1,0,-.28]),z:norm([.28,0,1])})
  if(close)w.box(F.COPPER,[-6.3,.75,1.72],[.04,1,.006])
  return w.parts()
}

// Nine metres of a column four metres wide: bands over the insulation, sheet laps, a
// manhole with its davit, stubs, a gauge glass and the small pipes that run down it.
export function column(close){
  const w=new Work(),r=2,n=close?48:20,laps=close?8:4
  for(let i=0;i<laps;i++){
    const y=9*(i+.5)/laps
    w.turn(F.ALUMINIUM,[[r,y-.03],[r+.018,y-.03],[r+.018,y+.03],[r,y+.03]],{n})
    if(!close)continue
    w.box(F.STEEL,polar(.5+i,r+.03,y),[.12,.045,.03],facing(.5+i))
    // Sheets overlap upright as well, not twice at the same place.
    for(const k of [0,1,2,3])w.box(F.OWN,polar(i*.7+k*1.571,r+.004,y+.56),[.03,1.06,.012],{...facing(i*.7+k*1.571),skip:'-z-y+y'})
  }
  const man=1.05,o=polar(man,1),put=(a,y,d)=>polar(a,r+d,y)
  w.turn(F.OWN,[[.52,-.1],[.52,.04],[.33,.04]],{at:put(man,3.2,0),axis:o,n:close?26:12});w.turn(F.GREY,[[.31,0],[.31,.3],[.44,.3],[.44,.36],[.44,.43],[0,.43]],{at:put(man,3.2,0),axis:o,n:close?26:12})
  w.pipe(F.TINT,[add(put(man,2.8,.3),facing(man).x,.52),add(put(man,3.95,.3),facing(man).x,.52),put(man,3.95,.4),put(man,3.7,.4)],.024,{n:close?7:4,bend:.12})
  if(close){w.bolts(F.STEEL,put(man,3.2,.43),o,.385,16,.02);w.pipe(F.STEEL,[add(put(man,3.2,.42),facing(man).x,-.12),add(put(man,3.2,.52),facing(man).x,-.12),add(put(man,3.2,.52),facing(man).x,.12),add(put(man,3.2,.42),facing(man).x,.12)],.012,{n:6,bend:.03})}
  // Stubs with flanges, one closed, one with a pipe that leaves.
  for(const [a,y,k] of [[2.5,6.3,.16],[-2.6,2.1,.13],[3.4,4.4,.1]]){
    const d=polar(a,1)
    w.tube(F.OWN,put(a,y,-.1),put(a,y,.42),k,{n:close?14:8});w.flanges(F.GREY,put(a,y,.42),d,k,{n:close?16:8,bolts:close?F.STEEL:null,studs:8})
    w.turn(F.GREY,[[k*1.5,.05],[k*1.5,.09],[0,.09]],{at:put(a,y,.42),axis:d,n:close?16:8})
  }
  // Gauge glass between two cocks.
  const g=-.9
  for(const y of [2.2,4])w.tube(F.STEEL,put(g,y,-.05),put(g,y,.22),.026,{n:close?7:4})
  w.box(F.GREY,put(g,3.1,.22),[.11,1.7,.07],facing(g));w.box(F.WINDOW,put(g,3.1,.258),[.045,1.5,.006],{...facing(g),skip:'-z'})
  if(close)for(const y of [2.2,4])w.wheel(F.RED,add(put(g,y,.3),[0,0,0]),polar(g,1),.05,{n:10,spokes:3})
  // Three small pipes with their clamps, and a conduit to the thermometers.
  const run=-2.15,{x}=facing(run)
  for(const [s,k,f] of [[-.16,.05,F.GALVANISED],[0,.035,F.COPPER],[.15,.045,F.RED]])w.tube(f,add(put(run,0,.16),x,s),add(put(run,9,.16),x,s),k,{n:close?8:4})
  for(let y=1;y<9;y+=2)w.box(F.GALVANISED,put(run,y,.09),[.5,.05,.2],{...facing(run),skip:'-z'})
  for(const y of close?[1.5,3.6,5.5,7.4]:[]){
    w.tube(F.STEEL,put(.45,y,-.02),put(.45,y,.2),.02,{n:6});w.turn(F.GREY,[[.05,0],[.05,.07],[.035,.09],[0,.09]],{at:put(.45,y,.2),axis:polar(.45,1),n:10})
    w.pipe(F.BLACK,[put(.45,y,.24),put(.55,y-.15,.16),put(.6,y-.7,.03)],.01,{n:4,bend:.1})
  }
  if(close)w.tube(F.GALVANISED,put(.6,0,.03),put(.6,7.2,.03),.02,{n:6})
  return w.parts()
}
// One metre wide, nine high: a pipe in its cladding with the guides that hold it. It is
// stretched to any pipe that runs up a column.
export function riser(close){
  const w=new Work()
  clad(w,close,[0,0,0],[0,9,0],.5,{sheets:8,n:close?20:10})
  for(const y of [2.3,6.8]){
    w.turn(F.OWN,[[.5,y-.06],[.545,y-.06],[.545,y+.06],[.5,y+.06]],{n:close?20:10})
    for(const s of [-1,1])w.box(F.OWN,[-.62,y,s*.36],[.7,.12,.05])
    if(close)for(const s of [-1,1])w.bolt(F.STEEL,[-.3,y,s*.4],[0,0,s],.04)
  }
  return w.parts()
}
// The foot of a column four metres wide: chairs with their anchor bolts, a way in.
export function skirt(close){
  const w=new Work(),n=close?40:20,r=2.05
  w.turn(F.CONCRETE,[[2.75,0],[2.75,.62],[2.66,.7],[0,.7]],{n:close?8:8})
  w.turn(F.CONCRETE,[[r+.02,.7],[r+.02,3.1],[r-.02,3.2]],{n})
  w.turn(F.OWN,[[r+.36,.7],[r+.36,.75],[r,.75]],{n});w.turn(F.OWN,[[r,1.12],[r+.34,1.12],[r+.34,1.17],[r,1.17]],{n})
  const k=close?16:8
  for(let i=0;i<k;i++){
    const a=(i+.5)/k*Math.PI*2,{x,z}=facing(a),p=polar(a,r+.18)
    for(const s of close?[-1,1]:[1])w.box(F.OWN,add(add(p,x,s*.11),Y,.94),[.022,.38,.34],{x,z,skip:'-y+y-z'})
    if(close){w.tube(F.STEEL,add(p,Y,.75),add(p,Y,1.32),.03,{n:6});w.bolt(F.STEEL,add(p,Y,1.17),Y,.055,.06)}
  }
  const {x,z}=facing(.4)
  w.box(F.GAP,polar(.4,r+.02,1.95),[.75,1.35,.03],{x,z});for(const s of [-1,1])w.box(F.OWN,add(polar(.4,r+.05,1.95),x,s*.4),[.06,1.45,.1],{x,z});for(const y of [1.24,2.66])w.box(F.OWN,polar(.4,r+.05,y),[.86,.06,.1],{x,z})
  w.pipe(F.OWN,[[0,1.6,-r+.1],[0,1.6,-r-.75],[0,.5,-r-.75]],.24,{n:close?16:8,bend:.35});w.flanges(F.GREY,[0,1.6,-r-.2],Z,.24,{n:close?18:9,bolts:close?F.STEEL:null,studs:10})
  return w.parts()
}
