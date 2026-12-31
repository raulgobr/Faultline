import {pod,mix,smooth} from '../../src/game/automotive-mesh.js'
import {plan,along,spine,wing,tail,surface,blade,nose,back,flanks,duct,roots,stern,ventral,rib,fairing,wingSkin,flapSkin,tailSkin,finSkin,upright,
  finMarks,wingMarks} from '../../src/game/fighter-mesh.js'
import {Bag,F,TAU,merge,sheet,sweep,strip,round,lathe,block,steps,vertex,put,rod,tube,on,stick,line,outline,plate,bolt,hose,fin,wick,louvres,beam,ring,lying,disc,slab} from './jet-kit.mjs'
import {words,WORDS} from './jet-letters.mjs'

// The skin of the jet from close by: the same surfaces with twice the steps, and
// everything that sits on them. Joints, rivets and dirt are in the paint itself,
// see src/render/materials/airframe.js.
const {hump,trunk,dome,plate:shelfOf,FLAP,flap,WING}=plan,S=along
const right=[0,0,1],TURN=TAU/4
const upper=surface(wing,1),lower=surface(wing,-1)
const rowOn=(bag,f,points,r,flip,finish=F.STEEL)=>{for(const [u,v] of points)bag.add(finish,stick(bolt(r,.0022),f,u,v,flip))}
// A small door: its joint, its plate a hair above the skin and its fasteners.
function hatch(bag,f,u0,u1,v0,v1,{flip=false,r=.02,rv=r,bolts=0,raise=.0022,paint=F.OWN,head=.0055}={}){
  bag.add(F.GAP,outline(f,[u0,u1,v0,v1],.007,{r,rv,flip}))
  if(raise)bag.add(paint,plate(f,u0+.007,u1-.007,v0+.007*rv/r,v1-.007*rv/r,raise,{flip,e:r*.4,ev:rv*.4}))
  const iu=.018,iv=.018*rv/r
  for(let i=0;i<bolts;i++){
    const u=mix(u0+iu,u1-iu,i/(bolts-1))
    rowOn(bag,f,[[u,v0+iv],[u,v1-iv]],head,flip)
  }
}
// Hinges along a line: a barrel in three knuckles.
function hinges(bag,f,points,flip,back=right,size=1){
  for(const [u,v] of points){
    const s=on(f,u,v,flip),p=s.slice(0,3),n=s.slice(3,6)
    bag.add(F.STEEL,put(lathe([[.009*size,-.045*size],[.009*size,.045*size]],6).turned(2,TURN).moved(0,.006,0),p,n,back))
    bag.add(F.OWN,put(block([0,.003,.03*size],[.085*size,.006,.05*size],.002),p,n,back))
  }
}

// --- The nose ---------------------------------------------------------------
export function radome(){
  const bag=new Bag()
  bag.add(F.OWN,nose(1.4).both())
  for(const a of [.45,1.05,1.62,2.2,2.75])bag.both(F.ALUMINIUM,line(hump,steps(1.06,2.32,9).map(s=>[s,a]),.007,{lift:.0018}))
  bag.add(F.BLACK,sheet([.9,.93,.98,1.035],steps(0,Math.PI,10),(s,a)=>on(hump,s,a,false,.0022).slice(0,3)).both())
  bag.both(F.GAP,line(hump,steps(.03,Math.PI-.02,22).map(a=>[2.4,a]),.012))
  bag.both(F.STEEL,...steps(.1,3.02,20).map(a=>stick(bolt(.0075,.003),hump,2.437,a)))
  return bag
}
export function probe(){
  const bag=new Bag(),ringed=(list,n=10)=>lying(lathe(list,n)).moved(0,2.04,S(0))
  bag.add(F.OWN,ringed([[.0035,0],[.0055,.0],[.0065,.02],[.0065,.12],[.0065,.12],[.0105,.15],[.0105,.44],[.0105,.44],[.017,.5],[.019,.66],[.031,.83]]))
  bag.add(F.COPPER,ringed([[.0068,.03],[.0072,.035],[.0072,.055],[.0068,.06]]))
  bag.add(F.BLACK,ringed([[.0113,.2],[.0113,.215]]),ringed([[.0113,.4],[.0113,.415]]))
  bag.add(F.STEEL,ringed([[.0105,.44],[.0145,.442],[.0145,.462],[.0105,.464]]),ringed([[.02,.68],[.026,.683],[.0265,.70],[.021,.705]]))
  bag.add(F.GAP,...[0,1,2,3].map(i=>put(disc(.0016,6),[.0105*Math.sin(i*TURN+.4),2.04+.0105*Math.cos(i*TURN+.4),S(.3)],[Math.sin(i*TURN+.4),Math.cos(i*TURN+.4),0])))
  return bag
}

