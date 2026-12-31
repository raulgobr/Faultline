import {F,Mesh,SIDES,TAU,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps} from './terminal-kit.mjs'

// The passenger hall of Breakwater Field up close, piece by piece as its members
// stand in airport-terminal.js. OWN is the paint of the member.
const W=12.48,SPRING=7.9,RISE=4,LONG=12.5,HALF=W/2
const inner=(x,wide=W)=>RISE*.8*(1-(2*x/wide)**2)
const slope=(x,wide=W)=>-RISE*.8*8*x/wide**2
// A profile of [out, up] pairs drawn along the arch, at z looking towards dir.
const along=(xs,profile,z,dir,wide=W,lift=0)=>sheet(xs,steps(0,profile.length-1,profile.length-1),(x,v)=>{
  const i=Math.min(profile.length-2,Math.max(0,Math.floor(v))),t=v-i,a=profile[i],b=profile[i+1]
  return [x,inner(x,wide)+lift+a[1]+(b[1]-a[1])*t,z+dir*(a[0]+(b[0]-a[0])*t)]
})
// A bar with a square section that follows the arch: below and beside it.
function rib(z,w,high,wide,lift,n=22){
  const m=new Mesh(),xs=steps(-wide/2,wide/2,n)
  const face=(f,out)=>m.add(facing(sheet(xs,[0,1],f),out))
  face((x,v)=>[x,inner(x,wide)+lift-high,z+(v-.5)*w],[0,-1,0])
  for(const s of SIDES)face((x,v)=>[x,inner(x,wide)+lift-high*v,z+s*w/2],[0,0,s])
  return m
}

// ---- the roof seen from outside: sheets of white metal with standing seams ----
export function roof(){
  const wide=W-.06,L=LONG-.04,m=model(),xs=steps(-wide/2,wide/2,20),top=.8
  m.put(F.OWN,facing(sheet(xs,[-L/2,L/2],(x,z)=>[x,inner(x,wide)+top,z]),[0,1,0]))
  for(const z of steps(-L/2+.24,L/2-.24,26)){
    m.put(F.OWN,facing(sheet(steps(-wide/2,wide/2,12),[0,1,1,2,2,3],(x,v)=>{
      const [dz,dy]=v<=1?[-.016,.05*v]:v<=2?[-.016+.032*(v-1),.05]:[.016,.05*(3-v)]
      return [x,inner(x,wide)+top+dy,z+dz]
    }),v=>[0,.2,0]))
  }
  // The front edge: a rounded nose with a drip, a shadow gap and a line of light below.
  const nose=[[-.02,.8],[.05,.8],[.09,.76],[.1,.7],[.1,.34],[.085,.3],[.05,.285]]
  for(const s of SIDES){
    m.put(F.OWN,facing(along(xs,nose,s*L/2,s,wide),[0,0,s]))
    m.put(F.GAP,facing(along(xs,[[.05,.285],[.03,.285],[.03,.2]],s*L/2,s,wide),[0,0,s]))
    m.put(F.ALUMINIUM,facing(along(xs,[[.03,.2],[.06,.19],[.06,.02],[0,0]],s*L/2,s,wide),[0,0,s]))
    m.put(F.LAMP,facing(along(steps(-wide*.46,wide*.46,18),[[.045,.268],[.045,.238]],s*L/2,s,wide),[0,0,s]))
  }
  // A line to hook on to along the ridge.
  for(const z of steps(-L/2+.6,L/2-.6,4)){
    m.put(F.STEEL,rod([0,3.98,z],[0,4.34,z],.022))
    m.slab(F.STEEL,-.1,.1,3.98,4.02,z-.1,z+.1)
  }
  m.put(F.STEEL,pipe([[0,4.32,-L/2+.6],[0,4.32,L/2-.6]],.007,5))
  return m
}

