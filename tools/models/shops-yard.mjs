import {tubeMesh} from './kit-core.mjs'
import {printed} from './shops-front.mjs'
import {F,INK,Kit,bx,choose,crate,dice,edged,egg,framed,quad,turned} from './shops-tools.mjs'
import * as w from './shops-wares.mjs'

// What shopkeepers put out on the pavement, close to the wall and between the
// columns: buckets of flowers, a fruit stand, a table of books, a menu board, a
// bench, clipped trees, and the hatch over the cellar steps.
const L0=-1.4,L1=-.16
function board(kit,x,z,turn,n){
  // Two leaves that lean on each other, slate on both, with chalk on it.
  const leaf=new Kit(),h=.98,b=.29
  leaf.add(F.WOOD,framed(-b,b,.06,h,[[0,0],[0,.02],[.045,.022],[.05,.012]],false),bx(-b,-b+.05,0,h,-.012,.01,.004),bx(b-.05,b,0,h,-.012,.01,.004))
  leaf.own(INK.BLACK,quad([-b+.05,.1,.012],[b-.05,.1,.012],[b-.05,h-.05,.012],[-b+.05,h-.05,.012],[0,0,1]))
  leaf.parts.push([F.OWN,printed(quad([-b+.07,.14,.0135],[b-.07,.14,.0135],[b-.07,h-.08,.0135],[-b+.07,h-.08,.0135],[0,0,1]),n)])
  for(const s of [1,-1])for(const [f,m] of leaf.parts)kit.parts.push([f,m.turned(0,-.2).moved(0,0,.215).turned(1,s>0?0:Math.PI).turned(1,turn).moved(x,0,z)])
  for(const s of [-1,1])kit.add(F.STEEL,bx(s*.2-.03,s*.2+.03,h*.98-.02,h*.98+.012,-.05,.05,.005).turned(1,turn).moved(x,0,z))
}
function hatch(kit,x0,x1,z0,z1){
  const mid=(x0+x1)/2,y=.028
  kit.add(F.STEEL,crate(x0-.06,x1+.06,0,y-.008,z0-.06,z1+.06,'flru'))
  for(const [a,b] of [[x0,mid-.006],[mid+.006,x1]]){
    kit.add(F.DARK_STEEL,bx(a,b,0,y,z0,z1,.004))
    // Raised lozenges in turns, so that nobody slips.
    for(let i=0;a+.05+i*.075<b-.03;i++)for(let k=0;z0+.05+k*.075<z1-.03;k++)
      kit.add(F.STEEL,framed(-.024,.024,-.006,.006,[[0,0],[.004,.0035]]).turned(0,-Math.PI/2).turned(1,(i+k)%2?.78:-.78).moved(a+.05+i*.075,y,z0+.05+k*.075))
    const hx=a===x0?b-.12:a+.12
    kit.add(F.GALVANISED,tubeMesh([[hx-.05,y,(z0+z1)/2],[hx-.05,y+.022,(z0+z1)/2],[hx+.05,y+.022,(z0+z1)/2],[hx+.05,y,(z0+z1)/2]],.006,{n:5}))
    for(const z of [z0+.12,z1-.12])kit.add(F.STEEL,bx(a===x0?a-.04:b-.05,a===x0?a+.05:b+.04,y-.004,y+.008,z-.035,z+.035,.003))
  }
}
function flowers(kit,r){
  const tones=[INK.PINK,INK.LEMON,INK.WHITE,INK.ROSE,INK.LILAC,INK.ORANGE,INK.APPLE]
  for(const [y,z] of [[.16,.42],[.42,.2]]){
    kit.add(F.WOOD,bx(L0,L1,y-.03,y,z-.13,z+.13,.004));for(const x of [L0+.05,L1-.05])kit.add(F.WOOD,crate(x-.02,x+.02,0,y-.03,z-.11,z+.11,'flr'))
  }
  for(let i=0;i<4;i++){w.flowers(kit,r,L0+.16+i*.31,.16,.42,{pot:F.GALVANISED,R:.1,h:.18,bloom:tones[i],n:13,tall:.2});if(i<3)w.flowers(kit,r,L0+.3+i*.32,.42,.2,{pot:F.PATINA,R:.105,h:.22,bloom:tones[i+4],n:13,tall:.26,size:.031})}
  w.plant(kit,r,1.42,0,.3,{R:.17,h:.32,n:26,long:.62});w.plant(kit,r,1.95,0,.26,{R:.13,h:.24,n:20,long:.42,pot:F.CERAMIC})
  w.tag(kit,L0+.32,.16,.54,.16,.1)
}
function fruit(kit,r){
  const crops=[INK.APPLE,INK.ORANGE,INK.LIME,INK.LEMON,INK.AUBERGINE,INK.APPLE]
  // A stand of battens in two steps.
  for(const x of [L0+.03,(L0+L1)/2,L1-.03]){kit.add(F.WOOD,bx(x-.025,x+.025,0,.62,.08,.13,.004),bx(x-.025,x+.025,0,.34,.48,.53,.004),bx(x-.02,x+.02,.3,.35,.1,.53,.004))}
  for(let i=0;i<3;i++){w.fruitBox(kit,r,L0+.21+i*.415,.4,.42,crops[i],{w:.39,d:.3,leaves:i===2});w.fruitBox(kit,r,L0+.21+i*.415,.68,.17,crops[i+3],{w:.39,d:.27,R:.033})
    w.tag(kit,L0+.21+i*.415,.5,.3,.12,.075)}
  // Empty crates on the other side of the door.
  for(let i=0;i<3;i++){const y=i*.24,t=(i-1)*.05,c=new Kit(),x=1.75
    for(const s of [-1,1])for(let k=0;k<2;k++)c.add(F.WOOD,bx(-.24,.24,.015+k*.105,.1+k*.105,s*.15-.006,s*.15+.006,.002),bx(s*.24-.006,s*.24+.006,.015+k*.105,.1+k*.105,-.15,.15,.002))
    for(const a of [-1,1])for(const b of [-1,1])c.add(F.WOOD,bx(a*.225-.015,a*.225+.015,0,.225,b*.135-.015,b*.135+.015,.002))
    c.add(F.WOOD,crate(-.235,.235,.0,.012,-.145,.145,'ud'));kit.put(c,x,y,.24,t)}
}
function table(kit,r){
  // A cart of cheap books, and the hatch over the steps to the cellar.
  const c=[INK.NAVY,INK.WINE,INK.FOREST,INK.MUSTARD,INK.CLAY,INK.CREAM,INK.TEAL]
  for(const x of [1.5,2.36])for(const z of [.12,.46])kit.add(F.WOOD,bx(x-.02,x+.02,.1,.86,z-.02,z+.02,.003)).add(F.RUBBER,turned(0,0,edged([[.05,-.015],[.05,.015],[0,.015]]),12).turned(2,Math.PI/2).moved(x,.05,z))
  for(const y of [.3,.74]){kit.add(F.WOOD,bx(1.47,2.39,y,y+.02,.09,.49,.003));for(const z of [.29,.485]){for(let x=1.52;x<2.32;){const t=r(.02,.045),h=r(.16,.23);kit.own(choose(r,c),crate(x,x+t-.0015,y+.02,y+.02+h,z-.13,z,'fulr'),r(.8,1.1));x+=t}kit.add(F.WOOD,bx(1.47,2.39,y+.02,y+.075,z+.002,z+.012,.002))}}
  board(kit,-.52,.46,.12,9)
}
function bench(kit){
  // Slats on cast feet under the window, and the menu.
  for(const x of [L0+.12,L1-.12])kit.add(F.DARK_STEEL,tubeMesh([[x,.0,.5],[x,.2,.46],[x,.41,.48],[x,.42,.16],[x,.2,.18],[x,0,.12]],.02,{n:7,flat:.8}),bx(x-.03,x+.03,0,.015,.08,.54,.004))
  for(let i=0;i<5;i++)kit.add(F.WOOD,bx(L0,L1,.43,.455,.14+i*.078,.206+i*.078,.006))
  board(kit,1.72,.46,-.15,10)
}
function trees(kit,r){
  for(const x of [-.34,1.42]){
    kit.add(F.TERRACOTTA,turned(x,.3,edged([[.13,0],[.18,.3],[.2,.3],[.2,.36],[.175,.36],[.17,.32],[0,.32]]),16));kit.own(INK.BROWN,tubeMesh([[x,.32,.3],[x+.01,.62,.3],[x,.85,.3]],.016,{n:6}))
    for(const [y,R] of [[1.02,.2],[1.36,.13]]){kit.own(INK.LEAF,egg(x,y,.3,R*.86,R*.86,R*.86,10,7),.45);for(let i=0;i<70;i++){const a=i*2.39996,t=1-2*(i+.5)/70,q=Math.sqrt(1-t*t),p=[x+R*q*Math.sin(a),y+R*t,.3+R*q*Math.cos(a)],s=.036,n=[q*Math.sin(a),t,q*Math.cos(a)],u=[Math.cos(a),0,-Math.sin(a)],v=[-t*Math.sin(a),q,-t*Math.cos(a)],k=r(.6,1.15)
      const at=(i0,j0)=>p.map((c,m)=>c+(u[m]*i0+v[m]*j0)*s+n[m]*(j0>0?.02:-.004));kit.own(INK.LEAF,quad(at(-.6,-1),at(.6,-1),at(.5,1),at(-.5,1),n),k)}}
  }
  hatch(kit,-1.42,-.62,.2,1.05)
}
const kinds=[flowers,fruit,table,bench,trees]
export const yard=n=>{const kit=new Kit();kinds[n](kit,dice(311+n*53));return kit.parts}
