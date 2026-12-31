import {Mesh,bar,pod,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'
import {box2} from './ships-house.mjs'
import {Build,F,TAU,can,cube,door,ladder,lampOf,letters,louvre,onWall,rod,torus,turned,windowOf} from './ships-kit.mjs'

// Cargo of the container ship: the boxes, what they stand on, and the crane.
const both=[-1,1],{cos,sin,abs}=Math

// --- containers --------------------------------------------------------------
export const TIER=2.6
const LONG=12.15,WIDE=2.44
// Trapezoid ribs along a wall. A texture coordinate above ten tells the shader
// that the ribs are there already and need not be painted on.
function ribbed(length,high,pitch,deep){
  const m=new Mesh(),n=Math.round(length/pitch),p=length/n,k=unit(deep,0,p*.18)
  let last=null
  const line=(x,z,nx,nz)=>[-1,1].map(s=>vertex([x,s*high/2,z],[nx,0,nz],10+x,s*high/2))
  const face=(xa,za,xb,zb,nx,nz)=>{const a=line(xa,za,nx,nz),b=line(xb,zb,nx,nz);m.quad(a[0],b[0],b[1],a[1])}
  for(let i=0;i<n;i++){
    const x=-length/2+i*p
    face(x,0,x+p*.32,0,0,1)
    face(x+p*.32,0,x+p*.5,-deep,k[0],k[2])
    face(x+p*.5,-deep,x+p*.82,-deep,0,1)
    face(x+p*.82,-deep,x+p,0,-k[0],k[2])
    last=x
  }
  return last===null?m:m
}
// Where such a wall is at x, and which way it faces there.
function ribAt(x,length,pitch,deep){
  const p=length/Math.round(length/pitch),t=(((x+length/2)/p)%1+1)%1,k=unit(deep,0,p*.18)
  if(t<.32)return [0,[0,0,1]]
  if(t<.5)return [-deep*(t-.32)/.18,k]
  return t<.82?[-deep,[0,0,1]]:[-deep*(1-t)/.18,[-k[0],0,k[2]]]
}
// Letters painted on a ribbed wall: cut wherever the wall folds, so that they
// follow it down into every rib.
const side=(poly,at,keep)=>poly.flatMap((a,i)=>{
  const b=poly[(i+1)%poly.length],da=(a[0]-at)*keep,db=(b[0]-at)*keep,t=da/(da-db)
  return [...da>=0?[a]:[],...da*db<0?[[at,a[1]+(b[1]-a[1])*t]]:[]]
})
function painted(text,high,at,length,pitch,deep){
  const out=new Mesh(),v=letters(text,high,{fine:false,lift:0,weight:.16}).moved(...at).v,p=length/Math.round(length/pitch)
  const fold=k=>-length/2+p*(Math.floor(k/4)+[0,.32,.5,.82][k%4])
  for(let i=0;i<v.length;i+=3){
    const tri=[v[i],v[i+1],v[i+2]],lo=Math.min(...tri.map(q=>q[0])),hi=Math.max(...tri.map(q=>q[0]))
    for(let k=Math.floor((lo+length/2)/p)*4;fold(k)<hi;k++){
      const x0=fold(k),x1=fold(k+1)
      if(x1<=lo)continue
      const poly=side(side(tri,x0,1),x1,-1),n=ribAt((x0+x1)/2,length,pitch,deep)[1]
      const put=([x,y])=>vertex([x,y,ribAt(Math.min(x1-1e-5,Math.max(x0+1e-5,x)),length,pitch,deep)[0]+.005],n)
      for(let j=2;j<poly.length;j++)out.tri(put(poly[0]),put(poly[j-1]),put(poly[j]))
    }
  }
  return out
}
// Lines that do not exist, by number of tiers, side and tier. Single ones get their
// letters from whoever puts them there, see docks-stacks.js.
const names={'3+':['TERNWAY','','OSTERVIK'],'3-':['VESPERLINE','GREYHAVEN',''],'2+':['','SALTMARSH'],'2-':['TERNWAY',''],'1+':[''],'1-':['']}
// A cast corner with its three holes.
function casting(b,x,y,z){
  const sx=Math.sign(x),sy=Math.sign(y),sz=Math.sign(z),w=.178,h=.118,d=.162
  b.add(F.DARK_STEEL,cube(x-sx*w/2,y-sy*h/2,z-sz*d/2,w+.012,h,d+.012,(sx>0?'-x':'+x')+(sz>0?'-z':'+z')))
  b.add(F.GAP,cube(x-sx*w/2,y-sy*h/2,z+sz*.008,.075,.05,.004,(sz>0?'-z':'+z')+'+x-x+y-y'),cube(x+sx*.008,y-sy*h/2,z-sz*d/2,.004,.05,.07,(sx>0?'-x':'+x')+'+y-y+z-z'))
}
// The door end faces the stern, at -X.
function doors(b,y,x){
  const on=onWall('-x',x,y,0),high=TIER-.34
  for(const s of both){
    b.add(F.OWN,on(cube(s*.585,0,-.03,1.12,high,.06,'-z').map(v=>{v[6]+=10})))
    // Pressed fields, three to a leaf.
    for(const k of [-1,0,1])b.add(F.OWN,on(sweep([[-.42,-.31],[.42,-.31],[.42,.31],[-.42,.31]].map(([p,q])=>vertex([s*.585+p,k*.71+q,0],[0,0,1],10)),bar(.05,.016),{closed:true}).map(v=>{v[6]=12})))
    for(const t of [.3,.86]){
      b.add(F.GALVANISED,on(rod([s*t,-high/2-.05,.055],[s*t,high/2+.05,.055],.019,6)))
      for(const k of [-1,1])b.add(F.GALVANISED,on(cube(s*t,k*(high/2+.02),.05,.1,.08,.07,'-z')))
      for(const h of [-.75,-.1,.62])b.add(F.GALVANISED,on(cube(s*t,h,.045,.085,.05,.05,'-z')))
      b.add(F.GALVANISED,on(box2([s*t,-.36,.075],[s*t+(t>.5?-1:1)*s*.36,-.38,.08],.02,.045)),on(cube(s*t+(t>.5?-1:1)*s*.34,-.38,.05,.08,.07,.06,'-z')))
    }
    for(const h of [-.95,-.32,.32,.95])b.add(F.DARK_STEEL,on(rod([s*1.155,h-.06,.02],[s*1.155,h+.06,.02],.022,6,true)))
    b.add(F.RUBBER,on(cube(s*.012,0,.004,.02,high,.012,'-z')))
  }
  b.add(F.WHITE,on(cube(.72,.78,.022,.34,.2,.004,'-z+x-x+y-y')),on(cube(-.72,.86,.022,.46,.05,.004,'-z+x-x+y-y')),on(cube(-.72,.74,.022,.36,.04,.004,'-z+x-x+y-y')),on(cube(-.72,.64,.022,.4,.04,.004,'-z+x-x+y-y')))
}
// `hidden` is a column between two others: nobody sees its long sides.
export function stack(tiers,fine,hidden=false){
  const b=new Build(fine),high=tiers*TIER-.04
  if(!fine)return b.add(F.OWN,cube(0,0,0,LONG,high,WIDE,'-y'))
  for(let i=0;i<tiers;i++){
    const y=-high/2+(TIER-.04)/2+i*TIER,h=TIER-.04,x=LONG/2,z=WIDE/2,flag=m=>m.map(v=>{v[6]+=20})
    // Rails and posts stand proud of the walls between them.
    for(const s of hidden?[]:both){
      b.add(F.OWN,flag(cube(0,y-h/2+.08,s*(z-.04),LONG-.34,.16,.08,s>0?'-z':'+z')),flag(cube(0,y+h/2-.05,s*(z-.03),LONG-.34,.1,.06,s>0?'-z':'+z')))
      b.add(F.OWN,ribbed(LONG-.34,h-.26,.28,.036).map(v=>{v[1]+=y+.03}).turned(1,s>0?0:Math.PI).moved(0,0,s*(z-.018)))
      const text=names[tiers+(s>0?'+':'-')][i]
      if(text)b.add(F.WHITE,painted(text,1.02,[s*1.1*(i-1),y+.14,0],LONG-.34,.28,.036).turned(1,s>0?0:Math.PI).moved(0,0,s*(z-.018)))
      b.add(F.WHITE,letters('BWKU 48'+(i*3+tiers)+(s>0?'207':'913'),.075,{fine:false,lift:.004}).moved(4.9,y+h/2-.05,z).turned(1,s>0?0:Math.PI))
      // Pockets for forks.
      for(const e of both)b.add(F.GAP,cube(e*1.03,y-h/2+.075,s*(z+.002),.36,.1,.004,(s>0?'-z':'+z')+'+x-x+y-y'))
    }
    for(const e of both)for(const s of both)b.add(F.OWN,flag(cube(e*(x-.085),y,s*(z-.075),.17,h-.22,.15,(e>0?'-x':'+x')+'+y-y')))
    if(hidden)b.add(F.OWN,cube(0,y,0,LONG-.3,h,WIDE-.1,'+x-x+y-y').map(v=>{v[6]+=20}))
    b.add(F.OWN,flag(cube(x-.03,y-h/2+.08,0,.06,.16,WIDE-.3,'-x')),flag(cube(x-.03,y+h/2-.05,0,.06,.1,WIDE-.3,'-x')),flag(cube(-x+.03,y-h/2+.08,0,.06,.16,WIDE-.3,'+x')),flag(cube(-x+.03,y+h/2-.05,0,.06,.1,WIDE-.3,'+x')))
    b.add(F.OWN,ribbed(WIDE-.3,h-.26,.26,.036).map(v=>{v[1]+=y+.03}).turned(1,Math.PI/2).moved(x-.018,0,0))
    doors(b,y,-x+.03)
    for(const e of both)for(const s of both)for(const v of both)casting(b,e*x,y+v*h/2,s*z)
    // Twist locks between one box and the next.
    if(i)for(const e of both)for(const s of both)b.add(F.YELLOW,cube(e*(x-.09),y-h/2-.02,s*(z-.08),.14,.05,.12,'+y-y')).add(F.STEEL,rod([e*(x-.09),y-h/2-.02,s*(z-.02)],[e*(x-.09),y-h/2-.02,s*(z+.09)],.012,4))
  }
  // The roof of the uppermost.
  const top=ribbed(LONG-.3,WIDE-.2,.42,.022).turned(0,-Math.PI/2).moved(0,high/2-.006,0)
  b.add(F.OWN,top,cube(0,high/2-.001,WIDE/2-.05,LONG-.34,.012,.1,'-y'),cube(0,high/2-.001,-WIDE/2+.05,LONG-.34,.012,.1,'-y'))
  // Lashing rods cross at both ends, from the hatch to the second tier.
  if(tiers>1)for(const e of both)for(const s of both){
    const x=e*(LONG/2+.09),foot=-high/2+.05,to=-high/2+TIER+.1
    b.add(F.STEEL,rod([x,foot,s*1.05],[x,to,-s*1.08],.014,5)).add(F.YELLOW,rod([x,foot,s*1.05],[x,foot+.48,s*.64],.03,6))
  }
  return b
}

// --- hatches -----------------------------------------------------------------
// The box that carries the stacks: a coaming with knees, covers on it, cleats.
const hatches=[{x:-5.1,l:42.4,w:12.7,bays:[-19.6,-6.9,9.4],gaps:[-13.25,1.25]},{x:22.2,l:12.4,w:10.2,bays:[22.1],gaps:[]}]
export function hatch(k,fine){
  const {x,l,w,bays,gaps}=hatches[k],b=new Build(fine),foot=3.25,top=5.05,lid=.42,x0=x-l/2,x1=x+l/2
  // The forward corners step in, where the bow is already narrower than the hatch.
  const steps=k?[[x0+.12,22.4,w-.24],[22.4,x1-.12,8.3]]:[[x0+.12,x1-.12,w-.24]]
  for(const [a,c,wide] of steps)b.add(F.OWN,cube((a+c)/2,(foot+top-lid)/2,0,c-a,top-lid-foot,wide,'-y+y'))
  b.add(F.TINT,cube(x,top-lid/2,0,l,lid,w,'-y'))
  if(!fine)return b
  // Covers lie side by side, with a gap, a lip and lifting sockets in each.
  const lids=k?2:6
  for(let i=1;i<lids;i++)b.add(F.GAP,cube(x0+i*l/lids,top+.002,0,.05,.004,w,'-y'),...both.map(s=>cube(x0+i*l/lids,top-lid/2,s*(w/2+.002),.05,lid,.004,(s>0?'-z':'+z')+'+x-x')))
  for(const s of both){
    b.add(F.TINT,cube(x,top-lid+.05,s*(w/2+.03),l,.09,.07,s>0?'-z':'+z'),cube(x,top-.04,s*(w/2+.02),l,.06,.05,s>0?'-z':'+z'))
    // Knees under the lip, a cleat between each two of them.
    for(let i=0;i*1.05<l-.6;i++){
      const at=x0+.35+i*1.05,m=new Mesh(),z=s*((k&&at>22.4?8.54:w)/2-.12)
      for(const n of both){const q=(dz,y)=>vertex([at+n*.012,y,z+s*dz],[n,0,0]);m.quad(q(0,top-lid),q(.22,top-lid),q(.1,foot+.1),q(0,foot+.1))}
      b.add(F.OWN,m)
      b.add(F.DARK_STEEL,cube(at+.5,top-lid-.02,s*(w/2+.075),.1,.22,.05),rod([at+.5,top-lid-.16,s*(w/2+.04)],[at+.5,top-lid+.12,s*(w/2+.1)],.018,5))
    }
    b.add(F.OWN,rod([x0+.2,foot+.75,s*(w/2-.08)],[k?22.3:x1-.2,foot+.75,s*(w/2-.08)],.04,6))
  }
  for(const at of bays)for(let i=-2;i<=2;i++)for(const e of both)for(const s of both){
    const z=i*2.5+s*1.1+(k?1.25:0)
    if(abs(z)<w/2-.1)b.add(F.TINT,cube(at+e*5.98,top+.02,z,.3,.05,.26,'-y'))
  }
  // Lashing bridges between the bays: posts, a walk of grating and its rails.
  for(const g of gaps)if(g<0)for(const s of both){
    for(const z of [1.25,3.75,6.05])b.add(F.OWN,cube(g,top+1.35,s*z,.2,2.7,.12,'-y'))
    b.add(F.GALVANISED,cube(g,top+2.7,s*3.1,.42,.06,6.1))
    for(const e of both)b.add(F.YELLOW,rod([g+e*.2,top+3.65,s*.1],[g+e*.2,top+3.65,s*6.1],.02,5),...[.1,1.6,3.1,4.6,6.1].map(z=>rod([g+e*.2,top+2.7,s*z],[g+e*.2,top+3.65,s*z],.018,4)))
    b.add(F.OWN,rod([g,top+.1,s*3.75],[g,top+2.6,s*1.25],.05,6),rod([g,top+.1,s*3.75],[g,top+2.6,s*6.05],.05,6))
  }
  return b
}

// --- crane ---------------------------------------------------------------------
// Lattice boom at rest over the forward stacks.
function lattice(b,a,c,wide,high,bay,fine){
  const l=Math.hypot(c[0]-a[0],c[1]-a[1]),d=[(c[0]-a[0])/l,(c[1]-a[1])/l],n=Math.round(l/bay)
  // The boom is slender at both ends and deepest at a third of its length.
  const at=(t,p,q)=>{const k=Math.min(1,.42+t*3.2,.34+(1-t)*1.5),h=high*k*.5*q;return [a[0]+d[0]*l*t-d[1]*h,a[1]+d[1]*l*t+d[0]*h,wide*k*.5*p]}
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
  for(let i=0;i<n;i++)corners.forEach(([p,q],j)=>{
    const [r,s]=corners[(j+1)%4],t=i/n,u=(i+1)/n
    b.add(F.OWN,rod(at(t,p,q),at(u,p,q),.075,fine?6:4))
    if(fine||j%2)b.add(F.OWN,rod(at(t,p,q),at(u,r,s),.036,fine?5:3))
    if(fine)b.add(F.OWN,rod(at(t,p,q),at(t,r,s),.034,5))
  })
}
export function crane(fine){
  const b=new Build(fine),n=fine?24:10
  b.add(F.OWN,turned([[1.42,0],[1.42,.12],[1.42,.12],[1.18,.2],[1.18,8.6],[1.18,8.6],[1.44,8.74],[1.44,8.98],[1.44,8.98],[1.2,9]],[1.25,4.75,0],n))
  b.add(F.DARK_STEEL,turned([[1.3,0],[1.38,0],[1.38,.16],[1.3,.16]],[1.25,13.72,0],n))
  // Machine house, with the cab hanging at its side.
  b.add(F.OWN,cube(.5,15.1,0,3.5,2.5,2.5),cube(1.9,13.95,0,1.9,.22,2.7),cube(.3,16.42,0,3.7,.14,2.7))
  const cab=new Build(fine)
  cab.add(F.OWN,cube(2.35,14.55,1.95,1.7,.72,1.3),cube(2.35,16.22,1.95,1.8,.14,1.4),...both.flatMap(e=>both.map(s=>cube(2.35+e*.8,15.5,1.95+s*.6,.1,1.4,.1,'+y-y'))))
  cab.add(F.WINDOW,cube(2.35,15.5,1.95,1.62,1.32,1.22,'+y-y'))
  b.take(cab)
  // A-frame, sheaves and the wires that hold the boom.
  for(const s of both){
    b.add(F.OWN,box2([1.1,16.4,s*.85],[-.35,20.5,s*.3],.24,.2),box2([-1.1,16.4,s*.85],[-.45,20.5,s*.3],.18,.16))
    for(const dz of fine?[.18,.42]:[.3])b.add(F.STEEL,rod([-.35,20.62,s*dz],[27.9,14.75,s*dz],.02,fine?5:3))
    b.add(F.OWN,cube(2.6,15.35,s*.62,.7,.62,.1))
  }
  b.add(F.OWN,cube(-.4,20.55,0,.5,.3,.95))
  lattice(b,[2.7,15.4],[28.7,14.15],1.15,1.2,fine?1.2:3.2,fine)
  b.add(F.OWN,cube(28.5,14.2,0,.7,.55,.62)).add(F.DARK_STEEL,can([28.75,14.15,0],.36,.22,fine?16:8,'z'))
  // Hook block on its falls.
  for(const s of both)for(const e of fine?both:[1])b.add(F.STEEL,rod([28.7+e*.2,14,s*.1],[28.45+e*.16,13.3,s*.1],.014,4))
  b.add(F.YELLOW,cube(28.42,13.02,0,.52,.62,.3)).add(F.BLACK,cube(28.42,13.02,.155,.52,.14,.004,'-z'),cube(28.42,13.02,-.155,.52,.14,.004,'+z'))
  const hook=Array.from({length:fine?10:5},(_,i,q)=>{const a=-.4+i/(fine?9:4)*4.1;return vertex([28.42+sin(a)*.2,12.42+cos(a)*.2,0],[0,0,1])})
  b.add(F.DARK_STEEL,sweep(hook,[[-.05,0,-1,0],[0,.05,0,1],[.05,0,1,0],[0,-.05,0,-1],[-.05,0,-1,0]],{caps:true}),rod([28.42,12.72,0],[28.42,12.58,0],.05,6))
  if(!fine)return b
  for(let i=0;i<24;i++)b.add(F.DARK_STEEL,can([1.25+cos(TAU*i/24)*1.32,13.42,sin(TAU*i/24)*1.32],.045,.1,6),can([1.25+cos(TAU*i/24)*1.3,4.92,sin(TAU*i/24)*1.3],.045,.1,6))
  b.take(door({}),onWall('-x',.06,6.05,0))
  b.add(F.OWN,ladder([1.25,5.1,-1.42],[1.25,13.4,-1.42],[1,0,0]))
  for(let y=7.4;y<13.4;y+=.8)b.add(F.OWN,torus([1.25,y,-1.66],.36,.014,'y',12,3))
  b.take(louvre(1.7,1.2),onWall('-z',.2,15.2,-1.25)).take(louvre(1.2,1.2),onWall('-x',-1.25,15.2,0))
  b.take(door({h:1.7}),onWall('+z',-.6,14.95,1.25))
  for(const [px,pz] of [[-1.3,1.3],[-1.3,-1.3],[2,-1.3]])b.add(F.OWN,rod([px,16.5,pz],[px,17.45,pz],.022,5))
  b.add(F.OWN,...[.5,.95].map(h=>rod([-1.3,16.5+h,-1.3],[2,16.5+h,-1.3],.018,4)),...[.5,.95].map(h=>rod([-1.3,16.5+h,-1.3],[-1.3,16.5+h,1.3],.018,4)))
  for(const s of both)b.add(F.OWN,can([-.4,20.72,s*.3],.3,.08,18,'z')).add(F.DARK_STEEL,torus([-.4,20.72,s*.3],.3,.03,'z',18,4))
  b.add(F.BLACK,rod([3.22,16.1,1.7],[3.24,15.3,2.1],.012,4)).add(F.PLASTIC,cube(2.1,15.15,1.95,.5,.7,.5))
  b.take(lampOf(),onWall('+x',3.2,16.36,1.95)).add(F.LAMP,can([14,14.2,0],.14,.16,10)).add(F.BLACK,turned([[.1,.2],[.24,-.04]],[14,14.28,0],12))
  b.add(F.STEEL,rod([2.7,15.9,0],[28.6,14.75,0],.012,4)).add(F.RED_LENS,can([-.4,21.05,0],.07,.16,8))
  return b
}
export {Mesh,pod,windowOf}
