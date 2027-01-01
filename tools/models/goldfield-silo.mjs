import {F,bag,pair,box,face,rod,beam,range,sides,corrugated,climb,lathe,hoop,turnedOn} from './goldfield-tools.mjs'

// Grain in steel and in concrete: rings of corrugated sheet, their cone, the head of
// the elevator, the dryer; staves of concrete in steel hoops; the skin of a biogas dome.
const TAU=Math.PI*2
// One ring, 8 m wide.
export const BIN={d:8,h:3}
const on=(r,a,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]
function ring(close){
  const {d,h}=BIN,r=d/2,b=bag(),n=close?44:28
  corrugated(b,F.GALVANISED,r-.05,0,h,{n,close,wave:.17})
  // Upright stiffeners outside, bolted on.
  const posts=close?22:11
  for(let i=0;i<posts;i++){
    const a=(i+.5)*TAU/posts
    b.with(bag().put(F.GALVANISED,box(0,h/2,r+.005,.13,h,.07,'ntb')).put(close?F.STEEL:F.GALVANISED,...close?range(5,k=>box(0,.3+k*.6,r+.05,.03,.03,.02,'n')):[]),m=>m.turned(1,a))
  }
  // The joint between two rings.
  b.put(F.GALVANISED,lathe([[r-.05,h-.14],[r+.012,h-.12],[r+.012,h-.02],[r-.05,h]],n))
  return b
}
export const CONE={d:8.5,h:2.5}
function cone(close){
  const {d,h}=CONE,r=d/2,b=bag(),n=close?44:28,neck=.55
  b.put(F.GALVANISED,lathe([[r,0],[neck,h-.35]],n),lathe([[neck,h-.4],[r-.05,-.04]],n,{inward:true}),lathe([[r-.02,-.1],[r,0]],n))
  const ribs=close?22:11
  for(let i=0;i<ribs;i++){
    const a=i*TAU/ribs
    b.put(F.GALVANISED,beam(on(r-.05,a,.05),on(neck+.05,a,h-.33),close?.07:.1,.07,'e'))
  }
  // The lid, two vents, the hatch and the steps up to it.
  b.put(F.GALVANISED,turnedOn([[neck+.12,0],[neck+.12,.3],[neck,.36],[0,.42]],close?16:10,0,h-.42,0))
  for(const a of [.9,2.6,4.4]){
    const p=on(r*.55,a,h*.45)
    b.put(F.GALVANISED,turnedOn([[.2,0],[.2,.34],[.34,.36],[.3,.46],[0,.54]],close?12:7,p[0],p[1],p[2]))
  }
  if(close){
    const steps=12
    for(let i=0;i<steps;i++){
      const t=(i+.5)/steps,rr=r-.1+(neck+.3-r)*t
      b.put(F.STEEL,box(0,.1+(h-.4)*t,rr,.5,.03,.16))
    }
    for(const s of sides)b.put(F.YELLOW,rod([s*.32,.9,r-.12],[s*.32,h+.35,neck+.35],.02,5),...range(4,i=>{
      const t=i/3,rr=r-.12+(neck+.47-r)*t
      return rod([s*.32,.05+(h-.35)*t,rr],[s*.32,.9+(h-.55)*t,rr],.018,4)
    }))
    b.put(F.GALVANISED,...climb(bag(),0,r+.12,-1.4,.3,{cage:false}).parts.map(([,m])=>m))
  }
  return b
}
// Concrete staves laid like bricks and held by hoops of round steel.
export const STAVE={d:6,h:4.2}
function stave(close){
  const {d,h}=STAVE,r=d/2,b=bag(),n=close?40:24
  b.put(F.CONCRETE,lathe([[r,0],[r,h]],n),lathe([[r-.18,0],[r-.18,h]],n,{inward:true}))
  if(!close){
    for(let i=0;i<7;i++)b.put(F.RUSTY,lathe([[r,.28+i*.6],[r+.03,.3+i*.6],[r+.03,.34+i*.6],[r,.36+i*.6]],n))
    return b
  }
  // Joints between the staves, each row shifted by half a stave.
  for(let row=0;row<6;row++){
    const y0=row*.7,y1=y0+.7
    b.put(F.GAP,lathe([[r+.002,y0],[r+.002,y0+.012]],n))
    for(let i=0;i<20;i++){
      const a=(i+(row%2?.5:0))*TAU/20
      b.with(bag().put(F.GAP,box(0,(y0+y1)/2,r-.016,.014,.7,.04,'nlrtb')),m=>m.turned(1,a))
    }
  }
  for(let i=0;i<14;i++){
    const y=.16+i*.3
    b.put(F.RUSTY,hoop(0,0,0,r+.012,.013,n,5).turned(0,Math.PI/2).moved(0,y,0))
    // The lugs that pull a hoop tight wander round the wall.
    b.with(bag().put(F.DARK_STEEL,box(0,y,r+.03,.2,.05,.05,'n')),m=>m.turned(1,.5+(i%3)*.22))
  }
  return b
}
export const HOOD={d:6.2,h:2.3}
function hood(close){
  const {d,h}=HOOD,r=d/2,b=bag(),n=close?32:20,rows=close?7:4,at=t=>[r*Math.cos(t*Math.PI/2),.12+(h-.12)*Math.sin(t*Math.PI/2)]
  b.put(F.GALVANISED,lathe([[r,0],...range(rows+1,i=>at(i/rows))],n),lathe([[r-.03,0],[0,h-.1]].reverse(),n,{inward:true}))
  const ribs=close?16:8
  for(let i=0;i<ribs;i++)for(let k=0;k<rows-1;k++){
    const a=i*TAU/ribs,p=at(k/rows),q=at((k+1)/rows)
    b.put(F.GALVANISED,beam(on(p[0]+.01,a,p[1]),on(q[0]+.01,a,q[1]),.05,.05,'e'))
  }
  b.put(F.DARK_STEEL,box(0,h*.62,r*.72,.9,.8,.5)).put(F.STEEL,turnedOn([[.2,0],[.2,.25],[0,.32]],10,0,h-.05,0))
  return b
}
// The head of a bucket elevator: a drum in its housing, the motor on its shelf, the
// platform with rails. It sits on the top of its tower.
export const HEAD={w:2.8,h:2.8,d:2.6}
function head(close){
  const b=bag()
  b.put(F.GALVANISED,box(0,.95,0,.75,1.1,1.5),box(.05,.4,.5,.42,.9,.42),box(.05,.4,-.5,.42,.9,.42))
  b.put(F.GALVANISED,lathe([[0,-.375],[.75,-.375],[.75,.375],[0,.375]],close?18:10).turned(2,Math.PI/2).moved(0,1.5,0))
  b.put(F.BLUE,lathe([[0,-.35],[.24,-.35],[.24,.3],[0,.3]],close?14:8).turned(2,Math.PI/2).moved(.95,1.05,0),box(.95,.7,0,.9,.1,.6))
  b.put(F.DARK_STEEL,box(0,-.02,0,2.8,.08,2.6),box(.55,1.3,.0,.12,.9,.5))
  for(const s of sides)b.put(F.YELLOW,...[.55,1.1].map(y=>rod([s*1.36,y,-1.26],[s*1.36,y,1.26],.022,close?6:4)),...[.55,1.1].map(y=>rod([-1.36,y,s*1.26],[1.36,y,s*1.26],.022,close?6:4)))
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1],[0,1],[0,-1],[1,0],[-1,0]])b.put(F.YELLOW,rod([x*1.36,0,z*1.26],[x*1.36,1.12,z*1.26],.024,close?6:4))
  // The distributor below, from which the spouts go down.
  b.put(F.GALVANISED,turnedOn([[.12,-1.1],[.5,-.75],[.5,-.3],[.2,-.06]],close?16:9,0,0,0))
  if(close)b.put(F.STEEL,...range(8,i=>box(-.38,.55+(i%4)*.26,i<4?.6:-.6,.02,.03,.03)),box(.05,1.86,.62,.5,.04,.4))
  return b
}
// A tower dryer: hot air goes through the falling grain and out of the louvres.
export const DRYER={w:3.4,h:9.4,d:3}
function dryer(close){
  const {w,h,d}=DRYER,b=bag(),y0=1.5,top=h-.9
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])b.put(F.GALVANISED,box(x*(w/2-.15),y0/2,z*(d/2-.15),.18,y0,.18))
  b.put(F.GALVANISED,box(0,(y0+top)/2,0,w-.1,top-y0,d-.1),box(0,top+.35,0,w*.8,.7,d*.8))
  for(let k=0;k<4;k++){
    const wide=k%2?d:w,out=k%2?w:d
    b.with(bag().put(F.DARK_STEEL,...range(close?26:9,i=>{
      const step=(top-y0-.4)/(close?26:9),y=y0+.2+i*step
      return face([-wide/2+.24,y,out/2+.04],[wide/2-.24,y,out/2+.04],[wide/2-.24,y+step*.72,out/2-.04],[-wide/2+.24,y+step*.72,out/2-.04])
    })).put(F.GALVANISED,...sides.map(s=>box(s*(wide/2-.12),(y0+top)/2,out/2-.02,.2,top-y0,.1,'n')),...range(4,i=>box(0,y0+.06+i*(top-y0-.12)/3,out/2-.01,wide,.12,.1,'n'))),m=>m.turned(1,k*Math.PI/2))
  }
  // Fan and burner in front of its foot, and the hopper below.
  b.put(F.ORANGE,box(0,.95,d/2+.75,1.5,1.3,1.2)).put(F.DARK_STEEL,lathe([[0,0],[.62,0],[.62,.35],[0,.35]],close?20:10).turned(0,Math.PI/2).moved(0,.95,d/2+1.35))
  b.put(F.GALVANISED,turnedOn([[.2,.35],[1.15,y0]],close?18:10))
  if(close){
    b.put(F.GALVANISED,...range(6,i=>rod([0,.95,d/2+1.71],[Math.cos(i*TAU/6)*.58,.95+Math.sin(i*TAU/6)*.58,d/2+1.71],.012,4)),hoop(0,.95,d/2+1.71,.36,.012,18,4))
    climb(b,w/2-.55,d/2+.2,.2,h-.4)
    b.put(F.RED,rod([-.9,.35,d/2+.4],[-.9,.35,d/2+2.1],.05,8),rod([-.9,.35,d/2+2.1],[-.9,1.2,d/2+2.1],.05,8,true)).put(F.CREAM,box(-1.1,1.25,d/2+.35,.55,.8,.3))
  }
  return b
}
// The double skin of a biogas digester, held down at its foot.
export const DOME={d:18,h:6}
function gas(close){
  const {d,h}=DOME,r=d/2,b=bag(),n=close?48:28,rows=close?14:8,at=t=>[r*Math.cos(t*Math.PI/2)**.86,h*Math.sin(t*Math.PI/2)]
  const profile=range(rows+1,i=>at(i/rows))
  profile[rows]=[0,h]
  b.put(F.TINT,lathe(profile,n))
  // Seams run up to the middle like those of a tent.
  const seams=close?24:12
  for(let i=0;i<seams;i++)for(let k=0;k<rows-1;k++){
    const a=i*TAU/seams,p=at(k/rows),q=at((k+1)/rows)
    b.put(F.WHITE,beam(on(p[0]+.012,a,p[1]),on(q[0]+.012,a,q[1]),.06,.02,'e'))
  }
  b.put(F.WHITE,turnedOn([[.7,0],[.7,.14],[0,.2]],close?20:10,0,h-.1,0)).put(F.GALVANISED,lathe([[r-.02,-.12],[r+.09,-.06],[r+.09,.05],[r-.02,.12]],n))
  return b
}

export function* silos(){
  const round=(name,{d,h},make,more)=>pair(name,[0,h/2,0],[d,h,d],make,{shade:{reach:.35,strength:.55},...more})
  yield* round('farmBin',BIN,ring)
  yield* round('farmCone',CONE,cone)
  yield* round('farmStave',STAVE,stave)
  yield* round('farmHood',HOOD,hood)
  yield* round('farmDome',DOME,gas,{shade:false})
  yield* pair('farmHead',[0,HEAD.h/2,0],[HEAD.w,HEAD.h,HEAD.d],head)
  yield* pair('farmDryer',[0,DRYER.h/2,0],[DRYER.w,DRYER.h,DRYER.d],dryer)
}
