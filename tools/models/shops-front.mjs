import {tubeMesh} from './kit-core.mjs'
import {F,INK,Kit,M0,M1,SPECIAL,TOP,X0,X1,bead,bx,crate,edged,fielded,framed,quad,run,special,turned} from './shops-tools.mjs'

// Three shop fronts for the opening between two columns. The first mullion
// stands behind the steel rib of the tower, the door is always beside it, so
// all kinds of goods fit behind all kinds of fronts.
const SILL=.46,HEAD=2.58
const glass=(x0,x1,y0,y1,z)=>special(quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],[0,0,1]),SPECIAL.PANE,0)

// The reveals of the wall, painted like the front.
const reveals=(kit,z0=-.34)=>kit.add(F.TINT,
  quad([X0,0,0],[X0,0,z0],[X0,TOP,z0],[X0,TOP,0],[1,0,0]),quad([X1,0,z0],[X1,0,0],[X1,TOP,0],[X1,TOP,z0],[-1,0,0]),
  quad([X0,TOP,z0],[X1,TOP,z0],[X1,TOP,0],[X0,TOP,0],[0,-1,0]))

// Pull handle with two feet, a tube of brass or steel.
function pull(kit,x,y0,y1,z,finish=F.BRASS,r=.013){
  const out=z+.06
  kit.add(finish,tubeMesh([[x,y0,z],[x,y0,out],[x,y1,out],[x,y1,z]].flatMap((p,i,a)=>i===1||i===2?[
    [0,1,2].map(k=>p[k]+(a[i-1][k]-p[k])*.35),[0,1,2].map(k=>p[k]+(a[i+1][k]-p[k])*.04)]:[p]),r,{n:7}),
    turned(x,0,[[.024,0],[.024,.008]],8).turned(0,Math.PI/2).moved(0,y0,z),turned(x,0,[[.024,0],[.024,.008]],8).turned(0,Math.PI/2).moved(0,y1,z))
}
// Overhead closer: the box on the leaf and its folding arm.
function closer(kit,x,y,z){
  kit.add(F.ALUMINIUM,bx(x-.13,x+.13,y-.03,y+.03,z,z+.045,.008),bx(x+.02,x+.05,y+.03,y+.045,z+.01,z+.035,.004))
  kit.add(F.STEEL,tubeMesh([[x+.035,y+.045,z+.022],[x+.22,y+.05,z+.13],[x-.02,y+.05,z+.02]],.007,{n:5}))
}
function letterPlate(kit,x,y,z,w=.26,finish=F.BRASS){
  kit.add(finish,framed(x-w/2,x+w/2,y-.036,y+.036,[[0,z],[0,z+.006],[.008,z+.009],[.014,z+.009],[.014,z+.004]],false),
    bx(x-w/2+.014,x+w/2-.014,y-.021,y+.021,z+.002,z+.008,.002))
  kit.add(F.GAP,crate(x-w/2+.012,x+w/2-.012,y-.024,y-.0205,z,z+.005,'f'))
}
const hinges=(kit,x,z,heights,finish=F.BRASS)=>{
  for(const y of heights)kit.add(finish,turned(x,z,edged([[0,y-.05],[.009,y-.05],[.009,y+.05],[0,y+.05]]),7),bx(x-.022,x+.022,y-.045,y+.045,z-.012,z-.006,.001))
}
// A door leaf with stiles, rails, a glazed light and a panel below. The front
// face lies at z, the leaf reaches 45 mm back.
function leaf(kit,x0,x1,z,{panel=true,wood=F.TINT,kick=F.BRASS,rail=.92,y0=.035,y1=HEAD-.02}={}){
  const s=.1,back=z-.045,mid=panel?rail:.3
  kit.add(wood,bx(x0,x0+s,y0,y1,back,z,.007),bx(x1-s,x1,y0,y1,back,z,.007),bx(x0+s,x1-s,y1-.11,y1,back,z,.005),
    bx(x0+s,x1-s,mid,mid+.13,back,z,.005),bx(x0+s,x1-s,y0,.25,back,z,.005))
  if(panel)kit.add(wood,fielded(x0+s,x1-s,.25,mid,z-.006))
  kit.add(wood,bead(x0+s,x1-s,mid+.13,y1-.11,z-.004))
  kit.add(kick,bx(x0+.02,x1-.02,y0+.015,.22,z,z+.003,.001))
  kit.parts.push([F.OWN,glass(x0+s,x1-s,mid+.13,y1-.11,z-.025)])
}
// Threshold with a brass strip, and the mat in front of it.
function threshold(kit,x0,x1,z=.1,mat=F.RUBBER){
  kit.add(F.STONE,run(x0,x1,[[-.3,0],[-.3,.032],[z-.05,.032],[z,.022],[z,0]]))
  kit.add(F.BRASS,bx(x0+.02,x1-.02,.032,.036,-.09,-.05,.001))
  kit.add(mat,framed(x0+.1,x1-.1,.0,.52,[[0,0],[0,.012],[.03,.016]]).map(v=>{
    [v[1],v[2],v[4],v[5]]=[v[2],.7-v[1],v[5],-v[4]]}))
}
// Small lights over the transom, some of them of coloured glass.
function transom(kit,x0,x1,n,z){
  const w=(x1-x0)/n
  for(let i=0;i<n;i++){
    kit.add(F.TINT,bead(x0+i*w+(i?.012:0),x0+(i+1)*w-(i<n-1?.012:0),HEAD+.09,3.07,z))
    if(i)kit.add(F.TINT,bx(x0+i*w-.013,x0+i*w+.013,HEAD+.09,3.07,z-.03,z+.004,.004))
  }
  kit.parts.push([F.OWN,glass(x0,x1,HEAD+.09,3.07,z-.02)])
}
// Fluted timber pilaster with plinth, capital and a scrolled bracket.
function pilaster(kit,x0,x1,z=.045){
  const m=(x0+x1)/2,w=x1-x0
  kit.add(F.TINT,bx(x0,x1,.3,2.86,-.12,z,.006),bx(x0-.012,x1+.012,0,.3,-.12,z+.022,.01),bx(x0-.006,x1+.006,.3,.325,-.12,z+.014,.006),
    bx(x0-.01,x1+.01,2.86,2.89,-.12,z+.014,.005),bx(x0,x1,2.89,3.02,-.12,z+.004,.005),bx(x0-.018,x1+.018,3.02,3.06,-.12,z+.03,.008),bx(x0-.026,x1+.026,3.06,3.1,-.12,z+.045,.008))
  for(const s of [-1,0,1])kit.add(F.TINT,framed(m+s*w*.26-w*.09,m+s*w*.26+w*.09,.42,2.74,[[0,z+.0005],[w*.05,z-.009]]))
  // The bracket that carries the fascia, an S in profile.
  kit.add(F.TINT,run(x0+.02,x1-.02,[[-.05,3.1],[z+.02,3.1],[z+.05,3.13],[z+.055,3.18],[z+.09,3.23],[z+.15,3.27],[z+.15,3.32],[-.05,3.32]]))
}

