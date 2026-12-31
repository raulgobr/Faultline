import {F,HALF,Mesh,Model,SIDES,TAU,facing,flatDisc,kit,letters,profiled,ribs,slab,sack,vertex} from './west-parts.mjs'

// The yards of Fort Calder: the fence, barriers, sandbags and all kinds of
// stores. Every model stands on y=0 around the origin of its prop.

// ---- the fence ----
export const PANEL=17.4
const ribbon=(m,a,b,w,f=F.OWN,side=[0,0,1])=>{
  // One flat wire that is seen from both sides, because the fence is drawn open.
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1,u=[(d[1]*side[2]-d[2]*side[1])/l*w,(d[2]*side[0]-d[0]*side[2])/l*w,(d[0]*side[1]-d[1]*side[0])/l*w]
  const mesh=new Mesh(),at=(p,k)=>vertex([p[0]+u[0]*k,p[1]+u[1]*k,p[2]+u[2]*k],side,k,0)
  mesh.quad(at(a,-1),at(a,1),at(b,1),at(b,-1))
  return m.put(f,mesh)
}
export const fortFence=fine=>{
  const m=new Model(fine),half=PANEL/2,low=.1,high=2.28
  for(let i=0;i<5;i++){
    const x=(i-2)*PANEL/5
    m.bar(F.GALVANISED,[x,0,0],[x,2.46,0],.042,fine?10:4)
    m.beam(F.GALVANISED,[x,2.42,0],[x,2.86,.38],.045,.03)
    m.near(()=>{
      m.spin(F.CONCRETE,[[.17,0],[.16,.05],[.05,.07]],12,x,0,0).spin(F.GALVANISED,[[.05,0],[.05,.05],[.02,.075],[0,.08]],10,x,2.42,0)
      for(const y of [.32,.9,1.5,2.1])m.spin(F.GALVANISED,[[.045,-.018],[.052,-.018],[.052,.018],[.045,.018]],10,x,y,0).add(kit.bolt({r:.009,at:[x,y,-.052],out:[0,0,-1],n:6,washer:false}))
      for(let k=0;k<3;k++)m.box(F.STEEL,x,2.56+k*.135,.11+k*.115,.06,.02,.02,.004)
    })
  }
  for(const y of [.12,high])m.bar(F.GALVANISED,[-half,y,0],[half,y,0],.024,fine?7:3)
  for(let k=0;k<3;k++)ribbon(m,[-half,2.565+k*.135,.12+k*.115],[half,2.565+k*.135,.12+k*.115],.006,F.GALVANISED)
  if(!fine)return m
  // Chain link: wires both ways, each a little in front of the other.
  const tall=high-low,pitch=.0727
  for(let i=Math.ceil(-(half+tall)/pitch);i*pitch<half;i++)for(const s of SIDES){
    // u runs along the wire: x=x0+y for one hand, mirrored for the other.
    const x0=i*pitch,from=Math.max(0,-half-x0),to=Math.min(tall,half-x0)
    if(to-from<.02)continue
    ribbon(m,[s*(x0+from),low+from,s*.004],[s*(x0+to),low+to,s*.004],.0032,F.GALVANISED)
  }
  // A coil of razor wire in the fork of the arms.
  const turns=62,n=9,r=.23,at=t=>{const a=t*TAU;return [(t/turns-.5)*PANEL,2.92+Math.sin(a)*r,.16+Math.cos(a)*r]}
  for(let i=0;i<turns*n;i++){
    const a=at(i/n),b=at((i+1)/n)
    ribbon(m,a,b,.0075,F.STEEL,[1,0,0])
    if(i%2)continue
    const out=[0,(a[1]-2.92)/r,(a[2]-.16)/r]
    ribbon(m,[a[0],a[1]-out[1]*.028,a[2]-out[2]*.028],[a[0],a[1]+out[1]*.032,a[2]+out[2]*.032],.009,F.STEEL,[1,0,0])
  }
  // Barbs on the three strands, and a warning plate on the middle field.
  for(let k=0;k<3;k++)for(let i=0;i<58;i++){
    const x=(i-28.5)*.3,y=2.565+k*.135,z=.12+k*.115
    ribbon(m,[x-.012,y-.03,z],[x+.012,y+.03,z],.004,F.STEEL);ribbon(m,[x+.012,y-.026,z+.01],[x-.012,y+.026,z-.01],.004,F.STEEL)
  }
  for(const s of SIDES){
    m.add([[F.YELLOW,kit.plate(kit.rect(.46,.32,.03),{z0:.012,z1:.018})]],{yaw:s>0?0:Math.PI,at:[-1.74,1.42,0]})
    m.add([[F.BLACK,kit.plate([[-.2,-.1],[-.02,-.1],[-.11,.07]],{z1:.021,z0:.018,holes:[[[-.165,-.08],[-.055,-.08],[-.11,.025]]]})],...letters('NO',.055,F.BLACK,{at:[.1,.04,.0195]}),...letters('ENTRY',.055,F.BLACK,{at:[.1,-.05,.0195]})],{yaw:s>0?0:Math.PI,at:[-1.74,1.42,0]})
  }
  return m
}
// The veil that stands for the mesh from further away.
export const fortVeil=fine=>fine?new Model(true):new Model(false).slab(F.OWN,0,1.19,0,PANEL,2.16,.02)

