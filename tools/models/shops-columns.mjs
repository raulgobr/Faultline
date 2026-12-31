import {tubeMesh} from './kit-core.mjs'
import {printed} from './shops-front.mjs'
import {F,INK,Kit,SPECIAL,bx,crate,edged,egg,framed,quad,turned} from './shops-tools.mjs'

// The stone columns between the shops, and what collects on them: pipes,
// meters, bills, a stand pipe, a camera. A column is .68 m wide, .84 m deep and
// one storey high, as the part that carries the load.
const X=-2.02,HALF=.34,Z0=-.15,Z1=.69
function shaft(kit){
  const x0=X-HALF,x1=X+HALF
  kit.add(F.STONE,bx(x0,x1,.42,3.55,Z0,Z1,.022))
  // Joints of the stones, a panel sunk into the face and into both sides.
  for(const y of [1.12,1.93,2.74])kit.add(F.GAP,framed(x0-.001,x1+.001,y-.004,y+.004,[[0,Z1+.0012],[.003,Z1+.0012]]))
  kit.add(F.STONE,framed(x0+.09,x1-.09,.6,3.4,[[0,Z1+.001],[0,Z1+.018],[.022,Z1+.02],[.04,Z1+.008],[.05,Z1+.001]],false))
  // Plinth in two steps with a wash, darker by feet and rain.
  kit.add(F.CONCRETE,bx(x0-.06,x1+.06,0,.3,Z0,Z1+.07,.012),bx(x0-.035,x1+.035,.3,.37,Z0,Z1+.045,.02),bx(x0-.015,x1+.015,.37,.42,Z0,Z1+.02,.014))
  // Capital: necking, a hollow and a slab.
  kit.add(F.STONE,bx(x0-.02,x1+.02,3.5,3.56,Z0,Z1+.022,.016),bx(x0-.045,x1+.045,3.56,3.66,Z0,Z1+.05,.03),bx(x0-.085,x1+.085,3.66,3.82,Z0,Z1+.09,.012),bx(x0-.06,x1+.06,3.82,4,Z0,Z1+.06,.008))
}
const bolt=(kit,x,y,z)=>kit.add(F.STEEL,turned(0,0,edged([[.012,0],[.012,.009],[0,.011]]),6).turned(0,Math.PI/2).moved(x,y,z))
function downpipe(kit,x,z,finish=F.PATINA){
  kit.add(finish,tubeMesh([[x,3.98,z],[x,.42,z],[x,.3,z+.03],[x,.2,z+.13]],.042,{n:10}))
  for(const y of [.62,1.6,2.6,3.5]){kit.add(finish,turned(x,z,[[.05,y-.05],[.052,y-.04],[.052,y+.04],[.05,y+.05]],10));kit.add(F.GALVANISED,bx(x-.075,x+.075,y-.018,y+.018,z-.055,z+.056,.004));for(const s of [-1,1])bolt(kit,x+s*.064,y,z+.056)}
}
function bills(kit,seed){
  // Pasted over each other, corners lifted by the damp.
  const spots=[[-.11,1.62,.24,.34],[.13,1.68,.2,.29],[-.08,1.26,.27,.36],[.14,1.3,.21,.3],[.02,1.98,.3,.24]]
  spots.forEach(([x,y,w,h],i)=>{const a=((i*37+seed*11)%9-4)*.012,z=Z1+.021+i*.0012
    kit.parts.push([F.OWN,printed(quad([-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,i%2?.006:0],[-w/2,h/2,0],[0,0,1]),3+(seed*5+i)%7).turned(2,a).moved(X+x,y,z)])})
}
function meters(kit){
  const x=X+HALF
  // Two meters with glass on the side of the column, conduit and valves.
  for(const y of [1.05,1.5]){
    kit.add(F.GREY,bx(x,x+.12,y-.17,y+.17,.12,.42,.012));kit.add(F.DARK_STEEL,turned(0,0,edged([[.085,0],[.085,.03],[.075,.035]]),14).turned(2,-Math.PI/2).moved(x+.12,y+.03,.27))
    kit.add(F.WHITE,turned(0,0,[[.075,.02],[0,.02]],14).turned(2,-Math.PI/2).moved(x+.12,y+.03,.27));kit.special(SPECIAL.PANE,0,turned(0,0,[[.075,.034],[0,.04]],14).turned(2,-Math.PI/2).moved(x+.12,y+.03,.27))
  }
  kit.add(F.GALVANISED,tubeMesh([[x+.05,3.9,.27],[x+.05,1.66,.27]],.018,{n:7}),tubeMesh([[x+.05,.88,.27],[x+.05,.32,.27],[x+.03,.24,.27]],.018,{n:7}))
  for(const y of [2.2,3.1])kit.add(F.STEEL,bx(x,x+.075,y-.012,y+.012,.235,.305,.003))
  // Number of the house and a bell panel on the face.
  kit.add(F.BRASS,bx(X-.075,X+.075,1.32,1.62,Z1+.018,Z1+.032,.005));for(let i=0;i<4;i++){kit.add(F.STEEL,turned(0,0,edged([[.011,0],[.01,.007],[0,.009]]),8).turned(0,Math.PI/2).moved(X+.045,1.57-i*.062,Z1+.032));kit.own(INK.CREAM,crate(X-.06,X+.025,1.555-i*.062,1.585-i*.062,Z1+.032,Z1+.0335,'f'))}
}
function standpipe(kit){
  const y=.86,z=Z1+.02
  kit.add(F.RED,turned(0,0,edged([[.13,0],[.13,.02],[.09,.035],[.075,.09]]),14).turned(0,Math.PI/2).moved(X,y,z))
  for(const s of [-1,1]){kit.add(F.BRASS,tubeMesh([[X,y,z+.07],[X+s*.06,y-.01,z+.13],[X+s*.1,y-.045,z+.2]],.042,{n:9}),turned(0,0,edged([[.055,0],[.055,.04],[.03,.05],[0,.05]]),12).turned(0,1.9).turned(1,s*.5).moved(X+s*.1,y-.045,z+.2));kit.add(F.STEEL,tubeMesh([[X+s*.1,y-.09,z+.22],[X+s*.08,y-.15,z+.18],[X+s*.02,y-.1,z+.1]],.004,{n:4}))}
  kit.add(F.RED,bx(X-.16,X+.16,1.12,1.24,z-.002,z+.008,.004));kit.own(INK.WHITE,crate(X-.12,X+.12,1.165,1.195,z+.008,z+.0092,'f'),1.2)
}
function camera(kit){
  const x=X,y=3.12,z=Z1+.02
  kit.add(F.WHITE,turned(0,0,edged([[.05,0],[.05,.02],[.02,.03]]),10).turned(0,Math.PI/2).moved(x,y+.06,z),tubeMesh([[x,y+.06,z+.02],[x,y+.05,z+.12]],.014,{n:6}))
  kit.add(F.WHITE,bx(-.038,.038,-.036,.036,-.1,.13,.014).turned(1,.5).turned(0,.28).moved(x,y,z+.17));kit.add(F.GLOSS_BLACK,egg(0,0,.128,.028,.028,.01,8,4).turned(1,.5).turned(0,.28).moved(x,y,z+.17))
  kit.add(F.RUBBER,tubeMesh([[x+.02,y+.1,z],[x+.06,y+.35,z+.002],[x+.05,y+.44,z]],.005,{n:4}))
}
function vent(kit,y){
  const x0=X-.17,x1=X+.17,z=Z1+.02
  kit.add(F.GALVANISED,framed(x0,x1,y-.11,y+.11,[[0,z],[0,z+.02],[.016,z+.022],[.02,z+.004]],false));kit.add(F.GAP,quad([x0,y-.11,z+.001],[x1,y-.11,z+.001],[x1,y+.11,z+.001],[x0,y+.11,z+.001],[0,0,1]))
  for(let i=0;i<6;i++)kit.add(F.GALVANISED,bx(x0+.02,x1-.02,-.012,.012,-.002,.002,.0008).turned(0,.7).moved(0,y-.075+i*.03,z+.011))
}
export function column(kind){
  const kit=new Kit()
  shaft(kit)
  if(kind===0){downpipe(kit,X-HALF-.055,.3);camera(kit);vent(kit,.72)}
  else if(kind===1){bills(kit,1);standpipe(kit)}
  else if(kind===2){meters(kit);vent(kit,2.9)}
  else{bills(kit,2);downpipe(kit,X+HALF+.055,.2,F.CREAM)}
  return kit.parts
}
