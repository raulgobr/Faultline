import {F,PI,R,SIDES,TAU,beam,box,cos,face,hose,model,paint,painted,rod,rounded,sin,slab,steps,turnedX,turnedY,turnedZ,wheel} from './airliners-kit.mjs'

// The legs of the airliners, hanging from their hinge at the origin. They are made for
// the narrow type; the game stretches them, wheels stay round because they are apart.
const tube=(a,b,r,n=14,o)=>rod(a,b,r,n,o)
// Two arms like scissors keep the wheels straight.
function links(m,x,y0,y1,z,s=1){
  const mid=[x,(y0+y1)/2,z+s*.3]
  for(const k of SIDES)m.put(F.STEEL,beam([x+k*.08,y0,z],[x+k*.022,mid[1],mid[2]],.04,.075),beam([x+k*.08,y1,z],[x+k*.022,mid[1],mid[2]],.04,.075))
  m.put(F.DARK_STEEL,rod([x-.07,mid[1],mid[2]],[x+.07,mid[1],mid[2]],.036,10))
}
function lines(m,x,y0,y1,z){
  // Brake hoses with their clips.
  for(const [d,c] of [[-.045,F.BLACK],[.0,F.STEEL],[.045,F.BLACK]])m.put(c,hose([[x+d,y1,z],[x+d,y1*.7+y0*.3,z+.02],[x+d*1.6,(y0+y1)/2,z+.08],[x+d,y0+.12,z+.02],[x+d*2.4,y0,z-.03]],.012,6))
  for(const k of [.25,.5,.75])m.put(F.ALUMINIUM,box(x-.08,x+.08,y0+(y1-y0)*k-.02,y0+(y1-y0)*k+.02,z-.02,z+.035))
}
// The nose leg, two metres and a tenth from the hinge to the ground, for tyres of .38.
export const NOSE={drop:2.1,tyre:.38,track:.27}
export function noseLeg(fine=true){
  const m=model(),axle=-NOSE.drop+NOSE.tyre,n=fine?20:7
  m.put(F.WHITE,tube([0,axle+.55,0],[0,.12,0],.1,n)).put(F.CHROME,tube([0,axle+.02,0],[0,axle+.62,0],.066,n)).put(F.GREY,tube([-.36,.02,0],[.36,.02,0],.06,n))
  m.put(F.STEEL,tube([-.33,axle,0],[.33,axle,0],.045,n))
  m.put(F.WHITE,beam([0,axle+.95,.02],[0,.02,-1],.09,.09))
  if(!fine)return m
  m.put(F.STEEL,tube([0,axle+.52,0],[0,axle+.6,0],.118,n),tube([0,axle+1.12,0],[0,axle+1.2,0],.118,n)).put(F.WHITE,slab(-.17,.17,axle+.84,axle+1.02,-.12,.1,.02))
  links(m,0,axle+.08,axle+.66,.06)
  lines(m,.07,axle+.1,.0,-.1)
  // Jacks that steer, the ring for the tug, the plate that shows how far it may turn.
  for(const s of SIDES)m.put(F.WHITE,tube([s*.13,axle+.93,-.16],[s*.13,axle+.93,.2],.045,12)).put(F.CHROME,tube([s*.13,axle+.93,.2],[s*.13,axle+.93,.3],.025,10))
  m.put(F.RED,slab(-.05,.05,axle+.02,axle+.1,-.2,-.08,.012)).put(F.STEEL,turnedX([[-.02,.05],[.02,.05],[.02,.03],[-.02,.03]],16).moved(0,axle+.04,-.24))
  // Lamps for the taxiway and for the turn.
  for(const [x,y,r] of [[-.17,axle+1.28,.09],[.17,axle+1.28,.09],[0,axle+1.42,.1]]){
    m.put(F.BLACK,turnedZ([[-.1,r*.6],[-.14,r],[-.2,r*1.05]],20).moved(x,y,0)).put(F.REFLECTOR,turnedZ([[-.13,r*.1],[-.195,r*.98]].reverse(),20).moved(x,y,0).reversed()).put(F.CLEAR,turnedZ([[-.2,r],[-.205,0]],20).moved(x,y,0).reversed())
    m.put(F.STEEL,beam([x,y,-.08],[0,y,0],.03,.03))
  }
  m.put(F.STEEL,tube([0,.02,-1],[0,.02,-1.12],.05,10))
  return m
}
// The main leg down to the axle, for tyres of .58 that stand 2.6 m below the hinge.
export const MAIN={drop:2.6,tyre:.58,track:.46}
export function mainLeg(fine=true){
  const m=model(),axle=-MAIN.drop+MAIN.tyre,n=fine?22:7
  m.put(F.WHITE,tube([0,axle+.75,0],[0,.05,0],.155,n)).put(F.CHROME,tube([0,axle+.04,0],[0,axle+.8,0],.105,n)).put(F.GREY,tube([0,.0,-.55],[0,.0,.45],.1,n))
  // The brace towards the hull and the one that folds.
  m.put(F.WHITE,beam([0,axle+1.1,0],[-1.15,-.02,-.05],.12,.1),beam([0,axle+1.35,.02],[0,-.02,-.72],.08,.08))
  if(!fine)return m
  m.put(F.STEEL,tube([0,axle+.72,0],[0,axle+.82,0],.175,n),tube([0,axle+1.4,0],[0,axle+1.5,0],.175,n),tube([-.05,axle+1.06,0],[.05,axle+1.06,0],.09,12))
  m.put(F.DARK_STEEL,tube([-.6,axle+1.62,-.03],[-.52,axle+1.55,-.03],.08,12)).put(F.STEEL,tube([-.55,axle+1.52,-.02],[-.1,-.2,.1],.03,8))
  links(m,0,axle+.1,axle+.92,.13)
  lines(m,.12,axle+.16,.0,-.15)
  m.put(F.YELLOW,box(-.055,.055,axle+1.2,axle+1.3,.15,.158)).put(F.RED,box(-.03,.03,axle+.55,axle+.66,-.12,-.115))
  return m
}
// The plate on the outer side of the leg that closes the bay.
export function legDoor(fine=true){
  const m=model(),axle=-MAIN.drop+MAIN.tyre
  m.put(F.OWN,painted(slab(.24,.275,axle+.62,-.12,-.5,.42,fine?.02:.001),R.BELLY))
  if(!fine)return m
  m.put(F.GREY,box(.225,.24,axle+.7,-.2,-.42,.34))
  for(const y of [axle+.95,-.5])for(const z of [-.18,.18])m.put(F.STEEL,beam([.13,y,z*.4],[.23,y,z],.04,.05))
  for(const y of [axle+.9,axle+1.3])m.put(F.GREY,box(.2,.232,y-.03,y+.03,-.4,.32))
  return m
}
// The frame between four wheels, for tyres of .7 and axles 1.6 m apart.
export const BOGIE={tyre:.7,base:1.64,track:.62}
export function bogie(fine=true){
  const m=model(),n=fine?18:6,z=BOGIE.base/2
  m.put(F.WHITE,rod([0,0,-z],[0,0,z],.15,n)).put(F.STEEL,...SIDES.map(s=>rod([-.8,0,s*z],[.8,0,s*z],.075,n)))
  if(!fine)return m
  m.put(F.STEEL,turnedY([[-.2,.2],[.24,.2]],20),rod([-.2,0,0],[.2,0,0],.16,16)).put(F.WHITE,...SIDES.map(s=>rod([0,0,s*z-.12],[0,0,s*z+.12],.2,18)))
  // Rods hold the brakes, a jack trims the frame before it folds.
  for(const s of SIDES)for(const k of SIDES)m.put(F.STEEL,rod([s*.26,-.16,k*.1],[s*.3,-.22,k*z*.82],.028,8))
  m.put(F.GREY,rod([0,.62,-.16],[0,.2,-z*.72],.05,12)).put(F.CHROME,rod([0,.2,-z*.72],[0,.1,-z*.86],.03,10))
  for(const s of SIDES)m.put(F.BLACK,...[-.03,.03].map(d=>rod([d,.5,.12],[s*.22+d,.12,s*z*.6],.011,6)))
  return m
}
// One wheel with its brake, the axle along X and its outside at +X.
export function gearWheel(fine=true,sides=fine?24:12){
  const m=model(),h=.18,r=.5,t=.28
  if(!fine)return m.put(F.TYRE,turnedX([[-h,t],[-h*.9,r*.96],[h*.9,r*.96],[h,t]],sides)).put(F.ALUMINIUM,turnedX([[h*.8,t*1.02],[h*.7,0]],sides)).put(F.DARK_STEEL,turnedX([[-h*.8,0],[-h*.8,t*1.02]],sides))
  m.put(F.TYRE,turnedX([[-h*.72,t],[-h,r*.84],[-h*.8,r*.975],[-h*.36,r],[-h*.3,r*.975],[h*.3,r*.975],[h*.36,r],[h*.8,r*.975],[h,r*.84],[h*.72,t]],sides))
  m.put(F.ALUMINIUM,turnedX([[h*.86,t*1.06],[h*.9,t*.98],[h*.5,t*.84],[h*.44,t*.5],[h*.74,t*.42],[h*.82,0]],20))
  const spot=(x,a,d,w,n)=>face(steps(0,TAU,n).slice(0,-1).map(b=>[x,cos(a)*d+cos(b)*w,sin(a)*d+sin(b)*w]),[1,0,0])
  for(let i=0;i<9;i++)m.put(F.GAP,spot(h*.5,TAU*i/9,t*.67,t*.1,7))
  for(let i=0;i<8;i++)m.put(F.DARK_STEEL,spot(h*.75,TAU*(i+.5)/8,t*.37,t*.05,6))
  // Inside: the stack of the brake and the pistons that press it.
  m.put(F.DISC,turnedX([[-.17,.09],[-.17,.245],[-.11,.245],[-.11,.225],[-.05,.25]],12))
  m.put(F.DARK_STEEL,turnedX([[-.21,.07],[-.2,.22],[-.17,.235]],12))
  for(let i=0;i<6;i++){const a=TAU*i/6;m.put(F.STEEL,beam([-.24,cos(a)*.17,sin(a)*.17],[-.15,cos(a)*.17,sin(a)*.17],.05,.05))}
  return m
}
// Doors beside the front wheel, open: hinge along Z at the edge of the bay.
export function noseDoor(fine=true){
  const m=model()
  m.put(F.OWN,painted(slab(-.018,.018,-.52,.0,-1.45,.55,fine?.012:.001),R.BELLY))
  if(!fine)return m
  m.put(F.GREY,box(-.03,-.018,-.46,-.05,-1.36,.46)).put(F.STEEL,...[-1.2,-.4,.3].map(z=>beam([-.02,-.1,z],[-.14,.06,z],.03,.05)))
  for(const z of [-1.0,-.1])m.put(F.STEEL,rod([-.02,-.3,z],[-.3,.1,z],.018,6))
  return m
}
export {R}
