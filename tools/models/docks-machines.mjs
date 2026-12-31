import {F,bolt,floodlight,ladder,HALF,Model,SIDES,TAU,facing,flatDisc,kit,letters,slab} from './docks-parts.mjs'
import {wheels} from './docks-boxes.mjs'

// The machines of the container yard and the goods that lie between them.

// Black and yellow stripes on a face `w` by `h` that looks to one side.
export function hazard(m,x,y,z,w,h,n,side=0,lean=.5){
  const s=w/n,k=h*lean*.5
  m.add(kit.place([[F.YELLOW,kit.plate(kit.rect(w,h),{z1:.006})]],{at:[x,y,z],yaw:side*HALF}))
  if(!m.fine)return m
  for(let i=0;i<n;i+=2){
    const u=(i-(n-1)/2)*s,c=v=>Math.max(-w/2,Math.min(w/2,v))
    m.add(kit.place([[F.BLACK,kit.plate([[c(u-s/2-k),-h/2],[c(u+s/2-k),-h/2],[c(u+s/2+k),h/2],[c(u-s/2+k),h/2]],{z0:.006,z1:.009})]],{at:[x,y,z],yaw:side*HALF}))
  }
  return m
}
// A driver's cab with glass all round, the front at -z. Its middle is (x,y,z).
export function cab(m,x,y,z,w,h,d,{color=F.OWN}={}){
  const p=.09
  m.box(color,x,y-h/2+.09,z,w,.18,d,.03).box(color,x,y+h/2-.06,z,w+.08,.12,d+.1,.03)
  for(const i of SIDES)for(const k of SIDES)m.box(color,x+i*(w/2-p/2),y,z+k*(d/2-p/2),p,h-.2,p,.012)
  for(const i of SIDES)m.slab(F.WINDOW,x+i*(w/2-.03),y+.03,z,.02,h-.32,d-.16)
  for(const k of SIDES)m.slab(F.WINDOW,x,y+.03,z+k*(d/2-.03),w-.16,h-.32,.02)
  m.near(()=>{
    // Rubber around the glass, a wiper, a handle, a lamp and the climate box on the roof.
    for(const k of SIDES)for(const e of SIDES)m.slab(F.RUBBER,x,y+.03+e*(h/2-.17),z+k*(d/2-.018),w-.16,.03,.014).slab(F.RUBBER,x+e*(w/2-.1),y+.03,z+k*(d/2-.018),.03,h-.32,.014)
    for(const i of SIDES)for(const e of SIDES)m.slab(F.RUBBER,x+i*(w/2-.018),y+.03+e*(h/2-.17),z,.014,.03,d-.16)
    m.tube(F.BLACK,[[x,y-h/2+.2,z-d/2-.02],[x+.18,y+h*.12,z-d/2-.03]],.012,5).bar(F.RUBBER,[x+.05,y-.1,z-d/2-.026],[x+.3,y+h*.3,z-d/2-.03],.01,5)
    m.slab(F.GAP,x+w/2-.012,y,z+.02,.006,h-.3,.012).add(kit.grabHandle({w:.5,at:[x+w/2,y,z-d*.18],out:[1,0,0],roll:HALF,finish:F.YELLOW}))
    m.box(F.WHITE,x,y+h/2+.12,z+.1,w*.6,.24,d*.4,.04).add(kit.louvre({w:w*.44,h:.16,at:[x,y+h/2+.12,z+.1-d*.2],out:[0,0,-1],screws:false}))
    m.box(F.BLACK,x,y-h*.2,z+d*.1,.5,.5,.12,.05).box(F.BLACK,x,y-h*.32,z-.02,.5,.12,.5,.05).box(F.PLASTIC,x-w*.3,y-h*.18,z-.1,.16,.3,.5,.03)
    m.add(floodlight({w:.16,h:.12,at:[x-w*.3,y+h/2+.07,z-d/2-.05],out:[0,-.4,-1]})).add(floodlight({w:.16,h:.12,at:[x+w*.3,y+h/2+.07,z-d/2-.05],out:[0,-.4,-1]}))
  })
  return m
}
// The frame that grips a forty-foot box, along z. Its underside is y=0.
export const portSpreader=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,.42,0,.96,.42,3.4,.03).box(F.DARK_STEEL,0,.95,0,1.5,.5,2.9,.04)
  for(const s of SIDES){
    m.girder(F.OWN,[s*.34,.36,-5.8],[s*.34,.36,5.8],.2,.34,.016)
    m.box(F.OWN,0,.28,s*5.93,2.36,.34,.3,.02)
    for(const e of SIDES){
      m.box(F.STEEL,e*1.12,.13,s*5.93,.18,.24,.2,.02)
      // Flaps that guide the frame down over the corners.
      m.beam(F.YELLOW,[e*1.2,.4,s*6.0],[e*1.36,-.2,s*6.12],.22,.03)
      m.near(()=>m.spin(F.STEEL,[[.045,-.1],[.03,-.02],[.03,.02]],8,e*1.12,0,s*5.93))
    }
    // Sheaves of the hoist.
    for(const z of [-1.1,1.1]){
      m.axle(F.DARK_STEEL,s*.5,1.3,z,.34,.14,fine?22:10)
      m.near(()=>{
        m.box(F.OWN,s*.6,1.24,z,.03,.5,.34,.02).box(F.OWN,s*.4,1.24,z,.03,.5,.34,.02).axle(F.STEEL,s*.5,1.3,z,.07,.3,10)
      })
    }
    m.near(()=>{
      hazard(m,0,.28,s*6.085,2.3,.28,10,s>0?0:2)
      m.box(F.BLACK,s*.2,.72,s*2.4,.5,.3,.9,.03).tube(F.RUBBER,kit.curve([[s*.2,.8,s*2.8],[s*.1,.62,s*3.6],[s*.2,.6,s*4.8],[s*.6,.45,s*5.8]],5),.022,6)
      for(let i=0;i<4;i++)m.box(F.OWN,0,.36,s*(2+i*1.05),.9,.12,.12,.01)
      m.add(floodlight({w:.24,h:.18,at:[s*.7,.72,s*1.2],out:[0,-1,0]}))
    })
  }
  // The cable falls into a basket.
  m.spin(F.STEEL,[[.42,1.2],[.5,1.2],[.5,1.7],[.52,1.72]],fine?20:8,0,0,0)
  m.near(()=>{for(let i=0;i<5;i++)m.put(F.RUBBER,kit.tubeMesh(kit.arc(.36,0,TAU,14).slice(0,-1).map(([a,b])=>[a,1.28+i*.07,b]),.03,{n:5,closed:true}))})
  return m
}
// Straddle carrier: 12.9 m high on eight wheels, its cab at the front, -z.
export const portStraddler=fine=>{
  const m=new Model(fine)
  for(const s of SIDES){
    m.box(F.OWN,s*2.25,1.75,0,.6,.72,9.5,.05).box(F.OWN,s*2.25,11.4,0,.56,.8,9,.04)
    for(const d of [-3.6,3.6]){
      m.box(F.OWN,s*2.25,6.6,d,.56,9,.66,.04)
      m.near(()=>{for(const y of [2.6,5.4,8.2,10.6])m.box(F.OWN,s*2.25,y,d,.66,.1,.78,.01)})
      // Rails on which the spreader slides, and its chains.
      m.slab(F.STEEL,s*1.95,6.6,d,.06,8.8,.2)
    }
    for(const d of [-3.9,-1.4,1.4,3.9]){
      wheels(m,s*2.25,d,.78,.5,{hub:F.OWN,sides:18})
      m.box(F.DARK_STEEL,s*2.25,1.42,d,.3,.5,.34,.03)
      m.near(()=>m.box(F.OWN,s*2.25,1.56,d,.62,.05,1.5,.02).axle(F.STEEL,s*2.25,1.28,d,.1,.66,10))
    }
    m.tube(F.YELLOW,[[s*2.58,2.3,-4.6],[s*2.58,2.3,4.6]],.025)
    m.near(()=>{
      for(let i=0;i<5;i++)m.beam(F.YELLOW,[s*2.58,1.95,-4.4+i*2.2],[s*2.58,2.3,-4.4+i*2.2],.03)
      hazard(m,s*2.25,1.75,-4.755,.6,.66,4,2);hazard(m,s*2.25,1.75,4.755,.6,.66,4,0)
      m.add(kit.headlamp({r:.11,at:[s*2.25,2.3,-4.76],out:[0,0,-1]})).box(F.RED_LENS,s*2.25,2.24,4.77,.3,.12,.04,.01)
      m.box(F.BLACK,s*2.56,3.1,1.8,.2,1.1,1.6,.04).add(kit.louvre({w:1.3,h:.7,at:[s*2.665,3.1,1.8],out:[s,0,0]}))
      m.tube(F.RUBBER,kit.curve([[s*2.56,3.7,1.8],[s*2.6,5,2.6],[s*2.56,7,3.1],[s*2.56,10.8,3.2]],6),.04,6)
      for(let i=0;i<4;i++)m.add(floodlight({w:.2,h:.16,at:[s*2.1,10.9,-3+i*2],out:[0,-1,0]}))
    })
  }
  for(const d of [-3.6,3.6])m.box(F.OWN,0,11.5,d,4.5,.6,.6,.04)
  m.box(F.DARK_STEEL,0,12.3,1.2,4.8,1.1,3.5,.06).box(F.GALVANISED,0,11.86,-1.4,4.9,.06,6.2,.01)
  m.rail(F.YELLOW,[[-2.4,11.9,-.7],[-2.4,11.9,-4.4],[.4,11.9,-4.4]],{gap:1.3}).rail(F.YELLOW,[[2.4,11.9,-.7],[2.4,11.9,-3.6]],{gap:1.3})
  cab(m,1.5,10.1,-4.7,1.9,2,1.7,{color:F.WHITE})
  m.near(()=>{
    m.add(kit.louvre({w:2.6,h:.8,at:[0,12.3,2.96],out:[0,0,1]})).add(kit.fan({r:.42,at:[-1.2,12.86,1.2],out:[0,1,0],n:12,blades:5})).add(kit.fan({r:.42,at:[1.2,12.86,1.2],out:[0,1,0],n:12,blades:5}))
    m.add(ladder({h:10,w:.44,step:.36,stand:.14,n:4,cage:true,at:[-2.56,1.9,-3.6],out:[-1,0,0],finish:F.YELLOW}))
    m.drum(F.STEEL,1.9,12.9,2.6,.13,.9,14).add(kit.beacon({r:.09,h:.18,at:[-2,12.86,-.2]}))
  })
  return m
}
// Reach stacker: `lift` metres up hangs its spreader, along x, 5.1 m ahead of it.
const stackerOf=lift=>fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,1.3,.8,2.5,.8,6.5,.08).box(F.OWN,0,2.05,3.35,2.6,1.2,1.7,.16)
  for(const s of SIDES){
    for(const w of [.93,1.63])wheels(m,s*w,-1.6,.86,.6,{hub:F.YELLOW})
    wheels(m,s*1.2,3.4,.78,.55,{hub:F.YELLOW})
    m.box(F.BLACK,s*1.32,1.75,.9,.56,.1,2.6,.02)
    m.bar(F.CHROME,[s*.55,lift+1.2,-2.05],[s*.55,lift+1.75,-2.4],.09,fine?12:6).bar(F.OWN,[s*.55,1.5,-.7],[s*.55,lift+1.2,-2.05],.15,fine?14:6)
    m.box(F.OWN,s*5.35,lift+2.5,-5.1,.3,.44,2.4,.02)
    for(const e of SIDES)m.box(F.STEEL,s*5.35,lift+2.25,-5.1+e*1.1,.2,.2,.2,.02)
    m.near(()=>{
      m.box(F.BLACK,s*1.3,1.22,.8,.5,.5,1.5,.05).add(kit.stepPlate({w:.5,d:.22,studs:.07,at:[s*1.3,.75,-.3],out:[s,0,0]}))
      m.add(kit.headlamp({r:.1,at:[s*.9,1.86,-2.5],out:[0,0,-1]})).box(F.RED_LENS,s*1.0,1.9,4.22,.26,.16,.04,.01)
      m.add(kit.louvre({w:1.1,h:.6,at:[s*1.305,2.15,3.35],out:[s,0,0]})).tube(F.RUBBER,kit.curve([[s*.4,2.7,2],[s*.42,lift+2,-.8],[s*.42,lift+3,-4]],8),.03,6)
      hazard(m,s*.65,2.05,4.21,1.25,.36,6,0)
    })
  }
  // The arm, one box that slides out of another.
  m.beam(F.OWN,[0,2.75,3.6],[0,lift+2.2,-1.6],.66,.8).beam(F.OWN,[0,lift+1.9,-1.1],[0,lift+3.25,-4.8],.52,.62)
  m.box(F.OWN,0,lift+2.75,-5.1,11.4,.36,.46,.03).box(F.DARK_STEEL,0,lift+2.98,-5.1,2.8,.56,1,.05).axle(F.STEEL,0,lift+3.2,-4.86,.22,1,fine?16:8)
  cab(m,0,2.78,1,1.46,1.75,1.75,{color:F.WHITE})
  m.near(()=>{
    for(const u of [-3.6,-2,2,3.6])m.box(F.OWN,u,lift+2.75,-5.1,.12,.44,.54,.01)
    m.rail(F.YELLOW,[[-1.28,2.66,2.7],[-1.28,2.66,4.1],[1.28,2.66,4.1],[1.28,2.66,2.7]],{high:.7,kick:false,gap:1.2})
    m.drum(F.STEEL,.95,2.95,2.75,.11,.7,14).add(kit.beacon({r:.09,h:.17,at:[.5,3.72,1.4]}))
    m.add(letters('45 t',.34,F.WHITE,{at:[1.262,1.3,1.9],yaw:HALF})).add(letters('45 t',.34,F.WHITE,{at:[-1.262,1.3,1.9],yaw:-HALF}))
  })
  return m
}
export const portStacker=stackerOf(2.2),portStackerHigh=stackerOf(3.4)
// Fork lift truck, its fork towards -z.
export const portForklift=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,.72,.42,1.06,.56,1.7,.1).box(F.DARK_STEEL,0,.95,1.16,1.1,.86,.5,.16)
  for(const s of SIDES){
    wheels(m,s*.5,-.45,.31,.24,{hub:F.WHITE});wheels(m,s*.48,1.02,.25,.2,{hub:F.WHITE})
    m.box(F.DARK_STEEL,s*.36,1.22,-.78,.09,2.2,.14,.01).box(F.STEEL,s*.24,1.05,-.72,.06,1.9,.09,.01)
    // Fork arms with their hook plates.
    m.box(F.STEEL,s*.3,.55,-.94,.11,.8,.045,.01).beam(F.STEEL,[s*.3,.19,-.95],[s*.3,.17,-1.95],.11,.04)
    m.tube(F.DARK_STEEL,kit.bend([[s*.46,1.05,-.42],[s*.44,2.1,-.24],[s*.44,2.14,.86],[s*.46,1.2,1.12]],.12,3),.028)
    m.near(()=>{
      m.bar(F.CHROME,[s*.14,.4,-.74],[s*.14,2.1,-.74],.026,10).add(kit.headlamp({r:.075,at:[s*.44,1.5,-.55],out:[0,0,-1]}))
      m.box(F.OWN,s*.52,.78,-.45,.27,.05,.72,.02).box(F.RED_LENS,s*.4,1.28,1.42,.12,.08,.03,.006)
      m.add(kit.stepPlate({w:.34,d:.16,studs:.05,at:[s*.53,.42,.2],out:[s,0,0]}))
    })
  }
  for(const y of [.36,.82])m.box(F.DARK_STEEL,0,y,-.91,.96,.09,.05,.01)
  m.box(F.DARK_STEEL,0,2.28,-.78,.82,.09,.1,.01).box(F.DARK_STEEL,0,2.14,.31,.95,.03,1.15,.01)
  m.box(F.BLACK,0,1.06,.56,.46,.1,.46,.04).box(F.BLACK,0,1.36,.82,.44,.56,.1,.05)
  m.near(()=>{
    for(let i=0;i<5;i++)m.box(F.DARK_STEEL,0,2.17,-.1+i*.2,.86,.03,.04,.006)
    m.put(F.BLACK,kit.tubeMesh(kit.arc(.17,0,TAU,16).slice(0,-1).map(([a,b])=>[a,1.36+b*.4,-.06-b*.9]),.016,{n:6,closed:true})).bar(F.BLACK,[0,1.36,-.06],[0,.98,-.3],.022,8)
    m.axle(F.GALVANISED,0,1.5,1.18,.16,.72,18).add(kit.clamp({r:.16,at:[0,1.5,1.18]}).slice(0,0))
    for(const y of [1,1.24,1.48,1.72])m.tube(F.DARK_STEEL,[[-.4,y,-.94],[.4,y,-.94]],.014,5)
    for(const u of [-.4,-.13,.13,.4])m.bar(F.DARK_STEEL,[u,.86,-.94],[u,1.74,-.94],.014,5)
    m.add(kit.beacon({r:.05,h:.1,at:[.3,2.16,.7]})).add(letters('2.5 t',.13,F.BLACK,{at:[.532,.76,.55],yaw:HALF})).add(letters('2.5 t',.13,F.BLACK,{at:[-.532,.76,.55],yaw:-HALF}))
  })
  return m
}

