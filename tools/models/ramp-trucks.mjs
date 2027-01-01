import {F,SIDES,TAU,crate,facing,k,model,pipe,rod,sheet,slab,steps,stripes} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'
import {axle,cabin,fuelCab,fuelTank,guard,rails} from './terminal-trucks.mjs'
import {blocks,lamps} from './ramp-small.mjs'

// The trucks of the apron, nose to -Z: fuel, meals, water and waste, de-icing. What
// lifts, turns or folds out has a model of its own, see ramp-loose.mjs.
const HALF=Math.PI/2
// The cab from afar: body, dark glass, bumper, lamps.
const box=({w,y0,y1,z0,z1,sill},paint=F.OWN)=>{
  const h=w/2-.02,m=blocks([[paint,-h,h,y0,sill,z0,z1],[F.WINDOW,-h+.03,h-.03,sill,y1-.12,z0+.1,z1-.14],[paint,-h,h,y1-.14,y1,z0+.1,z1],[paint,-h,h,sill,y1,z1-.16,z1],
    [F.BLACK,-w/2,w/2,.5,.82,z0-.14,z0+.1],[F.BLACK,-w*.26,w*.26,sill-.46,sill-.12,z0-.01,z0]])
  for(const s of SIDES){
    m.crate(paint,...sort(s*h,s*(h-.05)),sill,y1-.1,z0+.2,z0+.28)
    m.crate(F.BLACK,...sort(s*(h+.04),s*(h+.2)),sill+.12,sill+.56,z0+.12,z0+.2)
  }
  return lamps(m,SIDES.map(s=>[s*(h-.33),.95,z0-.012,.22,.18]),F.REFLECTOR)
}
const under=(m,long,wheels,x,r,w)=>{
  for(const z of wheels){axle(m,z,x,r);guard(m,z,x,r,w)}
  rails(m,long)
}
const plainUnder=(m,long,wheels,x,r,w)=>{
  m.crate(F.DARK_STEEL,-.46,.46,.7,.98,-long/2,long/2)
  for(const z of wheels)for(const s of SIDES)m.crate(F.BLACK,s*x-w/2,s*x+w/2,r*2+.05,r*2+.09,z-r*.8,z+r*.8)
  return m
}
const tail=(m,x,y,z)=>{for(const s of SIDES)m.add(k.tailLamp({at:[s*x,y,z],w:.3,h:.12}),k.place(k.mudFlap({w:.4,h:.34}),{at:[s*x,.56,z-.4]}))}

// ---- fuel ----
export function fueller(fine){
  if(fine)return fuelCab().add(fuelTank())
  const m=box({w:2.4,y0:.8,y1:2.5,z0:-4.25,z1:-2.35,sill:1.62}),z=.9,half=2.95,y=2.05,a=1.156,b=.956,n=18
  plainUnder(m,8.5,[-2.9,1.6,2.8],1.02,.5,.42)
  m.put(F.OWN,facing(sheet(steps(0,TAU,n),[z-half,z+half],(u,v)=>[Math.cos(u)*a,y+Math.sin(u)*b,v]),v=>[v[0],v[1]-y,0]))
  for(const s of SIDES)m.put(F.OWN,facing(sheet(steps(0,TAU,n),steps(0,HALF-.01,2),(u,v)=>[Math.cos(u)*a*Math.cos(v),y+Math.sin(u)*b*Math.cos(v),z+s*(half+Math.sin(v)*.2)]),[0,0,s]))
  for(const v of [-1.6,.9,3.4])m.put(F.STEEL,facing(sheet(steps(0,TAU,n),[v-.05,v+.05],(u,w)=>[Math.cos(u)*(a+.02),y+Math.sin(u)*(b+.02),w]),p=>[p[0],p[1]-y,0]))
  for(const s of SIDES){
    m.put(F.ORANGE,facing(sheet(steps(-.41,-.31,1),[z-half+.05,z+half-.05],(q,v)=>[s*Math.cos(q)*(a+.012),y+Math.sin(q)*(b+.012),v]),[s,0,0]))
    m.crate(F.GALVANISED,s*1.02-.08,s*1.02+.08,1.06,1.22,-1.75,3.6);m.crate(F.GREY,...sort(s*.6,s*1.14),.42,.92,-1.9,-.6);m.crate(F.YELLOW,s*.42-.02,s*.42+.02,3.58,3.62,z-2.5,z+2.5)
    for(const v of [-2.5,0,2.5])m.crate(F.YELLOW,s*.42-.02,s*.42+.02,3.05,3.6,z+v-.02,z+v+.02)
  }
  m.crate(F.GALVANISED,-.4,.4,2.98,3.05,z-2.7,z+2.7);m.crate(F.YELLOW,-1.15,1.15,.62,1.5,3.55,4.24);m.crate(F.BLACK,-.95,.95,.76,1.4,4.24,4.26)
  return lamps(m,SIDES.map(s=>[s*.98,.6,4.262,.24,.1]),F.RED_LENS)
}

