import {Mesh,bar,sheet,steps,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'
import {lit,pane} from './ferry-saloon.mjs'
import {Build,F,TAU,can,cube,disc,door,ladder,lampOf,letters,louvre,onWall,pipe,railing,rod,torus,turned} from './ferry-kit.mjs'

// What stands on the top deck: wheelhouses, funnel, mast, rafts and the rescue
// boat. Everything in the frame of the ship.
const TOP=8.26,both=[-1,1],{sin,cos,abs,sign,PI,max}=Math
const X=9.5,L=3.6,W=4.6,ROOF=10.5,SILL=9.06,HEAD=10.12,power=(v,k)=>sign(v)*abs(v)**k

// The wheelhouse that looks to +X. Its front leans out over the console.
export function bridge(fine){
  const b=new Build(fine),x0=X-L/2,x1=X+L/2,mid=(SILL+HEAD)/2,tall=HEAD-SILL
  b.add(F.TINT,cube(X,(TOP+SILL)/2,0,L,SILL-TOP,W,'-y+y'),cube(X,(HEAD+ROOF)/2,0,L,ROOF-HEAD,W,'-y+y'))
  b.add(F.WOOD,cube(X,SILL-.05,0,L+.09,.1,W+.09,fine?'':'-y'))
  const windows=[]
  for(let i=0;i<5;i++)windows.push(['+x',x1,(i-2)*W/5,W/5])
  for(const s of both)for(let i=0;i<3;i++)windows.push([s>0?'+z':'-z',x0+L-(i+.5)*L*.26,s*W/2,L*.26])
  for(const s of both)windows.push(['-x',x0,s*1.35,1.5])
  for(const [way,px,pz,wide] of windows){
    b.take(pane(wide-.1,tall,{fine,r:.07,n:2,frame:F.TINT,hood:false}),onWall(way,px,mid,pz))
    if(!fine)b.add(F.OWN,lit(wide-.1,tall,mid,8.2,10.5).turned(1,{'+x':PI/2,'-x':-PI/2,'+z':0,'-z':PI}[way]).moved(px+(way==='+x'?.006:way==='-x'?-.006:0),mid,pz+(way==='+z'?.006:way==='-z'?-.006:0)))
  }
  for(const s of both){
    // Behind the last side window stands the door.
    b.add(F.TINT,cube(x0+.4,mid,s*(W/2-.03),.78,tall,.06,'-y+y')).take(door({fine,color:F.WOOD,wheel:false,w:.7,h:1.86}),onWall(s>0?'+z':'-z',x0+.42,TOP+1.02,s*(W/2-.02)))
    b.add(F.TINT,cube(x0+.03,mid,s*2.2,.06,tall,.2,'-y+y'),cube(x1-.03,mid,s*(W/2-.03),.06,tall,.06,'-y+y'))
  }
  b.add(F.TINT,cube(x0+.03,mid,0,.06,tall,1.24,'-y+y'))
  // The roof stands out like the peak of a cap.
  b.add(F.TINT,cube(X+.12,ROOF+.05,0,L+.8,.1,W+.7)).add(F.GREY,cube(X+.12,ROOF+.105,0,L+.7,.012,W+.6,'-y'))
  const visor=new Mesh(),at=(p,q,z)=>vertex([p,q,z],unit(.5,-.86,0))
  visor.quad(at(x1+.5,ROOF,-W/2-.3),at(x1+.5,ROOF,W/2+.3),at(x1+.86,ROOF+.12,W/2+.3),at(x1+.86,ROOF+.12,-W/2-.3))
  b.add(F.TINT,visor,cube(x1+.68,ROOF+.115,0,.38,.012,W+.6))
  for(const s of both){
    b.add(F.BLACK,cube(X+.5,ROOF-.3,s*(W/2+.12),.8,.34,.05),cube(X+.12,ROOF-.3,s*(W/2+.28),.04,.34,.3)).add(s>0?F.GREEN:F.RED_LENS,can([X+.4,ROOF-.3,s*(W/2+.25)],.075,.2,fine?12:6))
  }
  searchlight(b,X+1.35,1.45,fine)
  if(!fine){b.add(F.WHITE,can([X-.5,ROOF+.4,-1.3],.26,.34,8),rod([X-1.2,ROOF,1.6],[X-1.2,ROOF+2.2,1.6],.02,3));return b}
  inside(b,x0,x1)
  outside(b,x0,x1)
  return b
}
function searchlight(b,x,z,fine){
  const y=ROOF+.62
  b.add(F.DARK_STEEL,rod([x,ROOF+.1,z],[x,ROOF+.36,z],.045,fine?9:4)).add(F.WHITE,turned([[0,-.24],[.14,-.22],[.23,-.08],[.24,.16],[.24,.16],[.21,.16]],[x,y,z],fine?18:6,'x'))
  b.add(F.REFLECTOR,disc([x+.14,y,z],.21,'x',fine?18:6))
  if(fine)b.add(F.DARK_STEEL,cube(x,y-.24,z,.09,.04,.56),...both.map(s=>cube(x,y-.1,z+s*.27,.08,.3,.03))).add(F.CLEAR,disc([x+.165,y,z],.225,'x',18)).add(F.STEEL,torus([x+.16,y,z],.235,.014,'x',18,5))
}
function outside(b,x0,x1){
  // Wipers, a spinning clear view screen, grab rails, name of the harbour line.
  for(const z of [-1.84,-.92,.92,1.84]){
    b.add(F.BLACK,cube(x1+.05,HEAD+.05,z,.1,.09,.12),rod([x1+.09,HEAD+.02,z],[x1+.06,SILL+.42,z+.16],.011,5),rod([x1+.065,SILL+.74,z+.02],[x1+.055,SILL+.1,z+.27],.015,5))
  }
  b.add(F.STEEL,torus([x1+.01,(SILL+HEAD)/2,0],.29,.022,'x',20,5)).add(F.BLACK,cube(x1+.02,(SILL+HEAD)/2,0,.05,.03,.56),can([x1+.05,(SILL+HEAD)/2,0],.055,.06,12,'x'))
  b.add(F.TINT,rod([x1+.1,TOP+.62,-2.1],[x1+.1,TOP+.62,2.1],.018,6),...[-2.1,-.7,.7,2.1].map(z=>rod([x1,TOP+.62,z],[x1+.1,TOP+.62,z],.013,5)))
  b.add(F.BLUE,cube(x1+.012,TOP+.32,0,.024,.3,2.7,'-x')).add(F.WHITE,letters('HARBOR LINE',.17,{lift:.012}).turned(1,PI/2).moved(x1+.024,TOP+.32,0))
  for(const s of both){
    b.add(F.TINT,rod([x0+.9,TOP+.6,s*(W/2+.08)],[x1-.2,TOP+.6,s*(W/2+.08)],.016,6)).take(lampOf(),onWall(s>0?'+z':'-z',x0+.42,HEAD+.18,s*W/2))
    // A rail and a spare lamp on the roof.
    b.add(F.TINT,railing([[x0,ROOF+.1,s*2.5],[x1-.1,ROOF+.1,s*2.5]],{high:.5,step:1.2}))
    b.add(F.RED,turned([[.055,0],[.055,.4],[.03,.45],[.02,.5]],[x0+.07,TOP+.05,s*.0+.95*s],10))
  }
  b.add(F.TINT,railing([[x0,ROOF+.1,-2.5],[x0,ROOF+.1,2.5]],{high:.5,step:1.25}),ladder([x0-.14,TOP,.0],[x0-.14,ROOF+.6,.0],[0,0,1],{wide:.42}))
  // Two horns, a satellite dome, whip aerials, the compass, cable clamps.
  for(const [z,l] of [[-1.1,.62],[-1.42,.48]])b.add(F.BRASS,turned([[.028,-l*.5],[.034,.05],[.06,l*.3],[.13,l*.5],[.135,l*.5]],[X+1.45,ROOF+.32,z],16,'x')).add(F.GAP,disc([X+1.45+l*.47,ROOF+.32,z],.1,'x',14)).add(F.STEEL,cube(X+1.35,ROOF+.2,z,.06,.2,.06))
  b.add(F.WHITE,turned([[.2,0],[.24,.05],[.25,.2],[.21,.36],[.12,.45],[0,.48]],[X-.5,ROOF+.32,-1.3],18),can([X-.5,ROOF+.2,-1.3],.07,.24,10))
  b.add(F.WHITE,turned([[.13,0],[.1,.08],[.1,.7],[.15,.78],[.15,.9],[0,1.02]],[X-.3,ROOF+.1,.3],14)).add(F.BRASS,turned([[.155,.76],[.17,.84],[.155,.92]],[X-.3,ROOF+.1,.3],14)).add(F.RED,...[-.2].map(z=>can([X-.3,ROOF+.86,.3+z],.055,.055,10)))
  for(const [x,z,h] of [[X-1.3,1.7,2.6],[X-1.3,-2,2.1],[X-1.5,2.1,1.4]])b.add(F.WHITE,rod([x,ROOF+.1,z],[x,ROOF+.5,z],.028,7),rod([x,ROOF+.5,z],[x+.04,ROOF+h,z],.011,5)).add(F.DARK_STEEL,cube(x,ROOF+.13,z,.12,.05,.12))
}
// Console, wheel, screens, levers, two chairs and a chart table.
function inside(b,x0,x1){
  const y=TOP+.04,front=x1-.62,top=SILL+.02
  b.add(F.CARPET,cube(X,y,0,L-.12,.02,W-.12,'-y')).add(F.CREAM,cube(X,ROOF-.05,0,L-.1,.02,W-.1,'+y')).add(F.LAMP,cube(X-.4,ROOF-.09,0,.5,.03,1.2,'+y'))
  b.add(F.GREY,cube(front+.28,(y+top)/2,0,.62,top-y,W-.3,'-y')).add(F.PLASTIC,cube(front+.26,top+.02,0,.74,.05,W-.26))
  // Three screens lean back on the desk, their hoods in front of the panes.
  for(const [z,w] of [[-1.35,.56],[-.62,.46],[.98,.62],[1.72,.4]]){
    const m=k=>k.turned(2,.32).moved(front+.18,top+.24,z)
    b.add(F.PLASTIC,m(cube(.03,0,0,.09,.4,w+.06))).add(F.SCREEN,m(cube(-.018,.015,0,.01,.32,w,'+x'))).add(F.BLACK,m(cube(-.02,-.17,0,.012,.02,w*.6)))
  }
  for(let i=0;i<14;i++)b.add([F.RED,F.GREEN,F.WHITE,F.AMBER_LENS][i%4],can([front+.02+(i%2)*.06,top+.052,-.3+i*.07],.014,.02,6))
  for(const z of [.3,.44])b.add(F.STEEL,rod([front+.06,top+.04,z],[front-.02,top+.22,z],.012,5)).add(F.RED,can([front-.025,top+.235,z],.03,.05,8,'z'))
  b.add(F.WOOD,torus([front-.2,top-.02,0],.33,.022,'x',20,5)).add(F.BRASS,can([front-.2,top-.02,0],.06,.07,12,'x'))
  for(let i=0;i<6;i++)b.add(F.WOOD,rod([front-.2,top-.02,0],[front-.2,top-.02+sin(i*PI/3)*.43,cos(i*PI/3)*.43],.013,5))
  for(const z of [-1.15,1.2]){
    b.add(F.STEEL,can([X-.05,y+.28,z],.045,.5,10),can([X-.05,y+.03,z],.24,.05,14)).add(F.LEATHER,cube(X-.05,y+.58,z,.5,.13,.5),cube(X-.32,y+.98,z,.12,.72,.46),cube(X-.33,y+1.42,z,.1,.18,.3))
    b.add(F.PLASTIC,...both.map(s=>cube(X-.05,y+.8,z+s*.28,.38,.05,.07)))
  }
  b.add(F.WOOD,cube(x0+.36,y+.48,-.1,.6,.95,1.5,'-y')).add(F.WHITE,cube(x0+.36,y+.962,-.1,.5,.008,1.1,'-y')).add(F.BRASS,rod([x0+.12,y+.96,.5],[x0+.12,y+1.35,.5],.01,5),can([x0+.2,y+1.36,.5],.06,.08,10))
  b.add(F.BLACK,...[-.5,0,.5].map(z=>cube(front+.1,HEAD+.1,z*2,.16,.13,.34)))
}

// The funnel with its band, pipes, ladder and whistle.
export function funnel(fine){
  const b=new Build(fine),n=fine?30:14,y0=TOP-.02,y1=12
  const shell=(from,to,grow,rows=1)=>sheet(steps(0,TAU,n),steps(from,to,rows),(a,y)=>[power(sin(a),.75)*(1.2+grow)-(y-y0)*.02,y,power(cos(a),.75)*(1+grow)],{uv:(a,y,p)=>[p[0],p[1]]})
  const ring=(y,grow,r,m=5)=>sweep(Array.from({length:n},(_,i)=>{const a=TAU*i/n;return vertex([power(sin(a),.75)*(1.2+grow)-(y-y0)*.02,y,power(cos(a),.75)*(1+grow)],unit(sin(a),0,cos(a)))}),bar(r*2,r),{closed:true})
  const lid=(y,grow)=>{const m=new Mesh(),q=[0,1,0],at=a=>vertex([power(sin(a),.75)*(1.2+grow)-.07,y,power(cos(a),.75)*(1+grow)],q);for(let i=0;i<n;i++)m.tri(vertex([-.07,y,0],q),at(TAU*i/n),at(TAU*(i+1)/n));return m}
  b.add(F.WHITE,cube(0,y0+.17,0,2.9,.34,2.5,'-y')).add(F.OWN,shell(y0,11.45,0,fine?5:1)).add(F.CREAM,shell(10.35,11.15,.012)).add(F.BLACK,shell(11.45,y1+.06,.02,1),lid(y1,0))
  for(const [x,z,r,h] of [[.45,.38,.2,.62],[.45,-.38,.2,.62],[-.5,0,.27,.8]])b.add(F.DARK_STEEL,turned(fine?[[r,-.1],[r,h],[r,h],[r*.84,h],[r*.84,h],[r*.84,h-.2]]:[[r,-.1],[r,h]],[x,y1,z],fine?16:7)).add(F.GAP,disc([x,y1+h-.12,z],r*.85,'y',fine?16:7))
  for(const s of both)b.add(F.BLUE,(()=>{
    // The sign of the line: a round field with two waves.
    const m=disc([0,0,.0],.31,'z',fine?24:10)
    return m.turned(1,s>0?0:PI).moved(-.03,10.75,s*1.03)
  })())
  if(!fine)return b
  for(const s of both){
    const place=m=>m.turned(1,s>0?0:PI).moved(-.03,10.75,s*1.036)
    for(const y of [-.09,.07])b.add(F.WHITE,place(sweep(steps(-.24,.24,12).map(x=>vertex([x,y+.03*sin(x*26),0],[0,0,1])),[[-.022,.004,0,1],[.022,.004,0,1]])))
    b.add(F.WHITE,place(torus([0,0,0],.31,.018,'z',24,3)))
    b.take(louvre(.95,.8,{color:F.OWN}),onWall(s>0?'+z':'-z',0,9.35,s*.985))
    b.add(F.STEEL,rod([-1,11.5,s*.55],[-3.2,TOP,s*1.35],.009,4),rod([1,11.5,s*.55],[3.2,TOP,s*1.35],.009,4)).add(F.BRASS,...both.map(e=>can([e*2.8,TOP+.42,s*1.25],.022,.16,6)))
  }
  for(const y of [9.95,10.33,11.17,11.46])b.add(y===9.95?F.OWN:F.BLACK,ring(y,.005,.018))
  b.add(F.GALVANISED,ladder([1.34,TOP+.34,0],[1.27,y1+.5,0],[0,0,1],{wide:.36,step:.27})).add(F.BRASS,turned([[.05,0],[.05,.2],[.08,.22],[.08,.36],[.05,.4],[0,.42]],[1.32,11.55,.42],10),rod([1.0,11.5,.42],[1.32,11.56,.42],.02,6))
  b.add(F.GALVANISED,torus([-.05,y1+.42,0],.98,.016,'y',20,3),...Array.from({length:8},(_,i)=>rod([-.05+.98*sin(i*PI/4),y1,.98*cos(i*PI/4)*.9],[-.05+.98*sin(i*PI/4),y1+.42,.98*cos(i*PI/4)],.013,5)))
  b.take(door({color:F.WHITE,w:.62,h:1.35,wheel:true}),onWall('-x',-1.24,TOP+1.1,0))
  return b
}

// The mast over the forward wheelhouse: tripod, radar, yard, lamps and flags.
export function mast(fine){
  const b=new Build(fine),x=9.5,y0=ROOF+.1,n=fine?10:4
  b.add(F.TINT,rod([x,y0,0],[x,14.8,0],.075,n,true,.04))
  for(const s of both)b.add(F.TINT,rod([x-1.15,y0,s*.75],[x,12.7,s*.03],.04,fine?8:3))
  b.add(F.TINT,cube(x+.42,12.35,0,.75,.05,.62),rod([x+.7,12.32,0],[x,11.75,0],.025,fine?6:3),rod([x,13.6,-1.35],[x,13.6,1.35],.028,fine?6:3))
  b.add(F.WHITE,turned([[.15,0],[.17,.04],[.17,.2],[.1,.26]],[x+.5,12.38,0],fine?16:6),cube(x+.5,12.72,0,.12,.13,1.9)).add(F.BLACK,cube(x+.565,12.72,0,.012,.09,1.84))
  if(!fine)return b
  for(const [y,c] of [[14.86,F.LAMP],[13.05,F.LAMP],[13.35,F.RED_LENS]])b.add(c,can([x+.13,y,0],.055,.12,10)).add(F.BLACK,can([x+.13,y+.08,0],.075,.035,10),can([x+.13,y-.08,0],.075,.035,10),cube(x+.06,y-.09,0,.16,.02,.1))
  for(const s of both){
    b.add(F.WHITE,turned([[.09,0],[.1,.04],[.08,.13],[0,.17]],[x,13.63,s*1.2],12)).add(F.STEEL,rod([x,13.58,s*1.3],[x-1.1,y0,s*2.3],.005,3),rod([x,14.6,0],[x-3.9,TOP+.98,s*3.9],.007,3),rod([x,14.6,0],[x+2.1,ROOF+.6,s*2.4],.007,3))
    b.add(F.BLACK,can([x,13.5,s*.8],.03,.1,8))
  }
  b.add(F.STEEL,rod([x,14.8,0],[x,15.9,0],.009,4),...[0,1,2].map(i=>rod([x-.25,14.2+i*.1,0],[x+.02,14.2+i*.1,0],.007,3))).add(F.GALVANISED,cube(x-.05,12.05,.14,.16,.34,.2))
  for(const i of [0,1,2,3,4,5])b.add(F.STEEL,rod([x-.13,y0+.3+i*.32,-.1],[x+.13,y0+.3+i*.32,-.1],.011,4))
  // The house flag flutters behind the yard, both of its sides drawn.
  for(const flip of [true,false])for(const [finish,lo,hi] of [[F.BLUE,0,.36],[F.WHITE,.36,.64],[F.BLUE,.64,1]])
    b.add(finish,sheet(steps(0,1,10),[lo,hi],(u,v)=>[x-.06-u*.92,13.35-v*.56-u*u*.16,1.02+sin(u*6.4+v*.7)*.075*(.3+u)],{flip}))
  return b
}

// Two rafts in their canisters, on a cradle that tips them over the side.
export function raft(fine){
  const b=new Build(fine),x=4,z=3.2,n=fine?16:7
  for(const e of both){
    const c=x+e*.86
    const shell=fine?[[0,-.74],[.3,-.74],[.3,-.74],[.35,-.68],[.35,-.03],[.35,-.03],[.375,-.03],[.375,.03],[.35,.03],[.35,.03],[.35,.68],[.3,.74],[.3,.74],[0,.74]]:[[0,-.74],[.35,-.72],[.35,-.72],[.35,.72],[.35,.72],[0,.74]]
    b.add(F.WHITE,turned(shell,[c,8.8,z],n,'x'))
    if(!fine)continue
    for(const o of [-.42,.42])b.add(F.BLACK,torus([c+o,8.8,z],.358,.022,'x',16,3)).add(F.STEEL,cube(c+o,9.17,z,.05,.05,.09))
    b.add(F.BLUE,cube(c-.02,8.86,z+.352,.5,.2,.012,'-z')).add(F.WHITE,letters('RAFT 25',.09,{lift:.004,fine:false}).moved(c-.02,8.86,z+.36))
    b.add(F.YELLOW,turned([[.05,-.04],[.05,.04]],[c+.6,8.42,z+.3],10,'z'))
  }
  for(const o of [-1.45,-.35,.35,1.45])b.add(F.GALVANISED,cube(x+o,8.36,z,.07,.2,.86,'-y'),...fine?both.map(s=>rod([x+o,8.44,z+s*.42],[x+o,8.66,z+s*.36],.022,6)):[])
  if(fine)b.add(F.GALVANISED,...both.map(s=>rod([x-1.6,8.44,z+s*.4],[x+1.6,8.44,z+s*.4],.026,6)))
  return b
}

// The rescue boat on its chocks between two davits.
export function rescue(fine){
  const b=new Build(fine),z=-3.25,y=8.62,l=2.25
  const beam=u=>.76*max(0,1-max(0,(u-.2)/.8)**2.4)**.6*(1-.16*max(0,-u)),keel=u=>.42*max(0,(u-.35)/.65)**2
  const hull=(inner)=>sheet(steps(-1,1,fine?18:7),steps(-1,1,fine?10:4),(u,v)=>{
    const a=Math.min(1,abs(v)),w=beam(u)-inner
    return [u*l,y+keel(u)*(1-a)+(.62+.1*u*u)*a**2.2+(inner?.05:0),z+sign(v)*w*(1-(1-a)**1.8)]
  },{h:.01,k:.01,flip:!inner})
  b.add(F.ORANGE,hull(0))
  const rim=s=>steps(-1,.995,fine?18:6).map(u=>vertex([u*l,y+.63+.1*u*u,z+s*beam(u)],[0,.35,s]))
  for(const s of both)b.add(F.RUBBER,sweep(rim(s),[[-.075,0,-1,0],[-.05,.06,-.6,.8],[.05,.06,.6,.8],[.075,0,1,0],[0,-.05,0,-1],[-.075,0,-1,0]]))
  b.add(F.ORANGE,cube(-l+.02,y+.4,z,.05,.66,1.2))
  // A canvas over it, laced to the rim.
  b.add(F.CANVAS,sheet(steps(-.98,.97,fine?16:6),steps(-1,1,fine?8:4),(u,v)=>[u*l,y+.68+.1*u*u+.24*(1-v*v)*(1-u*u*.7),z+v*(beam(u)-.02)],{up:true}))
  for(const e of both){
    const x=e*1.55,arm=[[x,TOP,-2.3],[x,9.7,-2.36],[x,10.16,-2.62],[x,10.28,-3.02],[x,10.2,-3.3]]
    b.add(F.WHITE,pipe(arm,.07,fine?10:4),rod([x,TOP,-2.95],[x,9.6,-2.36],.045,fine?8:3)).add(F.WHITE,cube(x,TOP+.03,-2.5,.34,.06,.8,'-y'))
    b.add(F.ROPE,...(fine?[-.05,.05]:[0]).map(o=>rod([x,10.12,z+o],[x,y+.95,z+o],.014,fine?5:3)))
    b.add(F.WOOD,cube(x*.8,TOP+.17,z,.14,.34,1.1,'-y'))
    if(!fine)continue
    for(const h of [10.06,y+.98])b.add(F.BRASS,cube(x,h,z,.07,.18,.15)).add(F.STEEL,can([x,h,z],.06,.09,12,'x'))
    b.add(F.DARK_STEEL,can([x,TOP+.95,-2.12],.13,.24,14,'x'),cube(x,TOP+.95,-2.24,.2,.24,.1)).add(F.STEEL,rod([x+.14,TOP+.95,-2.12],[x+.14,TOP+1.14,-2.0],.012,5)).add(F.ROPE,rod([x,TOP+1.08,-2.12],[x,10.1,-2.68],.012,4))
  }
  b.add(F.BLACK,cube(-l-.16,y+.82,z,.3,.36,.26),cube(-l-.14,y+.28,z,.1,.8,.1))
  if(!fine)return b
  for(const s of both)for(let i=0;i<9;i++){
    const u=-.85+i*.19,p=k=>[(u+k)*l,y+.6+.1*(u+k)**2,z+s*(beam(u+k)+.02)]
    const a=p(0),c=p(.19),m=a.map((x,k)=>(x+c[k])/2-(k===1?.13:0))
    b.add(F.ROPE,rod(a,m,.011,4),rod(m,c,.011,4))
  }
  b.add(F.WHITE,letters('RESCUE',.17,{lift:.006,fine:false}).turned(1,PI).moved(-.3,y+.4,z-.75))
  return b
}
// Letters on a board at the rail of the top deck.
export function board(text){
  return ()=>new Build(false).add(F.OWN,cube(0,8.75,4.12,6.4,.5,.05)).add(F.WHITE,sweep([[-3.2,8.5],[3.2,8.5],[3.2,9],[-3.2,9]].map(([x,y])=>vertex([x,y,4.145],[0,0,1])),bar(.05,.02),{closed:true}),letters(text,.31,{lift:.012,fine:false,weight:.2}).moved(0,8.75,4.147))
}