// ---- goods ----
// A wooden pallet of 1.2 by 1 m, its top at y=.144.
export function palletOf(m,x=0,z=0,f=F.WOOD){
  for(let i=0;i<7;i++)m.box(f,x+(i-3)*.18,.133,z,i%2?.09:.12,.022,1,.004)
  for(const k of [-1,0,1]){
    m.slab(f,x,.111,z+k*.43,1.2,.022,.13).slab(f,x,.012,z+k*.43,1.2,.022,.11)
    for(const i of [-1,0,1])m.box(f,x+i*.53,.061,z+k*.43,.14,.078,.11,.006)
  }
  return m
}
// Cartons under foil, strapped to a pallet: one layer of 0.44 m, stacked on y.
export const portCarton=fine=>{
  const m=new Model(fine)
  for(const i of SIDES)for(const k of SIDES)m.box(F.OWN,i*.28+(i*k)*.004,0,k*.235,.552,.425,.462,.012)
  m.near(()=>{
    // Brown tape over the lids, a label and two arrows on every carton.
    for(const i of SIDES)for(const k of SIDES){
      m.slab(F.SAND,i*.28,.213,k*.235,.552,.003,.05).slab(F.SAND,i*.28,.16,k*.4675,.05,.1,.003)
      m.slab(F.WHITE,i*.28+.12,-.04,k*.4672,.16,.11,.003).slab(F.BLACK,i*.28+.12,-.055,k*.469,.12,.03,.002)
      for(const u of [-.16,-.1])m.add(kit.place([[F.BLACK,kit.plate([[-.018,-.03],[.018,-.03],[.018,.01],[.036,.01],[0,.05],[-.036,.01],[-.018,.01]],{z1:.002})]],{at:[i*.28+u,-.05,k*.4665],yaw:k>0?0:Math.PI}))
    }
    for(const u of [-.3,.3])m.slab(F.BLACK,u,.216,0,.018,.004,.97).slab(F.BLACK,u,0,.4705,.018,.43,.003).slab(F.BLACK,u,0,-.4705,.018,.43,.003)
  })
  return m
}
export const portPallet=fine=>palletOf(new Model(fine))
// A steel drum with its hoops, plugs and rim, foot at y=0.
export const steelDrum=fine=>{
  const m=new Model(fine),r=.285
  m.put(F.OWN,kit.spin(fine?[[0,.02],[r-.02,.02],[r-.012,0],[r+.004,0],[r+.004,.022],[r-.006,.03],[r-.006,.27],[r+.012,.29],[r-.006,.31],[r-.006,.56],[r+.012,.58],[r-.006,.6],[r-.006,.845],[r+.004,.852],[r+.004,.875],[r-.012,.875],[r-.02,.852],[0,.852]]:
    [[r,0],[r,.875],[0,.875]],fine?28:12))
  m.near(()=>{
    m.spin(F.STEEL,[[.036,.852],[.036,.868],[.022,.872],[0,.872]],8,.17,0,.08).spin(F.STEEL,[[.02,.852],[.02,.866],[0,.868]],8,-.19,0,-.06)
    m.box(F.WHITE,0,.45,r-.002,.2,.14,.006,.002).slab(F.ORANGE,-.05,.45,r+.003,.07,.07,.003)
  })
  return m
}
export const portReel=fine=>{
  // Two flanges of planks, bolts through them and cable between, its axle along x.
  const m=new Model(fine),r=.95,n=fine?32:14
  for(const s of SIDES){
    m.put(F.WOOD,kit.spin([[0,-.05],[r,-.05],[r,.05],[0,.05]],n).turned(2,HALF).moved(s*.55,r,0))
    m.near(()=>{
      m.put(F.STEEL,kit.spin([[r+.001,-.02],[r+.004,-.02],[r+.004,.02],[r+.001,.02]],n).turned(2,HALF).moved(s*.55,r,0))
      for(let i=-4;i<=4;i++)m.slab(F.GAP,s*.602,r,i*.2,.004,2*Math.sqrt(Math.max(0,r*r-(i*.2)**2))-.02,.012)
      for(let i=0;i<6;i++){const a=i/6*TAU;m.add(bolt({r:.024,at:[s*.6,r+Math.sin(a)*.36,Math.cos(a)*.36],out:[s,0,0]}))}
      m.axle(F.STEEL,s*.603,r,0,.13,.012,18).axle(F.GAP,s*.611,r,0,.06,.004,14)
    })
  }
  if(!fine)return m.axle(F.RUBBER,0,r,0,.68,1,14)
  // Turns of cable lie beside each other.
  const line=[]
  for(let i=0;i<14;i++)line.push([.66,-.49+i*.07],[.695,-.455+i*.07])
  return m.put(F.RUBBER,kit.spin([[.62,-.5],...line,[.62,.5]],n).turned(2,HALF).moved(0,r,0)).tube(F.RUBBER,kit.curve([[.2,r+.66,.18],[.22,r+.5,.52],[.2,r+.1,.74],[.24,.5,.72]],5),.034,7)
}
// Concrete block of 2.4 m along z, cast with a foot, eyes and a groove for the fork.
export const portBarrier=fine=>{
  const m=new Model(fine),l=1.2
  const line=[[-.31,0],[-.31,.09],[-.2,.3],[-.12,.8],[-.1,.84],[.1,.84],[.12,.8],[.2,.3],[.31,.09],[.31,0]]
  m.add(kit.place([[F.OWN,kit.plate(line,{z0:-l,z1:l,bevel:fine?.015:0,back:true,crease:.3})]],{}))
  if(!fine)return m.slab(F.YELLOW,0,.62,0,.31,.16,1.3)
  for(const s of SIDES){
    for(const z of [-.62,.62])m.put(F.GAP,facing(kit.plate(kit.rect(.34,.09),{z1:.004}),s>0?1:3).moved(s*.306,.046,z))
    for(const z of [-.55,.55])m.tube(F.RUSTY,kit.bend([[s*.05,.82,z-.09],[s*.05,.93,z-.09],[s*.05,.93,z+.09],[s*.05,.82,z+.09]],.05,3),.011,6)
    for(let i=0;i<6;i++)m.add(kit.place([[i%2?F.BLACK:F.YELLOW,kit.plate([[-.1,-.09],[.1,-.09],[.18,.09],[-.02,.09]],{z1:.004})]],{at:[s*.155,.6,(i-2.5)*.2],yaw:s*HALF,pitch:0}))
    m.box(F.REFLECTOR,s*.158,.6,-.86,.012,.05,.09,.004)
  }
  return m
}
export const portFishBox=fine=>{
  // An open plastic box with handles, ice and three fish.
  const m=new Model(fine),w=.86,d=.56,h=.25
  if(!fine)return m.slab(F.OWN,0,h/2,0,w,h,d)
  for(const s of SIDES){
    m.box(F.OWN,0,h/2,s*(d/2-.012),w,h,.024,.006).box(F.OWN,s*(w/2-.012),h/2,0,.024,h,d-.04,.006)
    m.box(F.OWN,0,h-.012,s*(d/2+.006),w+.03,.024,.03,.006).box(F.OWN,s*(w/2+.006),h-.012,0,.03,.024,d+.02,.006)
    m.slab(F.GAP,s*(w/2+.001),h*.7,0,.004,.04,.16)
    for(let i=0;i<5;i++)m.box(F.OWN,(i-2)*.17,h*.45,s*(d/2+.004),.02,h*.8,.014,.004)
  }
  return m.slab(F.OWN,0,.02,0,w-.04,.03,d-.04)
}
const fish=(m,x,y,z,yaw,l=.36,f=F.ALUMINIUM)=>{
  const at=(u,v,w)=>[x+Math.cos(yaw)*u+Math.sin(yaw)*w,y+v,z-Math.sin(yaw)*u+Math.cos(yaw)*w]
  m.put(f,kit.tubeMesh([at(-l*.5,0,0),at(-l*.36,.004,0),at(-l*.1,.006,0),at(l*.16,.004,0),at(l*.36,0,0),at(l*.44,0,0)],t=>l*(.03+.1*Math.sin(Math.min(1,t*1.05)*Math.PI)),{n:7,flat:.7}))
  m.beam(f,at(l*.42,0,0),at(l*.55,.004,0),l*.03,l*.2)
  m.put(F.GLOSS_BLACK,kit.spin([[l*.02,0],[l*.016,.004],[0,.005]],6).moved(...at(-l*.4,l*.06,.0)))
}
// Crushed ice with fish on it, for a box and for the counters of the stalls.
export const portCatch=fine=>{
  const m=new Model(fine)
  m.box(F.WHITE,0,0,0,.8,.05,.5,.02)
  m.near(()=>{
    for(let i=0;i<70;i++){
      const a=i*2.399,r=.05+.36*Math.sqrt(i/70)
      m.box(F.WHITE,Math.cos(a)*r,.026+(i*7%5)*.003,Math.sin(a)*r*.6,.035,.03,.03,.01)
    }
    for(let i=0;i<7;i++)fish(m,(i%4-1.5)*.2+(i>3?.09:0),.06,i>3?.11:-.1,1.2+(i*5%7)*.09,.34,i%3?F.ALUMINIUM:F.STEEL)
  })
  return m
}
// A stall of the fish market: steel counter, striped awning, scales, crates, lamps.
export const portStall=fine=>{
  const m=new Model(fine)
  m.box(F.STEEL,0,.42,0,3.24,.84,1,.02).add(kit.place([[F.STEEL,slab(0,0,0,3.4,.05,1.3)]],{at:[0,.95,-.05],pitch:.12}))
  for(const s of SIDES){
    m.box(F.ALUMINIUM,s*1.75,1.35,-.75,.06,2.7,.06,.01).box(F.ALUMINIUM,s*1.75,1.2,1.1,.06,2.4,.06,.01)
    m.beam(F.ALUMINIUM,[s*1.75,2.7,-.95],[s*1.75,2.3,1.4],.05)
  }
  // The awning, cloth in ten strips with a scalloped edge.
  const strip=i=>i%2?F.WHITE:F.OWN,lie=z=>2.75-(z+1.04)*.161
  for(let i=0;i<10;i++){
    const x=(i-4.5)*.39
    m.put(strip(i),kit.place([[0,slab(0,0,0,.39,.02,2.5)]],{at:[x,2.55,.2],pitch:.16})[0][1])
    m.near(()=>m.put(strip(i),kit.plate([[-.195,.1],[-.195,-.06],[-.13,-.13],[0,-.16],[.13,-.13],[.195,-.06],[.195,.1]],{z1:.008,back:true}).moved(x,lie(1.44)-.06,1.43)))
  }
  m.near(()=>{
    for(let i=0;i<4;i++){
      m.slab(F.WHITE,(i-1.5)*.82,.99,-.08,.76,.03,1.06)
      for(let k=0;k<5;k++)fish(m,(i-1.5)*.82+(k-2)*.15,1.03+.11-(.1-k%2*.0)-(k%2?.05:-.03)*.4,k%2?-.32:.2,HALF+.2*Math.sin(k*3+i),.42,[F.ALUMINIUM,F.STEEL,F.ORANGE,F.ALUMINIUM][i])
      m.box(F.BLACK,(i-1.5)*.82,1.0,.62,.3,.16,.012,.003).add(letters(['4.50','6.90','9.80','3.20'][i],.075,F.WHITE,{at:[(i-1.5)*.82,1.0,.628]}))
      m.bar(F.STEEL,[(i-1.5)*.82,2.55,.1],[(i-1.5)*.82,2.25,.1],.006,5).spin(F.GALVANISED,[[.13,0],[.05,.1],[.02,.14]],12,(i-1.5)*.82,2.12,.1).spin(F.LAMP,[[0,-.03],[.03,0],[.03,.03]],8,(i-1.5)*.82,2.14,.1)
    }
    m.box(F.BLACK,1.4,1.14,-.5,.3,.2,.3,.02).box(F.STEEL,1.4,1.27,-.5,.36,.02,.3,.004).box(F.SCREEN,1.4,1.17,-.345,.16,.07,.006,.002)
    for(const y of [.2,.62])m.slab(F.GAP,0,y,.502,3.2,.008,.004)
  })
  return m
}
