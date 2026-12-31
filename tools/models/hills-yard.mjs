import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,soft,face,prism,rod,beam,pipe,field,disc,ball,turnedOn,hoop,dice,range,sides,TAU} from './hills-tools.mjs'
import {sash} from './hills-joinery.mjs'

// The larger things of a garden, and what is bolted to the walls of a house.
const at=(bag,edit)=>new Bag().with(bag,edit)

// ---- the shed ----
export const SHED={w:2.6,h:1.95,d:2.1,rise:.7}
// From the eave to the ridge, along the felt.
const LONG=Math.hypot(SHED.rise+.25,SHED.d/2+.28),LEAN=Math.atan2(SHED.rise+.25,SHED.d/2+.28)
function shed(){
  const bag=new Bag(),{w,h,d,rise}=SHED,y=h/2,roll=dice(44)
  const boards=(wide,high)=>{
    const side=new Bag(),n=Math.round(wide/.13)
    for(let i=0;i<n;i++){
      const x=-wide/2+(i+.5)*wide/n,a=wide/n/2-.003,z=roll()*.006
      side.put(F.WOOD_TINT,face([x-a,.05,z],[x+a,.05,z],[x+a,high(x+a),z],[x-a,high(x-a),z]))
    }
    return side
  }
  bag.put(F.GAP,box(0,y,0,w-.01,h,d-.01,'t'))
  for(const s of sides){
    bag.with(boards(w,()=>h),m=>m.turned(1,s>0?0:Math.PI).moved(0,0,s*(d/2+.004)))
    bag.with(boards(d,x=>h+rise*(1-Math.abs(x)/(d/2))),m=>m.turned(1,s*Math.PI/2).moved(s*(w/2+.004),0,0))
    for(const t of sides)bag.put(F.WHITE,box(s*(w/2-.03),y,t*(d/2+.016),.09,h,.024),box(s*(w/2+.016),y,t*(d/2-.02),.024,h,.09))
  }
  // Two sheets of felt with its laps, boards along the edge.
  const eave=[h-.2,d/2+.28],long=LONG,lean=LEAN
  for(const s of sides){
    const sheet=new Bag().put(F.ROOFING,box(0,long/2,0,w+.4,long,.03,'b')).put(F.WOOD,box(0,long/2,-.03,w+.34,long,.035,'f')).put(F.WHITE,box(0,.02,-.02,w+.4,.05,.1),...sides.map(t=>box(t*(w/2+.2),long/2,-.035,.03,long+.03,.11)))
    for(let i=0;i<8;i++)sheet.put(F.ROOFING,face([-w/2-.2,i*long/8,.026],[w/2+.2,i*long/8,.026],[w/2+.2,(i+1)*long/8,.017],[-w/2-.2,(i+1)*long/8,.017]),box(0,i*long/8,.021,w+.4,.003,.012,'nlrt'))
    bag.with(sheet,m=>m.turned(0,lean-Math.PI/2).moved(0,eave[0],eave[1]).turned(1,s>0?0:Math.PI))
  }
  // The door: ledges, a brace, strap hinges, a bolt with its padlock.
  const z=d/2+.02
  bag.put(F.WHITE,...sides.map(s=>box(-.3+s*.52,.95,z+.012,.09,1.86,.04,'n')),box(-.3,1.89,z+.014,1.14,.09,.045,'n')).put(F.WOOD_TINT,...range(7,i=>soft(-.3-.475+(i+.5)*.136,.93,z+.014,.13,1.76,.02,.004)))
  bag.put(F.BLACK,...[.35,1.5].flatMap(v=>[prism([[-.74,v-.022],[-.12,v-.008],[-.12,v+.008],[-.74,v+.022]],z+.024,z+.032,'n'),rod([-.76,v-.05,z+.034],[-.76,v+.05,z+.034],.011,6)]),box(.1,1,z+.034,.18,.025,.02),hoop(.13,.95,z+.045,.022,.005,10,4)).put(F.BRASS,soft(.13,.905,z+.045,.05,.05,.024,.004,''))
  bag.put(F.WHITE,...sides.map(s=>box(.75+s*.32,1.2,z+.016,.07,.66,.05,'n')),box(.75,1.52,z+.018,.78,.07,.055,'n'),box(.75,.88,z+.04,.82,.05,.12,'n'))
  sash(bag,.45,1.05,.92,1.48,z+.022,{cols:2,rows:2,bottom:.04,top:.03,side:.03,d:.02,glass:F.WINDOW})
  // Tools that lean on the end wall.
  const x=w/2+.05
  bag.put(F.WOOD,rod([x+.16,.1,.3],[x+.02,1.35,.36],.014,6),rod([x+.2,.1,-.2],[x+.02,1.5,-.3],.013,6)).put(F.DARK_STEEL,box(x+.17,.14,.3,.02,.28,.19),box(x+.2,.06,-.2,.03,.02,.4),...range(9,i=>box(x+.2,.03,-.38+i*.045,.012,.07,.008)))
  return bag
}
function plainShed(){
  const {w,h,d,rise}=SHED,bag=new Bag().put(F.OWN,box(0,h/2,0,w,h,d,'tb'),prism([[-d/2,h],[d/2,h],[0,h+rise]],-w/2,w/2,'s').turned(1,Math.PI/2)).put(F.WHITE,box(-.3,.94,d/2+.03,1.1,1.86,.03,'n')).put(F.WINDOW,box(.75,1.2,d/2+.03,.6,.56,.02,'n'))
  for(const s of sides)bag.put(F.ROOFING,box(0,LONG/2,0,w+.4,LONG,.06).turned(0,LEAN-Math.PI/2).moved(0,h-.2,d/2+.28).turned(1,s>0?0:Math.PI))
  return bag
}
// ---- play ----
function swings(rich=true){
  const bag=new Bag(),n=rich?10:5,top=2.2
  bag.put(F.TINT,rod([-1.78,top,0],[1.78,top,0],.036,n,true),...sides.flatMap(s=>sides.map(t=>rod([s*1.65,top,0],[s*1.85,0,t*.95],.031,n))))
  if(rich)bag.put(F.TINT,...sides.map(s=>rod([s*1.76,.95,-.54],[s*1.76,.95,.54],.02,7))).put(F.BLACK,...sides.flatMap(s=>sides.map(t=>rod([s*1.845,.06,t*.925],[s*1.853,-.01,t*.957],.038,8,true))),...sides.map(s=>box(s*1.65,top,0,.12,.1,.1)))
  for(const s of sides){
    const x=s*.75,swing=s*.12
    if(rich){
      // The board bends a little under its chains.
      bag.put(s>0?F.BLUE:F.RED,...range(6,i=>{const u=(i-2.5)/6*.46,k=Math.cos(u*4)*-.018;return box(x+u,.5+k,swing,.08,.022,.17)}))
      for(const t of sides){
        const a=[x+t*.21,.51,swing],b=[x+t*.21,top-.05,0]
        for(let i=0;i<26;i++){
          const u=i/26,v=(i+1.25)/26,p=[0,1,2].map(k=>a[k]+(b[k]-a[k])*u),q=[0,1,2].map(k=>a[k]+(b[k]-a[k])*v)
          bag.put(F.STEEL,beam(p,q,i%2?.013:.004,i%2?.004:.013,'e'))
        }
        bag.put(F.STEEL,hoop(b[0],top-.055,0,.022,.006,10,4),rod([b[0],top-.03,0],[b[0],top+.045,0],.008,5))
      }
    }else bag.put(F.BLACK,box(x,.5,0,.46,.04,.17)).put(F.STEEL,...sides.map(t=>rod([x+t*.21,.5,0],[x+t*.21,top,0],.008,3)))
  }
  return bag
}
const up=m=>m.turned(0,Math.PI/2)
function trampoline(rich=true){
  const bag=new Bag(),r=1.78,y=.86,n=rich?40:16
  bag.put(F.GALVANISED,up(hoop(0,0,0,r,.024,n,rich?6:3)).moved(0,y,0)).put(F.BLACK,turnedOn([[1.52,-.004],[1.52,.004],[1.52,.004],[0,-.01]],n,0,y+.03,0),turnedOn([[0,-.02],[1.52,-.004]],n,0,y+.03,0))
  // A padded ring over the springs, in eight pieces.
  bag.put(F.TINT,turnedOn([[1.87,-.05],[1.88,.0],[1.86,.03],[1.72,.045],[1.56,.03],[1.55,.0]],n,0,y+.035,0))
  if(rich){
    bag.put(F.GAP,...range(8,i=>{const a=i/8*TAU;return beam([Math.sin(a)*1.56,y+.068,Math.cos(a)*1.56],[Math.sin(a)*1.87,y+.05,Math.cos(a)*1.87],.008,.03)}))
    bag.put(F.STEEL,...range(48,i=>{const a=i/48*TAU;return rod([Math.sin(a)*1.5,y+.02,Math.cos(a)*1.5],[Math.sin(a)*1.77,y,Math.cos(a)*1.77],.009,4)}))
  }
  for(let i=0;i<6;i++){
    const a=i/6*TAU,b=a+TAU/6,p=[Math.sin(a)*r,Math.cos(a)*r],q=[Math.sin(b)*r,Math.cos(b)*r]
    bag.put(F.GALVANISED,rod([p[0],0,p[1]],[p[0],2.55,p[1]],.024,rich?9:4))
    if(!rich){bag.put(F.BLACK,rod([p[0],2.5,p[1]],[q[0],2.5,q[1]],.012,3));continue}
    bag.put(F.BLUE,rod([p[0],1.02,p[1]],[p[0],2.5,p[1]],.042,9)).put(F.ORANGE,ball(p[0],2.56,p[1],.045,8,5)).put(F.GALVANISED,pipe([[p[0]*.985,.05,p[1]*.985],[p[0]*.97+(q[0]-p[0])*.24,.03,p[1]*.97+(q[1]-p[1])*.24]],.022,7))
    // The net: thin cords between the poles, close together low down.
    const chord=t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
    for(let k=0;k<13;k++)bag.put(F.BLACK,rod([p[0],1.02+k*.12,p[1]],[q[0],1.02+k*.12,q[1]],k%12?.0024:.008,3))
    for(let k=1;k<15;k++){const [x,z]=chord(k/15);bag.put(F.BLACK,rod([x,.95,z],[x,2.48,z],.0022,3))}
  }
  // A step ladder and shoes that somebody left there.
  if(rich)bag.put(F.GALVANISED,...sides.map(s=>rod([s*.17,.86,r+.03],[s*.19,0,r+.42],.014,6)),...[.28,.56].map(v=>box(0,v,r+.42-.39*v/.86,.35,.02,.09))).put(F.RED,...sides.map(s=>box(.55+s*.07,.05,r+.35,.085,.09,.24).turned(1,.1*s))).put(F.WHITE,...sides.map(s=>box(.55+s*.07,.012,r+.35,.09,.022,.25).turned(1,.1*s)))
  return bag
}
// ---- to sit and to eat ----
function lounger(){
  const bag=new Bag(),slat=(y,z,lean)=>soft(0,0,0,.6,.022,.075,.004,'').turned(0,lean).moved(0,y,z)
  bag.put(F.WHITE,...range(13,i=>slat(.31,-.33+i*.098,0)),...range(8,i=>slat(.33+(i+.5)*.075,-.38-(i+.5)*.062,.88)),...sides.flatMap(s=>[box(s*.3,.285,.26,.035,.06,1.34),beam([s*.3,.3,-.36],[s*.3,.93,-.88],.035,.05),box(s*.29,.14,.8,.045,.28,.045),box(s*.29,.14,-.3,.045,.28,.045)]),box(0,.12,.8,.56,.03,.03))
  bag.put(F.TYRE,...sides.map(s=>rod([s*.33,.09,-.3],[s*.36,.09,-.3],.09,14,true)))
  // Its cushion in four fields, and a towel over the end.
  bag.put(F.TINT,...range(3,i=>field(0,0,0,.56,.42,.055,.06).turned(0,-Math.PI/2).moved(0,.325,-.12+i*.43)),field(0,0,0,.56,.72,.055,.06).turned(0,-.7).moved(0,.655,-.62))
  bag.put(F.YELLOW,...range(6,i=>{const z=.72+i*.04,y=i<4?.386:.386-(i-3)*.07;return box(.02,y,Math.min(z,.9)+(i>3?.02:0),.46,.012,.05,'')}))
  return bag
}
const plainLounger=()=>new Bag().put(F.TINT,box(0,.33,.25,.62,.09,1.3),box(0,0,0,.62,.09,.8).turned(0,.88).moved(0,.62,-.62)).put(F.WHITE,box(0,.14,.25,.5,.28,1.1,'t'))
function parasol(bag,y,r,h,rich){
  const n=8,rim=i=>[Math.sin((i+.5)/n*TAU)*r,y,Math.cos((i+.5)/n*TAU)*r],mid=i=>[Math.sin((i+.5)/n*TAU)*r*.5,y+h*.62,Math.cos((i+.5)/n*TAU)*r*.5],tip=[0,y+h,0]
  for(let i=0;i<n;i++){
    const f=i%2&&rich?F.CREAM:F.TINT,a=rim(i),b=rim(i+1),c=mid(i),d=mid(i+1),low=p=>[p[0]*1.005,y-.14,p[2]*1.005]
    bag.put(f,face(a,b,d,c),face(c,d,tip),face(b,a,c,d),face(low(a),low(b),b,a),face(low(b),low(a),a,b))
    if(rich)bag.put(F.WHITE,beam([0,y+h-.05,0],[a[0]*.97,y+.01,a[2]*.97],.012,.016),beam([0,y-.35,0],[c[0],c[1]-.02,c[2]],.01,.012))
  }
}
function picnic(rich=true){
  const bag=new Bag()
  if(!rich){
    bag.put(F.WOOD,box(0,.74,0,1.5,.06,.9),box(0,.37,0,.09,.74,.6),...sides.flatMap(s=>[box(0,.44,s*.78,1.5,.05,.3),box(0,.22,s*.78,1.1,.44,.05)])).put(F.WHITE,rod([0,0,0],[0,2.8,0],.025,5))
    parasol(bag,2.3,1.45,.5,false)
    return bag
  }
  bag.put(F.WOOD,...range(6,i=>soft(0,0,0,1.55,.14,.034,.006,'').turned(0,-Math.PI/2).moved(0,.745,-.375+i*.15)),...sides.flatMap(s=>[...[-.075,.075].map(k=>soft(0,0,0,1.55,.14,.034,.006,'').turned(0,-Math.PI/2).moved(0,.445,s*.78+k)),
    beam([s*.55,0,-.62],[s*.55,.72,-.22],.07,.05),beam([s*.55,0,.62],[s*.55,.72,.22],.07,.05),box(s*.55,.4,0,.05,.09,1.86),box(s*.55,.7,0,.05,.08,.8),beam([s*.52,.42,0],[s*.1,.71,0],.05,.07)]))
  bag.put(F.STEEL,...sides.flatMap(s=>sides.flatMap(t=>[box(s*.584,.4,t*.42,.008,.022,.022),box(s*.584,.7,t*.26,.008,.022,.022)])))
  bag.put(F.WHITE,rod([0,0,0],[0,2.86,0],.024,9),ball(0,2.88,0,.035,8,5),rod([0,1.95,0],[0,2.0,0],.04,8,true)).put(F.CONCRETE,turnedOn([[.26,0],[.26,.06],[.2,.09],[.05,.1],[.05,.2],[0,.2]],16))
  parasol(bag,2.3,1.45,.5,true)
  // Lunch for two.
  for(const [x,z] of [[-.42,.24],[.42,-.24]])bag.put(F.CERAMIC,turnedOn([[0,.002],[.07,.002],[.115,.02],[.11,.025],[0,.01]],16,x,.763,z)).put(F.GREEN,...range(4,i=>ball(x+Math.sin(i*1.7)*.035,.788,z+Math.cos(i*1.7)*.035,.028,6,4))).put(F.STEEL,box(x-.16,.767,z,.014,.004,.17),box(x+.16,.767,z,.014,.004,.17))
    .put(F.CLEAR,rod([x+.2,.763,z-.16],[x+.2,.88,z-.16],.034,9,false,.038)).put(F.ORANGE,rod([x+.2,.766,z-.16],[x+.2,.84,z-.16],.031,8,true,.033))
  bag.put(F.RED,turnedOn([[.0,0],[.06,0],[.075,.08],[.055,.17],[.06,.21],[.05,.21],[.045,.17],[0,.17]],12,.05,.763,.12),pipe([[.12,.94,.12],[.17,.91,.12],[.165,.84,.12],[.12,.81,.12]],.008,5))
  return bag.put(F.CLOTH,box(-.3,.4735,.78,.36,.012,.27))
}
function gnome(){
  const bag=new Bag()
  bag.put(F.BLUE,turnedOn([[.0,.05],[.085,.05],[.1,.1],[.095,.2],[.07,.27],[.05,.29]],14)).put(F.BLACK,...sides.map(s=>pod(s*.045,.03,.03)),turnedOn([[.1,.135],[.102,.15],[.099,.165]],14)).put(F.BRASS,box(0,.15,.1,.03,.026,.01))
  bag.put(F.CREAM,ball(0,.33,0,.066,12,8),ball(0,.33,.066,.018,7,5),...sides.map(s=>ball(s*.035,.345,.05,.012,6,4)),...sides.map(s=>ball(s*.1,.17,.045,.024,7,5)))
  bag.put(F.WHITE,prism([[-.06,.33],[-.05,.25],[0,.165],[.05,.25],[.06,.33],[.02,.31],[-.02,.31]],.03,.085)).put(F.RED,turnedOn([[.08,.355],[.078,.375],[.055,.43],[.028,.5],[.0,.56]],14),...sides.map(s=>rod([s*.08,.27,0],[s*.105,.18,.03],.024,7,true))).put(F.GAP,...sides.map(s=>box(s*.024,.348,.064,.01,.01,.004)))
  return bag
}
const pod=(x,y,z)=>ball(x,y,z,.045,8,5,.7)
// A raised bed of sleepers with what grows in it.
function vegetables(){
  const bag=new Bag(),w=1.2,d=3.2,roll=dice(61)
  bag.put(F.WOOD,...sides.flatMap(s=>[0,1].flatMap(k=>[soft(0,0,0,d,.122,.05,.006,'').turned(1,Math.PI/2).moved(s*(w/2-.025),.065+k*.13,0),soft(0,.065+k*.13,s*(d/2-.025),w-.1,.122,.05,.006,'')])),...sides.flatMap(s=>sides.map(t=>box(s*(w/2-.08),.15,t*(d/2-.08),.06,.3,.06)))).put(F.SOIL,box(0,.225,0,w-.1,.03,d-.1,'nlrfb'))
  const leaf=(x,y,z,a,l,wide,rise,f=F.LEAF)=>{
    const c=Math.cos(a),s=Math.sin(a),m=[x+c*l*.55,y+rise,z+s*l*.55],t=[x+c*l,y+rise*.55,z+s*l],p=[m[0]-s*wide,m[1]+.012,m[2]+c*wide],q=[m[0]+s*wide,m[1]+.012,m[2]-c*wide]
    bag.put(f,face([x,y,z],p,m),face([x,y,z],m,q),face(p,t,m),face(m,t,q),face(m,p,[x,y,z]),face(q,m,[x,y,z]),face(m,t,p),face(q,t,m))
  }
  // Cabbages, lettuces, leeks and tomatoes on canes.
  for(let k=0;k<3;k++)for(const x of [-.36,0,.36]){const z=-1.35+k*.36;bag.put(F.LEAF,ball(x,.3,z,.075,8,5));for(let i=0;i<9;i++)leaf(x,.25,z,i*2.4,.13+roll()*.05,.055,.07+roll()*.03)}
  for(let k=0;k<3;k++)for(const x of [-.4,-.13,.13,.4])for(let i=0;i<7;i++)leaf(x,.235,-.22+k*.24,i*.9+k,.09+roll()*.03,.035,.07)
  for(let k=0;k<11;k++)for(const x of [-.3,.02,.34])for(let i=0;i<3;i++){const a=i*2.1+k;bag.put(F.LEAF,...sides.map(s=>s>0?face([x,.23,.55+k*.045],[x+.012,.23,.55+k*.045],[x+Math.cos(a)*.06,.52+roll()*.1,.55+k*.045+Math.sin(a)*.05]):face([x+.012,.23,.55+k*.045],[x,.23,.55+k*.045],[x+Math.cos(a)*.06,.52+roll()*.1,.55+k*.045+Math.sin(a)*.05])))}
  for(const x of [-.35,0,.35]){
    bag.put(F.WOOD,rod([x,.2,1.32],[x+.02,1.28,1.32],.009,5))
    for(let i=0;i<15;i++)leaf(x,.35+i*.055,1.32,i*2.4,.14+roll()*.07,.04,.03)
    bag.put(F.RED,...range(5,i=>ball(x+Math.cos(i*2.2)*.07,.45+i*.13,1.32+Math.sin(i*2.2)*.07,.03,7,5)))
  }
  return bag.put(F.WHITE,...[-1.52,-.4,.42,1.12].map(z=>box(.46,.29,z,.05,.11,.004)))
}
const plainBed=()=>new Bag().put(F.WOOD,box(0,.13,0,1.2,.26,3.2,'b')).put(F.SOIL,box(0,.262,0,1.06,.004,3.06,'nlrfb')).put(F.LEAF,...range(5,k=>ball(0,.34,(k-2)*.6,.3,7,4,.7)),...[-.35,.35].flatMap(x=>range(4,k=>ball(x,.33,(k-1.5)*.7,.2,6,4,.7))))

