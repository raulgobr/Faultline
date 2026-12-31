import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,soft,face,prism,moulding,rod,beam,pipe,field,disc,ball,turnedOn,hoop,dice,range,sides,TAU} from './hills-tools.mjs'
import {lantern,casing,sash} from './hills-joinery.mjs'

// Pieces of the brick villas: the portico with a balcony on it, the glass room
// at the back, the gable with its round window. OWN is the brick of the house.
export const PORTICO={w:3.7,h:3.1,d:2.2}
function pillar(bag,x,z,h){
  bag.put(F.STONE,box(x,.34,z,.4,.16,.4,'b')).put(F.WHITE,turnedOn([[.165,.42],[.17,.46],[.14,.5],[.14,.52],[.12,.55],[.12,.55],[.122,1.2],[.105,h-.32],[.105,h-.32],[.122,h-.31],[.122,h-.28],[.105,h-.26],[.105,h-.2],[.15,h-.12],[.15,h-.1]],18,x,0,z),box(x,h-.05,z,.34,.1,.34,'t'))
}
function balustrade(bag,a,b,y,n){
  const [x0,z0]=a,[x1,z1]=b,at=t=>[x0+(x1-x0)*t,z0+(z1-z0)*t]
  bag.put(F.WHITE,beam([x0,y+.72,z0],[x1,y+.72,z1],.13,.07),beam([x0,y+.09,z0],[x1,y+.09,z1],.11,.07))
  for(let i=0;i<n;i++){const [x,z]=at((i+.5)/n);bag.put(F.WHITE,turnedOn([[.026,.12],[.026,.17],[.018,.19],[.046,.3],[.042,.38],[.018,.52],[.018,.56],[.03,.6],[.03,.69]],6,x,y,z))}
}
function portico(){
  const bag=new Bag(),{w,h,d}=PORTICO,z=d/2,x=1.62,roof=2.78
  // Two wide steps of stone, a floor of slabs, a mat of iron.
  bag.put(F.STONE,...range(3,i=>soft(-1.22+i*1.22,.13,0,1.21,.26,d,.012,'b')),soft(0,.07,z+.2,w-.2,.14,.42,.012,'b'),soft(0,.2,z-.02,w+.12,.05,.1,.01,''))
  for(const s of sides){
    pillar(bag,s*x,z-.28,roof)
    // The half column on the wall behind.
    bag.put(F.WHITE,box(s*x,(.26+roof)/2,-z+.06,.26,roof-.26,.12,'ntb'),box(s*x,.36,-z+.08,.32,.2,.16,'nb'),box(s*x,roof-.08,-z+.08,.32,.12,.16,'n'))
  }
  // Beam, a row of dentils, cornice.
  const ring=(y,high,out)=>bag.put(F.WHITE,box(0,y,z-.28+out/2,w-.08+out*2,high,.3+out),...sides.map(s=>box(s*(x+out/2),y,-.14,.3+out,high,d-.3)))
  ring(roof+.12,.24,0);ring(roof+.32,.05,.14);ring(roof+.39,.08,.2)
  bag.put(F.WHITE,box(0,roof+.06,-.1,w-.3,.04,d-.4,'t'),box(0,roof+.4,-.1,w,.05,d-.1),...range(23,i=>box(-w/2+.09+i*.16,roof+.27,z-.02,.08,.06,.09,'nt')),...sides.flatMap(s=>range(12,i=>box(s*(w/2+.02),roof+.27,-z+.2+i*.16,.09,.06,.08,'t'))))
  bag.put(F.GREY,box(0,roof+.435,-.1,w-.1,.012,d-.2,'nlrfb'))
  // The balcony above: four posts with balls, turned balusters between.
  const y=roof+.43
  for(const s of sides)for(const t of [z-.16,-z+.1])bag.put(F.WHITE,box(s*(x+.08),y+.42,t,.18,.84,.18,'b'),box(s*(x+.08),y+.86,t,.24,.06,.24),ball(s*(x+.08),y+.98,t,.095,12,8))
  balustrade(bag,[-x,z-.16],[x,z-.16],y,14)
  for(const s of sides)balustrade(bag,[s*(x+.08),z-.24],[s*(x+.08),-z+.18],y,7)
  // A lamp on a chain, two box trees in tubs.
  bag.put(F.BLACK,rod([0,roof+.04,.1],[0,roof-.28,.1],.006,5),turnedOn([[.0,.0],[.11,-.05],[.1,-.07]],8,0,roof-.26,.1),turnedOn([[.075,0],[.08,.02],[0,.02]],8,0,roof-.6,.1),...range(4,i=>rod([Math.sin(i*1.571+.785)*.1,roof-.33,.1+Math.cos(i*1.571+.785)*.1],[Math.sin(i*1.571+.785)*.07,roof-.59,.1+Math.cos(i*1.571+.785)*.07],.006,4))).put(F.LAMP,ball(0,roof-.46,.1,.05,8,6))
  const roll=dice(9)
  for(const s of sides){
    const cx=s*1.12,cz=-z+.42
    bag.put(F.WOOD,box(cx,.45,cz,.4,.38,.4,'b')).put(F.BLACK,box(cx,.33,cz,.415,.03,.415,'tb'),box(cx,.6,cz,.415,.03,.415,'tb')).put(F.SOIL,box(cx,.642,cz,.36,.004,.36,'nlrfb')).put(F.WOOD,rod([cx,.6,cz],[cx,1,cz],.02,6)).put(F.LEAF,ball(cx,1.12,cz,.25,12,9))
    for(let i=0;i<70;i++){
      const a=roll()*TAU,b=Math.acos(roll()*2-1),r=.25+roll()*.03,n=[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)],p=[cx+n[0]*r,1.12+n[1]*r,cz+n[2]*r],l=.035+roll()*.02,c=Math.cos(i),e=Math.sin(i)
      bag.put(F.LEAF,face([p[0]-c*l,p[1]-l*.4,p[2]-e*l],[p[0]+e*l*.5,p[1]+l*.2,p[2]-c*l*.5],[p[0]+c*l,p[1]+l*.6,p[2]+e*l]),face([p[0]+c*l,p[1]+l*.6,p[2]+e*l],[p[0]+e*l*.5,p[1]+l*.2,p[2]-c*l*.5],[p[0]-c*l,p[1]-l*.4,p[2]-e*l]))
    }
  }
  return bag
}
const plainPortico=()=>{
  const {w,h,d}=PORTICO,bag=new Bag().put(F.STONE,box(0,.13,0,w,.26,d,'b')).put(F.WHITE,box(0,2.98,0,w+.3,.36,d+.2),...sides.map(s=>rod([s*1.62,.26,d/2-.28],[s*1.62,2.8,d/2-.28],.125,8)))
  return bag.put(F.WHITE,box(0,3.93,d/2-.16,w-.2,.09,.12),...sides.map(s=>box(s*1.7,3.93,0,.12,.09,d-.2)),...sides.flatMap(s=>[box(s*1.7,3.6,d/2-.16,.18,.84,.18),box(s*1.7,3.6,-d/2+.1,.18,.84,.18)]),...range(9,i=>box(-1.45+i*.3625,3.55,d/2-.16,.07,.7,.07,'tb')))
}

