import {F,SIDES,TAU,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps,stripes} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'

// The passenger bridge between the hall and an aircraft. The three bridges have the
// same length, so every member has one model in the frame of its part list, see
// jetBridge() in airport-terminal.js. OWN is the paint of the tunnels.
const LONG=Math.hypot(7.75,20.5),HIGH=3.95,LOW=2.92,PITCH=Math.atan2(HIGH-LOW,LONG)

// A wall of pressed sheet: ribs run upwards, a band stays flat for windows.
function ribbed(m,x,y0,y1,z0,z1,out,pitch=.24,deep=.028){
  const n=Math.max(1,Math.round((z1-z0)/pitch)),w=(z1-z0)/n
  for(let i=0;i<n;i++){
    const a=z0+i*w,row=[[0,0],[.14,1],[.5,1],[.64,0],[1,0]].map(([t,d])=>[a+t*w,x+out*deep*d])
    for(let j=1;j<row.length;j++){
      const [[p,u],[q,v]]=[row[j-1],row[j]]
      m.put(F.OWN,facing(sheet([p,q],[y0,y1],(z,y)=>[u+(v-u)*(z-p)/(q-p),y,z],{h:w*.02}),[out,0,0]))
    }
  }
}
// One of the two tunnels, along z around its own middle, `w` wide and `h` high.
function tunnel(w,h,long,{seal=false}={}){
  const m=model(),half=long/2,H=h/2,y0=-H+.12,sill=-.12,head=.8
  for(const s of SIDES){
    const x=s*w/2
    ribbed(m,x-s*.03,y0,sill-.05,-half,half,s)
    ribbed(m,x-s*.03,head+.05,H-.02,-half,half,s)
    // The window band: a frame, a seal, panes between slim posts.
    m.slab(F.ALUMINIUM,...sort(x-s*.04,x+s*.012),sill-.06,sill,-half+.05,half-.05,.006)
    m.slab(F.ALUMINIUM,...sort(x-s*.04,x+s*.012),head,head+.06,-half+.05,half-.05,.006)
    m.crate(F.WINDOW,...sort(x-s*.045,x-s*.022),sill,head,-half+.1,half-.1)
    const n=Math.round((long-.3)/1.5)
    for(let i=0;i<=n;i++){
      const z=-half+.15+i*(long-.3)/n
      m.slab(F.ALUMINIUM,...sort(x-s*.04,x+s*.008),sill-.02,head+.02,z-.035,z+.035,.006)
      for(const y of [sill-.03,head+.03])m.add(k.rivet({r:.009,at:[x+s*.012,y,z],out:[s,0,0]}))
      if(i<n){
        const c=z+(long-.3)/n/2,wide=(long-.3)/n/2-.045
        for(const y of [sill+.012,head-.012])m.crate(F.RUBBER,...sort(x-s*.025,x-s*.014),y-.012,y+.012,c-wide,c+wide)
        for(const e of SIDES)m.crate(F.RUBBER,...sort(x-s*.025,x-s*.014),sill,head,c+e*wide-.012,c+e*wide+.012)
      }
    }
    // Lower and upper chords, a gutter with its drip, and a cable duct with clips.
    m.slab(F.GALVANISED,...sort(x-s*.05,x+s*.06),-H-.13,-H+.12,-half,half,.012)
    m.slab(F.GALVANISED,...sort(x-s*.05,x+s*.075),H-.03,H+.07,-half,half,.012)
    m.crate(F.GAP,...sort(x+s*.02,x+s*.06),H+.068,H+.072,-half,half)
    for(let i=0;i<Math.floor(long/.62);i++)m.add(k.rivet({r:.011,at:[x+s*.06,-H+.02,-half+.3+i*.62],out:[s,0,0]}))
    m.put(F.RUBBER,k.tubeMesh([[x+s*.035,-H+.2,-half],[x+s*.035,-H+.2,half]],.022,{n:7}),k.tubeMesh([[x+s*.03,-H+.26,-half],[x+s*.03,-H+.26,half]],.013,{n:6}))
    for(let i=0;i<=Math.floor(long/1.1);i++)m.slab(F.STEEL,...sort(x-s*.0,x+s*.065),-H+.17,-H+.285,-half+.15+i*1.1-.014,-half+.15+i*1.1+.014,.003)
  }
  // Below: joists, a duct for conditioned air, a channel for the drives.
  m.crate(F.DARK_STEEL,-w/2,w/2,-H-.02,-H,-half,half)
  for(let i=0;i<=Math.floor(long/.9);i++){
    const z=-half+.1+i*.9
    m.slab(F.GALVANISED,-w/2,w/2,-H-.11,-H-.095,z-.05,z+.05,.003);m.crate(F.GALVANISED,-w/2,w/2,-H-.1,-H-.01,z-.006,z+.006)
  }
  for(const x of [-.45,.45])m.slab(F.DARK_STEEL,x-.05,x+.05,-H-.17,-H-.09,-half,half,.006)
  // On the roof: folded seams, a walkway with a rail, lamps.
  m.slab(F.OWN,-w/2,w/2,H-.02,H+.03,-half,half,.012)
  for(let z=-half+.55;z<half;z+=.55)m.crate(F.OWN,-w/2+.06,w/2-.06,H+.03,H+.062,z-.012,z+.012,'y-')
  frames(m,w,h,half,seal)
  return m
}
function frames(m,w,h,half,seal){
  const outline=(a,b)=>k.rect(w+a,h+b,.04,2)
  for(const z of [-half+.08,0,half-.08]){
    m.put(F.GALVANISED,k.border(outline(.24,.24),outline(-.02,-.02),{z0:z-.07,z1:z+.07,bevel:.012,back:true}))
    for(const s of SIDES)for(const y of [-1.05,-.6,.95,1.2])for(const e of SIDES)m.add(k.bolt({r:.017,n:6,at:[s*(w/2+.06),y*h/2.6,z+e*.07],out:[0,0,e]}))
  }
  if(!seal)return
  // Where the wide tunnel slides over the narrow one: brushes, rollers and a chain of cables.
  m.put(F.RUBBER,k.border(outline(.1,.1),outline(-.24,-.18),{z0:-half-.05,z1:-half+.02,back:true}))
  for(const s of SIDES){
    m.put(F.STEEL,k.spin([[0,-.09],[.085,-.09],[.09,-.08],[.09,.08],[.085,.09],[0,.09]],18).turned(2,Math.PI/2).moved(s*(w/2-.02),-h/2-.18,-half+.2))
    m.slab(F.YELLOW,...sort(s*(w/2-.14),s*(w/2+.1)),-h/2-.3,-h/2-.06,-half+.06,-half+.12,.006)
    m.add(k.place(k.workLamp({w:.24,h:.16,d:.08,cells:[3,2],lit:true}),{out:[s*.4,-.55,.72],at:[s*(w/2+.08),h/2+.2,half-.1]}))
  }
  for(let i=0;i<26;i++)m.slab(F.PLASTIC,-w/2-.17,-w/2-.09,-h/2-.02,-h/2+.05,-half+.3+i*.12,-half+.4+i*.12,.012)
}
// Middles and lengths as in tunnel() of airport-terminal.js. The model stands at the middle.
const lengthOf=(a,b)=>(b-a)/Math.cos(PITCH)
export const inner=()=>tunnel(2.5,2.6,lengthOf(1.5,LONG*.56))
export const outer=()=>tunnel(2.85,2.85,lengthOf(LONG*.5,LONG-.8),{seal:true})