// --- Seen from above --------------------------------------------------------
// The muzzle of the cannon in the left shoulder, with its blast plate and vents.
function cannon(bag){
  const left=new Bag(),x=.615,y=2.435,z=S(5.02)
  left.add(F.OWN,pod([x-.02,y,S(5.62)],[.21,.17,1.3],.85,16,8))
  left.add(F.STEEL,lying(lathe([[.052,0],[.066,-.012],[.074,.0],[.079,.07],[.081,.2]],16)).moved(x+.005,y,z))
  left.add(F.DARK_STEEL,lying(lathe([[.052,0],[.05,.02],[.049,.16]],16,{inward:true})).moved(x+.005,y,z))
  left.add(F.GAP,lying(disc(.05,14)).turned(1,Math.PI).moved(x+.005,y,z+.15))
  for(let i=0;i<6;i++){
    const a=TAU*i/6,px=x+.005+.028*Math.cos(a),py=y+.028*Math.sin(a)
    left.add(F.DARK_STEEL,tube([px,py,z+.012],[px,py,z+.15],.0115,7))
    left.add(F.GAP,put(disc(.0072,7),[px,py,z+.0112],[0,0,-1],[0,1,0]))
  }
  left.add(F.STEEL,plate(hump,4.62,5.02,1.13,1.36,.003,{nu:3,nv:3,e:.02,ev:.02}))
  rowOn(left,hump,[[4.65,1.15],[4.65,1.34],[4.75,1.15],[4.75,1.34],[4.85,1.15],[4.95,1.15]],.006,false,F.DARK_STEEL)
  louvres(left,hump,5.9,6.36,1.02,1.2,7)
  louvres(left,hump,6.5,6.78,1.04,1.18,4)
  bag.bag(left,m=>m.mirrored())
}
function spineGear(bag){
  const top=s=>spine(s)[1]
  // The slipway that catches the boom of a tanker aircraft.
  bag.add(F.GAP,sheet(steps(7.36,7.98,6),[-1,-.5,0,.5,1],(s,t)=>[t*.085*smooth(7.98,7.5,s)+t*.02,top(s)+.0035-.02*t*t*.1,S(s)],{up:true}))
  bag.add(F.STEEL,put(ring(.052,.02,.012,18),[0,top(7.88)-.002,S(7.88)],[0,1,.2]))
  for(const side of [1,-1])bag.add(F.WHITE,sweep(steps(7.3,8.02,8).map(s=>vertex([side*.135,top(s)-.004,S(s)],[side*.12,1,0])),strip(.02,.004)))
  bag.add(F.WHITE,sweep(steps(-.135,.135,6).map(x=>vertex([x,top(7.3)-.0035,S(7.3)],[x,1,0])),strip(.02,.004)))
  // Aerials: a row of small blades for the friend-or-foe set, a large one, a low bump.
  for(const x of [-.105,-.035,.035,.105]){
    const s=3.02+Math.abs(x)*.3,y=top(s)-.02*Math.abs(x)*8*.6-.006
    bag.add(F.OWN,fin(.1,.055,.066,.008,.032).moved(x,y,S(s)))
  }
  bag.add(F.OWN,fin(.3,.17,.2,.026,.11,[0,.04,.15,.4,.7,1]).moved(0,top(9.35)-.008,S(9.35)),pod([0,top(10.45)-.012,S(10.45)],[.17,.075,.46],.9,12,6))
  bag.add(F.RUBBER,block([0,top(9.5)-.001,S(9.52)],[.05,.006,.38],.002))
  bag.add(F.BLACK,fin(.2,.12,.09,.012,.06).moved(0,top(8.55)-.006,S(8.55)))
  // Handholds and covers along the spine.
  for(const s of [6.95,8.25,9.05,10.9,11.6,12.35])for(const side of [0,1]){
    const one=new Bag()
    hatch(one,hump,s,s+.3,.34,.62,{bolts:4,r:.024,rv:.03})
    bag.bag(one,m=>side?m.mirrored():m)
  }
  bag.both(F.GAP,line(hump,steps(6.6,13.4,16).map(s=>[s,.27]),.007),line(hump,steps(6.6,13.4,16).map(s=>[s,.78]),.007))
}
function wingTop(bag){
  const one=new Bag(),f=upper,o={flip:true}
  // Leading-edge flap: a gap, its hinge and the bolts of the front spar.
  one.add(F.GAP,line(f,steps(1.36,4.68,14).map(x=>[x,.135]),.011,o),line(f,steps(1.36,3.55,8).map(x=>[x,FLAP-.004]),.02,o))
  for(const x of [1.36,2.45,3.55,4.68])one.add(F.GAP,line(f,steps(.012,.135,3).map(u=>[x,u]),.009,o))
  one.add(F.STEEL,line(f,steps(1.38,4.66,14).map(x=>[x,.147]),.008,{flip:true,lift:.002}))
  hinges(one,f,[1.55,2.25,2.7,3.3,3.85,4.4].map(x=>[x,.142]),true,right,.8)
  hinges(one,f,[1.6,2.45,3.3].map(x=>[x,FLAP-.012]),true)
  one.add(F.OWN,...[1.6,2.45,3.3].map(x=>stick(pod([0,.0,0],[.07,.034,.34],.9,12,6),f,x,FLAP-.05,true)))
  for(const [x,u,w,c] of [[1.62,.3,.16,.05],[2.15,.36,.2,.05],[2.75,.34,.16,.06],[3.3,.4,.16,.07],[1.75,.56,.2,.05],[2.55,.58,.18,.06],[3.9,.45,.14,.09]])
    hatch(one,f,x,x+w,u,u+c,{flip:true,bolts:3,r:.018,rv:.008})
  // The way that boots may take, and what they may not touch.
  one.add(F.BLACK,line(shelfOf(1),[[6.2,.86],[6.8,.86],[7.4,.86],[8.2,.86],[9.2,.86],[10.4,.86]],.014),line(f,[[1.34,.22],[1.34,.4],[1.34,.6],[1.34,FLAP-.03]],.014,o))
  one.add(F.BLACK,words('NO STEP',(x,y)=>on(f,2.2+x*.055,.66-y*.018,true),.0085),words('NO STEP',(x,y)=>on(f,3.6+x*.045,.64-y*.02,true),.007))
  one.add(F.OWN,block([4.79,WING+.028,S(10.7)],[.06,.012,1],.004))
  one.add(F.BLACK,...[3.75,4,4.25,4.52].map(x=>wick(.16).moved(x,WING+.001,S(11.74))))
  bag.twice(one)
}
export function topSkin(){
  const bag=new Bag()
  bag.add(F.OWN,merge(back(1.4),roots(1,1),wingSkin(1,1),fairing(1.4)).both())
  cannon(bag)
  spineGear(bag)
  wingTop(bag)
  // Edge of the strake: a light strip where the paint wears off first.
  bag.both(F.ALUMINIUM,sweep(steps(4.62,7.2,12).map(s=>{const p=shelfOf(1)(s,1);return vertex([p[0]+.001,2.3-(s-4.55)*.017,p[2]],[1,.15,0])}),round(.0045,6)))
  return bag
}