// ---- the glass room ----
export const SUNROOM={w:3.6,h:2.6,d:2.4}
function sunroom(rich=true){
  const bag=new Bag(),{w,h,d}=SUNROOM,z=d/2,low=.55,eave=2.05,top=2.6
  bag.put(F.OWN,box(0,low/2,z-.06,w,low,.12,'b'),...sides.map(s=>box(s*(w/2-.06),low/2,0,.12,low,d,'b'))).put(F.STONE,box(0,low+.02,z-.05,w+.08,.05,.2),...sides.map(s=>box(s*(w/2-.05),low+.02,0,.2,.05,d+.04)),box(0,.03,0,w-.2,.06,d-.2,'b'))
  // Glazing bars at the front, at the sides and over the head.
  const n=6,m=4,bar=.045
  bag.put(F.WHITE,...range(n+1,i=>box(-w/2+.05+i*(w-.1)/n,(low+eave)/2,z-.05,bar,eave-low,.06,'tb')),box(0,eave,z-.05,w,.1,.1),box(0,eave-.42,z-.05,w,.04,.05),...sides.flatMap(s=>[box(s*(w/2-.05),eave,0,.1,.1,d),...range(m+1,i=>{const t=i/m,zz=-z+.03+t*(d-.08);return box(s*(w/2-.05),(low+eave+(1-t)*(top-eave))/2,zz,.06,eave-low+(1-t)*(top-eave),bar,'tb')}),beam([s*(w/2-.05),top,-z],[s*(w/2-.05),eave+.03,z],.07,.08)]))
  bag.put(F.WHITE,...range(n-1,i=>beam([-w/2+.05+(i+1)*(w-.1)/n,top,-z],[-w/2+.05+(i+1)*(w-.1)/n,eave+.03,z],bar,.06)),box(0,top+.02,-z+.03,w+.06,.1,.08))
  const pane=(...p)=>bag.put(F.CLEAR,face(...p),face(...p.slice().reverse()))
  pane([-w/2,low,z-.05],[w/2,low,z-.05],[w/2,eave,z-.05],[-w/2,eave,z-.05]);pane([-w/2,eave+.03,z],[w/2,eave+.03,z],[w/2,top,-z],[-w/2,top,-z])
  for(const s of sides)pane([s*(w/2-.05),low,-z],[s*(w/2-.05),low,z],[s*(w/2-.05),eave,z],[s*(w/2-.05),top,-z])
  if(!rich)return bag
  // Crest of the ridge, gutter, handles, and what one sees inside: a wicker
  // chair, a table with a pot, a palm.
  bag.put(F.WHITE,...range(18,i=>prism([[-.05,0],[.05,0],[0,.13]],-.008,.008).moved(-w/2+.1+i*.2,top+.07,-z+.04)),moulding([[z+.09,eave+.04],[z+.08,eave-.05],[z,eave-.06]],-w/2,w/2))
  const c=[-.8,0,-.1]
  bag.put(F.ROPE,...range(7,i=>hoop(0,0,0,.27+Math.abs(i-3)*.012,.014,16,4).turned(0,Math.PI/2).moved(c[0],.1+i*.055,c[2])),box(c[0],.44,c[2],.5,.04,.5),...range(9,i=>{const a=(i-4)*.32;return beam([c[0]+Math.sin(a)*.27,.42,c[2]-Math.cos(a)*.27],[c[0]+Math.sin(a)*.33,.98-Math.abs(i-4)*.05,c[2]-Math.cos(a)*.36],.02,.02)})).put(F.CREAM,field(0,0,0,.46,.46,.08,.12).turned(0,-Math.PI/2).moved(c[0],.46,c[2]))
  bag.put(F.WHITE,turnedOn([[.2,.06],[.2,.08],[.03,.1],[.03,.68],[.3,.7],[.3,.72],[0,.72]],16,.05,0,.2)).put(F.BLUE,turnedOn([[0,0],[.06,0],[.08,.09],[.05,.15],[.06,.17],[.05,.17]],10,.05,.72,.2)).put(F.TERRACOTTA,turnedOn([[0,.06],[.15,.06],[.2,.42],[.22,.42],[.22,.48],[.18,.48],[.18,.42],[0,.42]],14,1.15,0,-.3)).put(F.WOOD,rod([1.15,.4,-.3],[1.13,1.2,-.3],.035,7,false,.02))
  for(let i=0;i<13;i++){
    const a=i*2.4,l=.62+(i%3)*.1,dir=[Math.cos(a),Math.sin(a)],spine=range(6,k=>{const t=k/5;return [1.13+dir[0]*l*t,1.2+.42*Math.sin(t*2.4)*(1-t*.55)-(t*t)*.22,-.3+dir[1]*l*t]})
    for(let k=0;k<5;k++)for(const s of sides){const p=spine[k],q=spine[k+1],e=[q[0]-dir[1]*s*.1+dir[0]*.06,q[1]-.07,q[2]+dir[0]*s*.1+dir[1]*.06];bag.put(F.LEAF,face(p,q,e),face(e,q,p))}
  }
  return bag
}
// ---- a gable of brick ----
// With a round window in a ring of cut stone and a course that steps along the slopes.
export const BRICKS={w:10.4,h:3.1,t:.16}
function brickGable(rich=true){
  const bag=new Bag(),{w,h,t}=BRICKS,z=t/2
  bag.put(F.OWN,prism([[-w/2,0],[w/2,0],[0,h]],-z,z,rich?'':'b'))
  if(!rich)return bag.put(F.WHITE,disc(0,1.25,z,.56,10,.05)).put(F.WINDOW,disc(0,1.25,z+.05,.42,10,.01))
  bag.put(F.STONE,...range(16,i=>{const a=i/16*TAU,b=a+TAU/16-.03,o=i%4?.6:.68,q=(r,c)=>[Math.sin(c)*r,1.25+Math.cos(c)*r];return prism([q(.44,a),q(.44,b),q(o,b),q(o,a)].reverse(),z,z+.05,'n')}))
  bag.put(F.WINDOW,disc(0,1.25,z,.45,24,.012)).put(F.WHITE,hoop(0,1.25,z+.02,.43,.026,24,6),box(0,1.25,z+.022,.86,.035,.03,'nlr'),box(0,1.25,z+.021,.035,.86,.03,'ntb'))
  // Bricks set out below the roof, and a band over the storey.
  const long=Math.hypot(w/2,h),n=34
  for(const s of sides)for(let i=1;i<n;i++){const u=i/n,x=s*w/2*(1-u),y=h*u-.2;if(y>.06)bag.put(F.OWN,box(x,y,z+.03,.11,.13,.06,'n'))}
  bag.put(F.STONE,moulding([[z,.16],[z+.07,.13],[z+.07,.06],[z+.02,0]],-w/2,w/2))
  for(const s of sides)bag.put(F.WHITE,prism([[s*w/2,0],[0,h],[0,h-.2],[s*(w/2-.2*w/2/h),0]],z,z+.075,'n'))
  return bag.put(F.BLACK,...sides.map(s=>prism(range(8,i=>[s*2.2+Math.sin(i/8*TAU)*.13,.9+Math.cos(i/8*TAU)*.13]).reverse(),z,z+.03,'n')))
}
export function* villas(){
  const shade={reach:.2,strength:.35},on=(w,h,d)=>({p:[0,h/2,0],s:[w,h,d]})
  yield {name:'hillPortico',box:on(PORTICO.w,PORTICO.h,PORTICO.d),parts:plainPortico().parts,shade:false}
  yield {name:'hillPortico+',box:on(PORTICO.w,PORTICO.h,PORTICO.d),parts:portico().parts,shade}
  yield {name:'hillSunroom',box:on(SUNROOM.w,SUNROOM.h,SUNROOM.d),parts:sunroom(false).parts,shade:false}
  yield {name:'hillSunroom+',box:on(SUNROOM.w,SUNROOM.h,SUNROOM.d),parts:sunroom().parts,shade}
  yield {name:'hillGableBrick',box:on(BRICKS.w,BRICKS.h,BRICKS.t),parts:brickGable(false).parts,shade:false}
  yield {name:'hillGableBrick+',box:on(BRICKS.w,BRICKS.h,BRICKS.t),parts:brickGable().parts,shade:false}
}
export {lantern,casing,sash}
