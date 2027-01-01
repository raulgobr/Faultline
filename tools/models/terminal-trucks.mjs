import {F,SIDES,TAU,crate,facing,k,model,pipe,rod,sheet,slab,steps,stripes} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'
import {side} from './terminal-ramp.mjs'

// The trucks of the airfield, nose towards -z, in the frames of fuelTruck() and
// crashTender() in airport-props.js, and the mast that lights the apron.
const HALF=Math.PI/2
const axle=(m,z,x,r)=>{
  m.rod(F.DARK_STEEL,[-x,r,z],[x,r,z],.07,10);m.put(F.DARK_STEEL,k.pod([0,r,z],[.4,.36,.36],.8,14,8))
}
const guard=(m,z,x,r,w)=>{
  const path=k.arc(r+.09,.12,Math.PI-.12,12)
  for(const s of SIDES)for(let i=1;i<path.length;i++)for(const f of [1,-1])m.put(F.BLACK,facing(sheet([0,1],[-1,1],(t,v)=>[s*x+v*w/2,r+path[i-1][1]+(path[i][1]-path[i-1][1])*t,z+path[i-1][0]+(path[i][0]-path[i-1][0])*t]),v=>[0,(v[1]-r)*f,(v[2]-z)*f]))
}
// A cab over the engine, `w` wide, from y0 to y1 and z0 to z1, the windscreen at z0.
function cabin(m,{w,y0,y1,z0,z1,sill}){
  const h=w/2,front=z0,lean=.16
  m.put(F.OWN,side([[z1,y0],[z1,y1-.06],[z1-.08,y1],[z0+lean+.12,y1],[z0+lean,y1-.06],[z0+.02,sill],[z0,sill-.1],[z0,y0]],w-.04,0,.05))
  // Windscreen, side windows and their seals.
  const tilt=Math.atan(lean/(y1-.06-sill)),long=Math.hypot(lean,y1-.06-sill),mid=(sill+y1-.06)/2
  m.add(k.place([[F.RUBBER,k.border(k.rect(w-.22,long-.12,.08,4),k.rect(w-.29,long-.19,.06,4),{z0:0,z1:.014,bevel:.004})],[F.WINDOW,k.plate(k.rect(w-.28,long-.18,.06,4),{z0:0,z1:.006})]],{out:[0,Math.sin(tilt),-Math.cos(tilt)],at:[0,mid,front+lean/2+.008]}))
  for(const x of [-.5,.12])m.add(k.place(k.wiper({l:.62,arm:.5}),{out:[0,Math.sin(tilt),-Math.cos(tilt)],at:[x+.25,sill+.06,front+.03],roll:.25}))
  for(const s of SIDES){
    const x=s*(h-.02),a=z0+.3,b=z1-.14,door=(z,y)=>[s>0?-z:z,y]
    // The door: shut lines, a window, a handle, hinges, a step and a rail.
    m.put(F.GAP,k.border(k.rect(b-a,y1-y0-.2,.06,3),k.rect(b-a-.02,y1-y0-.22,.05,3),{z0:0,z1:.0022}).turned(1,s*HALF).moved(x,(y0+y1)/2-.02,(a+b)/2))
    m.add(k.place([[F.RUBBER,k.border(k.rect(b-a-.16,y1-sill-.2,.07,4),k.rect(b-a-.22,y1-sill-.26,.05,4),{z0:0,z1:.012,bevel:.004})],[F.WINDOW,k.plate(k.rect(b-a-.21,y1-sill-.25,.05,4),{z0:0,z1:.005})]],{out:[s,0,0],at:[x,(sill+y1)/2,(a+b)/2]}))
    m.add(k.place(k.grabHandle({w:.17,stand:.03,r:.011}),{out:[s,0,0],at:[x,sill-.14,b-.2]}),k.place(k.grabHandle({w:.5,stand:.05,r:.013}),{out:[s,0,0],at:[x,sill+.16,z1-.05],roll:HALF}))
    for(const y of [y0+.2,sill-.1])m.add(k.hinge({at:[x,y,a-.02],out:[s,0,0]}))
    m.add(k.place(s<0?k.mirror(k.wingMirror({kind:'truck'})):k.wingMirror({kind:'truck'}),{at:[x,sill+.36,z0+.2]}));m.slab(F.DARK_STEEL,...sort(s*(h-.32),s*h),y0-.3,y0-.26,a+.1,b-.1,.006);for(let i=0;i<5;i++)m.crate(F.STEEL,...sort(s*(h-.3),s*(h-.02)),y0-.26,y0-.252,a+.16+i*.18,a+.2+i*.18,'y-')
    m.add(k.markerLamp({at:[x,sill-.3,z0+.16],out:[s,0,0]}),k.headlamp({at:[s*(h-.35),.95,z0-.02],out:[0,0,-1],r:.11,n:20}),k.markerLamp({at:[s*(h-.14),.95,z0-.015],out:[0,0,-1],w:.09,h:.16}))
  }
  // Grille, bumper, plate, tow eyes, sun visor.
  m.add(k.place(k.slats({w:w*.52,h:.34,bars:7,finish:F.BLACK,frame:.025}),{out:[0,0,-1],at:[0,sill-.3,z0-.004]}),k.place(k.badge({r:.05}),{out:[0,0,-1],at:[0,sill-.06,z0+.004]}))
  m.slab(F.BLACK,-h,h,.5,.82,z0-.14,z0+.1,.05);m.add(stripes(w*.34,.14,5).at({out:[0,0,-1],at:[-w*.3,.66,z0-.142]}),stripes(w*.34,.14,5).at({out:[0,0,-1],at:[w*.3,.66,z0-.142]}),k.place(k.plateFrame(),{out:[0,0,-1],at:[0,.68,z0-.142]}))
  m.slab(F.BLACK,-h+.06,h-.06,y1-.16,y1-.02,z0-.02,z0+.13,.03);for(const s of SIDES)m.add(k.place(k.towHook({kind:'eye'}),{out:[0,0,-1],at:[s*.42,.56,z0-.14]}))
}
const rails=(m,long,y=.86)=>{for(const s of SIDES){m.slab(F.DARK_STEEL,s*.42-.045,s*.42+.045,y-.13,y+.13,-long/2,long/2,.008);for(let i=0;i<Math.floor(long/.8);i++)m.add(k.rivet({r:.013,at:[s*.466,y+(i%2?.05:-.05),-long/2+.3+i*.8],out:[s,0,0]}))};for(let i=0;i<=6;i++)m.slab(F.DARK_STEEL,-.42,.42,y-.08,y+.08,-long/2+i*long/6-.04+(i?-.0:.08),-long/2+i*long/6+.04-(i===6?.08:0),.006)}

