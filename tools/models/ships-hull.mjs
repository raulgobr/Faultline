import {beamAt,railBeam,railHeight,waterBeam} from '../../src/game/hull-mesh.js'
import {Mesh,bar,cross,mix,pod,sheet,steps,strip,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'
import {Build,F,bitts,can,chain,cube,disc,ladder,lampOf,letters,porthole,railing,rod,torus,turned,vent} from './ships-kit.mjs'

// The hull of the container ship, in the frame of the ship: bow at +X, water line
// at y 0. It follows the shapes of hull-mesh.js to the millimetre, because those
// go on to stop shots and to throw the shadow. Whatever is added stands proud.
const LONG=85,WIDE=14,KEEL={y:-1.2,h:3.6},SIDE={y:2.9,h:4.6}
const both=[-1,1],{max,min,abs,PI}=Math
const rake=(u,v)=>u-(u>0?.055*(1-v)*(u/.5)**3:0)
const topY=u=>SIDE.y+SIDE.h*railHeight(u),deckY=u=>SIDE.y+SIDE.h*(railHeight(u)-.1746)
// Plating at u along the ship and v from the water line up to the rail.
const plating=(s,lift=0)=>(u,v)=>[LONG*rake(u,v),SIDE.y+SIDE.h*(-.5+(railHeight(u)+.5)*v),s*(WIDE*beamAt(u,v)+lift)]
const bottom=s=>(u,v)=>[LONG*(rake(u,0)-(u>0?.05*(1-v)*(u/.5)**4:0)),KEEL.y+KEEL.h*(v-.5),s*WIDE*waterBeam(u)*(.72+.28*Math.sqrt(max(0,v)))]
// The same the other way round: where the plating is at x and y, and its normal.
function hullAt(x,y,s){
  let u=x/LONG,v=0
  for(let i=0;i<9;i++){
    v=min(1,max(0,((y-SIDE.y)/SIDE.h+.5)/(railHeight(u)+.5)))
    u=min(.5,x/LONG+(u>0?.055*(1-v)*(u/.5)**3:0))
  }
  return s*WIDE*beamAt(u,v)
}
// Half the beam inside the bulwark at that height. The flare of the bow is hollow,
// so low down there is less room than the rail promises.
const inner=(x,y)=>max(0,min(WIDE*(railBeam(x/LONG)-.014),abs(hullAt(x,y,1))-.07))
function spotOn(x,y,s,lift=0){
  const h=.05,z=hullAt(x,y,s),dx=(hullAt(x+h,y,s)-hullAt(x-h,y,s))/(2*h),dy=(hullAt(x,y+h,s)-hullAt(x,y-h,s))/(2*h)
  const n=unit(-dx*s,-dy*s,1).map((c,k)=>k===2?c*s:c)
  return vertex([x+n[0]*lift,y+n[1]*lift,z+n[2]*lift],n)
}
// Lay flat work, built facing +Z around the origin, on the plating around (x,y).
const wrap=(x,y,s)=>m=>m.map(v=>{
  const to=spotOn(x+v[0]*s,y+v[1],s,v[2]),n=to.slice(3,6),k=n[0]*s,t=unit(s-n[0]*k,-n[1]*k,-n[2]*k),u=cross(n,t),q=v.slice(3,6)
  for(let i=0;i<3;i++){v[i]=to[i];v[3+i]=t[i]*q[0]+u[i]*q[1]+n[i]*q[2]}
})

const range=(a,b,step)=>steps(a,b,max(1,Math.ceil((b-a)/step-.001)))
// One length of hull from x=a to x=b, as shares of the length.
function shell(b,ua,ub,fine){
  const us=range(ua,ub,fine?ub>.3?.0065:.02:ub>.3?.022:.07),plates=new Mesh(),keel=new Mesh(),inside=new Mesh()
  for(const s of both){
    plates.add(sheet(us,fine?[0,.2,.4,.6,.8,.92,1]:[0,.35,.7,1],plating(s),{flip:s<0,uv:(u,v,p)=>[p[0],p[1]]}))
    keel.add(sheet(us,fine?[0,.12,.4,1]:[0,.25,1],bottom(s),{flip:s<0,uv:(u,v,p)=>[p[0],p[1]]}))
    // The inside of the bulwark, down to the deck.
    inside.add(sheet(us,fine?[0,.5,1]:[0,1],(u,v)=>{const x=LONG*u*.985,y=mix(deckY(u)-.03,topY(u),v);return [x,y,s*inner(x,y)]},{flip:s>0,uv:(u,v,p)=>[p[0],p[1]]}))
    const cap=us.map(u=>{const p=plating(s)(u,1),q=LONG*u*.985;return vertex([mix(p[0],q,.4),p[1],s*WIDE*max(.004,railBeam(u)-.006)],[0,1,0])})
    b.add(F.OWN,sweep(cap,fine?bar(.27,.05,-.01):[[-.13,.03,0,1],[.13,.03,0,1]]))
  }
  b.add(F.OWN,plates,keel,inside)
}
// The bent bar along the side that takes the knocks of the quay.
function strake(b,xa,xb,y,step,fine){
  for(const s of both)b.add(F.OWN,sweep(range(xa,xb,step).map(x=>spotOn(x,y,s)),fine?[[-.13,0,-1,0],[-.12,.05,-.8,.6],[-.05,.11,-.3,.95],[.05,.11,.3,.95],[.12,.05,.8,.6],[.13,0,1,0]]:bar(.26,.1),{caps:true}))
}
// Triangular stays that hold the bulwark from inside, and the slots below it.
function stays(b,xa,xb,step){
  for(let x=xa;x<=xb;x+=step)for(const s of both){
    const u=x/LONG,y0=deckY(u),y1=topY(u)-.1,z=s*(inner(x,y0)-.004),m=new Mesh()
    if(abs(z)<.9)continue
    for(const n of [-1,1]){
      const at=(dz,y)=>vertex([x+n*.008,y,z-s*dz],[n,0,0],dz,y)
      m.quad(at(0,y1),at(.09,y1),at(.38,y0),at(0,y0))
    }
    b.add(F.OWN,m,sweep([vertex([x,y1,z-s*.09],[0,0,-s]),vertex([x,y0,z-s*.38],[0,0,-s])],[[-.045,.004,0,1],[.045,.004,0,1]]))
  }
}
// Freeing ports: dark slots at deck height with a lip and two bars.
function ports(b,xs){
  for(const x of xs)for(const s of both){
    const y=deckY(x/LONG)+.16,on=wrap(x,y,s)
    b.add(F.GAP,on(cube(0,0,.006,.9,.2,.004,'-z+x-x+y-y')))
    b.add(F.OWN,on(sweep([[-.48,-.13],[.48,-.13],[.48,.13],[-.48,.13]].map(([x,y])=>vertex([x,y,0],[0,0,1])),bar(.06,.03),{closed:true})))
    for(const dx of [-.2,.2])b.add(F.STEEL,on(cube(dx,0,.014,.025,.2,.02,'-z')))
    // The pipe that drains the deck below it.
    b.add(F.RUSTY,on(torus([0,-.42,.02],.07,.018,'z',10,4)),on(disc([0,-.42,.012],.06,'z',8)))
  }
}
// A round chock for the ropes, let into the bulwark.
function chock(b,x,y,s,fine){
  const on=wrap(x,y,s),n=fine?18:8
  b.add(F.GAP,on(disc([0,0,.012],.2,'z',n).map(v=>{v[0]*=1.35})))
  b.add(F.DARK_STEEL,on((fine?torus([0,0,.03],.215,.06,'z',n,6):sweep(range(0,PI*2,PI/4).slice(0,8).map(a=>vertex([.22*Math.cos(a),.22*Math.sin(a),0],[0,0,1])),strip(.12,.07),{closed:true})).map(v=>{v[0]*=1.35})))
}
// Draught marks: a figure every second decimetre from the keel to the load line.
function marks(b,x,s,from,to){
  for(let y=from;y<=to+1e-6;y+=.4){
    const on=wrap(x,y,s),n=Math.round((y+3)*10)
    b.add(F.WHITE,on(letters(String(n/10|0)+(n%10?String(n%10):'0'),.17,{lift:.008,weight:.17,fine:false})))
    b.add(F.WHITE,on(cube(.34,-.2,.006,.14,.025,.006,'-z')))
  }
}
// The ring and the lines that say how deep she may lie.
function loadLine(b,x,s){
  const on=wrap(x,1.42,s),line=(cx,cy,w,h=.035)=>on(cube(cx,cy,.008,w,h,.008,'-z'))
  b.add(F.WHITE,on(torus([0,0,.004],.24,.02,'z',24,4)),line(0,0,.72),line(.95,-.22,.035,.62),line(1.12,.08,.32),line(1.12,-.08,.32),line(1.12,-.24,.32),line(1.12,-.4,.32),line(.78,.2,.32))
  b.add(F.WHITE,on(letters('B',.13,{lift:.008,fine:false}).moved(-.42,.13,0)),on(letters('V',.13,{lift:.008,fine:false}).moved(.42,.13,0)))
}
function anchor(b,s,fine){
  const x=33.4,y=2.95,on=wrap(x,y,s),n=fine?18:8
  // The bolster round the hawse pipe, and the anchor drawn up tight into it.
  b.add(F.OWN,on(turned([[.62,0],[.56,.12],[.44,.17],[.34,.12],[.31,0]],[0,0,0],n,'z')))
  b.add(F.GAP,on(disc([0,0,.05],.33,'z',n)))
  const a=new Mesh()
  a.add(rod([0,.1,.1],[0,-.92,.34],.095,fine?8:5,true),pod([0,-1.02,.36],[1.06,.34,.4],.55,fine?14:6,fine?8:4))
  for(const t of both){
    // A fluke is a wedge that lies against the plating with its point up.
    const f=new Mesh(),p=[[t*.17,-1.02,.32],[t*.78,-1,.32],[t*.66,.12,.16]],n2=unit(0,.14,1)
    const front=p.map(q=>vertex([q[0],q[1],q[2]+.16*(q[1]<-.5?1:.35)],n2)),back=p.map(q=>vertex(q,[0,0,-1]))
    f.tri(front[0],front[1],front[2])
    for(let i=0;i<3;i++){
      const j=(i+1)%3,e=unit(p[j][1]-p[i][1],p[i][0]-p[j][0],0),g=v=>vertex(v.slice(0,3),e[0]*(p[(i+2)%3][0]-p[i][0])+e[1]*(p[(i+2)%3][1]-p[i][1])>0?e.map(c=>-c):e)
      f.quad(g(front[i]),g(front[j]),g(back[j]),g(back[i]))
    }
    a.add(f)
  }
  b.add(F.DARK_STEEL,on(a))
  if(fine)b.add(F.RUSTY,on(chain([0,.06,.08],[0,.02,-.35],{link:.3,r:.035})),on(torus([0,.12,.12],.13,.035,'x',12,5)))
}
// Signs that a pilot looks for: a bulb below, a tunnel thruster behind it.
function symbols(b,s){
  const at=(x,y)=>wrap(x,y,s)
  b.add(F.WHITE,at(30.2,1.35)(torus([0,0,.004],.27,.022,'z',20,4)))
  for(const a of [0,PI/2])b.add(F.WHITE,at(30.2,1.35)(rod([-.27*Math.cos(a),-.27*Math.sin(a),.012],[.27*Math.cos(a),.27*Math.sin(a),.012],.02,4)))
  const bulb=[[-.32,-.2],[-.32,.26],[.02,.26],[.02,-.02],[.3,.0],[.36,-.12],[.26,-.2]]
  for(let i=0;i<bulb.length;i++){const p=bulb[i],q=bulb[(i+1)%bulb.length];b.add(F.WHITE,at(35,1.3)(rod([...p,.01],[...q,.01],.02,4)))}
}
const transom=(b,fine)=>{
  const u=-.5,m=new Mesh(),z=v=>WIDE*beamAt(u,v),y=v=>SIDE.y+SIDE.h*(-.5+(railHeight(u)+.5)*v),n=[-1,0,0],rows=fine?[0,.2,.4,.6,.8,1]:[0,.5,1]
  rows.forEach((v,i)=>{if(i){const w=rows[i-1],p=(v,s)=>vertex([-LONG/2,y(v),s*z(v)],n,s*z(v),y(v));m.quad(p(w,-1),p(w,1),p(v,1),p(v,-1))}})
  const k=(v,s)=>{const p=bottom(s)(u,v);return vertex([-LONG/2,p[1],p[2]],n,p[2],p[1])}
  m.quad(k(0,-1),k(0,1),k(1,1),k(1,-1))
  const lo=deckY(u)-.03,hi=topY(u),w=WIDE*(railBeam(u)-.014),x=-LONG/2*.985,back=(y,s)=>vertex([x,y,s*w],[1,0,0],s*w,y)
  m.quad(back(lo,-1),back(lo,1),back(hi,1),back(hi,-1))
  b.add(F.OWN,m,cube(-LONG/2*.9925,hi+.01,0,.8,.05,w*2+.3,'-y'))
}
function screw(b,fine){
  // Rudder and propeller. They show when the stern rears up.
  b.add(F.OWN,cube(-41.3,-2.2,0,1.6,2.5,.24,'-y'),cube(-41.9,-3.4,0,2.2,.16,.4))
  b.add(F.BRASS,turned([[0,-.55],[.2,-.45],[.33,0],[.33,.3],[0,.3]],[-39.6,-2.5,0],fine?12:6,'x'))
  for(let i=0;i<4;i++)b.add(F.BRASS,pod([0,.75,0],[.09,1.15,.62],.9,fine?10:4,fine?6:3).turned(1,.55).turned(0,i*PI/2+.3).moved(-39.5,-2.5,0))
}

// Onto the transom, for things drawn upright and looking along z.
const back=m=>m.turned(1,-PI/2).moved(-LONG/2,0,0)
export function stern(fine){
  const b=new Build(fine)
  shell(b,-.5,-.33,fine)
  transom(b,fine)
  screw(b,fine)
  strake(b,-42.4,-28.05,2.35,fine?1.2:4,fine)
  for(const s of both){
    for(const x of [-41.2,-39.2])chock(b,x,4.05,s,fine)
    // Cabins below the deck.
    for(let i=0;i<5;i++)b.take(porthole(.17,{fine}),wrap(-37.6+i*1.9,2.86,s))
  }
  // Name and port on the stern, a light and the pins of the flagstaff.
  b.add(F.WHITE,back(letters('BREAKWATER',.4,{fine,lift:.02})).moved(0,1.5,0))
  for(const z of [-4.6,4.6])b.add(F.GAP,back(disc([0,0,.012],.2,'z',fine?16:8)).moved(0,3.9,z)).add(F.DARK_STEEL,back(torus([0,0,.03],.22,.06,'z',fine?16:8,fine?6:4)).moved(0,3.9,z))
  if(!fine)return b
  ports(b,[-36.5,-33.5,-30.5])
  stays(b,-41.4,-28.2,1.5)
  for(const s of both)marks(b,-40.4,s,-.4,2.4)
  // Plates of zinc and the overboard discharges with their long rust.
  for(const s of both)for(const [x,y] of [[-35.2,.95],[-32.1,1.25],[-29.6,.9]])b.add(F.OWN,wrap(x,y,s)(torus([0,0,.01],.13,.035,'z',12,5))).add(F.GAP,wrap(x,y,s)(disc([0,0,.012],.12,'z',10)))
  return b
}
export function waist(fine){
  const b=new Build(fine)
  shell(b,-.33,.2,fine)
  strake(b,-28.05,17,2.35,fine?2.5:9,fine)
  if(!fine)return b
  ports(b,[-26,-22,-18,-14,-10,-6,-2,2,6,10,14])
  stays(b,-27,16.8,1.5)
  for(const s of both){
    marks(b,-1.6,s,-.4,2)
    loadLine(b,1.6,s)
    for(const x of [-25.4,-12.7,3.9,14.6])b.add(F.OWN,wrap(x,1.05,s)(torus([0,0,.01],.1,.03,'z',10,4))).add(F.GAP,wrap(x,1.05,s)(disc([0,0,.012],.09,'z',8)))
    // Eyes for the pilot ladder, a warning to tugs, and the frame of the ladder port.
    b.add(F.WHITE,wrap(-20.2,1.5,s)(letters('TUG',.34,{fine:false,lift:.01}))).add(F.WHITE,wrap(9.4,1.5,s)(letters('TUG',.34,{fine:false,lift:.01})))
    for(const x of [-20.2,9.4])for(const [dx,dy] of [[-.12,.12],[.12,.12]])b.add(F.WHITE,wrap(x,1.98,s)(rod([0,-.16,.01],[dx,dy-.12,.01],.022,4)))
    b.add(F.YELLOW,wrap(5.6,2.7,s)(cube(0,0,.01,1.5,.09,.012,'-z')),wrap(5.6,1,s)(cube(0,0,.01,1.5,.09,.012,'-z')))
  }
  return b
}
export function bow(fine){
  const b=new Build(fine)
  shell(b,.2,.5,fine)
  strake(b,17,31.5,2.35,fine?1.2:3.6,fine)
  b.add(F.OWN,pod([38.6,-1.9,0],[6.4,1.9,1.7],.9,fine?16:6,fine?10:4))
  for(const s of both){
    anchor(b,s,fine)
    for(const x of [30.2,36.6])chock(b,x,x>35?4.62:4.3,s,fine)
    if(fine){marks(b,36.2,s,-.4,2.8);symbols(b,s)}
  }
  if(!fine)return b
  ports(b,[18,22,26])
  stays(b,18.3,38.4,1.5)
  return b
}
// The name on both sides of the bow. A thing of its own: each ship has another.
export function name(text,fine){
  const b=new Build(fine)
  for(const s of both)b.add(F.WHITE,wrap(25.6,3.02,s)(letters(text,.66,{fine,lift:.025,weight:.18})))
  b.add(F.WHITE,back(letters(text,.56,{fine,lift:.02,weight:.18})).moved(0,2.32,0))
  return b
}

// --- the deck ---------------------------------------------------------------
export function deck(fine){
  const b=new Build(fine),us=range(-.5,.499,fine?.02:.05),n=[0,1,0],m=new Mesh()
  const at=(u,s)=>{const x=LONG*u*.985,z=s*(inner(x,deckY(u))+.01);return vertex([x,deckY(u),z],n,x,z)}
  us.forEach((u,i)=>{if(i){const w=us[i-1];m.quad(at(w,1),at(u,1),at(u,0),at(w,0));m.quad(at(w,0),at(u,0),at(u,-1),at(w,-1))}})
  b.add(F.OWN,m)
  for(const s of both){
    // Bitts along the rail, where there is room for them.
    for(const x of [30.6,34.4])b.take(bitts([x,deckY(x/LONG),s*(WIDE*railBeam(x/LONG)-1.15)],{fine,size:x>33?.8:1}))
    for(const x of [-41.1,-39.7])b.take(bitts([x,deckY(x/LONG),s*5.1],{fine,along:'z',size:.9}))
    b.take(vent([-27.2,deckY(-.32),s*4.4],{fine,h:1.25,r:.3}))
    b.take(vent([29.7,deckY(.35),s*1.9],{fine,h:1.05}))
    if(!fine)continue
    // Pipes along the walkway beside the hatches, in their brackets.
    for(const [dz,r,color] of [[0,.05,F.RED],[.13,.035,F.GREEN],[.23,.03,F.GREY]]){
      const z=s*(6.62-dz*.6),y=3.6+dz*.4
      b.add(color,rod([-28,y,z],[16.4,y,z],r,6))
    }
    for(let x=-27.5;x<16;x+=3)b.add(F.OWN,cube(x,3.6,s*6.56,.06,.24,.26,'-y'))
    for(const x of [-24,-8,8])b.add(F.RED,rod([x,3.5,s*6.58],[x,4.3,s*6.58],.045,8),torus([x,4.32,s*6.58],.09,.014,'y',10,3),cube(x+.35,4.05,s*6.6,.45,.5,.2)).add(F.BRASS,can([x,4.15,s*6.5],.05,.12,8,'z'))
  }
  if(!fine)return b
  // A breakwater of steel in front of the cargo, with its knees.
  for(const s of both){
    b.add(F.OWN,sweep([vertex([30.9,4.2,0],[1,0,0]),vertex([29.4,4.1,s*4.2],unit(1,0,s*.36))],[[-.45,0,0,1],[.55,0,0,1]]),
      sweep([vertex([30.88,4.2,0],[-1,0,0]),vertex([29.38,4.1,s*4.2],unit(-1,0,-s*.36))],[[-.45,0,0,1],[.55,0,0,1]]))
    for(const t of [.2,.5,.8])b.add(F.OWN,cube(30.55-1.5*t,3.95,s*4.2*t,.7,.5,.02))
  }
  return b
}

// --- gear at both ends ------------------------------------------------------
function winch(b,x,y,z,s,fine){
  const n=fine?16:8
  b.add(F.GREEN,cube(x,y+.12,z,1.3,.24,2.5,'-y'),cube(x+.1,y+.7,z-s*1,.9,.95,.5,'-y'))
  b.add(F.GREEN,turned([[0,-.62],[.62,-.62],[.62,-.62],[.62,-.55],[.62,-.55],[.3,-.55],[.3,-.55],[.3,.55],[.3,.55],[.62,.55],[.62,.55],[.62,.62],[.62,.62],[0,.62]],[x,y+.82,z],fine?20:8,'z'),can([x,y+.82,z+s*1.02],.24,.5,n,'z'))
  b.add(F.ROPE,turned([[.3,-.5],[.47,-.5],[.47,-.5],[.47,.44],[.47,.44],[.3,.44]],[x,y+.82,z],n,'z'))
  if(!fine)return
  for(let i=0;i<9;i++)b.add(F.ROPE,torus([x,y+.82,z-.46+i*.105],.47,.05,'z',14,3))
  b.add(F.DARK_STEEL,can([x,y+.82,z+s*.72],.13,.5,10,'z'),torus([x,y+.82,z-s*.62],.66,.035,'z',20,4),can([x+.2,y+1.32,z-s*1],.16,.6,12,'z'))
  b.add(F.STEEL,rod([x-.55,y+.3,z+s*.7],[x-.62,y+1.4,z+s*.7],.02,5),torus([x-.62,y+1.42,z+s*.7],.16,.014,'y',14,4))
}
export function bowGear(fine){
  const b=new Build(fine),y=deckY(.39)
  for(const s of both){
    winch(b,33,y,s*1.5,s,fine)
    // The wheel that lifts the chain, the chain to the hawse pipe, and its stopper.
    b.add(F.DARK_STEEL,fine?turned([[0,-.2],[.5,-.2],[.5,-.2],[.5,-.12],[.38,-.05],[.38,.05],[.5,.12],[.5,.2],[.5,.2],[0,.2]],[33,y+.82,s*.32],18,'z'):can([33,y+.82,s*.32],.5,.4,8,'z'))
    if(fine)b.add(F.DARK_STEEL,chain([33.45,y+.95,s*.34],[35.1,y+.2,s*.86],{link:.3,r:.032}),chain([35.1,y+.2,s*.86],[35.5,y-.05,s*.98],{link:.3,r:.032}))
    b.add(F.OWN,turned([[.34,0],[.34,.1],[.26,.14],[.2,.06]],[35.55,y+.02,s*1],fine?14:8),cube(34.5,y+.2,s*.66,.42,.4,.5,'-y'))
    for(const x of [31.6,36.7])b.add(F.DARK_STEEL,can([x,y+.3,s*(x>33?.95:3.3)],.14,.5,fine?12:6))
  }
  // Foremast with its ladder, lamps, bell and the light for the anchorage.
  b.add(F.OWN,turned([[.2,0],[.2,.12],[.17,.12],[.1,8.5],[.1,8.5],[0,8.52]],[37.2,y,0],fine?12:6),cube(37.2,y+6.2,0,.5,.05,.9),cube(37.35,y+7.7,0,.1,.08,1.5))
  b.add(F.LAMP,can([37.45,y+6.5,0],.1,.2,8)).add(F.BLACK,can([37.45,y+6.65,0],.13,.05,8),can([37.45,y+6.38,0],.13,.05,8))
  if(!fine)return b
  b.add(F.OWN,ladder([36.94,y+.1,0],[37.02,y+6.1,0],[0,0,1],{wide:.36}))
  b.add(F.STEEL,railing([[36.95,y+6.22,-.45],[37.45,y+6.22,-.45],[37.45,y+6.22,.45],[36.95,y+6.22,.45]],{high:.8,step:.5}))
  b.add(F.BRASS,turned([[.0,.24],[.07,.23],[.1,.12],[.16,0],[.13,0]],[37.42,y+1.9,0],14),rod([37.2,y+2.15,0],[37.44,y+2.15,0],.02,5))
  for(const z of [-.7,.7])b.add(F.STEEL,rod([37.35,y+7.72,z],[39.9,topY(.47),z*.5],.012,4))
  b.add(F.STEEL,rod([37.2,y+8.4,0],[41.3,topY(.49),0],.014,4),rod([41.4,topY(.492),0],[41.4,topY(.492)+1.7,0],.025,6)).add(F.WHITE,can([41.4,topY(.492)+1.75,0],.09,.16,8))
  // Hatch to the store below, with its wheel.
  b.add(F.OWN,cube(35.9,y+.3,-2.1,.9,.6,.9,'-y')).add(F.STEEL,torus([35.9,y+.68,-2.1],.17,.014,'y',14,4),rod([35.9,y+.58,-2.1],[35.9,y+.7,-2.1],.02,5))
  for(const z of [-3.6,3.4])for(let i=0;i<4;i++)b.add(F.ROPE,torus([31.3,y+.06+i*.085,z*.95],.4-i*.03,.045,'y',18,5))
  return b
}
export function sternGear(fine){
  const b=new Build(fine),y=deckY(-.475)
  for(const s of both){
    winch(b,-40.3,y,s*2,s,fine)
    if(fine)for(let i=0;i<4;i++)b.add(F.ROPE,torus([-41.4,y+.06+i*.085,s*3.8],.36-i*.03,.045,'y',16,4))
  }
  b.add(F.DARK_STEEL,can([-41.5,y+.35,0],.16,.7,fine?12:6)).add(F.WHITE,rod([-42.05,y+.2,0],[-42.7,y+3.2,0],.03,fine?6:4))
  // The flag of the line at the stern hangs in folds.
  const cloth=(from,to,way)=>sheet(steps(0,1,fine?12:4),steps(from,to,fine?2:1),(u,v)=>[-42.62-u*1.6,y+3.02-v*.95-u*u*.42,Math.sin(u*6.4+v*1.4)*.14*u],{flip:way<0})
  for(const [color,from,to] of [[F.BLUE,0,.3],[F.WHITE,.3,.7],[F.BLUE,.7,1]])b.add(color,cloth(from,to,1),cloth(from,to,-1))
  if(fine)b.take(lampOf(),m=>m.turned(1,-PI/2).moved(-42.1,y+1.3,.4))
  return b
}
export {both,deckY,topY,hullAt}
