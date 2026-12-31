// The door leaves, .9 x 2.58 m, drawn around the middle of their lower edge.
// The left and the right one are mirrored, so handles meet in the middle.
import {F,kit,slab,face,rimOf,rod,hose,panel,corners,pull,closer,mirrorZ} from './lobby-kit.mjs'

const W=.896,H=2.578,T=.024
// Stiles and rails on both faces around one opening, with the beads and the
// rubber that hold its glass.
function frame(metal,bead,{stile,top,bottom,x=0,w=W}){
  const h=H-top-bottom,y=bottom+h/2,o=w-2*stile
  const front=[[metal,kit.border(kit.rect(w,H,0,0,x,H/2),kit.rect(o,h,.02,2,x,y),{z0:0,z1:T,bevel:.004})],
    [bead,kit.border(kit.rect(o,h,.02,2,x,y),kit.rect(o-.026,h-.026,.012,2,x,y),{z0:.004,z1:T-.005,bevel:.006})],
    [F.RUBBER,kit.border(kit.rect(o-.024,h-.024,.012,2,x,y),kit.rect(o-.036,h-.036,.01,2,x,y),{z0:.003,z1:.011,bevel:.002})]]
  return [...front,...mirrorZ(front)]
}
const edges=side=>[
  // Brushes at the floor and where the leaves meet, a rubber lip at the frame.
  slab(F.RUBBER,W-.02,.014,.018,0,.003,0,.003),slab(F.PLASTIC,.012,H-.1,.016,-side*(W/2+.004),H/2,0,.003),
  slab(F.RUBBER,.01,H-.06,.03,side*(W/2+.002),H/2,.004,.003)]
const hinges=(side,z,finish)=>[.22,1.3,2.36].flatMap(y=>kit.hinge({h:.12,r:.011,leaf:.034,finish,at:[side*(W/2-.012),y,z]}))
// Lock: a cylinder in its rosette with the slot of the key.
const lock=(f,x,y,z)=>[...kit.place([[f,kit.disc(.024,0,.007,18)],[F.STEEL,kit.disc(.014,.006,.013,14)]],{at:[x,y,z]}),slab(F.GAP,.0025,.012,.003,x,y,z+.0125,.0005)]

// Bronze and brass: broad stiles, stepped kick plate, bars across the glass.
export function deco(side){
  const inner=-side,both=[]
  both.push(face(F.BRASS,W-.07,.205,0,.135,T,T+.004,.0015),...corners(W-.07,.205,0,.135,T+.004,{more:[[0,.055],[0,.215]]}))
  for(const [k,y] of [.262,.276,.290].entries())both.push(slab(F.BRASS,W-.07-k*.05,.006,.008,0,y,T+.003,.002))
  both.push(face(F.BRASS,.075,.46,inner*(W/2-.052),1.14,T,T+.004,.0015),...corners(.075,.46,inner*(W/2-.052),1.14,T+.004,{inset:.012}))
  both.push(...pull(F.BRASS,inner*(W/2-.052),.99,1.3,T+.004,{r:.0135,out:.062}))
  // A sun of brass bars low in the glass.
  const cx=0,cy=.335
  for(let i=1;i<8;i++){
    const a=Math.PI*i/8,l=i%2?.52:.66
    const reach=Math.min(l,(W/2-.115)/Math.max(.001,Math.abs(Math.cos(a))))
    both.push(rod(F.BRASS,[cx+.13*Math.cos(a),cy+.13*Math.sin(a),.010],[cx+reach*Math.cos(a),cy+reach*Math.sin(a),.010],.005,6))
  }
  for(const r of [.13,.36])both.push(hose(F.BRASS,kit.arc(Math.min(r,.33),0,Math.PI,18,[cx,cy,.010]),.0065,6))
  for(const y of [2.19,2.215,2.24])both.push(slab(F.BRASS,W-.2,.007,.012,0,y,.012,.002))
  return [...frame(F.TINT,F.BRASS,{stile:.1,top:.13,bottom:.31}),...both,...mirrorZ(both),...lock(F.BRASS,inner*(W/2-.052),.845,T),...hinges(side,T-.006,F.BRASS),
    ...mirrorZ(closer(side*.2,H-.066,T,side)),...edges(side)]
}
// Brushed steel and glass from edge to edge, with a bar as tall as a man.
export function modern(side){
  const inner=-side,x=inner*(W/2-.095),both=[]
  both.push(...pull(F.STEEL,x,.42,2.1,T,{r:.0165,out:.07,feet:3}))
  both.push(face(F.STEEL,W-.02,.012,0,.128,T,T+.003,.001),face(F.ALUMINIUM,W-.09,.085,0,.062,T,T+.003,.001),...corners(W-.09,.085,0,.062,T+.003,{inset:.012}))
  // Dots on the glass at eye level, so nobody walks into it.
  for(let i=0;i<13;i++)for(const y of [1.5,1.56])both.push(...kit.place([[F.WHITE,kit.disc(.0085,0,.0012,8,.0002)]],{at:[-.31+i*.052,y,.0065]}))
  return [...frame(F.ALUMINIUM,F.DARK_STEEL,{stile:.052,top:.075,bottom:.13}),...both,...mirrorZ(both),...lock(F.STEEL,inner*(W/2-.027),1.0,T),
    // Trolleys and the rail of the drive.
    slab(F.DARK_STEEL,.12,.05,.03,-.28,H+.012,0,.006),slab(F.DARK_STEEL,.12,.05,.03,.28,H+.012,0,.006),...edges(side)]
}
// Varnished wood with brass: one tall light over two raised panels.
export function house(side){
  const inner=-side,both=[],bottom=.98
  both.push(...panel(F.WOOD_TINT,.29,.52,-.165,.62,T-.006,{m:.045,d:.018}),...panel(F.WOOD_TINT,.29,.52,.165,.62,T-.006,{m:.045,d:.018}))
  both.push(face(F.BRASS,W-.06,.2,0,.13,T,T+.004,.0015),...corners(W-.06,.2,0,.13,T+.004,{more:[[0,.05],[0,.21],[-.2,.05],[.2,.05],[-.2,.21],[.2,.21]]}))
  // Glazing bars: two uprights and three rails, moulded.
  for(const x of [-.115,.115])both.push(slab(F.WOOD_TINT,.022,1.38,.016,x,bottom+.72,.012,.005))
  for(const y of [1.38,1.78,2.18])both.push(slab(F.WOOD_TINT,.66,.022,.016,0,y,.012,.005))
  both.push(face(F.BRASS,.062,.3,inner*(W/2-.056),1.12,T,T+.005,.002),...corners(.062,.3,inner*(W/2-.056),1.12,T+.005,{inset:.011}))
  both.push(...pull(F.BRASS,inner*(W/2-.056),1.04,1.2,T+.005,{r:.011,out:.052}))
  // Letter flap with its bead.
  both.push(rimOf(F.BRASS,.27,.082,.012,0,.93,T,T+.008,.003),face(F.BRASS,.245,.056,0,.93,T,T+.005,.003),slab(F.BRASS,.05,.006,.01,0,.908,T+.007,.002))
  const wood=frame(F.WOOD_TINT,F.WOOD_TINT,{stile:.115,top:.15,bottom})
  return [...wood,...both,...mirrorZ(both),...lock(F.BRASS,inner*(W/2-.056),1.33,T),...hinges(side,T-.006,F.BRASS),...mirrorZ(closer(side*.2,H-.075,T,side)),...edges(side)]
}
