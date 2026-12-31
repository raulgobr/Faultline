import {hullAt,LINER} from '../../src/game/areas/airport-mesh.js'
import {dense} from '../../src/game/automotive-mesh.js'
import {F,TAU,beam,bead,bolt,box,curved,face,hide,model,patch,rect,rim,rod,rounded,slab,steps,surface,trace,turnedZ} from './airport-kit.mjs'

// The hull of the airliner from close by. It keeps the tube of the plain model, see
// airport-mesh.js; every seam, frame and door is laid on its skin.
const {radius:R,axis:AXIS,cuts:CUT}=LINER
const {PI,cos,sin}=Math
const outside=p=>[p[0],p[1]-hullAt(p[2]).y,0]
const skin=(a,z)=>{const {r,y}=hullAt(z);return [cos(a)*r,y+sin(a)*r*1.03,z]}
export const round=surface(skin,outside)
// One side of the hull: metres up from the middle, metres along.
export const flank=s=>surface((u,z)=>skin(s>0?u/R:PI-u/R,z),outside)
const SIDES=[1,-1],COLUMNS=72,around=steps(0,TAU,COLUMNS)
const rows=(from,to,n,ease=1)=>steps(0,1,n).map(t=>from+(to-from)*t**ease)
const NOSE=rows(CUT[0],CUT[1],26,1.7),TUBE=rows(CUT[1],CUT[2],5),TAIL=rows(CUT[4],CUT[5],16)
// How far things lie above the skin: paint, seams, frames.
const PAINT=.005,LINE=.0095,EDGE=.012

const hoop=(z,w=.009,lift=LINE)=>trace(round,around.slice(0,-1).map(a=>[a,z]),w,{lift})
const run=(s,u,z0,z1,w=.008,n=1)=>trace(flank(s),steps(z0,z1,n).map(z=>[u,z]),w,{closed:false,lift:LINE})
const hatch=(s,u,z,h,w,r=.05,wide=.01,lift=LINE)=>trace(flank(s),dense(rect(u,z,h,w,r),.16),wide,{lift})

// ---- open ends ----
// What one sees where the hull has broken: ribs, the floor with its seats, lockers.
export function broken(z,dir){
  const m=model(),{y,r}=hullAt(z),back=z-dir*.42,at=(a,k,q)=>[cos(a)*r*k,y+sin(a)*r*1.03*k,q]
  const ring=(k0,z0,k1,z1,n)=>{
    const mesh=face([at(0,k0,z0),at(.1,k0,z0),at(.1,k1,z1)],n)
    mesh.v.length=0
    for(let i=0;i<36;i++){const a=i/36*TAU,b=(i+1)/36*TAU;mesh.add(face([at(a,k0,z0),at(b,k0,z0),at(b,k1,z1),at(a,k1,z1)],n??[-cos((a+b)/2),-sin((a+b)/2),0]))}
    return mesh
  }
  m.put(F.ALUMINIUM,ring(1,z,.955,z,[0,0,dir]),ring(.955,z,.955,back))
  m.put(F.YELLOW,ring(.955,back+dir*.12,.9,back+dir*.12,[0,0,dir]))
  m.put(F.BLACK,ring(.955,back,.001,back,[0,0,dir]))
  const floor=y-.55
  m.put(F.ALUMINIUM,box(-1.72,1.72,floor-.09,floor,Math.min(back,z-dir*.03),Math.max(back,z-dir*.03)))
  for(const s of SIDES){
    m.put(F.CREAM,box(Math.min(s*.62,s*1.5),Math.max(s*.62,s*1.5),y+.95,y+1.32,Math.min(back,z-dir*.1),Math.max(back,z-dir*.1)))
    for(const k of [.62,1.08,1.54])m.put(F.BLUE,slab(s*k-.2,s*k+.2,floor+.3,floor+1.12,back-.02+dir*.1,back+.1+dir*.1,.05))
  }
  return m
}
const skinOf=(zs,extra=()=>{})=>{
  const m=model().put(F.OWN,hide(round,around,zs))
  m.add(broken(zs.at(-1),1))
  if(zs[0]>-17)m.add(broken(zs[0],-1))
  extra(m)
  return m
}