// ---- meals: the cab is low, because the box runs out over it ----
export function catering(fine){
  const cab={w:2.4,y0:.78,y1:2.3,z0:-4.1,z1:-2.1,sill:1.5},axles=[-2.7,2.5]
  if(!fine){
    const m=plainUnder(box(cab),8,axles,1,.48,.4)
    m.crate(F.GALVANISED,-1.05,1.05,.98,1.1,-1.9,4.0);for(const s of SIDES)m.crate(F.YELLOW,...sort(s*.95,s*1.1),.44,.9,-1.6,1.5)
    return lamps(m,SIDES.map(s=>[s*.9,.8,4.05,.3,.12]),F.RED_LENS)
  }
  const m=model()
  under(m,8,axles,1,.48,.4);cabin(m,cab)
  // The bed under the box: cross beams, a pump, tanks, four feet that go down.
  m.slab(F.GALVANISED,-1.05,1.05,.98,1.08,-1.9,4.0,.012)
  for(let i=0;i<9;i++)m.slab(F.DARK_STEEL,-1.0,1.0,.9,.98,-1.7+i*.68,-1.62+i*.68,.006)
  for(const s of SIDES){
    m.slab(F.YELLOW,...sort(s*.62,s*1.1),.46,.9,-1.6,-.4,.03);m.slab(F.GREY,...sort(s*.62,s*1.1),.46,.9,-.2,1.4,.03)
    m.add(k.latch({at:[s*1.1,.68,-.6],out:[s,0,0]}),k.place(k.louvre({w:.7,h:.26,blades:6}),{out:[s,0,0],at:[s*1.101,.68,.6]}),stripes(.9,.1,6).at({out:[s,0,0],at:[s*1.101,.84,-1.0]}))
    for(const z of [-1.75,3.7]){m.slab(F.YELLOW,s*1.1-.07,s*1.1+.07,.62,1.02,z-.07,z+.07,.012);m.put(F.CHROME,rod([s*1.1,.3,z],[s*1.1,.66,z],.035,10));m.slab(F.DARK_STEEL,s*1.1-.14,s*1.1+.14,.26,.3,z-.14,z+.14,.01)}
  }
  tail(m,.9,.8,4.0);m.add(stripes(1.3,.12,8).at({at:[0,.8,4.002]}),k.place(k.plateFrame(),{at:[0,.62,4.01]}),k.beacon({at:[.6,2.3,-2.9],r:.055,h:.12}),k.place(k.exhaustStack({h:1.1}),{at:[-.9,.95,-2.0]}))
  return m
}

