import {F,bolt,floodlight,ladder,HALF,Model,SIDES,TAU,facing,flatDisc,kit,letters,profiled,ribs,slab} from './docks-parts.mjs'

// Freight containers, what carries them on the road and on the rails, and the
// machines that lift them. The long side of a container lies along x.
const LONG=12.19,HIGH=2.57,WIDE=2.44

// One of the eight cast corners, with the holes that every crane grips.
function castings(m){
  const x=LONG/2,y=HIGH/2,z=WIDE/2
  for(const i of SIDES)for(const j of SIDES)for(const k of SIDES){
    m.box(F.OWN,i*(x-.087),j*(y-.057),k*(z-.079),.18,.122,.166,.008)
    m.put(F.GAP,facing(flatDisc(.05,8,.62),k>0?0:2).moved(i*(x-.087),j*(y-.057),k*(z+.0055)),
      facing(flatDisc(.05,8,.62),i>0?1:3).moved(i*(x+.0045),j*(y-.057),k*(z-.079)))
    if(j>0)m.put(F.GAP,facing(flatDisc(.055,8,.6),'up').moved(i*(x-.087),y+.0055,k*(z-.079)))
  }
}
// Two leaves with rubber around them, four locking bars and the data of the box.
function doors(m){
  const z=-LONG/2,parts=new Model(true)
  parts.slab(F.OWN,0,HIGH/2-.06,-.03,WIDE-.3,.12,.06).slab(F.OWN,0,-HIGH/2+.08,-.03,WIDE-.3,.16,.06)
  for(const s of SIDES){
    parts.put(F.OWN,profiled(ribs(-1.06,1.06,.424,.028),-.525,.525).turned(2,HALF).moved(s*.57,.02,-.012))
    for(const e of SIDES)parts.slab(F.RUBBER,s*.57+e*.545,.02,-.012,.026,2.2,.03).slab(F.RUBBER,s*.57,.02+e*1.09,-.012,1.1,.026,.03)
    for(const u of [.3,.86]){
      const x=s*u
      parts.bar(F.GALVANISED,[x,-1.2,.03],[x,1.2,.03],.017,7)
      for(const y of [-1.02,-.5,.12,.62,1.02])parts.box(F.STEEL,x,y,.02,.085,.05,.045,.006)
      for(const e of SIDES)parts.box(F.STEEL,x+.02,e*1.2,.03,.1,.05,.05,.01).slab(F.DARK_STEEL,x,e*1.245,.02,.13,.025,.05)
      // The handle, folded against the door and held by a catch with a seal.
      const hand=s*(u<.5?1:-1)
      parts.box(F.GALVANISED,x+hand*.17,-.34,.05,.36,.032,.012,.004).box(F.STEEL,x+hand*.33,-.34,.03,.05,.1,.04,.006)
      parts.box(u<.5?F.YELLOW:F.RED,x+hand*.33,-.4,.055,.022,.05,.022,.004)
    }
    for(const y of [-.92,-.32,.3,.94]){
      parts.bar(F.STEEL,[s*1.115,y-.07,.022],[s*1.115,y+.07,.022],.019,7,true)
      parts.box(F.STEEL,s*1.04,y,.012,.13,.075,.014,.004)
    }
  }
  parts.slab(F.RUBBER,0,.02,-.006,.03,2.2,.022)
  parts.add(letters('45G1',.088,F.WHITE,{at:[.58,.78,.004]}))
  parts.add(letters('MAX GROSS 30 480 KG',.044,F.WHITE,{at:[.58,.38,.004]})).add(letters('TARE 3 940 KG',.044,F.WHITE,{at:[.58,.3,.004]}))
  parts.slab(F.ALUMINIUM,-.58,-.62,.002,.2,.15,.008).slab(F.YELLOW,-.58,.74,.001,.34,.12,.004)
  for(let i=0;i<4;i++)parts.put(F.BLACK,slab(-.7+i*.08,.74,.0035,.03,.12,.003))
  m.add(parts.parts,{yaw:-HALF,at:[z,0,0]})
}
export const portBox=fine=>{
  const m=new Model(fine),x=LONG/2,y=HIGH/2,z=WIDE/2
  if(!fine)return m.slab(F.OWN,0,0,0,LONG,HIGH,WIDE)
  castings(m)
  for(const i of SIDES)for(const k of SIDES)m.box(F.OWN,i*(x-.075),0,k*(z-.07),.15,HIGH-.22,.14,.01)
  for(const k of SIDES)m.box(F.OWN,0,y-.032,k*(z-.032),LONG-.34,.064,.064,.008).box(F.OWN,0,-y+.085,k*(z-.03),LONG-.34,.16,.05,.008)
  for(const s of [0,2])m.put(F.OWN,facing(profiled(ribs(-x+.15,x-.15,.28,.036),-y+.16,y-.06).moved(0,0,z-.006),s))
  m.put(F.OWN,facing(profiled(ribs(-x+.17,x-.17,.42,.02),-z+.06,z-.06).moved(0,0,y-.008),'up'))
  m.put(F.OWN,facing(profiled(ribs(-z+.14,z-.14,.28,.036),-y+.12,y-.1).moved(0,0,x-.02),1))
  m.slab(F.OWN,x-.03,y-.05,0,.06,.1,WIDE-.3).slab(F.OWN,x-.03,-y+.06,0,.06,.12,WIDE-.3)
  m.slab(F.DARK_STEEL,0,-y+.12,0,LONG-.3,.03,WIDE-.1)
  for(let i=0;i<9;i++)m.slab(F.DARK_STEEL,(i-4)*1.3,-y+.06,0,.05,.1,WIDE-.12)
  doors(m)
  return m
}

