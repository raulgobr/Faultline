import {F,TAU,at,ball,both,bulb,bulbs,bx,each,egg,framed,gather,kit,panel,pipe,rod,sheet,spin,steps,nut,course,slab} from './pier-tools.mjs'
import {BATTER,CAR,GAUGE,TIER,TRACK} from '../../src/game/areas/pier-shapes.js'

// "Wild Heron" from close by: laminated rails with a steel strap, ties and ledgers
// with their bolts, trestles of doubled posts, and the train.

// ---- One car, its front towards -z, wheels on y=0. The shell takes the colour.
const L=CAR.length,W=CAR.width
const outline=v=>{const nose=Math.min(1,.5+2.4*v),tail=Math.min(1,.82+1.4*(1-v));return W*.5*Math.sqrt(nose)*tail}
export function car(){
  const s=[],z=v=>(v-.5)*L
  // A tub with high sides, a rolled rim and a rounded nose.
  const skin=(u,v)=>{const w=outline(v),k=[[.0,.24],[.72,.24],[.94,.32],[1,.5],[1.02,.74],[.98,.92],[.93,.95]],[x,y]=course(k,u)
    return [x*w,y+(y>.5?.12*Math.max(0,1-v*3.2)+.1*Math.max(0,v*4-3):0),z(v)]}
  s.push(...both([[F.TINT,sheet(steps(0,1,12),steps(.03,.985,14),skin,{flip:true})]]))
  const cap=(v,flip)=>both([[F.TINT,sheet(steps(0,1,12),steps(0,1,3),(u,q)=>{const p=skin(u,v);const b=flip?-1:1;return [p[0]*q,p[1],p[2]+b*(.16*(1-q*q)*(flip?1.3:.3))]},{flip:!flip})]])
  s.push(...cap(.03,true),...cap(.985,false))
  // The floor and the inside, in dark carpet and painted wood.
  s.push(...both([[F.CARPET,sheet(steps(0,1,2),steps(.05,.97,8),(u,v)=>[u*outline(v)*.93,.34,z(v)],{up:true})],[F.BLACK,sheet(steps(0,1,2),steps(.05,.97,10),(u,v)=>{const p=skin(.98,v);return [outline(v)*(.9),.34+(p[1]-.35)*u,z(v)]},{flip:false})]]))
  // Two stripes along the sides, a chrome rim, rows of rivets, a number.
  for(const [y,h,f] of [[.66,.07,F.CREAM],[.55,.025,F.YELLOW]])s.push(...both([[f,sheet([0,1],steps(.06,.96,14),(u,v)=>{const w=outline(v)*(y>.6?1.016:1.006);return [w+.004,y+(u-.5)*h+.03*Math.max(0,1-v*3.2),z(v)]},{flip:true})]]))
  s.push(...both(pipe(F.CHROME,steps(.04,.975,14).map(v=>{const p=skin(1,v);return [p[0]+.012,p[1]+.006,p[2]]}),.018,5)))
  s.push(...both(each(14,i=>{const v=.07+i*.065;return nut({r:.009,at:[outline(v)*1.0,.42,z(v)],out:[1,-.25,0]})})))
  // The first thing one sees: a heron's crest on the nose, a pair of lamps.
  s.push(...at([...panel(F.CREAM,.36,.3,0,.014,.06),[F.TINT,kit.border(kit.rect(.36,.3,.06),kit.rect(.31,.25,.045),{z0:.012,z1:.022,bevel:.003})],[F.BLUE,kit.plate([[-.1,-.07],[-.02,-.05],[.03,.03],[.1,.075],[.02,.06],[-.03,-.0],[-.06,-.03]],{z0:.013,z1:.022,bevel:.002})],...rod(F.ORANGE,[-.02,-.05,.017],[0,-.11,.017],.006,4)],0,.64,-L/2-.055,{yaw:Math.PI,pitch:.0}))
  s.push(...both(kit.headlamp({r:.062,n:14,lit:true,at:[.36,.6,-L/2+.02],out:[.25,0,-1]})))
  // A bumper of rubber, and running boards with tread.
  s.push(...pipe(F.RUBBER,kit.curve([[-.5,.36,-L/2+.06],[-.3,.36,-L/2-.1],[0,.36,-L/2-.15],[.3,.36,-L/2-.1],[.5,.36,-L/2+.06]],5),.045,8),...both([...bx(F.ALUMINIUM,.16,.025,1.7,W/2+.05,.3,.05),...each(12,i=>slab(F.DARK_STEEL,.13,.006,.02,W/2+.05,.315,-.72+i*.14)),...each(3,i=>bx(F.DARK_STEEL,.14,.03,.04,W/2-.0,.285,-.6+i*.65))]))
  // Behind: a bar, a red lamp each side and the socket of the coupling.
  s.push(...both([...kit.markerLamp({w:.12,h:.06,finish:F.RED_LENS,at:[.42,.62,L/2+.02],out:[0,0,1]})]),...bx(F.DARK_STEEL,.2,.12,.16,0,.38,L/2+.02),...rod(F.STEEL,[0,.3,L/2+.06],[0,.47,L/2+.06],.02,8))
  return gather(s)
}
export function carSeats(){
  const s=[]
  for(const z of [-.42,.72]){
    // Two buckets side by side in buttoned leather, a head rest each.
    s.push(...both([...egg(F.RED,.56,.17,.52,[.3,.63,z+.1],.5,10,5),...at(egg(F.RED,.56,.7,.16,[0,0,0],.5,10,6),.3,.98,z+.38,{pitch:-.14}),...at(egg(F.RED,.34,.2,.11,[0,0,0],.6,8,4),.3,1.4,z+.43,{pitch:-.14}),
      ...each(6,i=>kit.place([[F.BRASS,kit.dome(.011,.007,6,2)]],{at:[.18+(i%3)*.12,.86+Math.floor(i/3)*.2,z+.305+Math.floor(i/3)*.028],out:[0,.14,-1]})),...pipe(F.CREAM,kit.bend([[.05,.7,z+.3],[.05,1.3,z+.375],[.55,1.3,z+.375],[.55,.7,z+.3]],.1,2),.011,4)]))
    s.push(...bx(F.BLACK,1.22,.72,.05,0,.86,z+.475,{pitch:-.12}),...bx(F.CHROME,1.24,.03,.07,0,1.23,z+.515))
    // Lap bars in foam with a hinge, a handle on the seat in front, belts.
    s.push(...pipe(F.CHROME,kit.bend([[-.58,.52,z-.0],[-.58,.86,z-.2],[-.5,.95,z-.2],[.5,.95,z-.2],[.58,.86,z-.2],[.58,.52,z]],.07,2),.022,6),...both(rod(F.RUBBER,[.08,.95,z-.2],[.44,.95,z-.2],.042,10)),...both([...kit.place([[F.DARK_STEEL,kit.disc(.05,0,.05,12)]],{at:[.61,.52,z],out:[-1,0,0]})]),
      ...both(pipe(F.BLACK,[[.14,.735,z+.28],[.16,.75,z+.1],[.24,.74,z-.08]],.018,4,{flat:.3})),...both(bx(F.ALUMINIUM,.05,.012,.06,.22,.752,z-.02)))
  }
  s.push(...pipe(F.CHROME,kit.bend([[-.4,.86,-L/2+.42],[-.4,1.06,-L/2+.36],[.4,1.06,-L/2+.36],[.4,.86,-L/2+.42]],.06),.018,7))
  // The running gear: a frame, and at each corner a wheel on, beside and under the rail.
  s.push(...both(bx(F.DARK_STEEL,.09,.12,2.5,.4,.24,0)),...each(3,i=>bx(F.DARK_STEEL,.9,.08,.09,0,.22,(i-1)*.95)))
  for(const z of [-.95,.95])s.push(...both([...kit.place([[F.RUBBER,kit.turn([[.09,-.045],[.165,-.045],[.17,-.03],[.17,.03],[.165,.045],[.09,.045]],16)],[F.RED,kit.turn([[.13,.03],[.12,.045],[.05,.04],[.05,.065],[0,.065]],10)],[F.STEEL,kit.turn([[.03,.06],[.03,.09],[0,.09]],8)],...kit.ring(nut({r:.011,at:[.085,0,.043]}),5)],{at:[GAUGE*.5+.03,.17,z],out:[1,0,0]}),
    ...bx(F.DARK_STEEL,.03,.5,.2,GAUGE*.5+.15,.02,z,{bevel:.01}),...bx(F.DARK_STEEL,.14,.04,.2,GAUGE*.5+.09,.26,z),...rod(F.RUBBER,[GAUGE*.5+.02,-.29,z-.07],[GAUGE*.5+.1,-.29,z-.07],.055,8),...rod(F.RUBBER,[GAUGE*.5+.02,-.29,z+.07],[GAUGE*.5+.1,-.29,z+.07],.055,8),
    ...rod(F.RUBBER,[GAUGE*.5+.15,-.12,z+.13],[GAUGE*.5+.15,-.06,z+.13],.05,12),...each(4,i=>nut({r:.014,at:[GAUGE*.5+.167,-.16+(i>1?.3:0),z+(i%2?.06:-.06)],out:[1,0,0]}))]))
  // The hook for the chain, and the rod to the next car.
  s.push(...bx(F.STEEL,.06,.2,.14,0,.12,.2,{pitch:.5}),...rod(F.STEEL,[0,.38,L/2+.02],[0,.38,L/2+.36],.032,9),...kit.place(nut({r:.03}),{at:[0,.43,L/2+.12],out:[0,1,0]}))
  return gather(s)
}

