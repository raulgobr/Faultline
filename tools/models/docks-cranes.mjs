import {F,bolt,floodlight,ladder,HALF,Model,SIDES,TAU,facing,flatDisc,kit,letters,slab} from './docks-parts.mjs'
import {cab} from './docks-machines.mjs'

// The big cranes of the quay, member by member (src/game/areas/docks-cranes.js).
// What is painted red is OWN: there the welds, plates and rust of cargo.js go on.
// `length` along y or z is the one that the structure has, never change it here.

// A round pin through plates, with its cover and the bolts that hold it.
function pin(m,x,y,z,r,s){
  m.axle(F.STEEL,x+s*.02,y,z,r,.07,m.fine?20:8)
  m.near(()=>{
    m.axle(F.DARK_STEEL,x+s*.06,y,z,r*.62,.03,16)
    for(let i=0;i<6;i++)m.add(bolt({r:.017,at:[x+s*.055,y+Math.sin(i/6*TAU)*r*.8,z+Math.cos(i/6*TAU)*r*.8],out:[s,0,0],n:6,washer:false}))
  })
}
// A flanged wheel of forged steel on the rail, its axle along x.
function railWheel(m,y,z,r){
  const n=m.fine?32:12
  m.put(F.STEEL,kit.spin([[0,-.15],[r*.3,-.15],[r*.34,-.08],[r*.8,-.08],[r*.86,-.13],[r+.055,-.13],[r+.05,-.09],[r,-.075],[r,.075],[r+.05,.09],[r+.055,.13],[r*.86,.13],[r*.8,.08],[r*.34,.08],[r*.3,.15],[0,.15]],n).turned(2,HALF).moved(0,y,z))
}
// A squirrel cage motor with cooling ribs, its shaft along x, foot at y.
function motor(m,x,y,z,s,f=F.BLUE){
  m.axle(f,x,y,z,.15,.46,m.fine?16:8)
  m.near(()=>{
    for(let i=0;i<14;i++){
      const a=i/14*TAU
      m.beam(f,[x-.2,y+Math.sin(a)*.158,z+Math.cos(a)*.158],[x+.2,y+Math.sin(a)*.158,z+Math.cos(a)*.158],.012,.03,[0,Math.sin(a),Math.cos(a)])
    }
    m.axle(F.BLACK,x+s*.27,y,z,.155,.1,16).box(F.GREY,x,y+.2,z,.18,.1,.16,.015)
    m.put(F.GAP,facing(flatDisc(.12,14),s>0?1:3).moved(x+s*.322,y,z))
  })
}
// Two bogies under a leg: eight wheels in all with the other side of the beam.
export const craneFoot=fine=>{
  const m=new Model(fine),low=.58
  // Balance beam, wider where the leg stands on it.
  m.box(F.OWN,0,2.32,0,1.06,.7,4.3,.03).box(F.OWN,0,2.68,0,1.3,.14,1.8,.02)
  for(const e of SIDES){
    const z=e*1.75
    for(const s of SIDES){
      // Side plates of a bogie, cut like a saddle, with the pin that lets it rock.
      const plate=[[-1.28,.42],[-1.28,.98],[-.62,1.42],[-.3,2.02],[.3,2.02],[.62,1.42],[1.28,.98],[1.28,.42],[.36,.62],[-.36,.62]]
      m.put(F.DARK_STEEL,(fine?kit.plate(plate,{z0:-.03,z1:.03,bevel:.008,back:true}):kit.plate([[-1.28,.42],[-1.28,.98],[-.3,2],[.3,2],[1.28,.98],[1.28,.42]],{z0:-.03,z1:.03,back:true})).turned(1,HALF).moved(s*.36,0,z))
      pin(m,s*.4,1.78,z,.17,s)
      for(const w of [-.72,.72]){
        m.box(F.DARK_STEEL,s*.43,low,z+w,.1,.34,.36,.02)
        m.near(()=>{
          m.axle(F.STEEL,s*.5,low,z+w,.13,.06,16)
          for(let i=0;i<4;i++)m.add(bolt({r:.016,at:[s*.53,low+[-.09,.09,.09,-.09][i],z+w+[-.09,-.09,.09,.09][i]],out:[s,0,0],n:6,washer:false}))
          m.tube(F.BRASS,[[s*.53,low+.05,z+w],[s*.56,low+.05,z+w]],.012,6)
        })
      }
    }
    for(const w of [-.72,.72])railWheel(m,low,z+w,.5)
    m.box(F.DARK_STEEL,0,1.3,z,.68,.18,1.1,.02)
    // Gearbox, brake and motor on the outside, with the cable that feeds them.
    m.box(F.GREY,.6,.74,z-.72,.26,.5,.5,.05)
    motor(m,.72,1.2,z-.2,1)
    m.near(()=>{
      m.axle(F.DISC,.49,1.2,z-.2,.19,.022,22).box(F.RED,.5,1.38,z-.2,.09,.1,.2,.02)
      m.tube(F.RUBBER,kit.curve([[.72,1.45,z-.2],[.7,1.72,z-.1],[.62,1.98,z+.2],[.56,2.2,z+.3]],5),.02,6)
      m.box(F.GREY,.57,2.32,z+.24,.1,.34,.26,.02).box(F.STEEL,.625,2.32,z+.14,.012,.09,.03,.004)
      // Brush that keeps the rail clean, and a guard before the first wheel.
      m.box(F.YELLOW,0,.42,z+e*1.42,.62,.5,.05,.01).slab(F.RUBBER,0,.13,z+e*1.43,.5,.12,.03)
      for(const s of SIDES)m.beam(F.DARK_STEEL,[s*.3,.6,z+e*1.27],[s*.3,.6,z+e*1.42],.06,.12)
      for(let i=0;i<4;i++)m.slab(F.BLACK,(i-1.5)*.16,.42,z+e*1.447,.07,.5,.004)
    })
  }
  // Buffers at both ends and the clamp that holds the crane in a storm.
  m.near(()=>{
    for(const e of SIDES)m.put(F.YELLOW,kit.spin([[.2,0],[.2,.05],[.085,.06],[.085,.3],[.16,.3],[.17,.4],[0,.42]],18).turned(0,e*HALF).moved(0,1.2,e*2.98))
    for(const e of SIDES)m.box(F.DARK_STEEL,0,1.2,e*2.96,.5,.5,.06,.01).beam(F.DARK_STEEL,[0,1.2,e*2.6],[0,1.2,e*2.95],.3,.26)
    m.box(F.YELLOW,0,.52,0,.62,.62,.66,.03).box(F.DARK_STEEL,0,.14,0,.42,.16,.4,.02).bar(F.CHROME,[0,.8,0],[0,1.9,0],.045,12).bar(F.YELLOW,[0,1.35,0],[0,1.98,0],.075,12)
    for(const s of SIDES)m.beam(F.DARK_STEEL,[s*.26,.1,0],[s*.16,.8,0],.07,.12)
    // The stop button that everybody on the quay may press, a horn, a lamp that flashes.
    m.box(F.YELLOW,-.56,2.18,1.3,.09,.2,.16,.02).put(F.RED,kit.spin([[.03,0],[.03,.03],[.048,.032],[.044,.06],[0,.066]],14).turned(2,HALF).moved(-.605,2.18,1.3))
    m.put(F.RED,kit.spin([[.03,0],[.035,.06],[.1,.2],[.104,.21]],14,{}).turned(2,HALF).moved(-.55,2.45,-1.2))
    m.add(kit.beacon({r:.08,h:.16,at:[-.3,2.68,1.75]}))
    m.add(letters('SWL 50 t',.2,F.WHITE,{at:[.536,2.36,-.35],yaw:HALF})).add(letters('SWL 50 t',.2,F.WHITE,{at:[-.536,2.36,-.5],yaw:-HALF}))
    // Stiffeners and bolts of the balance beam.
    for(const s of SIDES)for(const z of [-1.95,-1.55,1.55,1.95])m.box(F.OWN,s*.545,2.32,z,.05,.62,.03,.004)
    for(const s of SIDES)for(const z of [-.75,-.45,-.15,.15,.45,.75])m.add(bolt({r:.026,at:[s*.59,2.75,z],out:[0,1,0],n:6}))
  })
  return m
}

