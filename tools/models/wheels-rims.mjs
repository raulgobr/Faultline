import {FINISH as F} from '../../src/game/finishes.js'
import {lathe,mix} from '../../src/game/automotive-mesh.js'
import {TAU,along,polar,ccw,circle,gate,outline,dished,bevels,walls,floor,nut,nutTop,stud,lug,asFace,asHub,laid} from './wheels-shared.mjs'

// Rims of the cars, .23 m from the axle to the seat of the tyre and .215 m
// wide. A rim is cast in one piece: a dished face, openings between the spokes
// with bevelled edges and deep flanks, and the barrel behind. The brake shows
// through the openings and stands still, see wheels-brakes.mjs.
// The face reaches under the flange, which hides the seam between the two.
const EDGE=.2165,FACE=EDGE+.003,HUB=.064,FIVE=TAU/5
const spread=(n,make)=>along(n,i=>make(TAU*i/n))

// The flange, then down the inside to the well in which the tyre is fitted.
const lip=(finish,inside=F.GREY)=>[[finish,lathe([[.2368,.0885],[.2345,.0938],[.2222,.0945],[EDGE,.0905]],40)],
  [inside,lathe([[EDGE,.0905],[.2085,.076],[.2,.03],[.2045,-.088]],20)]]
const bars=(x,w,l)=>[[x-w,-l],[x+w,-l],[x+w,l],[x-w,l]]
// The middle: a cap with three bars as a mark of our own, and five nuts, either
// at the bottom of deep pockets or open on the face.
function centre({height,cap=F.PLASTIC,ring=F.CHROME,nuts=F.STEEL,sunk=.02,size=.0085,pitch=.0555,tall=0}){
  const y=height(0)+tall,holes=[],out=[
    [ring,lathe([[.0345,height(.034)-.002],[.0335,y+.003],[.0295,y+.0036]],18)],[cap,lathe([[.0295,y+.0036],[.028,y+.0022],[.014,y+.0042],[0,y+.0046]],18)]]
  for(const k of [-1,0,1])out.push([ring,floor(bars(k*.0075,.0021,k?.0085:.013),y+.0047)])
  for(let i=0;i<5;i++){
    const a=FIVE*(i+.5),base=height(pitch)-sunk
    if(!sunk){out.push([nuts,nut(pitch,a,base,size,size*1.5)]);continue}
    const hole=circle(pitch,a,size*1.5)
    holes.push(hole)
    out.push([F.GLOSS_BLACK,walls(hole,height,sunk,{bevel:.0008,draft:.0006})],[F.GLOSS_BLACK,floor(hole,base)],[nuts,stud(pitch,a,nutTop(base,size,sunk*.86),6)])
  }
  return {out,holes}
}
// gates: the openings. grooves: hollows in the face that go down `depth`.
function cast({height,gates,grooves=[],depth=.009,deep=.036,face,flank=face,rim=face,bottom=0,rows=1,n=20,hub={},stem=FIVE*.5}){
  const {out,holes}=centre({height,...hub})
  out.push([face,dished(FACE,.0295,height,[...gates,...holes,...grooves],{n,rows})],...lip(rim))
  for(const g of gates)out.push([face,bevels(g,height)],[flank,walls(g,height,deep)])
  if(bottom)out.push([F.GAP,lathe([[EDGE-.004,height(EDGE)-bottom],[.12,height(.12)-bottom]],20)])
  for(const g of grooves)out.push([flank,walls(g,height,depth,{bevel:.001,draft:.003})],[flank,floor(g,r=>height(r)-depth+.001)])
  // Valve, and the weight that balances the wheel.
  out.push([F.RUBBER,stud(.2045,stem,[[.0052,.05],[.0046,.068],[.0036,.072]],6)],[F.STEEL,stud(.2045,stem,[[.0036,.071],[.0036,.08],[0,.0805]],6)],
    [F.STEEL,lug(.2,stem+2.1,.03,[.004,.016,.05])])
  return out
}
const dish=(low,high,power=1.6)=>r=>low+(high-low)*(Math.max(0,r-HUB)/(EDGE-HUB))**power
const profile=rows=>r=>{
  for(let i=1;i<rows.length;i++)if(r>=rows[i][0])return mix(rows[i][1],rows[i-1][1],Math.min(1,(r-rows[i][0])/(rows[i-1][0]-rows[i][0])))
  return rows.at(-1)[1]
}