// ---- windows and doors ----
const LEVEL=.235*R,PITCH=.56
function pane(m,S,z,blind,fine){
  if(!fine){
    m.put(F.GREY,patch(S,rect(LEVEL,z,.39,.295,.11,2),.006)).put(F.WINDOW,patch(S,rect(LEVEL,z,.32,.225,.09,2),.012))
    return
  }
  const ring=(h,w)=>rect(LEVEL,z,h,w,w*.36,2)
  m.put(F.WHITE,rim(S,ring(.41,.31),ring(.37,.272),.002,.014))
  m.put(F.ALUMINIUM,rim(S,ring(.37,.272),ring(.335,.237),.014,.012))
  m.put(F.RUBBER,rim(S,ring(.335,.237),ring(.312,.214),.012,.004))
  m.put(F.WINDOW,patch(S,ring(.314,.216),.0045))
  if(blind>0){
    const top=LEVEL+.148,low=top-.29*blind
    m.put(F.CREAM,patch(S,rounded([[low,z-.1],[top,z-.1],[top,z+.1],[low,z+.1]],.05,2),.0062))
  }
}
// A door for people with its frame, sill, handle and hinges.
function door(m,s,z,fine){
  const S=flank(s),u=.275,w=1,h=1.95
  const ring=(a,b,r)=>dense(rect(u,z,h+a,w+b,r),.13)
  m.put(F.GREY,trace(S,ring(.2,.2,.18),.045,{lift:.0075}))
  m.put(F.GAP,trace(S,ring(0,0,.12),fine?.022:.035,{lift:.0105}))
  pane(m,S,z,0,fine)
  if(!fine)return
  m.put(F.ALUMINIUM,trace(S,ring(.07,.07,.14),.016,{lift:.0095}))
  m.put(F.STEEL,patch(S,rect(u-h/2-.1,z,.09,.92,.02),.012),bead(S,[[u-h/2-.045,z-.47],[u-h/2-.045,z+.47]],.03,.016,{closed:false}))
  // Handle in its hollow, with a red mark beside it.
  m.put(F.GAP,patch(S,rect(.02,z+.27,.14,.3,.04),.011)).put(F.CHROME,bead(S,[[.02,z+.16],[.02,z+.38]],.05,.024,{closed:false,lift:.011}))
  m.put(F.RED,patch(S,rect(.17,z+.27,.035,.26),.011),patch(S,rect(-.13,z+.27,.035,.26),.011))
  for(const k of [-.62,.3,.92])m.put(F.ALUMINIUM,bead(S,[[u+k-.09,z-.5],[u+k+.09,z-.5]],.11,.022,{closed:false,lift:.004}))
  for(const k of [-1,1])m.put(F.GAP,patch(S,rect(u+.83,z+k*.2,.05,.22,.02),.0115))
  m.put(F.YELLOW,patch(S,rect(1.52,z,.05,.34),.008))
}
// A hatch for freight below the floor, on the right.
function freight(m,z,fine){
  const S=flank(1),u=-1.52
  m.put(F.GAP,trace(S,dense(rect(u,z,1.1,1.75,.09),.18),fine?.02:.035,{lift:.012}))
  if(!fine)return
  m.put(F.ALUMINIUM,trace(S,dense(rect(u,z,1.2,1.85,.12),.18),.03,{lift:.0085}))
  for(const k of [-.55,0,.55])m.put(F.STEEL,bead(S,[[u+.55,z+k-.13],[u+.55,z+k+.13]],.07,.03,{closed:false,lift:.004}))
  for(const k of [-.62,-.2,.2,.62])m.put(F.GAP,trace(S,rect(u-.4,z+k,.13,.2,.03),.008,{lift:.0125})).put(F.STEEL,bead(S,[[u-.44,z+k],[u-.36,z+k]],.03,.012,{closed:false,lift:.011}))
  m.put(F.RED,patch(S,rect(u,z-.96,.12,.05),.0125))
}
function blade(m,z,a=PI/2,h=.3){
  // An aerial as a small swept fin.
  const p=round.f(a,z),n=round.normal(a,z),at=(k,d)=>[p[0]+n[0]*k,p[1]+n[1]*k,p[2]+d],t=[cos(a+PI/2)*.018,sin(a+PI/2)*.018,0]
  for(const s of [1,-1]){
    const q=[at(-.02,-.2),at(-.02,.17),at(h,.2),at(h,.06)].map(c=>c.map((x,k)=>x+t[k]*s))
    m.put(F.WHITE,face(q,t.map(x=>x*s/.018)))
  }
  m.put(F.WHITE,face([at(h,.06),at(h,.2),at(h,.2).map((x,k)=>x+t[k]),at(h,.06).map((x,k)=>x+t[k])],n))
  m.put(F.WHITE,beam(at(-.02,-.2),at(h,.06),.036,.012),beam(at(-.02,.17),at(h,.2),.036,.01))
}
const noise=n=>{const x=Math.sin(n*127.1+11.7)*43758.5453;return x-Math.floor(x)}
function panes(from,to,{doors=[],exits=[],seams=[],fine,seed=0}){
  const m=model(),n=Math.round((to-from-.5)/PITCH)
  for(const s of SIDES){
    const S=flank(s)
    for(let i=0;i<n;i++){
      const z=from+.25+(i+.5)*(to-from-.5)/n
      if(doors.some(d=>Math.abs(d-z)<.95))continue
      const k=noise(i*3.7+s*9+seed)
      pane(m,S,z,k<.62?0:k<.8?.42:k<.9?.7:1,fine)
    }
    for(const d of doors)door(m,s,d,fine)
    for(const z of exits){
      m.put(F.GAP,trace(S,dense(rect(LEVEL+.02,z,1.05,.56,.1),.15),.018,{lift:.011}))
      if(fine)m.put(F.GREY,trace(S,dense(rect(LEVEL+.02,z,1.15,.66,.13),.15),.035,{lift:.0075})).put(F.RED,patch(S,rect(LEVEL+.42,z,.04,.2),.012))
    }
    if(fine){
      for(const u of [2.62,1.42,-.98,-2.25])m.put(F.GAP,run(s,u,from,to))
      for(const [u,z,h,w] of [[-1.7,from+1.1,.3,.42],[-2.55,from+2.2,.24,.5],[-1.95,to-1.4,.42,.3]])m.put(F.GAP,hatch(s,u,z,h,w))
    }
  }
  for(const z of seams)m.put(F.GAP,hoop(z,fine?.011:.02))
  return m
}