// --- Flanks, duct, belly and fin ---------------------------------------------
function airData(bag){
  const one=new Bag()
  // A bent pitot tube, a cone for the angle of attack, a ring of static ports.
  const s=on(hump,2.82,1.42),p=s.slice(0,3)
  one.add(F.STEEL,hose([p,[p[0]+.045,p[1]+.004,p[2]-.012],[p[0]+.062,p[1]+.006,p[2]-.05],[p[0]+.063,p[1]+.006,p[2]-.19]],.0068,7,4),stick(bolt(.022,.004,10),hump,2.82,1.42))
  one.add(F.STEEL,stick(lathe([[.021,0],[.021,.006],[.013,.008],[.009,.05],[.0001,.056]],12),hump,2.64,1.8),stick(bolt(.03,.0025,14),hump,3.02,1.72))
  one.add(F.GAP,...[-.012,.012].flatMap(a=>[-.008,.008].map(b=>stick(disc(.0025,6),hump,3.02+a,1.72+b*1.8,false,right,.004))))
  one.add(F.RED,outline(hump,[2.965,3.075,1.6,1.84],.006,{r:.02,rv:.04}))
  bag.twice(one)
  bag.add(F.STEEL,stick(merge(rod([0,0,0],[0,.045,.01],.006,7),rod([0,.045,-.02],[0,.045,.06],.0115,9)),hump,3.24,2.5))
}
function flankGear(bag){
  const one=new Bag()
  hatch(one,hump,3.05,3.55,1.98,2.32,{bolts:4,r:.03,rv:.045})
  hatch(one,hump,2.52,2.95,2.06,2.42,{bolts:4,r:.03,rv:.05})
  hatch(one,hump,3.7,4.3,1.5,1.82,{bolts:4,r:.03,rv:.045})
  hatch(one,hump,3.7,4.22,1.98,2.3,{bolts:4,r:.03,rv:.045})
  hatch(one,trunk,6.35,6.82,1.72,2.02,{bolts:4,r:.03,rv:.04})
  hatch(one,trunk,7.05,7.42,2.12,2.42,{bolts:4,r:.03,rv:.04})
  hatch(one,trunk,8.6,9.05,1.78,2.02,{bolts:4,r:.03,rv:.04})
  hatch(one,trunk,11.3,11.75,1.9,2.25,{bolts:4,r:.03,rv:.045})
  hatch(one,hump,12.55,12.95,1.66,1.95,{bolts:4,r:.03,rv:.045})
  // Strips that glow for a wingman at night.
  one.add(F.CREAM,plate(hump,3.18,3.62,1.62,1.71,.0035,{nu:3,nv:1,e:.008,ev:.012}),plate(hump,12.45,12.95,1.42,1.51,.0035,{nu:3,nv:1,e:.008,ev:.012}))
  one.add(F.GAP,outline(hump,[3.17,3.63,1.605,1.725],.006,{r:.01,rv:.014}),outline(hump,[12.44,12.96,1.405,1.525],.006,{r:.01,rv:.014}))
  louvres(one,trunk,7.72,8.1,1.76,1.98,6)
  louvres(one,trunk,12.0,12.32,1.95,2.25,5)
  // Doors of the wheel wells, closed or cut by the legs.
  one.add(F.GAP,outline(trunk,[9.28,10.78,2.02,2.84],.012,{r:.05,rv:.07}),line(trunk,steps(5.24,6.2,5).map(s=>[s,Math.PI-.3]),.011),line(trunk,steps(Math.PI-.3,Math.PI,4).map(a=>[5.24,a]),.011),
    line(trunk,steps(Math.PI-.3,Math.PI,4).map(a=>[6.2,a]),.011))
  hinges(one,trunk,[[9.5,2.0],[10.0,2.0],[10.5,2.0]],false,[0,-1,0])
  hinges(one,trunk,[[5.4,Math.PI-.31],[5.95,Math.PI-.31]],false,[-1,0,0])
  rowOn(one,trunk,[[9.36,2.76],[9.7,2.77],[10.05,2.77],[10.4,2.77],[10.7,2.76],[9.36,2.1],[10.7,2.1]],.0085,false,F.DARK_STEEL)
  bag.twice(one)
  // Outside air for the electronics, on the right. The step of the pilot, on the left.
  bag.add(F.GAP,stick(sheet(steps(-.06,.06,4),steps(-1,1,4),(a,b)=>[a*(1-.2*b*b),.004,b*.05],{up:true}),hump,4.62,1.95))
  bag.add(F.OWN,stick(pod([0,.006,.03],[.16,.05,.2],.8,12,6),hump,4.72,1.95))
  const left=new Bag()
  hatch(left,hump,4.42,4.86,2.05,2.3,{bolts:0,r:.03,rv:.04})
  left.add(F.STEEL,stick(slab(0,.004,0,.05,.007,.09),hump,4.5,2.18),stick(slab(0,.004,0,.05,.007,.09),hump,4.78,2.18))
  left.add(F.YELLOW,line(hump,[[4.52,2.05],[4.6,2.02],[4.68,2.02]],.012))
  bag.bag(left,m=>m.mirrored())
}
function underGear(bag){
  // The hook for the cable across the runway, painted in bands.
  const a=[0,1.225,S(11.0)],b=[0,1.36,S(13.62)],at=t=>a.map((x,k)=>mix(x,b[k],t)),bands=9
  for(let i=0;i<bands;i++)bag.add(i%2?F.BLACK:F.WHITE,tube(at(.12+.78*i/bands),at(.12+.78*(i+1)/bands),.026,8))
  bag.add(F.STEEL,rod(a,at(.12),.031,10),rod([-.07,1.235,S(11.02)],[.07,1.235,S(11.02)],.022,10),rod(at(.9),at(.985),.022,10))
  bag.add(F.DARK_STEEL,put(merge(slab(0,-.012,.03,.1,.036,.13,.01),slab(0,.03,.1,.085,.07,.035,.01)),at(.98),[0,1,0]))
  bag.both(F.OWN,block([.055,1.255,S(11.05)],[.02,.09,.2],.005))
  // Blade aerials and a drain mast.
  bag.add(F.BLACK,put(fin(.24,.13,.16,.02,.09),[0,trunk(7.35,Math.PI)[1]+.006,S(7.35)],[0,-1,0]),put(fin(.16,.1,.1,.014,.05),[0,trunk(8.7,Math.PI)[1]+.006,S(8.7)],[0,-1,0]))
  bag.add(F.STEEL,put(fin(.07,.05,.07,.014,.03),[.3,trunk(9,2.75)[1]-.002,S(9)],[.2,-1,0]))
  // The gap that keeps slow air out of the duct: a wedge between it and the fuselage.
  bag.add(F.OWN,sheet(steps(5.02,6.3,5),steps(-1,1,6),(s,t)=>[t*.5*smooth(4.9,6.3,s),1.6-.02*t*t,S(s)],{up:true}).reversed())
  bag.both(F.DARK_STEEL,sheet(steps(5.02,6.3,5),[0,1],(s,h)=>[.5*smooth(4.9,6.3,s),mix(1.44,1.62,h),S(s)],{flip:true}))
  const one=new Bag()
  for(const u of [.2,.5,.8])one.add(F.STEEL,put(bolt(.009,.004),[.51+.012,1.47,S(11.55+u*1.42)],[1,.25,0]))
  one.add(F.STEEL,beam([.505,1.505,S(11.6)],[.505,1.505,S(12.92)],.05,.012))
  one.add(F.OWN,block([.605,1.18,S(12.5)],[.034,.05,.32],.012))
  bag.twice(one)
}
function finGear(bag){
  const one=new Bag(),f=blade
  one.add(F.GAP,line(f,steps(3,4.5,8).map(y=>[y,plan.fin.rudder-.004]),.018),line(f,steps(2.75,4.8,8).map(y=>[y,.13]),.008),line(f,steps(.02,.98,6).map(u=>[4.42,u]),.007))
  one.add(F.CREAM,plate(f,3.05,3.5,.36,.41,.004,{nu:2,nv:1,e:.01,ev:.008}))
  one.add(F.GAP,outline(f,[3.04,3.51,.353,.417],.006,{r:.012,rv:.008}))
  hinges(one,f,[3.2,3.75,4.3].map(y=>[y,plan.fin.rudder-.02]),false,[0,1,0],.75)
  for(const [y,u] of [[2.84,.3],[2.84,.52],[3.62,.22],[4.02,.5]])hatch(one,f,y,y+.13,u,u+.13,{bolts:3,r:.018,rv:.014})
  one.add(F.STEEL,line(f,steps(2.72,4.86,8).map(y=>[y,.004]),.018,{lift:.003}))
  bag.twice(one)
  // Foot of the fin with its bolts, an aerial in its leading edge, wicks at its back.
  bag.both(F.OWN,sheet(steps(11.75,13.7,8),[0,.5,1],(s,t)=>[.06+.09*t,mix(2.93,2.725,t)-(s-11.75)*.012-.02*Math.sin(t*3),S(s)],{up:true}))
  bag.both(F.STEEL,...steps(12,13.6,10).map(s=>put(bolt(.0075,.004),[.125,2.785-(s-11.75)*.012,S(s)],[.9,.7,0])))
  bag.add(F.OWN,pod([0,2.86,S(11.98)],[.1,.12,.5],.9,10,6),pod([0,4.72,S(14.55)],[.075,.075,.26],.9,10,6))
  bag.add(F.BLACK,...[4.58,4.7,4.82].map(y=>wick(.16).moved(0,y,S(plan.fin.back(y)-.012))))
}
export function sideSkin(){
  const bag=new Bag(),ys=[plan.fin.foot,2.8,3,3.4,3.9,4.42]
  bag.add(F.OWN,merge(flanks(1.4),duct(1.4),ventral(),finSkin(ys,1)).both())
  airData(bag)
  flankGear(bag)
  underGear(bag)
  finGear(bag)
  return bag
}

