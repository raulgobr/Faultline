import {angleAt,reachAt,section,shapeOf,skin} from '../../src/game/airliner-shape.js'
import {F,Mesh,PI,R,SIDES,TAU,TYPES,abs,bead,beam,blade,bolt,box,cos,curved,dense,face,flankOf,hide,hullOf,hypot,max,min,model,paint,painted,patch,pod,rect,rim,rod,rounded,sin,slab,steps,surface,trace,turnedZ,vertex} from './airliners-kit.mjs'

// The hulls of the airliners, one piece between two cuts at a time. Windows, seams,
// door outlines and paint are drawn by the material, see src/render/materials/airliner.js:
// here is what stands out from the skin or lies deeper.

// ---- the skin ----
// Rows get closer towards the tip. `u` is the metres along the skin from the widest line.
export function rowsOf(type,from,to,fine){
  const {long}=TYPES[type],s=shapeOf(type),end=-long/2+s.nose[0],zs=new Set([from,to]),step=fine?long/38:long/6
  const n=fine?26:7
  for(let i=1;i<=n;i++){const z=-long/2+s.nose[0]*(i/n)**1.75;if(z>from&&z<to)zs.add(z)}
  for(let z=end+step;z<s.tail[0];z+=step)if(z>from&&z<to)zs.add(z)
  const k=fine?20:6
  for(let i=0;i<=k;i++){const z=s.tail[0]+(long/2-s.tail[0])*i/k;if(z>from&&z<to)zs.add(z)}
  if(s.hump)for(const z of steps(s.hump[0],s.hump[1],fine?10:3))if(z>from&&z<to)zs.add(z)
  // No slivers beside a cut.
  const list=[...zs].sort((a,b)=>a-b)
  return list.filter((z,i)=>i===0||i===list.length-1||z-list[i-1]>step*.12&&list.at(-1)-z>step*.12||z<end)
}
export function skinSheet(type,zs,columns,lift=0){
  const S=hullOf(type),mesh=new Mesh(),rows=zs.map(z=>{
    const ring=[]
    // Both halves are measured from the widest line, upwards and downwards.
    for(let q=0;q<4;q++){
      const n=columns/4,a0=q*PI/2,up=q<2
      let u=0
      const part=[]
      for(let i=0;i<=n;i++){
        const a=a0+PI/2*i/n
        part.push([a,0])
      }
      const line=up?q===0?part:part.slice().reverse():q===2?part:part.slice().reverse()
      let last=null
      for(const c of line){const p=skin(type,c[0],z);if(last)u+=hypot(p[0]-last[0],p[1]-last[1]);last=p;c[1]=up?u:-u}
      ring.push(...(q<3?part.slice(0,-1):part))
    }
    return ring.map(([a,u])=>{const v=S.corner(a,z,lift);v[6]=R.HULL;v[7]=u;return v})
  })
  for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
    const [a,b,c,d]=[rows[i-1][j-1],rows[i][j-1],rows[i][j],rows[i-1][j]]
    if((i+j)%2)mesh.quad(a,b,c,d);else mesh.quad(b,c,d,a)
  }
  return mesh
}
const lid=(type,z,n,k=1)=>{const {yc}=section(type,z);return face(steps(0,TAU,16).slice(0,-1).map(a=>{const p=skin(type,a,z);return [p[0]*k,yc+(p[1]-yc)*k,z]}),[0,0,n])}