// The number of a container, painted on its doors and on both sides. It is a model of
// its own, so that a whole yard does not carry the same one. Two for every line, in the
// order of `lines` in docks-stacks.js.
const NUMBERS=['TWNU 304187 2','OSVU 611902 5','VSPU 270446 8','MRWU 518330 1','GHVU 742095 6','SMHU 139671 3',
  'TWNU 286514 0','OSVU 450728 9','VSPU 903162 4','MRWU 077259 7','GHVU 365418 2','SMHU 824030 5']
const numbered=code=>fine=>{
  const m=new Model(fine),door=[-LONG/2-.004,.93,.58],y=HIGH/2-.24,z=WIDE/2+.002
  if(!fine){
    m.slab(F.WHITE,door[0],door[1],door[2],.012,.06,.8)
    for(const s of SIDES)m.slab(F.WHITE,s*4.5,y,s*z,.9,.07,.006)
    return m
  }
  m.add(letters(code,.088,F.WHITE,{at:[door[0],door[1],door[2]],yaw:-HALF}))
  for(const s of [0,2])m.add(kit.place(letters(code,.1,F.WHITE,{at:[4.5,y,z]}),{yaw:s*HALF}))
  return m
}
export const marks=Object.fromEntries(NUMBERS.map((code,i)=>['portMark'+i,numbered(code)]))

// ---- wheels ----
// A pair of lorry wheels at (x,z), the rim to the outside, on an axle along x.
export function wheels(m,x,z,r=.5,wide=.3,{twin=false,hub=F.STEEL,y=r,sides=26}={}){
  const s=Math.sign(x)||1,n=m.fine?sides:12,w=wide/2
  const tyre=twin?[[r*.62,-w],[r*.93,-w],[r,-w*.86],[r,-w*.12],[r*.9,-.012],[r*.9,.012],[r,w*.12],[r,w*.86],[r*.93,w],[r*.62,w*.96]]:
    [[r*.6,-w],[r*.93,-w],[r,-w*.8],[r,w*.8],[r*.93,w],[r*.62,w*.96]]
  const turnTo=mesh=>(s>0?mesh.turned(2,-HALF):mesh.turned(2,HALF)).moved(x,y,z)
  m.put(F.TYRE,turnTo(kit.spin(tyre,n)))
  m.put(hub,turnTo(kit.spin([[r*.64,w*.99],[r*.6,w*.99],[r*.57,w*.62],[r*.42,w*.45],[r*.36,w*.62],[r*.2,w*.66],[r*.2,w*1.02],[r*.12,w*1.12],[0,w*1.12]],m.fine?20:10)))
  if(!m.fine)return m
  // Ventilation holes and wheel nuts.
  for(let i=0;i<8;i++){
    const a=i/8*TAU
    m.put(F.GAP,turnTo(facing(flatDisc(r*.07,6),'up').moved(Math.sin(a)*r*.5,w*.57,Math.cos(a)*r*.5)))
    m.put(F.DARK_STEEL,turnTo(kit.spin([[r*.035,w*.6],[r*.035,w*.78],[0,w*.78]],6).moved(Math.sin(a+.4)*r*.29,0,Math.cos(a+.4)*r*.29)))
  }
  // The tread: three grooves around it.
  if(!twin)for(const u of [-.4,0,.4])m.put(F.GAP,turnTo(kit.spin([[r*1.001,u*w*2-.008],[r*1.001,u*w*2+.008]],n)))
  return m
}
const chevrons=(m,x,y,z,w,h,n,side=0)=>{
  for(let i=0;i<n;i++){
    const u=(i-(n-1)/2)*w/n,k=h*.5,s=w/n
    m.add(kit.place([[i%2?F.RED:F.WHITE,kit.plate([[u-s/2-k*.4,-h/2],[u+s/2-k*.4,-h/2],[u+s/2+k*.4,h/2],[u-s/2+k*.4,h/2]],{z1:.004})]],{at:[x,y,z],yaw:side*HALF}))
  }
}