// --- Seen from below --------------------------------------------------------
export function underSkin(){
  const bag=new Bag(),one=new Bag(),f=lower
  bag.add(F.OWN,merge(roots(-1,1),wingSkin(-1,1),rib(wing,wing.tip,[0,.03,.25,.5,1],1),stern()).both())
  one.add(F.GAP,line(f,steps(1.36,4.68,12).map(x=>[x,.13]),.009),line(f,steps(1.36,3.55,8).map(x=>[x,FLAP-.004]),.02),line(f,steps(1.2,4.68,8).map(x=>[x,.46]),.006))
  // Slim fairings hide the arms that move the flaps.
  for(const x of [1.62,2.5,3.34])one.add(F.OWN,put(pod([0,.018,0],[.075,.085,.78],.85,10,6),f(x,FLAP-.09),[0,-1,0]))
  for(const [x,u,w,c] of [[1.5,.24,.22,.05],[2.1,.28,.2,.06],[2.7,.3,.2,.06],[3.35,.24,.16,.08],[1.5,.56,.2,.05],[2.75,.55,.2,.07],[4.1,.3,.16,.1],[4.1,.55,.16,.1]])
    hatch(one,f,x,x+w,u,u+c,{bolts:4,r:.018,rv:.008})
  for(const [s,t] of [[8.2,.75],[9.1,.78],[10.6,.72],[11.7,.75]])hatch(one,shelfOf(-1),s,s+.34,t,t+.16,{flip:true,bolts:4,r:.025,rv:.02})
  one.add(F.STEEL,put(fin(.08,.05,.08,.014,.03),[3.72,f(3.72,.6)[1],f(3.72,.6)[2]],[0,-1,0]))
  // The split halves of the air brake at the end of the shelf.
  one.add(F.GAP,sweep(steps(.72,1.17,5).map(x=>vertex([x,2.118,S(14.202)],[0,0,1])),strip(.014,.002)),line(shelfOf(-1),steps(.6,.99,4).map(t=>[13.32,t]),.012,{flip:true}),
    line(shelfOf(1),steps(.6,.99,4).map(t=>[13.32,t]),.012))
  hinges(one,shelfOf(1),[[13.31,.7],[13.31,.9]],false,right,.8)
  hinges(one,shelfOf(-1),[[13.31,.7],[13.31,.9]],true,right,.8)
  rowOn(one,shelfOf(1),[[13.42,.66],[13.42,.8],[13.42,.94],[13.75,.66],[13.75,.94],[14.1,.66],[14.1,.8],[14.1,.94]],.007,false)
  bag.twice(one)
  return bag
}

