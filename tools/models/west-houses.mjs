import {F,HALF,Model,SIDES,TAU,kit,letters,merge,sheet,slab,steps} from './west-parts.mjs'

// What makes the barracks more than brick boxes: roofs of folded sheets with
// gutters, dormers, chimneys, shutters, a porch and pipes. See fort-buildings.js.

// ---- the roof ----
// The close-up of `fortSheet`: one bay of one slope, 5.2 m wide and 8.6 m from the
// eaves (-y) to the ridge. Both faces are alike, for the back slope is this one
// tilted the other way.
export const ROOF={wide:5.2,long:8.6}
export const roofSheet=()=>{
  const m=new Model(true),{wide:w,long:l}=ROOF
  m.slab(F.OWN,0,0,0,w,l,.05)
  for(const s of SIDES){
    for(let i=0;i<=10;i++)m.slab(F.OWN,(i-5)*.52,0,s*.052,.026,l,.056).slab(F.OWN,(i-5)*.52,0,s*.079,.042,l,.012)
    // Cross welts, staggered from pan to pan, and hooks that hold the snow.
    for(let i=0;i<10;i++)for(let k=0;k<3;k++)m.slab(F.OWN,(i-4.5)*.52,(k-1)*2.8+(i%2?.7:-.7),s*.029,.5,.03,.01)
    for(let i=0;i<10;i++)m.slab(F.STEEL,(i-4.5)*.52,-l/2+.85,s*.075,.03,.16,.012).slab(F.STEEL,(i-4.5)*.52,-l/2+.92,s*.1,.03,.02,.06)
    for(const v of [.1,.17])m.tube(F.GALVANISED,[[-w/2,-l/2+.92,s*(v-.015)],[w/2,-l/2+.92,s*(v-.015)]],.013,6)
  }
  return m
}
// The gutter of a bay with its board, along x. The wall lies at -z.
export const fortGutter=fine=>{
  const m=new Model(fine),w=5.2
  m.box(F.CREAM,0,-.02,-.07,w,.24,.05,.006)
  if(!fine)return m.slab(F.DARK_STEEL,0,.0,.03,w,.12,.13)
  const bowl=sheet([-w/2,w/2],steps(Math.PI,TAU,7),(x,a)=>[x,.05+Math.sin(a)*.085,.045+Math.cos(a)*.085])
  m.put(F.DARK_STEEL,bowl,bowl.reversed()).tube(F.DARK_STEEL,[[-w/2,.052,.132],[w/2,.052,.132]],.012,6)
  for(let i=0;i<8;i++)m.put(F.DARK_STEEL,kit.tubeMesh(steps(Math.PI,TAU,6).map(a=>[(i-3.5)*.65,.05+Math.sin(a)*.092,.045+Math.cos(a)*.092]),.009,{n:4}))
  return m
}
// A pipe from the gutter to the ground, twelve metres high, the wall at z=0.
export const fortPipe=fine=>{
  const m=new Model(fine),h=12
  if(!fine)return m.bar(F.DARK_STEEL,[0,0,.1],[0,h-.3,.1],.05,5)
  m.tube(F.DARK_STEEL,kit.bend([[0,h-.02,.62],[0,h-.3,.62],[0,h-.85,.1],[0,.3,.1],[0,.12,.32]],.14,4),.05,12)
  for(let i=0;i<6;i++){
    m.spin(F.DARK_STEEL,[[.05,-.05],[.062,-.045],[.062,.045],[.05,.05]],12,0,1.2+i*1.9,.1)
    m.box(F.STEEL,0,.8+i*1.9,.05,.03,.03,.1,.005).spin(F.STEEL,[[.051,-.014],[.057,-.014],[.057,.014],[.051,.014]],12,0,.8+i*1.9,.1)
  }
  return m.box(F.STONE,0,.05,.42,.42,.1,.6,.02)
}
// A gabled dormer that looks to +z out of a slope of twenty degrees, so it has to
// reach far back until its ridge meets the roof. Its sill is y=0.
export const fortDormer=fine=>{
  const m=new Model(fine),w=1.3,h=.95,up=.34,back=-3.8,a=Math.atan2(up,w/2),l=(w/2+.14)/Math.cos(a)
  m.box(F.CREAM,0,h/2-.3,back/2,w,h+.6,-back,.01).add([[F.CREAM,kit.plate([[-w/2,h-.01],[w/2,h-.01],[0,h+up]],{z0:back,z1:0})]])
  for(const s of SIDES)m.add([[F.OWN,slab(0,0,0,l,.05,-back+.3)]],{at:[s*(w/2+.14)/2,h+up/2-.02,back/2+.15],roll:-s*a})
  m.slab(F.WINDOW,0,.47,.012,.86,.74,.02)
  if(!fine)return m.slab(F.WHITE,0,.47,.026,.05,.74,.02).slab(F.WHITE,0,.47,.026,.86,.05,.02)
  // Frame, sash bars, sill, barge boards, cheeks of slate and a finial.
  m.put(F.WHITE,kit.border(kit.rect(1.06,.94),kit.rect(.86,.74),{z1:.06,bevel:.01}).moved(0,.47,0))
  m.box(F.WHITE,0,.47,.03,.84,.028,.03,.005)
  for(const s of SIDES){
    m.box(F.WHITE,s*.145,.47,.03,.028,.72,.03,.005)
    m.add([[F.CREAM,kit.box(l,.13,.04,[0,0,0],.008)]],{at:[s*(w/2+.14)/2,h+up/2-.09,.29],roll:-s*a})
    m.add([[F.DARK_STEEL,kit.box(l,.02,.1,[0,0,0],.004)]],{at:[s*(w/2+.14)/2,h+up/2+.014,.3],roll:-s*a})
    for(let i=0;i<7;i++)m.slab(F.SLATE,s*(w/2+.012),-.2+i*.18,back/2,.018,.172,-back-.02)
    for(let i=0;i<8;i++)m.add([[F.OWN,kit.box(l,.03,.022,[0,0,0],.005)]],{at:[s*(w/2+.14)/2,h+up/2+.02,.05-i*.5],roll:-s*a})
  }
  return m.box(F.WHITE,0,.03,.06,1.24,.06,.18,.01).spin(F.DARK_STEEL,[[.03,0],[.03,.08],[.055,.13],[.03,.19],[0,.26]],12,0,h+up,.3)
}
// A chimney of brick, 1.7 m of it above and in the roof, around its middle.
export const fortChimney=fine=>{
  const m=new Model(fine),w=.9,h=1.7
  m.slab(F.OWN,0,0,0,w,h,w)
  if(!fine)return m.slab(F.STONE,0,.9,0,1.05,.14,1.05)
  // Stepped courses under the cap, a flashing, three pots and a rod.
  for(const [y,k] of [[.52,.04],[.6,.08],[.68,.12]])m.box(F.OWN,0,y,0,w+k,.075,w+k,.006)
  for(let i=0;i<10;i++)for(const s of SIDES)m.slab(F.GAP,0,-.62+i*.115,s*(w/2+.0005),w-.01,.008,.002).slab(F.GAP,s*(w/2+.0005),-.62+i*.115,0,.002,.008,w-.01)
  m.box(F.STONE,0,.9,0,1.12,.12,1.12,.025).box(F.STONE,0,.98,0,.92,.06,.92,.02)
  for(const [x,z] of [[-.24,-.2],[.24,-.2],[0,.24]])m.spin(F.TERRACOTTA,[[.13,0],[.1,.06],[.095,.34],[.125,.37],[.125,.42],[.09,.42],[.085,.05],[0,.05]],16,x,1.0,z)
  return m.tube(F.STEEL,[[.4,-.4,.47],[.4,1.02,.47],[.4,1.9,.4]],.009,5).box(F.DARK_STEEL,0,-.5,.0,w+.06,.05,w+.06,.01)
}
// ---- the walls ----
// Sills and shutters for the two windows of a bay. Its middle is the origin, the
// face of the wall z=.18. The shutters carry the colour of the part.
export const fortShutters=fine=>{
  const m=new Model(fine),z=.18,mid=.075,h=2.77
  for(const u of [-1.3,1.3]){
    m.box(F.STONE,u,-1.36,z+.06,1.75,.12,.2,.015)
    for(const s of SIDES){
      const x=u+s*.925
      if(!fine){m.slab(F.TINT,x,mid,z+.03,.44,h,.05);continue}
      // Frame, two fields of slats, hinges on the window side, a hook that holds it open.
      for(const e of SIDES)m.box(F.TINT,x+e*.195,mid,z+.034,.05,h,.045,.006)
      for(const y of [-h/2+.05,0,h/2-.05])m.box(F.TINT,x,mid+y,z+.034,.35,.1,.045,.006)
      m.slab(F.BLACK,x,mid,z+.012,.34,h-.1,.006)
      for(let i=0;i<30;i++)if(i!==14&&i!==15)m.add([[F.TINT,slab(0,0,0,.345,.075,.012)]],{at:[x,mid-h/2+.13+i*.0865,z+.034],pitch:.6})
      for(const y of [-.95,.95])m.box(F.BLACK,x-s*.12,mid+y,z+.06,.26,.035,.008,.002).bar(F.BLACK,[x-s*.235,mid+y-.05,z+.05],[x-s*.235,mid+y+.05,z+.05],.013,6,true)
      m.box(F.BLACK,x+s*.16,mid-h/2-.03,z+.06,.03,.09,.02,.004)
    }
    m.near(()=>{
      // A flat arch of stone with its key, a drip under the sill, two brackets.
      for(let i=0;i<7;i++){const k=(i-3)*.24,a=(i-3)*.045;m.add([[i===3?F.STONE:F.CONCRETE,kit.box(.23,i===3?.34:.26,.06,[0,0,0],.008)]],{at:[u+k,mid+h/2+.16+(i===3?.03:0),z+.02],roll:-a})}
      for(const s of SIDES)m.box(F.STONE,u+s*.7,-1.47,z+.045,.12,.12,.12,.012)
      m.slab(F.GAP,u,-1.424,z+.14,1.7,.006,.012)
    })
  }
  return m
}
// One bay of the porch: two posts, a rail with its bars, the frieze under the
// canopy. x is the middle of the bay, y=0 the floor, the wall lies at z=0.
export const fortPorch=fine=>{
  const m=new Model(fine),z=1.86
  for(const s of SIDES){
    const x=s*2.4
    if(!fine){m.slab(F.OWN,x,1.6,z,.16,3.2,.16).slab(F.OWN,s*1.7,.8,z,1.3,.07,.07);continue}
    // Turned posts on square feet, with a bracket to both sides.
    m.box(F.OWN,x,.4,z,.2,.8,.2,.015).box(F.OWN,x,3.02,z,.2,.36,.2,.015).box(F.STONE,x,.05,z,.32,.1,.32,.02)
    m.spin(F.OWN,[[.08,.8],[.095,.84],[.07,.92],[.085,1.2],[.075,2.4],[.07,2.6],[.095,2.7],[.09,2.78],[.08,2.84]],18,x,0,z)
    m.box(F.OWN,s*1.7,.98,z,1.3,.07,.09,.015).box(F.OWN,s*1.7,.2,z,1.3,.06,.06,.01)
    for(let i=0;i<9;i++)m.spin(F.OWN,[[.02,.22],[.032,.3],[.022,.42],[.034,.58],[.022,.74],[.03,.88],[.02,.96]],8,s*(1.13+i*.142),0,z)
    for(const e of SIDES)if(e!==s)m.add([[F.OWN,kit.plate([[0,0],[0,-.5],[.06,-.46],[.12,-.24],[.26,-.1],[.5,-.05],[.5,0]],{z0:-.025,z1:.025,bevel:.006,back:true})]],{at:[x+e*.08,2.84,z],yaw:e>0?0:Math.PI})
  }
  if(!fine)return m.slab(F.OWN,0,3.1,z,5.0,.16,.08)
  m.box(F.OWN,0,3.12,z,5.2,.12,.1,.012)
  // Boards of the floor and two steps down to the path.
  for(let i=0;i<9;i++)m.box(F.WOOD,0,.03,.3+i*.19,5.16,.05,.182,.005)
  m.box(F.STONE,0,-.02,2.16,2.1,.12,.34,.02)
  return m.add(kit.wallLamp({kind:'lantern',size:.34,at:[1.55,2.45,.16]})).box(F.BLACK,-1.62,1.5,.19,.5,.62,.03,.008).box(F.WHITE,-1.62,1.5,.207,.44,.56,.004,.001)
}
// ---- masts ----
// A stay of the radio mast ends here: a block of concrete with three turnbuckles.
export const fortAnchor=fine=>{
  const m=new Model(fine)
  m.box(F.CONCRETE,0,0,0,1.5,.7,1.5,fine?.05:0)
  if(!fine)return m
  m.box(F.STEEL,0,.42,0,.09,.3,.7,.01).box(F.STEEL,0,.36,0,.5,.03,.8,.008)
  for(const u of SIDES)for(const w of SIDES)m.add(kit.bolt({r:.022,at:[u*.19,.375,w*.32],out:[0,1,0]}))
  for(let i=0;i<3;i++){
    const z=(i-1)*.22,at=t=>[0,.46+t*.62,z-t*.5]
    m.bar(F.STEEL,at(0),at(.35),.022,8,true).bar(F.GALVANISED,at(.35),at(.7),.035,8,true).bar(F.STEEL,at(.7),at(1),.018,8,true)
  }
  return m.box(F.YELLOW,0,.36,.752,1.5,.02,.004,.001).add(letters('ANCHOR',.13,F.RED,{at:[0,.05,.753]}))
}
