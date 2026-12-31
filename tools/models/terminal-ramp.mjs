import {F,SIDES,TAU,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps,stripes,axles,wheel} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'
import {belt} from './terminal-inside.mjs'

// Everything with wheels on the apron, each in the frame of its prop: the ground at
// y=0, as built in airport-props.js. OWN is the paint of the thing.
const HALF=Math.PI/2
// A closed outline in the plane of y and z, `w` wide across x: bonnets, fenders, frames.
const side=(outline,w,x=0,bevel=.02)=>k.plate(outline.map(([z,y])=>[-z,y]),{z0:-w/2,z1:w/2,bevel,back:true}).turned(1,HALF).moved(x,0,0)
const seat=(x,y,z,yaw=0)=>{
  const m=model()
  m.put(F.LEATHER,k.pod([0,.06,0],[.46,.13,.46],.4,18,8),k.pod([0,.36,-.24],[.44,.52,.12],.4,18,10).turned(0,-.02))
  for(const v of [-.1,.02,.14])m.put(F.GAP,k.tubeMesh([[-.19,.126,v],[.19,.126,v]],.004,{n:4}))
  m.put(F.BLACK,slab(-.18,.18,-.12,.0,-.18,.18,.01))
  return m.at({at:[x,y,z],yaw})
}
function steering(x,y,z,lean=.9,r=.18){
  const m=model()
  m.put(F.PLASTIC,k.tubeMesh(k.arc(r,0,TAU,28).slice(0,-1),.013,{n:8,closed:true}),k.disc(.045,-.02,.02,16))
  for(let i=0;i<3;i++)m.put(F.PLASTIC,rod([0,0,0],[Math.sin(i/3*TAU)*r,Math.cos(i/3*TAU)*r,0],.009,6))
  m.put(F.BLACK,rod([0,0,-.02],[0,0,-.5],.022,10))
  return m.at({out:[0,Math.sin(lean),-Math.cos(lean)],at:[x,y,z]})
}
const lampAt=(x,y,z,out,options={})=>k.place(k.workLamp({w:.15,h:.11,d:.06,cells:[2,2],...options}),{at:[x,y,z],out})
const beacon=(x,y,z)=>k.beacon({at:[x,y,z],r:.055,h:.13})
const plate=(x,y,z,out)=>k.place([[F.WHITE,k.plate(k.rect(.34,.13,.01),{z0:0,z1:.004,bevel:.001})],[F.BLACK,crate(-.13,.13,-.035,.035,.004,.0048,'z-')]],{at:[x,y,z],out})