const designs={
  // Five pairs of slim spokes: the everyday alloy wheel.
  alloy:()=>cast({height:dish(.071,.0895),face:F.TINT,gates:[
    ...spread(5,a=>gate(a-.19,a+.19,.029,.029,.085,.2035,{inner:.004,outer:.007})),
    ...spread(5,a=>gate(a+.19,a+FIVE-.19,.029,.029,.082,.2035,{arc:2,inner:.02,outer:.012}))]}),
  // Ten fine spokes with turned faces and dark flanks.
  multi:()=>cast({height:dish(.066,.0905,1.3),face:F.TINT,flank:F.GLOSS_BLACK,hub:{ring:F.ALUMINIUM},stem:TAU/20,
    gates:spread(10,a=>gate(a,a+TAU/10,.0215,.0215,.078,.2045,{inner:.012,outer:.01}))}),
  // Five broad arms, each with a dark groove down the middle.
  star:()=>cast({height:dish(.074,.0895,1.4),face:F.ALUMINIUM,flank:F.GLOSS_BLACK,hub:{ring:F.ALUMINIUM,size:.0095},
    gates:spread(5,a=>gate(a,a+FIVE,.062,.062,.09,.2045,{arc:2,inner:.026,outer:.014})),
    grooves:spread(5,a=>outline([[polar(.098,a-.03),.003],[polar(.196,a-.058),.005],[polar(.196,a+.058),.005],[polar(.098,a+.03),.003]]))}),
  // Seven black pairs with a bright flange and a red ring, for the fast ones.
  sport:()=>cast({height:dish(.058,.0915,1.25),face:F.GLOSS_BLACK,rim:F.ALUMINIUM,hub:{ring:F.RED,cap:F.GLOSS_BLACK,nuts:F.CHROME},stem:TAU/14,gates:[
    ...spread(7,a=>gate(a-.125,a+.125,.0195,.0195,.1,.2045,{inner:.003,outer:.005})),
    ...spread(7,a=>gate(a+.125,a+TAU/7-.125,.0195,.0195,.08,.2045,{inner:.012,outer:.009}))]}),
  // A painted plastic cover over a plain steel wheel, with moulded nuts.
  cover:()=>cast({height:profile([[.2165,.0905],[.208,.0935],[.15,.1],[.139,.1],[.134,.0945],[.07,.092],[0,.092]]),rows:[FACE,.208,.15,.139,.134,.07,.0295],
    face:F.TINT,bottom:.016,deep:.014,stem:TAU/18,hub:{sunk:0,nuts:F.TINT,size:.0098,ring:F.TINT,cap:F.TINT,tall:.004},
    gates:spread(9,a=>gate(a-.1,a+.1,-.024,-.024,.153,.199,{inner:.008,outer:.008}))}),
  // Pressed steel with oval vents, for vans, taxis and the police.
  pressed:()=>cast({height:profile([[.2165,.0905],[.2095,.074],[.2,.061],[.188,.055],[.17,.0555],[.132,.0715],[.1,.07],[.084,.065],[0,.065]]),
    rows:[FACE,.2095,.188,.17,.132,.1,.084,.0295],face:F.OWN,flank:F.DARK_STEEL,deep:.011,n:24,stem:TAU/28,hub:{sunk:0,size:.0105,ring:F.CHROME,cap:F.CHROME,tall:.016},
    gates:spread(14,a=>ccw(along(8,k=>{
      const t=TAU*k/8
      return polar(.1745+.0125*Math.sin(t),a+.0165*Math.cos(t)/.1745)
    })))})
}
// What stands around the brakes, for their occlusion.
export const barrel=()=>laid(lip(F.GREY),asHub)
export const rims=Object.keys(designs)
export const rim=name=>laid(designs[name](),asFace)