// ---- the round house at the wall ----
export function post(){
  const m=model(),y=HIGH,n=44
  m.put(F.CONCRETE,k.spin([[.72,0],[.72,.1],[.66,.14],[.625,.14],[.625,1.9],[.615,1.91],[.615,1.93],[.625,1.94],[.625,y-.62],[.9,y-.36]],36))
  m.put(F.YELLOW,k.spin([[.63,.5],[.634,.5],[.634,.78],[.63,.78]],36));m.put(F.BLACK,k.spin([[.63,.78],[.634,.78],[.634,1.06],[.63,1.06]],36));m.put(F.YELLOW,k.spin([[.63,1.06],[.634,1.06],[.634,1.34],[.63,1.34]],36))
  m.put(F.GALVANISED,k.spin([[.9,y-.4],[1.95,y-.36],[1.97,y-.33],[1.97,y-.07],[1.94,y-.04]],n))
  for(let i=0;i<12;i++)m.put(F.GALVANISED,k.plate([[.62,-.85],[.72,-.85],[1.85,-.4],[1.85,-.34],[.62,-.34]],{z0:-.014,z1:.014,back:true}).moved(0,y,0).turned(1,i/12*TAU))
  // A curtain of narrow slats that rolls up as the bridge turns, below and above the glass.
  const slats=(y0,y1)=>facing(sheet(steps(0,TAU,264),[y0,y1],(a,v)=>{
    const r=1.868+.015*Math.cos(a*88)
    return [Math.sin(a)*r,v,Math.cos(a)*r]
  }),v=>[v[0],0,v[2]])
  m.put(F.OWN,slats(y-.04,y+.98),slats(y+2.03,y+2.82))
  m.put(F.WINDOW,k.spin([[1.84,y+1.1],[1.84,y+2.05]],n))
  for(const h of [1.03,2.05])m.put(F.ALUMINIUM,k.spin([[1.84,y+h-.05],[1.9,y+h-.045],[1.9,y+h+.045],[1.84,y+h+.05]],n))
  for(let i=0;i<16;i++){
    const a=(i+.5)/16*TAU
    m.put(F.ALUMINIUM,slab(-.035,.035,y+1.05,y+2.05,1.83,1.888,.006).turned(1,a))
  }
  m.put(F.GALVANISED,k.spin([[1.9,y+2.8],[2.02,y+2.82],[2.02,y+3],[1.97,y+3.02],[1.2,y+3.1],[0,y+3.12]],n))
  m.put(F.GAP,k.spin([[1.9,y+2.79],[1.96,y+2.8]],n))
  m.add(k.place(k.fan({r:.32,square:true}),{out:[0,1,0],at:[.5,y+3.13,.4]}),k.place(k.louvre({w:.8,h:.4}),{out:[0,.3,1],at:[-.5,y+3.3,.2]}))
  m.slab(F.GALVANISED,-.95,-.05,y+3.08,y+3.56,-.5,.18,.02)
  // Pipes, a cabinet with its lamp and a ladder at the pillar.
  for(const [a,r] of [[2.4,.045],[2.62,.03],[2.8,.03]])m.put(F.GALVANISED,rod([Math.sin(a)*.69,.1,Math.cos(a)*.69],[Math.sin(a)*.69,y-.5,Math.cos(a)*.69],r,10))
  for(const h of [.8,1.9,2.9])m.add(k.place([[F.STEEL,crate(-.2,.2,-.018,.018,.0,.075)]],{out:[Math.sin(2.6),0,Math.cos(2.6)],at:[Math.sin(2.6)*.62,h,Math.cos(2.6)*.62]}))
  m.add(cabinet().at({out:[-1,0,0],at:[-.63,.75,0]}))
  return m
}
function cabinet(){
  const m=model()
  m.slab(F.GREY,-.3,.3,0,.95,0,.24,.012);m.crate(F.GAP,-.275,.275,.03,.92,.24,.2415);m.slab(F.GREY,-.27,.27,.035,.915,.24,.252,.006)
  m.add(k.latch({at:[.21,.5,.252]}),k.place(k.louvre({w:.3,h:.12,blades:4}),{at:[0,.18,.252]}))
  m.put(F.YELLOW,k.plate([[-.07,0],[.07,0],[0,.12]],{z0:.252,z1:.254}).moved(0,.7,0));m.put(F.BLACK,k.plate([[-.008,.095],[-.02,.055],[-.002,.055],[-.012,.02],[.022,.066],[.004,.066],[.012,.095]],{z0:.254,z1:.255}).moved(0,.7,0))
  for(const [x,c] of [[-.18,F.GREEN],[-.1,F.RED],[-.02,F.AMBER_LENS]])m.put(c,k.disc(.017,.252,.266,12).moved(x,.6,0))
  return m
}