// ---- the luggage train ----
export function cart(){
  const m=model()
  m.add(axles(.62,.85,.2))
  m.slab(F.DARK_STEEL,-.75,.75,.39,.47,-1.25,1.25,.012)
  for(let i=0;i<9;i++)m.crate(F.WOOD,-.72,.72,.47,.488,-1.23+i*.274,-1.23+i*.274+.266,'y-')
  for(const s of SIDES){
    m.slab(F.RUBBER,...sort(s*.75,s*.785),.385,.465,-1.27,1.27,.01)
    for(const e of SIDES){
      m.slab(F.GALVANISED,s*.72-.025,s*.72+.025,.45,1.98,e*1.2-.025,e*1.2+.025,.006)
      m.put(F.GALVANISED,pipe([[s*.72,1.6,e*1.2],[s*.72,1.96,e*.86]],.013,6));m.add(bolts([.52,.6].map(y=>[s*.747,y,e*1.2]),[s,0,0],.01))
    }
    m.put(F.GALVANISED,pipe([[s*.72,1.98,-1.2],[s*.72,1.98,1.2]],.02,8))
    // Curtains of coated cloth, rolled up under the roof, with their straps.
    m.put(F.CANVAS,k.tubeMesh(k.sag([s*.76,1.9,-1.14],[s*.76,1.9,1.14],.025,10),.058,{n:10,caps:'round'}))
    for(const z of [-.8,0,.8])m.crate(F.BLACK,s*.76-.064,s*.76+.064,1.82,1.98,z-.015,z+.015)
    m.put(F.AMBER_LENS,crate(...sort(s*.785,s*.792),.41,.445,-.06,.06),crate(...sort(s*.785,s*.792),.41,.445,-1.16,-1.06),crate(...sort(s*.785,s*.792),.41,.445,1.06,1.16))
  }
  // A ribbed roof, a wall of mesh along the middle, end boards, the drawbar.
  m.slab(F.YELLOW,-.8,.8,1.99,2.03,-1.3,1.3,.012);for(let i=0;i<8;i++)m.crate(F.YELLOW,-.78,.78,2.03,2.045,-1.18+i*.337-.03,-1.18+i*.337+.03,'y-')
  for(const y of [.55,.9,1.25,1.6,1.93])m.rod(F.GALVANISED,[0,y,-1.2],[0,y,1.2],.007,5)
  for(let i=0;i<=16;i++)m.rod(F.GALVANISED,[0,.48,-1.2+i*.15],[0,1.95,-1.2+i*.15],.005,4)
  for(const e of SIDES){for(const y of [.62,.8,.98])m.rod(F.GALVANISED,[-.72,y,e*1.2],[.72,y,e*1.2],.011,6);m.slab(F.YELLOW,-.72,.72,.49,.6,e*1.215-.008,e*1.215+.008,.003)}
  m.put(F.YELLOW,pipe([[-.3,.32,-1.2],[0,.3,-1.66]],.026,8),pipe([[.3,.32,-1.2],[0,.3,-1.66]],.026,8));m.put(F.DARK_STEEL,k.tubeMesh(k.arc(.045,0,TAU,14).slice(0,-1),.013,{n:6,closed:true}).turned(0,HALF).moved(0,.3,-1.71))
  m.add(k.place(k.towHook({kind:'pintle'}),{at:[0,.36,1.25]}),plate(.45,.42,1.262,[0,0,1]))
  for(const s of SIDES)m.put(F.RED_LENS,k.disc(.035,0,.012,14).moved(s*.62,.42,1.252))
  return m
}
// A suitcase in a box of .58 x .42 x .54: ribs, zips, a handle, wheels and a tag.
export function bag(){
  const m=model(),w=.58,h=.42,d=.54
  m.put(F.OWN,k.pod([0,0,0],[w,h,d],.22,28,12))
  for(const u of [-.4,-.24,-.08,.08,.24,.4])m.put(F.OWN,k.tubeMesh([[u*w,h*.485,-d*.36],[u*w,h*.505,0],[u*w,h*.485,d*.36]],.012,{n:6,caps:'round'}),k.tubeMesh([[u*w,-h*.33,d*.497],[u*w,h*.33,d*.497]],.011,{n:6,caps:'round'}),k.tubeMesh([[u*w,-h*.33,-d*.497],[u*w,h*.33,-d*.497]],.011,{n:6,caps:'round'}))
  const zip=k.rect(w*.985,d*.985,.05,4).map(([x,z])=>[x,.0,z]);m.put(F.BLACK,k.tubeMesh(zip,.009,{n:5,closed:true}))
  for(const s of SIDES)m.put(F.BLACK,pipe([[s*w*.485,.04,-.1],[s*(w*.485+.035),.04,-.08],[s*(w*.485+.035),.04,.08],[s*w*.485,.04,.1]],.011,6,.02))
  for(const x of [-.2,.2])for(const z of [-.2,.2])m.put(F.PLASTIC,k.pod([x,-h*.5+.012,z],[.05,.05,.05],.8,8,5))
  m.put(F.WHITE,crate(w*.5-.004,w*.5+.002,-.09,-.02,.09,.15),slab(.05,.12,h*.5+.004,h*.5+.007,-.05,.13,.001));m.put(F.BLACK,crate(.055,.115,h*.5+.0072,h*.5+.0078,.05,.11,'y-'))
  return m
}

