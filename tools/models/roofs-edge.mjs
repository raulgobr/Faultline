// The rim of a roof: parapets of stone or sheet metal, their corners, the
// cornice of the old houses. One length is a bay, 5.2 m, with the street
// towards +z and the roof behind.
import {F,TAU,pair,aim,rod,extrude,lathe,crate,vertex,Mesh} from './roofs-kit.mjs'

const HALF=2.6
// Roofing turned up against the wall, held by a rail, and lead that covers it.
function upstand(k,fine,z){
  k.put(F.ROOFING,extrude([[z+.02,-.42],[z-.24,-.42],[z-.24,-.405],[z-.16,-.395],[z-.055,-.29],[z-.03,-.22],[z-.03,.02],[z+.02,.02]],-HALF,HALF,0,false))
  k.box(F.ALUMINIUM,0,.0,z-.035,HALF*2,.045,.02,.004,'lr')
  k.bolts(F.STEEL,Array.from({length:13},(_,i)=>[-2.4+i*.4,.0,z-.046]),[0,0,-1],.011)
  k.put(F.GALVANISED,extrude([[z+.02,.12],[z-.02,.12],[z-.055,.03],[z-.055,.02],[z-.02,.1],[z+.02,.1]],-HALF,HALF,0,false))
  if(!fine)return
  // The sheets of roofing overlap once in every bay.
  k.box(F.ROOFING,.7,-.34,z-.1,.04,.14,.18,.01)
  k.crate(F.ROOFING,.7,-.1,z-.034,.05,.24,.012)
}
const coping=[[-.23,.375],[.23,.375],[.23,.43],[.215,.45],[-.215,.482],[-.23,.465]]
const drip=[[-.23,.375],[-.2,.375],[-.2,.386],[-.185,.386],[-.185,.375],[.185,.375],[.185,.386],[.2,.386],[.2,.375],[.23,.375],[.23,.43],[.215,.45],[-.215,.482],[-.23,.465]]
function stoneParapet(k,fine){
  k.crate(F.OWN,0,0,0,HALF*2,.75,.32,'lrb')
  if(fine)for(const [x,y,w] of [[-1.7,.12,1.5],[.2,.12,1.9],[1.95,.12,1.15],[-2.2,-.2,.72],[-.75,-.2,1.9],[1.4,-.2,2.1]])k.box(F.OWN,x,y-.02,.165,w-.02,.3,.02,.008,'k')
  // Four stones a bay with open joints and a drip below each edge.
  for(let i=0;i<4;i++){
    const a=-HALF+i*1.3+.006,b=a+1.288,lift=.004*Math.sin(i*4.1)
    k.put(F.STONE,extrude(fine?drip:coping,a,b,0).moved(0,lift,0))
    k.crate(F.CONCRETE,a-.006,.425,0,.016,.07,.42)
  }
  k.put(F.GALVANISED,extrude([[-.25,.35],[.25,.35],[.25,.362],[-.25,.362]],-HALF,HALF,0,false))
  upstand(k,fine,-.16)
  lightning(k,fine,.48)
}
// A flat copper strip runs around every roof, with a rod now and then.
function lightning(k,fine,y){
  k.crate(F.PATINA,0,y+.02,-.06,HALF*2,.006,.03,'lrb')
  if(fine)for(let i=0;i<8;i++)k.box(F.STEEL,-2.27+i*.65,y+.012,-.06,.03,.028,.05,.006)
  k.rod(F.COPPER,[1.3,y,-.06],[1.3,y+.75,-.06],.011,6,true)
  if(fine)k.box(F.STEEL,1.3,y+.03,-.06,.07,.06,.07,.01)
}
function metalParapet(k,fine){
  k.crate(F.OWN,0,-.02,0,HALF*2,.71,.32,'lrbt')
  // Panels of the outer face with open joints, two to a bay.
  for(const s of [-1,1]){
    k.box(F.OWN,s*1.3,-.02,.17,2.57,.66,.03,.008,'k')
    k.crate(F.GAP,s*1.3-1.3*s,-.02,.166,.03,.7,.02)
  }
  // A folded cap on hidden clips, with a cover over each joint.
  const cap=[[-.23,.29],[.24,.29],[.24,.4],[.225,.425],[-.215,.465],[-.23,.45]]
  k.put(F.ALUMINIUM,extrude(cap,-HALF,HALF,0,false))
  for(const x of [-1.3,1.3])k.put(F.ALUMINIUM,extrude([[-.236,.285],[.246,.285],[.246,.403],[.228,.432],[-.217,.473],[-.236,.455]],x-.1,x+.1,0))
  if(fine){
    k.put(F.ALUMINIUM,extrude([[.24,.29],[.262,.27],[.262,.28],[.24,.3]],-HALF,HALF,0,false),extrude([[-.23,.29],[-.252,.27],[-.252,.28],[-.23,.3]],-HALF,HALF,0,false))
    k.bolts(F.STEEL,[-1.36,-1.24,1.24,1.36].flatMap(x=>[[x,.34,.25],[x,.34,-.24]]),[0,0,1],.009)
  }
  upstand(k,fine,-.16)
  // Anchors for the ropes of the window cleaners.
  k.box(F.STEEL,0,-.05,-.21,.2,.2,.02,.004)
  k.put(F.STEEL,aim(lathe([[.045,-.012],[.07,-.012],[.07,.012],[.045,.012]],fine?16:8),[-.01,-.03,-.28],[.01,-.03,-.28]))
  lightning(k,fine,.455)
}
function stoneCorner(k,fine){
  k.box(F.OWN,0,-.02,0,.56,.95,.56,.015,'b')
  k.box(F.STONE,0,.475,0,.7,.1,.7,.02)
  k.put(F.STONE,crate([0,.55,0],[.5,.06,.5]))
  if(fine)k.box(F.STONE,0,.4,0,.62,.05,.62,.015)
  k.lathe(F.STONE,0,.58,0,[[.1,0],[.14,.03],[.09,.07],[.17,.16],[.2,.27],[.17,.38],[.08,.46],[0,.48]],20)
}
function metalCorner(k){
  k.box(F.ALUMINIUM,0,.355,0,.5,.18,.5,.012,'b')
  k.crate(F.OWN,0,-.05,0,.36,.7,.36,'tb')
  k.rod(F.COPPER,[0,.44,0],[0,1.7,0],.011,6,true)
}
// Water leaves an old roof through the wall as well: a lead-lined opening.
function scupper(k,fine){
  k.box(F.GALVANISED,0,-.3,-.17,.5,.26,.05,.01)
  k.crate(F.GAP,0,-.3,-.198,.38,.17,.004,'k')
  k.crate(F.GAP,0,-.3,-.2,.38,.17,.004,'f')
  if(fine)for(let i=0;i<7;i++)k.rod(F.STEEL,[-.17+i*.057,-.38,-.21],[-.17+i*.057,-.215,-.21],.005,4)
  // Silt and wet around it.
  k.crate(F.SOIL,0,-.395,-.55,.7,.008,.6,'b')
  k.crate(F.SOIL,.1,-.393,-.95,.36,.006,.5,'b')
}
const wave=[[.34,.165],[.34,.115],[.318,.108],[.305,.07],[.268,.03],[.232,.012],[.225,-.03],[.2,-.034],[.2,-.055],[-.09,-.055],[-.09,-.075],[-.15,-.1],[-.16,-.19],[-.13,-.2],[-.13,-.225],[-.16,-.235],[-.16,-.34],[-.34,-.34],[-.34,.165]]
const plain=[[.34,.165],[.34,.11],[.225,.0],[.2,-.055],[-.16,-.055],[-.16,-.34],[-.34,-.34],[-.34,.165]]
function cornice(k,fine){
  k.put(F.OWN,extrude((fine?wave:plain).slice(0,-1),-2.625,2.625,0,false))
  const dentils=fine?33:26,pitch=5.25/dentils
  for(let i=0;i<dentils;i++)k.crate(F.OWN,-2.625+(i+.5)*pitch,-.135,-.105,pitch*.58,.085,.09,'kt')
  const scroll=fine?[[-.16,-.055],[.19,-.055],[.19,-.1],[.16,-.135],[.1,-.145],[.045,-.165],[0,-.22],[-.03,-.29],[-.07,-.325],[-.13,-.33],[-.16,-.31]]:
    [[-.16,-.055],[.19,-.055],[.16,-.14],[.02,-.19],[-.07,-.325],[-.16,-.31]]
  for(let i=0;i<7;i++){
    const x=-2.25+i*.75
    k.put(F.OWN,extrude(scroll,x-.07,x+.07,0))
    if(!fine)continue
    k.put(F.OWN,extrude([[-.16,-.055],[.215,-.055],[.215,-.075],[-.16,-.075]],x-.09,x+.09,0))
    for(const [z,y,r] of [[.13,-.1,.032],[-.09,-.27,.036]])k.put(F.OWN,rod([x-.078,y,z],[x+.078,y,z],r,10,true))
    // A rosette in every panel between two brackets.
    if(i<6){
      k.box(F.OWN,x+.375,-.28,-.155,.44,.075,.012,.005)
      k.put(F.OWN,aim(lathe([[.03,0],[.028,.014],[.012,.022],[0,.024]],10),[x+.375,-.28,-.149],[x+.375,-.28,-.125]))
    }
  }
  if(!fine)return
  // Laps of the sheet metal and wires against pigeons.
  for(const x of [-1.31,1.31])k.crate(F.OWN,x,.168,0,.03,.008,.68)
  k.crate(F.STEEL,0,.17,.2,5.25,.006,.03,'b')
  for(let i=0;i<52;i++)for(const e of [-1,1])k.rod(F.STEEL,[-2.6+i*.1,.17,.2],[-2.6+i*.1+e*.012,.27,.2+e*.045],.002,3)
}
// Where two cornices meet: both profiles run to the diagonal.
function corniceCorner(k,fine){
  const from=-.13,flat=(fine?wave:plain).slice(0,-1),m=new Mesh()
  for(let i=1;i<flat.length;i++){
    const [[a,b],[c,d]]=[flat[i-1],flat[i]],l=Math.hypot(c-a,d-b)||1
    for(const turn of [0,1]){
      const put=(x,y,z)=>turn?[z,y,x]:[x,y,z],nz=(b-d)/l,ny=(c-a)/l,w=Math.sign(nz||1)
      m.quad(...[[from,b,a],[Math.max(from,a),b,a],[Math.max(from,c),d,c],[from,d,c]].map(p=>vertex(put(...p),turn?[Math.abs(nz),nz?ny*w:ny>0?-1:1,0]:[0,nz?ny*w:ny>0?-1:1,Math.abs(nz)])))
    }
  }
  k.put(F.OWN,m)
  k.crate(F.OWN,.105,.163,.105,.47,.004,.47,'b')
  for(const t of [0,1]){
    const u=new (k.constructor)(fine)
    for(let i=0;i<(fine?2:1);i++)u.crate(F.OWN,-.09+i*.13,-.135,-.105,.08,.085,.09,'kt')
    for(const [f,q] of u.bins)k.put(f,t?q.map(v=>{[v[0],v[2]]=[v[2],v[0]];[v[3],v[5]]=[v[5],v[3]]}).reversed().reversed():q)
  }
  k.put(F.OWN,crate([0,0,0],[.15,.2,.26]).turned(1,TAU/8).moved(-.02,-.17,-.02))
}
export function* edges(){
  const wall=[[0,0,0],[5.2,.75,.32]]
  yield* pair('parapetStone',...wall,stoneParapet,{reach:.3})
  yield* pair('parapetMetal',...wall,metalParapet,{reach:.3})
  yield* pair('parapetScupper',...wall,scupper,{reach:.2})
  yield* pair('cornerStone',[0,0,0],[.56,.95,.56],stoneCorner,{reach:.25})
  yield* pair('cornerMetal',[0,0,0],[.5,.75,.5],metalCorner,{reach:.2})
  yield* pair('roofRim',[0,0,0],[5.25,.33,.68],cornice,{reach:.3})
  yield* pair('corniceCorner',[0,0,0],[.68,.33,.68],corniceCorner,{reach:.3})
}