// ---- the nose ----
function nose(){
  const m=skinOf(NOSE)
  m.put(F.GAP,hoop(-17.02,.012),hoop(-14.9),hoop(-12.02,.012))
  // Strips lead lightning over the radome.
  for(let i=0;i<6;i++){const a=TAU*(i+.5)/6;m.put(F.ALUMINIUM,trace(round,steps(-17.86,-17.06,6).map(z=>[a,z]),.03,{closed:false,lift:.008}))}
  for(const s of SIDES){
    const S=flank(s)
    for(const u of [1.42,-.98])m.put(F.GAP,run(s,u,-16.2,CUT[1],.008,10))
    for(const [u,z,h,w] of [[-.55,-14.2,.5,.7],[-1.55,-15.3,.45,.6],[-1.62,-12.9,.3,.9],[.75,-15.05,.22,.3]])m.put(F.GAP,hatch(s,u,z,h,w))
    // Pitot tubes, the vane that feels the angle of the wind, static ports.
    for(const [u,z] of [[-.35,-16.35],[-.62,-16.2],[.12,-16.0]]){
      const p=S.at(u,z,-.01),q=S.at(u,z,.13)
      m.put(F.STEEL,rod(p,[q[0],q[1],q[2]-.05],.016,6),rod([q[0],q[1],q[2]+.04],[q[0],q[1],q[2]-.27],.014,8,{r2:.009})).put(F.GAP,trace(S,rect(u,z,.12,.2,.03),.008,{lift:.0115}))
    }
    m.put(F.ALUMINIUM,patch(S,rect(-.12,-15.35,.2,.2,.1,3),.009)).put(F.DARK_STEEL,beam(S.at(-.12,-15.38,.01),S.at(-.12,-15.2,.09),.012,.05))
    m.put(F.ALUMINIUM,patch(S,rect(-.15,-14.05+.9,.16,.34,.04),.0085))
    for(const k of [-.1,0,.1])m.put(F.GAP,patch(S,rect(-.15,-13.15+k,.03,.03,.014,2),.012))
    m.put(F.CLEAR,patch(S,rect(.62,-12.6,.2,.26,.09,3),.016)).put(F.ALUMINIUM,rim(S,rect(.62,-12.6,.26,.32,.12,3),rect(.62,-12.6,.2,.26,.09,3),.002,.018)).put(F.REFLECTOR,patch(S,rect(.62,-12.6,.19,.25,.09,3),.008))
  }
  blade(m,-13.3)
  m.put(F.STEEL,rod([0,3.3-1.03*1.5,-16.2],[0,1.5,-16.0],.02,6))
  return m
}
// Six panes in front of the crew: glass, seal, a screwed frame and wipers.
function cockpit(fine){
  const m=model(),W=[[[.035,-16.86],[.60,-16.66],[.53,-15.86],[.035,-15.98]],[[.655,-16.6],[1.0,-16.28],[.93,-15.52],[.585,-15.8]],[[1.05,-16.18],[1.3,-15.86],[1.27,-15.3],[.985,-15.46]]]
  for(const s of SIDES){
    // From the middle of the roof towards the side, in radians and metres.
    const S=surface((a,z)=>skin(PI/2-s*a,z),outside),M=surface((u,z)=>skin(PI/2-s*u/1.4,z),outside),flat=p=>[p[0]*1.4,p[1]]
    for(const w of W){
      const edge=dense(rounded(w.map(flat),.09,3),.14)
      m.put(F.WINDOW,curved(S,w,fine?8:4,fine?6:3,.009))
      m.put(F.BLACK,bead(M,edge,fine?.07:.1,.014,{lift:.004}))
      if(!fine)continue
      const c=edge.reduce((a,p)=>[a[0]+p[0]/edge.length,a[1]+p[1]/edge.length],[0,0])
      const wide=edge.map(([u,z])=>[c[0]+(u-c[0])*1.13,c[1]+(z-c[1])*1.13])
      m.put(F.ALUMINIUM,trace(M,wide,.05,{lift:.0085}))
      wide.forEach(([u,z],i)=>{if(i%2)m.put(F.DARK_STEEL,bolt(M.at(u,z,.0085),M.normal(u,z),.011,.004))})
    }
    if(!fine)continue
    const arm=[[.1,-16.93],[.2,-16.6],[.43,-16.16]].map(([a,z])=>S.at(a,z,.045))
    m.put(F.BLACK,rod(arm[0],arm[1],.014,6),rod(arm[1],arm[2],.011,6)).put(F.RUBBER,beam(S.at(.2,-16.62,.026),S.at(.47,-15.98,.026),.016,.03))
    m.put(F.DARK_STEEL,rod(S.at(.1,-16.93,-.01),S.at(.1,-16.93,.07),.035,8))
  }
  if(fine)m.put(F.DARK_STEEL,...[-.3,.3].map(a=>rod(round.at(PI/2+a,-15.4,-.01),round.at(PI/2+a,-15.4,.03),.05,10)))
  return m
}