// ---- barriers ----
// The drop arm reaches to +x. Its red is the colour of the part.
export const fortArm=fine=>{
  const m=new Model(fine)
  m.box(F.OLIVE,0,.55,0,.4,1.1,.48,.03).box(F.DARK_STEEL,0,.04,0,.6,.06,.68,.01).box(F.DARK_STEEL,-.62,1.02,0,.46,.42,.3,.03)
  for(let i=0;i<8;i++)m.box(i%2?F.TINT:F.WHITE,.55+i*.68,1.02,0,.68,.15,.07,.004)
  m.bar(F.DARK_STEEL,[5.42,0,0],[5.42,.93,0],.035,fine?10:4)
  m.near(()=>{
    for(const s of SIDES){
      m.box(F.STEEL,.0,1.04,s*.25,.24,.3,.025,.008).add(kit.bolt({r:.03,at:[0,1.03,s*.262],out:[0,0,s]}))
      m.add(kit.louvre({w:.24,h:.2,at:[0,.36,s*.241],out:[0,0,s],finish:F.OLIVE,screws:false}))
      for(let i=0;i<5;i++)m.put(F.RED_LENS,facing(flatDisc(.042,10),s>0?0:2).moved(.9+i*1.05,1.02,s*.0365))
      m.bar(F.STEEL,[5.42,.93,s*.05],[5.42,1.12,s*.05],.012,6)
    }
    m.box(F.BLACK,.21,.7,0,.02,.3,.3,.006).box(F.YELLOW,.216,.77,.06,.02,.08,.08,.01).spin(F.RED,[[.03,0],[.03,.02],[0,.025]],10,.225,.6,.0)
    m.add(kit.beacon({r:.05,h:.1,finish:F.AMBER_LENS,at:[0,1.18,0]})).bar(F.STEEL,[-.1,1.02,0],[.3,1.02,0],.05,10,true)
    m.box(F.STEEL,2.95,.97,0,5.4,.012,.02,.002)
    // The rod that hangs under the arm in thin links.
    for(let i=0;i<14;i++)m.bar(F.ALUMINIUM,[.75+i*.34,.94,0],[.75+i*.34,.55,0],.006,5)
    m.bar(F.ALUMINIUM,[.75,.55,0],[.75+13*.34,.55,0],.008,5).spin(F.DARK_STEEL,[[.07,0],[.07,.02],[.035,.03]],10,5.42,0,0)
    for(const [u,v] of [[-.24,-.28],[.24,-.28],[-.24,.28],[.24,.28]])m.add(kit.bolt({r:.016,at:[u,.07,v],out:[0,1,0]}))
  })
  return m
}
// Three metres of concrete along z, scaled to other lengths by the fort.
export const fortBlock=fine=>{
  const m=new Model(fine),l=1.5,line=[[-.31,0],[-.31,.1],[-.2,.31],[-.13,.82],[-.1,.86],[.1,.86],[.13,.82],[.2,.31],[.31,.1],[.31,0]]
  m.add([[F.OWN,kit.plate(line,{z0:-l,z1:l,bevel:fine?.018:0,back:true,crease:.3})]])
  if(!fine)return m.slab(F.YELLOW,0,.64,0,.33,.14,2.8)
  for(const s of SIDES){
    for(const z of [-.75,.75])m.put(F.GAP,facing(kit.plate(kit.rect(.4,.09),{z1:.004}),s>0?1:3).moved(s*.307,.05,z)).tube(F.RUSTY,kit.bend([[s*.05,.83,z-.09],[s*.05,.94,z-.09],[s*.05,.94,z+.09],[s*.05,.83,z+.09]],.05,3),.011,6)
    // The yellow band is painted on by hand, stencilled numbers beside it.
    for(let i=0;i<9;i++)m.add([[i%2?F.BLACK:F.YELLOW,kit.plate([[-.13,-.075],[.13,-.075],[.2,.075],[-.06,.075]],{z1:.004})]],{at:[s*.166,.62,(i-4)*.26],yaw:s*HALF,pitch:-.13})
    m.add(letters('FC '+(s>0?17:18),.13,F.OLIVE,{at:[0,0,.004]}),{at:[s*.256,.2,.95],yaw:s*HALF,pitch:-.52})
    m.box(F.STEEL,0,.45,s*(l+.005),.1,.5,.02,.004).tube(F.STEEL,[[0,.62,s*l],[0,.62,s*(l+.07)],[0,.54,s*(l+.07)]],.014,6)
  }
  return m
}

