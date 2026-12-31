import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,soft,face,prism,rod,beam,pipe,field,disc,ball,turnedOn,hoop,dice,range,sides,TAU} from './hills-tools.mjs'

// What people have around their houses. Everything stands on y=0 around its own
// middle, the front toward +z; TINT and WOOD_TINT take the colour of the part.

// ---- fences ----
// Pickets with a waist and a pointed head, screwed to two rails.
function pickets(){
  const bag=new Bag(),n=17,roll=dice(3)
  for(let i=0;i<n;i++){
    const x=-1.5+(i+.5)*3/n,lift=(roll()-.5)*.008,y=.86+lift,a=.0475
    bag.put(F.WHITE,prism([[x-a,.06],[x+a,.06],[x+a,y-.07],[x+a*.62,y-.045],[x+a*.98,y-.005],[x,y+.075],[x-a*.98,y-.005],[x-a*.62,y-.045],[x-a,y-.07]],.019,.041))
    bag.put(F.GALVANISED,...[.27,.69].flatMap(v=>sides.map(s=>box(x+s*.022,v+s*.012,.0415,.008,.008,.002,'nlrtb'))))
  }
  for(const y of [.27,.69])bag.put(F.WHITE,box(0,y,0,2.98,.085,.034,'lr'),box(0,y+.043,.004,2.98,.004,.026,'nlrb'))
  for(const s of sides){
    const x=s*1.46
    bag.put(F.WHITE,box(x,.45,-.005,.084,.9,.084,'b'),box(x,.905,-.005,.1,.02,.1),box(x,.925,-.005,.088,.02,.088,'b'))
    for(let k=0;k<4;k++)bag.with(new Bag().put(F.WHITE,face([-.05,.935,.05],[.05,.935,.05],[0,1,0])),m=>m.turned(1,k*Math.PI/2).moved(x,0,-.005))
  }
  return bag
}
// The gate between two of these fences, hung at x=0: pickets under a bow, a
// brace, strap hinges and a thumb latch.
const GATE={w:1.6,h:1}
function gate(){
  const bag=new Bag(),{w}=GATE,n=11,bow=x=>.84+.13*Math.sin(x/w*Math.PI)
  for(let i=0;i<n;i++){
    const x=.05+(i+.5)*(w-.1)/n,a=.045,y=bow(x)
    bag.put(F.WHITE,prism([[x-a,.09],[x+a,.09],[x+a,y-.06],[x+a*.62,y-.035],[x+a*.98,y],[x,y+.07],[x-a*.98,y],[x-a*.62,y-.035],[x-a,y-.06]],.019,.041))
    bag.put(F.GALVANISED,...[.27,.69].flatMap(v=>sides.map(s=>box(x+s*.02,v+s*.012,.0415,.008,.008,.002,'nlrtb'))))
  }
  for(const y of [.27,.69])bag.put(F.WHITE,box(w/2,y,0,w-.04,.085,.034))
  bag.put(F.WHITE,beam([.08,.29,-.002],[w-.08,.67,-.002],.028,.075))
  bag.put(F.BLACK,...[.27,.69].map(y=>prism([[-.02,y-.02],[.42,y-.007],[.46,y],[.42,y+.007],[-.02,y+.02]],.042,.049,'n')),...[.27,.69].map(y=>rod([-.02,y-.05,.045],[-.02,y+.05,.045],.012,7)),
    box(w-.1,.69,.046,.05,.13,.012),rod([w-.1,.7,.05],[w-.1,.7,.1],.008,5),box(w-.02,.72,.03,.14,.018,.014))
  return bag
}
const plainGate=()=>new Bag().put(F.WHITE,...range(9,i=>box(.05+(i+.5)*(GATE.w-.1)/9,.5,.03,.095,.82,.02,'tb')),...[.27,.69].map(y=>box(GATE.w/2,y,0,GATE.w-.04,.085,.034,'lr')))
const PLANKS={w:8.5,h:1.84}
function planks(){
  const bag=new Bag(),{w}=PLANKS,n=58,s=w/n,roll=dice(8)
  for(let i=0;i<n;i++){
    const x=-w/2+(i+.5)*s,a=s/2-.004,y=1.76+(roll()-.5)*.03,z=(roll()-.5)*.008,lean=(roll()-.5)*.006
    bag.put(F.WOOD_TINT,prism([[x-a,.09+roll()*.03],[x+a,.09+roll()*.03],[x+a+lean,y-.03],[x+a*.6+lean,y],[x-a*.6+lean,y],[x-a+lean,y-.03]],z-.01,z+.012,''))
    bag.put(F.RUSTY,...[.42,1.45].flatMap(v=>sides.map(k=>box(x+k*.035,v,z+.0125,.009,.009,.002,'nlrtb'))))
  }
  for(const y of [.42,1.45])bag.put(F.WOOD_TINT,box(0,y,-.035,w,.09,.05,'lr'))
  for(const k of [-1,0,1]){
    const x=k*(w/2-.06)
    bag.put(F.WOOD_TINT,box(x,.91,-.075,.1,1.82,.1,'b')).put(F.DARK_STEEL,box(x,1.835,-.075,.13,.014,.13),box(x,1.848,-.075,.07,.02,.07,'b'))
  }
  return bag
}
const plainPlanks=()=>new Bag().put(F.OWN,box(0,.93,0,PLANKS.w,1.66,.03,'b')).put(F.WOOD_TINT,...[-1,0,1].map(k=>box(k*(PLANKS.w/2-.06),.92,-.07,.1,1.84,.1,'bn')),...[.42,1.45].map(y=>box(0,y,-.035,PLANKS.w,.09,.05,'lr')))