// ---- The track: 2.75 m along z with its rails on y=0
export function track(){
  const s=[],l=TRACK+.016
  for(const x of [-GAUGE/2,GAUGE/2]){
    const k=Math.sign(x)
    // Six boards glued on each other, the top one wider, and a steel strap on it.
    s.push(...each(4,i=>bx(F.OWN,.17+(i%2)*.004,.052,l,x,-.33+i*.056,0,{bevel:.004})),...bx(F.OWN,.25,.055,l,x+k*.015,-.085,0,{bevel:.005}),...bx(F.STEEL,.115,.012,l,x,-.05+.02,0,{bevel:.003}),...bx(F.STEEL,.012,.09,l,x+k*.146,-.09,0,{bevel:.003}))
    s.push(...each(9,i=>nut({r:.013,n:7,drive:'none',at:[x+(i%2?.03:-.03),-.024,-l/2+(i+.5)*l/9],out:[0,1,0]})),...each(4,i=>nut({r:.017,at:[x+k*.09,-.2,-l/2+(i+.5)*l/4+.09],out:[k,0,0]})))
  }
  s.push(...each(4,i=>{const long=i%2?2.5:3.1,z=(i-1.5)*TRACK/4;return [...bx(F.OWN,long,.14,.09,.3,-.42,z-.055,{bevel:.007}),...bx(F.OWN,long,.14,.09,.3,-.42,z+.055,{bevel:.007}),...both(nut({r:.02,at:[GAUGE*.5+.16,-.345,z],out:[0,1,0]})),...both(bx(F.GALVANISED,.08,.1,.2,GAUGE*.5+.13,-.31,z,{bevel:.004}))]}))
  // The walkway for the greaser: boards with gaps, posts with braces, two rails.
  s.push(...each(5,i=>bx(F.OWN,.112,.036,l,1.19+i*.124,-.325+((i*3)%4)*.002,0,{bevel:.006})),...each(5,i=>each(4,j=>nut({r:.008,at:[1.19+i*.124,-.306,(j-1.5)*TRACK/4+.05],out:[0,1,0]}))))
  for(const z of [-.5,.5])s.push(...bx(F.OWN,.085,1.16,.085,1.84,.16,z*TRACK*.96,{bevel:.008}),...rod(F.GALVANISED,[1.8,.42,z*TRACK*.96],[1.5,-.33,z*TRACK*.96],.012,5),...each(2,i=>nut({r:.016,at:[1.885,i?.7:.2,z*TRACK*.96],out:[1,0,0]})))
  s.push(...bx(F.OWN,.11,.045,l,1.84,.735,0,{bevel:.01}),...bx(F.OWN,.035,.09,l,1.795,.66,0,{bevel:.006}),...bx(F.OWN,.035,.08,l,1.795,.2,0,{bevel:.006}))
  // A pipe for the sprinklers and the lead of the signals under the walkway.
  s.push(...rod(F.RED,[1.62,-.42,-l/2],[1.62,-.42,l/2],.028,8),...rod(F.RUBBER,[1.72,-.4,-l/2],[1.72,-.4,l/2],.012,5))
  return gather(s)
}