// ---- the tractor in front of it, its nose towards +z ----
export function tractor(){
  const m=model()
  m.add(axles(.62,.95,.33))
  // A bonnet with a rounded nose, the tub behind it, wings over the wheels.
  m.put(F.OWN,side([[1.4,.42],[1.42,.98],[1.3,1.1],[.6,1.14],[.56,.8],[.5,.42]],1.0,0,.045))
  m.put(F.OWN,side([[.56,.36],[.56,.5],[-1.38,.52],[-1.4,.36]],1.4,0,.02),side([[-.56,.5],[-.6,.94],[-1.38,.94],[-1.4,.5]],1.42,0,.04))
  for(const s of SIDES){
    m.put(F.OWN,side([[1.42,.62],[1.36,.76],[.62,.78],[.52,.62],[.52,.52],[.6,.68],[1.32,.7],[1.4,.56]],.26,s*.62,.01))
    m.slab(F.DARK_STEEL,...sort(s*.5,s*.73),.32,.36,-.5,.5,.008);for(let i=0;i<9;i++)m.crate(F.STEEL,...sort(s*.52,s*.71),.36,.366,-.46+i*.11,-.43+i*.11,'y-')
    m.add(k.headlamp({at:[s*.38,.84,1.4],out:[0,0,1],r:.075,n:18}),k.tailLamp({at:[s*.56,.72,-1.41],out:[0,0,-1],w:.17,h:.08}),k.markerLamp({at:[s*.62,.72,1.42],out:[0,0,1],w:.08,h:.035}))
    // Tubes of the cage and a mirror.
    m.put(F.BLACK,pipe([[s*.6,.94,-.62],[s*.6,1.62,-.55],[s*.6,1.65,.5],[s*.56,1.1,.66]],.024,10,.08))
    m.add(k.place([[F.BLACK,k.plate(k.rect(.12,.2,.025),{z0:0,z1:.03,bevel:.01})],[F.CHROME,k.plate(k.rect(.1,.18,.02),{z0:-.002,z1:0,back:true})]],{out:[0,0,1],at:[s*.76,1.36,.58]}));m.rod(F.BLACK,[s*.59,1.34,.59],[s*.74,1.36,.59],.009,6)
    m.add(k.hinge({at:[s*.3,1.13,.62],out:[0,1,0]}),k.latch({at:[s*.503,.92,1.0],out:[s,0,0],w:.035,h:.1}))
    m.add(k.place(k.louvre({w:.5,h:.18,blades:5,finish:F.BLACK}),{out:[s,0,0],at:[s*.502,.76,.95]}))
  }
  m.add(k.place(k.slats({w:.56,h:.3,bars:7,finish:F.BLACK,frame:.02}),{at:[0,.7,1.415]}),k.place(k.badge({r:.03}),{at:[0,.93,1.42]}))
  m.slab(F.BLACK,-.73,.73,.3,.46,1.38,1.5,.03);m.slab(F.BLACK,-.73,.73,.3,.46,-1.5,-1.38,.03);for(const s of SIDES)m.add(stripes(.42,.12,4).at({at:[s*.46,.38,1.501]}))
  // The place of the driver: dash, dials, pedals, two seats.
  m.put(F.BLACK,side([[.6,1.1],[.42,1.16],[.36,1.0],[.5,.52],[.58,.52]],1.16,0,.02));m.add(steering(.3,1.26,.34,.95))
  for(const x of [.2,.3,.4])m.add(k.place([[F.CHROME,k.turn([[.036,0],[.036,.008],[.03,.01]],16)],[F.SCREEN,k.disc(.03,0,.004,14)]],{out:[0,.8,-.6],at:[x,1.12,.395]}))
  for(const x of [-.35,-.27,-.19])m.add(k.place([[F.RED,k.disc(.012,0,.012,10)]],{out:[0,.8,-.6],at:[x,1.12,.395]}))
  for(const x of [.2,.36])m.add(k.place([[F.RUBBER,slab(-.035,.035,-.05,.05,0,.014,.004)]],{out:[0,.7,-.7],at:[x,.6,.32]}))
  m.rod(F.BLACK,[.02,.52,.2],[.05,.9,.12],.01,6);m.put(F.BLACK,k.pod([.05,.92,.115],[.05,.06,.05],1,10,6))
  m.add(seat(.3,.68,-.24),seat(-.3,.68,-.24));m.slab(F.RUBBER,-.56,.56,.5,.512,-.5,.36,.004)
  m.slab(F.WHITE,-.7,.7,1.655,1.705,-.62,.6,.022);m.add(beacon(-.4,1.7,-.4),lampAt(.4,1.66,-.6,[0,-.35,-1]),plate(0,.42,-1.502,[0,0,-1]),k.place(k.towHook({kind:'pintle'}),{out:[0,0,-1],at:[0,.6,-1.41]}))
  m.add(k.place(k.extinguisher({h:.34}),{out:[1,0,0],at:[-.62,.56,-.1]}),k.antenna({at:[.55,1.7,-.45],h:.5}))
  return m
}