// ---- the tanker for the aircraft ----
export function fuelCab(){
  const m=model()
  for(const z of [-2.9,1.6,2.8]){axle(m,z,1.02,.5);guard(m,z,1.02,.5,.42)}
  rails(m,8.5);cabin(m,{w:2.4,y0:.8,y1:2.5,z0:-4.25,z1:-2.35,sill:1.62})
  // The cabinet at the rear with its reels, gauges and couplings.
  m.slab(F.YELLOW,-1.15,1.15,.62,1.5,3.55,4.24,.03);m.crate(F.GAP,-1.05,1.05,.7,1.42,4.241,4.243)
  for(const s of SIDES){
    const x=s*.55
    m.put(F.STEEL,k.spin([[.06,-.2],[.27,-.2],[.28,-.18],[.28,-.17],[.1,-.16],[.1,.16],[.28,.17],[.28,.18],[.27,.2],[.06,.2]],24).turned(2,HALF).moved(x,1.06,4.2))
    for(let i=0;i<5;i++)m.put(F.BLACK,k.tubeMesh(Array.from({length:14},(_,j)=>[x-.13+i*.065,1.06+Math.sin(j/14*TAU)*.21,4.2+Math.cos(j/14*TAU)*.21]),.031,{n:6,closed:true}))
    m.add(k.place(k.valveWheel({r:.07}),{at:[s*.08,.86,4.25]}));m.add(k.tailLamp({at:[s*.98,.6,4.25],w:.24,h:.1}),k.place(k.mudFlap({w:.42,h:.36}),{at:[s*1.02,.56,3.36]}))
    m.slab(F.GREY,...sort(s*.6,s*1.14),.42,.92,-1.9,-.6,.03);m.add(k.latch({at:[s*1.14,.7,-.8],out:[s,0,0]}),k.latch({at:[s*1.14,.7,-1.7],out:[s,0,0]}))
    // Rails that keep cyclists out from under the frame.
    for(const y of [.5,.74])m.slab(F.ALUMINIUM,...sort(s*1.1,s*1.14),y,y+.1,-.4,.95,.01)
  }
  for(let i=0;i<3;i++){m.add(k.place([[F.CHROME,k.turn([[.07,0],[.07,.02],[.058,.026]],20)],[F.WHITE,k.disc(.058,0,.014,18)],[F.RED,crate(-.004,.004,0,.045,.0145,.0165).turned(2,.9-i*.7)]],{at:[-.2+i*.2,1.33,4.243]}))}
  m.slab(F.BLACK,-1.16,1.16,.36,.5,4.1,4.24,.02);m.add(stripes(2.2,.1,14).at({at:[0,.43,4.242]}),k.beacon({at:[0,2.5,-2.7],r:.06,h:.13}),k.place(k.exhaustStack({h:1.5}),{at:[.95,.95,-2.2]}))
  return m
}
export function fuelTank(){
  // An oval tank between domed ends, belts, a walkway with lids, a ladder and hoses.
  const m=model(),z=.9,half=2.95,y=2.05,a=1.15,b=.95,n=44
  m.put(F.OWN,facing(sheet(steps(0,TAU,n),[z-half+.02,z+half-.02],(u,v)=>[Math.cos(u)*(a+.006),y+Math.sin(u)*(b+.006),v]),v=>[v[0],v[1]-y,0]))
  for(const s of SIDES)m.put(F.OWN,facing(sheet(steps(0,TAU,n),steps(0,HALF-.01,6),(u,v)=>[Math.cos(u)*(a+.006)*Math.cos(v),y+Math.sin(u)*(b+.006)*Math.cos(v),z+s*(half-.02+Math.sin(v)*.2)]),[0,0,s]))
  for(const v of [-1.6,-.35,.9,2.15,3.4]){m.put(F.STEEL,facing(sheet(steps(0,TAU,n),[v-.05,v+.05],(u,w)=>[Math.cos(u)*(a+.02),y+Math.sin(u)*(b+.02),w]),p=>[p[0],p[1]-y,0]));for(const s of SIDES)m.put(F.STEEL,facing(sheet(steps(0,TAU,n),[0,1],(u,w)=>[Math.cos(u)*(a+.006+.014*w),y+Math.sin(u)*(b+.006+.014*w),v+s*.05]),[0,0,s]));m.slab(F.DARK_STEEL,-.75,.75,.98,1.26,v-.08,v+.08,.012)}
  // Bands of orange with a white edge along the flank, plates against the sun.
  for(const s of SIDES)for(const [u,w,f] of [[-.36,.05,F.ORANGE],[-.44,.02,F.YELLOW]])m.put(f,facing(sheet(steps(u-w,u+w,3),[z-half+.05,z+half-.05],(q,v)=>[s*Math.cos(q)*(a+.0085),y+Math.sin(q)*(b+.0085),v]),[s,0,0]))
  m.slab(F.GALVANISED,-.4,.4,3.02,3.05,z-2.7,z+2.7,.006);for(let i=0;i<34;i++)m.crate(F.STEEL,-.39,.39,3.05,3.06,z-2.66+i*.16,z-2.62+i*.16,'y-')
  for(const s of SIDES){m.slab(F.GALVANISED,s*.42-.02,s*.42+.02,2.98,3.14,z-2.72,z+2.72,.006);m.put(F.YELLOW,k.tubeMesh(k.bend([[s*.42,3.1,z-2.6],[s*.42,3.62,z-2.5],[s*.42,3.62,z+2.5],[s*.42,3.1,z+2.6]],.1,4),.019,{n:8}));for(const v of [-1.3,0,1.3])m.rod(F.YELLOW,[s*.42,3.1,z+v],[s*.42,3.62,z+v],.015,6)}
  for(const v of [-1.9,0,1.9]){m.put(F.STEEL,k.spin([[.3,3.04],[.3,3.12],[.33,3.12],[.33,3.15],[.27,3.18],[.1,3.2],[0,3.2]],24).moved(0,0,z+v));m.add(k.place(k.ring(k.place(k.bolt({r:.014,n:6}),{at:[.31,0,0]}),8),{out:[0,1,0],at:[0,3.15,z+v]}));m.put(F.RED,pipe([[-.1,3.2,z+v],[-.1,3.27,z+v],[.1,3.27,z+v],[.1,3.2,z+v]],.012,6,.03))}
  m.add(k.place(k.ladder({h:2.5,w:.4,stand:.1}),{at:[-.75,.75,z+half+.22]}))
  for(const s of SIDES){m.put(F.GALVANISED,k.tubeMesh([[s*1.02,1.14,-1.75],[s*1.02,1.14,3.6]],.085,{n:14}));m.put(F.RED,k.disc(.09,0,.03,16).turned(1,Math.PI).moved(s*1.02,1.14,-1.75))}
  m.add(k.place([[F.RED,k.plate(k.rect(.34,.34,.02).map(([x,v])=>[(x-v)*.707,(x+v)*.707]),{z0:0,z1:.006})],[F.WHITE,k.border(k.rect(.31,.31,.02).map(([x,v])=>[(x-v)*.707,(x+v)*.707]),k.rect(.29,.29,.02).map(([x,v])=>[(x-v)*.707,(x+v)*.707]),{z0:.006,z1:.0075})]],{at:[.35,y+.1,z+half+.185]}))
  return m
}

