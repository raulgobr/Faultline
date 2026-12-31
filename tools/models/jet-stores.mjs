import {pod,mix} from '../../src/game/automotive-mesh.js'
import {plan,along,tank,pylon,tipRail,rolled,laid} from '../../src/game/fighter-mesh.js'
import {Bag,F,TAU,merge,sheet,sweep,strip,round,lathe,block,steps,vertex,put,rod,bolt,hose,ring,band,lying,fan,beam,fin} from './jet-kit.mjs'
import {words} from './jet-letters.mjs'

// What hangs under the wings: tanks, pylons, launch rails, the targeting pod,
// missiles, rockets and bombs.
const {WING,dart}=plan,S=along
const girdle=(r,z,x,y,wide,thick,n=24)=>lying(ring(r,wide,thick,n)).moved(x,y,z)
const hoop=(r,z,x,y,wide,n)=>lying(band(r,wide,n)).moved(x,y,z)
// Bolts around a body that lies along z.
const belt=(count,r,x,y,z,size=.0055,from=0)=>fan(count,a=>put(bolt(size,.0022),[x+r*Math.sin(a+from),y+r*Math.cos(a+from),z],[Math.sin(a+from),Math.cos(a+from),0]))
// Letters on a body that lies along z, on its right side.
const label=(text,r,x,y,z,size,w,side=1,high=0)=>words(text,(u,v)=>{
  const a=TAU/4-(v*size+high)/r
  return vertex([x+side*r*Math.sin(a),y+r*Math.cos(a),z-side*u*size],[side*Math.sin(a),Math.cos(a),0])
},w)