// ---- the tail ----
function tail(){
  const m=skinOf(TAIL)
  m.put(F.GAP,hoop(11.02,.012),hoop(13.1),hoop(16.6,.012))
  for(const s of SIDES){
    for(const u of [1.42,-.98])m.put(F.GAP,run(s,u,11,16.4,.008,8))
    for(const [u,z,h,w] of [[-1.5,12.2,.4,.6],[-1.1,14.4,.55,.8],[.1,17.1,.26,.5]])m.put(F.GAP,hatch(s,u,z,h,w))
    // The plate behind which the tailplane turns.
    const S=flank(s),y=1.0
    m.put(F.ALUMINIUM,trace(S,dense([[y-.55,13.4],[y-.55,16.5],[y+.75,16.5],[y+.75,13.4]],.4),.022,{lift:.011}))
    for(let z=13.6;z<16.4;z+=.4)for(const k of [-.55,.75])m.put(F.DARK_STEEL,bolt(S.at(y+k,z,.01),S.normal(y+k,z),.014,.004))
    m.put(F.GAP,...[0,1,2,3].map(i=>patch(S,rect(-.75+i*.06,16.95,.028,.42),.011)))
  }
  // The outlet of the auxiliary turbine closes the hull.
  const {y,r}=hullAt(17.9)
  m.put(F.STEEL,turnedZ([[17.7,r+.03],[18.05,r*.98],[18.32,r*.86],[18.32,r*.76],[17.9,r*.7]],28).moved(0,y,0)).put(F.BLACK,turnedZ([[17.94,r*.72],[17.94,0]],20).moved(0,y,0).reversed())
  m.put(F.BLACK,slab(-.05,.05,y-r-.5,y-r+.1,15.6,16,.02))
  return m
}

