import {F,HALF,Mesh,Model,SIDES,TAU,facing,flatDisc,kit,letters,sheet,slab,steps,vertex} from './west-parts.mjs'

// The camp of Fort Calder: nets, tents, flags, lamps, signs, the old field gun
// and the obstacle course. Every model stands on y=0 around its own origin.

// ---- camouflage ----
// The same cloth as the plain net of fort-shapes.js, cut into leaves.
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
function lie(x,z){
  const lift=.16*Math.sin(x*2.3+1)*Math.cos(z*1.9)+.1*Math.sin(x*4.1-z*3.3),r=Math.max(Math.abs(x),Math.abs(z))/4.5
  return [x*(1-.05*Math.cos(z*2.2)**2),3.62-2.35*smooth(.62,1.02,r)+.2*Math.cos(x*1.4)*Math.cos(z*1.4)+lift*(1.1-r*.6),z*(1-.05*Math.cos(x*2.2)**2)]
}
// `seed` in 0..1 for the leaf number i, always the same one.
const dice=(i,k=1)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v)}
export const fortNet=fine=>{
  const m=new Model(fine)
  if(!fine){
    // Broad patches in three colours, sewn together along ragged edges.
    const n=14,at=(i,k)=>{
      const x=(i/n-.5)*9+(dice(i*31+k,3)-.5)*.34*(i%n?1:0),z=(k/n-.5)*9+(dice(i*17+k,5)-.5)*.34*(k%n?1:0)
      return vertex(lie(x,z),[0,1,0],x,z)
    }
    for(let i=0;i<n;i++)for(let k=0;k<n;k++){
      if(dice(i*53+k,9)<.07)continue
      const mesh=new Mesh()
      mesh.quad(at(i,k),at(i,k+1),at(i+1,k+1),at(i+1,k))
      m.put([F.OWN,F.OLIVE,F.SAND,F.OWN][Math.floor(dice(i*7+k*13)*4)],mesh)
    }
    return m
  }
  // Cords every thirty centimetres and some 1400 strips of cloth on them.
  const cord=(a,b,w)=>{
    // Its two edges lie in the net as well, or it would vanish where that hangs down.
    const mesh=new Mesh(),d=[b[1]-a[1],a[0]-b[0]],l=Math.hypot(...d)||1,u=d.map(v=>v/l*w),p=(q,s)=>vertex(lie(q[0]+u[0]*s,q[1]+u[1]*s),[0,1,0],s,0)
    mesh.quad(p(a,-1),p(a,1),p(b,1),p(b,-1))
    return mesh
  }
  const n=30,seg=15
  for(let i=0;i<=n;i++)for(let k=0;k<seg;k++){
    const u=(i/n-.5)*9,a=(k/seg-.5)*9,b=((k+1)/seg-.5)*9
    m.put(F.ROPE,cord([u,a],[u,b],i%n?.007:.016),cord([a,u],[b,u],i%n?.007:.016))
  }
  for(let i=0;i<1400;i++){
    const x=(dice(i)-.5)*8.9,z=(dice(i,2)-.5)*8.9,[px,py,pz]=lie(x,z),turn=dice(i,3)*TAU,l=.2+dice(i,4)*.2,w=.08+dice(i,5)*.08,mesh=new Mesh()
    const c=Math.cos(turn),s=Math.sin(turn),drop=.02+dice(i,6)*.13,curl=(dice(i,7)-.5)*.12
    const at=(u,v,y)=>vertex([px+c*u-s*v,py+y,pz+s*u+c*v],[s*.3,.9,c*.3],u*3,v*3)
    // A leaf of cloth with two notches, drooping at both ends.
    mesh.quad(at(-l,-w*.5,-drop),at(-l*.8,w,-drop+curl),at(0,w*.7,.02),at(0,-w,.0))
    mesh.quad(at(0,-w,0),at(0,w*.7,.02),at(l*.9,w,-drop-curl),at(l,-w*.6,-drop))
    m.put([F.OLIVE,F.OWN,F.SAND,F.OWN,F.OLIVE,F.OWN,F.CANVAS][i%7],mesh)
  }
  return m
}
// What holds it up: four poles with spreaders, ropes and pegs.
export const fortNetPoles=fine=>{
  const m=new Model(fine)
  for(const u of SIDES)for(const w of SIDES){
    m.bar(F.WOOD,[u*2.9,0,w*2.9],[u*2.9,3.5,w*2.9],.045,fine?9:4)
    m.near(()=>{
      m.spin(F.BLACK,[[.3,0],[.26,.025],[.04,.05]],14,u*2.9,3.5,w*2.9).spin(F.STEEL,[[.12,0],[.12,.012],[.05,.02]],10,u*2.9,0,w*2.9)
      for(const y of [1.2,1.75,2.3])m.spin(F.ALUMINIUM,[[.05,-.02],[.053,0],[.05,.02]],9,u*2.9,y,w*2.9)
    })
    for(const [a,b] of [[1,0],[0,1],[1,1]]){
      const from=lie(u*(a?4.4:2.2),w*(b?4.4:2.2)),foot=[u*(a?5.3:2.4),.02,w*(b?5.3:2.4)]
      m.bar(F.ROPE,from,foot,fine?.01:.012,fine?5:3)
      m.near(()=>m.bar(F.STEEL,[foot[0]*.995,.16,foot[2]*.995],[foot[0]*1.012,-.04,foot[2]*1.012],.011,6,true).box(F.OLIVE,from[0]+(foot[0]-from[0])*.55,from[1]+(foot[1]-from[1])*.55,from[2]+(foot[2]-from[2])*.55,.02,.07,.045,.004))
    }
  }
  return m
}
// ---- tent ----
// Canvas over a frame, 4.9 by 7.8 m, its door at +z. Cloth sags between its poles.
export const fortTent=fine=>{
  const m=new Model(fine),w=2.45,l=3.9,eave=1.5,top=3,nz=fine?24:6
  const sagging=(z,k=1)=>-.055*k*Math.abs(Math.sin((z+l)/(2*l)*Math.PI*3))
  for(const s of SIDES){
    const roof=sheet(steps(-l-.2,l+.2,nz),steps(0,1,fine?8:1),(z,t)=>[s*(2.75*(1-t)),1.5+(top-1.5)*t+sagging(z,1)*Math.sin(Math.min(1,t*1.1+.1)*Math.PI*.9)+(t===0?sagging(z,.5):0),z],{up:true})
    m.put(F.OWN,roof,roof.reversed().moved(0,-.012,0))
    m.put(F.OWN,facing(sheet(steps(-l,l,nz),steps(0,eave,fine?4:1),(z,y)=>[z,y,w+(fine?.028*Math.sin(z*5.1+y)*Math.sin(y/eave*Math.PI):0)]),s>0?1:3))
    if(!fine)continue
    // Valance, windows of gauze with rolled flaps, mud flap, seams, ropes and pegs.
    m.put(F.OWN,facing(sheet(steps(-l-.2,l+.2,60),[0,1],(z,t)=>[z,1.5+sagging(z,.5)-.16*t-.025*Math.abs(Math.sin(z*4))*t,2.752]),s>0?1:3))
    for(const z of [-2.4,0,2.4]){
      m.slab(F.GAP,s*(w+.012),.96,z,.02,.42,.8).tube(F.OWN,[[s*(w+.045),1.21,z-.44],[s*(w+.045),1.21,z+.44]],.045,8)
      for(const e of [-.25,.25])m.slab(F.ROPE,s*(w+.05),1.21,z+e,.1,.1,.02)
      for(let i=0;i<9;i++)m.slab(F.OLIVE,s*(w+.0235),.96,z+(i-4)*.09,.003,.42,.012)
    }
    m.slab(F.SAND,s*(w+.06),.02,0,.24,.03,2*l)
    for(let i=0;i<5;i++){
      const z=(i-2)*1.86,a=[s*2.75,1.5+sagging(z,.5),z],b=[s*3.75,.02,z*1.03]
      m.bar(F.ROPE,a,b,.009,5).bar(F.WOOD,[b[0]-s*.03,.2,b[2]],[b[0]+s*.03,-.05,b[2]],.018,6,true)
      m.box(F.WOOD,a[0]+(b[0]-a[0])*.6,a[1]+(b[1]-a[1])*.6,b[2],.02,.09,.035,.004)
      m.tube(F.ROPE,kit.arc(.02,0,TAU,8).slice(0,-1).map(([u,v])=>[s*2.74+u,1.5+sagging(z,.5)+v,z]),.004,4,{closed:true})
      m.slab(F.OLIVE,s*1.37,2.262+sagging(z,1),z,.02,.006,.02)
    }
  }
  for(const k of SIDES){
    // The ends: canvas with the doorway in the middle.
    const end=sheet(steps(-1,1,fine?20:4),steps(0,1,fine?6:1),(u,t)=>{const x=u*w,y=1.44+(1-Math.abs(u))*1.5;return [x,y*t,l+(fine?.03*Math.sin(x*6)*Math.sin(t*Math.PI):0)]})
    m.put(F.OWN,facing(end,k>0?0:2))
  }
  m.slab(F.GAP,0,1.02,l+.035,1.5,2.04,.02).bar(F.OWN,[0,top+.02,-l-.22],[0,top+.02,l+.22],.045,fine?9:4)
  m.near(()=>{
    for(const s of SIDES){
      // Both halves of the door, tied back in folds.
      const fold=sheet(steps(0,1,16),steps(0,2.05,6),(u,y)=>[s*(1.24-u*(.62+.16*Math.cos((y-1.05)*2.4))),y,l+.075+.045*Math.sin(u*19+y*.8)])
      m.put(F.OWN,s>0?fold.reversed():fold,s>0?fold.moved(0,0,-.01):fold.reversed().moved(0,0,-.01)).slab(F.ROPE,s*.98,1.12,l+.1,.36,.045,.07)
      m.bar(F.WOOD,[s*.76,0,l+.02],[s*.76,2.1,l+.02],.03,7)
    }
    // A lamp over the door, a board with the number, a duck board in front.
    m.add(kit.wallLamp({kind:'bulkhead',size:.16,at:[0,2.28,l+.04]})).box(F.WOOD,1.5,1.62,l+.06,.42,.3,.025,.005).add(letters('T 4',.15,F.WHITE,{at:[1.5,1.62,l+.075]}))
    for(let i=0;i<7;i++)m.box(F.WOOD,0,.04,l+.22+i*.13,1.3,.025,.1,.004)
    for(const s of SIDES)m.box(F.WOOD,s*.5,.014,l+.6,.06,.028,.95,.004)
    m.drum(F.DARK_STEEL,-1.2,2.95,-2.4,.06,1.1,12).spin(F.DARK_STEEL,[[.12,0],[.02,.09],[0,.1]],12,-1.2,3.52,-2.4).box(F.STEEL,-1.2,2.36,-2.4,.4,.03,.4,.004)
  })
  return m
}