// --- Tanks and pylons ----------------------------------------------------------
function fuelTank(bag){
  const x=1.81,y=1.42,r=.335
  bag.add(F.OWN,tank(28))
  // Welded rings, a joint with its clamp, bolts, caps and a drain.
  for(const s of [7.55,9.55])bag.add(F.OWN,hoop(r+.004,S(s),x,y,.022,28))
  bag.add(F.STEEL,girdle(r+.0005,S(8.92),x,y,.034,.006,28),belt(14,r+.006,x,y,S(8.92),.006))
  for(const s of [7.535,7.567,8.3,9.535,9.567,10.2])bag.add(F.GAP,hoop(r+.002,S(s),x,y,.006,28))
  bag.add(F.STEEL,put(lathe([[.05,0],[.05,.006],[.043,.009],[.0001,.009]],16),[x-.09,y+r*.963,S(8.6)],[-.27,.96,0]),put(lathe([[.03,0],[.03,.008],[.0001,.01]],10),[x,y-r,S(9.2)],[0,-1,0]))
  bag.add(F.RED,put(block([0,.011,0],[.06,.006,.012],.002),[x-.09,y+r*.963,S(8.6)],[-.27,.96,0]))
  // Three fins at its tail.
  for(const a of [Math.PI,TAU/4,-TAU/4])bag.add(F.OWN,fin(.52,.3,.26,.02,.2).moved(0,.18,0).turned(2,-a).moved(x,y,S(10.95)))
  bag.add(F.YELLOW,hoop(r+.0018,S(7.86),x,y,.03,28))
  bag.add(F.STEEL,laid([[.004,0],[.012,.03],[.02,.08]],8,x,y,6.345))
}
function pylonGear(bag,x,from,to,low,brace){
  const mid=(from+to)/2
  for(const [s,h] of [[from+.35,.8],[mid-.1,.55],[mid+.3,.75],[to-.35,.6]]){
    const y=mix(low,WING-.03,h),lean=(WING-.03-y)*.55
    for(const side of [-1,1])bag.add(F.STEEL,put(bolt(.0085,.004),[x+side*.052,y,S(s-lean*.6)],[side,0,0],[0,0,1]))
  }
  for(const side of [-1,1]){
    bag.add(F.GAP,sweep(steps(from+.3,to-.4,8).map(s=>vertex([x+side*.0535,WING-.075,S(s)],[side,0,0])),strip(.007,.001)))
    bag.add(F.OWN,block([x+side*.0525,mix(low,WING,.45),S(mid)],[.006,(WING-low)*.36,.26],.002))
    // Arms with pads that keep the load from swinging.
    if(brace)for(const dz of [-.34,.34]){
      const z=S(mid)+dz
      bag.add(F.DARK_STEEL,beam([x,low+.03,z],[x+side*brace.w,low+.012,z],.03,.026,.006,[0,0,1]))
      bag.add(F.STEEL,rod([x+side*brace.w,low+.03,z],[x+side*brace.w*.98,low-brace.h,z],.0085,7),put(lathe([[.0001,0],[.022,.004],[.0001,.014]],8),[x+side*brace.w*.98,low-brace.h-.006,z],[-side*brace.lean,1,0]))
    }
  }
}
// The rail that a missile runs along, with its hangers and the plug for its cable.
function rail(bag,x,y,z){
  const top=y+dart.r
  bag.add(F.OWN,block([x,top+.043,z-.02],[.074,.044,2.3],.01))
  for(const side of [-1,1]){
    bag.add(F.STEEL,block([x+side*.029,top+.0155,z],[.014,.013,2.24],.003))
    for(let i=0;i<9;i++)bag.add(F.STEEL,put(bolt(.0062,.0024),[x+side*.037,top+.045,z-1.04+i*.26],[side,0,0]))
  }
  bag.add(F.GAP,block([x,top+.0205,z],[.044,.003,2.24],.001))
  bag.add(F.DARK_STEEL,...[-.62,.08,.92].map(dz=>block([x,top+.008,z+dz],[.036,.026,.07],.004)))
  bag.add(F.OWN,put(lathe([[.0001,-.16],[.022,-.1],[.036,0]],10).turned(0,TAU/4),[x,top+.043,z-1.17],[0,1,0]))
  bag.add(F.RUBBER,hose([[x+.03,top+.05,z-.42],[x+.066,top+.02,z-.4],[x+.06,top-.02,z-.36],[x+.044,top-.018,z-.33]],.0072,5,3))
}
// A round-headed camera pod at the right cheek of the intake.
function targeting(bag){
  const x=.885,y=1.135,r=.1,z=S(5.36)
  bag.add(F.OWN,lying(rolled(lathe([[r*.86,.27],[r,.31],[r,1.3],[r,1.3],[r*.93,1.5],[r*.6,1.68],[.012,1.75]],22),r)).moved(x,y,z))
  bag.add(F.GREY,pod([x,y,z+.15],[r*2.02,r*2.02,r*2.35],1,12,8),lying(ring(r*.86,.05,.012,22)).moved(x,y,z+.27))
  // Eyes of the camera: a wide dark one and two small ones, each in a ring.
  const eye=(a,b,d)=>{
    const n=[Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)],c=[x+n[0]*r*.985,y+n[1]*r*.985,z+.15+n[2]*r*1.12]
    bag.add(F.DARK_STEEL,put(lathe([[d*1.16,-.004],[d*1.16,.007],[d,.007]],16),c,n,[0,1,.2]))
    bag.add(F.WINDOW,put(lathe([[d,.005],[d*.6,.009],[.0001,.0105]],16),c,n,[0,1,.2]))
  }
  eye(0,-.05,.052);eye(.95,.1,.024);eye(-.9,-.1,.02)
  bag.add(F.STEEL,girdle(r,z+.62,x,y,.016,.003,22),girdle(r,z+1.02,x,y,.016,.003,22),belt(12,r+.001,x,y,z+.58),belt(12,r+.001,x,y,z+1.06))
  bag.add(F.OWN,beam([x-.03,y+.09,z+.42],[x-.03,y+.09,z+1.24],.075,.09,.012),beam([x-.09,y+.12,z+.46],[x-.09,y+.12,z+1.2],.12,.06,.01))
  for(let i=0;i<7;i++)bag.add(F.GAP,block([x+r*.985,y-.0,z+.7+i*.028],[.008,.07,.012],.002))
  bag.add(F.BLACK,label('LENS',r,x,y,z+.56,.026,.0045,1,.02))
}
export function pods(){
  const bag=new Bag(),one=new Bag()
  fuelTank(one)
  one.add(F.OWN,pylon(1.81,7.3,10.9,1.7),pylon(3.05,9.35,11.35,1.93),pylon(3.99,10.05,11.5,1.93),tipRail())
  pylonGear(one,1.81,7.3,10.9,1.74,{w:.16,h:.03,lean:.5})
  pylonGear(one,3.05,9.35,11.35,1.96)
  pylonGear(one,3.99,10.05,11.5,1.96)
  rail(one,3.99,1.8,2.92)
  rail(one,3.05,1.8,2.3)
  // The rail on the wing tip. Its lamp is a part of the game.
  for(const side of [-1,1])one.add(F.STEEL,block([4.86+side*.073,WING,S(10.95)],[.012,.03,1.9],.004))
  one.add(F.GAP,block([4.86+.0795,WING,S(10.95)],[.004,.012,1.86],.001))
  one.add(F.STEEL,girdle(.0755,S(9.8),4.86,WING,.014,.003,14),girdle(.0755,S(11.9),4.86,WING,.014,.003,14),belt(8,.076,4.86,WING,S(9.84)),belt(8,.076,4.86,WING,S(11.86)))
  bag.twice(one)
  // Words are not mirrored.
  for(const side of [-1,1])bag.add(F.BLACK,label('NO STEP',.335,side*1.81,1.42,S(9.1)-(side<0?.3:0),.055,.009,side,.1),label('JP FUEL',.335,side*1.81,1.42,S(8.3)-(side<0?.3:0),.05,.008,side,.02))
  targeting(bag)
  return bag
}