// The leg, a welded box of 1.5 m that leans inwards. Its frame: y along the leg, x
// across the quay. Climbing ladder on +x, cables and pipes on -x.
const LEG=34.437
export const craneLeg=fine=>{
  const m=new Model(fine),h=LEG/2
  if(!fine)return m.slab(F.OWN,0,0,0,1.5,LEG,1.5)
  m.box(F.OWN,0,0,0,1.42,LEG,1.42,.02)
  // Four edges that stand proud, as the plates overlap there.
  for(const i of SIDES)for(const k of SIDES)m.box(F.OWN,i*.7,0,k*.71,.09,LEG,.05,.008).box(F.OWN,i*.725,0,k*.69,.045,LEG,.09,.008)
  // Bolted joints between the lengths in which the leg came by ship.
  for(let n=0;n<6;n++){
    const y=-h+3.9+n*5.9
    for(const d of [-.045,.045])m.box(F.OWN,0,y+d,0,1.74,.05,1.74,.008)
    if(n<2)for(const k of SIDES)for(let i=0;i<9;i++){
      const u=(i-4)*.19
      for(const [at,out] of [[[u,y+.075,k*.82],[0,1,0]],[[k*.82,y+.075,u],[0,1,0]]])if(Math.abs(u)<.8)m.add(bolt({r:.021,at,out,n:6,washer:false}))
      m.slab(F.STEEL,u,y-.085,k*.82,.032,.03,.032).slab(F.STEEL,k*.82,y-.085,u,.03,.03,.032)
    }
    for(const k of SIDES)for(const i of [-.42,.42]){
      const rib=[[0,0],[.13,0],[0,.36]]
      m.put(F.OWN,kit.plate(rib,{z0:-.01,z1:.01,back:true}).turned(1,-k*HALF).moved(i,y+.07,k*.71))
      m.put(F.OWN,kit.plate(rib.map(([a,b])=>[a*k,b]),{z0:-.01,z1:.01,back:true}).moved(k*.71,y+.07,i))
    }
  }
  // Ladder in its cage, with a rest every nine metres.
  m.add(ladder({h:8.7,w:.46,step:.32,stand:.2,cage:true,at:[.72,-h+3.6,.2],out:[1,0,0],finish:F.YELLOW}))
  m.add(ladder({h:20.8,w:.46,step:.32,stand:.2,n:4,at:[.72,-h+12.3,.2],out:[1,0,0],finish:F.YELLOW}))
  for(const y of [-h+12.2,-h+21.4]){
    m.box(F.GALVANISED,1.16,y,-.42,.86,.05,.7,.006)
    m.rail(F.YELLOW,[[.76,y,-.76],[1.56,y,-.76],[1.56,y,-.1]],{gap:.8})
  }
  // Cable tray, two pipes and the brackets that carry them.
  for(const k of SIDES)m.slab(F.GALVANISED,-.83,0,.02+k*.26,.12,LEG-3,.012)
  m.slab(F.GALVANISED,-.775,0,.02,.012,LEG-3,.52)
  for(let i=0;i<6;i++)m.bar(i%3?F.RUBBER:F.PLASTIC,[-.82,-h+1.6,-.17+i*.075],[-.82,h-1.6,-.17+i*.075],[.03,.022,.026][i%3],7)
  m.bar(F.GALVANISED,[-.83,-h+1.5,-.42],[-.83,h-1.5,-.42],.045,10).bar(F.RED,[-.83,-h+1.5,.5],[-.83,h-1.5,.5],.04,10)
  for(let i=0;i<20;i++){
    const y=-h+2.2+i*1.6
    m.box(F.GALVANISED,-.85,y,.02,.035,.05,1.14,.006)
    if(i<8)for(const z of [-.42,.5])m.add(kit.clamp({r:.046,w:.04,stand:.1,at:[-.715,y+.3,z],out:[-1,0,0]}))
  }
  // Switch cabinets at the height of a man on the walkway, a hatch and its bolts.
  for(const [z,w,t] of [[-.1,.62,1.1],[.52,.4,.7]]){
    m.box(F.GREY,-.96,-h+4.9,z,.28,t,w,.02).box(F.GAP,-1.101,-h+4.9,z,.004,t-.06,.006,.001).box(F.STEEL,-1.11,-h+4.9,z+w*.3,.02,.12,.03,.005)
    m.add(kit.place([[F.YELLOW,kit.plate([[-.07,-.06],[.07,-.06],[0,.07]],{z1:.003})]],{at:[-1.101,-h+4.9+t*.3,z-w*.2],out:[-1,0,0]}))
  }
  for(const s of SIDES){
    m.put(F.OWN,kit.plate(kit.oval(.62,.86,.7,20),{z0:0,z1:.035,bevel:.008}).turned(1,s>0?0:Math.PI).moved(0,-h+5.4,s*.71))
    for(let i=0;i<14;i++)m.add(bolt({r:.014,at:[Math.cos(i/14*TAU)*.26,-h+5.4+Math.sin(i/14*TAU)*.37,s*.745],out:[0,0,s],n:6,washer:false}))
  }
  return m
}
// Bumper on the legs: a jacket of 1.62 m with stripes and rubber at the corners.
export const craneSkirt=fine=>{
  const m=new Model(fine)
  if(!fine)return m.slab(F.OWN,0,0,0,1.62,1.7,1.62)
  m.box(F.OWN,0,0,0,1.58,1.7,1.58,.03)
  for(let side=0;side<4;side++){
    const [x,z]=[[0,1],[1,0],[0,-1],[-1,0]][side]
    // Six black stripes that lean, cut off at the edges of the jacket.
    for(let i=-1;i<4;i++){
      const u=-.79+i*.42,cut=v=>Math.max(-.79,Math.min(.79,v)),a=u,b=u+.21,lean=.62
      const line=[[a,-.85],[b,-.85],[b+lean,.85],[a+lean,.85]].map(([p,q])=>[cut(p),q])
      if(line[2][0]-line[3][0]+line[1][0]-line[0][0]>.05)m.put(F.BLACK,facing(kit.plate(line,{z0:0,z1:.006}),side).moved(x*.79,0,z*.79))
    }
    for(const y of [-.8,.8])m.put(F.OWN,facing(kit.plate(kit.rect(1.66,.07),{z0:0,z1:.03,bevel:.006}),side).moved(x*.79,y,z*.79))
    m.put(F.RED_LENS,facing(kit.plate(kit.rect(.12,.05,.01),{z0:0,z1:.02,bevel:.004}),side).moved(x*.8+z*.6,.7,z*.8-x*.6))
  }
  for(const i of SIDES)for(const k of SIDES)m.box(F.RUBBER,i*.79,-.1,k*.79,.13,1.2,.13,.03)
  return m
}
// Half of the beam between two legs, 1 x 1 x 8.6 m along z, with a place to walk on.
export const craneSill=fine=>{
  const m=new Model(fine),l=8.6
  if(!fine)return m.slab(F.OWN,0,0,0,1,1,l)
  m.box(F.OWN,0,0,0,.86,.94,l,.01)
  for(const k of SIDES)m.box(F.OWN,0,k*.475,0,1.04,.05,l,.008)
  // Stiffeners, but none where the name of the port is painted.
  for(let i=0;i<7;i++)if(i!==3)for(const s of SIDES)m.box(F.OWN,s*.47,0,(i-3)*1.36,.09,.9,.022,.004)
  for(const s of SIDES){
    m.rail(F.YELLOW,[[s*.46,.5,-l/2+.1],[s*.46,.5,l/2-.1]],{gap:1.4})
    m.bar(F.GALVANISED,[s*.47,-.3,-l/2],[s*.47,-.3,l/2],.03,8)
    for(const z of [-2.6,2.6])m.add(floodlight({w:.3,h:.22,at:[s*.6,.2,z],out:[s,-.6,0],cells:[3,2]}))
  }
  m.slab(F.GALVANISED,0,.515,0,.8,.03,l-.1)
  for(const s of SIDES)m.add(letters('IRONSIDE',.37,F.WHITE,{at:[s*.436,.05,0],yaw:s*HALF}))
  return m
}
// The stairs beside the land leg, nine flights in a tower of 36 m.
export const FLIGHTS=9,RISE=35/9
export const craneStairs=fine=>{
  const m=new Model(fine),grate=F.OWN
  const posts=[[-.55,-2.6],[-.55,2.6],[.55,-2.6],[.55,2.6]]
  for(const [x,z] of posts)m.beam(F.YELLOW,[x,.05,z],[x,36.9,z],.12)
  for(let i=0;i<FLIGHTS;i++){
    const s=i%2?1:-1,y=1+i*RISE
    if(!fine){
      // Open steps: from afar only the stringers and the rails are left of them.
      for(const k of SIDES)m.beam(F.GALVANISED,[k*.4,y,-s*1.7],[k*.4,y+RISE,s*1.7],.05,.22).beam(F.YELLOW,[k*.4,y+1,-s*1.7],[k*.4,y+RISE+1,s*1.7],.05)
      m.slab(grate,0,y+RISE,s*2.1,1.1,.08,1)
      continue
    }
    for(const k of SIDES){
      m.beam(F.GALVANISED,[k*.4,y,-s*1.7],[k*.4,y+RISE,s*1.7],.03,.24)
      const top=h=>[[k*.4,y+h,-s*1.7],[k*.4,y+RISE+h,s*1.7]]
      m.tube(F.YELLOW,top(1),.021,6).tube(F.YELLOW,top(.52),.016,5)
      for(let j=0;j<4;j++){const t=(j+.3)/3.6,z=-s*1.7+s*3.4*t,h=y+RISE*t;m.beam(F.YELLOW,[k*.4,h,z],[k*.4,h+1,z],.034)}
    }
    for(let j=1;j<=16;j++){
      const t=(j-.5)/16
      m.slab(F.GALVANISED,0,y+RISE*j/16,-s*1.7+s*3.4*t,.78,.028,.23).slab(F.YELLOW,0,y+RISE*j/16+.016,-s*1.7+s*3.4*t-s*.1,.78,.006,.03)
    }
    // Landing with its rail and two struts to the leg.
    m.slab(grate,0,y+RISE,s*2.1,1.14,.05,1).box(F.GALVANISED,0,y+RISE-.06,s*2.6,1.16,.12,.05,.006)
    for(const k of SIDES)m.box(F.GALVANISED,k*.57,y+RISE-.06,s*2.1,.05,.12,1.04,.006)
    m.rail(F.YELLOW,[[-.57,y+RISE,s*1.65],[-.57,y+RISE,s*2.6],[.57,y+RISE,s*2.6],[.57,y+RISE,s*1.65]],{gap:.95})
    // The leg leans away from the stairs the higher it gets.
    m.beam(F.OWN,[.55,y+RISE-.1,s*2.55],[1.3,y+RISE-.1,.2-1.6*(y+RISE-2.6)/34.4+s*.4],.09,.12)
    for(const x of SIDES)m.beam(F.GALVANISED,[x*.55,y+.2,-s*2.6],[x*.55,y+RISE-.2,s*2.6],.03,.05)
    if(i%2)m.add(kit.wallLamp({kind:'bulkhead',at:[-.6,y+RISE+2.1,s*2.6],out:[1,0,0]}))
  }
  // From the ground to the first flight, and the gate with its board.
  m.slab(F.GALVANISED,0,.98,1.75+.45,.9,.05,1)
  m.near(()=>{
    for(let j=0;j<4;j++)m.slab(F.GALVANISED,0,.2+j*.2,3.55-j*.24,.8,.03,.24)
    for(const k of SIDES)m.beam(F.GALVANISED,[k*.41,.02,3.8],[k*.41,.98,2.7],.03,.2).tube(F.YELLOW,[[k*.41,1.05,3.8],[k*.41,2,2.7]],.021,6).beam(F.YELLOW,[k*.41,.02,3.8],[k*.41,1.05,3.8],.04)
    m.box(F.WHITE,-.62,2.2,2.6,.02,.7,.5,.004).box(F.RED,-.634,2.4,2.6,.008,.2,.44,.002).add(letters('CREW ONLY',.07,F.WHITE,{at:[-.64,2.4,2.6],yaw:-HALF}))
    for(let i=0;i<4;i++)m.slab(F.BLACK,-.632,2.2-i*.07,2.6,.004,.018,.38-i%2*.1)
  })
  return m
}
// A walkway on brackets, `long` metres along x: grating, kick plates and rails on one
// or both sides. The beam that carries it lies towards -z.
const walkway=(long,wide,two)=>fine=>{
  const m=new Model(fine),x=long/2,n=Math.round(long/1.5)
  m.slab(F.OWN,0,0,0,long,.07,wide)
  for(const s of two?SIDES:[1]){
    const z=s*wide/2
    if(fine)m.rail(F.YELLOW,[[-x,.03,z],[x,.03,z]],{gap:1.5})
    else m.beam(F.YELLOW,[-x,1.05,z],[x,1.05,z],.06).beam(F.YELLOW,[-x,.55,z],[x,.55,z],.05)
    m.near(()=>m.box(F.GALVANISED,0,-.04,z,long,.12,.05,.006))
  }
  m.near(()=>{
    for(let i=0;i<=n;i++){
      const u=-x+i*long/n
      m.slab(F.GALVANISED,u,-.075,0,.05,.09,wide)
      if(!two&&i%2===0)m.beam(F.OWN,[u,-.1,wide/2-.05],[u,-.62,-wide/2],.05,.07)
      if(i%6===3)m.box(F.WHITE,u,.95,wide/2+.05,.34,.12,.1,.02).slab(F.LAMP,u,.885,wide/2+.05,.3,.006,.08)
    }
    m.bar(F.RUBBER,[-x,-.16,-wide*.3],[x,-.16,-wide*.3],.03,6).bar(F.PLASTIC,[-x,-.16,-wide*.18],[x,-.16,-wide*.18],.022,6)
  })
  return m
}
export const craneWalk=walkway(24,1,false),craneDeck=walkway(45.4,1.1,false)
// Beam of the portal, 28.4 m along x.
export const craneBeam=fine=>{
  const m=new Model(fine),l=28.4
  if(!fine)return m.slab(F.OWN,0,0,0,l,1.35,1.35)
  m.box(F.OWN,0,0,0,l,1.28,1.2,.015)
  for(const s of SIDES)m.box(F.OWN,0,s*.655,0,l,.045,1.4,.008).bar(F.GALVANISED,[-l/2,-.4,s*.66],[l/2,-.4,s*.66],.035,8)
  for(let i=0;i<13;i++)for(const s of SIDES)m.box(F.OWN,(i-6)*2.2,0,s*.63,.03,1.28,.08,.004)
  for(const u of [-7.4,7.4])for(const s of SIDES){
    // Splice plates over a joint, three rows of bolts.
    m.box(F.OWN,u,0,s*.612,1.1,.9,.03,.006)
    for(let i=0;i<6;i++)for(let k=0;k<3;k++)m.add(bolt({r:.024,at:[u+(i-2.5)*.18,(k-1)*.32,s*.628],out:[0,0,s],n:6,washer:false}))
  }
  for(const u of [-9,0,9])m.add(floodlight({w:.5,h:.34,at:[u,-.72,0],out:[0,-1,0],cells:[4,3]}))
  return m
}