// ---- sandbags ----
// Four courses along a bow of 2.8 radians with a radius of 2.4 m, open to -z.
export const fortSacks=fine=>{
  const m=new Model(fine),R=2.4,turn=2.8,n=12
  for(let row=0;row<4;row++)for(let i=0;i<n-row%2;i++){
    const a=((i+.5+row%2*.5)/n-.5)*turn,k=(row*7+i*5)%6-2.5,r=R+k*.02,f=[F.OWN,F.SAND,F.OWN,F.CANVAS][(row*3+i*5)%4]
    const one=fine?sack(0,0,0,.6,.235,.46-row*.03,10,4):slab(0,0,0,.57,.19,.42)
    m.add([[f,one]],{yaw:a+k*.06,roll:k*.012,at:[Math.sin(a)*r,.105+row*.185,Math.cos(a)*r-R]})
    if(!fine)continue
    // The sewn end with its string, and the seam along the side.
    const piece=[[F.ROPE,kit.tubeMesh([[-.27,0,.03],[-.12,.004,.212],[.12,.004,.212],[.27,0,.03]],.0045,{n:4})],[f,slab(.3,.0,0,.05,.05,.16)],[F.ROPE,kit.tubeMesh([[.285,.03,-.08],[.29,-.03,0],[.285,.03,.08]],.005,{n:4})]]
    m.add(piece,{yaw:a+k*.06,at:[Math.sin(a)*r,.105+row*.185,Math.cos(a)*r-R]})
  }
  return m
}