// ---- parade ground ----
// Twelve metres of pole on a stepped foot, with its line and cleat.
export const fortPole=fine=>{
  const m=new Model(fine),n=fine?16:6
  m.spin(F.STONE,fine?[[.46,0],[.46,.13],[.44,.15],[.33,.15],[.33,.27],[.31,.29],[.2,.29],[.19,.38],[0,.38]]:[[.46,0],[.46,.15],[.3,.15],[.3,.38],[0,.38]],fine?28:10)
  m.spin(F.OWN,[[.085,.38],[.078,2],[.062,7],[.043,12],[0,12]],n).spin(F.BRASS,[[.03,12],[.05,12.02],[.03,12.05],[.075,12.09],[.105,12.17],[.075,12.25],[0,12.28]],fine?18:8)
  return m.near(()=>{
    m.spin(F.STEEL,[[.15,.38],[.15,.41],[.1,.42],[.095,.5],[.08,.51]],16)
    for(let i=0;i<6;i++){const a=i/6*TAU;m.add(kit.bolt({r:.014,at:[Math.sin(a)*.125,.41,Math.cos(a)*.125],out:[0,1,0]}))}
    m.box(F.STEEL,0,1.25,.09,.03,.05,.03,.006).box(F.STEEL,0,1.25,.115,.03,.2,.022,.008).tube(F.ROPE,kit.sag([.0,1.3,.13],[.015,11.95,.07],0,3),.007,5).tube(F.ROPE,[[.03,1.2,.13],[.06,11.95,.05]],.007,5)
    for(let i=0;i<5;i++)m.tube(F.ROPE,kit.arc(.05,0,TAU,12).slice(0,-1).map(([a,b])=>[a*.5,1.25+b*1.7,.13+i*.006]),.0065,4,{closed:true})
    m.spin(F.STEEL,[[.03,-.02],[.03,.02]],12,.05,12.0,.05)
    for(const y of [4.2,8.3])m.spin(F.STEEL,[[.079,-.05],[.084,-.04],[.084,.04],[.079,.05]],14,0,y,0)
  })
}
// A field gun of the last century, trail to -z, standing in the grass on its plinth.
export const fortGun=fine=>{
  const m=new Model(fine),n=fine?30:12
  m.box(F.STONE,0,.29,0,3,.58,5.2,.03).box(F.CONCRETE,0,.64,0,3.2,.12,5.4,.02)
  for(const s of SIDES){
    // Wheels with spokes and a solid tyre.
    const x=s*.95,y=1.36,z=.2,r=.66
    m.put(F.TYRE,kit.spin([[r-.07,-.06],[r,-.06],[r,.06],[r-.07,.06],[r-.07,-.06]],n).turned(2,HALF).moved(x,y,z))
    m.put(F.OWN,kit.spin([[r-.13,-.05],[r-.07,-.055],[r-.07,.055],[r-.13,.05],[r-.13,-.05]],n).turned(2,HALF).moved(x,y,z))
    for(let i=0;i<12;i++){const a=i/12*TAU;m.beam(F.OWN,[x,y+Math.sin(a)*.1,z+Math.cos(a)*.1],[x,y+Math.sin(a)*(r-.11),z+Math.cos(a)*(r-.11)],.05,.045,[1,0,0])}
    m.put(F.OWN,kit.spin([[.13,-.12],[.15,-.1],[.15,.1],[.1,.14],[.05,.17],[0,.17]],fine?18:8).turned(2,-s*HALF).moved(x,y,z))
    m.beam(F.OWN,[s*.3,1.3,0],[s*.72,.84,-2.45],.14,.16).box(F.STEEL,s*.74,.86,-2.5,.36,.34,.05,.01)
    m.near(()=>{
      m.box(F.OWN,s*.78,1.0,-2.1,.05,.3,.05,.01).tube(F.STEEL,[[s*.6,1.0,-1.9],[s*.62,1.12,-1.95],[s*.7,1.02,-2.25]],.014,6)
      for(let i=0;i<8;i++){const a=i/8*TAU;m.bolts([[x+s*.12,y+Math.sin(a)*.115,z+Math.cos(a)*.115]],[s,0,0],.012)}
      m.add(kit.valveWheel({r:.13,body:false,at:[s*.42,1.62,-.35],out:[s,0,0]}))
      m.box(F.OWN,s*.6,1.3,.52,.32,.5,.02,.006)
    })
  }
  const tilt=.14,c=Math.cos(tilt),k=Math.sin(tilt),along=(l,up=0)=>[0,1.72+l*k+up*c,.05+l*c-up*k]
  const barrel=(f,line,nn=n)=>m.put(f,kit.spin(line,nn).turned(0,HALF-tilt).moved(0,1.72,.05))
  barrel(F.OWN,[[0,-.72],[.13,-.72],[.17,-.68],[.17,-.2],[.145,-.16],[.145,.9],[.115,.94],[.085,2.9],[.11,2.92],[.11,3.16],[.06,3.18],[.06,3],[0,3]],fine?26:10)
  // The cradle with the recoil cylinder below the barrel.
  m.beam(F.OWN,along(-.5,-.24),along(1.5,-.2),.24,.16).box(F.OWN,0,1.35,.2,1.8,.13,.13,.02)
  m.put(F.OWN,kit.place([[0,kit.plate([[-.95,-.5],[.95,-.5],[.95,.3],[.8,.56],[.22,.56],[.22,.2],[-.22,.2],[-.22,.56],[-.8,.56],[-.95,.3]],{z0:-.02,z1:.02,back:true})]],{at:[0,1.76,.48],pitch:-.16})[0][1])
  return m.near(()=>{
    m.put(F.STEEL,kit.spin([[.05,0],[.05,1.3],[.035,1.32],[.035,1.5]],12).turned(0,HALF-tilt).moved(0,1.93,-.1)).box(F.STEEL,.2,1.68,-.56,.12,.16,.2,.02).bar(F.STEEL,[.24,1.66,-.55],[.42,1.5,-.6],.016,7,true)
    for(let i=0;i<5;i++)for(const s of SIDES)m.bolts([[s*(.35+i*.13),1.42,.555]],[0,0,1],.013)
    m.box(F.BRASS,0,.34,2.61,.8,.3,.02,.006).add(letters('CALDER BATTERY',.055,F.BLACK,{at:[0,.4,2.621]})).add(letters('1911',.07,F.BLACK,{at:[0,.28,2.621]}))
    for(const s of SIDES)for(const e of SIDES)m.add(kit.bolt({r:.01,at:[s*.37,.34+e*.12,2.62],out:[0,0,1],washer:false}))
    m.box(F.WOOD,-.55,1.2,-1.9,.05,.05,1.9,.01)
  })
}
// A covered stand with four steps of benches, facing +z.
export const fortStand=fine=>{
  const m=new Model(fine)
  for(let i=0;i<4;i++){
    const z=1.6-i*.85,h=.4+i*.4
    m.box(F.CONCRETE,0,h/2,z,14,h,.85,.015)
    for(const e of fine?[-.14,0,.14]:[0])m.box(F.WOOD,0,h+.36,z-.12+e,13.4,.035,fine?.12:.4,.008)
    for(let k=0;k<8;k++)m.box(F.DARK_STEEL,(k-3.5)*1.85,h+.17,z-.12,.05,.34,.3,.008)
  }
  for(const u of [-6.8,-2.3,2.3,6.8]){
    m.box(F.OWN,u,2.4,-1.6,.18,4.8,.18,.015).beam(F.OWN,[u,4.2,-1.6],[u,4.62,2.2],.12,.2)
    m.near(()=>m.beam(F.OWN,[u,3.2,-1.6],[u,4.3,-.3],.08,.1).box(F.STEEL,u,.03,-1.6,.36,.05,.36,.01).bolts([[u-.13,.05,-1.73],[u+.13,.05,-1.73],[u-.13,.05,-1.47],[u+.13,.05,-1.47]],[0,1,0]))
  }
  const slope=z=>4.62+z*.12
  if(fine){
    // Trapezoid sheets on purlins, with a gutter and a fascia.
    const roof=sheet(steps(-7.5,7.5,240),[-2.35,2.35],(x,z)=>[x,slope(z)+.03*Math.max(-.7,Math.min(.7,Math.sin(x*TAU/.25))),z],{up:true})
    m.put(F.OWN,roof,roof.reversed().moved(0,-.01,0))
    for(const z of [-2,-.9,.2,1.3,2.2])m.box(F.DARK_STEEL,0,slope(z)-.08,z,14.8,.1,.06,.006)
    m.tube(F.GALVANISED,[[-7.5,4.28,-2.42],[7.5,4.28,-2.42]],.07,9)
    for(const s of SIDES)m.tube(F.GALVANISED,kit.bend([[s*7.2,4.24,-2.42],[s*7.2,3.9,-2.1],[s*7.0,3.7,-1.72],[s*7.0,.1,-1.72]],.1,3),.045,9)
    const back=sheet(steps(-7,7,224),[1.5,4.3],(x,y)=>[x,y,-1.75+.03*Math.max(-.7,Math.min(.7,Math.sin(x*TAU/.25)))])
    m.put(F.SAND,back,back.reversed().moved(0,0,-.012))
    for(const s of SIDES)m.rail(F.OWN,[[s*7.04,.4,1.9],[s*7.04,1.6,-1.2]],{kick:false})
    m.box(F.SAND,0,4.9,2.4,15,.34,.05,.01).add(letters('FORT CALDER  -  PARADE GROUND',.2,F.OLIVE,{at:[0,4.9,2.427]}))
  }else m.add([[F.OWN,slab(0,0,0,15,.09,4.7)]],{at:[0,4.62,0],pitch:-.12}).box(F.SAND,0,2.9,-1.75,14,2.8,.08).box(F.SAND,0,4.9,2.4,15,.34,.06)
  return m
}
export const fortSock=fine=>{
  // A striped wind sock on its mast, turned and hanging a little.
  const m=new Model(fine),n=fine?18:8
  m.bar(F.WHITE,[0,0,0],[0,6,0],.05,fine?12:5)
  const line=[[.31,0],[.29,.5],[.25,1],[.2,1.5],[.16,2],[.13,2.5]],lean=mesh=>mesh.turned(2,-HALF+.2).turned(1,.5).moved(0,5.86,0)
  for(let i=0;i<5;i++){
    const part=kit.spin([line[i],[(line[i][0]+line[i+1][0])/2-.012,i*.5+.25],line[i+1]],n)
    m.put(i%2?F.WHITE:F.ORANGE,lean(part),lean(part.reversed()))
  }
  m.near(()=>{
    m.put(F.STEEL,lean(kit.tubeMesh(kit.arc(.315,0,TAU,22).slice(0,-1).map(([a,b])=>[a,0,b]),.012,{n:6,closed:true})))
    for(let i=0;i<4;i++){const a=i/4*TAU;m.put(F.ROPE,lean(kit.tubeMesh([[Math.cos(a)*.31,0,Math.sin(a)*.31],[0,-.4,0]],.005,{n:4})))}
    m.spin(F.STEEL,[[.07,0],[.07,.1],[.03,.13]],12,0,5.96,0).spin(F.CONCRETE,[[.3,0],[.3,.08],[.08,.1]],16).box(F.RED_LENS,0,6.16,0,.09,.12,.09,.03)
    for(const y of [2,4])m.spin(F.STEEL,[[.052,-.03],[.057,-.02],[.057,.02],[.052,.03]],10,0,y,0)
  })
  return m
}
// A yard lamp of 7.2 m, its arm out over -x. The lit pane is a part of its own.
export const fortLamp=fine=>{
  const m=new Model(fine),n=fine?14:6
  m.spin(F.CONCRETE,[[.2,0],[.2,.05],[.17,.08],[.17,.55],[.13,.6],[0,.6]],n).spin(F.OWN,[[.1,.55],[.085,1.9],[.07,2],[.05,7.1],[0,7.12]],n)
  m.tube(F.OWN,kit.bend([[0,6.6,0],[0,7.2,0],[-1.85,7.56,0]],.35,fine?5:2),.042,fine?9:4)
  m.box(F.DARK_STEEL,-2.32,7.56,0,1.05,.13,.34,.04)
  return m.near(()=>{
    m.box(F.OWN,.0,1.2,.085,.13,.5,.03,.01).add(kit.screw({r:.009,at:[0,1.38,.102],out:[0,0,1]}))
    m.beam(F.OWN,[0,6.5,0],[-.72,7.3,0],.03,.05).spin(F.DARK_STEEL,[[.035,0],[.035,.05],[0,.07]],10,-2.05,7.62,0)
    for(let i=0;i<6;i++)m.box(F.DARK_STEEL,-2.0-i*.1,7.64,0,.02,.05,.28,.004)
    m.add(kit.camera({kind:'bullet',tilt:.3,at:[.06,4.6,0],out:[1,0,0]})).box(F.WHITE,0,2.1,.075,.11,.17,.008,.002).add(letters('17',.07,F.BLACK,{at:[0,2.1,.0805]}))
    for(const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]])m.add(kit.bolt({r:.016,at:[a*.13,.57,b*.09],out:[0,1,0]}))
  })
}
// A board on two posts, 3.2 m wide. The words are parts of the fort.
export const fortNotice=fine=>{
  const m=new Model(fine),w=3.2
  for(const s of SIDES){
    m.box(F.DARK_STEEL,s*(w/2-.2),1.02,0,.09,2.04,.09,.008)
    m.near(()=>{
      m.spin(F.CONCRETE,[[.2,0],[.19,.06],[.07,.08]],14,s*(w/2-.2),0,0).box(F.DARK_STEEL,s*(w/2-.2),2.05,0,.1,.02,.1,.004)
      for(const y of [1.28,1.92])for(const e of SIDES)m.add(kit.bolt({r:.013,at:[s*(w/2-.2),y,e*.052],out:[0,0,e]}))
    })
  }
  m.box(F.OWN,0,1.6,0,w,.9,.05,.012)
  for(const e of SIDES){
    m.put(F.WHITE,facing(kit.border(kit.rect(w-.08,.82,.04),kit.rect(w-.14,.76,.03),{z1:.004}),e>0?0:2).moved(0,1.6,e*.025))
    m.near(()=>m.box(F.SAND,0,2.07,e*.03,w+.04,.05,.06,.01).box(F.DARK_STEEL,0,1.3,e*.0,w,.04,.075,.004))
  }
  return m
}

