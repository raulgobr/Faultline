import {F,SIDES,TAU,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps,stripes,axles} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'
import {beacon,cart as trolley,lampAt,plate,seat,side,steering,tractor} from './terminal-ramp.mjs'
import {power,stairs} from './terminal-loaders.mjs'

// The small things of the apron: tractor, carts, belt loader, stairs, power unit. Nose
// to -Z. `fine` is the version for the last few metres; the other one keeps the same
// outline and colours in a few hundred triangles.
const HALF=Math.PI/2
// Boxes with sharp edges: [finish, x0,x1, y0,y1, z0,z1].
export const blocks=list=>{
  const m=model()
  for(const [finish,...at] of list)m.put(finish,crate(...at))
  return m
}
export const lamps=(m,list,finish)=>{
  for(const [x,y,z,w=.18,h=.1] of list)m.crate(finish,x-w/2,x+w/2,y-h/2,y+h/2,z-.012,z+.012)
  return m
}
const turned=m=>m.at({yaw:Math.PI})

export function tug(fine){
  if(fine)return turned(tractor())
  const m=blocks([[F.OWN,-.5,.5,.42,1.12,-1.42,-.55],[F.OWN,-.74,.74,.6,.78,-1.42,-.52],[F.OWN,-.7,.7,.36,.52,-.56,1.4],[F.OWN,-.71,.71,.5,.94,.58,1.4],
    [F.BLACK,-.58,.58,.52,1.14,-.6,-.4],[F.LEATHER,-.52,.52,.7,.84,.02,.46],[F.LEATHER,-.52,.52,.84,1.28,.44,.54],[F.WHITE,-.7,.7,1.65,1.71,-.6,.62],
    [F.BLACK,-.28,.28,.55,.85,-1.43,-1.42],[F.BLACK,-.73,.73,.3,.46,-1.5,-1.38],[F.BLACK,-.73,.73,.3,.46,1.38,1.5]])
  for(const s of SIDES)for(const z of [-.55,.58])m.crate(F.BLACK,s*.6-.02,s*.6+.02,.94,1.66,z-.02,z+.02)
  lamps(m,SIDES.map(s=>[s*.38,.84,-1.43,.14,.14]),F.REFLECTOR)
  m.put(F.AMBER_LENS,k.disc(.055,0,.13,8).turned(0,-HALF).moved(.4,1.71,.4))
  return m
}
export function cart(fine){
  if(fine)return turned(trolley())
  const m=blocks([[F.DARK_STEEL,-.75,.75,.39,.488,-1.25,1.25],[F.YELLOW,-.8,.8,1.98,2.04,-1.3,1.3],[F.YELLOW,-.72,.72,.49,.6,-1.22,-1.2],[F.YELLOW,-.72,.72,.49,.6,1.2,1.22],[F.YELLOW,-.03,.03,.28,.34,1.2,1.68]])
  for(const s of SIDES){
    for(const e of SIDES)m.crate(F.GALVANISED,s*.72-.025,s*.72+.025,.45,1.98,e*1.2-.025,e*1.2+.025)
    m.crate(F.CANVAS,s*.76-.05,s*.76+.05,1.84,1.96,-1.14,1.14)
  }
  for(let i=0;i<5;i++)m.crate(F.GALVANISED,-.005,.005,.55+i*.34,.565+i*.34,-1.2,1.2)
  return m
}
// A flat bed of rollers and balls for one container, turned across the way.
export function dolly(fine){
  const m=model()
  if(!fine){
    return blocks([[F.OWN,-1.12,1.12,.36,.46,-1.3,1.3],[F.STEEL,-1,1,.46,.5,-1.2,1.2],[F.YELLOW,-1.13,-1.06,.46,.56,-1.3,1.3],[F.YELLOW,1.06,1.13,.46,.56,-1.3,1.3],[F.OWN,-.04,.04,.3,.37,-1.72,-1.3]])
  }
  m.add(axles(.8,1.05,.2))
  for(const s of SIDES){
    m.slab(F.OWN,s*1.06-.05,s*1.06+.05,.34,.47,-1.3,1.3,.01);m.slab(F.OWN,-1.1,1.1,.34,.47,s*1.25-.05,s*1.25+.05,.01)
    m.slab(F.OWN,s*.45-.04,s*.45+.04,.32,.42,-1.24,1.24,.008)
    for(const e of SIDES){m.slab(F.YELLOW,...sort(s*1.02,s*1.14),.47,.58,...sort(e*1.12,e*1.28),.012);m.add(k.latch({at:[s*1.112,.42,e*.6],out:[s,0,0],w:.05,h:.1}),k.markerLamp({at:[s*1.111,.4,e*1.1],out:[s,0,0]}))}
    m.put(F.RED_LENS,k.disc(.035,0,.012,14).moved(s*.8,.41,1.3))
    m.add(stripes(.5,.09,5).at({at:[s*.72,.4,1.301]}))
  }
  for(let i=0;i<13;i++){m.put(F.STEEL,k.spin([[0,-.44],[.034,-.44],[.034,.44],[0,.44]],8).turned(2,HALF).moved(-.52,.462,-1.14+i*.19),k.spin([[0,-.44],[.034,-.44],[.034,.44],[0,.44]],8).turned(2,HALF).moved(.52,.462,-1.14+i*.19));m.slab(F.DARK_STEEL,-1.02,1.02,.41,.44,-1.07+i*.19-.02,-1.07+i*.19+.02,.003)}
  // The drawbar with its eye, and the pin behind for the next one.
  m.put(F.OWN,pipe([[-.35,.36,-1.28],[0,.34,-1.62]],.028,8),pipe([[.35,.36,-1.28],[0,.34,-1.62]],.028,8));m.put(F.DARK_STEEL,k.tubeMesh(k.arc(.045,0,TAU,14).slice(0,-1),.013,{n:6,closed:true}).turned(0,HALF).moved(0,.34,-1.68))
  m.add(k.place(k.towHook({kind:'pintle'}),{at:[0,.38,1.3]}),plate(-.5,.4,1.302,[0,0,1]))
  return m
}