// ---- on the walls and roofs ----
// A heat pump on its slab, with a fan behind a guard and two pipes to the house.
function condenser(rich=true){
  const bag=new Bag().put(F.CONCRETE,box(0,.05,0,.95,.1,.95,'b')),y=.48
  if(!rich)return bag.put(F.CREAM,box(0,y,0,.76,.74,.76,'b')).put(F.GAP,turnedOn([[.3,0],[0,0]],10,0,.853,0))
  bag.put(F.GAP,box(0,y,0,.7,.7,.7,'tb')).put(F.CREAM,box(0,.13,0,.78,.06,.78),box(0,.83,0,.78,.05,.78),...sides.flatMap(s=>sides.map(t=>box(s*.365,y,t*.365,.05,.7,.05,'tb'))),turnedOn([[.33,.855],[.33,.885],[.3,.885],[.3,.86]],24))
  for(let k=0;k<4;k++)bag.with(new Bag().put(F.CREAM,...range(13,i=>face([-.35,.17+i*.05,.384],[.35,.17+i*.05,.384],[.35,.203+i*.05,.36],[-.35,.203+i*.05,.36]))),m=>m.turned(1,k*Math.PI/2))
  bag.put(F.GAP,turnedOn([[.3,.858],[0,.858]],20)).put(F.DARK_STEEL,...range(5,i=>face([0,.862,0],[Math.sin(i*1.257)*.28,.86,Math.cos(i*1.257)*.28],[Math.sin(i*1.257+.55)*.28,.872,Math.cos(i*1.257+.55)*.28])),...range(4,i=>up(hoop(0,0,0,.07+i*.075,.004,12,3)).moved(0,.89,0)),...range(4,i=>rod([Math.sin(i*.785)*.31,.89,Math.cos(i*.785)*.31],[-Math.sin(i*.785)*.31,.89,-Math.cos(i*.785)*.31],.004,4)))
  bag.put(F.BLACK,pipe([[.12,.3,-.38],[.12,.3,-.52],[.12,.9,-.58]],.028,8)).put(F.COPPER,pipe([[.2,.26,-.38],[.2,.26,-.52],[.2,.9,-.585]],.008,5)).put(F.GREY,soft(-.22,1.1,-.565,.15,.24,.08,.006),rod([-.22,.4,-.42],[-.22,1,-.565],.012,6)).put(F.YELLOW,box(.2,.68,.386,.11,.07,.002,'nlrtb'))
  return bag
}
// Electricity with its pipe up the wall, gas below, a tap with the hose on a reel.
function meters(rich=true){
  const bag=new Bag(),n=rich?16:7
  bag.put(F.GREY,soft(-.62,1.45,.06,.3,.42,.12,.008),rod([-.62,1.66,.055],[-.62,2.5,.055],.024,rich?8:4),rod([-.62,.05,.055],[-.62,1.25,.055],.02,rich?8:4)).put(F.CLEAR,rod([-.62,1.52,.12],[-.62,1.52,.19],.082,n,true)).put(F.WHITE,disc(-.62,1.52,.122,.074,n,.004))
  if(!rich)return bag.put(F.GREY,box(.1,.55,.12,.3,.3,.2)).put(F.GREEN,rod([.75,.75,.06],[.75,.75,.2],.17,8,true))
  bag.put(F.BLACK,box(-.62,1.53,.128,.09,.022,.002,'nlrtb'),...range(4,i=>box(-.66+i*.027,1.49,.128,.016,.016,.002,'nlrtb'))).put(F.ALUMINIUM,...[1.9,2.3,.4,.9].map(y=>box(-.62,y,.05,.075,.025,.06,'n')))
  // The gas meter hangs in its yoke, with a shut-off on the riser.
  bag.put(F.GREY,soft(.1,.52,.15,.25,.27,.17,.03),disc(.1,.58,.236,.06,10,.01)).put(F.GAP,box(.1,.585,.248,.075,.022,.002,'nlrtb')).put(F.YELLOW,pipe([[-.12,-.02,.1],[-.12,.78,.1],[.03,.78,.12],[.03,.65,.15]],.017,7),pipe([[.17,.65,.15],[.17,.82,.12],[.32,.82,.1],[.32,.98,.02]],.017,7)).put(F.RED,box(-.12,.3,.13,.11,.02,.012)).put(F.DARK_STEEL,...[[-.12,.78],[.03,.78],[.17,.82],[.32,.82]].map(([x,y])=>ball(x,y,.108,.026,6,3)))
  bag.put(F.GREEN,...range(2,i=>hoop(.78,.78,.09+i*.055,.165+i*.012,.027,14,4)),pipe([[.62,.78,.17],[.58,.5,.2],[.62,.16,.26],[.76,.02,.34],[.98,.015,.42],[1.1,.02,.3]],.012,5)).put(F.BLACK,disc(.78,.78,.05,.2,13,.012),disc(.78,.78,.2,.2,13,.012),box(.78,.78,.03,.14,.3,.05)).put(F.BRASS,pipe([[.5,.6,0],[.5,.6,.07],[.5,.55,.09]],.012,6),rod([.5,.63,.045],[.5,.66,.045],.022,7,true))
  return bag
}
function dish(rich=true){
  const bag=new Bag(),n=rich?16:9
  const bowl=turnedOn(range(4,i=>[i/3*.3,(i/3)**2*.075]),n),back=turnedOn(range(4,i=>[(3-i)/3*.3,((3-i)/3)**2*.075-.008]),n)
  bag.with(new Bag().put(F.WHITE,bowl,back).put(F.GREY,beam([0,.0,.28],[0,.34,.12],.018,.018),...(rich?sides.map(s=>beam([s*.2,.03,-.12],[0,.33,.1],.006,.006)):[])).put(F.WHITE,rod([0,.36,.09],[0,.29,.05],.028,rich?10:5,true)),m=>m.turned(0,1.05).turned(1,.5).moved(.02,.42,.1))
  bag.put(F.GALVANISED,pipe([[0,0,0],[0,.38,0],[0,.42,.06]],.018,rich?8:4),box(0,.01,0,.14,.02,.2)).put(F.BLACK,...(rich?[pipe([[.03,.36,.03],[.05,.2,.03],[.04,.02,.05],[.05,.0,.5]],.004,4)]:[]))
  return bag
}
export function* yard(){
  const shade={reach:.18,strength:.4},on=(w,h,d)=>({p:[0,h/2,0],s:[w,h,d]})
  const list=[['hillShed',SHED.w,SHED.h,SHED.d,shed,plainShed],['hillSwings',3.7,2.24,1.9,swings,()=>swings(false)],['hillTramp',3.7,2.55,3.7,trampoline,()=>trampoline(false)],
    ['hillLounger',.7,.72,1.9,lounger,plainLounger],['hillPicnic',1.6,2.8,1.9,picnic,()=>picnic(false)],['hillBed',1.2,.5,3.2,vegetables,plainBed],
    ['hillGnome',.2,.5,.2,gnome,()=>new Bag().put(F.BLUE,rod([0,0,0],[0,.29,0],.09,7,false,.06)).put(F.CREAM,ball(0,.33,.01,.07,7,5)).put(F.RED,rod([0,.36,0],[0,.55,0],.08,7,true,.005))],
    ['hillFan',.95,.9,.95,condenser,()=>condenser(false)],['hillMeter',1.9,2.5,.3,meters,()=>meters(false)],['hillDish',.62,.75,.6,dish,()=>dish(false)]]
  for(const [name,w,h,d,rich,plain] of list){
    yield {name,box:on(w,h,d),parts:plain().parts,shade:false}
    yield {name:name+'+',box:on(w,h,d),parts:rich().parts,shade:/Tramp|Swings/.test(name)?false:shade}
  }
}
export {at}