// ---- the ceiling: slats of ash below arches of glued timber ----
export function ceiling(){
  const wide=W-.5,L=LONG-.3,m=model(),n=60,step=wide/n
  m.put(F.GAP,facing(sheet(steps(-wide/2,wide/2,20),[-L/2,L/2],(x,z)=>[x,inner(x,wide)+.1,z]),[0,-1,0]))
  for(let i=0;i<n;i++){
    const x=-wide/2+(i+.5)*step,lean=Math.atan(slope(x,wide)),y=inner(x,wide)
    for(let j=0;j<4;j++){
      const z0=-L/2+j*L/4+.006,z1=z0+L/4-.012
      m.put(F.OWN,crate(-step*.41,step*.41,.012+.012*((i*7+j*3)%3),.07,z0,z1,'y+').turned(2,lean).moved(x,y,0))
    }
  }
  const ribs=[-5.95,-3.05,0,3.05,5.95]
  for(const z of ribs){
    m.put(F.OWN,rib(z,.2,.36,wide,.06))
    // Lines between the boards that the arch is glued from.
    for(const [dy,f] of [[-.1,F.GAP],[-.2,F.GAP]])for(const s of SIDES)
      m.put(f,facing(sheet(steps(-wide/2,wide/2,22),[0,1],(x,v)=>[x,inner(x,wide)+dy-.006*v,z+s*.1012]),[0,0,s]))
    for(const s of SIDES){
      const x=s*(wide/2-.34),lean=Math.atan(slope(x,wide))
      for(const e of SIDES){
        m.put(F.DARK_STEEL,slab(-.32,.32,-.34,.02,e*.1-.006+e*.006,e*.1+.006+e*.006,.003).turned(2,lean).moved(x,inner(x,wide)+.03,z))
        m.add(k.place(bolts([[-.22,-.08,0],[0,-.08,0],[.22,-.08,0],[-.22,-.24,0],[0,-.24,0],[.22,-.24,0]].map(([a,b])=>[a,b,.112]),[0,0,1],.018),
          {roll:e>0?lean:-lean,yaw:e>0?0:Math.PI,at:[x,inner(x,wide)+.03,z]}))
      }
    }
  }
  // Aluminium channels carry the two lines of light.
  for(const s of SIDES){
    const y=inner(.21*W)+.07-.13,z=(LONG-1.6)/2
    for(const e of SIDES)m.slab(F.ALUMINIUM,s*2.6+e*.128-.014,s*2.6+e*.128+.014,y-.05,y+.09,-z-.03,z+.03,.004)
    m.slab(F.ALUMINIUM,s*2.6-.13,s*2.6+.13,y+.05,y+.09,-z-.03,z+.03,.004)
    for(const e of SIDES)m.slab(F.ALUMINIUM,s*2.6-.13,s*2.6+.13,y-.05,y+.09,e*(z+.02)-.012,e*(z+.02)+.012,.004)
    for(const h of [-4.5,-1.5,1.5,4.5])m.rod(F.STEEL,[s*2.6,y+.08,h],[s*2.6,inner(2.6,wide)+.05,h],.007,5)
  }
  // Sprinklers on their pipe, loudspeakers, spots and what smells the smoke.
  const high=RISE*.8-.42
  m.put(F.RED,pipe([[.5,high,-L/2],[.5,high,L/2]],.034,10))
  for(const z of [-4.5,-1.5,1.5,4.5]){
    m.put(F.RED,pipe([[.5,high,z],[1.55,high,z],[1.55,high-.16,z]],.019,8,.07),k.spin([[.045,high-.03],[.045,high+.03]],10).moved(.5,0,z))
    m.add(k.place([[F.BRASS,k.spin([[0,-.07],[.03,-.07],[.03,-.064],[.006,-.06],[.008,-.02],[.018,0]],8)]],{at:[1.55,high-.16,z]}))
    m.rod(F.STEEL,[.5,high,z+.4],[.5,high+.5,z+.4],.006,5)
    for(const s of SIDES){
      const x=s*4.05,lean=Math.atan(slope(x,wide)),y=inner(x,wide)
      m.add(k.place([[F.WHITE,k.turn([[.125,-.02],[.125,.012],[.1,.018],[.092,-.03]],20)],[F.LAMP,k.disc(.092,-.03,-.02,18)]],{out:[Math.sin(lean),-Math.cos(lean),0],at:[x,y,z]}))
    }
  }
  for(const z of [-3,3]){
    m.add(k.place([[F.WHITE,k.turn([[.16,-.02],[.16,.01],[.13,.022],[.12,.006]],22)],[F.PLASTIC,k.dome(.12,.02,18,2,.004)]],{out:[0,-1,0],at:[-.9,inner(.9,wide),z]}))
    m.add(k.place([[F.WHITE,k.turn([[.06,0],[.055,.03],[.03,.045],[0,.045]],14)]],{out:[0,-1,0],at:[-1.5,inner(1.5,wide),z*.4]}))
  }
  m.add(k.place(k.cableTray({l:L,w:.24,cables:3}),{yaw:Math.PI/2,at:[-.35,high+.05,0]}))
  m.add(k.place(k.camera({kind:'dome'}),{out:[0,-1,0],at:[2.05,inner(2.05,wide),0]}))
  return m
}