// ---- the skeletal trailer, 13.4 m, its front at -z ----
export const portTrailer=fine=>{
  const m=new Model(fine)
  for(const s of SIDES){
    // Two long beams with a neck over the tractor.
    m.girder(F.OWN,[s*.5,1.06,6.7],[s*.5,1.06,-2.6],.16,.4,.02).girder(F.OWN,[s*.5,1.15,-2.5],[s*.5,1.15,-5.6],.16,.2,.02)
    m.box(F.OWN,s*1.16,1.2,.6,.1,.14,12.2,.01)
    // Mudguards, side guard, landing leg with its crank.
    m.box(F.DARK_STEEL,s*.62,.55,-3.05,.13,1,.13,.01).box(F.STEEL,s*.62,.06,-3.05,.3,.05,.28,.01)
    for(const y of [.62,.86])m.slab(F.ALUMINIUM,s*1.16,y,-.2,.03,.1,4.2)
    for(const z of [-2.1,-.2,1.8])m.slab(F.DARK_STEEL,s*1.12,.86,z,.05,.6,.06)
    for(const z of [3,4.3,5.6]){
      wheels(m,s*1.03,z,.5,.36,{twin:true})
      if(fine)m.put(F.PLASTIC,kit.tubeMesh(kit.arc(.6,.5,Math.PI-.5,8).map(([a,b])=>[s*1.03,.5+b,z+a]),.19,{n:4,caps:true,flat:.06}))
    }
    // Lamps and the board with the red and white of a long vehicle.
    m.box(F.BLACK,s*.86,.86,6.76,.5,.2,.08,.01)
    m.slab(F.RED_LENS,s*.94,.86,6.805,.2,.14,.012).slab(F.AMBER_LENS,s*.76,.86,6.805,.1,.14,.012)
  }
  for(let i=0;i<9;i++)m.beam(F.OWN,[-1.16,1.1,-5.2+i*1.46],[1.16,1.1,-5.2+i*1.46],.1,.16)
  m.box(F.STEEL,0,.62,6.76,2.36,.14,.1,.02).bar(F.DARK_STEEL,[-.62,.55,-3.05],[.62,.55,-3.05],.03)
  for(const z of [3,4.3,5.6])m.bar(F.DARK_STEEL,[-.95,.5,z],[.95,.5,z],.065)
  // Twist locks where the corners of a box sit.
  for(const s of SIDES)for(const z of [-5.35,.6,6.55])m.box(F.STEEL,s*1.12,1.3,z,.18,.05,.18,.01).near(k=>k.spin(F.DARK_STEEL,[[.045,0],[.045,.03],[.02,.07],[0,.075]],8,s*1.12,1.32,z))
  m.near(()=>{
    chevrons(m,0,1.05,6.76,1.3,.15,8)
    m.add(letters('LONG VEHICLE',.1,F.BLACK,{at:[0,1.05,6.768]}))
    m.box(F.WHITE,0,.86,6.79,.52,.11,.012,.003).add(letters('CD 4471',.075,F.BLACK,{at:[0,.86,6.798]}))
    // Air tanks, tool box, spare wheel, hoses to the tractor.
    for(const z of [1.2,1.65])m.axle(F.BLACK,0,.8,z,.13,.7,14)
    m.box(F.BLACK,.78,.72,-1.6,.5,.42,.7,.02).box(F.STEEL,1.035,.72,-1.6,.01,.08,.12,.003)
    m.add(kit.spin([[.2,-.1],[.46,-.12],[.48,0],[.46,.12],[.2,.1]],20).v.length?[[F.TYRE,kit.spin([[.2,-.1],[.46,-.12],[.48,0],[.46,.12],[.2,.1]],20).moved(-.5,.72,.2)]]:[])
    m.tube(F.STEEL,[[.62,.72,-3.05],[.86,.72,-3.05],[.86,.72,-3.2],[1,.72,-3.2]],.012,6)
    for(const [i,f] of [F.RED,F.BLUE,F.BLACK].entries())m.tube(f,kit.sag([-.2+i*.2,1.3,-5.6],[-.2+i*.2,1.35,-6.2],.18,8),.014,6)
    for(const s of SIDES)for(let i=0;i<5;i++)m.slab(F.AMBER_LENS,s*1.215,1.2,-4.8+i*2.6,.008,.045,.09)
    for(const s of SIDES)for(const z of [3,4.3,5.6]){
      m.box(F.DARK_STEEL,s*.62,.6,z,.1,.12,.9,.02).spin(F.RUBBER,[[.09,0],[.13,.04],[.13,.1],[.1,.14],[.13,.18],[.13,.24],[.09,.28]],12,s*.62,.66,z+.36)
      m.slab(F.RUBBER,s*1.03,.42,z+.72,.36,.5,.012)
    }
  })
  return m
}
// What lies below the cab of a lorry: frame, fifth wheel, tanks, three axles.
export const portTractor=fine=>{
  const m=new Model(fine)
  for(const s of SIDES){
    m.girder(F.DARK_STEEL,[s*.42,.88,3.45],[s*.42,.88,-2.5],.09,.28,.012)
    wheels(m,s*1.02,-1.07,.51,.3)
    for(const z of [1.7,2.85]){
      wheels(m,s*.98,z,.51,.5,{twin:true})
      m.near(()=>m.put(F.PLASTIC,kit.tubeMesh(kit.arc(.62,.35,Math.PI-.35,9).map(([a,b])=>[s*.98,.51+b,z+a]),.27,{n:4,flat:.05})))
    }
    m.axle(F.ALUMINIUM,s*.95,.72,.35,.29,1.15,fine?24:10,1)
    for(const z of [.02,.68])m.near(()=>m.put(F.STEEL,kit.spin([[.297,-.03],[.297,.03]],24).turned(0,HALF).moved(s*.95,.72,z)))
    m.near(()=>{
      m.add(kit.stepPlate({w:.6,d:.2,studs:.06,at:[s*1.14,.52,-.1],out:[s,0,0]}))
      m.spin(F.CHROME,[[.05,0],[.05,.05],[0,.05]],12,s*.95,1.005,.35)
      m.box(F.RED_LENS,s*.86,.8,3.52,.24,.12,.05,.01).box(F.PLASTIC,s*.86,.8,3.48,.42,.18,.05,.01)
    })
  }
  for(const z of [-1.07,1.7,2.85])m.bar(F.DARK_STEEL,[-.9,.51,z],[.9,.51,z],.07)
  for(const z of [-2,-.4,1,2.3,3.4])m.slab(F.DARK_STEEL,0,.88,z,.84,.2,.08)
  // The plate that the trailer rests on, greased, with its slot.
  m.spin(F.STEEL,[[0,0],[.52,0],[.52,.06],[0,.09]],fine?24:10,0,1.12,2.2).box(F.DARK_STEEL,0,1.05,2.2,1,.14,.5,.02)
  m.near(()=>{
    m.slab(F.GAP,0,1.2,2.55,.1,.03,.42)
    for(const [i,f] of [F.RED,F.BLUE,F.BLACK].entries())m.tube(f,kit.curve([[-.3+i*.3,1.5,.55],[-.3+i*.3,1.35,.9],[-.25+i*.25,1.12,1.2],[-.2+i*.2,1.3,1.5]],5),.015,6)
    m.box(F.BLACK,0,1.5,.52,1,.16,.06,.02)
  })
  return m
}