// --- The missile ----------------------------------------------------------------
const long=(profile,n)=>lying(lathe(profile,n))
export function dartBody(){
  const bag=new Bag(),r=dart.r
  // Seeker: a glass dome with its mirror inside, in a bright ring.
  bag.add(F.WINDOW,long([[.0001,-1.5],[.016,-1.4965],[.031,-1.487],[.043,-1.472],[.05,-1.452]],14))
  bag.add(F.STEEL,long([[.05,-1.452],[.0535,-1.45],[.0555,-1.436],[.0555,-1.43]],14))
  const body=rolled(long([[.0555,-1.43],[.07,-1.3],[.0835,-1.13],[.0905,-.94],[r,-.86],[r,1.40],[r,1.40],[.080,1.47]],18),r)
  bag.add(F.OWN,body)
  // Sections: bright joints with their screws, dark windows of the fuse, coloured bands.
  for(const z of [-1.18,-.71,-.33,.30,.98])bag.add(F.GAP,long([[r*(z<-1?.885:1)+.0006,z-.003],[r*(z<-1?.885:1)+.0006,z+.003]],18))
  for(const z of [-.71,-.33,.98])bag.add(F.STEEL,belt(6,r,0,0,z+.018,.0052),belt(6,r,0,0,z-.018,.0052))
  bag.add(F.ALUMINIUM,long([[r+.0005,-.335],[r+.003,-.33],[r+.003,-.30],[r+.0005,-.295]],16))
  bag.add(F.GLOSS_BLACK,...[0,1,2,3].map(i=>{
    const a=TAU*(i+.0)/4
    return sheet([-.60,-.45],steps(a-.2,a+.2,3),(z,b)=>[(r+.0012)*Math.sin(b),(r+.0012)*Math.cos(b),z],{flip:true})
  }))
  // A pipe with cables along the belly, hangers on top, the plug of the launch rail.
  bag.add(F.OWN,...[-1].map(()=>sweep(steps(-.68,1.02,6).map(z=>vertex([0,-r+.001,z],[0,-1,0])),[[-.017,0,-.95,.3],[-.011,.011,-.4,.9],[.011,.011,.4,.9],[.017,0,.95,.3]],{caps:true})))
  bag.add(F.STEEL,...[-.62,.08,.92].map(z=>merge(block([0,r+.006,z],[.022,.014,.055],.003),block([0,r+.013,z],[.034,.005,.05],.002))))
  bag.add(F.BLACK,block([.03,r*.96,-.36],[.03,.014,.05],.004))
  // Lettering and a hazard sign.
  for(const side of [-1,1]){
    bag.add(F.BLACK,label('BW-9 LIVE',r,0,0,side>0?-.02:-.32,.036,.0058,side,-.012))
    for(let i=0;i<3;i++)bag.add(F.BLACK,sweep([0,1].map(t=>{const a=TAU/4+.14*i+.02;return vertex([side*(r+.0004)*Math.sin(a),(r+.0004)*Math.cos(a),.42+t*(.13-.03*(i%2))],[side*Math.sin(a),Math.cos(a),0])}),strip(.004,.0008)))
    bag.add(F.RED,label('NO GRIP',r,0,0,side>0?-.95:-1.09,.018,.0034,side,-.004))
  }
  // The nozzle of the motor.
  bag.add(F.DARK_STEEL,long([[.080,1.47],[.076,1.492],[.066,1.5],[.058,1.5]],14),long([[.058,1.5],[.04,1.45],[.024,1.40],[.03,1.36],[.0001,1.36]],14))
  return bag
}
export function dartFins(){
  const bag=new Bag(),r=dart.r
  for(let i=0;i<4;i++){
    const turn=m=>m.turned(2,TAU*(i+.5)/4)
    // Wings in the middle and larger ones at the tail, that turn on a shaft.
    const front=fin(.40,.13,.158,.013,.235,[0,.05,.2,.5,.8,1]).moved(0,r-.003,-.28),rear=fin(.42,.16,.208,.015,.25,[0,.05,.2,.5,.8,1]).moved(0,r-.003,1.02)
    bag.add(F.OWN,turn(front),turn(rear))
    bag.add(F.STEEL,turn(lathe([[.026,0],[.024,.008],[.014,.0105],[.0001,.0105]],10).moved(0,r-.002,1.26)),
      ...[-.2,.02].map(z=>turn(merge(block([0,r+.004,z],[.028,.014,.05],.003)))))
    bag.add(F.STEEL,...[-1,1].flatMap(s=>[[.05,1.19],[.13,1.3]].map(([h,z])=>turn(put(bolt(.0052,.002,5),[s*.0062,r+h,z],[s,0,0])))))
    // A toothed wheel at the corner of each tail fin that calms the roll.
    bag.add(F.STEEL,turn(put(merge(lathe([[.0001,-.006],[.024,-.006],[.024,.006],[.0001,.006]],8)),[0,r+.185,1.415],[1,0,0])))
    bag.add(F.ALUMINIUM,turn(sweep([[0,r,-.281],[0,r+.156,-.047]].map(p=>vertex(p,[0,.5,-.86])),round(.0026,5))),turn(sweep([[0,r,1.019],[0,r+.206,1.269]].map(p=>vertex(p,[0,.6,-.8])),round(.0028,5))))
  }
  return bag
}
export function dartBands(){
  const bag=new Bag(),r=dart.r
  bag.add(F.OWN,long([[r+.0016,-.84],[r+.0016,-.78]],16),long([[r+.0016,.52],[r+.0016,.6]],16))
  bag.add(F.RED,long([[r*.905+.0025,-1.10],[r*.915+.0025,-1.08]],16))
  return bag
}