// ---- the tender of the fire brigade ----
export function tender(){
  const m=model()
  for(const z of [-3,1.4,2.9]){axle(m,z,1.12,.62);guard(m,z,1.12,.62,.48)}
  rails(m,9,1.1);cabin(m,{w:2.8,y0:1.1,y1:3.0,z0:-4.6,z1:-2.4,sill:1.98})
  m.slab(F.WHITE,-1.4,1.4,.86,1.44,-4.76,-4.5,.05);m.slab(F.DARK_STEEL,-1.0,1.0,3.0,3.08,-3.7,-3.1,.02)
  for(const s of SIDES){m.add(k.place(k.workLamp({w:.24,h:.18,d:.09,cells:[3,2],lit:true}),{out:[s*.2,0,-1],at:[s*1.05,3.12,-4.3]}));m.put(F.STEEL,k.spin([[.0,-.2],[.06,-.2],[.1,.1],[.13,.14],[.13,.16]],18).turned(0,-HALF).moved(s*.72,3.12,-4.05))
    m.slab(F.BLACK,...sort(s*1.02,s*1.4),.5,.56,-2.3,-1.7,.01);m.slab(F.BLACK,...sort(s*1.06,s*1.4),.8,.86,-2.3,-1.7,.01)}
  // The nozzle in the bumper that turns by itself.
  m.put(F.DARK_STEEL,k.pod([0,1.02,-4.86],[.3,.3,.26],.9,16,10));m.put(F.CHROME,k.tubeMesh([[0,1.04,-4.9],[0,1.08,-5.2]],t=>.06-.014*t,{n:14}))
  return m
}
export function tenderBody(){
  const m=model(),X=1.4,z0=-1.8,z1=4.4
  m.slab(F.OWN,-X,X,1.3,3.3,z0,z1,.05)
  for(const s of SIDES){
    // Shutters of thin slats with a bar to lift them, a white band, lamps above.
    for(const v of [-.6,1.3,3.2]){
      m.put(F.ALUMINIUM,k.border(k.rect(1.74,1.24,.03),k.rect(1.62,1.12,.02),{z0:0,z1:.03,bevel:.008}).turned(1,s*HALF).moved(s*X,2.55,v))
      for(let i=0;i<19;i++)m.slab(F.ALUMINIUM,...sort(s*(X-.01),s*(X+.014)),2.0+i*.0585,2.0+i*.0585+.052,v-.81,v+.81,.008);m.put(F.STEEL,pipe([[s*(X+.01),2.06,v-.3],[s*(X+.05),2.06,v-.28],[s*(X+.05),2.06,v+.28],[s*(X+.01),2.06,v+.3]],.013,8,.02))
      m.slab(F.BLACK,...sort(s*X,s*(X+.05)),3.2,3.27,v-.5,v+.5,.012);m.crate(F.LAMP,...sort(s*(X+.02),s*(X+.045)),3.193,3.2,v-.46,v+.46)
    }
    m.slab(F.WHITE,...sort(s*(X-.01),s*(X+.012)),1.56,1.84,z0+.03,z1-.03,.004);for(let i=0;i<30;i++)m.crate(i%2?F.RED:F.YELLOW,...sort(s*(X+.0122),s*(X+.0135)),1.6,1.68,z0+.1+i*.2,z0+.3+i*.2)
    m.put(F.STEEL,pipe([[s*1.25,3.3,z0+.2],[s*1.25,3.72,z0+.3],[s*1.25,3.72,z1-.3],[s*1.25,3.3,z1-.2]],.022,8,.08));for(const v of [-.6,.6,1.9,3.1])m.rod(F.STEEL,[s*1.25,3.3,v],[s*1.25,3.72,v],.016,6)
    m.add(k.tailLamp({at:[s*1.16,1.45,z1],w:.36,h:.14}),k.beacon({at:[s*1.2,3.3,z1-.15],r:.07,h:.15,finish:F.BLUE}))
    // Hoses, ladders and a wheel for the pump.
    m.put(F.CANVAS,k.tubeMesh([[s*.6,3.5,-.2],[s*.6,3.5,3.9]],.1,{n:12}))
  }
  m.slab(F.GALVANISED,-1.2,1.2,3.3,3.35,z0+.2,z1-.2,.01);for(let i=0;i<36;i++)m.crate(F.STEEL,-1.18,1.18,3.35,3.358,z0+.26+i*.16,z0+.3+i*.16,'y-')
  m.add(k.place(k.ladder({h:3.6,w:.42,stand:.05}),{out:[0,1,0],up:[0,0,1],at:[0,3.36,.4]}))
  // The pump at the back.
  m.slab(F.STEEL,-.75,.75,1.5,3.0,z1-.02,z1+.03,.015);for(const x of [-.45,0,.45]){m.put(F.STEEL,k.turn([[.09,0],[.11,.03],[.11,.12],[.09,.13],[.09,.2],[.06,.2]],18).moved(x,1.75,z1+.03));m.add(k.place(k.valveWheel({r:.07}),{at:[x,2.12,z1+.04]}),k.place([[F.CHROME,k.turn([[.07,0],[.07,.02],[.058,.026]],20)],[F.WHITE,k.disc(.058,0,.014,18)]],{at:[x,2.6,z1+.03]}))}
  // The cannon on the roof and its arm.
  m.put(F.STEEL,k.spin([[.3,3.36],[.3,3.44],[.2,3.48],[.17,3.8],[.2,3.86],[0,3.9]],22).moved(0,0,-.9));m.put(F.WHITE,k.tubeMesh([[0,3.84,-.85],[0,3.96,-1.7],[0,4.1,-3.5]],t=>.1-.03*t,{n:16}));m.put(F.CHROME,k.tubeMesh([[0,4.1,-3.5],[0,4.13,-3.86]],t=>.085-.02*t,{n:16}));m.put(F.BLACK,rod([.14,3.6,-.95],[.14,3.95,-1.75],.035,10))
  for(const t of [.25,.6,.9])m.put(F.STEEL,k.tubeMesh([[0,3.96+.14*t,-1.7-1.8*t],[0,3.962+.14*t,-1.75-1.8*t]],.1,{n:16}))
  return m
}