// --- Moving surfaces, on the right --------------------------------------------
export function flapPiece(side){
  const bag=new Bag(),f=side>0?upper:lower,flip=side>0
  bag.add(F.OWN,flapSkin(side,1))
  bag.add(F.GAP,line(f,steps(1.4,3.5,8).map(x=>[x,.955]),.006,{flip}))
  rowOn(bag,f,steps(1.44,3.48,14).map(x=>[x,FLAP+.022]),.0052,flip)
  if(side>0){
    // Closed at the front and at both ends, so that no light falls through a turned flap.
    const {front,back}=wing,z=x=>S(front(x)+(back()-front(x))*(FLAP+.004))
    const x0=flap[0]+.012,x1=flap[1]-.012,half=x=>upper(x,FLAP+.004)[1]-WING
    bag.add(F.DARK_STEEL,sheet(steps(x0,x1,4),steps(0,Math.PI,4),(x,a)=>[x,WING+half(x)*Math.cos(a),z(x)-half(x)*1.3*Math.sin(a)],{flip:true}))
    for(const x of [1.6,2.45,3.3])bag.add(F.STEEL,rod([x-.03,WING,z(x)-.03],[x+.03,WING,z(x)-.03],.015,8))
    bag.add(F.BLACK,...[2.6,2.95,3.3].map(x=>wick(.15).moved(x,WING+.001,S(back()-.01))))
    bag.add(F.BLACK,words('NO STEP',(x,y)=>on(upper,1.9+x*.05,.9-y*.02,true),.0075))
  }
  return bag
}
export function tailPiece(side){
  const bag=new Bag(),f=surface(tail,side),flip=side>0,o={flip}
  bag.add(F.OWN,tailSkin(side,1))
  bag.add(F.GAP,line(f,steps(1.12,2.7,8).map(x=>[x,.1]),.007,o),line(f,steps(1.12,2.5,8).map(x=>[x,.86]),.007,o))
  for(const x of [1.5,1.95,2.4])bag.add(F.GAP,line(f,steps(.1,.86,6).map(u=>[x,u]),.006,o))
  rowOn(bag,f,[...steps(1.2,2.4,10).map(x=>[x,.125]),...steps(1.2,2.4,10).map(x=>[x,.835])],.005,flip)
  if(side>0){
    // The shaft it turns on, a worn front edge, wicks.
    const at=x=>[x,tail.y(x),S(13.95)]
    bag.add(F.STEEL,rod([.98,tail.y(.98),S(13.95)],[1.13,tail.y(1.13),S(13.95)],.05,14),rod(at(1.105),at(1.125),.075,14))
    bag.add(F.OWN,put(pod([0,0,0],[.09,.075,.5],.8,12,6),at(1.16),[0,1,0]))
    bag.add(F.ALUMINIUM,sweep(steps(1.12,2.76,8).map(x=>{const p=f(x,0);return vertex([p[0],tail.y(x),p[2]+.002],[0,0,-1])}),round(.0045,6)))
    bag.add(F.BLACK,...[1.75,2.05,2.35,2.6].map(x=>wick(.15).moved(x,tail.y(x),S(tail.back(x)-.01))))
  }
  return bag
}
export function rudderPiece(){
  const bag=new Bag(),{rudder,front,back:rear}=plan.fin
  bag.add(F.OWN,upright([3.004,3.5,4,4.496],[rudder+.008,.86,1],2).both())
  bag.both(F.GAP,line(blade,steps(3.03,4.47,6).map(y=>[y,.955]),.006))
  for(const y of [3.12,3.45,3.78,4.1,4.38])rowOn(bag,blade,[[y,rudder+.04]],.005,false)
  const z=y=>S(front(y)+(rear(y)-front(y))*(rudder+.006)),half=y=>blade(y,rudder+.008)[0]
  bag.add(F.DARK_STEEL,sheet(steps(3.004,4.496,4),steps(0,Math.PI,4),(y,a)=>[half(y)*Math.cos(a),y,z(y)-half(y)*1.2*Math.sin(a)]))
  bag.add(F.OWN,...[3.004,4.496].map((y,i)=>sheet(steps(rudder+.008,1,3),[-1,1],(u,s)=>{const p=blade(y,u);return [p[0]*s,y,p[2]]},{flip:!i})))
  bag.add(F.BLACK,...[3.2,3.6,4,4.35].map(y=>wick(.15).moved(0,y,S(rear(y)-.012))))
  return bag
}
export function finTop(){
  const bag=new Bag()
  bag.add(F.OWN,finSkin([4.42,4.5,plan.fin.top],2).both())
  bag.add(F.OWN,sheet(steps(0,1,8),[-1,1],(u,s)=>{const p=blade(plan.fin.top,u);return [p[0]*s,p[1],p[2]]},{up:true}))
  bag.add(F.STEEL,block([0,4.888,S(14.4)],[.06,.012,.29],.004))
  bag.both(F.WHITE,line(blade,steps(.03,.98,8).map(u=>[4.475,u]),.022,{lift:.003}))
  bag.both(F.GAP,outline(blade,[4.6,4.8,.3,.52],.006,{r:.02,rv:.018}))
  return bag
}