// Painted timber: panelled stall riser, big panes, coloured lights above.
export function traditional(){
  const kit=new Kit(),z=-.02,pil=.15
  reveals(kit)
  pilaster(kit,X0,X0+pil);pilaster(kit,X1-pil,X1)
  for(const [a,b,panels] of [[X0+pil,M0-.05,2],[M1+.05,X1-pil,2]]){
    // Riser with panels, a sill that throws the rain off.
    kit.add(F.TINT,bx(a,b,0,.09,-.12,z+.03,.006),bx(a,b,SILL-.06,SILL,-.12,z,.004),bx(a,a+.05,.09,SILL-.06,-.12,z,.004),bx(b-.05,b,.09,SILL-.06,-.12,z,.004))
    const w=(b-a-.1)/panels
    for(let i=0;i<panels;i++){
      kit.add(F.TINT,fielded(a+.05+i*w+(i?.02:0),a+.05+(i+1)*w-(i<panels-1?.02:0),.09,SILL-.06,z-.004))
      if(i)kit.add(F.TINT,bx(a+.05+i*w-.02,a+.05+i*w+.02,.09,SILL-.06,-.1,z,.004))
    }
    kit.add(F.TINT,run(a-.01,b+.01,[[-.14,SILL],[-.14,SILL+.05],[z+.02,SILL+.045],[z+.07,SILL+.032],[z+.075,SILL+.012],[z+.055,SILL],[z+.045,SILL-.014],[z+.02,SILL-.014]]))
    kit.add(F.TINT,bx(a,b,HEAD,HEAD+.09,-.11,z+.012,.008),bx(a,a+.045,SILL+.04,3.08,-.11,z,.006),bx(b-.045,b,SILL+.04,3.08,-.11,z,.006))
    kit.add(F.TINT,bead(a+.045,b-.045,SILL+.045,HEAD,z-.004))
    kit.parts.push([F.OWN,glass(a+.045,b-.045,SILL+.045,HEAD,z-.03)])
    transom(kit,a+.045,b-.045,3,z-.004)
  }
  kit.add(F.TINT,bx(M0-.05,M0+.05,0,3.08,-.14,z+.022,.008),bx(M1-.05,M1+.05,0,3.08,-.14,z+.022,.008),
    bx(M0+.05,M1-.05,HEAD,HEAD+.09,-.13,z+.012,.008),bx(X0+pil,X1-pil,3.07,TOP,-.12,z+.02,.008))
  transom(kit,M0+.05,M1-.05,2,z-.004)
  leaf(kit,M0+.055,M1-.055,-.05)
  hinges(kit,M1-.05,-.04,[.35,1.35,2.3])
  letterPlate(kit,(M0+M1)/2,.985,-.05)
  pull(kit,M0+.105,1.1,1.42,-.05)
  closer(kit,.62,HEAD-.07,-.16)
  threshold(kit,M0+.02,M1-.02)
  stickers(kit,M0+.17,M1-.17,-.068)
  return kit.parts
}