// ---- a forked column with the gutter that it carries ----
export function column(){
  const m=model()
  m.put(F.CONCRETE,k.spin([[.545,0],[.545,.05],[.52,.06],[.52,.56],[.49,.61],[.4,.635],[0,.635]],40))
  m.put(F.STEEL,k.spin([[.53,.08],[.53,.2],[.521,.2]],40),k.spin([[.36,.63],[.36,.665],[.35,.672],[0,.672]],32))
  m.add(k.place(k.ring(k.place(k.bolt({r:.019,h:.022}),{at:[.305,0,0]}),10),{out:[0,1,0],at:[0,.67,0]}))
  for(let i=0;i<8;i++)m.put(F.OWN,k.plate([[.2,0],[.33,0],[.33,.03],[.235,.2],[.2,.2]],{z0:-.008,z1:.008,back:true}).moved(0,.67,0).turned(1,i/8*TAU))
  // The shaft with a skirt of steel against trolleys, and its welds.
  m.put(F.OWN,k.spin([[.232,.67],[.232,2.6],[.236,2.6],[.238,2.612],[.236,2.624],[.231,2.624],[.228,4.86],[.24,4.88],[.24,5.02],[.215,5.1]],36))
  m.put(F.STEEL,k.spin([[.234,.75],[.243,.76],[.243,1.64],[.234,1.65]],36))
  m.put(F.GAP,crate(-.003,.003,.77,1.63,.2435,.2442,''))
  m.put(F.OWN,k.spin([[0,4.95],[.2,4.98],[.25,5.1],[.245,5.24],[.2,5.36],[.11,5.44],[0,5.46]],28))
  for(const s of SIDES){
    // Cigar-shaped limbs end in a fork with a pin.
    const a=[0,5.12,0],b=[0,SPRING-.42,s*3.96],d=k.between(a,b,1)
    m.put(F.OWN,k.tubeMesh(steps(0,1,12).map(t=>k.between(a,d,t)),t=>t<.06?.17:.115+.055*Math.sin(Math.min(1,t*1.15)*Math.PI*.85)-t*.05,{n:20}))
    for(const t of [.1,.86])m.put(F.STEEL,k.tubeMesh([k.between(a,b,t),k.between(a,b,t+.008)],t<.5?.172:.105,{n:20}))
    m.add(k.place([...[-.055,.055].map(x=>[F.STEEL,k.plate(k.rounded([[-.09,-.22],[.09,-.22],[.075,.13],[-.075,.13]],.05),{z0:x-.012,z1:x+.012,bevel:.003,back:true})]),
      [F.CHROME,k.disc(.034,-.09,.09,14)],...k.bolt({at:[0,0,.09],r:.036,n:6})],{out:[1,0,0],up:[0,1,s*1.25],at:[0,SPRING-.33,s*4.1]}))
    m.slab(F.STEEL,-.17,.17,SPRING-.2,SPRING-.165,s*4.2-.24,s*4.2+.24,.004)
    m.add(bolts([[-.12,0,-.17],[.12,0,-.17],[-.12,0,.17],[.12,0,.17]].map(([x,,z])=>[x,SPRING-.2,s*4.2+z]),[0,-1,0],.018))
  }
  gutter(m)
  drain(m)
  return m
}
function gutter(m){
  const y0=SPRING-.13,y1=SPRING+.37,z=LONG/2-.02
  // A trough of folded steel with flanges, seen from below and from the end.
  for(const s of SIDES){
    m.slab(F.DARK_STEEL,Math.min(s*.31,s*.29),Math.max(s*.31,s*.29),y0+.03,y1,-z,z,.004)
    m.slab(F.DARK_STEEL,Math.min(s*.34,s*.27),Math.max(s*.34,s*.27),y1-.03,y1,-z,z,.004)
    m.slab(F.DARK_STEEL,Math.min(s*.34,s*.2),Math.max(s*.34,s*.2),y0-.012,y0+.022,-z,z,.004)
    for(let i=0;i<24;i++)m.add(k.rivet({r:.014,at:[s*.312,y0+.09,-z+.27+i*.52],out:[s,0,0]}))
  }
  m.crate(F.DARK_STEEL,-.29,.29,y0+.02,y0+.03,-z,z)
  m.crate(F.GAP,-.27,.27,y0+.12,y0+.13,-z,z,'y-')
  for(const e of [-3.1,0,3.1]){
    m.slab(F.STEEL,-.325,.325,y0-.02,y0-.008,e-.16,e+.16,.003)
    m.add(bolts([-.26,.26].flatMap(x=>[-.11,.11].map(v=>[x,y0-.02,e+v])),[0,-1,0],.015))
  }
  for(const s of SIDES){
    m.slab(F.DARK_STEEL,-.33,.33,y0-.02,y1+.02,s*z-.012,s*z+.012,.004)
    m.add(bolts([-.25,.25].flatMap(x=>[y0+.07,y1-.09].map(y=>[x,y,s*(z+.012)])),[0,0,s],.016))
  }
}
function drain(m){
  const x=.315,z=.1
  m.put(F.GALVANISED,k.spin([[.056,.16],[.056,SPRING-.45],[.062,SPRING-.45],[.062,SPRING-.36],[.1,SPRING-.2],[.1,SPRING-.13]],16).moved(x,0,z))
  for(const y of [1.9,3.6,5.3])m.put(F.GALVANISED,k.spin([[.056,y],[.064,y],[.064,y+.09],[.056,y+.09]],16).moved(x,0,z))
  for(const y of [.95,2.7,4.4,6.4]){
    m.put(F.STEEL,k.spin([[.057,y],[.063,y],[.063,y+.035],[.057,y+.035]],16).moved(x,0,z))
    m.slab(F.STEEL,.2,x-.05,y+.004,y+.03,z-.012,z+.012,.002)
  }
  // The lid for the rod, and the shoe above the drain.
  m.add(k.place([[F.GALVANISED,k.disc(.045,0,.05,14)],...k.bolt({at:[0,0,.05],r:.012})],{out:[1,0,.4],at:[x+.05,.7,z+.02]}))
  m.put(F.GALVANISED,pipe([[x,.18,z],[x,.1,z],[x+.12,.03,z+.05]],.057,14,.05))
  m.slab(F.DARK_STEEL,x+.02,x+.3,.004,.018,z-.09,z+.19,.003)
}