// --- Joints and markings ------------------------------------------------------
// The rings between the sections of the fuselage. The wing has its own.
export function seams(){
  const bag=new Bag()
  for(const s of [6.55,8.1,9.7,11.3,12.7])bag.both(F.GAP,line(hump,steps(.02,1.5,12).map(a=>[s,a]),.008))
  for(const s of [6.24,7.5,9.1,11,12.4])bag.both(F.GAP,line(trunk,steps(1.6,Math.PI-.01,12).map(a=>[s,a]),.008))
  for(const s of [5.28])bag.both(F.GAP,line(trunk,steps(1.4,Math.PI-.01,12).map(a=>[s,a]),.007))
  return bag
}
const chevron=(f,points,w,flip)=>line(f,points,w,{flip,closed:true})
export function marks(){
  const bag=new Bag()
  bag.add(F.OWN,finMarks(),wingMarks())
  const sideways=(f,s0,a0,size,left=false)=>(x,y)=>on(f,s0+(left?x:-x)*size,a0-y*size*1.55)
  // Both sides are read from the front to the back or the other way round, never mirrored.
  const label=(text,f,s0,a0,size,w,finish)=>{
    const long=text.length*.78*size
    bag.add(finish,words(text,sideways(f,s0,a0,size,true),w).mirrored(),words(text,sideways(f,s0+long,a0,size),w))
  }
  label('RESCUE',hump,3.72,1.42,.07,.011,F.YELLOW)
  label('BW 417',hump,2.62,1.62,.13,.021,F.BLACK)
  label('DANGER',trunk,5.16,1.76,.075,.012,F.RED)
  label('INTAKE',trunk,5.16,1.98,.075,.012,F.RED)
  label('JET FUEL ONLY',trunk,6.36,1.66,.034,.0055,F.BLACK)
  label('BREAKWATER',hump,10.2,1.32,.12,.019,F.BLACK)
  label(WORDS.hot,hump,12.2,1.62,.05,.008,F.RED)
  label('PUSH TO OPEN',hump,3.72,1.88,.03,.005,F.BLACK)
  label('SERVICE',trunk,8.62,1.71,.034,.0055,F.BLACK)
  const one=new Bag()
  // A red wedge at the mouth of the duct, a yellow arrow at the canopy, a red triangle for the seat.
  one.add(F.RED,chevron(trunk,[[5.08,1.72],[5.08,2.2],[5.0,1.96]].map(([s,a])=>[s,a]),.012))
  one.add(F.YELLOW,line(hump,[[4.3,1.36],[4.62,1.36]],.03),line(hump,[[4.54,1.3],[4.64,1.36],[4.54,1.42]],.016))
  one.add(F.RED,...steps(0,1,5).slice(0,5).map(t=>line(hump,[[4.92-.075*(1-t),1.24+.1*t],[4.92+.075*(1-t),1.24+.1*t]],.018)))
  one.add(F.WHITE,chevron(hump,[[4.83,1.232],[5.01,1.232],[4.92,1.36]],.007))
  // A crest of three waves on a shield under the windscreen.
  one.add(F.CREAM,plate(hump,3.42,3.6,1.2,1.42,.0016,{nu:2,nv:2,e:.03,ev:.04}))
  one.add(F.BLUE,...[0,1,2].map(k=>line(hump,steps(0,1,7).map(t=>[3.445+.13*t,1.27+.045*k+.011*Math.sin(t*TAU*1.5)]),.013,{lift:.005})))
  // Small lettering of the makers: rows of dashes are all one can see of it.
  for(const [s,a,n] of [[3.1,1.9,3],[3.9,1.42,2],[6.9,.72,3],[8.4,.7,2],[12.6,1.58,3]])for(let i=0;i<n;i++)
    one.add(F.BLACK,...[0,.034,.075].map((x,k)=>line(hump,[[s+x,a+i*.022],[s+x+.026-.006*(k%2),a+i*.022]],.0045)))
  for(const [s,a,n] of [[6.42,2.08,3],[9.4,1.94,2],[11.42,2.3,3]])for(let i=0;i<n;i++)
    one.add(F.BLACK,...[0,.034,.075].map(x=>line(trunk,[[s+x,a+i*.022],[s+x+.028,a+i*.022]],.0045)))
  bag.twice(one)
  return bag
}