// ---- the drive: two lifting columns on a bogie that steers ----
export function legs(){
  const z=LONG*.68,under=HIGH+(LOW-HIGH)*.68-.2,m=model()
  for(const s of SIDES){
    const x=s*1.7
    m.slab(F.GREY,x-.19,x+.19,.86,2.05,z-.21,z+.21,.02)
    m.slab(F.STEEL,x-.14,x+.14,2.05,under+.16,z-.16,z+.16,.012)
    for(const y of [.9,1.98])m.slab(F.DARK_STEEL,x-.215,x+.215,y,y+.07,z-.235,z+.235,.01)
    for(const e of SIDES)for(let i=0;i<5;i++)m.add(k.bolt({r:.014,n:6,at:[x+e*.19,1.1+i*.2,z+.12],out:[e,0,0]}))
    m.add(stripes(.36,.42,4).at({out:[s,0,0],at:[x+s*.192,1.25,z]}),stripes(.34,.42,4).at({out:[0,0,1],at:[x,1.25,z+.212]}),stripes(.34,.42,4).at({out:[0,0,-1],at:[x,1.25,z-.212]}))
    // The screw and its motor at the head.
    m.put(F.CHROME,rod([x-s*.24,1.0,z],[x-s*.24,under,z],.035,14))
    m.put(F.BLUE,k.spin([[0,0],[.1,0],[.11,.02],[.11,.26],[.09,.3],[0,.3]],18).moved(x-s*.24,.62,z))
    for(let i=0;i<7;i++)m.put(F.BLUE,k.spin([[.11,.05+i*.028],[.123,.055+i*.028],[.123,.063+i*.028],[.11,.068+i*.028]],18).moved(x-s*.24,.62,z))
    // The tyres run below a guard.
    const guard=k.arc(.6,.25,Math.PI-.25,10).map(([a,b])=>[a,b])
    for(let i=1;i<guard.length;i++)m.put(F.YELLOW,facing(sheet([0,1],[-1,1],(t,v)=>[s*1.15+v*.24,.52+guard[i-1][1]+(guard[i][1]-guard[i-1][1])*t,z+guard[i-1][0]+(guard[i][0]-guard[i-1][0])*t]),v=>[0,v[1]-.52,v[2]-z]))
    m.put(F.RUBBER,k.tubeMesh(k.curve([[x-s*.12,2.0,z+.2],[x-s*.25,1.5,z+.34],[s*.7,1.1,z+.36],[s*.35,1.45,z+.4]],6),.024,{n:7}),k.tubeMesh(k.curve([[x-s*.05,2.0,z+.2],[x-s*.18,1.35,z+.36],[s*.65,.98,z+.38],[s*.3,1.4,z+.4]],6),.018,{n:6}))
  }
  // The beam under the tunnel, the axle, the turntable and the box of the drive.
  m.slab(F.GALVANISED,-1.98,1.98,under-.13,under-.1,z-.3,z+.3,.006);m.slab(F.GALVANISED,-1.98,1.98,under+.2,under+.23,z-.3,z+.3,.006);m.slab(F.GALVANISED,-1.98,1.98,under-.12,under+.22,z-.02,z+.02,.004)
  for(let i=-6;i<=6;i++)m.crate(F.GALVANISED,i*.3-.006,i*.3+.006,under-.1,under+.2,z-.28,z+.28)
  m.slab(F.YELLOW,-1.86,1.86,.56,.88,z-.24,z+.24,.025);m.put(F.DARK_STEEL,k.spin([[.42,.88],[.42,.95],[.34,.96],[.34,1.02],[0,1.02]],30).moved(0,0,z))
  m.put(F.STEEL,k.spin([[.3,1.02],[.3,1.1],[0,1.1]],24).moved(0,0,z))
  m.slab(F.YELLOW,-.46,.46,1.1,1.98,z-.19,z+.4,.02);m.crate(F.GAP,-.42,.42,1.14,1.94,z+.4,z+.4015);m.slab(F.YELLOW,-.415,-.004,1.145,1.935,z+.4,z+.412,.006);m.slab(F.YELLOW,.004,.415,1.145,1.935,z+.4,z+.412,.006)
  for(const s of SIDES)m.add(k.place(k.louvre({w:.3,h:.2,blades:5}),{at:[s*.21,1.34,z+.412]}),k.latch({at:[s*.05,1.62,z+.412]}))
  m.put(F.AMBER_LENS,k.spin([[.055,1.98],[.055,2.04],[.05,2.1],[.02,2.13],[0,2.13]],16).moved(.3,0,z+.1));m.put(F.BLACK,k.spin([[.07,1.975],[.07,1.995],[.055,2]],16).moved(.3,0,z+.1))
  for(const s of SIDES)m.add(k.place(k.workLamp({w:.16,h:.12,cells:[2,2],lit:true}),{out:[s*.3,-.3,1],at:[s*1.2,.95,z+.27]}))
  return m
}