// Paper and film on the glass of a door: hours, cards, a round seal.
function stickers(kit,x0,x1,z){
  const poster=(x,y,w,h,n)=>kit.parts.push([F.OWN,printed(quad([x-w/2,y-h/2,z+.004],[x+w/2,y-h/2,z+.004],[x+w/2,y+h/2,z+.004],[x-w/2,y+h/2,z+.004],[0,0,1]),n)])
  poster(x1-.09,1.36,.15,.2,0)
  poster(x0+.07,1.2,.1,.07,1)
  poster(x0+.05,1.31,.06,.06,2)
}
// Print number n: its texture runs from n to n+1 beside the code.
export const printed=(mesh,n)=>mesh.map(v=>{const u=v[6],w=v[7];v[6]=SPECIAL.POSTER+.02+.96*u;v[7]=n+.02+.96*w})

// The door stands back between two show windows, in a tiled porch.
export function recessed(){
  const kit=new Kit(),z=-.03,deep=-.95,d0=M0+.1,d1=M1-.06
  reveals(kit)
  const sides=[[X0+.09,M0-.02,M0+.05,1],[X1-.09,M1+.04,M1-.02,-1]]
  for(const [outer,front,back,s] of sides){
    const a=Math.min(outer,front),b=Math.max(outer,front)
    kit.add(F.TINT,bx(Math.min(outer,outer-s*.09),Math.max(outer,outer-s*.09),0,TOP,-.12,z+.05,.01))
    // Glazed tiles below the window, a bronze frame above.
    kit.add(F.CERAMIC,crate(a,b,.12,.5,-.1,z,'f'))
    kit.add(F.STONE,bx(a,b,0,.12,-.12,z+.03,.012))
    for(let i=1;i<7;i++)kit.add(F.GAP,crate(a+(b-a)*i/7-.002,a+(b-a)*i/7+.002,.12,.5,z,z+.0012,'f'))
    kit.add(F.GAP,crate(a,b,.309,.313,z,z+.0012,'f'))
    kit.add(F.TINT,run(a,b,[[-.13,.5],[-.13,.56],[z+.02,.555],[z+.05,.54],[z+.05,.51],[z+.02,.5]]),bx(a,b,3.02,TOP,-.12,z+.03,.01))
    kit.add(F.TINT,bead(a+.02,b-.02,.56,3.02,z))
    kit.parts.push([F.OWN,glass(a+.02,b-.02,.56,3.02,z-.028)])
    kit.add(F.TINT,bx(front-.028,front+.028,.0,3.05,-.09,z+.03,.012))
    // The window returns to the door at a slant.
    const n=[s*.995,0,.1],wall=(y0,y1,f,out=0)=>[f,quad([front+out*s,y0,z-.05],[back+out*s,y0,deep],[back+out*s,y1,deep],[front+out*s,y1,z-.05],n)]
    kit.parts.push(wall(.12,.5,F.CERAMIC),wall(0,.12,F.STONE,.012))
    const pane=wall(.56,3.02,F.OWN);special(pane[1],SPECIAL.PANE,0);kit.parts.push([F.OWN,special(pane[1],SPECIAL.PANE,0)])
    kit.add(F.TINT,tubeMesh([[front+s*.004,.53,z-.04],[back+s*.004,.53,deep]],.026,{n:4}),tubeMesh([[front+s*.004,3.03,z-.04],[back+s*.004,3.03,deep]],.026,{n:4}))
    kit.add(F.TINT,bx(back-.045,back+.045,0,3.1,deep-.06,deep+.03,.012))
  }
  // Floor of small tiles with a dark border, soffit with a round lamp.
  kit.add(F.TILE,quad([M0,.026,z],[M1,.026,z],[M1,.026,deep],[M0,.026,deep],[0,1,0],[[0,0],[1.1,0],[1.1,.95],[0,.95]]))
  kit.add(F.STONE,run(M0-.02,M1+.03,[[-.12,0],[-.12,.03],[.07,.03],[.1,.018],[.1,0]]))
  kit.add(F.BRASS,bx(M0+.12,M1-.12,.027,.03,-.2,-.19,.0005),bx(M0+.12,M1-.12,.027,.03,-.76,-.75,.0005))
  kit.add(F.CARPET,bx(M0+.2,M1-.2,.026,.036,-.72,-.26,.004))
  kit.add(F.CREAM,quad([M0,3.05,deep],[M1,3.05,deep],[M1,3.05,-.02],[M0,3.05,-.02],[0,-1,0]))
  kit.add(F.BRASS,turned(.54,-.5,edged([[.0,3.0],[.11,3.0],[.13,3.02],[.13,3.05]]),14))
  kit.special(SPECIAL.LIGHT,0,quad([.45,2.998,-.59],[.63,2.998,-.59],[.63,2.998,-.41],[.45,2.998,-.41],[0,-1,0]))
  leaf(kit,d0,d1,deep,{panel:false,kick:F.STEEL,y1:2.5})
  kit.add(F.TINT,bx(d0-.02,d1+.02,2.5,2.58,deep-.07,deep+.02,.008),bead(d0,d1,2.58,3.05,deep))
  kit.parts.push([F.OWN,glass(d0,d1,2.58,3.05,deep-.02)])
  pull(kit,d0+.05,.95,1.55,deep,F.STEEL,.015)
  closer(kit,.6,2.44,deep-.1)
  letterPlate(kit,(d0+d1)/2,.365,deep,.24,F.STEEL)
  stickers(kit,d0+.12,d1-.12,deep-.018)
  return kit.parts
}