// ---- the windows of the crew ----
// Corners [angle from the top, share of the nose], three panes on each side.
const PANES={
  liner:[[[.05,.33],[.60,.365],[.53,.535],[.05,.51]],[[.67,.378],[1.09,.445],[.99,.60],[.60,.552]],[[1.155,.468],[1.36,.535],[1.27,.645],[1.06,.622]]],
  tall:[[[.06,.45],[.62,.475],[.52,.62],[.06,.60]],[[.69,.485],[1.06,.53],[.94,.66],[.59,.632]],[[1.12,.545],[1.3,.59],[1.19,.695],[1.005,.675]]],
  prop:[[[.06,.39],[.66,.42],[.57,.60],[.06,.565]],[[.73,.43],[1.13,.51],[1.03,.69],[.64,.62]],[[1.2,.535],[1.4,.63],[1.32,.75],[1.1,.71]]],
  sharp:[[[.06,.43],[.74,.465],[.62,.625],[.06,.59]],[[.82,.475],[1.14,.53],[1.02,.67],[.69,.64]],[[1.2,.55],[1.38,.6],[1.26,.70],[1.08,.68]]]
}
export function cockpit(type,fine,m=model()){
  const {long}=TYPES[type],s=shapeOf(type),[noseLong]=s.nose,z=t=>-long/2+noseLong*t,k=TYPES[type].r
  for(const side of SIDES){
    const S=surface((a,z)=>skin(type,PI/2-side*a,z),p=>[p[0],p[1]-section(type,p[2]).yc,0])
    const M=surface((u,z)=>skin(type,PI/2-side*u/k,z),p=>[p[0],p[1]-section(type,p[2]).yc,0])
    for(const [i,pane] of PANES[s.top].entries()){
      const w=pane.map(([a,t])=>[a,z(t)])
      m.put(F.WINDOW,curved(S,w,fine?8:3,fine?6:2,fine?.012:.02))
      if(!fine)continue
      const edge=dense(rounded(w.map(([a,z])=>[a*k,z]),.1,3),.16),c=edge.reduce((a,p)=>[a[0]+p[0]/edge.length,a[1]+p[1]/edge.length],[0,0])
      m.put(F.BLACK,bead(M,edge,.075,.02,{lift:.004}))
      const wide=edge.map(([u,z])=>{const l=hypot(u-c[0],z-c[1]);return [c[0]+(u-c[0])*(1+.075/l),c[1]+(z-c[1])*(1+.075/l)]})
      m.put(F.GREY,trace(M,wide,.075,{lift:.006}))
      wide.forEach(([u,z],j)=>{if(j%2)m.put(F.STEEL,bolt(M.at(u,z,.006),M.normal(u,z),.011,.004))})
      if(i===0){
        // The wiper rests along the foot of the pane.
        const q=edge.reduce((a,p)=>p[1]+p[0]*.1<a[1]+a[0]*.1?p:a),h=[[q[0]+.12,q[1]-.12],[q[0]+.36,q[1]+.1],[q[0]+.62,q[1]+.5]].map(([u,z])=>M.at(u,z,.055))
        m.put(F.BLACK,rod(h[0],h[1],.016,6),rod(h[1],h[2],.012,6),rod(M.at(q[0]+.12,q[1]-.12,-.01),M.at(q[0]+.12,q[1]-.12,.07),.035,8))
        m.put(F.RUBBER,beam(M.at(q[0]+.18,q[1]+.1,.032),M.at(q[0]+.98,q[1]+.34,.032),.018,.035))
      }
    }
  }
  return m
}