// ---- the mast with its lamps, 16 m high ----
export function mast(){
  const m=model(),high=16
  m.put(F.CONCRETE,k.spin([[.62,0],[.62,.72],[.58,.8],[0,.8]],32));m.put(F.GALVANISED,k.spin([[.34,.8],[.34,.84],[.2,.85],[.19,1.0],[.175,1.02],[.17,5.4],[.155,5.42],[.15,10.6],[.135,10.62],[.125,high]],24));m.add(k.place(k.ring(k.place(k.bolt({r:.022}),{at:[.28,0,0]}),8),{out:[0,1,0],at:[0,.84,0]}))
  m.crate(F.GAP,-.07,.07,1.5,2.1,.174,.1765);m.slab(F.GALVANISED,-.065,.065,1.505,2.095,.17,.185,.006);m.add(k.place(k.screw({r:.009}),{at:[0,2.05,.185]}),k.place(k.screw({r:.009}),{at:[0,1.55,.185]}));for(let i=0;i<30;i++)m.rod(F.GALVANISED,[(i%2?1:-1)*.13,3+i*.42,0],[(i%2?1:-1)*.33,3+i*.42,0],.011,6)
  m.slab(F.DARK_STEEL,-2.7,2.7,high-.08,high+.08,-.1,.1,.012);for(const u of [-2.3,-.8,.8,2.3])m.add(k.place([[F.DARK_STEEL,k.cup(1.0,.7,.2,{e:.4})],[F.STEEL,k.border(k.rect(1.02,.72,.06),k.rect(.9,.6,.04),{z0:-.02,z1:.01})],...Array.from({length:7},(_,i)=>[F.DARK_STEEL,slab(-.42+i*.14-.01,-.42+i*.14+.01,-.26,.26,-.28,-.17,.003)])],{out:[0,-Math.cos(.35),Math.sin(.35)],at:[u,high-.36,.39]}))
  return m
}
export {axle,cabin,guard,rails}