// ---- the belt loader without its band ----
export function loader(fine){
  if(!fine){
    const m=blocks([[F.OWN,-.62,.62,.42,.9,-2.42,1.82],[F.OWN,-.9,.9,.42,.9,-1.05,.94],[F.OWN,-.9,.9,.74,.9,-2.2,1.7],[F.OWN,.25,.85,.9,1.44,-1.62,-1.3],[F.LEATHER,.34,.76,.98,1.1,-.95,-.5],[F.LEATHER,.34,.76,1.1,1.6,-.52,-.42],
      [F.YELLOW,-.4,.4,.46,.58,1.82,1.83],[F.DARK_STEEL,-.64,-.6,.88,1.6,-1.3,-1.2],[F.DARK_STEEL,-.02,.02,.88,1.6,-1.3,-1.2]])
    for(const x of [.28,.82])m.crate(F.BLACK,x-.02,x+.02,.9,1.76,-.44,-.36)
    m.crate(F.BLACK,.28,.82,1.74,1.78,-.44,-.36)
    return lamps(m,SIDES.map(s=>[s*.7,.68,-2.43,.12,.12]),F.REFLECTOR)
  }
  const m=model(),x=-.3
  m.add(axles(.76,1.5,.34))
  m.put(F.OWN,side([[-1.78,.42],[-1.82,.62],[-1.7,.86],[-1.0,.9],[2.2,.9],[2.42,.76],[2.42,.42]],1.24,0,.03))
  for(const s of SIDES){
    m.put(F.OWN,side([[-1.8,.6],[-1.72,.88],[-.95,.9],[-.9,.42],[-1.02,.42],[-1.14,.72],[-1.32,.8],[-1.68,.8]],.28,s*.76,.015),
      side([[1.0,.42],[1.02,.9],[2.2,.9],[2.4,.76],[2.4,.6],[2.0,.72],[1.84,.8],[1.3,.8],[1.12,.66],[1.08,.42]],.28,s*.76,.015),side([[-.9,.4],[-.9,.9],[1.02,.9],[1.02,.4]],.28,s*.76,.015))
    m.add(k.headlamp({at:[s*.7,.68,2.43],r:.06,n:16}),k.headlamp({at:[s*.7,.68,-1.83],out:[0,0,-1],r:.06,n:16}),stripes(.42,.13,4).at({at:[s*.4,.52,2.424]}),stripes(.42,.13,4).at({out:[0,0,-1],at:[s*.4,.52,-1.824]}))
    m.crate(F.GAP,...sort(s*.9,s*.902),.46,.84,-.1,.8);m.slab(F.OWN,...sort(s*.9,s*.911),.47,.83,-.09,.79,.006)
    m.add(k.latch({at:[s*.911,.64,.68],out:[s,0,0]}),k.place(k.louvre({w:.42,h:.2,blades:5,finish:F.BLACK}),{out:[s,0,0],at:[s*.912,.64,.26]}),k.markerLamp({at:[s*.901,.74,-.55],out:[s,0,0]}))
    // The arms that lift the band, with their pistons.
    m.put(F.DARK_STEEL,k.plate([[-.06,0],[.06,0],[.05,.62],[-.05,.62]],{z0:-.015,z1:.015,back:true}).turned(1,HALF).turned(0,.35).moved(x+s*.33,.88,1.1),k.plate([[-.06,0],[.06,0],[.05,.42],[-.05,.42]],{z0:-.015,z1:.015,back:true}).turned(1,HALF).moved(x+s*.33,.86,-1.3))
    m.put(F.BLACK,rod([x+s*.25,.9,.2],[x+s*.25,1.3,.9],.042,12));m.put(F.CHROME,rod([x+s*.25,1.28,.87],[x+s*.25,1.5,1.25],.024,12))
    m.add(k.hose({from:[x+s*.25,.95,.24],to:[x+s*.1,.92,-.5],drop:-.12,r:.014,fitting:F.STEEL}))
  }
  // The driver sits beside the band.
  m.put(F.OWN,side([[1.62,.9],[1.6,1.42],[1.44,1.46],[1.32,1.0],[1.28,.9]],.6,.55,.03));m.add(steering(.55,1.52,1.3,.9,.16),seat(.55,1.02,.72))
  m.put(F.BLACK,slab(.32,.78,.9,.97,.45,1.0,.01));for(const a of [.38,.46,.64,.72])m.add(k.place([[F.CHROME,rod([0,0,0],[0,.12,0],.007,6)],[F.BLACK,k.pod([0,.13,0],[.03,.04,.03],1,8,5)]],{at:[a,1.45,1.52]}))
  m.put(F.BLACK,pipe([[.28,.9,.42],[.28,1.75,.36],[.82,1.75,.36],[.82,.9,.42]],.022,8,.08));m.add(k.beacon({at:[.55,1.77,.36],r:.05,h:.12}))
  m.add(plate(0,.62,-1.822,[0,0,-1]),k.place(k.towHook({kind:'eye'}),{out:[0,0,-1],at:[0,.48,-1.82]}))
  // Drawn with its front at +z like the older one, whose driver sits on the right.
  return m.at({yaw:Math.PI})
}

