import {F,TAU,at,ball,both,bulb,bulbs,bx,cloth,each,egg,framed,gather,kit,panel,pipe,rod,scribble,sheet,spin,steps,nut,slab} from './pier-tools.mjs'
import {star} from './pier-stalls.mjs'

// What stands along the boardwalk and between the rides: benches, bins, posts with
// bulbs, huts, fences, parasols, the planks under foot. Everything stands on y=0.

export function bench(){
  const s=[]
  for(const k of [-1,0,1]){
    // A cast frame: feet, seat and back in one curve, an arm that ends in a scroll.
    const x=k*.94
    s.push(...at([[F.BLACK,kit.plate([[-.3,0],[-.2,0],[-.17,.1],[.13,.1],[.17,0],[.27,0],[.22,.16],[.24,.42],[-.2,.42],[-.31,.92],[-.37,.92],[-.27,.4],[-.24,.16]],{z0:-.022,z1:.022,bevel:.007,back:true})]],x,0,0,{yaw:-Math.PI/2}))
    s.push(...pipe(F.BLACK,kit.curve([[x,.62,-.3],[x,.68,-.1],[x,.68,.16],[x,.64,.26],[x,.57,.25],[x,.57,.2],[x,.6,.19]],2),.019,6),...rod(F.BLACK,[x,.42,.2],[x,.64,.24],.014,6),...both(nut({r:.012,at:[.0,.02,.24],out:[0,1,0]})).slice(0,1).flatMap(m=>at([m],x,0,0)))
  }
  s.push(...each(5,i=>bx(F.WOOD_TINT,2.1,.032,.075,0,.447-.012*Math.abs(i-2)*.5,.2-i*.09,{bevel:.009})),...each(4,i=>bx(F.WOOD_TINT,2.1,.078,.03,0,.56+i*.105,-.245-i*.026,{bevel:.009,pitch:-.2})),
    ...each(3,k=>each(4,i=>nut({r:.009,n:5,drive:'none',at:[(k-1)*.94,.56+i*.105,-.226-i*.026],out:[0,.2,1]}))),...each(3,k=>each(5,i=>nut({r:.009,n:5,drive:'none',at:[(k-1)*.94,.464-.012*Math.abs(i-2)*.5,.2-i*.09],out:[0,1,0]}))))
  s.push(...at([...panel(F.BRASS,.18,.06,0,.006,.008),...scribble(F.DARK_STEEL,.14,.03,2,.0065,5)],0,.77,-.262,{pitch:-.2}))
  return gather(s)
}
export function bin(){
  const s=[],r=.27
  s.push(...spin(F.DARK_STEEL,[[r-.03,.03],[r-.03,.84],[r-.06,.84]],24),...each(18,i=>{const a=i/18*TAU;return bx(F.WOOD_TINT,.076,.78,.022,Math.sin(a)*r,.47,Math.cos(a)*r,{yaw:a,bevel:.006})}))
  for(const y of [.17,.76])s.push(...spin(F.BLACK,[[r+.012,y-.02],[r+.02,y-.016],[r+.02,y+.016],[r+.012,y+.02]],28))
  s.push(...each(4,i=>bx(F.BLACK,.05,.06,.05,Math.sin(i*TAU/4+.7)*.2,.03,Math.cos(i*TAU/4+.7)*.2)))
  // A domed lid on four struts, a bag folded over the rim, an ash tray, a painted sign.
  s.push(...spin(F.BLACK,[[.3,.85],[.31,.87],[.3,.89],[.2,.89]],28),...spin(F.TINT,[[.31,1.08],[.315,1.1],[.27,1.17],[.15,1.22],[.04,1.235],[0,1.235]],28),...spin(F.BLACK,[[.3,1.085],[.12,1.15],[0,1.16]],24,[0,0,0],{inward:true}),...ball(F.BRASS,.028,[0,1.255,0]),
    ...each(4,i=>{const a=i*TAU/4+.4;return rod(F.BLACK,[Math.sin(a)*.28,.87,Math.cos(a)*.28],[Math.sin(a)*.28,1.1,Math.cos(a)*.28],.011,6)}),
    ...spin(F.WHITE,[[.235,.7],[.24,.9],[.262,.912],[.275,.87],[.283,.79]],26),...spin(F.BLACK,[[0,.74],[.23,.74]],18))
  s.push(...at([...panel(F.CREAM,.17,.17,0,.008,.02),...at(star(F.TINT,.055,.006,.012,5),0,0,0)],0,.47,r+.014))
  return gather(s)
}
// A post of the garlands: turned foot in concrete, bands, a hook and a ball on top.
export function post(){
  const s=[],h=5
  s.push(...spin(F.CONCRETE,[[.19,0],[.19,.38],[.175,.42],[.1,.44],[0,.44]],20),...spin(F.TINT,[[.1,.44],[.1,.5],[.075,.54],[.07,.8],[.085,.84],[.085,.9],[.052,.95],[.046,h-.35],[.062,h-.32],[.062,h-.25],[.04,h-.2],[.036,h-.02]],16),
    ...kit.ring(nut({r:.016,at:[.135,.0,.0]}),4,{}).flatMap(m=>at([m],0,.43,0,{pitch:-Math.PI/2})))
  s.push(...spin(F.YELLOW,[[.0,-.09],[.05,-.075],[.085,-.02],[.085,.025],[.05,.08],[.012,.1],[.01,.2],[0,.21]],16,[0,h+.08,0]),...both(pipe(F.STEEL,kit.arc(.035,-1.2,3.6,10).map(([a,b])=>[a+.085,h-.12+b,0]),.008,6)))
  s.push(...spin(F.TINT,[[.056,1.6],[.056,1.68]],14),...bx(F.GREY,.1,.16,.07,0,1.45,.07),...pipe(F.RUBBER,[[.045,1.5,.03],[.055,3,.02],[.05,h-.3,.02]],.009,5))
  return gather(s)
}
const sag=t=>-.4*t*(1-t)
export const wire=()=>gather([...pipe(F.RUBBER,steps(0,1,16).map(t=>[t-.5,sag(t),0]),.0015,6,{caps:false})])
export const bulbString=()=>gather(each(9,i=>{
  const t=(i+.5)/9,x=t-.5,y=sag(t)
  return [...egg(F.OWN,.0165,.02,.0165,[x,y-.016,0],1,8,5),...spin(F.BLACK,[[.0062,-.0075],[.0062,.0005],[.0035,.0025],[0,.003]],6,[x,y,0]),...spin(F.BRASS,[[.0056,-.0105],[.0056,-.0072]],6,[x,y,0])]
}))
export const pennants=odd=>()=>gather(Array.from({length:6},(_,j)=>{
  const i=j*2+odd,a=i/12,b=(i+.86)/12
  const f=(u,v)=>{const x=a+(b-a)*(u*(1-v)+.5*v),y=sag(x);return [x-.5,y-v*.075,.012*v+.0045*Math.sin(v*5+i*2+u*2)*v]}
  const face=sheet(steps(0,1,3),steps(0,.985,5),f)
  return [[F.OWN,face],[F.OWN,face.reversed().raised(.0006)]]
}).flat())