// ---- A trestle of so many storeys. It is stretched to its height, so its bolts are
// drawn a little flat, which nobody sees.
export const trestle=tiers=>()=>{
  const s=[],h=tiers*TIER,wide=y=>1.5+(h-y)*BATTER,post=(a,b,w,d)=>{const m=a.map((v,i)=>(v+b[i])/2),long=kit.length(kit.minus(b,a));return bx(F.OWN,w,long,d,...m,{bevel:.012,roll:Math.atan2(a[0]-b[0],b[1]-a[1])})}
  for(const k of [-1,1]){
    // Doubled posts with packing blocks between them, on a concrete foot.
    for(const z of [-.09,.09])s.push(...post([k*wide(0),.12,z],[k*wide(h),h,z],.2,.1),...post([k*.8,.12,z],[k*.8,h,z],.17,.085))
    for(const x of [k*wide(0),k*.8])s.push(...bx(F.CONCRETE,.56,.3,.56,x,.05,0,{bevel:.03}),...bx(F.GALVANISED,.3,.012,.34,x,.206,0),...both(bx(F.GALVANISED,.012,.34,.24,.11,.36,0)).flatMap(m=>at([m],x,0,0)),...each(4,i=>nut({r:.02,at:[x+(i%2?.13:-.13),.212,i>1?.13:-.13],out:[0,1,0]})))
  }
  for(let i=0;i<tiers;i++){
    const a=i*TIER,b=a+TIER
    for(const z of [-.18,.18])s.push(...bx(F.OWN,wide(b)*2+.3,.24,.06,0,b-.12,z,{bevel:.008}))
    for(const k of [-1,1]){
      const p=[k*wide(a+.1),a+.24,k*.16],q=[-k*wide(b-.3),b-.32,k*.16]
      s.push(...post(p,q,.17,.055))
      for(const [x,y] of [[p[0],p[1]],[q[0],q[1]],[0,(p[1]+q[1])/2]])s.push(...nut({r:.024,at:[x*.985,y,k*.19],out:[0,0,k]}))
      for(const x of [k*wide(b),k*.8])s.push(...each(2,j=>nut({r:.024,at:[x+(j?.05:-.05),b-.12+(j?.05:-.05),.215],out:[0,0,1]})),...bx(F.OWN,.16,.26,.07,x,b-TIER*.5,0),...bx(F.GALVANISED,.26,.3,.008,x,b-.12,.214))
    }
  }
  s.push(...bx(F.OWN,3.9,.3,.26,0,h-.06,0,{bevel:.012}))
  return gather(s)
}