// ---- small things on the skin ----
function probes(type,m,from,to){
  const {long}=TYPES[type],s=shapeOf(type),z0=-long/2,k=s.nose[0],own=z=>z>from&&z<=to
  for(const side of SIDES){
    const S=flankOf(type,side),list=[[-.12,.33],[-.42,.36],[.12,.4]]
    for(const [u,t] of list)if(own(z0+k*t)){
      const z=z0+k*t,p=S.at(u,z,-.01),q=S.at(u,z,.14)
      m.put(F.STEEL,rod(p,[q[0],q[1],q[2]-.05],.017,6),rod([q[0],q[1],q[2]+.04],[q[0],q[1],q[2]-.3],.015,8,{r2:.008}))
      m.put(F.ALUMINIUM,patch(S,rect(u,z,.16,.24,.05),.004))
    }
    // The vane that feels the angle of the wind, ice detector, static ports.
    const z=z0+k*.58,port=z0+k*.9
    if(own(z))m.put(F.ALUMINIUM,patch(S,rect(-.2,z,.22,.22,.1,3),.005)).put(F.DARK_STEEL,beam(S.at(-.2,z-.03,.01),S.at(-.2,z+.17,.09),.012,.05))
    if(own(port))m.put(F.ALUMINIUM,patch(S,rect(-.55,port,.2,.4,.05),.005))
    if(own(port))for(const d of [-.12,0,.12])m.put(F.GAP,patch(S,rect(-.55,port+d,.035,.035,.016,2),.008))
    // A lamp that shows ice on the wing.
    const e=z0+k*1.35
    if(own(e))m.put(F.ALUMINIUM,rim(S,rect(.75,e,.26,.34,.12,3),rect(.75,e,.2,.27,.09,3),.002,.018)).put(F.CLEAR,patch(S,rect(.75,e,.2,.27,.09,3),.016)).put(F.REFLECTOR,patch(S,rect(.75,e,.19,.26,.09,3),.006))
  }
  if(from>z0)return
  // Strips lead lightning over the radome.
  const S=hullOf(type)
  for(let i=0;i<8;i++){const a=TAU*(i+.5)/8;m.put(F.ALUMINIUM,trace(S,steps(z0+k*.012,z0+k*.17,6).map(z=>[a,z]),.025,{closed:false,lift:.006}))}
}
// Sill, hinges, handle and step plate of a cabin door.
function door(type,m,[z,side,w,h]){
  const S=flankOf(type,side),{sill}=TYPES[type],u0=reachAt(type,sill),u1=reachAt(type,sill+h*.97),u=(u0+u1)/2
  m.put(F.STEEL,patch(S,rect(u0-.07,z,.1,w+.08,.02),.007),bead(S,[[u0-.015,z-w*.5],[u0-.015,z+w*.5]],.035,.018,{closed:false}))
  m.put(F.GAP,patch(S,rect(u0+(u1-u0)*.47,z+w*.22,.15,.32,.04),.006)).put(F.CHROME,bead(S,[[u0+(u1-u0)*.47,z+w*.22-.12],[u0+(u1-u0)*.47,z+w*.22+.12]],.05,.028,{closed:false,lift:.004}))
  for(const k of [.2,.8])m.put(F.ALUMINIUM,bead(S,[[u0+(u1-u0)*k-.12,z-w*.5-.03],[u0+(u1-u0)*k+.12,z-w*.5-.03]],.12,.03,{closed:false,lift:.002}))
  // A gutter keeps the rain off whoever stands there.
  m.put(F.ALUMINIUM,bead(S,[[u1+.13,z-w*.72],[u1+.16,z],[u1+.13,z+w*.72]],.03,.03,{closed:false}))
}
function hatch(type,m,z,w,h,y,side){
  const S=flankOf(type,side),u0=reachAt(type,y),u1=reachAt(type,y+h)
  for(const k of steps(-.42,.42,w>2?5:3))m.put(F.STEEL,bead(S,[[u1+.02,z+k*w-.1],[u1+.02,z+k*w+.1]],.08,.035,{closed:false,lift:.002}))
  for(const k of steps(-.38,.38,w>2?6:3))m.put(F.STEEL,bead(S,[[u0+.07,z+k*w],[u0+.17,z+k*w]],.035,.014,{closed:false,lift:.004}))
  m.put(F.GAP,patch(S,rect(u0+(u1-u0)*.3,z+w*.5+.32,.3,.3,.05),.006)).put(F.STEEL,bead(S,[[u0+(u1-u0)*.3-.08,z+w*.5+.32],[u0+(u1-u0)*.3+.08,z+w*.5+.32]],.045,.03,{closed:false,lift:.004}))
}
function aerials(type,m,from,to){
  const {long,r}=TYPES[type],S=hullOf(type),big=r>2.5
  const list=[[-.33,PI/2,.34],[-.2,PI/2,.3],[.09,PI/2,.32],[-.27,-PI/2,.3],[-.13,-PI/2,.34],[.16,-PI/2,.3]]
  for(const [k,a,h] of list){const z=k*long;if(z>from&&z<to)blade(S.at(a,z),S.normal(a,z),h,.42,.4,.02,F.WHITE,m)}
  // Drain masts and the outlet valve of the cabin air.
  for(const [k,a] of [[-.24,-PI/2+.3],[.2,-PI/2-.25]]){const z=k*long;if(z>from&&z<to)blade(S.at(a,z),S.normal(a,z),.2,.2,.7,.022,F.ALUMINIUM,m)}
  const valve=.19*long
  if(valve>from&&valve<to&&r>1.5){
    const T=flankOf(type,1),u=reachAt(type,section(type,0).yc-section(type,0).down*.72)
    m.put(F.GAP,patch(T,rect(u,valve,.28,.4,.05),.005))
    for(const d of [-.13,0,.13])m.put(F.STEEL,beam(T.at(u-.13,valve+d,.02),T.at(u+.13,valve+d,.02),.1,.012,false))
  }
  // The flat dome of the satellite aerial.
  const dome=big?-.02*long:.045*long
  if(r>1.5&&dome>from&&dome<to){
    const {yc,up}=section(type,dome)
    paint(m,R.PLAIN,0,pod([0,yc+up-.02,dome],[r*.55,.62,r*1.7],.42,24,8))
  }
}
// The outlet of the auxiliary turbine closes the hull.
function outlet(type,m,fine){
  const {long}=TYPES[type],[,y,r]=shapeOf(type).tail,z=long/2,n=fine?28:8
  m.put(F.STEEL,turnedZ([[z-.35,r*1.12],[z-.02,r*.98],[z+.05,r*.8],[z-.3,r*.72]],n).moved(0,y,0)).put(F.BLACK,turnedZ([[z-.3,r*.74],[z-.3,0]],n).moved(0,y,0).reversed())
  if(!fine)return
  const S=flankOf(type,1),u=section(type,z-1.6).up*.4
  for(let i=0;i<6;i++)m.put(F.GAP,patch(S,rect(u+i*.05,z-long*.045,.022,.36),.008))
}
// ---- what is built around the hull ----
// The fairing between wings and hull, or the pods of the high-winged type.
export function fairing(type,m,fine,from=-99,to=99){
  const t=TYPES[type],s=shapeOf(type),{r}=t,n=fine?44:16,k=fine?14:5,{down}=s,low=s.yc-down
  const inside=z=>z>from&&z<=to
  if(t.propellers){
    if(inside(0)){
      for(const side of SIDES)paint(m,R.BELLY,0,pod([side*1.42,low+.42,-.15],[1.35,1,5.6],.5,n,k))
      paint(m,R.PLAIN,0,pod([0,3.86,-.35],[2.3,.86,5.8],.5,n,k))
    }
    return m
  }
  const [,root,chord]=s.wing[1],z=root+chord*.52,long=chord*1.75,tall=r*.78,y=low+tall*.5-r*.1
  if(!inside(z))return m
  paint(m,R.BELLY,0,pod([0,y,z],[r*2.09,tall,long],.62,n,k))
  if(!fine)return m
  const S=surface((x,q)=>[x,y-tall*.5*1.002,q],()=>[0,-1,0])
  for(const side of SIDES){
    // Scoops for the coolers and their outlets.
    m.put(F.GAP,patch(S,[[side*r*.3,z-long*.36],[side*r*.34,z-long*.34],[side*r*.4,z-long*.28],[side*r*.2,z-long*.28],[side*r*.26,z-long*.34]],.008))
    for(let i=0;i<8;i++)m.put(F.DARK_STEEL,beam([side*r*.2,y-tall*.5-.008,z-long*.12+i*.075],[side*r*.48,y-tall*.5-.008,z-long*.12+i*.075],.05,.014,false))
    m.put(F.GAP,trace(S,rect(side*r*.36,z+long*.03,r*.55,long*.13,.08),.014,{lift:.006}))
  }
  m.put(F.STEEL,rod([0,y-tall*.5+.02,z+long*.2],[0,y-tall*.5-.24,z+long*.2+.22],.03,8)).put(F.RED_LENS,turnedZ([[0,.09],[.05,.08],[.1,.045],[.12,0]],16).turned(0,PI/2).moved(0,y-tall*.5,z+long*.12))
  return m
}
function noseBay(type,m,fine){
  const {gear,r}=TYPES[type],k=gear.tyre[0]/.38,z=gear.nose,S=surface((x,q)=>skin(type,-PI/2+x/(section(type,q).w||1),q),()=>[0,-1,0])
  m.put(F.BLACK,patch(S,dense(rect(0,z-.55*k,.86*k,2.5*k,.05),.5),.008))
  if(fine)m.put(F.ALUMINIUM,trace(S,dense(rect(0,z-.55*k,.92*k,2.56*k,.05),.5),.035,{lift:.01}))
}
// One piece of the hull between two places. `fine` is the close-up.
export function hullPiece(type,name,{fine=true,columns=fine?72:20}={}){
  const t=TYPES[type],{long}=t,cuts=shapeOf(type).cuts,all=[-long/2,...cuts,long/2],i=['nose','front','middle','rear','tail'].indexOf(name),from=all[i],to=all[i+1]
  const m=model(),zs=rowsOf(type,i?from:-long/2+.004,to,fine)
  m.put(F.OWN,skinSheet(type,zs,columns))
  if(!i){m.put(F.OWN,painted(lid(type,zs[0],-1),R.HULL));cockpit(type,fine,m);noseBay(type,m,fine)}
  if(i===4)outlet(type,m,fine)
  fairing(type,m,fine,from,to)
  if(!fine)return m
  if(i<2)probes(type,m,from,to)
  aerials(type,m,from,to)
  for(const d of t.doors)if(d[0]>from&&d[0]<=to)door(type,m,d)
  for(const [z,w,h] of t.holds)if(z>from&&z<=to)hatch(type,m,z,w,h,t.hold,1)
  if(t.bay&&t.bay[0]>from&&t.bay[0]<=to)hatch(type,m,t.bay[0],t.bay[1],t.bay[2],t.sill,-1)
  return m
}
