import {F,HALF,Model,SIDES,floodlight,kit,ladder} from './docks-parts.mjs'
import {wheels} from './docks-boxes.mjs'
import {cab,hazard} from './docks-machines.mjs'
import {teeth} from './quarry-truck.mjs'
import {track} from './quarry-digger.mjs'
import {beacon} from './quarry-bits.mjs'

// The other machines of the quarry, their nose at -z: a bulldozer that the player can
// drive, the wheel loader at the heaps and the drill rig on top of the rock.
const lights=(m,x,y,z,way=-1)=>{for(const s of SIDES)m.add(floodlight({w:.26,h:.18,at:[s*x,y,z],out:[0,-.3,way]}))}
export const qrDozer=fine=>{
  const m=new Model(fine)
  for(const s of SIDES){
    track(m,s*1.35,4.9,.52,.62,fine?34:0)
    // Push arms and their rams, from the tracks to the blade.
    m.beam(F.OWN,[s*1.86,.72,.9],[s*1.86,.55,-3],.2,.34).bar(F.CHROME,[s*.8,1.7,-2.05],[s*.95,1.05,-3.1],.055).bar(F.OWN,[s*.78,1.95,-1.6],[s*.82,1.6,-2.2],.1)
  }
  m.box(F.OWN,0,.95,.1,2,.75,4.2,.06).box(F.OWN,0,1.65,-1.05,1.45,1.1,2.1,.1).box(F.BLACK,0,1.65,-2.12,1.2,.86,.06,.01).box(F.OWN,0,1.55,1.75,2.2,.8,1,.08)
  cab(m,0,2.55,.65,1.75,1.75,1.7)
  // The blade: a curved shield of 4.1 m with a cutting edge.
  const n=fine?8:4,at=i=>{const a=-.62+i/n*1.24;return [.86+Math.sin(a)*1.06,-3.55+(1-Math.cos(a))*.9]}
  for(let i=0;i<n;i++){const [y0,z0]=at(i),[y1,z1]=at(i+1);m.beam(F.OWN,[0,y0,z0],[0,y1,z1],4.1,.09,[0,0,1])}
  m.box(F.STEEL,0,.16,-3.42,4.14,.26,.06,.01).beam(F.DARK_STEEL,[-1.9,.62,-3.28],[1.9,.62,-3.28],.24,.3)
  for(const s of SIDES)m.box(F.OWN,s*2.05,.84,-3.4,.07,1.3,.5,.02)
  // The ripper at the back.
  m.box(F.OWN,0,1,2.72,1.7,.34,.4,.04).beam(F.DARK_STEEL,[0,1.35,2.8],[0,.18,3.05],.12,.34).beam(F.DARK_STEEL,[0,.2,3.05],[0,.08,2.75],.1,.12)
  m.near(()=>{
    m.add(kit.louvre({w:1.1,h:.78,blades:9,at:[0,1.65,-2.16],out:[0,0,-1]})).drum(F.DARK_STEEL,.42,2.55,-1.1,.08,.85,12)
    lights(m,.62,3.5,-.28);lights(m,.6,3.4,1.6,1)
    for(const s of SIDES)m.add(kit.louvre({w:1.2,h:.6,blades:7,at:[s*.73,1.7,-1.05],out:[s,0,0]})).bar(F.YELLOW,[s*.99,1.7,1.6],[s*.99,2.3,1.6],.022,6).slab(F.GALVANISED,s*1.35,1.12,.55,.6,.03,1)
    beacon(m,0,3.66,1.2);hazard(m,0,1.62,2.27,1.7,.3,8,0)
    for(let i=0;i<9;i++)m.bolts([[-1.8+i*.45,.17,-3.46]],[0,0,-1],.028)
  })
  return m
}
export const qrLoader=fine=>{
  const m=new Model(fine)
  for(const s of SIDES)for(const z of [-1.75,1.85])wheels(m,s*1.32,z,.92,.72,{hub:F.OWN,sides:22})
  m.box(F.OWN,0,1.3,2.1,1.5,.8,3,.08).box(F.OWN,0,1.95,2.45,2,1.15,2.3,.14).box(F.OWN,0,1.15,-1.4,1.3,.8,2.2,.08).axle(F.DARK_STEEL,0,.92,-1.75,.2,2).axle(F.DARK_STEEL,0,.92,1.85,.2,2).drum(F.DARK_STEEL,0,1.2,.1,.24,1.1)
  cab(m,0,2.95,.35,1.6,1.8,1.7)
  for(const s of SIDES){
    m.beam(F.OWN,[s*.62,2,-.9],[s*.62,1.3,-2.6],.16,.44).beam(F.OWN,[s*.62,1.3,-2.6],[s*.62,.62,-3.5],.16,.36).bar(F.CHROME,[s*.5,1.25,-1.2],[s*.6,1.2,-2.4],.07)
    m.box(F.OWN,s*1.32,1.98,-1.75,.76,.08,1.5,.02).box(F.OWN,s*1.32,1.98,1.85,.76,.08,1.5,.02).box(F.OWN,s*1.66,.85,-4,.07,1.3,1.3,.02)
  }
  const shell=[[-3.5,.55],[-3.72,.2],[-4.1,.12],[-4.75,.14]],back=[[-3.5,.55],[-3.55,1.1],[-3.85,1.5]]
  for(const line of [shell,back])for(let i=1;i<line.length;i++)m.beam(F.OWN,[0,line[i-1][1],line[i-1][0]],[0,line[i][1],line[i][0]],3.35,.08,[0,0,1])
  m.near(()=>{
    teeth(m,.14,-4.72,3.3,8,-.02);lights(m,.6,3.95,-.6);lights(m,.7,1.95,3.6,1)
    for(const s of SIDES)m.add(kit.louvre({w:1.3,h:.7,at:[s*1.005,2,2.5],out:[s,0,0]})).add(ladder({h:1.5,w:.4,stand:.05,at:[s*.86,.55,.5],out:[s,0,0]}))
    hazard(m,0,1.55,3.62,1.9,.24,9,0);m.drum(F.DARK_STEEL,.55,2.9,2.2,.07,.8,12);beacon(m,0,4.1,.9)
  })
  return m
}
// The drill rig: a mast of 11 m over the hole in front of it.
export const qrDrill=fine=>{
  const m=new Model(fine)
  for(const s of SIDES)track(m,s*1.25,3.9,.45,.45,fine?28:0)
  m.box(F.OWN,0,1.35,.5,2.5,.7,4,.06).box(F.OWN,.5,2.35,1.1,1.5,1.4,2.7,.1).box(F.DARK_STEEL,0,.8,0,2,.5,2,.05)
  cab(m,-.72,2.6,-.75,1.05,1.7,1.3)
  const mast=new Model(fine).lattice(F.OWN,.35,11,.62,.62,8,.075,.045)
  mast.bar(F.STEEL,[0,.1,-.05],[0,8.2,-.05],.07,fine?10:5).box(F.OWN,0,8.4,-.05,.5,.9,.5,.05).box(F.DARK_STEEL,0,11.05,0,.9,.2,.9,.02).spin(F.DARK_STEEL,[[.02,-.02],[.13,.02],[.13,.3],[.07,.34]],fine?12:6,0,.02,-.05)
  m.add(mast.parts,{at:[0,0,-2.35]})
  for(const s of SIDES)m.beam(F.OWN,[s*.35,1.5,-1.4],[s*.3,5.2,-2.1],.14,.2).bar(F.CHROME,[s*.75,1.4,-1.2],[s*.32,3.4,-2.1],.05)
  // Dust from the hole is sucked into a filter at the side.
  m.tube(F.RUBBER,kit.curve([[.2,.3,-2.2],[.9,.5,-2],[1.4,1.6,-1],[1.3,2.4,0]],fine?6:2),.09,fine?8:4).drum(F.WHITE,1.42,2.6,.2,.3,1.4,fine?16:8)
  m.near(()=>{
    lights(m,.6,3.5,-1.3);m.add(kit.louvre({w:1.8,h:.9,blades:9,at:[1.255,2.4,1.2],out:[1,0,0]}));beacon(m,-.7,3.6,-.4)
    m.rail(F.YELLOW,[[-1.2,1.7,.1],[-1.2,1.7,2.4],[.2,1.7,2.4]],{gap:1.1,kick:false});hazard(m,0,1.35,2.51,2.3,.4,9,0)
    // Spare rods in their rack beside the mast.
    for(let i=0;i<4;i++)m.bar(F.STEEL,[.42,1.4,-2.2+i*.13-.2],[.42,8,-2.2+i*.13-.2],.05,7)
  })
  return m
}