// ---- the title on the edge of the roof: a truss with its floodlights ----
export function title(){
  const m=model(),half=11,y0=12.7,y1=14.98,z=-18.3,n=22
  const at=(i,y,d)=>[-half+i,y,z+d]
  for(const [y,d] of [[y0,0],[y1,0],[y0,.55],[y1,.55]])m.put(F.DARK_STEEL,pipe([at(0,y,d),at(n,y,d)],.05,8))
  for(let i=0;i<=n;i++){
    for(const d of [0,.55])m.rod(F.DARK_STEEL,at(i,y0,d),at(i,y1,d),.022,6)
    m.rod(F.DARK_STEEL,at(i,y0,0),at(i,y0,.55),.022,6)
    m.rod(F.DARK_STEEL,at(i,y1,0),at(i,y1,.55),.022,6)
    if(i<n){
      m.rod(F.DARK_STEEL,at(i,i%2?y1:y0,.55),at(i+1,i%2?y0:y1,.55),.018,6)
      m.rod(F.DARK_STEEL,at(i,y0,i%2?0:.55),at(i+1,y0,i%2?.55:0),.016,6)
    }
  }
  for(const y of [y0+.55,y1-.4])m.slab(F.ALUMINIUM,-half+.2,half-.2,y-.03,y+.03,z-.09,z-.05,.006)
  // Somebody has to change the lamps: a grating behind the letters.
  m.crate(F.GALVANISED,-half,half,y0+.04,y0+.06,z+.08,z+.5)
  for(let i=0;i<=44;i++)m.crate(F.GALVANISED,-half+i*.5-.006,-half+i*.5+.006,y0+.05,y0+.085,z+.08,z+.5)
  for(const x of [-9,-5.4,-1.8,1.8,5.4,9]){
    m.put(F.DARK_STEEL,pipe([[x,y0-.02,z],[x,y0-.12,z-.75]],.02,6))
    m.add(k.place(k.workLamp({w:.3,h:.16,d:.1,cells:[4,2],lit:true}),{at:[x,y0-.1,z-.8],out:[0,.62,.78]}))
  }
  for(const x of [-10.8,-6.24,0,6.24,10.8])m.add(bolts([-.06,.06].flatMap(a=>[y0+.2,y1-.2].map(y=>[x+a,y,z-.05])),[0,0,-1],.018))
  m.put(F.RUBBER,k.tubeMesh(k.sag([-half,y0+.25,z+.5],[half,y0+.25,z+.5],.12,24),.014,{n:5}))
  return m
}