// ---- rails ----
// A bogie with side frames, springs and four flanged wheels, its middle at z.
function bogie(m,z){
  for(const s of SIDES){
    m.box(F.DARK_STEEL,s*.98,.56,z,.12,.22,2.5,.02)
    for(const e of SIDES){
      const n=fineSides(m)
      m.put(F.STEEL,kit.spin([[0,-.07],[.47,-.07],[.47,-.045],[.44,-.03],[.43,.06],[.2,.05],[.14,.09],[0,.09]],n).turned(2,-s*HALF).moved(s*.72,.46,z+e*.92))
      m.box(F.DARK_STEEL,s*1,.5,z+e*.92,.2,.3,.3,.03)
      m.near(()=>{
        m.axle(F.STEEL,s*1.105,.48,z+e*.92,.1,.02,12)
        for(const d of [-.24,.24])m.tube(F.STEEL,Array.from({length:22},(_,i)=>[s*1+Math.cos(i*1.2)*.05,.42+i*.011,z+e*.92+d+Math.sin(i*1.2)*.05]),.011,5)
      })
    }
  }
  for(const e of SIDES)m.bar(F.DARK_STEEL,[-.8,.46,z+e*.92],[.8,.46,z+e*.92],.08)
  m.box(F.DARK_STEEL,0,.62,z,1.9,.26,.5,.03)
}
const fineSides=m=>m.fine?26:12
function buffers(m,z,s){
  for(const x of SIDES){
    m.put(F.DARK_STEEL,kit.spin([[0,0],[.15,0],[.13,.05],[.09,.06],[.09,.32],[.14,.34],[.14,.4],[0,.4]],m.fine?16:8).turned(0,s>0?HALF:-HALF).moved(x*.87,1.02,z-s*.02))
    m.near(()=>m.put(F.STEEL,kit.spin([[.2,.4],[.2,.43],[0,.45]],20).turned(0,s>0?HALF:-HALF).moved(x*.87,1.02,z-s*.02)))
  }
  m.near(()=>{
    m.tube(F.DARK_STEEL,[[0,.98,z],[0,.98,z+s*.16],[0,.8,z+s*.2],[0,.62,z+s*.12]],.03,6).box(F.DARK_STEEL,0,.98,z+s*.05,.16,.2,.1,.02)
    m.tube(F.RUBBER,kit.curve([[.4,.85,z],[.4,.62,z+s*.12],[.42,.45,z+s*.1]],5),.025,6)
  })
}
export const portWagon=fine=>{
  const m=new Model(fine)
  for(const s of SIDES){
    m.girder(F.OWN,[s*1.16,.98,-6.55],[s*1.16,.98,6.55],.1,.3,.018)
    bogie(m,s*4.7);buffers(m,s*6.55,s)
    m.near(()=>{
      for(let i=0;i<7;i++)m.box(F.STEEL,s*1.24,.99,(i-3)*1.9,.05,.16,.1,.01).slab(F.OWN,s*1.16,1.0,(i-3)*1.9+.9,.12,.26,.04)
      m.add(letters('ID 31 70 4551 0'+(s>0?27:27),.11,F.WHITE,{at:[s*1.222,.98,-1.9*s],yaw:s*HALF}))
      m.add(letters('22.5 t',.11,F.WHITE,{at:[s*1.222,.98,1.6*s],yaw:s*HALF}))
      m.add(kit.valveWheel({r:.17,body:false,at:[s*1.26,.95,3.1*s],out:[s,0,0]}))
      m.tube(F.STEEL,[[s*1.2,1.12,6.35],[s*1.26,.7,6.35],[s*1.26,.5,6.35]],.018,6).box(F.STEEL,s*1.2,.5,6.3,.3,.03,.22,.006)
      for(const z of [-5.9,-.2,.2,5.9])m.box(F.STEEL,s*1.1,1.15,z,.18,.05,.18,.01)
    })
  }
  m.box(F.OWN,0,.95,0,.42,.44,12.8,.02).slab(F.WOOD,0,1.13,0,2.24,.045,13)
  for(const s of SIDES)m.box(F.OWN,0,.98,s*6.52,2.42,.34,.12,.02)
  m.near(()=>{
    for(let i=0;i<26;i++)m.slab(F.GAP,0,1.154,(i-12.5)*.5,2.24,.002,.014)
    m.axle(F.BLACK,.45,.72,1.2,.2,1,16,1).bar(F.STEEL,[-.5,.7,-3],[-.5,.7,3],.02,6)
  })
  return m
}
export const portShunter=fine=>{
  const m=new Model(fine)
  m.box(F.DARK_STEEL,0,1.05,0,2.66,.42,8.8,.03)
  // Two bonnets with doors, the cab between them.
  const hood=(z,l,h)=>{
    m.box(F.OWN,0,1.26+h/2,z,1.86,h,l,.09)
    const n=Math.round(l/.62)
    for(const s of SIDES)for(let i=0;i<n;i++){
      const u=z+(i-(n-1)/2)*l/n
      m.near(()=>{
        m.box(F.OWN,s*.935,1.3+h*.46,u,.02,h*.72,l/n-.05,.006)
        m.add(kit.louvre({w:l/n-.16,h:h*.24,finish:F.OWN,screws:false,at:[s*.946,1.3+h*.6,u],out:[s,0,0]}))
        m.box(F.STEEL,s*.955,1.3+h*.3,u+.14,.02,.09,.03,.006)
      })
    }
    return m
  }
  hood(-2.5,3.5,1.65);hood(2.95,2.6,1.35)
  m.add(kit.fan({r:.42,at:[0,2.915,-3.3],out:[0,1,0],n:fine?20:10,blades:fine?7:4,guard:fine?'rings':false,square:true,finish:F.DARK_STEEL}))
  m.box(F.OWN,0,2.1,.55,2.56,1.75,2.1,.04)
  for(const s of SIDES){
    for(const e of SIDES)m.box(F.OWN,s*1.24,3.42,.55+e*1,.1,1,.1,.015)
    m.slab(F.WINDOW,s*1.235,3.4,.55,.03,.9,1.9).slab(F.WINDOW,0,3.4,.55+s*1.0,2.4,.9,.03)
    m.near(()=>{
      m.slab(F.RUBBER,s*1.252,3.4,.55,.012,.92,.05).slab(F.RUBBER,0,3.4,.55+s*1.018,.05,.92,.012)
      for(const u of [-.6,.6])m.tube(F.BLACK,[[u,2.98,.55+s*1.04],[u+.25,3.35,.55+s*1.045]],.01,5)
      m.box(F.OWN,s*1.29,2.2,.9,.02,1.5,.66,.01).add(kit.grabHandle({w:.9,at:[s*1.3,2.4,.4],out:[s,0,0],roll:HALF,finish:F.YELLOW}))
    })
    // Handrails along the walkways, steps at the corners.
    m.rail(F.YELLOW,[[s*1.28,1.26,-4.3],[s*1.28,1.26,-.6]],{high:.95,kick:false,gap:1.2}).rail(F.YELLOW,[[s*1.28,1.26,1.7],[s*1.28,1.26,4.3]],{high:.95,kick:false,gap:1.3})
    for(const e of SIDES){
      buffers(m,s*4.4,s)
      m.near(()=>{for(const y of [.45,.8])m.box(F.STEEL,e*1.2,y,s*4.05,.3,.03,.4,.006)})
      m.box(F.BLACK,e*.8,1.42,s*4.44,.34,.34,.08,.03).put(F.REFLECTOR,facing(flatDisc(.13,12),s>0?0:2).moved(e*.8,1.42,s*4.485))
    }
    for(let i=0;i<8;i++)m.add(kit.place([[i%2?F.BLACK:F.YELLOW,kit.plate([[-.17,-.24],[.17,-.24],[.17+.2,.24],[-.17+.2,.24]],{z1:.012})]],{at:[(i-3.5)*.33,1.04,s*4.405],yaw:s>0?0:Math.PI}))
    for(const at of [-2.6,0,2.6]){
      m.put(F.STEEL,kit.spin([[0,-.07],[.52,-.07],[.52,-.045],[.49,-.03],[.48,.06],[.2,.05],[.14,.09],[0,.09]],fineSides(m)).turned(2,-s*HALF).moved(s*.72,.51,at))
      m.near(()=>m.box(F.DARK_STEEL,s*.95,.5,at,.2,.3,.34,.03))
    }
    m.near(()=>m.bar(F.STEEL,[s*.92,.42,-2.6],[s*.92,.42,2.6],.045,8).axle(F.BLACK,s*1.0,.62,1.3,.2,.02,12))
  }
  m.box(F.CREAM,0,4.02,.55,2.86,.14,2.5,.05).drum(F.DARK_STEEL,.5,3.2,-2.9,.12,.7,fine?14:8)
  m.near(()=>m.add(kit.beacon({r:.09,h:.17,at:[-.8,4.09,.55]})).tube(F.BRASS,[[.7,4.12,.2],[.7,4.17,.2],[.7,4.17,-.25]],.03,8))
  return m
}
