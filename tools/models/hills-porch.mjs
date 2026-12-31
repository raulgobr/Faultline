import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,soft,face,prism,moulding,rod,beam,pipe,field,disc,ball,turnedOn,hoop,dice,range,sides} from './hills-tools.mjs'
import {casing,sash,lantern} from './hills-joinery.mjs'

// Porches of Fernhill: four kinds of posts, railings, the floor with its steps,
// and what stands on it. All stand on y=0 around their own middle.
const POST=2.2
function brackets(bag,y,reach=.34,z=0){
  // Sawn brackets under the beam, on both sides of a post.
  for(const s of sides){
    const curve=range(6,i=>{const a=i/5*Math.PI/2;return [s*(.05+reach*(1-Math.cos(a))*.96),y-reach*(1-Math.sin(a))]})
    for(let i=0;i<5;i++){
      const [a,b]=[curve[i],curve[i+1]]
      bag.put(F.WHITE,beam([a[0],a[1],z],[b[0],b[1],z],.035,.05,'e'))
    }
    bag.put(F.WHITE,ball(s*(.05+reach*.42),y-reach*.3,z,.032,6,3),box(s*(reach*.5+.05),y-.012,z,reach,.03,.04,'t'))
  }
}
function turnedPost(){
  const bag=new Bag(),low=-POST/2
  bag.put(F.WHITE,box(0,low+.05,0,.17,.1,.17,'b'),box(0,low+.42,0,.13,.66,.13,'b'),box(0,low+1.98,0,.13,.44,.13),box(0,low+2.13,0,.19,.05,.19),
    turnedOn([[.065,.74],[.05,.78],[.036,.8],[.062,.84],[.062,.86],[.036,.9],[.053,1.15],[.036,1.62],[.06,1.66],[.06,1.68],[.04,1.72],[.065,1.77]].map(([r,y])=>[r,y+low]),9))
  brackets(bag,POST/2)
  return bag
}
function column(){
  const bag=new Bag(),low=-POST/2
  bag.put(F.WHITE,box(0,low+.05,0,.29,.1,.29,'b'),box(0,-low-.04,0,.29,.08,.29),
    turnedOn([[.14,.1],[.14,.13],[.12,.15],[.12,.17],[.105,.19],[.105,.19],[.108,.9],[.094,1.9],[.094,1.9],[.108,1.91],[.108,1.93],[.094,1.95],[.094,1.99],[.13,2.06],[.135,2.08],[.135,2.12]].map(([r,y])=>[r,y+low]),12))
  return bag
}
// A pier of stone with a tapering box on it, as bungalows have them.
function pier(){
  const bag=new Bag(),low=-POST/2,roll=dice(5),high=.92
  bag.put(F.STONE,box(0,low+high/2,0,.4,high,.4,'tb'))
  for(let k=0;k<4;k++)for(let i=0;i<3;i++)for(const x of sides){
    const wide=.19+(roll()-.5)*.05*x,y=low+(i+.5)*high/3,f=new Bag().put(F.STONE,field(x*(.2-wide/2),y,.2,wide-.012,high/3-.014,.022+roll()*.014,.014))
    bag.with(f,m=>m.turned(1,k*Math.PI/2))
  }
  bag.put(F.CONCRETE,box(0,low+high+.03,0,.5,.06,.5)).put(F.WHITE,box(0,low+high+.09,0,.33,.07,.33,'b'))
  const a=.14,b=.095,y0=low+high+.12,y1=-low-.1
  for(let k=0;k<4;k++)bag.with(new Bag().put(F.WHITE,face([-a,y0,a],[a,y0,a],[b,y1,b],[-b,y1,b]),field(0,(y0+y1)/2-.02,(a+b)/2+.0,.12,(y1-y0)*.76,.006,.012)),m=>m.turned(1,k*Math.PI/2))
  return bag.put(F.WHITE,box(0,y1+.02,0,.27,.06,.27),box(0,y1+.075,0,.33,.05,.33))
}
function squarePost(){
  const bag=new Bag(),low=-POST/2
  bag.put(F.WHITE,box(0,0,0,.13,POST,.13,'tb'),box(0,low+.09,0,.2,.18,.2,'b'),box(0,low+.2,0,.165,.05,.165),box(0,-low-.06,0,.19,.06,.19))
  for(const s of sides)bag.put(F.WHITE,beam([s*.06,-low-.55,0],[s*.5,-low-.06,0],.07,.09))
  return bag
}
// One bay of railing: moulded handrail, foot rail, square balusters.
const RAIL={w:2.2,h:.8}
function railing(turned){
  const bag=new Bag(),{w,h}=RAIL,n=turned?13:17,top=h/2
  bag.put(F.WHITE,moulding([[-.035,top-.045],[-.045,top-.02],[-.03,top],[.03,top],[.045,top-.02],[.035,top-.045],[-.035,top-.045]],-w/2,w/2),box(0,top-.07,0,w,.05,.045,'t'),box(0,-top+.1,0,w,.06,.055))
  for(let i=0;i<n;i++){
    const x=-w/2+(i+.5)*w/n
    if(turned)bag.put(F.WHITE,turnedOn([[.018,-.27],[.018,-.18],[.011,-.13],[.022,-.01],[.011,.18],[.018,.3]],4,x,0,0))
    else bag.put(F.WHITE,box(x,.01,0,.032,h-.2,.032,'tb'))
  }
  return bag.put(F.WHITE,box(0,-top+.035,0,.06,.07,.05))
}
const plainRail=()=>new Bag().put(F.WHITE,box(0,RAIL.h/2-.05,0,RAIL.w,.09,.07),box(0,-RAIL.h/2+.1,0,RAIL.w,.06,.05),...range(9,i=>box(-RAIL.w/2+(i+.5)*RAIL.w/9,0,0,.05,RAIL.h-.15,.03,'tb')))