// ---- the obstacle course, along x ----
const post=(m,x,y0,y1,z,w=.2)=>m.fine?m.put(F.WOOD,kit.spin([[w*.52,y0],[w*.5,y1-.03],[w*.42,y1],[0,y1]],10).moved(x,0,z)):m.slab(F.WOOD,x,(y0+y1)/2,z,w,y1-y0,w)
export const fortScale=fine=>{
  // A wall of planks, two and a half metres high.
  const m=new Model(fine)
  for(let i=0;i<9;i++)m.box(i%3===1?F.WOOD:F.OWN,((i*7)%3-1)*.006,.15+i*.288,0,.09,.276,3.9,.01)
  for(const s of SIDES){
    post(m,0,0,2.8,s*2.05,.24)
    m.near(()=>{for(let i=0;i<9;i++)for(const e of SIDES)m.bolts([[e*.052,.15+i*.288,s*1.85]],[e,0,0],.014)})
  }
  return m.near(()=>m.tube(F.ROPE,kit.curve([[.07,2.62,.7],[.1,2.4,.7],[.09,1.2,.72],[.12,.1,.68],[.4,.02,.6]],5),.02,7).tube(F.ROPE,kit.curve([[.07,2.62,-.9],[.1,2.4,-.9],[.09,1.0,-.88],[.12,.4,-.93]],5),.02,7))
}
export const fortHurdles=fine=>{
  const m=new Model(fine)
  for(const x of [-2.4,0,2.4]){
    m.put(F.OWN,kit.spin([[0,-2],[.1,-2],[.1,2],[0,2]],fine?12:5).turned(0,HALF).moved(x,.85,0))
    for(const s of SIDES){post(m,x,0,.82,s*1.8,.18);m.near(()=>m.box(F.STEEL,x,.85,s*1.8,.22,.22,.05,.02).beam(F.WOOD,[x-.5,.02,s*1.8],[x,.6,s*1.8],.08,.08))}
  }
  return m
}
export const fortBalance=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,1.1,0,7,.24,.24,.03)
  for(const x of [-3,0,3]){
    post(m,x,0,1,0,.25)
    m.near(()=>{for(const s of SIDES)m.beam(F.WOOD,[x+s*.6,.02,0],[x+s*.08,.7,0],.1,.1).box(F.STEEL,x,1,s*.13,.3,.3,.012,.004).bolts([[x-.09,1.07,s*.137],[x+.09,1.07,s*.137],[x,.92,s*.137]],[0,0,s],.013)})
  }
  return m
}
export const fortClimb=fine=>{
  // Two leaning nets of rope that meet over a log.
  const m=new Model(fine),lean=.589,top=t=>[2.44*(1-t)+.03,4*t]
  m.put(F.WOOD,kit.spin([[0,-2.3],[.13,-2.3],[.13,2.3],[0,2.3]],fine?12:5).turned(0,HALF).moved(0,3.95,0))
  for(const s of SIDES){
    for(const z of [-2,2])m.beam(F.WOOD,[s*2.5,0,z],[s*.02,4,z],.18,.18)
    for(let i=1;i<10;i++){const [x,y]=top(i/10);m.put(F.ROPE,kit.tubeMesh(fine?kit.sag([s*x,y,-2],[s*x,y,2],.05,6):[[s*x,y,-2],[s*x,y,2]],.022,{n:fine?6:3,caps:false}))}
    for(let i=0;i<9;i++){const z=(i-4)*.45;m.bar(F.ROPE,[s*2.47,0,z],[s*.05,3.98,z],.022,fine?6:3);m.near(()=>{for(let k=1;k<10;k++){const [x,y]=top(k/10);m.box(F.ROPE,s*x,y-.02,z,.07,.07,.07,.02)}})}
  }
  return m
}
export const fortPipes=fine=>{
  const m=new Model(fine),n=fine?26:10
  for(const z of [-1.5,0,1.5]){
    // Pipes of concrete that a man can crawl through, open inside.
    const put=(f,line)=>m.put(f,kit.spin(line,n).turned(2,HALF).moved(0,.62,z))
    put(F.OWN,[[.5,-2.2],[.6,-2.2],[.62,-2.17],[.62,1.9],[.66,1.94],[.66,2.2],[.5,2.2]])
    put(F.CONCRETE,[[.5,2.2],[.5,-2.2]])
    m.near(()=>{for(const s of SIDES)m.box(F.WOOD,s*1.4,.05,z+.5,.3,.1,.16,.01).box(F.WOOD,s*1.4,.05,z-.5,.3,.1,.16,.01)})
  }
  return m
}
export const fortTyres=fine=>{
  const m=new Model(fine),n=fine?18:9
  for(let i=0;i<12;i++){
    const x=(i%6-2.5)*.86,z=(i<6?-.45:.45)+(i%2)*.12
    m.put(F.TYRE,kit.spin(fine?[[.26,.03],[.3,.0],[.42,.0],[.47,.05],[.475,.1],[.462,.105],[.462,.155],[.475,.16],[.47,.21],[.42,.26],[.3,.26],[.26,.23],[.29,.2],[.29,.06],[.26,.03]]:[[.27,.02],[.47,.02],[.47,.24],[.27,.24],[.27,.02]],n).moved(x,(i*7%3)*.004,z))
    if(!fine)continue
    for(let k=0;k<14;k++){const a=k/14*TAU;m.beam(F.TYRE,[x+Math.sin(a)*.468,.03,z+Math.cos(a)*.468],[x+Math.sin(a+.05)*.468,.09,z+Math.cos(a+.05)*.468],.045,.014)}
  }
  return m
}
export const fortBars=fine=>{
  const m=new Model(fine)
  for(const x of [-3,0,3])for(const s of SIDES){
    m.bar(F.OWN,[x,0,s*.8],[x,2.8,s*.8],.06,fine?12:5,true)
    m.near(()=>m.beam(F.OWN,[x,2.2,s*.8],[x+(x>2?-.5:.5),2.74,s*.8],.05).spin(F.CONCRETE,[[.2,0],[.18,.06],[.06,.08]],12,x,0,s*.8))
  }
  for(const s of SIDES)m.bar(F.OWN,[-3.1,2.75,s*.8],[3.1,2.75,s*.8],.05,fine?10:4,true)
  for(let i=0;i<13;i++)m.bar(F.STEEL,[(i-6)*.48,2.75,-.8],[(i-6)*.48,2.75,.8],.022,fine?9:4)
  return m
}
export const fortRopes=fine=>{
  const m=new Model(fine)
  for(const s of SIDES){
    post(m,0,0,5.2,s*3,.27)
    for(const e of SIDES)m.beam(F.WOOD,[e*1.3,.02,s*3],[0,2.6,s*3],.12,.12)
  }
  m.put(F.WOOD,kit.spin([[0,-3.3],[.14,-3.3],[.14,3.3],[0,3.3]],fine?12:5).turned(0,HALF).moved(0,5.2,0))
  for(let i=0;i<4;i++){
    const z=(i-1.5)*1.3
    m.put(F.ROPE,kit.tubeMesh([[0,5.1,z],[.01,3,z],[.03,.8,z+.02]],.026,{n:fine?8:4}))
    m.near(()=>{for(let k=0;k<7;k++)m.put(F.ROPE,kit.spin([[.026,-.05],[.05,-.02],[.05,.02],[.026,.05]],9).moved(.012,1.1+k*.55,z));m.put(F.ROPE,kit.tubeMesh(kit.arc(.15,0,TAU,12).slice(0,-1).map(([a,b])=>[a,5.2+b,z]),.026,{n:7,closed:true}))})
  }
  return m
}