// ---- at the road ----
function mailbox(){
  const bag=new Bag(),arch=(r,y)=>[[-r,y-.1],[r,y-.1],[r,y],...range(7,i=>[Math.cos((i+1)/8*Math.PI)*r,y+Math.sin((i+1)/8*Math.PI)*r]),[-r,y]]
  bag.put(F.WHITE,box(0,.46,0,.09,.92,.09,'b'),beam([0,.62,.03],[0,.9,.2],.05,.05),box(0,.93,.02,.08,.05,.44),box(0,.06,0,.13,.12,.13,'b'),box(0,.9,0,.12,.03,.12))
  bag.put(F.TINT,prism(arch(.105,1.07),-.24,.24),prism(arch(.112,1.07),-.262,-.236),prism(arch(.111,1.07),.225,.236)).put(F.BLACK,box(0,.963,0,.17,.012,.5))
  // The door toward the street, its knob, the flag and the number.
  bag.put(F.CHROME,box(0,1.15,-.268,.03,.05,.012)).put(F.RED,box(.12,1.13,.02,.008,.05,.2),box(.12,1.2,-.05,.008,.13,.06),box(.121,1.13,.1,.018,.025,.025)).put(F.WHITE,...range(3,i=>box(-.107,1.07,.1-i*.07,.004,.07,.035,'r')))
  // A roll of newspaper in its tube below.
  bag.put(F.TINT,hoop(0,.8,-.02,.07,.006,12,4)).put(F.CREAM,rod([0,.8,-.2],[0,.8,.17],.045,9,true)).put(F.GREEN,rod([0,.8,-.02],[0,.8,.0],.0475,9))
  return bag
}
const plainMail=()=>new Bag().put(F.WHITE,box(0,.5,0,.1,1,.1,'tb')).put(F.TINT,box(0,1.07,0,.21,.2,.48),rod([0,1.12,-.24],[0,1.12,.24],.105,8,true)).put(F.RED,box(.12,1.18,-.02,.02,.16,.08))