// Wooden shingles on one slope, 2.4 m wide and eight rows down, along +z.
const shingles=()=>each(8,r=>each(14,i=>{
  const x=(i-6.5)*.168+(r%2?.06:0),y=.045-r*.004+.004*((i*5+r)%3),z=-.05+r*.18,f=r%2?F.CREAM:F.WHITE
  return [[f,sheet([x-.078,x+.078],[-.13,.12],(u,v)=>[u,y-v*.06,z+v],{up:true})],[f,sheet([x-.078,x+.078],[0,1],(u,v)=>[u,y-.0072-v*.02,z+.12],{flip:true})]]
}))
// A hut to sell tickets from (w 2.1, h 2.35, d 2), or without its window to change in.
export const hut=tickets=>()=>{
  const s=[],w=2.1,h=2.35,d=2,slope=.68
  const wall=(l,open)=>each(Math.round(h/.13),i=>{const y=(i+.5)*.1306;return open&&y>.95&&y<1.95?both(slab(F.WOOD_TINT,(l-open)/2,.127,.03,(l+open)/4,y,0,{pitch:-.05})):slab(F.WOOD_TINT,l,.127,.03,0,y,0,{pitch:-.05})})
  s.push(...at(wall(w-.06,tickets?1.1:.8),0,0,d/2-.02),...at(wall(w-.06),0,0,-d/2+.02,{yaw:Math.PI}),...both(at(wall(d-.06),w/2-.02,0,0,{yaw:Math.PI/2})))
  for(const x of [-1,1])for(const z of [-1,1])s.push(...bx(F.WHITE,.12,h,.12,x*(w/2-.02),h/2,z*(d/2-.02),{bevel:.014}))
  s.push(...bx(F.WHITE,w+.06,.14,d+.06,0,.07,0,{bevel:.012}))
  // Gables and a roof of wooden shingles with barge boards and a finial.
  const top=(w/2+.17)*Math.tan(slope)
  for(const z of [-1,1])s.push(...at([[F.WOOD_TINT,kit.plate([[-w/2,0],[w/2,0],[0,w/2*Math.tan(slope)]],{z0:-.02,z1:.02,bevel:.004,back:true})],...at(star(F.YELLOW,.15,.02,.045,8,.6),0,.32,0)],0,h,z*(d/2-.03),z<0?{yaw:Math.PI}:{}))
  for(const k of [-1,1])s.push(...at([...shingles()],0,h+top-.32,0,{yaw:k*Math.PI/2,pitch:slope}).flatMap(m=>[m]))
  for(const z of [-1,1])for(const k of [-1,1])s.push(...bx(F.WHITE,1.62,.13,.045,k*.62,h+.34,z*(d/2+.2),{roll:-k*slope,bevel:.012}))
  s.push(...bx(F.WHITE,.1,.07,d+.42,0,h+top-.28,0),...each(2,i=>[...spin(F.YELLOW,[[.05,0],[.03,.06],[.05,.13],[.03,.19],[0,.26]],12,[0,h+top-.26,(i*2-1)*(d/2+.2)])]))
  if(tickets){
    // The window: a counter, glass with a hole to speak through, a blind, a clerk's lamp.
    s.push(...bx(F.WOOD,1.3,.05,.34,0,.96,d/2+.05,{bevel:.012}),...at(framed(F.WHITE,1.06,.84,.08,-.02,.05),0,1.44,d/2+.0),...bx(F.CLEAR,1.06,.84,.006,0,1.44,d/2-.0),...at([[F.BRASS,kit.border(kit.circle(.1,20),kit.circle(.075,20),{z1:.02,bevel:.004})]],0,1.42,d/2+.004),...bx(F.BLACK,1.05,.02,1,0,.9,.4),
      ...bx(F.WOOD,1.9,.03,.5,0,1,.55),...at([...panel(F.CREAM,.36,.5,0,.01),...framed(F.BRASS,.36,.5,.025,0,.02),...scribble(F.BLACK,.28,.4,7,.0105,9)],.78,1.36,d/2+.018),...each(3,i=>bx([F.RED,F.YELLOW,F.BLUE][i],.12,.05,.08,-.3+i*.3,1.04,.62)),
      ...bx(F.TINT,w*.86,.56,.05,0,h*.72+.4,d/2+.03,{bevel:.01}),...at(framed(F.YELLOW,w*.78,.42,.05,0,.05),0,h*.72+.4,d/2+.055),...bulbs(9,.024,i=>[(i-4)*.22,h*.72+.66,d/2+.09]),...bulbs(9,.024,i=>[(i-4)*.22,h*.72+.14,d/2+.09]),...bulb(.04,[0,2.2,.5],[0,-1,0]))
  }else s.push(...at([...each(6,i=>bx(F.CREAM,.128,1.98,.03,(i-2.5)*.131,1,0,{bevel:.007})),...bx(F.WHITE,.78,.12,.025,0,.3,.025),...bx(F.WHITE,.78,.12,.025,0,1.7,.025),...bx(F.WHITE,1.52,.11,.022,0,1,.024,{roll:1.07}),...ball(F.BRASS,.032,[.31,1,.075]),...rod(F.BRASS,[.31,1,.02],[.31,1,.07],.012),...both(kit.hinge({kind:'heavy',h:.1,leaf:.2,at:[-.4,.3,.04]})).slice(0,2)],0,.1,d/2-.02),
    ...at(framed(F.WHITE,.82,2.02,.07,-.01,.05),0,1.1,d/2-.02),...at(kit.louvre({w:.34,h:.2,blades:4,finish:F.WHITE}),0,2.24,d/2),...bx(F.WOOD,.9,.05,.4,0,.12,d/2+.2),...pipe(F.ROPE,kit.sag([-.7,1.9,d/2+.03],[-.7,1.3,d/2+.03],0,3),.012,5),...pipe(F.ROPE,kit.arc(.13,0,TAU,16).slice(0,-1).map(([a,b])=>[-.75+a*.6,1.2+b,d/2+.04]),.016,6,{closed:true}))
  return gather(s)
}
// Twelve metres of picket fence, or rather one metre of it: it is stretched along x.
export function pickets(){
  const s=[],n=7,p=1/n
  for(const y of [.34,.82])s.push(...bx(F.TINT,1,.08,.036,0,y,-.02,{bevel:.007}))
  for(let i=0;i<n;i++){const x=(i+.5)*p-.5;s.push([F.TINT,kit.plate([[-.036,.06],[.036,.06],[.036,.98],[0,1.06],[-.036,.98]],{z0:-.002,z1:.022,bevel:.004,back:true}).moved(x,0,0)])}
  s.push(...bx(F.TINT,.085,1.12,.085,0,.56,-.07,{bevel:.012}),...spin(F.TINT,[[.055,0],[.06,.02],[.035,.05],[0,.075]],4,[0,1.12,-.07]))
  return gather(s)
}
// The railing of the boardwalk between two posts, 2.4 m.
export function railing(){
  const s=[],l=2.42
  s.push(...bx(F.TINT,l,.045,.17,0,1.05,0,{bevel:.012}),...bx(F.TINT,l,.09,.045,0,.975,0,{bevel:.008}),...bx(F.TINT,l,.07,.05,0,.14,0,{bevel:.008}),...bx(F.TINT,.13,1.02,.13,-l/2,.51,0,{bevel:.014}),...spin(F.TINT,[[.1,0],[.1,.03],[.06,.07],[0,.09]],4,[-l/2,1.07,0]))
  for(const k of [-1,1])s.push(...bx(F.TINT,2.38,.06,.036,0,.555,k*.02,{roll:k*.335,bevel:.008}))
  s.push(...kit.place([[F.TINT,kit.disc(.085,-.045,.045,12)],...nut({r:.022,n:6,at:[0,0,.045]})],{at:[0,.555,0]}))
  return gather(s)
}
export function parasol(){
  const s=[],r=1.35
  const f=(u,v)=>{const a=u*TAU,k=Math.abs(Math.sin(u*Math.PI*8)),q=.05+(r-.05)*v;return [Math.sin(a)*q*(1-.03*k*v),2.42-.5*Math.max(0,v)**1.35-.04*k*Math.sin(v*2.6),Math.cos(a)*q*(1-.03*k*v)]}
  s.push(...cloth(8,[F.OWN,F.WHITE],f,{across:4,down:7}),...each(8,i=>cloth(1,[i%2?F.WHITE:F.OWN],(u,v)=>{const a=(i+u)/8*TAU,k=Math.sin(u*Math.PI),q=r*(1-.03*k);return [Math.sin(a)*q,1.92-v*(.13+.03*Math.cos(u*TAU*4)),Math.cos(a)*q]},{across:12,down:2,flip:true})))
  s.push(...rod(F.WHITE,[0,-.1,0],[0,2.46,0],.022,10),...ball(F.WHITE,.04,[0,2.48,0]),...spin(F.ALUMINIUM,[[.035,1.72],[.045,1.74],[.045,1.8],[.03,1.82]],12),...spin(F.SAND,[[.32,-.02],[.2,.08],[.05,.13],[0,.13]],16),
    ...each(8,i=>{const a=i/8*TAU,p=(q,y)=>[Math.sin(a)*q,y,Math.cos(a)*q];return [...rod(F.ALUMINIUM,p(.04,2.4),p(r*.72,2.04),.007,5),...rod(F.ALUMINIUM,p(.04,1.78),p(r*.62,2.1),.007,5)]}))
  return gather(s)
}
export function deckchair(){
  const s=[],hang=kit.curve([[0,.92,-.76],[0,.62,-.46],[0,.4,-.14],[0,.34,.14],[0,.44,.48]],6)
  for(const x of [-.29,.29])s.push(...bx(F.WOOD,.028,1.32,.05,x,.49,-.13,{pitch:-.9,bevel:.007}),...bx(F.WOOD,.028,1.12,.05,x*.9,.27,.02,{pitch:1.12,bevel:.007}),...bx(F.WOOD,.026,.62,.04,x*1.08,.36,-.42,{pitch:.35,bevel:.006}),...nut({r:.014,at:[x*1.1,.34,.0],out:[Math.sign(x),0,0]}))
  for(const [y,z] of [[.92,-.76],[.45,.49],[.05,.46],[.05,-.42]])s.push(...rod(F.WOOD,[-.31,y,z],[.31,y,z],.017,8))
  const n=9
  s.push(...each(n,i=>{const f=(u,v)=>{const t=v*(hang.length-1),k=Math.max(0,Math.min(hang.length-2,Math.floor(t))),p=kit.between(hang[k],hang[k+1],t-k);return [((i+u)/n-.5)*.5,p[1]-.015*Math.cos(((i+u)/n-.5)*Math.PI),p[2]]},m=sheet([0,1],steps(0,1,22),f);return [[i%2?F.WHITE:F.OWN,m],[i%2?F.WHITE:F.OWN,m.reversed().raised(.004)]]}))
  // A towel over the back.
  s.push([F.WHITE,sheet(steps(0,1,8),steps(0,1,8),(u,v)=>[(u-.5)*.42,.97-Math.abs(v-.4)*.62+.01*Math.sin(u*9),-.8+(v-.4)*.5+.02*Math.sin(u*7)],{up:true})])
  return gather(s)
}
// Planks of the boardwalk, 4 m along z and 4.4 m across, with gaps between them, nailed
// twice on every joist. They lie on the ground that is drawn anyway, y=0. Dozens of these
// pieces are in view at once: a board is its top with two rounded edges, a nail a dot.
export function planks(){
  const n=30,pitch=4.4/n,s=[[F.GAP,sheet([-2.2,2.2],[-2,2],(x,z)=>[x,.009,z],{up:true})]],half=pitch/2-.004
  const across=[[-half,.01],[-half+.003,.019],[-half+.014,.0225],[half-.014,.0225],[half-.003,.019],[half,.01]]
  for(let i=0;i<n;i++){
    const x=(i+.5)*pitch-2.2,joint=-1.6+.8*((i*3)%5),lift=((i*7)%5)*.0012
    for(const [a,b] of [[-2,joint-.0025],[joint+.0025,2]])if(b-a>.05)s.push([F.OWN,sheet(steps(0,5,5),[a,b],(k,z)=>{const p=across[Math.max(0,Math.min(5,Math.round(k)))],o=k-Math.round(k);return [x+p[0]+o*.02,p[1]+lift,z]},{up:true,uv:(k,z)=>[x+across[Math.round(k)][0],z]})])
    for(let j=0;j<5;j++)for(const q of [-.034,.034]){
      const at=[x+q,.0231+lift,-1.57+.8*j+((i*13+j)%3-1)*.008]
      s.push([F.DARK_STEEL,sheet([-1,1],[-1,1],(u,v)=>[at[0]+(u+v)*.0042,at[1],at[2]+(v-u)*.0042],{up:true})])
    }
  }
  return gather(s)
}
// A bulb of 1 m in its socket, for all those that stand alone. The part gives its size.
export const oneBulb=()=>gather([...egg(F.OWN,1,1.06,1,[0,.04,0],1,14,10),...spin(F.BRASS,[[.34,-.42],[.4,-.46],[.4,-.7],[.3,-.74],[0,-.74]],12)])
export {TAU}