// ---- water and waste: a small truck with a round-shouldered tank and a cabinet ----
export function service(fine){
  const cab={w:2.1,y0:.68,y1:2.2,z0:-3.0,z1:-1.25,sill:1.4},axles=[-2.05,1.75]
  if(!fine){
    const m=plainUnder(box(cab,F.WHITE),6,axles,.88,.42,.34)
    m.crate(F.OWN,-1.02,1.02,.98,2.1,-1.05,2.1);m.crate(F.STEEL,-.98,.98,.72,1.7,2.12,3.0);m.crate(F.BLACK,-.8,.8,.9,1.56,3.0,3.02);m.crate(F.WHITE,-1.03,1.03,1.4,1.56,-1.0,2.05)
    return lamps(m,SIDES.map(s=>[s*.86,.68,3.03,.24,.1]),F.RED_LENS)
  }
  const m=model(),body=model()
  under(m,6,axles,.88,.42,.34)
  // The cab is white whatever the colour of the tank.
  cabin(body,cab);for(const part of body.list)m.list.push([part[0]===F.OWN?F.WHITE:part[0],part[1]])
  const y=1.52,a=1.04,b=.6,bent=(v,e=.42)=>Math.sign(v)*Math.abs(v)**e
  m.put(F.OWN,facing(sheet(steps(0,TAU,40),[-1.02,2.05],(u,v)=>[bent(Math.cos(u))*a,y+bent(Math.sin(u))*b,v]),v=>[v[0],v[1]-y,0]))
  for(const s of SIDES)m.put(F.OWN,facing(sheet(steps(0,TAU,40),steps(0,HALF-.01,5),(u,v)=>[bent(Math.cos(u))*a*Math.cos(v),y+bent(Math.sin(u))*b*Math.cos(v),.515+s*(1.535+Math.sin(v)*.09)]),[0,0,s]))
  for(const v of [-.6,.5,1.65])m.put(F.STEEL,facing(sheet(steps(0,TAU,40),[v-.04,v+.04],(u,w)=>[bent(Math.cos(u))*(a+.015),y+bent(Math.sin(u))*(b+.015),w]),p=>[p[0],p[1]-y,0]))
  for(const s of SIDES)m.crate(F.WHITE,...sort(s*1.041,s*1.047),1.42,1.56,-.95,2.0)
  m.add(k.place(k.hatch({r:.24}),{out:[0,1,0],at:[0,2.12,.5]}),k.place(k.ladder({h:1.3,w:.36,stand:.08}),{out:[-1,0,0],at:[-1.06,.86,1.2]}))
  // The cabinet behind: reels of hose, valves, gauges and a step that lifts.
  m.slab(F.STEEL,-.98,.98,.72,1.72,2.14,3.0,.03);m.crate(F.GAP,-.86,.86,.86,1.62,3.0,3.002)
  for(const [x,c] of [[-.45,F.BLUE],[.45,F.GREEN]]){
    m.put(F.GALVANISED,k.spin([[.06,-.16],[.25,-.16],[.25,-.13],[.1,-.12],[.1,.12],[.25,.13],[.25,.16],[.06,.16]],20).turned(2,HALF).moved(x,1.28,2.98))
    for(let i=0;i<4;i++)m.put(c,k.tubeMesh(Array.from({length:12},(_,j)=>[x-.09+i*.06,1.28+Math.sin(j/12*TAU)*.19,2.98+Math.cos(j/12*TAU)*.19]),.029,{n:6,closed:true}))
    m.add(k.place(k.valveWheel({r:.06}),{at:[x*.3,1.02,3.0]}))
  }
  for(let i=0;i<3;i++)m.add(k.place([[F.CHROME,k.turn([[.05,0],[.05,.015],[.042,.02]],16)],[F.WHITE,k.disc(.042,0,.01,14)]],{at:[-.14+i*.14,1.52,3.002]}))
  m.slab(F.YELLOW,-.7,.7,.5,.56,3.02,3.16,.01);m.add(stripes(1.8,.1,12).at({at:[0,.78,3.003]}),k.beacon({at:[0,2.2,-1.6],r:.05,h:.12}));tail(m,.86,.68,2.96)
  return m
}