// ---- the floor ----
const DECK={w:7,h:.24,d:2.1}
function deck(){
  const bag=new Bag(),{w,h,d}=DECK,n=50,s=w/n,y=h/2,roll=dice(12)
  for(let i=0;i<n;i++){
    const x=-w/2+(i+.5)*s,out=d/2+.03+roll()*.004
    bag.put(F.WOOD_TINT,face([x-s/2+.004,y,out],[x+s/2-.004,y,out],[x+s/2-.004,y,-d/2],[x-s/2+.004,y,-d/2]),face([x-s/2+.004,y-.03,out],[x+s/2-.004,y-.03,out],[x+s/2-.004,y,out],[x-s/2+.004,y,out]))
  }
  bag.put(F.GAP,box(0,y-.012,0,w,.01,d,'nlrfb'),box(0,-.02,d/2-.05,w,h-.06,.01,'nlrtb'))
  // A rim, and laths laid crosswise over the dark below.
  bag.put(F.WHITE,box(0,y-.06,d/2-.01,w,.06,.03,'n'),...sides.map(k=>box(k*(w/2-.02),0,0,.05,h-.03,d,'nb')))
  const m=46
  for(let i=0;i<m;i++)for(const k of sides){
    const x=-w/2+(i+.5)*w/m
    bag.put(F.WHITE,face([x-k*.07-.014,-y,d/2-.03+k*.003],[x-k*.07+.014,-y,d/2-.03+k*.003],[x+k*.07+.014,y-.08,d/2-.03+k*.003],[x+k*.07-.014,y-.08,d/2-.03+k*.003]))
  }
  return bag
}
const plainDeck=()=>new Bag().put(F.OWN,box(0,DECK.h/2-.02,0,DECK.w,.04,DECK.d,'nb')).put(F.WHITE,box(0,-.02,0,DECK.w,DECK.h-.04,DECK.d-.04,'nt'))
const STEP={w:1.7,h:.18,d:.6}
function steps(){
  const bag=new Bag(),{w,h,d}=STEP
  for(const [y,z,k] of [[h/2,-d*.22,.34],[-.01,d*.24,.34]])bag.put(F.WOOD_TINT,...range(3,i=>soft(0,y-.018,z+(i-1)*k/3,w,.036,k/3-.008,.005,'n')))
    .put(F.WHITE,box(0,(y-.04-h/2)/2-.0,z+k/2-.03,w-.06,y-.036+h/2,.02,'n'))
  for(const s of sides)bag.put(F.WHITE,prism([[-d/2,-h/2],[d/2,-h/2],[d/2,-h/2+.05],[0,h/2-.02],[-d/2,h/2-.02]].map(([a,b])=>[a,b]),-.02,.02).turned(1,-Math.PI/2).moved(s*(w/2-.02),0,0))
  // Iron handrails with a curl at the end.
  for(const s of sides){
    const x=s*(w/2+.05)
    bag.put(F.BLACK,pipe([[x,-h/2,.3],[x,.82,.3],[x,.98,-.3],[x,-h/2+.3,-.3]],.014,6),pipe([[x,.82,.3],[x,.8,.38],[x,.74,.4],[x,.71,.36]],.012,5),...range(3,i=>rod([x,-h/2,.18-i*.14],[x,.84+i*.035,.18-i*.14],.007,4)))
  }
  return bag
}
const plainSteps=()=>new Bag().put(F.OWN,box(0,0,-.13,STEP.w,STEP.h,.34,'nb'),box(0,-.05,.14,STEP.w,.08,.3,'nb'))
// ---- what stands on a porch ----
function settee(){
  const bag=new Bag()
  for(let i=0;i<4;i++)bag.put(F.WOOD,soft(0,.43,-.16+i*.125,1.5,.03,.11,.006,''))
  for(let i=0;i<3;i++)bag.put(F.WOOD,soft(0,.62+i*.14,-.25-i*.03,1.5,.105,.028,.006,''))
  for(const s of sides)bag.put(F.WOOD,box(s*.7,.21,.2,.06,.42,.06),beam([s*.7,0,-.18],[s*.7,.95,-.32],.06,.06),box(s*.7,.62,-.02,.08,.035,.56),box(s*.7,.52,.2,.05,.2,.05),box(s*.7,.18,0,.035,.05,.4))
  // Two cushions.
  for(const [x,f] of [[-.42,F.RED],[.42,F.CLOTH]])bag.put(f,...sides.map(k=>{const m=field(0,0,0,.4,.38,.07,.13);return (k>0?m:m.turned(1,Math.PI)).turned(0,-.3).moved(x,.67,-.14)}))
  return bag
}
function potPlant(){
  const bag=new Bag(),roll=dice(31)
  bag.put(F.TERRACOTTA,turnedOn([[.0,0],[.12,0],[.12,0],[.17,.27],[.19,.27],[.19,.34],[.165,.34],[.16,.3]],12)).put(F.SOIL,disc(0,0,0,.16,10,.002).turned(0,-Math.PI/2).moved(0,.31,0))
  for(let i=0;i<34;i++){
    const a=roll()*6.28,r=.05+roll()*.22,y=.36+roll()*.36,l=.07+roll()*.05,c=Math.cos(a),s=Math.sin(a),p=[c*r,y,s*r]
    const q=[p[0]-s*l*.5,p[1]+.02,p[2]+c*l*.5],t=[p[0]+c*l,p[1]+.05-roll()*.1,p[2]+s*l],u=[p[0]+s*l*.5,p[1]+.02,p[2]-c*l*.5],v=[p[0]-c*l*.4,p[1]-.02,p[2]-s*l*.4]
    bag.put(F.LEAF,face(v,u,t,q),face(q,t,u,v))
  }
  for(let i=0;i<10;i++){const a=roll()*6.28,r=roll()*.24;bag.put(i%3?F.ORANGE:F.YELLOW,ball(Math.cos(a)*r,.55+roll()*.22,Math.sin(a)*r,.037,5,2))}
  return bag
}
// ---- the garage ----
export const GARAGE={w:4.1,h:2.45,d:6.3,rise:1.25}
const LAP=.14
function lapped(own,w,from,to,z,inset=()=>[-w/2,w/2]){
  const n=Math.round((to-from)/LAP),step=(to-from)/n,list=[],lines=[]
  for(let i=0;i<n;i++){
    const y=from+i*step
    for(const [a,b] of [].concat(inset(y+step/2)).length===2&&typeof inset(y+step/2)[0]==='number'?[inset(y+step/2)]:inset(y+step/2)){
      if(b-a<.06)continue
      list.push(face([a,y,z+.016],[b,y,z+.016],[b,y+step,z+.003],[a,y+step,z+.003]),face([a,y,z],[b,y,z],[b,y,z+.016],[a,y,z+.016]))
      lines.push(face([a,y+step-.011,z+.0066],[b,y+step-.011,z+.0066],[b,y+step,z+.0055],[a,y+step,z+.0055]))
    }
  }
  own.put(F.WOOD_TINT,...list).put(F.GAP,...lines)
}
function door(bag,z){
  const w=2.75,h=2.1,row=h/4
  for(let k=0;k<4;k++){
    const y=(k+.5)*row
    bag.put(F.WHITE,soft(0,y,z+.015,w,row-.008,.03,.006))
    for(let i=0;i<4;i++){
      const x=-w/2+(i+.5)*w/4
      if(k===3)bag.put(F.WINDOW,box(x,y,z+.032,w/4-.13,row-.17,.004,'nlrtb')).put(F.WHITE,...sides.map(s=>box(x+s*(w/8-.055),y,z+.036,.02,row-.13,.014,'ntb')),...sides.map(s=>box(x,y+s*(row/2-.075),z+.036,w/4-.1,.02,.014,'nlr')),box(x,y,z+.036,.014,row-.17,.01,'ntb'))
      else bag.put(F.WHITE,field(x,y,z+.03,w/4-.12,row-.14,.02,.05))
    }
    if(k)bag.put(F.GAP,box(0,k*row,z+.026,w,.006,.012,'n'))
  }
  bag.put(F.RUBBER,box(0,.012,z+.02,w,.03,.045,'n')).put(F.BLACK,box(0,row*1.5-.12,z+.055,.22,.03,.03,'n'),...sides.map(s=>box(s*.1,row*1.5-.12,z+.04,.025,.05,.03,'n')),
    ...sides.flatMap(s=>[.5,1.5,2.5].map(k=>box(s*(w/2-.09),k*row+row/2,z+.036,.05,.09,.014,'nlrb'))))
}
function garage(){
  const bag=new Bag(),{w,h,d,rise}=GARAGE,z=d/2,half=1.45
  bag.put(F.WOOD_TINT,box(0,h/2,0,w,h,d,'tbf')).put(F.CREAM,...sides.map(s=>box(s*(w/2-.17),h/2,0,.02,h,d-.2,s>0?'rtb':'ltb')),box(0,h/2,-z+.17,w-.3,h,.02,'ntb'))
  // Front: boards around the opening and up into the gable.
  const slant=y=>w/2*(1-(y-h)/rise)
  lapped(bag,w,.3,h+rise-.1,z,y=>y<2.28?[[-w/2,-half],[half,w/2]]:y<h?[[-w/2,w/2]]:[[-slant(y)+.02,slant(y)-.02]])
  bag.put(F.WOOD_TINT,face([-w/2,.0,z],[-half,0,z],[-half,2.3,z],[-w/2,2.3,z]),face([half,0,z],[w/2,0,z],[w/2,2.3,z],[half,2.3,z]),face([-w/2,2.28,z],[w/2,2.28,z],[w/2,h,z],[0,h+rise,z],[-w/2,h,z]),face([w/2,h,-z],[-w/2,h,-z],[0,h+rise,-z]))
  for(const s of sides)bag.with((()=>{const side=new Bag();lapped(side,d-.02,.3,h-.05,0);return side})(),m=>m.turned(1,s*Math.PI/2).moved(s*w/2,0,0))
  bag.with((()=>{const side=new Bag();lapped(side,w-.02,.3,h+rise-.1,0,y=>y<h?[[-w/2+.01,w/2-.01]]:[[-slant(y)+.02,slant(y)-.02]]);return side})(),m=>m.turned(1,Math.PI).moved(0,0,-z))
  bag.put(F.CONCRETE,...sides.map(s=>box(s*(w/2+.012),.15,0,.03,.3,d,s>0?'lnfb':'rnfb')),...sides.map(s=>box(s*(w/2-.29),.15,z+.012,.6,.3,.03,'nb')),box(0,.15,-z-.012,w,.3,.03,'fb'))
  for(const s of sides)for(const t of sides)bag.put(F.WHITE,box(s*(w/2-.06),h/2+.1,t*(z+.02),.16,h-.22,.045),box(s*(w/2+.022),h/2+.1,t*(z-.06),.045,h-.22,.19))
  // Jambs and head around the door, with a small roof of its own.
  bag.put(F.WHITE,...sides.map(s=>box(s*(half+.01),1.12,z-.02,.17,2.24,.16)),box(0,2.24,z-.02,half*2+.2,.2,.17),moulding([[z,2.44],[z+.2,2.4],[z+.2,2.36],[z+.06,2.34]],-half-.18,half+.18,true))
  door(bag,z-.09)
  bag.put(F.STEEL,...sides.map(s=>rod([s*1.42,.05,z-.16],[s*1.42,2.1,z-.16],.02,5)))
  // A lamp on a goose neck over the door, one beside it with the key pad.
  bag.put(F.GREEN,turnedOn([[.03,.1],[.06,.05],[.17,-.02],[.16,-.03],[.05,.03]],10,0,2.86,z+.42)).put(F.BLACK,pipe([[0,2.82,z],[0,3.05,z+.1],[0,3.12,z+.28],[0,2.94,z+.42]],.014,6)).put(F.LAMP,ball(0,2.84,z+.42,.045,5,3))
  bag.put(F.GREY,soft(half+.3,1.35,z+.04,.09,.15,.03,.006)).put(F.SCREEN,box(half+.3,1.39,z+.056,.06,.03,.002,'nlrtb'))
  // A window on either side and the corner of a workshop inside.
  for(const s of sides){
    const pane=new Bag()
    casing(pane,.95,1,{wide:.1})
    sash(pane,-.475,.475,-.5,.5,.03,{cols:2,rows:2,bottom:.06,glass:F.WINDOW})
    bag.with(pane,m=>m.turned(1,s*Math.PI/2).moved(s*w/2,1.55,-.3))
  }
  bag.put(F.WOOD,box(0,.86,-z+.55,2.6,.06,.62),...sides.map(s=>box(s*1.2,.43,-z+.55,.08,.86,.5)),box(0,1.5,-z+.34,2.5,.03,.26)).put(F.RED,box(-.7,1.02,-z+.5,.5,.24,.26))
  return bag
}
const plainGarage=()=>{
  const {w,h,d,rise}=GARAGE,z=d/2,bag=new Bag().put(F.OWN,box(0,h/2,0,w,h,d,'tb'),prism([[-w/2,h],[w/2,h],[0,h+rise]],-z,z,'s'))
  bag.put(F.WHITE,box(0,1.15,z+.02,3.1,2.3,.05,'nb'),...sides.map(s=>box(s*(w/2+.02),1.5,-.3,.05,1.2,1.2,s>0?'l':'r'))).put(F.WHITE,box(0,1.05,z+.05,2.75,2.08,.03,'nb')).put(F.WINDOW,box(0,1.84,z+.067,2.5,.3,.004,'nlrtb'),...sides.map(s=>box(s*(w/2+.05),1.5,-.3,.006,1,.95,s>0?'l':'r')))
  return bag.put(F.CONCRETE,box(0,.12,0,w+.05,.24,d+.05,'tb')).put(F.GAP,...[1,2,3].map(k=>box(0,k*.525,z+.066,2.75,.012,.003,'nlrtb')))
}

