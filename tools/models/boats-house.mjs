import {FINISH as F} from '../../src/game/finishes.js'
import {steps} from '../../src/game/automotive-mesh.js'
import {TAU} from '../../src/game/common.js'
import {streak} from './boats-hull.mjs'
import {Mesh,bent,block,bolt,brick,corner,drum,framed,lathe,lettering,lying,merge,outline,ringAt,rod,slab,tube} from './boats-kit.mjs'

// Walls and what is bolted to them. A piece is drawn flat, x to the right, y up
// and z out of the wall, and put() carries it to the wall it belongs to.

// Where a wall stands: side +1 starboard, -1 port, or 'bow' and 'stern'.
export function wallAt(which,at){
  if(which==='bow')return (mesh,x=0)=>framed(mesh,[at,0,-x],[0,0,-1],[0,1,0],[1,0,0])
  if(which==='stern')return (mesh,x=0)=>framed(mesh,[at,0,x],[0,0,1],[0,1,0],[-1,0,0])
  return (mesh,x=0)=>framed(mesh,[x,0,which*at],[which,0,0],[0,1,0],[0,0,which])
}
export function rimmed(outer,inner,z,from=0){
  const mesh=new Mesh(),n=outer.length
  for(let i=0;i<n;i++){
    const j=(i+1)%n,f=[0,0,1],[a,b,c,d]=[outer[i],outer[j],inner[i],inner[j]]
    const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,m=[(b[1]-a[1])/l,(a[0]-b[0])/l,0],k=m.map(q=>-q)
    mesh.quad(corner([...a,z],f),corner([...b,z],f),corner([...d,z],f),corner([...c,z],f))
    mesh.quad(corner([...a,from],m),corner([...b,from],m),corner([...b,z],m),corner([...a,z],m))
    mesh.quad(corner([...c,from],k),corner([...d,from],k),corner([...d,z],k),corner([...c,z],k))
  }
  return mesh
}
// The front of such a rim, where its sides are out of sight.
export function flatRim(outer,inner,z){
  const mesh=new Mesh(),f=[0,0,1]
  outer.forEach((a,i)=>{const j=(i+1)%outer.length;mesh.quad(corner([...a,z],f),corner([...outer[j],z],f),corner([...inner[j],z],f),corner([...inner[i],z],f))})
  return mesh
}
export const circle=(r,n=24)=>Array.from({length:n},(_,i)=>[Math.cos(i*TAU/n)*r,Math.sin(i*TAU/n)*r])
const around=(shape,step)=>{
  const out=[]
  shape.forEach((p,i)=>{
    const q=shape[(i+1)%shape.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.floor(l/step)
    for(let k=0;k<n;k++)out.push([p[0]+(q[0]-p[0])*(k+.5)/n,p[1]+(q[1]-p[1])*(k+.5)/n])
  })
  return out
}
// The pane itself is dark glass. What a passer-by sees behind it is laid on it:
// curtains in folds, or the visor, desk and lamps of a wheelhouse.
function curtain(x0,x1,y0,y1,folds=5){
  const mesh=new Mesh(),z=.0085,w=(x1-x0)/folds
  for(let i=0;i<folds;i++)for(const t of [0,1]){
    const a=x0+(i+t*.5)*w,b=a+w*.5,n=[t?.6:-.6,0,.8]
    mesh.quad(corner([a,y0,z],n,a,y0),corner([b,y0,z],n,b,y0),corner([b,y1,z],n,b,y1),corner([a,y1,z],n,a,y1))
  }
  return mesh
}
function behind(m,at,w,h,view){
  const a=w/2-.035,b=h/2-.03,flat=(x0,x1,y0,y1,z=.0085)=>quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],[0,0,1])
  if(view==='curtain'){
    m.put(F.CREAM,at(curtain(-a,-a+w*.2,-b,b)),at(curtain(a-w*.2,a,-b,b)))
    m.put(F.GREY,at(flat(-a,a,b-.03,b,.01)))
    return
  }
  m.put(F.OLIVE,at(flat(-a,a,b-h*.15,b)))
  m.put(F.PLASTIC,at(merge(flat(-a,a,-b,-b+h*.17),flat(-w*.1,w*.16,-b+h*.17,-b+h*.36))))
  m.put(F.LAMP,at(merge(flat(-w*.26,-w*.12,-b+h*.09,-b+h*.13,.011),flat(w*.22,w*.25,-b+h*.08,-b+h*.115,.011),flat(-w*.05,w*.2,b-h*.24,b-h*.215,.011))))
}
// A window in a bolted aluminium frame: pane, black gasket, frame, screws, drip rail.
export function pane(m,put,x,y,w,h,{r=.09,frame=F.ALUMINIUM,bolts=.17,wide=.06,drip=true,rust=0,view='curtain'}={}){
  const cuts=m.fine?2:1,at=mesh=>put(mesh.moved(0,y,0),x)
  m.put(F.WINDOW,at(slab(outline(w,h,r,cuts),.006,.006)))
  if(!m.fine){m.put(frame,at(flatRim(outline(w+wide*2,h+wide*2,r+wide,1),outline(w,h,r,1),.03)));return}
  behind(m,at,w,h,view)
  m.put(F.RUBBER,at(flatRim(outline(w+.03,h+.03,r+.015,cuts),outline(w-.02,h-.02,r-.01,cuts),.02)))
  m.put(frame,at(rimmed(outline(w+wide*2,h+wide*2,r+wide,cuts),outline(w+.03,h+.03,r+.015,cuts),.032)))
  if(bolts)m.put(F.STEEL,at(merge(...around(outline(w+wide+.02,h+wide+.02,r+.03,1),bolts).map(([a,b])=>slab([[a-.013,b],[a,b-.013],[a+.013,b],[a,b+.013]],.036,.036)))))
  if(drip)m.put(F.TINT,at(brick([0,h/2+wide+.03,.03],[w+wide*2+.06,.014,.06])))
  if(rust)m.paint(F.RUSTY,at(streak(-h/2-wide,.4,w*.8,rust)))
}
export function porthole(m,put,x,y,r=.17,frame=F.BRASS){
  const at=mesh=>put(mesh.moved(0,y,0),x),n=m.fine?12:8
  m.put(F.WINDOW,at(slab(circle(r,n),.008,.008)))
  m.put(frame,at(rimmed(circle(r*1.38,n),circle(r,n),.035)))
  if(!m.fine)return
  m.put(F.RUBBER,at(flatRim(circle(r*1.03,n),circle(r*.93,n),.022)))
  if(frame===F.BRASS)m.put(F.STEEL,at(merge(...circle(r*1.2,6).map(([a,b])=>slab(circle(.017,5).map(([x,y])=>[x+a,y+b]),.036,.044)))))
}
// A steel door with rounded corners, six clamps, hinges, wheel and window.
export function door(m,put,x,y,w=.72,h=1.62,{window=true,finish=F.TINT}={}){
  const cuts=m.fine?2:1,at=mesh=>put(mesh.moved(0,y,0),x)
  m.put(F.GAP,at(slab(outline(w+.05,h+.05,.13,cuts),.012,.012)))
  m.put(finish,at(slab(outline(w,h,.12,cuts),0,.05)))
  if(window)porthole(m,(mesh,q)=>put(mesh.moved(0,0,.05),q),x,y+h*.24,.13,F.STEEL)
  if(!m.fine)return
  m.put(F.TINT,at(rimmed(outline(w+.2,h+.2,.2,cuts),outline(w+.05,h+.05,.13,cuts),.05)))
  m.put(finish,at(rimmed(outline(w-.12,h-.12,.1,1),outline(w-.17,h-.17,.08,1),.062,.05)))
  for(const t of [-1,1])m.put(F.STEEL,at(merge(brick([-w/2-.02,t*h*.33,.065],[.14,.06,.02]),rod([-w/2-.055,t*h*.33-.06,.07],[-w/2-.055,t*h*.33+.06,.07],.018,5))))
  for(const [a,b,turn] of [[w/2,.55,0],[w/2,0,0],[w/2,-.55,0],[0,h/2,1],[0,-h/2,1],[-w*.3,h/2,1]]){
    const lever=merge(rod([0,0,.03],[0,0,.095],.018,5),brick([-.055,0,.085],[.17,.028,.018]))
    m.put(F.STEEL,at((turn?lever.turned(2,b>0?TAU/4:-TAU/4):lever).moved(a+(turn?0:.02),b+(turn?Math.sign(b)*.02:0),0)))
  }
  m.put(F.STEEL,at(merge(ringAt([.02,-.12,.1],.1,.012,'z',10,3),rod([.02,-.12,.04],[.02,-.12,.1],.018,5),brick([.02,-.12,.1],[.19,.014,.012]),brick([.02,-.12,.1],[.014,.19,.012]))))
  m.put(F.YELLOW,at(slab([[-.13,.02],[.13,.02],[.13,.1],[-.13,.1]],.05,.053).moved(0,h*.02+.06,0)))
  m.put(F.ROOFING,at(brick([0,-h/2-.1,.06],[w+.1,.03,.12])))
}
// Slats in a frame that let air to the engines.
export function louvre(m,put,x,y,w,h,slats=7,finish=F.TINT){
  const at=mesh=>put(mesh.moved(0,y,0),x)
  m.put(F.GAP,at(slab(outline(w,h,.02,1),0,.006)))
  if(m.fine)m.put(finish,at(rimmed(outline(w+.08,h+.08,.03,2),outline(w,h,.015,2),.045)))
  for(let i=0;i<slats;i++){
    const b=-h/2+(i+.5)*h/slats,d=h/slats*.55
    m.put(finish,at(new Mesh().add(quad([-w/2,b+d,.008],[w/2,b+d,.008],[w/2,b-d*.7,.04],[-w/2,b-d*.7,.04],[0,.55,.8]))))
  }
}
export const quad=(a,b,c,d,n)=>{const mesh=new Mesh();mesh.quad(corner(a,n),corner(b,n),corner(c,n),corner(d,n));return mesh}
// A handrail on stand-offs along a wall, from x0 to x1. It is drawn around its
// own middle: the port wall turns a piece round, so its ends change places.
export function grab(m,put,x0,x1,y,off=.07,finish=F.STEEL){
  const middle=(x0+x1)/2,half=(x1-x0)/2
  m.put(finish,put(tube([[-half,y,off],[half,y,off]],.017,m.fine?6:3),middle))
  if(!m.fine)return
  for(const x of steps(-half+.05,half-.05,Math.max(1,Math.round(half/.45))))
    m.put(finish,put(rod([x,y,0],[x,y,off],.011,4,false),middle),put(slab(circle(.03,8),0,.008).moved(x,y,0),middle))
}
// Bulkhead lamp in a wire cage.
export function wallLamp(m,put,x,y){
  const at=mesh=>put(mesh.moved(0,y,0),x)
  m.put(F.DARK_STEEL,at(lathe([[.085,0],[.085,.03],[.07,.045]],8).turned(0,TAU/4)))
  m.put(F.LAMP,at(lathe([[.062,.04],[.055,.09],[0,.12]],8).turned(0,TAU/4)))
  if(!m.fine)return
  m.put(F.STEEL,at(merge(ringAt([0,0,.085],.072,.006,'z',8,3),...[0,1].map(i=>tube([[-.075,0,.03],[-.07,0,.1],[0,0,.135],[.07,0,.1],[.075,0,.03]],.006,3,{caps:false}).turned(2,i*TAU/4)))))
}
export function lifering(m,put,x,y,r=.36){
  const at=mesh=>put(mesh.moved(0,y,.07),x),n=m.fine?14:8,k=m.fine?6:3
  m.put(F.ORANGE,at(ringAt([0,0,0],r-.055,.055,'z',n,k)))
  for(let i=0;i<4;i++){
    const a=(i+.5)*TAU/4
    m.put(F.WHITE,at(tube([-1,0,1].map(q=>[Math.cos(a+q*.14)*(r-.055),Math.sin(a+q*.14)*(r-.055),0]),.058,k,{caps:false})))
  }
  if(!m.fine)return
  m.put(F.ROPE,at(tube(Array.from({length:17},(_,i)=>{const a=i*TAU/16+TAU/8,q=r+.014+.03*Math.abs(Math.sin((a-TAU/8)*2));return [Math.cos(a)*q,Math.sin(a)*q,.01]}),.009,3,{caps:false})))
  m.put(F.STEEL,at(merge(brick([0,r*.72,-.05],[.05,.12,.05]),brick([-.16,-r*.83,-.03],[.04,.05,.1]),brick([.16,-r*.83,-.03],[.04,.05,.1]))))
}
export function hoseBox(m,put,x,y){
  const at=mesh=>put(mesh.moved(0,y,0),x)
  m.put(F.RED,at(block([0,0,.09],[.56,.62,.18],.025)))
  if(!m.fine)return
  m.put(F.RED,at(rimmed(outline(.48,.54,.03,2),outline(.42,.48,.02,2),.195,.18)))
  m.paint(F.WHITE,at(lettering('FIRE',.09,{z:.183,bend:12}).moved(0,.1,0)),at(lettering('HOSE',.09,{z:.183,bend:12}).moved(0,-.05,0)))
  m.put(F.STEEL,at(merge(block([.2,-.02,.2],[.03,.12,.03],.008),rod([-.27,.12,.18],[-.27,.24,.18],.014,6),rod([-.27,-.24,.18],[-.27,-.12,.18],.014,6))))
}
// Cable along a wall with clips and a junction box at its end.
export function conduit(m,put,points,box=true){
  if(!m.fine)return
  m.put(F.GREY,put(bent(points.map(([x,y])=>[x,y,.022]),.013,4,.05,1)))
  const [x,y]=points.at(-1)
  if(box)m.put(F.GREY,put(block([x,y,.035],[.13,.16,.07],.012)))
}
// A cylinder that lies in its cradle: life raft in a white canister.
export function canister(m,x,y,z,l=1.35,r=.29,axis=[1,0,0]){
  const n=m.fine?12:7,shell=!m.fine?lying([[0,-l/2],[r,-l/2+.1],[r,l/2-.1],[0,l/2]],n):lying([[0,-l/2],[r*.75,-l/2],[r,-l/2+.1],[r,-.02],[r,-.02],[r*1.04,-.02],[r*1.04,.02],[r*1.04,.02],[r,.02],[r,l/2-.1],[r*.75,l/2],[0,l/2]],n)
  const turn=mesh=>axis[0]?mesh.moved(x,y,z):mesh.turned(1,TAU/4).moved(x,y,z)
  m.put(F.WHITE,turn(shell))
  if(!m.fine){m.put(F.GREY,turn(brick([0,-r*.9,0],[l*.7,r*.5,r*1.5])));return}
  m.put(F.BLACK,...[-l*.28,l*.28].map(a=>turn(ringAt([a,0,0],r+.006,.014,'x',14,3))))
  m.put(F.GREY,...[-l*.28,l*.28].map(a=>turn(merge(brick([a,-r*.92,0],[.07,.16,r*1.9]),brick([a,-r*.62,r*.86],[.05,r*.7,.03]),brick([a,-r*.62,-r*.86],[.05,r*.7,.03])))))
  // Only the side that looks away from the funnel is ever read.
  const s=Math.sign(z)||1
  m.paint(F.BLACK,turn(framed(lettering('LIFE RAFT',.095,{z:0}),[0,0,s*(r+.006)],[s,0,0],[0,1,0],[0,0,s])))
}
// A box of plates: walls with rounded upright corners, each with its own sheen.
export function shell(x0,x1,y0,y1,z,r=.16,cuts=4){
  const mesh=new Mesh(),ring=[]
  for(const [cx,cz,from] of [[x1-r,z-r,0],[x0+r,z-r,.25],[x0+r,-z+r,.5],[x1-r,-z+r,.75]])for(let k=0;k<=cuts;k++){
    const a=(from+.25*k/cuts)*TAU
    ring.push([cx+Math.cos(a)*r,cz+Math.sin(a)*r,Math.cos(a),Math.sin(a)])
  }
  ring.forEach((p,i)=>{
    const q=ring[(i+1)%ring.length],at=(v,y)=>corner([v[0],y,v[1]],[v[2],0,v[3]],v[0]+v[1],y)
    mesh.quad(at(p,y0),at(q,y0),at(q,y1),at(p,y1))
  })
  return mesh
}
// Weld seams between the plates of a wall.
export const seams=(put,xs,y0,y1)=>merge(...xs.map(x=>put(rod([x,y0,.001],[x,y1,.001],.007,4,false))))
// A roof plate with a rounded edge, a gutter and a grip mat.
export function roof(m,x0,x1,y,z,thick=.14,finish=F.TINT){
  m.put(finish,block([(x0+x1)/2,y,0],[x1-x0,thick,z*2],m.fine?.045:.03))
  if(m.fine)m.put(finish,rod([x0+.02,y+thick/2+.01,z-.03],[x1-.02,y+thick/2+.01,z-.03],.016,6),rod([x0+.02,y+thick/2+.01,-z+.03],[x1-.02,y+thick/2+.01,-z+.03],.016,6))
}