// Slim metal, glass down to the floor, a shutter rolled up under the head.
export function modern(){
  const kit=new Kit(),z=-.025
  reveals(kit)
  const metal=F.TINT,post=(x,w=.05)=>kit.add(metal,bx(x-w/2,x+w/2,0,3.02,-.13,z+.02,.004))
  for(const [x,w] of [[X0+.03,.06],[M0,.07],[M1,.07],[X1-.03,.06]])post(x,w)
  for(const [a,b] of [[X0+.06,M0-.035],[M1+.035,X1-.06]]){
    kit.add(metal,bx(a,b,0,.12,-.13,z+.012,.004),bx(a,b,2.96,3.02,-.13,z+.02,.004),bx(a,b,2.42,2.46,-.12,z+.012,.004))
    kit.add(F.RUBBER,framed(a,b,.12,2.42,[[0,z-.004],[.01,z-.01]],false),framed(a,b,2.46,2.96,[[0,z-.004],[.01,z-.01]],false))
    kit.parts.push([F.OWN,glass(a,b,.12,2.42,z-.012)],[F.OWN,glass(a,b,2.46,2.96,z-.012)])
    // A band of frosted film at the height of the eyes keeps people from walking into it.
    for(let i=0;i<9;i++)kit.own(INK.WHITE,crate(a+.1+(b-a-.2)*i/9,a+.1+(b-a-.2)*(i+.55)/9,1.42,1.455,z-.011,z-.0095,'f'),1.1)
  }
  // Steel door in a steel frame.
  const d0=M0+.042,d1=M1-.042,zd=z-.012,s=.062
  kit.add(metal,bx(d0,d0+s,.03,2.4,zd-.05,zd,.005),bx(d1-s,d1,.03,2.4,zd-.05,zd,.005),bx(d0+s,d1-s,2.33,2.4,zd-.05,zd,.005),
    bx(d0+s,d1-s,.03,.2,zd-.05,zd,.005),bx(M0,M1,2.41,2.47,-.13,z+.012,.004),bx(M0+.035,M1-.035,2.96,3.02,-.13,z+.02,.004))
  kit.parts.push([F.OWN,glass(d0+s,d1-s,.2,2.33,zd-.024)],[F.OWN,glass(M0+.035,M1-.035,2.47,2.96,z-.012)])
  pull(kit,d0+.1,.75,1.75,zd,F.STEEL,.016)
  // Push bar on the inside, seen through the glass.
  kit.add(F.STEEL,tubeMesh([[d0+.1,1.02,zd-.1],[d1-.05,1.02,zd-.1]],.014,{n:6}),bx(d0+.04,d0+.1,.98,1.06,zd-.12,zd-.05,.004),bx(d1-.1,d1-.04,.98,1.06,zd-.12,zd-.05,.004))
  kit.add(F.ALUMINIUM,bx(d1-s+.006,d1-.006,1.0,1.16,zd,zd+.006,.002))
  kit.add(F.BRASS,turned(0,0,edged([[.016,0],[.016,.008],[0,.008]]),10).turned(0,Math.PI/2).moved(d0+.031,1.0,zd))
  closer(kit,.6,2.37,zd-.11)
  hinges(kit,d1+.004,zd+.004,[.3,1.3,2.2],F.STEEL)
  threshold(kit,M0+.02,M1-.02,.08,F.CARPET)
  // Shutter: guide rails, the box, and five slats that hang out of it.
  for(const x of [X0+.035,X1-.035])kit.add(F.GALVANISED,bx(x-.028,x+.028,0,3.0,z+.02,z+.06,.004),crate(x-.012,x+.012,.02,2.98,z+.0601,z+.061,'f'))
  kit.add(F.GALVANISED,run(X0+.02,X1-.02,[[z-.01,3.0],[z+.02,2.985],[z+.13,2.985],[z+.16,3.01],[z+.16,TOP],[z-.01,TOP]]))
  for(let i=0;i<3;i++)kit.add(F.GALVANISED,run(X0+.06,X1-.06,[[z+.03,2.985-i*.075],[z+.052,2.972-i*.075],[z+.058,2.945-i*.075],[z+.05,2.922-i*.075],[z+.03,2.912-i*.075]]))
  kit.add(F.ALUMINIUM,bx(X0+.06,X1-.06,2.72,2.765,z+.022,z+.062,.004))
  kit.add(F.DARK_STEEL,bx(.5,.58,2.735,2.75,z+.062,z+.09,.003))
  stickers(kit,d0+.09,d1-.09,zd-.02)
  return kit.parts
}