// ---- paint that lies on the hull ----
const belly=(zs,extra)=>{const m=model().put(F.OWN,hide(round,around.filter((_,i)=>i>=42&&i<=66),zs,PAINT));extra?.(m);return m}
const band=(zs,twice=true)=>{
  const m=model()
  for(const s of SIDES){
    m.put(F.OWN,hide(flank(s),[-.02,.02,.055,.09].map(a=>a*R),zs,.006))
    if(twice)m.put(F.OWN,hide(flank(s),[-.047*R,-.035*R],zs,.006))
  }
  return m
}
// The bay of the front wheel with its two doors.
function wheelBay(m){
  const S=surface((u,z)=>skin(-PI/2+u/R,z),outside)
  m.put(F.BLACK,patch(S,dense(rect(0,-13.25,.84,2.3,.05),.4),.012)).put(F.ALUMINIUM,trace(S,dense(rect(0,-13.25,.88,2.34,.05),.4),.03,{lift:.014}))
  for(const s of SIDES)for(const [z0,z1] of [[-14.38,-13.36],[-13.32,-12.14]]){
    m.put(F.OWN,slab(s*.45-.018,s*.45+.018,1.13,1.72,z0,z1,.012)).put(F.STEEL,rod([s*.43,1.5,(z0+z1)/2],[s*.12,1.75,(z0+z1)/2],.018,6))
    m.put(F.GREY,box(Math.min(s*.43,s*.424),Math.max(s*.43,s*.424),1.22,1.6,z0+.12,z1-.12))
  }
  for(const s of SIDES)m.put(F.GAP,hatch(s,-2.3,-15.6,.3,.5))
}

export function* hull(){
  const boxed=(name,m,shade={reach:.5,strength:.8})=>({name,of:name.replace('+',''),model:m,shade})
  yield boxed('linerNose+',nose())
  yield boxed('linerTube+',skinOf(TUBE,m=>m.put(F.GAP,hoop(-11.98,.012),hoop(-9.6),hoop(-7.2))))
  yield boxed('linerTail+',tail())
  yield boxed('linerBelly+',belly(TUBE),false)
  yield boxed('linerBellyNose+',belly(NOSE.slice(3),wheelBay))
  yield boxed('linerBellyTail+',belly(TAIL.slice(0,-2)),false)
  yield boxed('linerStripe+',band(TUBE),false)
  yield boxed('linerStripeNose+',band(NOSE.slice(7)),false)
  yield boxed('linerStripeTail+',band(TAIL.slice(0,-1)),false)
  for(const fine of [false,true]){
    const plus=fine?'+':'',shade=false
    yield boxed('linerCockpit'+plus,cockpit(fine),shade)
    const front=panes(CUT[1],CUT[2],{doors:[-10.9],fine,seams:fine?[]:[-9.6,-7.2]}),rear=panes(CUT[3],CUT[4],{doors:[9.9],fine,seed:31,seams:fine?[]:[6.6]})
    freight(front,-7.6,fine)
    freight(rear,7.7,fine)
    if(fine)for(const z of [-8.6,-5.2])blade(front,z,PI/2,.34)
    if(fine){blade(front,-6.4,-PI/2,.3);blade(rear,9.2,PI/2,.26)}
    yield boxed('linerPanes'+plus,front,shade)
    yield boxed('linerPanesMid'+plus,panes(CUT[2],CUT[3],{exits:[-1.7,-.6],fine,seed:17,seams:fine?[]:[0]}),shade)
    yield boxed('linerPanesRear'+plus,rear,shade)
  }
}