export function airstairs(fine){
  if(fine)return stairs()
  const m=blocks([[F.OWN,-.95,.95,.36,.62,-2.2,2.2],[F.OWN,-.9,.9,.6,1.32,-2.1,-.75],[F.GALVANISED,-.86,.86,2.93,3.02,-2.5,-1.4],[F.RUBBER,-.84,.84,2.8,3.02,-2.62,-2.5]])
  for(let i=0;i<13;i++)m.crate(F.GALVANISED,-.73,.73,.4+i*.2,.44+i*.2,2.2-i*.3-.16,2.2-i*.3+.15)
  for(const s of SIDES){
    const y=z=>.62+(2.3-z)*(3-.62)/3.8
    m.put(F.OWN,side([[2.42,y(2.42)-.16],[2.42,y(2.42)+.1],[-1.5,y(-1.5)+.1],[-2.5,3.06],[-2.5,2.84],[-1.42,2.84]],.05,s*.76,0))
    m.put(F.BLUE,k.tubeMesh([[s*.76,.72,2.44],[s*.76,1.5,2.36],[s*.76,3.95,-1.5],[s*.76,3.98,-2.46]],.026,{n:5}));m.put(F.STEEL,k.tubeMesh([[s*.76,1.1,2.36],[s*.76,3.52,-1.5],[s*.76,3.54,-2.46]],.016,{n:4}))
    for(let i=0;i<5;i++){const z=2.3-i*.95;m.crate(F.STEEL,s*.76-.015,s*.76+.015,y(z),y(z)+.88,z-.015,z+.015)}
    m.crate(F.DARK_STEEL,s*.7-.05,s*.7+.05,.6,2.95,-1.76,-1.64)
  }
  return lamps(m,SIDES.map(s=>[s*.72,.5,-2.21,.14,.14]),F.REFLECTOR)
}
export function unit(fine){
  if(fine)return power().at({yaw:Math.PI})
  const m=blocks([[F.DARK_STEEL,-.68,.68,.36,.46,-1.2,1.2],[F.OWN,-.725,.725,.45,1.52,-1.2,1.2],[F.BLACK,-.5,.5,.86,1.34,-1.21,-1.2],[F.BLACK,-.1,.5,.92,1.34,1.2,1.22],[F.WHITE,-.74,-.725,.62,.7,-.24,.24],[F.WHITE,.725,.74,.62,.7,-.24,.24],[F.DARK_STEEL,-.22,.22,1.5,1.62,.38,.82]])
  m.put(F.YELLOW,k.tubeMesh([[-.42,1.18,1.29],[-.62,.94,1.29],[-.42,.68,1.31],[-.24,.94,1.29]],.03,{n:5,closed:true}))
  return m
}
export {beacon,bolts,facing,lampAt,plate,seat,sheet,side,steering,steps}