// ---- stores ----
// A chest for ammunition: 1.08 by 0.7 by 1.5 m on its two runners.
export const fortCrate=fine=>{
  const m=new Model(fine),w=1.08,h=.7,l=1.5
  if(!fine){
    m.slab(F.OWN,0,.43,0,w,h,l)
    for(const s of SIDES)m.slab(F.DARK_STEEL,s*.36,.43,0,.09,h+.03,l+.03).slab(F.WOOD,s*.36,.04,0,.12,.08,l-.1)
    return m
  }
  // Boards with gaps between them, and battens around it.
  for(const s of SIDES){
    for(let i=0;i<4;i++){
      m.box(F.OWN,s*(w/2-.012),.165+i*.176,0,.024,.168,l,.004).box(F.OWN,0,.165+i*.176,s*(l/2-.012),w-.05,.168,.024,.004)
    }
    for(const u of SIDES)m.box(F.OWN,u*.36,.43,s*(l/2+.012),.1,h,.026,.004).box(F.OWN,s*(w/2+.012),.43,u*.5,.026,h,.1,.004)
    m.box(F.WOOD,s*.36,.04,0,.12,.08,l-.1,.006)
    // Rope handles, hinges and latches.
    m.tube(F.ROPE,kit.sag([-.16,.56,s*(l/2+.03)],[.16,.56,s*(l/2+.03)],.12,8),.013,6)
    for(const u of SIDES)m.spin(F.STEEL,[[.02,0],[.02,.012],[0,.014]],8,u*.16,.56,s*(l/2+.02)).bolts([[u*.36,.2,s*(l/2+.026)],[u*.36,.66,s*(l/2+.026)]],[0,0,s],.009)
    m.add(kit.latch({w:.06,h:.15,at:[w/2+.004,.7,s*.32],out:[1,0,0]}))
    m.box(F.STEEL,-w/2-.006,.74,s*.42,.012,.13,.09,.004)
    m.add(letters('CAL FC-'+(s>0?204:205),.085,F.YELLOW,{at:[0,0,.002]}),{at:[s*(w/2+.001),.5,0],yaw:s*HALF})
    m.add(letters('48 KG',.06,F.YELLOW,{at:[0,0,.002]}),{at:[s*(w/2+.001),.33,-s*.24],yaw:s*HALF})
  }
  m.slab(F.GAP,0,.43,0,w-.05,h-.04,l-.05)
  for(let i=0;i<6;i++)m.box(F.OWN,(i-2.5)*.182,.79,0,.176,.024,l+.02,.004)
  for(const s of SIDES)m.box(F.OWN,0,.812,s*.5,w,.02,.1,.004)
  return m
}
export const fortDrum=fine=>{
  const m=new Model(fine),r=.285
  m.put(F.OWN,kit.spin(fine?[[0,.02],[r-.02,.02],[r-.012,0],[r+.004,0],[r+.004,.022],[r-.006,.03],[r-.006,.27],[r+.012,.29],[r-.006,.31],[r-.006,.56],[r+.012,.58],[r-.006,.6],[r-.006,.845],[r+.004,.852],[r+.004,.875],[r-.012,.875],[r-.02,.852],[0,.852]]:
    [[r,0],[r,.875],[0,.875]],fine?28:12))
  if(!fine)return m.spin(F.DARK_STEEL,[[r+.01,.28],[r+.01,.31]],12).spin(F.DARK_STEEL,[[r+.01,.57],[r+.01,.6]],12)
  m.spin(F.STEEL,[[.036,.852],[.036,.868],[.022,.872],[0,.872]],8,.17,0,.08).spin(F.STEEL,[[.02,.852],[.02,.866],[0,.868]],8,-.19,0,-.06)
  return m.add(letters('DIESEL',.075,F.YELLOW,{at:[0,.44,r-.002]})).box(F.WHITE,.0,.72,r-.004,.15,.09,.006,.002).slab(F.RED,-.04,.72,r+.0005,.05,.05,.003)
}
// Two rows of jerrycans on a pallet.
// A can for twenty litres with the pressed cross on its flanks, three handles
// and a spout. Ten of them stand together, so each one stays simple.
const can=f=>{
  const m=new Model(true)
  m.put(f,kit.box(.34,.42,.155,[0,.215,0],.022))
  for(const s of SIDES)for(const [a,b] of [[-1,1],[1,1]])m.beam(f,[a*-.11,.09,s*.079],[a*.11,.34*b,s*.079],.03,.012,[0,0,s])
  for(const z of [-.045,0,.045])m.tube(f,[[-.13,.42,z],[-.11,.47,z],[.05,.47,z],[.07,.42,z]],.011,5)
  return m.bar(F.DARK_STEEL,[.12,.41,0],[.145,.47,0],.03,10,true).box(F.STEEL,.145,.475,0,.05,.014,.07,.004).slab(F.WHITE,-.02,.2,.0785,.12,.05,.002)
}
export const fortCans=fine=>{
  const m=new Model(fine)
  for(let i=0;i<11;i++)m.box(F.WOOD,(i-5)*.19,.125,0,.15,.024,1,.004)
  for(const z of [-.42,0,.42])m.box(F.WOOD,0,.055,z,2.08,.11,.09,.006)
  for(let i=0;i<10;i++){
    const x=(i%5-2)*.4,z=i<5?-.24:.24,f=i%4===1?F.SAND:F.OWN,yaw=(i%3-1)*.05
    if(!fine){m.add([[f,slab(0,.235,0,.34,.45,.16)],[F.DARK_STEEL,slab(0,.5,0,.2,.05,.05)]],{at:[x,.14,z],yaw});continue}
    m.add(can(f).parts,{at:[x,.138,z],yaw})
  }
  return m
}
// A twenty-foot box along z with its doors at +z, the origin under its middle.
const BOX={w:2.44,h:2.59,l:6.06}
export const fortBox=fine=>{
  const m=new Model(fine),{w,h,l}=BOX,x=w/2,z=l/2,y=h/2
  if(!fine){
    m.slab(F.OWN,0,y,0,w-.1,h-.06,l-.1)
    for(const i of SIDES)for(const k of SIDES)m.slab(F.OWN,i*(x-.07),y,k*(z-.07),.14,h,.14)
    for(const i of SIDES)for(const v of [.08,h-.06])m.slab(F.OWN,i*(x-.05),v,0,.1,.14,l).slab(F.OWN,0,v,i*(z-.05),w,.14,.1)
    return m
  }
  for(const i of SIDES)for(const k of SIDES){
    m.box(F.OWN,i*(x-.075),y,k*(z-.075),.15,h-.22,.15,.012)
    for(const v of [.061,h-.061]){
      m.box(F.OWN,i*(x-.079),v,k*(z-.087),.166,.122,.18,.008)
      m.put(F.GAP,facing(flatDisc(.05,8,.62),i>0?1:3).moved(i*(x+.0045),v,k*(z-.087)),facing(flatDisc(.05,8,.62),k>0?0:2).moved(i*(x-.079),v,k*(z+.0035)))
    }
  }
  for(const i of SIDES){
    m.box(F.OWN,i*(x-.032),h-.034,0,.064,.064,l-.34,.008).box(F.OWN,i*(x-.03),.085,0,.05,.16,l-.34,.008)
    m.put(F.OWN,facing(profiled(ribs(-z+.15,z-.15,.28,.036),.16,h-.06).moved(0,0,x-.006),i>0?1:3))
    m.slab(F.GAP,i*(x-.004),.085,.72,.012,.1,.3).slab(F.GAP,i*(x-.004),.085,-.72,.012,.1,.3)
    m.add(kit.place(letters('FCDU 40'+(i>0?1:7)+'52 6',.1,F.WHITE,{at:[-i*1.95,h-.26,x+.001]}),{yaw:i*HALF}))
    m.box(F.OWN,i*(x+.004),h-.32,-1.2,.05,.13,.3,.01)
  }
  m.put(F.OWN,facing(profiled(ribs(-x+.1,x-.1,.42,.02),-z+.06,z-.06).moved(0,0,h-.008),'up'),facing(profiled(ribs(-x+.14,x-.14,.28,.036),.12,h-.1).moved(0,0,z-.02),2))
  m.slab(F.OWN,0,h-.05,-z+.03,w-.3,.1,.06).slab(F.OWN,0,.06,-z+.03,w-.3,.12,.06).slab(F.DARK_STEEL,0,.12,0,w-.1,.03,l-.3)
  // Two leaves, four bars, handles and the data plate.
  m.slab(F.OWN,0,h-.07,z-.03,w-.3,.12,.06).slab(F.OWN,0,.08,z-.03,w-.3,.16,.06)
  for(const s of SIDES){
    m.put(F.OWN,facing(profiled(ribs(-1.06,1.06,.424,.028),-.525,.525).turned(2,HALF).moved(s*.57,y+.02,z-.012),0))
    for(const e of SIDES)m.slab(F.RUBBER,s*.57+e*.545,y+.02,z-.012,.026,2.2,.03).slab(F.RUBBER,s*.57,y+.02+e*1.09,z-.012,1.1,.026,.03)
    for(const u of [.3,.86]){
      m.bar(F.GALVANISED,[s*u,.1,z+.03],[s*u,h-.1,z+.03],.017,8)
      for(const v of [-1.02,-.5,.12,.62,1.02])m.box(F.STEEL,s*u,y+v,z+.02,.085,.05,.045,.006)
      for(const e of SIDES)m.box(F.STEEL,s*u+.02,y+e*1.2,z+.03,.1,.05,.05,.01)
      const hand=s*(u<.5?1:-1)
      m.box(F.GALVANISED,s*u+hand*.17,y-.34,z+.05,.36,.032,.012,.004).box(F.STEEL,s*u+hand*.33,y-.34,z+.03,.05,.1,.04,.006)
    }
    for(const v of [-.92,-.32,.3,.94])m.bar(F.STEEL,[s*1.115,y+v-.07,z+.022],[s*1.115,y+v+.07,z+.022],.019,7,true).box(F.STEEL,s*1.04,y+v,z+.012,.13,.075,.014,.004)
  }
  m.add(kit.padlock({at:[.24,y-.3,z+.07]})).slab(F.ALUMINIUM,-.58,y-.62,z+.002,.2,.15,.008)
  return m.add(letters('FCDU 40152 6',.085,F.WHITE,{at:[.58,y+.92,z+.004]})).add(letters('MAX GROSS 24 000 KG',.044,F.WHITE,{at:[.58,y+.4,z+.004]}))
}
// The set that keeps the signals on the air: a sound-proofed hood on a skid.
export const fortGenerator=fine=>{
  const m=new Model(fine)
  for(const s of SIDES)m.box(F.DARK_STEEL,s*.62,.13,0,.16,.24,3.2,.01)
  m.box(F.DARK_STEEL,0,.2,0,1.3,.1,3.1,.01).box(F.OWN,0,1,0,1.44,1.5,3.1,.05).box(F.OWN,0,1.78,0,1.52,.08,3.2,.03)
  if(!fine)return m.slab(F.BLACK,0,1.05,.6,1.47,.8,1.2).drum(F.DARK_STEEL,.4,2.15,-1,.07,.7)
  for(const s of SIDES){
    // Doors with hinges and handles, louvres, a panel with gauges behind glass.
    for(const [z,w] of [[-.98,.86],[-.05,.86],[.95,.98]]){
      m.box(F.OWN,s*.727,1.02,z,.02,1.32,w-.04,.006).add(kit.louvre({w:w-.22,h:.62,at:[s*.738,1.22,z],out:[s,0,0],finish:F.OWN,screws:false}))
      m.box(F.BLACK,s*.742,.68,z+w*.36,.02,.12,.05,.008)
      for(const y of [.5,1.02,1.55])m.bar(F.STEEL,[s*.74,y-.04,z-w/2+.02],[s*.74,y+.04,z-w/2+.02],.012,6,true)
    }
    m.tube(F.DARK_STEEL,kit.bend([[s*.5,1.82,-.5],[s*.5,1.96,-.5],[s*.5,1.96,-.2],[s*.5,1.82,-.2]],.04,3),.016,7)
  }
  m.box(F.DARK_STEEL,0,1.15,1.56,1.1,.8,.03,.01).box(F.BLACK,-.2,1.28,1.585,.5,.36,.02,.006).box(F.SCREEN,-.3,1.33,1.6,.2,.1,.01,.003)
  for(let i=0;i<3;i++)m.put(F.WHITE,flatDisc(.045,14).moved(.12+i*.13,1.32,1.578))
  m.box(F.RED,.28,1.02,1.59,.09,.09,.04,.01).box(F.YELLOW,.28,1.02,1.575,.14,.14,.01,.002)
  m.spin(F.DARK_STEEL,[[.075,1.8],[.075,2.42],[.09,2.44],[.09,2.5]],18,.4,0,-1).add(kit.fan({r:.36,at:[-.2,1.825,.8],out:[0,1,0],finish:F.DARK_STEEL}))
  m.tube(F.RUBBER,kit.curve([[.2,.8,1.6],[.3,.4,1.75],[.7,.05,1.9],[1.2,.03,1.7]],6),.03,7).tube(F.RUBBER,kit.curve([[.05,.8,1.6],[.0,.36,1.8],[.3,.04,2.1],[1.1,.03,1.9]],6),.03,7)
  return m.add(letters('SET 2',.16,F.YELLOW,{at:[-.02,1.68,1.553]})).add(letters('400 V',.09,F.YELLOW,{at:[-.42,.66,1.578]}))
}