// ---- de-icing: fluid tanks, a heater, and the foot of the arm behind the cab ----
export function deicer(fine){
  const cab={w:2.4,y0:.8,y1:2.45,z0:-4.15,z1:-2.3,sill:1.6},axles=[-2.9,1.5,2.75]
  const boxes=[[F.OWN,-1.18,1.18,1.0,2.6,-.4,3.1],[F.ORANGE,-1.19,1.19,1.0,1.2,-.42,3.12],[F.GREY,-1.1,1.1,1.0,2.2,3.15,4.3],[F.DARK_STEEL,-.42,.42,1.0,2.9,-1.75,-.9],[F.STEEL,-1,1,2.6,2.66,-.3,3]]
  if(!fine){
    const m=plainUnder(box(cab),8.6,axles,1.02,.5,.42).add(blocks(boxes))
    return lamps(m,SIDES.map(s=>[s*.95,.75,4.31,.3,.12]),F.RED_LENS)
  }
  const m=model()
  under(m,8.6,axles,1.02,.5,.42);cabin(m,cab)
  for(const [f,...at] of boxes.slice(0,3))m.slab(f,...at,.05)
  for(const s of SIDES){
    for(const z of [.45,1.35,2.25]){m.crate(F.GAP,...sort(s*1.1805,s*1.183),1.28,2.5,z-.42,z+.42);m.slab(F.OWN,...sort(s*1.18,s*1.194),1.29,2.49,z-.41,z+.41,.008);m.add(k.latch({at:[s*1.194,1.85,z+.32],out:[s,0,0]}),k.hinge({at:[s*1.194,1.5,z-.4],out:[s,0,0]}),k.hinge({at:[s*1.194,2.3,z-.4],out:[s,0,0]}))}
    m.add(k.place(k.louvre({w:.8,h:.6,blades:9}),{out:[s,0,0],at:[s*1.101,1.62,3.72]}),stripes(3.4,.12,20).at({out:[s,0,0],at:[s*1.196,1.1,1.35]}))
    m.put(F.YELLOW,k.tubeMesh(k.bend([[s*1.05,2.6,-.2],[s*1.05,3.2,-.1],[s*1.05,3.2,2.9],[s*1.05,2.6,3.0]],.1,4),.02,{n:8}));for(const z of [.9,1.9])m.rod(F.YELLOW,[s*1.05,2.6,z],[s*1.05,3.2,z],.015,6)
  }
  m.slab(F.GALVANISED,-1.0,1.0,2.6,2.65,-.3,3.0,.01);for(const z of [.6,2.1])m.add(k.place(k.hatch({r:.28}),{out:[0,1,0],at:[0,2.65,z]}))
  m.put(F.STEEL,k.spin([[.42,1.0],[.42,1.3],[.34,1.36],[.3,2.55],[.38,2.6],[.38,2.75],[.2,2.8],[0,2.8]],24).moved(0,0,-1.3));m.slab(F.DARK_STEEL,-.26,.26,2.7,3.05,-1.5,-1.1,.03)
  m.put(F.DARK_STEEL,k.spin([[.16,2.2],[.2,2.22],[.2,2.5],[.12,2.55],[0,2.55]],16).moved(-.5,0,3.7));m.add(k.place(k.fan({r:.3,square:true}),{out:[0,1,0],at:[.45,2.21,3.7]}))
  m.add(k.place(k.gauge({r:.07}),{at:[-.6,1.9,4.302]}),k.place(k.gauge({r:.07}),{at:[-.4,1.9,4.302]}),k.place(k.valveWheel({r:.09}),{at:[.1,1.5,4.3]}),k.place(k.valveWheel({r:.09}),{at:[.45,1.5,4.3]}),stripes(2.0,.14,12).at({at:[0,1.12,4.302]}),k.beacon({at:[.8,2.45,-2.7],r:.055,h:.12}))
  tail(m,.95,.75,4.28)
  return m
}
export {box,plainUnder,tail,under}