// Two bins with wheels, one for paper with a blue lid.
function bins(){
  const bag=new Bag()
  for(const s of sides){
    const x=s*.36,body=s>0?F.GREEN:F.GREY,lid=s>0?F.GREEN:F.BLUE,at=m=>m.turned(1,s*.09).moved(x,0,0)
    const one=new Bag(),a=[.21,.24],b=[.28,.31]
    for(let k=0;k<4;k++){
      const [w0,d0,w1,d1]=k%2?[a[1],a[0],b[1],b[0]]:[a[0],a[1],b[0],b[1]]
      one.with(new Bag().put(body,face([-w0,.06,d0],[w0,.06,d0],[w1,.94,d1],[-w1,.94,d1]),...[-.45,0,.45].map(t=>face([w0*t-.012,.16,d0+.022],[w0*t+.012,.16,d0+.022],[w1*t+.012,.8,d1+.004],[w1*t-.012,.8,d1+.004]))),m=>m.turned(1,k*Math.PI/2))
    }
    one.put(body,box(0,.955,0,.6,.045,.66,'b')).put(lid,prism([[-.34,.98],[.33,.98],[.33,1.0],[.1,1.055],[-.3,1.06],[-.34,1.03]],-.3,.3).turned(1,-Math.PI/2),box(0,1.03,.34,.2,.03,.05))
    one.put(F.BLACK,rod([-.27,.96,-.37],[.27,.96,-.37],.016,6),...sides.map(t=>rod([t*.3,.1,-.2],[t*.22,.1,-.2],.1,14,true)),rod([-.25,.1,-.2],[.25,.1,-.2],.012,5)).put(F.GREY,...sides.map(t=>rod([t*.301,.1,-.2],[t*.296,.1,-.2],.05,10,true)))
    one.put(F.WHITE,box(.02,.62,.293,.2,.16,.003,'nlrtb')).put(F.BLACK,box(.02,.65,.2955,.13,.04,.002,'nlrtb'))
    bag.with(one,at)
  }
  return bag
}
const plainBins=()=>new Bag().put(F.GREEN,box(.36,.5,0,.54,.98,.58,'b')).put(F.GREY,box(-.36,.5,0,.54,.98,.58,'b')).put(F.BLUE,box(-.36,1.02,0,.6,.06,.66)).put(F.GREEN,box(.36,1.02,0,.6,.06,.66))

// ---- a bicycle that leans on its stand ----
function bicycle(){
  const bag=new Bag(),r=.335,front=[.53,r],rear=[-.51,r],bottom=[-.07,.28],seat=[-.2,.78],head=[.36,.82],low=[.39,.66]
  for(const [x,y] of [front,rear]){
    bag.put(F.TYRE,hoop(x,y,0,r-.014,.018,20,4)).put(F.ALUMINIUM,hoop(x,y,0,r-.036,.009,20,3),rod([x,y,-.045],[x,y,.045],.018,8,true))
    bag.put(F.STEEL,...range(12,i=>{const a=i/12*TAU,b=a+(i%2?.35:-.35);return rod([x+Math.cos(b)*.017,y+Math.sin(b)*.017,i%2?.025:-.025],[x+Math.cos(a)*(r-.036),y+Math.sin(a)*(r-.036),0],.0014,3)}))
    bag.put(F.BLACK,pipe(range(7,i=>{const a=(x>0?.55:.25)+i/6*(x>0?2.1:2.5);return [x+Math.cos(a)*(r+.022),y+Math.sin(a)*(r+.022),0]}),.012,4))
  }
  const tubeOf=(a,b,k,z=0,w=0)=>rod([a[0],a[1],z],[b[0],b[1],w],k,7)
  bag.put(F.TINT,tubeOf(bottom,seat,.016),tubeOf(seat,head,.015),tubeOf(bottom,low,.018),tubeOf(low,[.345,.87],.02),
    ...sides.flatMap(s=>[tubeOf(rear,bottom,.009,s*.05,s*.02),tubeOf(rear,seat,.008,s*.05,s*.015),tubeOf(front,low,.011,s*.05,s*.018)]))
  bag.put(F.STEEL,tubeOf(seat,[-.235,.93],.012),rod([.345,.87,0],[.33,.96,0],.012,7),pipe([[.29,.99,-.29],[.35,.985,-.18],[.36,.97,0],[.35,.985,.18],[.29,.99,.29]],.011,6))
  bag.put(F.BLACK,...sides.map(s=>rod([.3,.99,s*.3],[.22,.985,s*.31],.016,7,true)),field(-.24,.955,0,.26,.13,.03,.05).turned(0,-Math.PI/2).moved(0,.955,.955),box(-.24,.945,0,.25,.03,.12),...sides.map(s=>box(bottom[0]+s*.12,bottom[1]-s*.11,s*.13,.09,.022,.08)))
  bag.put(F.STEEL,disc(bottom[0],bottom[1],.055,.085,13,.006),...sides.map(s=>beam([bottom[0],bottom[1],s*.075],[bottom[0]+s*.12,bottom[1]-s*.11,s*.09],.016,.022)),disc(rear[0],rear[1],.045,.04,8,.008))
    .put(F.DARK_STEEL,beam([bottom[0],bottom[1]+.083,.058],[rear[0],rear[1]+.038,.05],.007,.01),beam([bottom[0],bottom[1]-.083,.058],[rear[0],rear[1]-.038,.05],.007,.01),rod([-.12,.24,.03],[-.2,.0,.14],.009,5))
  return bag.put(F.REFLECTOR,ball(.45,.86,0,.035,6,3)).put(F.RED_LENS,box(-.33,.72,0,.02,.05,.04)).put(F.ROPE,...range(5,i=>box(.53,.84+i*.035,0,.2+i*.012,.03,.28+i*.012,i<4?'tb':'')))
}
const plainBike=()=>new Bag().put(F.TYRE,...[.53,-.51].map(x=>hoop(x,.335,0,.32,.02,12,3))).put(F.TINT,rod([-.07,.28,0],[-.2,.8,0],.02,4),rod([-.2,.78,0],[.36,.84,0],.018,4),rod([-.07,.28,0],[.39,.66,0],.02,4),rod([.53,.335,0],[.34,.95,0],.018,4),rod([-.51,.335,0],[-.2,.78,0],.014,4))