// The trolley and what the driver sits in, its rails along x. Middle at y=0.
export const craneTrolley=fine=>{
  const m=new Model(fine)
  for(const s of SIDES){
    m.box(F.DARK_STEEL,0,.05,s*2.55,6.3,.6,.42,.03).box(F.DARK_STEEL,s*2.9,.05,0,.42,.56,5,.03).box(F.OWN,s*1.1,.42,0,.5,.6,3,.03)
    for(const e of SIDES)m.axle(F.STEEL,e*2.4,.8,s*2.52,.3,.18,fine?24:10,1)
  }
  m.near(()=>{
    // Four sheaves for the ropes, in their cheeks.
    for(const x of [-.75,.75])for(const z of [-1.8,1.8]){
      m.put(F.DARK_STEEL,kit.spin([[.1,-.07],[.42,-.05],[.5,-.09],[.44,0],[.5,.09],[.42,.05],[.1,.07]],26).turned(0,HALF).moved(x*2.3,.1,z))
      for(const k of SIDES)m.box(F.OWN,x*2.3,.12,z+k*.14,.5,.62,.03,.006)
      m.axle(F.STEEL,x*2.3,.1,z,.1,.36,12,1)
    }
    for(const s of SIDES)m.rail(F.YELLOW,[[-3.1,.36,s*2.74],[3.1,.36,s*2.74]],{gap:1.5})
    m.slab(F.GALVANISED,0,.36,0,2.6,.03,4.9)
    for(const x of [-2,0,2])m.add(floodlight({w:.6,h:.44,at:[x,-.34,-1.6],out:[0,-1,0],cells:[4,4]}))
    m.tube(F.RUBBER,kit.curve([[3,.2,2.2],[3.6,-.5,2.4],[4.3,.2,2.6]],6),.05,7)
  })
  return m
}
// Glass cab that hangs below it, 2.5 m each way, open to look straight down.
export const craneCab=fine=>{
  const m=new Model(fine),w=2.5,h=2.5,d=2.4
  if(!fine)return m.slab(F.OWN,0,0,0,w-.1,h,d-.1).slab(F.WINDOW,1.21,-.05,0,.06,1.8,2.1).slab(F.WINDOW,0,-.05,1.16,2.1,1.7,.06).slab(F.WINDOW,.2,-1.22,0,1.9,.06,1.9)
  cab(m,0,0,0,w,h,d)
  // A second pair of windows leans outwards below the driver's feet.
  m.put(F.WINDOW,kit.plate(kit.rect(2,.95,.05),{z0:-.02,z1:.02,back:true}).turned(0,-.5).turned(1,HALF).moved(1.16,-.86,0))
  for(const s of SIDES)m.beam(F.OWN,[1.0,-1.28,s*1.05],[1.42,-.42,s*1.05],.07)
  m.slab(F.WINDOW,.25,-1.262,0,1.6,.012,1.9)
  for(let i=0;i<5;i++)m.bar(F.STEEL,[-.5+i*.36,-1.28,-.95],[-.5+i*.36,-1.28,.95],.016,6)
  for(const x of [-.9,.9])m.box(F.DARK_STEEL,x,1.42,0,.22,.4,1.6,.03)
  m.rail(F.YELLOW,[[-1.24,-1.2,-1.5],[-1.24,-1.2,-1.24]],{gap:.5}).box(F.GALVANISED,-.6,-1.22,-1.5,1.4,.05,.7,.006).rail(F.YELLOW,[[-1.3,-1.2,-1.84],[.1,-1.2,-1.84]],{gap:.7})
  return m
}