export function* porches(){
  const shade={reach:.2,strength:.45},stand=(w,h,d)=>({p:[0,0,0],s:[w,h,d]}),on=(w,h,d)=>({p:[0,h/2,0],s:[w,h,d]})
  const bar=(wide,finish=F.WHITE)=>[[finish,box(0,0,0,wide,POST,wide,'tb')]]
  for(const [name,make,wide] of [['hillPostTurned',turnedPost,.12],['hillColumn',column,.2],['hillPost',squarePost,.13]]){
    yield {name,box:stand(.13,POST,.13),parts:bar(wide),shade:false}
    yield {name:name+'+',box:stand(.13,POST,.13),parts:make().parts,shade}
  }
  yield {name:'hillPier',box:stand(.13,POST,.13),parts:[[F.STONE,box(0,-.63,0,.44,.94,.44,'b')],[F.WHITE,box(0,.5,0,.24,1.3,.24)]],shade:false}
  yield {name:'hillPier+',box:stand(.13,POST,.13),parts:pier().parts,shade}
  yield {name:'hillRail',box:stand(RAIL.w,RAIL.h,.07),parts:plainRail().parts,shade:false}
  yield {name:'hillRail+',box:stand(RAIL.w,RAIL.h,.07),parts:railing(true).parts,shade}
  yield {name:'hillDeck',box:stand(DECK.w,DECK.h,DECK.d),parts:plainDeck().parts,shade:false}
  yield {name:'hillDeck+',box:stand(DECK.w,DECK.h,DECK.d),parts:deck().parts,shade}
  yield {name:'hillStep',box:stand(STEP.w,STEP.h,STEP.d),parts:plainSteps().parts,shade:false}
  yield {name:'hillStep+',box:stand(STEP.w,STEP.h,STEP.d),parts:steps().parts,shade}
  yield {name:'hillSettee',box:on(1.5,1,.6),parts:[[F.WOOD,box(0,.44,0,1.5,.08,.5).add(box(0,.76,-.27,1.5,.42,.05),...sides.map(s=>box(s*.7,.3,0,.07,.6,.5)))]],shade:false}
  yield {name:'hillSettee+',box:on(1.5,1,.6),parts:settee().parts,shade}
  yield {name:'hillPot',box:on(.4,.75,.4),parts:[[F.TERRACOTTA,rod([0,0,0],[0,.33,0],.13,7,true,.18)],[F.LEAF,ball(0,.55,0,.23,7,5)]],shade:false}
  yield {name:'hillPot+',box:on(.4,.75,.4),parts:potPlant().parts,shade}
  const shed={p:[0,GARAGE.h/2,0],s:[GARAGE.w,GARAGE.h,GARAGE.d]}
  yield {name:'hillGarage',box:shed,parts:plainGarage().parts,shade:false}
  yield {name:'hillGarage+',box:shed,parts:garage().parts,shade:{reach:.12,strength:.25}}
}
export {hoop}