// ---- the cab at the door of the aircraft ----
// Its own frame: x to the side, y from the ground, the hood towards +z.
export function cab(){
  const m=model(),y=LOW,w=1.75
  m.slab(F.GALVANISED,-w-.05,w+.05,y-.3,y-.02,-1.35,1.35,.02);m.crate(F.CARPET,-w+.1,w-.1,y-.02,y-.005,-1.25,1.62)
  for(let i=0;i<9;i++)m.crate(F.ALUMINIUM,-w+.12,w-.12,y-.008,y+.004,1.0+i*.07,1.03+i*.07)
  for(const s of SIDES){
    // Corner posts, ribbed skirts and windows on both sides.
    const x=s*w
    for(const z of [-1.2,1.2])m.slab(F.OWN,x-.07,x+.07,y-.05,y+2.9,z-.08,z+.08,.02)
    for(let i=0;i<9;i++)m.slab(F.OWN,...sort(x-s*.03,x+s*.012+s*.02*(i%2)),y-.02,y+1.02,-1.12+i*.25,-1.12+i*.25+.245,.012)
    m.slab(F.ALUMINIUM,...sort(x-s*.05,x+s*.03),y+1.02,y+1.09,-1.12,1.12,.006);m.slab(F.ALUMINIUM,...sort(x-s*.05,x+s*.03),y+2.13,y+2.2,-1.12,1.12,.006)
    m.crate(F.WINDOW,...sort(x-s*.03,x-s*.01),y+1.09,y+2.13,-1.12,1.12)
    for(const z of [-.37,.37])m.slab(F.ALUMINIUM,...sort(x-s*.04,x+s*.02),y+1.08,y+2.14,z-.03,z+.03,.005)
    for(let i=0;i<9;i++)m.slab(F.OWN,...sort(x-s*.03,x+s*.012+s*.02*(i%2)),y+2.2,y+2.86,-1.12+i*.25,-1.12+i*.25+.245,.012)
  }
  // The back with the window of the driver, a wiper and a door to the stairs.
  m.slab(F.OWN,-w,w,y-.02,y+1.1,-1.27,-1.2,.012);m.slab(F.OWN,-w,w,y+2.3,y+2.88,-1.27,-1.2,.012)
  m.crate(F.WINDOW,-w+.1,w-.1,y+1.1,y+2.3,-1.25,-1.235)
  for(const x of [-w+.08,-.55,.55,w-.08])m.slab(F.ALUMINIUM,x-.04,x+.04,y+1.08,y+2.32,-1.285,-1.2,.006)
  m.add(k.place(k.wiper({l:.6,arm:.5}),{out:[0,0,-1],at:[.35,y+1.16,-1.27],roll:1.1}))
  // Roof with an upstand, lamps and a hoisted camera.
  m.slab(F.GALVANISED,-w-.08,w+.08,y+2.86,y+3.04,-1.4,1.4,.02);m.slab(F.OWN,-w,w,y+3.04,y+3.08,-1.3,1.3,.01)
  m.add(k.place(k.louvre({w:.8,h:.3}),{out:[0,0,-1],at:[-.7,y+3.28,-.62]}));m.slab(F.GREY,-1.2,-.2,y+3.08,y+3.5,-.6,.3,.02)
  for(const s of SIDES){
    m.add(k.place(k.workLamp({w:.26,h:.17,d:.09,cells:[3,2],lit:true}),{out:[s*.15,-.6,.8],at:[s*1.35,y+2.98,1.44]}),k.place(k.camera({kind:'bullet'}),{out:[-s*.3,-.5,1],at:[s*.9,y+2.92,1.42]}))
  }
  bellows(m,y)
  return m
}
// Folds of coated cloth between hoops, with a soft lip that meets the hull.
function bellows(m,y){
  const folds=7,z0=1.32,deep=.075
  const hoop=(w,h,z,finish,wide)=>m.put(finish,k.border(k.rect(w,h,.3,5,0,y+1.42),k.rect(w-wide*2,h-wide*2,.24,5,0,y+1.42),{z0:z-.012,z1:z+.012,bevel:.006,back:true}))
  for(let i=0;i<folds;i++){
    const z=z0+i*deep,a=3.42-i*.05,b=3.12-i*.04
    const [o,p]=[k.rect(a,b,.32,5,0,y+1.42),k.rect(a-.26,b-.26,.24,5,0,y+1.42)]
    for(const [from,to,u,v] of [[p,o,z,z+deep/2],[o,p,z+deep/2,z+deep]])for(let j=0;j<from.length;j++){
      const n=(j+1)%from.length
      m.put(F.CANVAS,facing(sheet([0,1],[0,1],(s,t)=>{
        const A=[from[j][0]+(from[n][0]-from[j][0])*s,from[j][1]+(from[n][1]-from[j][1])*s],B=[to[j][0]+(to[n][0]-to[j][0])*s,to[j][1]+(to[n][1]-to[j][1])*s]
        return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,u+(v-u)*t]
      },{h:.01,k:.01}),v=>[v[0],v[1]-y-1.42,0]))
    }
    if(i%2===0)hoop(a+.01,b+.01,z+deep/2,F.BLACK,.03)
  }
  const z=z0+folds*deep,lip=k.rect(3.0,2.75,.36,6,0,y+1.42).map(([a,b])=>[a,b,z+.03])
  m.put(F.RUBBER,k.tubeMesh([...lip,lip[0]],.075,{n:10}))
  // Yellow bumpers at the sill, on springs.
  for(const s of SIDES)m.put(F.YELLOW,slab(s*1.0-.16,s*1.0+.16,y-.2,y-.06,z-.12,z+.06,.03))
}

