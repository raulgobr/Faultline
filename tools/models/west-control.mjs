import {F,HALF,Model,SIDES,TAU,kit,letters,slab} from './west-parts.mjs'

// Flight control of Fort Calder and the deck under its search radar. Frames as in
// fort-steel.js: y=0 is the yard, z the side of the entrance.

// The house of two storeys, 6.4 m square, with the gallery around its roof.
export const fortControlHouse=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,3,0,6.4,6,6.4,.03).box(F.STONE,0,6.1,0,8.6,.24,8.6,.03)
  for(let k=0;k<4;k++){
    const side=new Model(fine)
    side.slab(F.WINDOW,1.2,4.3,3.21,2.1,1.0,.03).slab(F.OLIVE,0,2.7,3.215,6.44,.3,.04).tube(F.YELLOW,[[-4.2,7.2,4.2],[4.2,7.2,4.2]],.026,fine?8:3).tube(F.YELLOW,[[-4.2,6.75,4.2],[4.2,6.75,4.2]],.018,fine?6:3)
    for(let i=0;i<(fine?6:3);i++)side.bar(F.YELLOW,[-4.2+i*(fine?1.4:2.8),6.2,4.2],[-4.2+i*(fine?1.4:2.8),7.2,4.2],.022,fine?7:3)
    side.near(()=>{
      // Windows in frames with a sill, joints of the boards, brackets under the gallery.
      side.put(F.WHITE,kit.border(kit.rect(2.3,1.2),kit.rect(2.1,1),{z1:.08,bevel:.01}).moved(1.2,4.3,3.2))
      for(const u of [-.35,.35])side.box(F.WHITE,1.2+u,4.3,3.25,.05,1,.05,.006)
      side.box(F.STONE,1.2,3.68,3.29,2.5,.09,.24,.015).box(F.YELLOW,0,6.32,4.28,8.5,.16,.012,.003)
      for(let i=1;i<23;i++)if(Math.abs(i*.26-2.7)>.2)side.slab(F.CONCRETE,i>13&&i<19?-1.6:0,i*.26,3.204,i>13&&i<19?3.1:6.3,.01,.01)
      for(let i=0;i<6;i++)side.add([[F.STONE,kit.plate([[0,0],[0,-.5],[.95,0]],{z0:-.07,z1:.07,bevel:.01,back:true})]],{at:[-2.6+i*1.04,5.98,3.2],yaw:-HALF})
      if(k)side.add(kit.wallLamp({kind:'bulkhead',size:.2,at:[-1.9,5.1,3.2]}))
      if(k===2)side.add(kit.ladder({h:7.1,w:.46,step:.3,stand:.18,cage:true,at:[-2.6,0,3.2],finish:F.YELLOW}))
      if(k===1)side.box(F.WHITE,-1.7,2.0,3.42,.95,.75,.4,.03).add(kit.fan({r:.28,at:[-1.75,2.0,3.63],n:20}))
      if(k===3)side.tube(F.GALVANISED,kit.bend([[-2.9,5.9,3.35],[-2.9,.2,3.3],[-2.9,.08,3.5]],.08,3),.05,10).box(F.GREY,1.6,1.5,3.3,.8,1.1,.22,.02)
    })
    m.add(side.parts,{yaw:k*HALF})
  }
  m.box(F.DARK_STEEL,-1.6,1.15,3.22,1.2,2.3,.1,.015)
  return m.near(()=>{
    m.box(F.OLIVE,-1.6,1.12,3.28,1.04,2.18,.04,.01).slab(F.WINDOW,-1.6,1.7,3.302,.5,.6,.01).add(kit.grabHandle({w:.26,at:[-1.22,1.1,3.3],roll:HALF})).box(F.STONE,-1.6,.07,3.8,1.7,.14,1.1,.02)
    m.box(F.DARK_STEEL,-1.6,2.55,3.7,1.7,.06,1.05,.01).add(kit.wallLamp({kind:'bulkhead',size:.2,at:[-1.6,2.42,3.2]})).box(F.WHITE,.35,1.55,3.215,1.4,.5,.03,.006).add(letters('FLIGHT CONTROL',.115,F.OLIVE,{at:[.35,1.55,3.232]}))
  })
}
// The glazed cab, 5.6 m square. Its glass leans outwards against the glare.
export const fortControlCab=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,6.75,0,5.6,1.1,5.6,.04)
  for(let k=0;k<4;k++){
    const side=new Model(fine)
    side.add([[F.WINDOW,slab(0,0,0,5.3,1.82,.03)]],{at:[0,8.2,2.68],pitch:.07})
    for(const u of [-2.7,-1.35,0,1.35])side.add([[F.WHITE,slab(0,0,0,.1,1.86,.12)]],{at:[u,8.2,2.7],pitch:.07})
    side.near(()=>{
      side.box(F.WHITE,0,7.32,2.68,5.6,.1,.2,.015).box(F.WHITE,0,9.08,2.76,5.7,.09,.16,.015).slab(F.RUBBER,0,7.38,2.66,5.4,.03,.06)
      side.put(F.OWN,kit.border(kit.rect(5.3,.8,.03),kit.rect(5.14,.64,.02),{z1:.012}).moved(0,6.8,2.8))
      side.tube(F.BLACK,[[.7,7.4,2.76],[.95,8.1,2.82]],.011,5).bar(F.RUBBER,[.68,7.75,2.8],[1.2,8.5,2.86],.012,5)
      // Consoles behind the glass with lit screens.
      side.box(F.GREY,0,7.42,2.15,4.2,.14,.7,.02)
      for(let i=0;i<4;i++)side.box(F.BLACK,(i-1.5)*.95,7.66,2.28,.62,.4,.05,.012).add([[F.SCREEN,slab(0,0,0,.56,.34,.006)]],{at:[(i-1.5)*.95,7.66,2.25],yaw:Math.PI})
    })
    m.add(side.parts,{yaw:k*HALF})
  }
  return m
}
export const fortControlRoof=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,9.25,0,6.6,.34,6.6,.04).bar(F.GALVANISED,[1.7,9.4,-1.7],[1.7,11.9,-1.7],.055,fine?12:5).bar(F.GALVANISED,[-1.5,9.4,1],[-1.5,10.2,1],.09,fine?14:6)
  return m.near(()=>{
    for(let k=0;k<4;k++)m.add([[F.WHITE,slab(0,9.25,3.305,6.5,.1,.012)],[F.GALVANISED,slab(0,9.44,3.2,6.6,.05,.1)]],{yaw:k*HALF})
    m.box(F.WHITE,1.2,9.72,1.3,1.5,.6,1.1,.04).add(kit.fan({r:.36,at:[1.2,10.03,1.3],out:[0,1,0]})).box(F.DARK_STEEL,-.6,9.46,-1.4,.9,.1,.9,.02).add(kit.beacon({r:.1,h:.2,at:[-2.7,9.42,-2.7]}))
    for(const [x,z,h] of [[-2.4,2.4,2.8],[-1.9,2.7,2.2],[2.7,2.7,3.2],[2.8,-.4,1.8]])m.bar(F.BLACK,[x,9.4,z],[x+.05,9.4+h,z],.012,6).spin(F.WHITE,[[.05,0],[.05,.2],[.02,.26]],10,x,9.42,z)
    for(let i=0;i<3;i++)m.bar(F.STEEL,[1.7,10.4+i*.5,-1.7],[2.4-i*.15,10.4+i*.5,-1.7],.018,6).bar(F.WHITE,[2.4-i*.15,10.1+i*.5,-1.7],[2.4-i*.15,10.9+i*.5,-1.7],.03,8,true)
    for(const [x,z] of [[1,-1],[-1,-1],[0,1.3]])m.bar(F.STEEL,[1.7,11,-1.7],[1.7+x*1.1,9.42,-1.7+z*1.1],.006,4)
  })
}
// The deck under the radar at y=0: grating, hut and rails, 5.2 m square.
export const fortRadarDeck=fine=>{
  const m=new Model(fine)
  m.box(F.DARK_STEEL,0,0,0,5.2,.3,5.2,.02).box(F.OWN,1.3,.9,-1.2,1.7,1.7,1.9,.04)
  for(let k=0;k<4;k++){
    const side=new Model(fine)
    side.tube(F.YELLOW,[[-2.55,1.17,2.55],[2.55,1.17,2.55]],.026,fine?8:3).tube(F.YELLOW,[[-2.55,.72,2.55],[2.55,.72,2.55]],.018,fine?6:3)
    for(const u of fine?[-2.55,-1.28,0,1.28]:[-2.55,0])side.bar(F.YELLOW,[u,.15,2.55],[u,1.17,2.55],.022,fine?7:3)
    side.near(()=>side.box(F.YELLOW,0,.23,2.56,5.1,.14,.01,.002).beam(F.DARK_STEEL,[-1.2,-.14,1.2],[-2.3,-.14,2.3],.1,.14))
    m.add(side.parts,{yaw:k*HALF})
  }
  return m.near(()=>{
    for(let i=0;i<20;i++)m.slab(F.GAP,(i-9.5)*.26,.152,0,.16,.003,5)
    m.box(F.OLIVE,.44,.85,-1.2,.03,1.4,.8,.01).add(kit.louvre({w:1.1,h:.7,at:[1.3,1.0,-2.15],out:[0,0,-1],finish:F.GALVANISED})).add(kit.wallLamp({kind:'bulkhead',size:.18,at:[.45,1.6,-.5],out:[-1,0,0]}))
    m.add(kit.fan({r:.3,at:[1.3,1.76,-1.2],out:[0,1,0]})).tube(F.RUBBER,kit.curve([[.45,.5,-1.9],[-.2,.25,-1.6],[-.3,.3,-.4],[-.05,.6,-.1]],6),.04,7).tube(F.RUBBER,kit.curve([[.45,.6,-1.8],[-.1,.35,-1.3],[-.35,.35,-.2],[-.05,.8,.1]],6),.03,7)
  })
}
