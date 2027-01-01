import {F,SIDES,crate,facing,k,model,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {DECK,PIER,SLAB,pierRoof} from '../../src/game/areas/concourse-plan.js'

// One length of a pier, near and far. Walls are drawn at x=0 and look towards +x.
const L=PIER.long/2,LOW=DECK-SLAB,TOP=PIER.eaves+.42,WIDE=13
const bar=(near,...box)=>near?slab(...box,.012):crate(...box)

// ---- the lower floor: plinth, panels, a gate for the carts, a door, windows ----
export function base(near){
  const m=model(),gate=[-4.6,-1.4],h=3.5
  m.put(F.CONCRETE,crate(-.2,.24,0,.6,-L,gate[0]),crate(-.2,.24,0,.6,gate[1],L))
  m.put(F.OWN,crate(-.16,.16,.6,LOW,-L,gate[0]),crate(-.16,.16,.6,LOW,gate[1],L),crate(-.16,.16,h,LOW,...gate))
  m.put(F.GREY,crate(-.06,.06,0,h,...gate))
  for(const z of gate)m.put(F.YELLOW,crate(-.22,.26,0,h+.12,z-.1,z+.1,'y-'))
  m.put(F.WINDOW,crate(.155,.17,1.9,3.4,2.2,5.7,'x-'))
  m.put(F.BLUE,crate(.15,.18,.02,2.2,.1,1.2,'x-'))
  if(!near)return m
  for(let y=.1;y<h;y+=.16)m.put(F.GALVANISED,crate(.055,.075,y,y+.09,gate[0]+.1,gate[1]-.1,'x-'))
  for(const z of [2.2,3.4,4.55,5.7])m.put(F.WHITE,slab(.14,.2,1.86,3.44,z-.035,z+.035,.008))
  for(const y of [1.86,3.4])m.put(F.WHITE,slab(.14,.21,y,y+.06,2.17,5.73,.008))
  for(const z of [-5.6,1.7,4.1])m.put(F.GAP,crate(.158,.163,.62,LOW-.02,z-.008,z+.008,'x-'))
  m.put(F.GAP,crate(.158,.163,3.62,3.636,-L,L,'x-'))
  m.put(F.STEEL,slab(.2,.24,1,1.05,.95,1.08,.006),crate(.17,.19,.1,.3,.15,1.15,'x-'))
  // Above the door a lamp, beside it a hose, a hydrant box and pipes to the roof.
  m.add(k.place(k.wallLamp({kind:'bulkhead',size:.3}),{out:[1,0,0],at:[.16,2.55,.65]}))
  m.put(F.RED,slab(.16,.36,.9,1.55,-.95,-.35,.02))
  for(const z of [-5.95,-5.8])m.put(F.GALVANISED,rod([.26,.1,z],[.26,LOW,z],.045,10))
  for(const y of [1.2,2.9,4.4])m.put(F.DARK_STEEL,crate(.16,.31,y,y+.05,-6.05,-5.7,'x-'))
  m.add(k.place(k.louvre({w:1.1,h:.7}),{out:[1,0,0],at:[.165,4.2,1.7]}))
  return m
}

// ---- the glass of the upper floor ----
const posts=steps(-L,L,6)
function frame(m,near,free=()=>true){
  for(const z of posts)if(free(z))m.put(F.OWN,bar(near,-.1,.1,DECK,TOP,z-.045,z+.045))
  m.put(F.OWN,bar(near,-.16,.16,TOP-.16,TOP+.1,-L,L),bar(near,-.13,.13,DECK,DECK+.14,-L,L))
}
export function glass(near){
  const m=model()
  frame(m,near)
  m.put(F.OWN,bar(near,-.08,.08,DECK+1.02,DECK+1.1,-L,L))
  if(near)fittings(m,-L,L)
  return m
}
// A rail to lean on, a warm air grille along the pane, and blinds rolled up below the roof.
function fittings(m,a,b){
  m.put(F.STEEL,rod([-.3,DECK+1.06,a+.1],[-.3,DECK+1.06,b-.1],.024,10))
  for(const z of posts)if(z>a+.05&&z<b-.05)m.put(F.STEEL,rod([-.1,DECK+1.02,z],[-.3,DECK+1.05,z],.012,6))
  m.put(F.ALUMINIUM,crate(-.42,-.14,DECK+.001,DECK+.016,a,b,'y-'))
  for(const x of [-.36,-.3,-.24,-.18])m.put(F.GAP,crate(x-.012,x+.012,DECK+.016,DECK+.018,a,b,'y-'))
  m.put(F.WHITE,k.tubeMesh([[-.2,TOP-.28,a+.05],[-.2,TOP-.28,b-.05]],.07,{n:10}))
}
export const GATE={wide:4,high:3}
export function gate(near){
  const m=model(),w=GATE.wide/2,h=DECK+GATE.high
  frame(m,near,z=>Math.abs(z)>w)
  for(const s of SIDES)m.put(F.OWN,bar(near,-.08,.08,DECK+1.02,DECK+1.1,s>0?w:-L,s>0?L:-w))
  // The portal of the bridge: a deep frame with its doors slid aside.
  for(const s of SIDES)m.put(F.WHITE,bar(near,-.5,.35,DECK,h+.3,s*w-.14,s*w+.14))
  m.put(F.WHITE,bar(near,-.5,.35,h,h+.34,-w-.14,w+.14))
  for(const s of SIDES)m.put(F.GREY,crate(-.06,.02,DECK+.02,h,s*w*.62-(w*.38-.14)*.5-.2*s,s*w*.62+(w*.38-.14)*.5+.2*s))
  if(!near)return m
  for(const s of SIDES)fittings(m,s>0?w+.2:-L,s>0?L:-w-.2)
  m.put(F.RUBBER,crate(-.5,.35,DECK,DECK+.02,-w+.14,w-.14,'y-'))
  m.put(F.GLOSS_BLACK,slab(-.54,-.5,h+.06,h+.28,-.5,.5,.01))
  for(const s of SIDES)m.put(F.YELLOW,crate(-.52,-.5,DECK+.9,DECK+1.1,s*w-.1,s*w+.1))
  return m
}

// ---- the roof ----
const arch=(xs,zs,lift,up)=>facing(sheet(xs,zs,(x,z)=>[x,pierRoof(x)+lift,z]),[0,up,0])
export function roof(near){
  const m=model(),xs=steps(-WIDE,WIDE,near?26:12),thick=.5
  m.put(F.OWN,arch(xs.filter(x=>Math.abs(x)>1.4).length?steps(-WIDE,-1.3,near?12:6):xs,[-L,L],thick,1),arch(steps(1.3,WIDE,near?12:6),[-L,L],thick,1))
  // A skylight along the crown.
  m.put(F.OWN,crate(-1.36,-1.2,pierRoof(1.3)+.3,pierRoof(0)+.72,-L,L,'y-'),crate(1.2,1.36,pierRoof(1.3)+.3,pierRoof(0)+.72,-L,L,'y-'))
  m.put(F.CLEAR,crate(-1.2,1.2,pierRoof(0)+.62,pierRoof(0)+.68,-L,L,'z-z+'))
  for(const s of SIDES){
    const y=pierRoof(WIDE)
    m.put(F.OWN,crate(s*WIDE-.05,s*WIDE+.05,y-.06,y+thick+.05,-L,L))
    m.put(F.DARK_STEEL,crate(s*(WIDE-.32)-.14,s*(WIDE-.32)+.14,y+thick-.02,y+thick+.03,-L,L,'y-'))
  }
  if(!near)return m
  for(const z of steps(-L+.35,L-.35,16))for(const [a,b] of [[-WIDE,-1.4],[1.4,WIDE]])m.put(F.OWN,facing(sheet(steps(a,b,10),[0,1,1,2,2,3],(x,v)=>{
    const [dz,dy]=v<=1?[-.016,.05*v]:v<=2?[-.016+.032*(v-1),.05]:[.016,.05*(3-v)]
    return [x,pierRoof(x)+thick+dy,z+dz]
  }),()=>[0,.2,0]))
  for(const z of steps(-L,L,6))m.put(F.STEEL,crate(-1.36,1.36,pierRoof(0)+.68,pierRoof(0)+.74,z-.03,z+.03,'y-'))
  return m
}
// The ceiling: boards along the pier, two arches of steel, and a recess for the light.
export function ceiling(near){
  const m=model(),half=12.4
  for(const s of SIDES){
    const xs=steps(s*1.5,s*half,near?16:8)
    m.put(near?F.GAP:F.OWN,arch(xs,[-L,L],near?.1:0,-1))
    m.put(F.WHITE,crate(s*1.5-.05,s*1.5+.05,pierRoof(1.5)-.12,pierRoof(1.5)+.4,-L,L,'y+'))
    if(near)for(let i=0;i<46;i++){
      const x=s*(1.66+(i+.5)*(half-1.66)/46),w=.085,lean=(pierRoof(x+.05)-pierRoof(x-.05))/.1
      m.put(F.OWN,facing(sheet([-1,1],[-L+.005,L-.005],(v,z)=>[x+v*w,pierRoof(x)+lean*v*w,z]),[0,-1,0]))
      for(const e of SIDES)m.put(F.OWN,facing(sheet([0,1],[-L+.005,L-.005],(v,z)=>[x+e*w,pierRoof(x)+lean*e*w+v*.06,z]),[e,0,0]))
    }
  }
  for(const z of [-L/2,L/2]){
    const xs=steps(-half,half,near?26:12)
    m.put(F.WHITE,facing(sheet(xs,[0,1],(x,v)=>[x,pierRoof(x)-.34,z+(v-.5)*.26]),[0,-1,0]))
    for(const s of SIDES)m.put(F.WHITE,facing(sheet(xs,[0,1],(x,v)=>[x,pierRoof(x)-.34*v+.02,z+s*.13]),[0,0,s]))
    if(near)for(const x of [-9.2,-5.4,5.4,9.2])m.add(k.place([[F.WHITE,k.turn([[.13,-.02],[.13,.025],[.1,.03]],16)],[F.LAMP,k.disc(.1,.01,.026,14)]],{out:[0,-1,0],at:[x,pierRoof(x)-.35,z]}))
  }
  return m
}
