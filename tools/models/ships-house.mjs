import {Mesh,bar,pod,sheet,steps,strip,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'
import {Build,F,TAU,can,cube,disc,door,ladder,lampOf,letters,lifeRing,louvre,onWall,pipe,porthole,railing,rod,stairs,torus,turned,windowOf} from './ships-kit.mjs'

// What stands on the stern of the container ship: four decks of cabins, the
// bridge, the funnel, the lifeboats. Every storey is a shape of its own, because
// each of them can be blown away. Ship frame, sizes as in vessels.js.
const both=[-1,1],{PI,sin,cos,abs,sign,max}=Math
const HOUSE=-33.4
const storeys=[{y:4.85,l:10.6,w:12.4},{y:7.55,l:10.6,w:12.4},{y:10.25,l:9.8,w:11.6},{y:12.95,l:9,w:10.8}]
const HIGH=2.62

// Windows in a row along a wall. `gap` lists places that stay free for a door.
function row(b,way,at,length,y,step,make,free=[]){
  const n=Math.floor(length/step)
  for(let i=0;i<n;i++){
    const t=(i-(n-1)/2)*step
    if(free.some(f=>abs(f-t)<.95))continue
    const [x,z]=at(t)
    b.take(make(),onWall(way,x,y,z))
  }
}
function storey(k,fine){
  const {y,l,w}=storeys[k],b=new Build(fine),x0=HOUSE-l/2,x1=HOUSE+l/2,foot=y-HIGH/2,top=y+HIGH/2
  // The lowest one has no deck of its own on top, it reaches up to the next floor.
  const more=k?0:.09
  b.add(F.OWN,cube(HOUSE,y+more/2,0,l,HIGH+more,w,'-y'))
  // Plates are welded up in strips. A raised seam shows where.
  if(fine)for(const s of both){
    for(let x=x0+1.3;x<x1-.5;x+=2.1)b.add(F.OWN,cube(x,y,s*w/2,.03,HIGH-.1,.012,'-y+y'+(s>0?'-z':'+z')))
    b.add(F.OWN,rod([x0,foot+.06,s*(w/2+.01)],[x1,foot+.06,s*(w/2+.01)],.035,5))
  }
  const glass=()=>k?windowOf(.62,.78,{fine,r:.13}):porthole(.2,{fine})
  const doorAt=k?[-1.7]:[-2.1,2.9]
  for(const s of both){
    const way=s>0?'+z':'-z'
    row(b,way,t=>[HOUSE+t,s*w/2],l-.9,y+(k?.18:.3),1.42,glass,doorAt)
    for(const t of doorAt)b.take(door({fine,color:k?F.OWN:F.OWN}),onWall(way,HOUSE+t,foot+1.08,s*w/2))
    if(!fine)continue
    // Storm rail, rain gutter with its pipe, a hose locker and a life ring.
    b.add(F.OWN,rod([x0+.3,foot+1.02,s*(w/2+.09)],[HOUSE-2.6,foot+1.02,s*(w/2+.09)],.018,5),rod([HOUSE-.9,foot+1.02,s*(w/2+.09)],[x1-.3,foot+1.02,s*(w/2+.09)],.018,5))
    b.add(F.OWN,cube(HOUSE,top-.1,s*(w/2+.05),l,.03,.1),pipe([[x1-.18,top-.1,s*(w/2+.07)],[x1-.18,foot+.1,s*(w/2+.07)]],.035,6))
    b.add(F.RED,cube(HOUSE+.1,foot+1.35,s*(w/2+.11),.56,.7,.22)).add(F.WHITE,onWall(way,HOUSE+.1,foot+1.4,s*(w/2+.222))(letters('H',.2,{fine:false,lift:.004})))
    b.take(lifeRing(),onWall(way,HOUSE-3.6,foot+1.45,s*w/2))
    b.take(lampOf(),onWall(way,HOUSE+3.4,top-.35,s*w/2))
  }
  // Forward, over the hatches, and aft, where the stairs are.
  row(b,'+x',t=>[x1,t],w-1,y+(k?.18:.3),1.42,glass)
  row(b,'-x',t=>[x0,t],w-1,y+(k?.18:.3),1.7,glass,[0,k%2?-3.4:3.4])
  b.take(door({fine}),onWall('-x',x0,foot+1.08,0))
  if(fine){
    b.take(louvre(1.1,.8),onWall('-x',x0,foot+1.4,k%2?-3.4:3.4))
    for(const z of [-w/2+.35,w/2-.5])b.add(F.OWN,rod([x0-.07,foot,z],[x0-.07,top,z],.06,8)).add(F.GREY,rod([x0-.05,foot,z+.15],[x0-.05,top,z+.15],.028,6))
    for(let h=.4;h<HIGH;h+=.7)for(const z of [-w/2+.4,w/2-.45])b.add(F.DARK_STEEL,cube(x0-.06,foot+h,z,.12,.05,.34))
    b.take(lampOf(),onWall('+x',x1,top-.32,0))
    // A tray with the cables of the bridge runs up the front.
    b.add(F.GALVANISED,cube(x1+.05,y,w/2-1,.06,HIGH,.26)).add(F.BLACK,...[-.07,0,.07].map(z=>rod([x1+.09,foot,w/2-1+z],[x1+.09,top,w/2-1+z],.022,5)))
  }
  if(k)deckOver(b,k,fine)
  if(k<3)flight(b,k,fine)
  return b
}
// The deck on top of a storey hangs over on all sides and carries a railing.
function deckOver(b,k,fine){
  const {y,l,w}=storeys[k],L=l+.7,W=w+.7,h=y+1.35,x0=HOUSE-L/2,x1=HOUSE+L/2
  b.add(F.GREY,cube(HOUSE,h,0,L,.16,W))
  if(fine){
    const rim=[[x0,-W/2],[x1,-W/2],[x1,W/2],[x0,W/2]]
    b.add(F.OWN,...rim.map((p,i)=>{const q=rim[(i+1)%4];return cube((p[0]+q[0])/2,h+.01,(p[1]+q[1])/2,abs(q[0]-p[0])+.05,.2,abs(q[1]-p[1])+.05)}))
    for(const s of both)for(let x=x0+.5;x<x1;x+=1.4){
      const m=new Mesh(),z=s*w/2
      for(const n of both){const at=(dz,dy)=>vertex([x+n*.01,h-.08-dy,z+s*dz],[n,0,0]);m.tri(at(0,0),at(.34,0),at(0,.4))}
      b.add(F.OWN,m)
    }
  }
  const e=.08,t=h+.08,ends=k===3?[HOUSE-L/2+e,HOUSE+L/2-e]:[x0+e,x1-e]
  b.add(F.OWN,railing([[ends[0],t,2.2],[ends[0],t,W/2-e],[ends[1],t,W/2-e],[ends[1],t,-W/2+e],[ends[0],t,-W/2+e],[ends[0],t,-2.2]],{fine,step:fine?1.35:2.7}))
}
// Outside stairs climb the back of the house, one flight each way.
function flight(b,k,fine){
  const {y,l}=storeys[k],next=storeys[k+1],x=HOUSE-l/2-.62,foot=y-HIGH/2,top=y+HIGH/2+(k?.12:.06),s=k%2?-1:1
  b.add(F.OWN,stairs([x,foot,-s*1.95],[x,top,s*1.35],[1,0,0],{wide:.72,fine}))
  const land=cube(x-.02,top-.05,s*1.95,1.12,.07,1.25)
  b.add(F.GREY,land)
  if(!fine)return
  const e=x-.55
  b.add(F.OWN,railing([[e,top,s*1.36],[e,top,s*2.55],[x+.5,top,s*2.55]],{step:.62}))
  for(const z of [s*1.4,s*2.5])b.add(F.OWN,rod([e+.05,top-.08,z],[HOUSE-next.l/2-.1,top-.95,z],.035,6))
}
export const house=(k,fine)=>storey(k,fine)

// --- the bridge -------------------------------------------------------------
export function bridge(fine){
  const b=new Build(fine),x=-31.8,l=6,w=9.2,y0=14.42,y1=17.05,x0=x-l/2,x1=x+l/2,sill=y0+1.12
  // Below the windows the wall is upright, above them it leans out over the bow.
  const lean=.26,z=w/2,wall=new Mesh()
  wall.add(cube(x,(y0+sill)/2,0,l,sill-y0,w,'-y+y'),cube(x0+.35,(sill+y1)/2,0,.7,y1-sill,w,'-y+y'))
  const n=unit(1,-lean/1.2,0),at=(y,q)=>vertex([x1+lean*(y-sill)/1.2,y,q],n,q,y)
  const head=y1-.26
  wall.quad(at(head,-z),at(head,z),at(y1,z),at(y1,-z))
  for(const s of both){const side=(a,y)=>vertex([a,y,s*z],[0,0,s],a,y);wall.quad(side(x0,head),side(x1+lean,head),side(x1+lean,y1),side(x0,y1))}
  b.add(F.OWN,wall)
  // A dark room with a console and screens behind the panes.
  b.add(F.PLASTIC,cube(x1-.75,sill-.12,0,.9,.5,w-1.4)).add(F.GAP,cube(x0+1.2,(sill+head)/2,0,.04,head-sill,w-.3))
  if(fine)for(let i=-3;i<=3;i++)b.add(F.SCREEN,cube(x1-.82,sill+.28,i*1.02,.06,.3,.62)).add(F.PLASTIC,cube(x1-.78,sill+.28,i*1.02,.06,.36,.7))
  const panes=9,step=(w-.1)/panes,tall=head-sill
  const glass=(place,wide)=>{
    const m=new Build(fine)
    m.add(F.WINDOW,cube(0,0,0,wide-.1,tall-.08,.02,fine?'-z':'-z+x-x+y-y'))
    m.add(F.BLACK,sweep([[-1,-1],[1,-1],[1,1],[-1,1]].map(([p,q])=>vertex([p*(wide/2-.045),q*(tall/2-.03),0],[0,0,1])),fine?bar(.1,.045):strip(.1,.045),{closed:true}))
    b.take(m,place)
  }
  const tilt=Math.atan2(lean,1.2)
  for(let i=0;i<panes;i++){
    const q=(i-(panes-1)/2)*step
    glass(m=>m.turned(0,-tilt*-1).turned(1,PI/2).moved(x1+lean*tall/2.4,(sill+head)/2,q),step)
    if(!fine)continue
    // Wipers on their arms, and a rail for whoever cleans the panes.
    if(i%2===0)b.add(F.BLACK,rod([x1+lean+.06,head+.02,q-.18],[x1+.10,sill+.34,q+.18],.013,5),rod([x1+.14,sill+.66,q+.0],[x1+.07,sill+.08,q+.26],.016,4)).add(F.DARK_STEEL,cube(x1+lean+.05,head+.05,q-.18,.1,.12,.12))
  }
  for(const s of both){
    const many=4,wide=(l-.7)/many
    for(let i=0;i<many;i++)glass(onWall(s>0?'+z':'-z',x0+.7+wide*(i+.5),(sill+head)/2,s*z),wide)
  }
  // Roof with a brow against the sun.
  b.add(F.GREY,cube(x+.1,17.15,0,7,.2,10)).add(F.OWN,cube(x1+.62,17.0,0,.5,.05,w+.5))
  if(fine){
    b.add(F.OWN,...[[x+.1,5],[x+.1,-5]].map(([a,q])=>cube(a,17.18,q,7.06,.28,.06)),cube(x1+.64,17.18,0,.06,.28,10),cube(x0-.36,17.18,0,.06,.28,10))
    b.add(F.STEEL,rod([x1+.36,sill-.1,-z],[x1+.36,sill-.1,z],.022,6))
    for(let i=0;i<=6;i++)b.add(F.STEEL,rod([x1,sill-.1,-z+i*w/6],[x1+.36,sill-.1,-z+i*w/6],.018,5))
    b.add(F.OWN,cube(x1+.2,sill-.95,0,.44,.04,w+.4))
  }
  wings(b,fine)
  roof(b,fine)
  mast(b,fine)
  b.take(door({fine}),onWall('-x',x0,y0+1.05,2.6))
  if(fine){
    b.add(F.RED,letters('SAFETY FIRST',.44,{lift:.02,weight:.2}).turned(1,PI/2).moved(x1+.01,y0+.46,0))
    b.take(louvre(1.2,.9),onWall('-x',x0,y0+1.5,-2.6))
    b.take(lifeRing(),onWall('-x',x0,y0+1.4,.9))
  }
  return b
}
// Solid wings to both sides, their top is a deck. A lamp in the colour of the side
// under each end, a console and a searchlight above.
function wings(b,fine){
  const x=-31,l=2.6,y=15.05,h=1.15
  for(const s of both){
    const a=4.6,c=7.3,mid=s*(a+c)/2
    b.add(F.OWN,cube(x,y,mid,l,h,c-a,s>0?'-z':'+z')).add(F.GREY,cube(x,y+h/2+.012,mid,l-.1,.03,c-a-.05,'-y'))
    b.add(F.BLACK,cube(x+l/2-.5,y-.12,s*(c+.13),.9,.5,.24)).add(s>0?F.GREEN:F.RED_LENS,cube(x+l/2-.42,y-.12,s*(c+.2),.3,.26,.16))
    const t=y+h/2,e=.07
    b.add(F.OWN,railing([[x-l/2+e,t,s*(a+.1)],[x-l/2+e,t,s*(c-e)],[x+l/2-e,t,s*(c-e)],[x+l/2-e,t,s*(a+.1)]],{fine,step:fine?.85:2.6}))
    if(!fine)continue
    const m=new Mesh()
    for(const n of both){const at=(dz,dy)=>vertex([x+n*.9,y-h/2-dy,s*(a+dz)],[n,0,0]);m.quad(at(0,0),at(2.3,0),at(2.3,.1),at(0,1.1))}
    b.add(F.OWN,m,sweep([vertex([x-.9,y-h/2-.1,s*(c-.4)],[0,0,s]),vertex([x-.9,y-h/2-1.1,s*a],[0,0,s])],[[-.06,0,0,1],[.06,0,0,1]]))
    b.add(F.OWN,turned([[.2,0],[.13,.1],[.13,.8],[.13,.8],[.24,.84],[.24,1.02],[.2,1.12],[0,1.14]],[x+.8,t,s*(c-.65)],14)).add(F.STEEL,torus([x+.8,t+1.15,s*(c-.65)],.13,.012,'y',14,4))
    b.add(F.DARK_STEEL,rod([x-.3,t+.9,s*(c-.12)],[x-.3,t+1.35,s*(c-.12)],.04,8)).add(F.OWN,can([x-.3,t+1.5,s*(c-.12)],.2,.32,14,'x')).add(F.REFLECTOR,disc([x-.13,t+1.5,s*(c-.12)],.18,'x',14))
    b.add(F.ORANGE,cube(x-.8,t+.62,s*(c-.02),.3,.42,.16)).add(F.WHITE,can([x-.8,t+.95,s*(c-.02)],.07,.24,8))
  }
}
function roof(b,fine){
  const y=17.25,x=-31.8
  b.add(F.OWN,railing([[x-3.2,y,-1.2],[x-3.2,y,-4.85],[x+3.45,y,-4.85],[x+3.45,y,4.85],[x-3.2,y,4.85],[x-3.2,y,1.2]],{fine,step:fine?1.35:3.4}))
  for(const [px,pz,r] of [[x+1.6,3.4,.5],[x-1.4,-3.7,.66],[x+1.9,-3.5,.34]])b.add(F.WHITE,pod([px,y+.5+r*.9,pz],[r*2,r*2.1,r*2],.95,fine?14:8,fine?8:4),turned([[r*.55,0],[r*.5,.1],[r*.5,.6]],[px,y,pz],fine?12:6))
  if(!fine)return
  // The compass on its stand, with the iron balls at its sides, and the horn.
  b.add(F.WHITE,turned([[.24,0],[.18,.08],[.17,.95],[.17,.95],[.23,1],[.23,1.12]],[x+2.3,y,0],14)).add(F.BRASS,pod([x+2.3,y+1.15,0],[.42,.36,.42],1,12,7))
  for(const s of both)b.add(F.GREEN,pod([x+2.3,y+.98,s*.36],[.24,.24,.24],1,10,6))
  b.add(F.RED,lathe2([x+2.9,y+.7,1.7])).add(F.STEEL,rod([x+2.5,y,1.7],[x+2.5,y+.7,1.7],.05,8))
  for(const [px,pz,h] of [[x-2.9,4.3,4.6],[x-2.9,-4.3,3.8],[x+.4,-4.6,2.2],[x+3.2,4.5,2.7]])b.add(F.WHITE,rod([px,y,pz],[px,y+h,pz],.022,5,false,.007),rod([px,y,pz],[px,y+.35,pz],.045,7))
  b.add(F.OWN,cube(x-.2,y+.3,-1.9,1.1,.6,.8,'-y')).take(louvre(.8,.4),onWall('+z',x-.2,y+.32,-1.5))
}
const lathe2=([x,y,z])=>turned([[.03,-.5],[.05,-.2],[.07,.1],[.13,.3],[.24,.42]],[x,y,z],14,'x')
function mast(b,fine){
  const y=17.25,x=-33,n=fine?12:6
  b.add(F.WHITE,turned([[.22,0],[.22,.1],[.16,.14],[.1,5.5],[0,5.55]],[x,y,0],n))
  for(const s of both)b.add(F.WHITE,rod([x-1.1,y,s*.9],[x-.05,y+2.9,s*.06],.06,fine?8:4))
  b.add(F.WHITE,cube(x+.55,y+1.72,0,1.1,.06,.9),cube(x+.5,y+3.1,0,.95,.06,.7),cube(x+.1,y+3.96,0,.09,.12,3.5))
  // Two scanners, a long one low and a short one above it.
  for(const [h,l,a] of [[1.75,3.3,.5],[3.13,2.1,-.35]]){
    b.add(F.WHITE,turned([[.2,0],[.24,.06],[.24,.34],[.16,.42]],[x+.62,y+h,0],n))
    const beam=fine?sweep([-1,1].map(t=>vertex([0,0,t*l/2],[0,1,0])),[[-.09,-.12,-1,0],[-.11,.06,-1,.2],[-.05,.13,-.3,1],[.07,.11,.5,.9],[.1,-.1,1,0],[-.09,-.12,0,-1]],{caps:true}):cube(0,0,0,.2,.24,l)
    b.add(F.WHITE,beam.turned(1,a).moved(x+.62,y+h+.55,0))
  }
  if(!fine)return
  b.add(F.WHITE,ladder([x-.2,y+.1,0],[x-.13,y+5,0],[0,0,1],{wide:.34}))
  b.add(F.STEEL,railing([[x+.05,y+1.76,.43],[x+1.07,y+1.76,.43],[x+1.07,y+1.76,-.43],[x+.05,y+1.76,-.43]],{high:.55,step:.5}))
  for(const [h,c] of [[2.6,F.LAMP],[4.6,F.LAMP],[5.05,F.RED_LENS],[5.3,F.RED_LENS]])b.add(c,can([x+.24,y+h,0],.065,.13,8)).add(F.BLACK,can([x+.24,y+h+.1,0],.09,.05,8),cube(x+.12,y+h-.07,0,.26,.025,.14))
  for(const s of both){
    b.add(F.ROPE,rod([x+.1,y+3.96,s*1.6],[x-.9,y+.95,s*2.4],.007,3),rod([x+.1,y+3.96,s*1.2],[x-.9,y+.95,s*1.9],.007,3))
    b.add(F.STEEL,rod([x+.1,y+4,s*1.7],[x+.1,y+5.6,s*1.7],.014,4),can([x+.1,y+4.1,s*.9],.05,.18,8))
  }
  // Signal flags, invented ones, on their halyard.
  for(const [i,c] of [F.BLUE,F.YELLOW,F.RED].entries())for(const way of [1,-1])b.add(c,sheet(steps(0,1,5),[0,1],(u,v)=>[x-.12-i*.29-u*.03,y+3.35-i*.86-v*.5,1.76+i*.22+u*.62+sin(u*5)*.02],{flip:way<0}).map(q=>{q[0]+=sin((q[2]-1.7)*7)*.035}))
}

// --- funnel, boats, crane ---------------------------------------------------
export function funnel(fine){
  const b=new Build(fine),x=-37,y0=13.6,n=fine?28:12
  // An oval casing that leans back a little.
  const casing=(from,to,grow,rows=2)=>sheet(steps(0,TAU,n),steps(from,to,rows),(a,y)=>{
    const p=v=>sign(v)*abs(v)**.72
    return [x-(y-y0)*.03+p(sin(a))*(1.6+grow),y,p(cos(a))*(1.62+grow)]
  })
  const lid=(y,grow,s=1)=>{
    const ring=casing(y,y+.001,grow,1),m=new Mesh(),c=vertex([x-(y-y0)*.03,y,0],[0,s,0])
    for(let i=0;i<ring.v.length;i+=3){const q=ring.v.slice(i,i+3).map(v=>vertex([v[0],y,v[2]],[0,s,0]));m.tri(c,q[0],q[1]);m.tri(c,q[1],q[2])}
    return m
  }
  b.add(F.OWN,casing(y0,19.2,0,4)).add(F.YELLOW,casing(16.75,17.95,.02,1)).add(F.BLACK,casing(18.75,19.25,.03,1),lid(19.25,.03))
  for(const [dx,dz,r,h] of [[.55,.5,.3,.75],[.5,-.55,.3,.7],[-.5,.05,.42,.9],[-.95,.85,.13,1.1],[-1,-.8,.13,1.05]]){
    const top=19.25+h
    b.add(F.DARK_STEEL,turned([[r,0],[r,h],[r,h],[r*.84,h]],[x-.17+dx,19.25,dz],fine?12:6)).add(F.GAP,disc([x-.17+dx,top-.1,dz],r*.86,'y',fine?12:6))
  }
  // The mark of the line on both sides: a tern's wing in a ring.
  for(const s of both)b.add(F.WHITE,torus([x-.12,17.35,s*1.655],.42,.045,'z',fine?24:10,fine?4:3),...[[-.3,-.12,.02,.2],[.02,.2,.32,-.06],[-.16,-.2,.06,.02],[.06,.02,.24,-.2]].map(([a,c,d,e])=>rod([x-.12+a,17.35+c,s*1.66],[x-.12+d,17.35+e,s*1.66],.04,4)))
  if(!fine)return b
  for(const s of both){
    b.take(louvre(1.9,1.3,{pitch:.13}),onWall(s>0?'+z':'-z',x,15.6,s*1.6))
    b.take(lampOf(),onWall(s>0?'+z':'-z',x+.9,18.35,s*1.62))
  }
  b.take(door({}),onWall('+x',x+1.6,y0+1.08,0))
  b.add(F.OWN,ladder([x-1.85,y0,.0],[x-1.92,19.6,0],[0,0,1]))
  for(let y=y0+2.2;y<19.5;y+=.75)b.add(F.OWN,...[torus([x-2.05,y,0],.34,.014,'y',12,3)])
  for(const a of [-.8,0,.8])b.add(F.OWN,rod([x-2.05-cos(a)*.34,y0+2.2,sin(a)*.34],[x-2.05-cos(a)*.34,19.45,sin(a)*.34],.012,3))
  b.add(F.OWN,torus([x-.05,16.72,0],1.72,.03,'y',28,3),torus([x-.1,17.98,0],1.72,.03,'y',28,3))
  b.add(F.STEEL,rod([x+.9,13.6,1.9],[x+.8,20.6,1.45],.06,8),rod([x+.8,20.6,1.45],[x+.6,20.85,1.3],.06,8))
  return b
}
// A closed lifeboat in its davits, on the starboard side. The one to port is the
// same, turned about.
export function lifeboat(fine){
  const b=new Build(fine),x=-34.6,y=10.0,z=6.85,n=fine?20:8,m=fine?12:4
  const body=(e,h,w,cy)=>sheet(steps(0,TAU,n),steps(-PI/2+.001,PI/2-.001,m),(a,t)=>{
    const p=(v,k)=>sign(v)*abs(v)**k,c=p(cos(t),.62)
    return [x+2.85*c*p(sin(a),.8)*e,cy+h*p(sin(t),.7),z+w*c*p(cos(a),.62)]
  },{h:.01,k:.01})
  b.add(F.OWN,body(1,.92,.95,y))
  b.add(F.WHITE,sheet(steps(0,TAU,n),[0,1],(a,v)=>{const p=(q,k)=>sign(q)*abs(q)**k;return [x+2.89*p(sin(a),.8),y-.12+v*.16,z+.985*p(cos(a),.62)]}))
  b.add(F.OWN,pod([x-1.5,y+1.0,z],[1.25,.72,1.05],.55,fine?14:8,fine?8:5))
  b.add(F.OWN,cube(x,y-.95,z,4.2,.16,.12),cube(x-2.7,y-.75,z,.3,.5,.06))
  if(fine){
    for(const s of both){
      b.take(windowOf(.34,.2,{frame:F.RUBBER,edge:.04,r:.07,visor:false}),onWall(s>0?'+z':'-z',x-1.45,y+1.08,z+s*.51))
      for(let i=0;i<3;i++)b.take(windowOf(.4,.18,{frame:F.RUBBER,edge:.04,r:.08,visor:false}),mesh=>mesh.turned(0,-.55).turned(1,s>0?0:PI).moved(x-.2+i*.75,y+.5,z+s*.82))
      // Grab lines in loops, and a hatch with its handle.
      for(let i=0;i<7;i++){const a=x-2.1+i*.6;b.add(F.ROPE,rod([a,y-.12,z+s*.99],[a+.3,y-.36,z+s*.97],.012,4),rod([a+.3,y-.36,z+s*.97],[a+.6,y-.12,z+s*.99],.012,4))}
      for(const dx of [-1.1,1.6])b.add(F.WHITE,cube(x+dx,y+.28,z+s*.93,.5,.1,.02))
    }
    b.add(F.WINDOW,cube(x-.86,y+1.12,z,.03,.22,.62)).add(F.STEEL,torus([x+1.1,y+.93,z],.2,.02,'y',12,4),rod([x-2.3,y+.66,z],[x-2.3,y+1.5,z],.014,4))
    b.add(F.BRASS,torus([x-2.9,y-.72,z],.24,.03,'x',12,4)).add(F.BLACK,letterSide('B1',x+.6,y+.05,z))
  }
  // Davits: two arms that swing out, their cradle, falls and winch.
  for(const dx of [-1.95,1.95]){
    const at=[[5.75,8.98],[5.8,10.4],[6.0,11.55],[6.45,12.0],[6.95,11.95]]
    for(let i=1;i<at.length;i++){const [p,q]=[at[i-1],at[i]];b.add(F.WHITE,box2([x+dx,p[1],p[0]],[x+dx,q[1],q[0]],.24,.16))}
    b.add(F.STEEL,rod([x+dx,11.86,6.9],[x+dx,10.8,6.88],.016,fine?5:3))
    if(!fine)continue
    b.add(F.DARK_STEEL,can([x+dx,11.86,6.9],.16,.12,14,'x'),cube(x+dx,10.82,6.88,.12,.22,.14)).add(F.WHITE,cube(x+dx,9.06,6.35,.3,.12,1.35),box2([x+dx,9.1,6.9],[x+dx,9.35,7.35],.2,.1))
    b.add(F.STEEL,rod([x+dx,11.98,6.3],[x+dx,9.3,5.72],.012,4))
  }
  if(fine)b.add(F.WHITE,rod([x-1.95,11.9,6.3],[x+1.95,11.9,6.3],.05,8)).add(F.GREEN,can([x,9.35,5.75],.2,.6,12,'x'),cube(x+.5,9.3,5.75,.4,.5,.4))
  return b
}
const letterSide=(t,x,y,z)=>letters(t,.26,{fine:false,lift:.01}).moved(x,y-.38,z+.97)
// A square bar between two points in a plane of constant x, or any other one.
export function box2(a,c,w,h){
  const d=unit(c[0]-a[0],c[1]-a[1],c[2]-a[2]),up=abs(d[0])>.7?[0,0,1]:[1,0,0],m=new Mesh()
  const v=unit(d[1]*up[2]-d[2]*up[1],d[2]*up[0]-d[0]*up[2],d[0]*up[1]-d[1]*up[0]),u=[v[1]*d[2]-v[2]*d[1],v[2]*d[0]-v[0]*d[2],v[0]*d[1]-v[1]*d[0]]
  const at=(p,s,t,n)=>vertex(p.map((q,k)=>q+u[k]*s*w/2+v[k]*t*h/2),n)
  for(const s of both){
    const nu=u.map(q=>q*s),nv=v.map(q=>q*s)
    m.quad(at(a,s,-1,nu),at(c,s,-1,nu),at(c,s,1,nu),at(a,s,1,nu))
    m.quad(at(a,-1,s,nv),at(c,-1,s,nv),at(c,1,s,nv),at(a,1,s,nv))
  }
  return m
}
export {max}
