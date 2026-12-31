// What stands in the entrance hall: the reception, letter boxes, the board with
// the names, a chandelier, panelled walls and the inlay of the floor. Metres in
// the frame of each piece: it stands on y=0, its front looks along +z.
import {F,TAU,kit,slab,face,rimOf,rod,hose,panel,corners} from './lobby-kit.mjs'
import {Mesh,vertex} from '../../src/game/automotive-mesh.js'

// A box with the texture coordinates of the plain one, for the normal versions.
export function plainBox(w,h,d,x=0,y=0,z=0){
  const mesh=new Mesh(),at=(a,b,c)=>[x+a*w/2,y+b*h/2,z+c*d/2]
  const quad=(p,n,uv)=>mesh.quad(...p.map((v,i)=>vertex(at(...v),n,...uv[i])))
  const flat=[[0,0],[1,0],[1,1],[0,1]]
  quad([[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[0,0,1],flat)
  quad([[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]],[0,0,-1],flat)
  quad([[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[1,0,0],flat)
  quad([[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[-1,0,0],flat)
  quad([[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[0,1,0],flat)
  quad([[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],[0,-1,0],flat)
  return mesh
}

// The reception: 2.9 m of stone and reeded wood with a brass rail for the feet.
// Visitors stand at +z, two people work behind.
export const deskBox={p:[0,.565,.14],s:[2.96,1.13,.9]}
export function desk(rich){
  const parts=[slab(F.OWN,2.9,.045,.38,0,1.105,.42,.014),slab(F.OWN,.12,1.08,.84,-1.36,.54,.06,.01),slab(F.OWN,.12,1.08,.84,1.36,.54,.06,.01),
    slab(F.WOOD,2.6,.95,.05,0,.6,.47,.004),slab(F.WOOD,2.6,.035,.72,0,.74,.04,.006),slab(F.GAP,2.6,.1,.06,0,.05,.42,.004),slab(F.OWN,1.56,.36,.03,0,.66,.545,.006)]
  if(!rich)return parts
  // Reeds of wood to both sides of the name.
  for(let i=0;i<46;i++){
    const x=-1.275+i*.0567
    if(Math.abs(x)<.8)for(const [y0,y1] of [[.13,.475],[.845,1.07]])parts.push(rod(F.WOOD,[x,y0,.498],[x,y1,.498],.0235,10))
    else parts.push(rod(F.WOOD,[x,.13,.498],[x,1.07,.498],.0235,10))
  }
  for(const y of [.115,1.072])parts.push(slab(F.BRASS,2.6,.016,.07,0,y,.5,.004))
  parts.push(rimOf(F.BRASS,1.56,.36,.012,0,.66,.555,.566,.003))
  for(const s of [-1,1]){
    for(const y of [.18,.21,.93,.96])parts.push(slab(F.BRASS,.126,.008,.846,s*1.36,y,.06,.002))
    parts.push(slab(F.BRASS,.005,.98,.1,s*1.3,.6,.52,.002))
  }
  // The rail on five brackets, an underlight, the edge of the worktop.
  parts.push(hose(F.BRASS,[[-1.32,.2,.64],[1.32,.2,.64]],.022,14))
  for(const x of [-1.2,-.6,0,.6,1.2])parts.push(hose(F.BRASS,[[x,.13,.5],[x,.15,.58],[x,.2,.64]],.011,8),...kit.place([[F.BRASS,kit.disc(.026,0,.008,16)]],{at:[x,.13,.497]}))
  for(const s of [-1,1])parts.push([F.BRASS,kit.spin([[0,-.034],[.022,-.026],[.033,0],[.022,.026],[0,.034]],14).moved(s*1.34,.2,.64)])
  parts.push(slab(F.LAMP,2.56,.012,.016,0,1.07,.545,.003),slab(F.BRASS,2.92,.008,.392,0,1.08,.42,.002))
  // Behind: pedestals with drawers, a cable tray, sockets, a bell and a book on top.
  for(const s of [-1,1]){
    parts.push(slab(F.WOOD,.42,.7,.56,s*1.04,.38,.04,.006))
    for(let i=0;i<3;i++)parts.push(...kit.place([face(F.WOOD,.39,.205,0,0,0,.016,.004),slab(F.BRASS,.13,.012,.012,0,.03,.034,.003),
      rod(F.BRASS,[-.055,.03,.014],[-.055,.03,.036],.004,6),rod(F.BRASS,[.055,.03,.014],[.055,.03,.036],.004,6)],{at:[s*1.04,.14+i*.225,-.24],out:[0,0,-1]}))
  }
  parts.push(slab(F.DARK_STEEL,1.5,.06,.1,0,.66,.38,.006),...kit.place([[F.PLASTIC,kit.disc(.032,0,.004,18)],[F.GAP,kit.disc(.022,.003,.0045,14)]],{at:[0,.758,.3],out:[0,1,0]}))
  parts.push([F.BRASS,kit.spin([[.05,1.128],[.05,1.136],[.044,1.142],[.043,1.15],[.036,1.168],[.018,1.18],[.004,1.182],[.004,1.192],[0,1.194]],22).moved(.86,0,.44)])
  parts.push(slab(F.WHITE,.3,.018,.21,.42,1.138,.43,.003),slab(F.LEATHER,.32,.006,.23,.42,1.13,.43,.002),slab(F.GREY,.004,.02,.21,.42,1.138,.43,.001),
    rod(F.GLOSS_BLACK,[.5,1.153,.36],[.62,1.153,.46],.0045,8))
  return parts
}
// Six by eight letter boxes in a frame, with names and locks.
export const lettersBox={p:[0,1.4,.09],s:[1.25,1.06,.18]}
export function letters(){
  const cols=6,rows=8,w=.196,h=.12,parts=[slab(F.OWN,1.25,1.06,.13,0,1.4,.065,.006),rimOf(F.OWN,1.25,1.06,.026,0,1.4,.13,.156,.005)]
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=(i-(cols-1)/2)*w,y=1.4+(j-(rows-1)/2)*h
    parts.push(face(F.OWN,w-.008,h-.008,x,y,.13,.144,.003),slab(F.GAP,w-.06,.008,.002,x,y+.03,.144,.0005),slab(F.OWN,w-.05,.022,.006,x,y+.036,.147,.0025),
      face(F.WHITE,.066,.018,x-.026,y-.012,.144,.1455,.0004),slab(F.GREY,.044,.0032,.0006,x-.028,y-.012,.1458,.0002),
      ...kit.place([[F.CHROME,kit.disc(.0085,0,.0045,10)]],{at:[x+.062,y-.014,.144]}),slab(F.GAP,.0016,.008,.001,x+.062,y-.014,.1488,.0002),
      ...kit.place([[F.OWN,kit.disc(.006,0,.012,8)]],{at:[x+.062,y-.036,.144]}))
  }
  // A shelf for the parcels and what was left on it.
  parts.push(slab(F.WOOD,1.29,.03,.24,0,.85,.12,.006),slab(F.CREAM,.24,.012,.16,-.3,.872,.14,.002),slab(F.WHITE,.22,.006,.11,-.27,.881,.13,.001),slab(F.WOOD,.26,.13,.18,.33,.93,.12,.004),slab(F.CREAM,.262,.02,.05,.33,.94,.12,.001))
  return parts
}
// The names of the tenants behind glass, lit from above.
export const boardBox={p:[0,1.55,.03],s:[.95,1.2,.06]}
export function board(){
  const parts=[slab(F.OWN,.95,1.2,.024,0,1.55,.012,.003),rimOf(F.BRASS,.97,1.22,.034,0,1.55,.02,.062,.007),rimOf(F.BRASS,.89,1.14,.01,0,1.55,.02,.034,.003)]
  const wild=k=>{const s=Math.sin(k*91.7+3.1)*43758.5;return s-Math.floor(s)}
  for(let c=0;c<2;c++)for(let r=0;r<13;r++){
    if(wild(c*31+r)<.12)continue
    const x=-.38+c*.4,y=1.88-r*.066,n=1+Math.floor(wild(c*7+r*3)*2)
    parts.push(slab(F.CREAM,.028,.016,.004,x+.012,y,.026,.0008))
    let from=x+.06
    for(let i=0;i<=n;i++){const l=.05+.07*wild(c*17+r*5+i*2);parts.push(slab(F.CREAM,l,.015,.004,from+l/2,y,.026,.0008));from+=l+.014}
  }
  for(const y of [2.1,1.0])parts.push(...kit.hinge({h:.06,r:.006,leaf:.014,finish:F.BRASS,at:[-.478,y,.05]}))
  parts.push(...kit.place([[F.BRASS,kit.disc(.011,0,.006,14)]],{at:[.462,1.55,.06]}),slab(F.CLEAR,.88,1.13,.003,0,1.55,.05,.001))
  parts.push(slab(F.BRASS,.7,.035,.05,0,2.24,.12,.01),slab(F.LAMP,.64,.008,.026,0,2.222,.122,.002))
  for(const s of [-1,1])parts.push(hose(F.BRASS,[[s*.2,2.15,.05],[s*.2,2.24,.06],[s*.2,2.245,.11]],.007,7))
  return parts
}
// Two brass rings with opal globes on chains. Hangs from the origin.
export const lampBox={p:[0,-.5,0],s:[1.5,1,1.5]}
export function lamp(rich){
  const n=rich?14:6,parts=[],ring=(r,y,t)=>[F.BRASS,kit.tubeMesh(kit.arc(r,0,TAU,rich?48:16).slice(0,-1).map(([a,b])=>[a,y,b]),t,{n:rich?8:4,closed:true,flat:1.6})]
  parts.push([F.BRASS,kit.spin([[0,-.05],[.03,-.045],[.075,-.02],[.08,0]],rich?22:8)],rod(F.BRASS,[0,-.04,0],[0,-.62,0],.011,rich?10:5),ring(.7,-.74,.014),ring(.42,-.6,.011))
  parts.push([F.BRASS,kit.spin([[0,-.7],[.012,-.69],[.03,-.655],[.045,-.62],[.03,-.585],[.012,-.56],[.011,-.55]],rich?20:8)])
  for(const [r,y,m] of [[.7,-.74,rich?12:6],[.42,-.6,rich?6:4]])for(let i=0;i<m;i++){
    const a=TAU*(i+.5)/m,x=r*Math.cos(a),z=r*Math.sin(a)
    parts.push([F.LAMP,kit.spin([[0,y+.02],[.03,y+.026],[.055,y+.055],[.06,y+.085],[.05,y+.118],[.028,y+.14],[0,y+.146]],n).moved(x,0,z)])
    if(rich)parts.push([F.BRASS,kit.spin([[0,y-.045],[.007,y-.04],[.014,y-.02],[.03,y-.012],[.036,y+.012],[.03,y+.028],[.012,y+.03]],12).moved(x,0,z)])
  }
  for(let i=0;i<(rich?6:3);i++){
    const a=TAU*i/(rich?6:3),c=Math.cos(a),s=Math.sin(a)
    parts.push(rich?hose(F.BRASS,[[.02*c,-.62,.02*s],[.2*c,-.7,.2*s],[.42*c,-.6,.42*s],[.56*c,-.66,.56*s],[.7*c,-.74,.7*s]],.0075,7):rod(F.BRASS,[0,-.62,0],[.7*c,-.74,.7*s],.008,4))
    if(rich)parts.push(...kit.chain({from:[.42*c,-.6,.42*s],to:[.02*c,-.12,.02*s],drop:0,r:.0026,finish:F.BRASS}))
  }
  return parts
}
// A field of the panelled wall, 1.3 m wide: marble in brass, wood below.
export const wallBox={p:[0,1.35,.0125],s:[1.3,2.7,.025]}
export function wall(rich){
  const w=1.3
  if(!rich)return [slab(F.WOOD,w,2.7,.016,0,1.35,.008,.001),slab(F.OWN,w-.24,1.4,.02,0,1.77,.01,.001)]
  const parts=[slab(F.WOOD,w,2.7,.01,0,1.35,.005,.0005),slab(F.WOOD,w,.17,.026,0,.085,.013,.005),slab(F.BRASS,w,.008,.029,0,.176,.0145,.002)]
  for(const s of [-1,1])parts.push(slab(F.WOOD,.055,2.5,.022,s*(w/2-.0275),1.42,.011,.004))
  parts.push(slab(F.WOOD,w,.07,.026,0,.93,.013,.006),slab(F.BRASS,w,.006,.03,0,.972,.015,.002),slab(F.WOOD,w,.1,.026,0,2.62,.013,.006),slab(F.WOOD,w,.03,.04,0,2.685,.02,.008))
  for(const x of [-.295,.295])parts.push(...panel(F.WOOD,.53,.62,x,.55,.01,{m:.05,d:.014}))
  parts.push(face(F.OWN,w-.2,1.5,0,1.775,.01,.017,.003),rimOf(F.BRASS,w-.17,1.53,.014,0,1.775,.01,.023,.004),slab(F.BRASS,.006,1.5,.002,0,1.775,.018,.0005))
  return parts
}
// A compass rose of stone and brass, three metres across, flush with the floor.
export const roseBox={p:[0,.006,0],s:[3,.012,3]}
export function rose(rich){
  const n=rich?72:28,parts=[],up=(f,mesh,y)=>{const [m]=kit.place([[f,mesh]],{at:[0,y,0],out:[0,1,0]});parts.push(m)}
  const ring=(f,a,b,y)=>up(f,kit.plate(kit.circle(a,n),{z0:0,z1:y,holes:[kit.circle(b,n)],bevel:0}),0)
  ring(F.OWN,1.5,1.36,.006);ring(F.BRASS,1.36,1.335,.0072);ring(F.SLATE,1.335,1.12,.006);ring(F.BRASS,1.12,1.1,.0072);ring(F.CERAMIC,1.1,.42,.0058);ring(F.BRASS,.42,.4,.0074)
  up(F.SLATE,kit.plate(kit.circle(.4,n),{z0:0,z1:.006}),0)
  const star=(f,g,count,from,out,inn,y)=>{for(let i=0;i<count;i++){
    const a=from+TAU*i/count,b=TAU/count/2,tip=[out*Math.cos(a),out*Math.sin(a)]
    for(const [s,q] of [[1,f],[-1,g]]){
      const side=[inn*Math.cos(a+s*b),inn*Math.sin(a+s*b)]
      up(q,kit.plate(s>0?[[0,0],tip,side]:[[0,0],side,tip],{z0:0,z1:y}),0)
    }
  }}
  star(F.TERRACOTTA,F.OWN,8,Math.PI/8,.92,.3,.0066);star(F.SLATE,F.BRASS,4,Math.PI/4,1.06,.26,.0074);star(F.OWN,F.SLATE,4,0,1.3,.22,.0082)
  if(rich)for(let i=0;i<48;i++){const a=TAU*i/48;up(i%2?F.BRASS:F.CERAMIC,kit.plate(kit.rect(.035,.11,0,0,0,1.228).map(([x,y])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]),{z0:0,z1:.0075}),0)}
  up(F.BRASS,kit.plate(kit.circle(.07,24),{z0:0,z1:.009,bevel:.002}),0)
  return parts
}
// Ribbed mat in a brass frame behind the street door.
export const matBox={p:[0,.012,0],s:[1.98,.024,1.58]}
export function mat(rich){
  const parts=[slab(F.CARPET,1.9,.016,1.5,0,.008,0,.003)]
  if(!rich)return parts
  for(const s of [-1,1])parts.push(slab(F.BRASS,1.98,.02,.035,0,.01,s*.77,.004),slab(F.BRASS,.035,.02,1.58,s*.97,.01,0,.004))
  for(let i=0;i<37;i++)parts.push(slab(i%4?F.CARPET:F.ALUMINIUM,1.88,.012,i%4?.03:.008,0,.0165,-.72+i*.04,.003))
  return parts
}
// Two posts with a cord between them, to keep the way to the lifts in order.
export const ropeBox={p:[0,.5,0],s:[1.5,1,.34]}
export function rope(rich){
  const n=rich?26:8,parts=[]
  for(const s of [-1,1])parts.push([F.BRASS,kit.spin([[.165,0],[.165,.012],[.15,.024],[.06,.045],[.027,.07],[.024,.1],[.024,.88],[.034,.89],[.034,.905],[.024,.915],[.024,.935],[.04,.95],[.047,.975],[.036,.995],[0,1.005]],n).moved(s*.58,0,0)])
  const path=kit.sag([-.55,.87,0],[.55,.87,0],.2,rich?24:6)
  parts.push([F.RED,kit.tubeMesh(path,.02,{n:rich?12:5})])
  if(rich)for(const s of [-1,1])parts.push([F.BRASS,kit.tubeMesh([[s*.545,.868,0],[s*.5,.835,0]],.026,{n:12})],hose(F.BRASS,[[s*.58,.9,.0],[s*.565,.895,0],[s*.55,.88,0]],.008,8))
  return parts
}
export {corners}