// ---- fire and food ----
function grill(){
  const bag=new Bag(),bowl=range(6,i=>[Math.sin(i/5*Math.PI/2)*.29,.62+(1-Math.cos(i/5*Math.PI/2))*.24]),lid=range(6,i=>[Math.cos(i/5*Math.PI/2)*.295,.87+Math.sin(i/5*Math.PI/2)*.22])
  bag.put(F.BLACK,turnedOn(bowl,14)).put(F.TINT,turnedOn([[.3,.865],...lid],14)).put(F.CHROME,hoop(0,0,0,.292,.008,20,4).turned(0,Math.PI/2).moved(0,.865,0),...sides.map(s=>rod([s*.02,1.09,0],[s*.05,1.14,0],.008,5)),disc(0,1.092,0,.0,3))
    .put(F.WOOD,rod([-.08,1.145,0],[.08,1.145,0],.016,8,true),...sides.map(s=>rod([s*.36,.8,-.09],[s*.36,.8,.09],.016,7,true)))
  bag.put(F.STEEL,...[[-.3,.26],[.3,.26],[0,-.34]].map(([x,z])=>rod([x*.6,.68,z*.6],[x*1.05,.04,z*1.05],.012,6)),hoop(0,0,0,.2,.006,14,4).turned(0,Math.PI/2).moved(0,.3,0),turnedOn([[.16,.31],[.17,.325],[.0,.3]],14),...sides.map(s=>rod([s*.29,.82,0],[s*.36,.8,0],.007,5)))
  bag.put(F.TYRE,...sides.map(s=>rod([s*.3,.09,.27],[s*.345,.09,.27],.085,12,true)))
  // A shelf at its side with a plate, tongs and two bottles.
  bag.put(F.WOOD,box(.62,.78,0,.42,.03,.42),...sides.map(s=>box(.62+s*.18,.38,.17,.03,.78,.03,'tb')),...sides.map(s=>box(.62+s*.18,.38,-.17,.03,.78,.03,'tb'))).put(F.CERAMIC,turnedOn([[.0,0],[.07,.0],[.11,.02],[.105,.024],[0,.01]],14,.6,.796,-.05)).put(F.RED,rod([.72,.795,.1],[.72,.93,.1],.028,8,true,.02)).put(F.YELLOW,rod([.65,.795,.13],[.65,.92,.13],.026,8,true,.018)).put(F.STEEL,beam([.5,.803,.13],[.74,.803,-.17],.012,.006))
  return bag
}
const plainGrill=()=>new Bag().put(F.BLACK,ball(0,.86,0,.29,10,6),...[[-.3,.26],[.3,.26],[0,-.34]].map(([x,z])=>rod([x*.6,.7,z*.6],[x,.02,z],.015,4))).put(F.WOOD,box(.62,.78,0,.42,.03,.42),box(.62,.38,0,.36,.76,.03,'tb'))