// ---- the board with the departures ----
export function board(){
  const y=5.9,z=-1.5,w=9.6,h=2.6,m=model()
  m.put(F.BLACK,k.plate(k.rect(w+.12,h+.12,.06),{z0:-.12,z1:.15,bevel:.02}).moved(0,y,z).turned(1,0))
  // The face looks to the doors, to -z: a frame, and seven rows in slots.
  const face=model()
  face.put(F.ALUMINIUM,k.border(k.rect(w+.16,h+.16,.08),k.rect(w-.02,h-.02,.03),{z0:0,z1:.045,bevel:.012}))
  face.put(F.BLACK,k.plate(k.rect(w,h),{z0:0,z1:.006}))
  for(let i=0;i<5;i++){
    const v=h/2-.45-i*.52
    face.put(F.GAP,k.plate(k.rect(w-.3,.42,.02),{z0:.006,z1:.009}).moved(0,v,0))
    for(const s of [-.23,.23])face.slab(F.DARK_STEEL,-w/2+.12,w/2-.12,v+s-.012,v+s+.012,.004,.014,.003)
    // Flaps: every field has a line across its middle.
    for(let j=0;j<40;j++)face.crate(F.BLACK,-w/2+.2+j*.23,-w/2+.2+j*.23+.205,v-.19,v+.19,.009,.0125,'z-')
    face.crate(F.GAP,-w/2+.2,w/2-.2,v-.004,v+.004,.0125,.0132,'z-')
  }
  m.add(face.at({out:[0,0,-1],at:[0,y,z-.147]}))
  const back=model()
  for(const x of [-3.6,-1.2,1.2,3.6])back.add(k.place(k.louvre({w:1.7,h:.5,blades:9,finish:F.DARK_STEEL}),{at:[x,.6,0]}),k.place(k.fan({r:.12}),{at:[x,-.4,0]}))
  for(const x of [-4.6,-2.4,0,2.4,4.6])back.slab(F.DARK_STEEL,x-.03,x+.03,-h/2,h/2,0,.05)
  back.put(F.RUBBER,k.tubeMesh(k.curve([[-4,-.9,.04],[-2,-.98,.05],[1,-.86,.05],[4,-.95,.04]],8),.014,{n:6}))
  m.add(back.at({at:[0,y,z+.15]}))
  for(const s of SIDES){
    const x=s*3.2,top=10.2
    m.put(F.STEEL,rod([x,y+1.34,z],[x,top,z],.02,8))
    m.put(F.STEEL,k.spin([[.02,0],[.045,.03],[.045,.28],[.02,.31]],10).moved(x,y+1.72,z))
    m.slab(F.STEEL,x-.14,x+.14,y+1.33,y+1.36,z-.1,z+.1,.004)
    m.add(bolts([-.1,.1].map(a=>[x+a,y+1.36,z]),[0,1,0],.016))
    m.rod(F.STEEL,[x,y+1.36,z+.1],[x+s*1.4,top-.4,z+2.4],.007,5)
  }
  // The clock of the hall hangs below it.
  m.put(F.STEEL,rod([0,y-1.5,z],[0,y-1.32,z],.025,8))
  for(const s of SIDES)m.add(clock().at({out:[0,0,s],at:[0,y-1.92,z+s*.04]}))
  m.put(F.BLACK,k.disc(.44,-.05,.05,36).moved(0,y-1.92,z))
  return m
}
function clock(){
  const m=model()
  m.put(F.ALUMINIUM,k.turn([[.44,-.02],[.46,.03],[.44,.05],[.41,.045],[.405,.02]],40))
  m.put(F.WHITE,k.disc(.41,0,.018,40))
  for(let i=0;i<60;i++){
    const five=i%5===0
    m.put(F.BLACK,crate(-.004*(five?3:1),.004*(five?3:1),five?.31:.35,.385,.018,.0195,'z-').turned(2,i/60*TAU))
  }
  const hand=(w,l,a)=>m.put(F.BLACK,k.plate([[-w,-.07],[w,-.07],[w*.6,l],[-w*.6,l]],{z0:.022,z1:.027}).turned(2,a))
  hand(.016,.21,-1.05);hand(.011,.33,1.35)
  m.put(F.RED,k.plate(k.rect(.006,.4,0,1,0,.1),{z0:.029,z1:.032}).turned(2,2.6),k.disc(.02,.02,.036,12))
  return m
}
