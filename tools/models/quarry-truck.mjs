import {F,HALF,Model,SIDES,TAU,floodlight,kit,ladder} from './docks-parts.mjs'
import {cab,hazard} from './docks-machines.mjs'
import {antenna,beacon,bottle,mirror} from './quarry-bits.mjs'

// The haul truck of the quarry, 10.4 m long and 5.7 m wide, its nose at -z. The tray is
// a model of its own with its hinge at the origin, and so is the load on it. Wheels come
// from the kit of the vehicles.
export const TRUCK={wheel:1.42,front:-2.95,rear:2.35,track:2.05,hinge:[0,2.35,3.55]}
export const qrDumper=fine=>{
  const m=new Model(fine)
  // Frame, axles, engine and the deck above the front wheels.
  for(const s of SIDES){
    m.box(F.DARK_STEEL,s*.62,1.75,.1,.36,.72,9,.04).box(F.DARK_STEEL,s*.8,1.42,2.35,.5,.8,1,.08)
    m.axle(F.DARK_STEEL,s*1.05,1.42,2.35,.62,1.1,fine?18:8).axle(F.DARK_STEEL,s*1.2,1.42,-2.95,.5,.8,fine?18:8)
    m.bar(F.CHROME,[s*1.1,1.6,-2.95],[s*1.02,2.9,-2.7],.13).bar(F.OWN,[s*1.02,2.3,-2.8],[s*1,3.35,-2.6],.21)
    m.box(F.OWN,s*2.1,3.18,-3.1,1.55,.14,3.5,.03).box(F.OWN,s*2.55,2.5,-4.72,.6,.12,.5,.02)
    // Fuel tank on the right, oil on the left, below the deck.
    m.axle(F.OWN,s*1.62,1.75,-.35,.52,1.5,fine?18:8,1)
    m.bar(F.OWN,[s*.75,1.6,.4],[s*.72,3.05,-.75],.17).bar(F.CHROME,[s*.73,2.6,-.4],[s*.72,3.2,-.86],.12)
  }
  m.box(F.OWN,0,2.55,-4.15,2.5,1.7,1.5,.08).box(F.BLACK,0,2.55,-4.93,2.06,1.36,.1,.02)
  m.box(F.OWN,0,1.55,-4.75,4.6,.62,.5,.08).box(F.DARK_STEEL,0,2.35,-2.6,1.5,1.1,2.1,.06)
  cab(m,-1.35,4.32,-3.2,2.1,2.1,2.2)
  m.box(F.OWN,1.55,3.9,-2.6,1.7,1.3,1.9,.08).box(F.OWN,0,4.05,-2.2,.9,1.6,.7,.05)
  m.near(()=>{
    hazard(m,0,1.55,-5.005,4.5,.3,14,2)
    m.add(kit.louvre({w:1.9,h:1.2,blades:12,at:[0,2.55,-4.985],out:[0,0,-1]}))
    for(const s of SIDES){
      m.add(kit.headlamp({r:.15,at:[s*1.6,1.72,-5.02],out:[0,0,-1]})).add(kit.headlamp({r:.15,at:[s*2,1.72,-5.02],out:[0,0,-1]}))
      m.box(F.AMBER_LENS,s*2.36,3.0,-4.86,.22,.14,.05,.01).add(floodlight({w:.34,h:.24,at:[s*2.5,3.35,-4.7],out:[0,-.25,-1]}))
      m.rail(F.YELLOW,s<0?[[-2.84,3.25,-4.2],[-2.84,3.25,-1.5]]:[[1,3.25,-4.8],[2.84,3.25,-4.8],[2.84,3.25,-1.5]],{gap:.9,kick:false})
      mirror(m,s*2.95,3.95,-4.6)
      m.box(F.RUBBER,s*2.05,2.0,-1.18,1.1,1.6,.04,.01).tube(F.RUBBER,kit.curve([[s*.4,2.4,-1.4],[s*.6,2.2,-.4],[s*.7,1.9,.4]],6),.035,6)
      for(let i=0;i<7;i++)m.bolts([[s*.81,1.98,-3.4+i*1.15],[s*.81,1.55,-3.4+i*1.15]],[s,0,0],.03)
    }
    // The stairs up the nose, the exhaust, boxes on the deck and the arm of the horn.
    m.stair(F.GALVANISED,[-2.3,.55,-5.2],[-1.2,3.2,-5],.7,[0,0,1],.3).rail(F.YELLOW,[[-2.3,.55,-5.55],[-1.2,3.2,-5.35]],{gap:.8,kick:false})
    m.add(ladder({h:2.4,w:.4,stand:.05,at:[2.5,.85,-4.98],out:[0,0,-1]}))
    m.add(kit.louvre({w:1.3,h:.9,at:[2.405,3.9,-2.6],out:[1,0,0]})).drum(F.DARK_STEEL,.9,4.9,-1.9,.14,1.1,14).drum(F.DARK_STEEL,.55,4.9,-1.9,.14,1.1,14)
    bottle(m,-.2,3.27,-3.9)
    beacon(m,-1.35,5.62,-2.6)
    antenna(m,-.5,5.36,-2.4)
  })
  return m
}
// The tray: ribs outside, a lip over the cab. It turns on its hinge at the rear.
export const qrTray=fine=>{
  const m=new Model(fine),t=.12
  // The floor slopes down to the front, the tail is open.
  m.beam(F.OWN,[0,.15,1.35],[0,-.35,-3.9],4.7,t).beam(F.OWN,[0,.15,1.35],[0,.95,2.25],4.4,t)
  for(const s of SIDES){
    const x=s*2.42
    m.put(F.OWN,kit.place([[0,kit.plate([[-1.9,.2],[1.35,.2],[3.9,-.35],[3.9,1.75],[-1.35,2.05],[-2.15,1.1]].map(([a,b])=>[a*s,b]),{z0:-.06,z1:.06,back:true})]],{at:[x,0,0],yaw:HALF*s})[0][1])
    m.beam(F.OWN,[s*2.5,1.75,-3.95],[s*2.5,2.05,1.35],.26,.24)
    for(let i=0;i<6;i++){const z=1-i*.93;m.beam(F.OWN,[s*2.52,.18-.1*i,z],[s*2.52,1.96-.055*i,z],.2,.16)}
  }
  m.beam(F.OWN,[0,-.35,-3.88],[0,1.75,-4.05],4.9,t).beam(F.OWN,[0,1.72,-4],[0,1.95,-6.15],4.95,.1)
  for(let i=0;i<5;i++)m.beam(F.OWN,[-1.8+i*.9,1.62,-4],[-1.8+i*.9,1.82,-6.1],.14,.16)
  for(let i=0;i<5;i++)m.beam(F.OWN,[-2.4,0-.1*i-.12,.9-i],[2.4,-.1*i-.12,.9-i],.16,.22)
  m.box(F.DARK_STEEL,0,-.12,0,1.9,.34,.4,.05)
  m.near(()=>{
    for(const s of SIDES){
      m.box(F.RED_LENS,s*1.7,.0,1.42,.36,.16,.05,.02).box(F.DARK_STEEL,s*.75,-.2,-2.6,.3,.3,.5,.05)
      m.add(floodlight({w:.24,h:.18,at:[s*1.25,-.02,1.44],out:[0,-.3,1]}))
    }
    // Ground bare by the stones where they slide.
    for(let i=0;i<5;i++)m.beam(F.STEEL,[-1.9+i*.95,.225,1.3],[-1.9+i*.95,-.27,-3.8],.5,.012)
    hazard(m,0,1.98,-6.17,4.6,.14,18,2)
  })
  return m
}
// The scoop of the excavator holds six cubic metres; the same teeth sit on the loader.
export const teeth=(m,y,z,wide,n,drop=-.18)=>{
  for(let i=0;i<n;i++){
    const x=((i+.5)/n-.5)*wide
    m.beam(F.DARK_STEEL,[x,y,z],[x,y+drop,z-.42],.16,.11)
  }
}