// From a hook in the wall to a post in the lawn, along +z, with the wash of a week.
const LINE={w:1.3,h:2.1,d:5}
function washing(rich=true){
  const bag=new Bag(),{d}=LINE,roll=dice(19),y=1.92,z0=-d/2,z1=d/2
  bag.put(F.GALVANISED,rod([0,0,z1],[0,2.05,z1],.03,rich?10:5),beam([-.6,y,z1],[.6,y,z1],.04,.04)).put(F.CONCRETE,rod([0,-.01,z1],[0,.05,z1],.14,rich?10:6,true))
  const sag=t=>y-.16*4*t*(1-t),rope=x=>range(7,i=>[x,sag(i/6),z0+i/6*d])
  for(const x of [-.5,0,.5])bag.put(F.ROPE,pipe(rich?rope(x):[[x,y,z0],[x,y-.16,0],[x,y,z1]],.006,3))
  const colors=[F.WHITE,F.BLUE,F.CREAM,F.CLOTH,F.WHITE,F.SAND,F.RED,F.WHITE]
  for(const [k,x] of [-.5,0,.5].entries())for(let z=z0+.5,i=k*2;z<z1-.9;i++){
    const wide=.4+roll()*.65,high=.45+roll()*.55,n=rich?4:1,at=(u,v)=>{
      const t=(z+u*wide-z0)/d
      return [x+(rich?Math.sin(u*9+i)*.035*v+Math.sin(v*4+i)*.05*v:0),sag(t)-v*high-(rich?Math.sin(u*Math.PI)*.02:0),z+u*wide]
    }
    for(let a=0;a<n;a++)for(let b=0;b<(rich?2:1);b++){
      const m=rich?2:1,p=[at(a/n,b/m),at((a+1)/n,b/m),at((a+1)/n,(b+1)/m),at(a/n,(b+1)/m)]
      bag.put(colors[i%8],face(...p),face(...p.slice().reverse()))
    }
    if(rich)bag.put(F.WOOD,...[.08,.92].map(u=>{const [px,py,pz]=at(u,0);return box(px,py,pz,.014,.07,.014,'tb')}))
    z+=wide+.14+roll()*.2
  }
  if(rich)bag.put(F.ROPE,...range(1,()=>hoop(-.75,.23,1.4,.21,.016,12,3).turned(0,0)).map(m=>m))
  return bag
}
export function* garden(){
  const shade={reach:.15,strength:.4},on=(w,h,d)=>({p:[0,h/2,0],s:[w,h,d]})
  // The box of the plain fence in src/game/areas/hills-shapes.js.
  yield {name:'pickets+',box:{p:[0,.5,-.00325],s:[3.005,1,.0885]},parts:pickets().parts,shade}
  const hung={p:[GATE.w/2,GATE.h/2,0],s:[GATE.w,GATE.h,.1]}
  yield {name:'hillGate',box:hung,parts:plainGate().parts,shade:false}
  yield {name:'hillGate+',box:hung,parts:gate().parts,shade}
  yield {name:'hillPlanks',box:on(PLANKS.w,PLANKS.h,.15),parts:plainPlanks().parts,shade:false}
  yield {name:'hillPlanks+',box:on(PLANKS.w,PLANKS.h,.15),parts:planks().parts,shade}
  for(const [name,w,h,d,rich,plain] of [['hillMail',.24,1.2,.5,mailbox,plainMail],['hillBins',1.3,1.08,.7,bins,plainBins],['hillBike',1.75,1.03,.6,bicycle,plainBike],
    ['hillGrill',1.15,1.16,.62,grill,plainGrill],['hillLine',LINE.w,LINE.h,LINE.d,washing,()=>washing(false)]]){
    yield {name,box:on(w,h,d),parts:plain().parts,shade:false}
    yield {name:name+'+',box:on(w,h,d),parts:rich().parts,shade:name==='hillLine'?false:shade}
  }
}