// ---- the short passage into the hall, around its own middle ----
export function passage(){
  const m=model(),w=2.5,h=2.7,half=1.5
  for(const s of SIDES){
    const x=s*w/2
    for(const [a,b] of [[-h/2+.1,-.2],[.9,h/2]])ribbed(m,x-s*.02,a,b,-half,half,s,.25,.025)
    m.crate(F.WINDOW,...sort(x-s*.03,x-s*.012),-.14,.84,-half+.1,half-.1)
    for(const y of [-.17,.87])m.slab(F.ALUMINIUM,...sort(x-s*.04,x+s*.014),y-.035,y+.035,-half,half,.006)
    for(const z of [-half+.06,-.5,.5,half-.06])m.slab(F.ALUMINIUM,...sort(x-s*.04,x+s*.01),-.16,.86,z-.035,z+.035,.006)
    m.slab(F.GALVANISED,...sort(x-s*.05,x+s*.08),-h/2-.18,-h/2+.1,-half,half,.012);m.slab(F.GALVANISED,...sort(x-s*.05,x+s*.08),h/2-.04,h/2+.08,-half,half,.012)
  }
  m.crate(F.OWN,-w/2,w/2,h/2,h/2+.03,-half,half);m.crate(F.GALVANISED,-w/2,w/2,-h/2-.16,-h/2-.1,-half,half)
  for(const z of [-half+.05,half-.05])m.put(F.GALVANISED,k.border(k.rect(w+.22,h+.26),k.rect(w-.06,h-.06),{z0:z-.05,z1:z+.05,bevel:.01,back:true}))
  return m
}