// ---- the heavy tug, its cab at -z, the bar for the nose gear at +z ----
export function pusher(){
  const m=model()
  m.add(axles(1.1,1.65,.5))
  // Plates of ballast with cut corners, wings above the wheels, a deck with a tread.
  m.put(F.OWN,side([[-2.62,.42],[-2.68,.6],[-2.68,.95],[-2.5,1.04],[-1.0,1.04],[-.92,1.2],[2.5,1.2],[2.68,1.06],[2.68,.42]],1.76,0,.035))
  for(const s of SIDES){
    m.put(F.OWN,side([[-2.66,.62],[-2.58,1.0],[-2.4,1.06],[-1.0,1.06],[-.94,.42],[-1.1,.42],[-1.16,.8],[-1.34,.98],[-1.96,.98],[-2.14,.8],[-2.2,.62]],.42,s*1.09,.02),
      side([[.94,.42],[1.0,1.16],[2.5,1.18],[2.66,1.02],[2.66,.62],[2.2,.62],[2.14,.86],[1.96,1.02],[1.34,1.02],[1.16,.86],[1.1,.42]],.42,s*1.09,.02),side([[-.94,.36],[-.94,1.06],[.98,1.14],[.98,.36]],.42,s*1.09,.02))
    // Hatches in the flank with hinges and latches, steps, a rail to hold.
    for(const z of [-.5,.42]){m.crate(F.GAP,...sort(s*1.299,s*1.302),.46,1.0,z-.4,z+.4);m.slab(F.OWN,...sort(s*1.3,s*1.312),.47,.99,z-.39,z+.39,.006);m.add(k.latch({at:[s*1.312,.74,z+.3],out:[s,0,0]}),k.hinge({at:[s*1.312,.6,z-.38],out:[s,0,0]}),k.hinge({at:[s*1.312,.88,z-.38],out:[s,0,0]}))}
    m.add(k.place(k.louvre({w:.5,h:.26,blades:6,finish:F.BLACK}),{out:[s,0,0],at:[s*1.313,.74,.36]}))
    m.add(k.headlamp({at:[s*.98,.8,-2.69],out:[0,0,-1],r:.085}),k.headlamp({at:[s*.76,.8,-2.69],out:[0,0,-1],r:.06}),k.tailLamp({at:[s*1.02,.8,2.69],out:[0,0,1],w:.2,h:.1}))
    m.add(stripes(.8,.18,6).at({out:[0,0,-1],at:[s*.72,.55,-2.692]}),stripes(.8,.18,6).at({at:[s*.72,.55,2.692]}))
    m.put(F.BLACK,pipe([[s*1.16,1.2,1.0],[s*1.16,1.55,1.0],[s*1.16,1.55,2.4],[s*1.16,1.18,2.4]],.02,8,.07));m.rod(F.BLACK,[s*1.16,1.18,1.7],[s*1.16,1.55,1.7],.016,8)
  }
  for(let i=0;i<14;i++)for(let j=0;j<6;j++)m.crate(F.STEEL,-.82+j*.29,-.82+j*.29+.16,1.2,1.206,-.6+i*.22,-.575+i*.22,'y-')
  for(const x of [-.45,.45]){m.crate(F.GAP,x-.4,x+.4,1.2,1.203,.9,2.2);m.slab(F.OWN,x-.39,x+.39,1.2,1.214,.91,2.19,.005);m.add(k.place(k.louvre({w:.5,h:.4,finish:F.BLACK}),{out:[0,1,0],at:[x,1.214,1.6]}))}
  cabin(m)
  bar(m)
  return m
}
function cabin(m){
  // Glass all around between thin posts, wipers, mirrors, a seat behind the wheel.
  const z=-1.75,w=.95,y0=1.04,y1=1.92
  m.slab(F.WHITE,-w,w,y0,y0+.26,z-.7,z+.7,.02);m.slab(F.WHITE,-w-.03,w+.03,y1-.06,y1+.06,z-.74,z+.74,.03)
  m.crate(F.WINDOW,-w+.02,w-.02,y0+.24,y1-.04,z-.67,z+.67)
  for(const s of SIDES){
    for(const e of SIDES)m.slab(F.WHITE,...sort(s*w,s*(w-.07)),y0+.2,y1,z+e*.7-.035-e*.03,z+e*.7+.035-e*.03,.01)
    m.slab(F.WHITE,...sort(s*w,s*(w-.03)),y0+.2,y1,z+.1,z+.15,.008);m.crate(F.GAP,...sort(s*w,s*(w+.002)),y0+.03,y1-.08,z+.092,z+.098)
    m.crate(F.RUBBER,...sort(s*(w-.02),s*(w-.008)),y0+.24,y0+.27,z-.64,z+.64);m.add(k.place(k.grabHandle({w:.16,stand:.035}),{out:[s,0,0],at:[s*w,y0+.2,z+.22]}))
    m.add(k.place([[F.BLACK,k.plate(k.rect(.15,.28,.03),{z0:0,z1:.05,bevel:.015})],[F.CHROME,k.plate(k.rect(.13,.26,.025),{z0:-.003,z1:0,back:true})]],{out:[0,0,-1],at:[s*(w+.16),1.62,z-.62]}));m.rod(F.BLACK,[s*w,1.7,z-.62],[s*(w+.14),1.68,z-.62],.011,6)
    m.add(lampAt(s*.7,y1+.1,z-.72,[0,-.2,-1],{lit:true}),lampAt(s*.7,y1+.1,z+.72,[0,-.35,1],{lit:true}))
  }
  for(const e of SIDES)m.add(k.place(k.wiper({l:.42,arm:.36}),{out:[0,0,e],at:[.1,y0+.28,z+e*.672],roll:1}))
  m.add(k.place(k.louvre({w:.6,h:.3}),{out:[0,1,0],at:[-.35,y1+.062,z]}),k.antenna({at:[.75,y1+.06,z+.5],h:.7}))
}
function bar(m){
  // The tow bar with its own small wheels and the head that grips the nose gear.
  m.put(F.YELLOW,k.tubeMesh([[0,.5,2.72],[0,.5,5.7]],.072,{n:16}));for(const z of [3.4,4.4,5.4])m.put(F.BLACK,k.tubeMesh([[0,.5,z],[0,.5,z+.28]],.0735,{n:16}))
  m.put(F.STEEL,k.spin([[.085,-.05],[.085,.05]],16).turned(0,HALF).moved(0,.5,3.0),k.spin([[.09,-.06],[.09,.06]],16).turned(0,HALF).moved(0,.5,5.62))
  m.slab(F.YELLOW,-.2,.2,.42,.58,5.68,5.8,.015);for(const s of SIDES){m.slab(F.STEEL,s*.17-.03,s*.17+.03,.4,.6,5.78,6.1,.012);m.put(F.DARK_STEEL,k.disc(.05,-.045,.045,14).turned(1,HALF).moved(s*.17,.5,6.04));m.add(wheel(.17,.08,{n:16,nuts:4,tread:false}).at({at:[s*.3,.17,4.7]}))}
  m.rod(F.STEEL,[-.3,.17,4.7],[.3,.17,4.7],.018,8);m.put(F.YELLOW,pipe([[0,.45,4.45],[0,.2,4.68]],.028,8),pipe([[0,.45,4.95],[0,.2,4.72]],.028,8))
  m.add(k.place(k.towHook({kind:'pintle',w:.16}),{at:[0,.62,2.68]}));m.slab(F.DARK_STEEL,-.16,.16,.4,.62,2.66,2.76,.01)
  m.put(F.CHROME,rod([0,.36,2.95],[0,.7,2.95],.02,10));m.add(k.chain({from:[0,.7,2.95],to:[.12,.62,2.72],drop:.07}))
}
export {side,seat,steering,lampAt,beacon,plate,cabin}