// ---- The station: what one sees from its platform. Origin on the ground, train along x.
const LONG=25
export function platform(){
  const s=[]
  for(const k of [-1,1]){
    const side=[]
    // Boards across the platform with a yellow edge, a skirting of slats below.
    side.push(...each(60,i=>slab(F.WOOD,LONG/60-.012,.045,3.36,(i+.5)*LONG/60-LONG/2,1.505+((i*5)%3)*.002,0)),...bx(F.YELLOW,LONG,.012,.16,0,1.533,-1.58),...bx(F.CREAM,LONG,.16,.05,0,1.42,-1.7),...bx(F.CREAM,LONG,.16,.05,0,1.42,1.7))
    side.push(...each(60,i=>slab(F.CREAM,.28,1.32,.026,(i+.5)*LONG/60-LONG/2,.7,1.63)),...bx(F.RED,LONG,.1,.045,0,.1,1.645),...bx(F.RED,LONG,.1,.045,0,1.28,1.645))
    // A hand rail behind, open at both ends; gates before the train.
    side.push(...each(11,i=>[...bx(F.CREAM,.09,1.06,.09,(i-5)*2.3,2.05,1.5,{bevel:.012}),...ball(F.YELLOW,.06,[(i-5)*2.3,2.64,1.5],7,4)]),...each(10,i=>[...bx(F.RED,2.2,.07,.09,(i-4.5)*2.3,2.5,1.5,{bevel:.014}),...slab(F.CREAM,2.2,.045,.05,(i-4.5)*2.3,1.72,1.5),...each(8,j=>slab(F.CREAM,.045,.72,.028,(i-4.5)*2.3+(j-3.5)*.27,2.1,1.5))]))
    side.push(...each(8,i=>{const x=-5.6+i*1.62;return [...bx(F.STEEL,.06,.95,.06,x,2,-1.2),...rod(F.CHROME,[x+.05,2.38,-1.2],[x+1.2,2.38,-1.2],.018,6),...rod(F.CHROME,[x+.05,1.85,-1.2],[x+1.2,1.85,-1.2],.014,6),...rod(F.CHROME,[x+1.2,2.38,-1.2],[x+1.2,1.85,-1.2],.014,6),...panel(F.YELLOW,.24,.24,0,.012,.02).flatMap(m=>at([m],x+.62,2.12,-1.215,{yaw:Math.PI}))]}))
    s.push(...at(side,0,0,k*2.7,{yaw:k>0?0:Math.PI}))
  }
  // The desk of the operator with levers and lit buttons.
  const desk=[...bx(F.TINT,1.1,1,.5,0,.5,0,{bevel:.03}),...bx(F.STEEL,1.12,.03,.56,0,1.03,.0,{pitch:.18}),...each(8,i=>[...at([[F.CHROME,kit.disc(.035,0,.012,12)],[i%3?F.LAMP:F.RED,kit.dome(.024,.016,10,3,.012)]],-.4+(i%4)*.2,1.052+(i>3?-.0:0),i>3?.1:-.08,{pitch:-Math.PI/2+.18})]),...rod(F.CHROME,[.42,1.03,.0],[.46,1.32,.06],.013,6),...ball(F.RED,.036,[.46,1.34,.06]),...panel(F.SCREEN,.3,.16,0,.01).flatMap(m=>at([m],0,.72,.255))]
  s.push(...at(desk,6.6,1.53,-1.75,{yaw:Math.PI}))
  s.push(...each(5,i=>[...bx(F.WOOD,.34,.05,2.56,-13.1-i*.32,1.33-i*.26,2.7,{bevel:.01}),...bx(F.CREAM,.03,.26,2.5,-12.95-i*.32,1.2-i*.26,2.7)]),...[1.42,3.98].flatMap(z=>pipe(F.RED,kit.bend([[-12.6,2.4,z],[-14.6,.95,z],[-14.6,.05,z]],.12),.035,8)))
  return gather(s)
}
export function posts(){
  const s=[]
  for(const k of [-1,1])for(let i=0;i<5;i++){
    const x=(i-2)*5.7
    s.push(...bx(F.TINT,.2,3.3,.2,x,3.1,k*3.9,{bevel:.03}),...bx(F.CREAM,.3,.34,.3,x,1.7,k*3.9,{bevel:.03}),...bx(F.CREAM,.28,.1,.28,x,4.3,k*3.9,{bevel:.03}))
    for(const t of [-1,1])s.push(...at([[F.TINT,kit.plate([[0,0],[.09,0],[.16,.34],[.4,.62],[.72,.74],[.72,.86],[0,.86]],{z0:-.045,z1:.045,bevel:.012,back:true})],...at([[F.YELLOW,kit.disc(.07,-.055,.055,14)]],.2,.58,0)],x+t*.1,3.72,k*3.9,t<0?{yaw:Math.PI}:{}))
  }
  return gather(s)
}
// The roof over the train: striped boards on rafters, a scalloped edge, the crest.
export function canopy(){
  const s=[],n=26,w=26
  for(const k of [-1,1]){
    const tilt=k*.27,slope=(x,z,y=0)=>[x,5.35+Math.cos(tilt)*y-Math.sin(tilt)*z,k*2.25+Math.cos(tilt)*z+Math.sin(tilt)*y]
    s.push(...each(n,i=>slab(i%2?F.CREAM:F.TINT,w/n-.012,.05,4.7,...slope((i+.5)*w/n-w/2,0,.05),{pitch:tilt})),...each(9,i=>bx(F.WOOD,.09,.16,4.6,...slope((i-4)*3.1,0,-.05),{pitch:tilt})),...each(3,i=>bx(F.WOOD,w-.2,.12,.09,...slope(0,(i-1)*1.9,-.17),{pitch:tilt})))
    s.push(...each(n,i=>at([[i%2?F.CREAM:F.TINT,kit.plate([[-.49,.1],[-.49,-.16],[-.36,-.29],[-.18,-.36],[0,-.38],[.18,-.36],[.36,-.29],[.49,-.16],[.49,.1]],{z0:-.015,z1:.015,back:true})]],(i+.5)*w/n-w/2,4.74,k*4.55)),...rod(F.CREAM,[-w/2,4.85,k*4.56],[w/2,4.85,k*4.56],.045,8))
    s.push(...bulbs(26,.04,i=>[i*w/26-w/2+.5,4.66,k*4.58],[0,-.2,k]))
    // The board with the name, framed with bulbs and two herons' wings at its ends.
    s.push(...at([...bx(F.YELLOW,15,1.5,.12,0,0,0,{bevel:.02}),...framed(F.TINT,14.7,1.24,.13,.05,.11),...bulbs(22,.042,i=>[(i-10.5)*.675,.685,.11]),...bulbs(22,.042,i=>[(i-10.5)*.675,-.685,.11])],0,6.55,k*.42,{yaw:k>0?0:Math.PI}))
    s.push(...each(6,i=>{const x=(i-2.5)*4.2;return [bulb(.055,[x,4.55,k*2.2],[0,-1,0]),rod(F.BLACK,[x,4.62,k*2.2],[x,5.3,k*2.2],.012,5),spin(F.TINT,[[.26,-.1],[.24,-.07],[.09,.02],[.05,.1],[0,.1]],12,[x,4.66,k*2.2]),spin(F.WHITE,[[.255,-.1],[.09,.005],[0,.01]],12,[x,4.66,k*2.2],{inward:true})].flat()}))
  }
  return gather(s)
}
export {TAU}
