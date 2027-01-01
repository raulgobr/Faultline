import {F,HALF,Model,SIDES,TAU,kit,letters} from './docks-parts.mjs'
import {wheels} from './docks-boxes.mjs'
import {cab} from './docks-machines.mjs'
import {bottle,mirror} from './quarry-bits.mjs'

// The cement works and what stands beside the pit: a length of the kiln, a cyclone of the
// preheater, the truck that fetches cement, the store of explosives and the shelter.
export const KILN={r:2.1,long:15}
export const qrKiln=fine=>{
  const m=new Model(fine),{r,long}=KILN,n=fine?44:18
  m.axle(F.OWN,0,0,0,r,long,n,1)
  // Tyre and gear around it, weld seams, and covers that show that it turns.
  m.put(F.STEEL,kit.spin([[r,-.42],[r+.36,-.42],[r+.36,.42],[r,.42]],n).turned(0,HALF))
  for(const z of [-1,1])m.put(F.DARK_STEEL,kit.spin([[r,z*.9-.2],[r+.14,z*.9-.2],[r+.14,z*.9+.2],[r,z*.9+.2]],n).turned(0,HALF))
  for(const z of [-6,-3.2,3.2,6])m.put(F.OWN,kit.spin([[r,z-.09],[r+.035,z-.05],[r+.035,z+.05],[r,z+.09]],n).turned(0,HALF))
  for(let i=0;i<3;i++)for(const z of [-4.7,4.7]){
    const a=i/3*TAU+(z>0?.5:0)
    m.add([[F.DARK_STEEL,kit.box(.9,.12,1.1,[0,r+.05,0],.03)],[F.OWN,kit.box(.62,.1,.8,[0,r+.13,0],.03)]],{at:[0,0,z],roll:a})
    if(fine)for(const s of SIDES)for(const t of SIDES)m.add([[F.STEEL,kit.box(.07,.08,.07,[s*.38,r+.14,t*.46],.01)]],{at:[0,0,z],roll:a})
  }
  if(fine)for(let i=0;i<24;i++)m.add([[F.STEEL,kit.box(.1,.1,.5,[0,r+.03,0],.01)]],{at:[0,0,(i%2?.95:-.95)],roll:i/24*TAU})
  return m
}
// One metre in radius, 4.2 m high from the tip of its cone, the inlet at the top.
export const qrCyclone=fine=>{
  const m=new Model(fine),n=fine?30:14
  m.spin(F.OWN,[[.16,0],[.16,.35],[1,2.1],[1,3.7],[.55,3.72],[.55,4.2]],n).box(F.OWN,.72,3.25,.55,.62,.72,1.1,.02)
  for(const y of [2.1,3.05])m.put(F.DARK_STEEL,kit.spin([[1,y-.04],[1.05,y-.04],[1.05,y+.04],[1,y+.04]],n))
  m.near(()=>{for(let i=0;i<8;i++){const a=i/8*TAU;m.box(F.DARK_STEEL,Math.cos(a)*1.02,2.55,Math.sin(a)*1.02,.05,.9,.05,.01)}m.add([[F.DARK_STEEL,kit.box(.34,.4,.06,[0,2.85,1.02],.02)]],{yaw:.6}).box(F.STEEL,0,.2,0,.42,.1,.42,.02)})
  return m
}
export const qrTanker=fine=>{
  const m=new Model(fine)
  cab(m,0,2.05,-5.3,2.35,1.75,1.8)
  m.box(F.OWN,0,1.15,-5.35,2.4,.75,1.95,.08).box(F.DARK_STEEL,0,.95,.4,.9,.28,11,.03).box(F.GAP,0,1.1,-6.35,1.9,.4,.05,.01)
  for(const s of SIDES)for(const z of [-5.2,-2.6,3.2,4.35,5.5])wheels(m,s*1.02,z,.5,.36,{twin:z>-5,sides:16})
  // Three hoppers in one shell.
  m.axle(F.WHITE,0,2.65,1.1,1.22,8.6,fine?30:12,1)
  for(const z of [-3.2,5.4])m.put(F.WHITE,kit.dome(1.22,.42,fine?26:12,fine?4:2).turned(1,z<0?Math.PI:0).moved(0,2.65,z<0?-3.2:5.4))
  for(const z of [-1.7,1.1,3.9])m.spin(F.WHITE,[[.14,0],[1.14,1.15]],fine?24:10,0,.85,z).drum(F.DARK_STEEL,0,.78,z,.16,.24,10).drum(F.STEEL,0,3.92,z,.3,.16,fine?16:8)
  m.near(()=>{
    m.rail(F.GALVANISED,[[-.5,3.86,-2.8],[-.5,3.86,5]],{gap:1.9,kick:false,high:.7}).slab(F.GALVANISED,0,3.88,1.1,.9,.03,7.8).tube(F.STEEL,[[0,.7,-1.7],[0,.62,1.1],[0,.62,5.6]],.07,8)
    for(const s of SIDES){m.box(F.REFLECTOR,s*.92,1.15,-6.36,.3,.18,.05,.02).box(F.RED_LENS,s*.95,.95,5.94,.3,.14,.04,.01);mirror(m,s*1.42,2.4,-6)}
    m.add(letters('GREYROCK',.62,F.BLUE,{at:[1.235,2.55,1.1],yaw:HALF})).add(letters('GREYROCK',.62,F.BLUE,{at:[-1.235,2.55,1.1],yaw:-HALF}))
  })
  return m
}
// The container with the explosives, red, its doors at +z.
export const qrStore=fine=>{
  const m=new Model(fine),w=2.44,h=2.6,d=6.06
  m.box(F.RED,0,h/2+.1,0,w-.08,h-.16,d-.08,.02)
  for(const s of SIDES)for(const t of SIDES)m.box(F.RED,s*(w/2-.08),h/2+.1,t*(d/2-.08),.16,h,.16,.02)
  for(const y of [.16,h+.04])for(const s of SIDES)m.box(F.RED,s*(w/2-.06),y,0,.12,.14,d,.01).box(F.RED,0,y,s*(d/2-.06),w,.14,.12,.01)
  m.box(F.WHITE,0,1.5,-d/2-.01,1.1,1.1,.02,.002)
  m.near(()=>{
    for(const s of SIDES)for(let i=0;i<19;i++)m.box(F.RED,s*(w/2-.03),h/2+.1,-2.7+i*.3,.05,h-.3,.13,.015)
    for(const x of [-.86,-.32,.32,.86])m.bar(F.GALVANISED,[x,.24,d/2+.03],[x,h-.05,d/2+.03],.022,8).box(F.GALVANISED,x,1.15,d/2+.05,.3,.06,.05,.01)
    m.box(F.BLACK,0,h/2+.1,d/2-.02,.02,h-.3,.03,.004).add(letters('EXPLOSIVES',.24,F.WHITE,{at:[0,2.1,d/2+.015]}))
    for(const s of SIDES){
      m.add([[F.ORANGE,kit.plate(kit.rect(.8,.8),{z1:.01})],[F.BLACK,kit.plate(kit.rect(.1,.36,0,3,0,.08),{z0:.01,z1:.014})],[F.BLACK,kit.plate(kit.circle(.07,10,0,-.22),{z0:.01,z1:.014})]],{at:[s*(w/2+.005),1.5,0],yaw:s*HALF,roll:TAU/8})
      m.add(letters('NO FIRE',.22,F.WHITE,{at:[s*(w/2+.005),.75,0],yaw:s*HALF}))
    }
    m.add(kit.louvre({w:.5,h:.3,at:[.6,2.2,-d/2-.01],out:[0,0,-1]})).box(F.BRASS,.06,1.05,d/2+.09,.09,.12,.04,.01)
  }).far(()=>{for(const s of SIDES)m.slab(F.ORANGE,s*(w/2),1.5,0,.03,.8,.8)})
  return m
}
// A steel arch with sandbags, open to -z, behind which the crew waits for the blast.
export const qrShelter=fine=>{
  const m=new Model(fine),n=fine?14:9,ribs=fine?7:1
  for(let k=0;k<ribs;k++)for(let i=0;i<n;i++){
    const at=j=>{const a=j/n*Math.PI,r=1.9+(k%2)*.05;return [Math.cos(a)*r,Math.sin(a)*r*1.16,0]},a=at(i),b=at(i+1),z=(k-(ribs-1)/2)*4.6/ribs
    m.beam(F.GALVANISED,[a[0],a[1],z],[b[0],b[1],z],4.6/ribs,.06,[Math.cos((i+.5)/n*Math.PI),Math.sin((i+.5)/n*Math.PI),0])
  }
  m.box(F.CONCRETE,0,.09,0,4.4,.18,5,.02).box(F.CONCRETE,0,1.15,2.3,3.7,2.2,.24,.02)
  m.box(F.WOOD,0,.62,1.75,3,.07,.42,.01);for(const s of SIDES)m.box(F.WOOD,s*1.2,.36,1.75,.09,.5,.36,.01)
  const bags=fine?5:3
  for(const s of SIDES)for(let r=0;r<3;r++)for(let i=0;i<bags;i++)m.box(F.SAND,s*2.18,.32+r*.26,-2.1+(i+(r%2)*.5)*4.4/bags,.44,.26,4.3/bags,.1)
  m.near(()=>{bottle(m,1.4,.4,2.05);m.add(letters('KEEP OUT',.26,F.YELLOW,{at:[0,2.05,2.43]}))})
  return m
}