// --- Rockets and bombs of the player's aircraft ---------------------------------
// Both point along -z. `fine` is false for the version from afar.
export function rocket(fine){
  const bag=new Bag(),n=fine?16:8,r=.085
  bag.add(F.OLIVE,long([[.0001,-.97],[.018,-.955],[.05,-.86],[.076,-.76],[r,-.66],[r,-.58]],n))
  bag.add(F.STEEL,long([[.0001,-1.0],[.012,-.995],[.016,-.95]],n))
  bag.add(F.OWN,long([[r,-.58],[r,.62],[r,.62],[.07,.66]],n))
  bag.add(F.YELLOW,long([[r+.0012,-.56],[r+.0012,-.52]],n))
  bag.add(F.DARK_STEEL,long([[.07,.66],[.066,.75],[.05,.75]],n),long([[.05,.75],[.03,.68],[.0001,.68]],n))
  for(let i=0;i<4;i++)bag.add(F.STEEL,fin(.24,.13,.18,.012,.1,fine?[0,.06,.3,.65,1]:[0,.3,1]).moved(0,r-.005,.48).turned(2,TAU*i/4))
  if(fine)bag.add(F.STEEL,belt(8,r,0,0,-.6),belt(8,r,0,0,.6)).add(F.GAP,long([[r+.0006,-.583],[r+.0006,-.577]],n),long([[r+.0006,.1],[r+.0006,.105]],n))
  return bag
}
export function bomb(fine){
  const bag=new Bag(),n=fine?26:10,r=.21
  bag.add(F.OWN,rolled(long([[.035,-1.16],[.07,-1.08],[.13,-.9],[.18,-.66],[r,-.36],[r,.18],[.198,.36],[.16,.62],[.125,.78]],n),r))
  bag.add(F.STEEL,long([[.0001,-1.24],[.014,-1.235],[.022,-1.2],[.035,-1.16]],fine?14:6))
  bag.add(F.YELLOW,long([[.1855,-.63],[.1975,-.56]],n))
  // The tail: a cone with four folded fins and the bolts between body and cone.
  bag.add(F.GREY,long([[.128,.74],[.13,.76],[.10,1.02],[.085,1.06],[.0001,1.06]],n))
  for(let i=0;i<4;i++)bag.add(F.GREY,fin(.44,.24,.3,.02,.2,fine?[0,.06,.3,.65,1]:[0,.3,1]).moved(0,.09,.6).turned(2,TAU*(i+.5)/4))
  if(!fine)return bag
  bag.add(F.STEEL,belt(12,.131,0,0,.775,.0075))
  bag.add(F.STEEL,...[-.3,.16].map(z=>merge(lathe([[.03,0],[.03,.012],[.0001,.014]],12).moved(0,r-.002,z),hose([[-.026,r+.004,z],[-.022,r+.05,z],[.022,r+.05,z],[.026,r+.004,z]],.0085,7,5))))
  bag.add(F.GAP,long([[r+.0008,-.10],[r+.0008,-.094]],n),long([[.1995,.34],[.1985,.35]],n))
  for(const side of [-1,1])bag.add(F.YELLOW,label('BW 500',r,0,0,side>0?.02:-.36,.075,.012,side,-.03))
  bag.add(F.STEEL,block([0,r,-.06],[.03,.014,.1],.004))
  return bag
}