// The big reel on the land side that pays out the power cable of the crane. It
// stands along z, its middle at the origin.
export const craneReel=fine=>{
  const m=new Model(fine),r=1.55,n=fine?40:16
  for(const s of SIDES){
    m.put(F.YELLOW,kit.tubeMesh(kit.arc(r,0,TAU,n).slice(0,-1).map(([a,b])=>[s*.17,a,b]),.035,{n:fine?6:3,closed:true}))
    for(let i=0;i<(fine?16:6);i++){
      const a=i/(fine?16:6)*TAU
      m.bar(F.YELLOW,[s*.17,Math.cos(a)*.34,Math.sin(a)*.34],[s*.17,Math.cos(a)*r,Math.sin(a)*r],.02,fine?5:3)
    }
    m.axle(F.DARK_STEEL,s*.2,0,0,.36,.05,fine?24:8)
  }
  // Turns of the cable, one over the other in a single lane.
  m.axle(F.RUBBER,0,0,0,1.4,.11,n)
  m.near(()=>{
    m.put(F.RUBBER,kit.tubeMesh(kit.arc(1.41,0,TAU,44).slice(0,-1).map(([a,b])=>[0,a,b]),.05,{n:6,closed:true}))
    m.box(F.GREY,.52,.05,0,.44,.5,.5,.05)
    motor(m,.98,.05,0,1)
    m.box(F.OWN,.5,-.42,0,.9,.1,1.3,.01).box(F.GREY,.3,.7,0,.2,.4,.4,.02)
    for(let i=0;i<8;i++)m.add(bolt({r:.022,at:[.23,Math.cos(i/8*TAU)*.28,Math.sin(i/8*TAU)*.28],out:[1,0,0],n:6}))
    // The cable runs over a guide down into its duct.
    m.tube(F.RUBBER,kit.curve([[0,-.2,1.42],[0,-1.4,1.5],[0,-3,1.52],[.05,-5.2,1.5]],6),.035,7)
    m.box(F.YELLOW,0,-2.7,1.52,.3,.5,.22,.02)
  })
  return m
}
// Floodlight on a bracket, looks down. The lamp itself stays a part that glows.
export const craneLamp=fine=>{
  const m=new Model(fine)
  if(!fine)return m.slab(F.DARK_STEEL,0,.09,0,.56,.14,.86)
  m.box(F.DARK_STEEL,0,.09,0,.56,.12,.86,.03)
  for(let i=0;i<9;i++)m.slab(F.DARK_STEEL,0,.19,(i-4)*.09,.5,.09,.012)
  for(const s of SIDES)m.beam(F.GALVANISED,[0,.1,s*.46],[0,.42,s*.4],.05,.02)
  m.beam(F.GALVANISED,[0,.42,-.42],[0,.42,.42],.06,.03).slab(F.CLEAR,0,.02,0,.5,.01,.8)
  return m
}
// The machine house on the girder, 12.4 x 5.2 x 7.6 m, clad in sheets.
export const craneHouse=fine=>{
  const m=new Model(fine),[w,h,d]=[12.4,5.2,7.6]
  if(!fine){
    m.slab(F.OWN,0,0,0,w,h,d).slab(F.DARK_STEEL,6.22,.4,0,.06,1.4,3.6)
    for(const s of SIDES){
      m.slab(F.DARK_STEEL,2,-1.35,s*3.83,1.1,2.2,.06)
      for(const x of [-4.4,-1.9,4.6])m.slab(F.WINDOW,x,.7,s*3.83,1.3,1.1,.06)
    }
    return m
  }
  m.box(F.OWN,0,0,0,w,h,d,.02)
  for(const s of SIDES){
    for(const [x,wide] of [[-4.4,1.3],[-1.9,1.3],[4.6,1.3]]){
      m.box(F.WHITE,x,.7,s*3.82,wide+.14,1.24,.08,.015).box(F.WINDOW,x,.7,s*3.85,wide,1.1,.05,.008).slab(F.WHITE,x,.7,s*3.885,.05,1.1,.02)
      m.box(F.GALVANISED,x,.02,s*3.9,wide+.24,.05,.16,.006)
    }
    // Door with a canopy, a lamp over it, a handle.
    m.box(F.GREY,2,-1.35,s*3.83,1.1,2.2,.09,.015).box(F.OWN,2,-1.35,s*3.86,.96,2.08,.07,.01).box(F.WINDOW,2,-.8,s*3.9,.4,.5,.02,.004)
    m.add(kit.grabHandle({w:.2,at:[2.36,-1.4,s*3.9],out:[0,0,s],roll:HALF})).box(F.GALVANISED,2,0,s*4.1,1.4,.06,.62,.01)
    m.add(kit.wallLamp({kind:'bulkhead',at:[2,.32,s*3.81],out:[0,0,s]}))
    m.rail(F.YELLOW,[[-6.1,2.62,s*3.7],[6.1,2.62,s*3.7]],{gap:1.7}).rail(F.YELLOW,[[s*6.1,2.62,-3.7],[s*6.1,2.62,3.7]],{gap:1.8})
    // Rain pipes at the corners.
    for(const e of SIDES)m.bar(F.GALVANISED,[e*6.05,-2.6,s*3.87],[e*6.05,2.5,s*3.87],.05,9)
  }
  m.add(kit.louvre({w:2.6,h:1.9,at:[6.22,.4,-1.6],out:[1,0,0]})).add(kit.louvre({w:2.6,h:1.9,at:[6.22,.4,1.7],out:[1,0,0]}))
  m.add(kit.louvre({w:3.2,h:2,at:[-6.22,.4,0],out:[-1,0,0]}))
  for(const x of [-2,1.4])m.add(kit.fan({r:.55,at:[x,2.78,1.4],out:[0,1,0],n:12,blades:5})).box(F.GALVANISED,x,2.66,1.4,1.34,.2,1.34,.02)
  return m
}

// ---- the portal cranes of the yard ----
// A big tyre on its planetary hub, the disc towards +x or -x.
function yardWheel(m,z,s){
  const r=.78,w=.31,n=m.fine?30:12,on=mesh=>mesh.turned(2,-s*HALF).moved(0,r,z)
  m.put(F.TYRE,on(kit.spin([[r*.56,-w],[r*.9,-w],[r*.985,-w*.82],[r,-w*.6],[r,w*.6],[r*.985,w*.82],[r*.9,w],[r*.56,w*.97]],n)))
  m.put(F.OWN,on(kit.spin([[r*.57,w*.96],[r*.53,w*.96],[r*.5,w*.5],[r*.3,w*.42],[r*.27,w*.9],[r*.2,w*1.0],[0,w*1.02]],m.fine?24:8)))
  m.near(()=>{
    // Lugs of the tread, eighteen on either side, and the nuts of the rim.
    for(let i=0;i<18;i++)for(const k of SIDES){
      const a=(i+(k>0?.5:0))/18*TAU
      m.put(F.TYRE,on(slab(0,k*.15,r*1.004,.1,.26,.035).turned(1,a)))
    }
    for(let i=0;i<12;i++)m.put(F.STEEL,on(kit.spin([[.021,w*.44],[.021,w*.6],[0,w*.6]],6).moved(Math.sin(i/12*TAU)*r*.4,0,Math.cos(i/12*TAU)*r*.4)))
    m.put(F.RED,on(kit.spin([[.05,w*1.02],[.04,w*1.1],[0,w*1.1]],10)))
  })
}
// One side of it: beam, four wheels, engine or tank, ladder. +x is the outside.
export const craneTrack=fine=>{
  const m=new Model(fine),l=11.4
  m.box(F.OWN,0,2.0,0,.92,1.04,l,.03)
  for(const z of [-4.6,-3,3,4.6]){yardWheel(m,z,1);m.box(F.DARK_STEEL,0,1.45,z,.34,.3,.4,.03)}
  m.box(F.GREY,.72,3.6,2.2,1.4,1.9,2.6,.05)
  if(!fine)return m
  for(const e of SIDES){
    m.box(F.OWN,0,2+e*.53,0,1.06,.05,l,.008)
    for(const z of [-3.8,3.8]){
      // Swivel of a pair of wheels with its steering ram.
      m.spin(F.STEEL,[[.42,1.28],[.46,1.3],[.46,1.44],[.3,1.46]],24,0,0,z).box(F.OWN,0,1.16,z,.5,.24,2,.03)
      for(const k of SIDES)m.box(F.OWN,e*.43,.98,z+k*.8,.09,.5,.26,.02).axle(F.STEEL,e*.48,.78,z+k*.8,.1,.05,12)
    }
    // Bumpers with stripes, lamps, a rail to grab.
    m.box(F.YELLOW,0,1.5,e*5.82,1.3,.5,.16,.03)
    for(let i=0;i<4;i++)m.add(kit.place([[F.BLACK,kit.plate([[-.08,-.25],[.08,-.25],[.22,.25],[.06,.25]],{z1:.006})]],{at:[(i-1.5)*.32-.07,1.5,e*5.9],yaw:e>0?0:Math.PI}))
    m.beam(F.DARK_STEEL,[0,1.75,e*5.6],[0,1.55,e*5.8],.5,.12).box(F.RED_LENS,e*.35,1.92,e*5.72,.2,.12,.05,.012)
    m.add(kit.headlamp({r:.12,at:[.3,2.3,e*5.71],out:[0,0,e]})).add(kit.headlamp({r:.12,at:[-.3,2.3,e*5.71],out:[0,0,e]}))
    m.rail(F.YELLOW,[[.5,2.55,e*5.6],[.5,2.55,e*3.9]],{gap:.9})
    m.box(F.YELLOW,.5,1.9,e*5.1,.09,.2,.16,.02).put(F.RED,kit.spin([[.03,0],[.03,.03],[.048,.032],[.044,.06],[0,.066]],12).turned(2,-HALF).moved(.545,1.9,e*5.1))
  }
  for(let i=0;i<8;i++)for(const s of SIDES)m.box(F.OWN,s*.48,2,(i-3.5)*1.36,.08,.98,.024,.004)
  // Diesel in its housing: doors, louvres, silencer, tank with its cap.
  for(const z of [1.35,2.2,3.05])m.box(F.GREY,1.43,3.55,z,.03,1.6,.8,.01).add(kit.louvre({w:.6,h:.7,at:[1.445,3.85,z],out:[1,0,0],finish:F.GREY})).box(F.STEEL,1.455,3.2,z+.3,.02,.14,.04,.006)
  m.add(kit.exhaustStack({h:1.1,r:.07,shield:true,at:[.7,4.55,3.1]})).add(kit.fan({r:.46,at:[.7,4.56,1.9],out:[0,1,0],n:14,blades:5}))
  m.box(F.DARK_STEEL,.72,2.58,2.2,1.5,.12,2.7,.02).axle(F.GREY,.72,2.98,-1.6,.38,1.9,22,1).box(F.DARK_STEEL,.72,2.56,-1.6,.6,.1,1.5,.01)
  for(const z of [-2.2,-1])m.put(F.STEEL,kit.spin([[.385,-.03],[.392,-.03],[.392,.03],[.385,.03]],22).turned(0,HALF).moved(.72,2.98,z))
  m.spin(F.RED,[[.06,0],[.06,.05],[0,.055]],12,.72,3.35,-1.9)
  m.add(letters('DIESEL',.16,F.BLACK,{at:[1.108,2.98,-1.6],yaw:HALF}))
  m.add(ladder({h:2.1,w:.42,step:.29,at:[.5,.45,4.5],out:[1,0,0],finish:F.YELLOW,stand:.12}))
  m.tube(F.RUBBER,kit.curve([[.5,2.2,1.1],[.62,1.9,.4],[.5,1.7,-.6],[.62,1.6,-2],[.4,1.45,-3]],6),.028,6)
  return m
}
// Six metres of the rail that the cranes run on, along z, y=0 the ground: the head worn
// bright, clips with their bolts, steel edges, and at x=.95 the lids of the cable duct.
export const quayRail=fine=>{
  const m=new Model(fine)
  if(!fine)return m.slab(F.STEEL,0,.045,0,.13,.07,6)
  m.slab(F.DARK_STEEL,0,.02,0,.36,.01,6).slab(F.DARK_STEEL,0,.03,0,.2,.02,6).box(F.DARK_STEEL,0,.064,0,.142,.05,6,.012).slab(F.CHROME,0,.0905,0,.075,.003,6)
  for(const s of SIDES)m.slab(F.DARK_STEEL,s*.55,.02,0,.05,.014,6)
  for(let i=0;i<10;i++){
    const z=(i-4.5)*.6
    for(const s of SIDES){
      m.box(F.STEEL,s*.125,.037,z,.09,.024,.11,.006).add(bolt({r:.02,at:[s*.14,.048,z],out:[0,1,0]}))
      m.slab(F.STEEL,s*.23,.027,z+.3,.07,.008,.12)
    }
  }
  for(let i=0;i<6;i++){
    const z=i-2.5
    m.box(F.DARK_STEEL,.95,.024,z,.39,.02,.975,.004)
    for(let k=0;k<9;k++)m.slab(F.GAP,.95,.0345,z+(k-4)*.1,.27,.002,.028)
    for(const e of SIDES)m.slab(F.STEEL,.95,.036,z+e*.455,.1,.005,.02)
  }
  // A drain at one end and the number of the metre.
  m.slab(F.GAP,-.42,.021,-2.4,.18,.004,.5)
  for(let k=0;k<7;k++)m.slab(F.DARK_STEEL,-.42,.024,-2.4+(k-3)*.07,.18,.006,.03)
  return m
}
