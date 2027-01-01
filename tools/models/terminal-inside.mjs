import {F,SIDES,TAU,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps,wheel} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'

// What stands on the floor of the hall: a pair of check-in desks with the belt
// between them, seats in rows, nested trolleys. Each in the frame of its prop.
const HALF=Math.PI/2

export function screen(w,h,{stand=.16,lit=F.SCREEN}={}){
  const m=model()
  m.put(F.BLACK,k.plate(k.rect(w,h,.012),{z0:-.012,z1:.012,bevel:.004,back:true}).moved(0,stand+h/2,0),k.plate(k.rect(w*.5,h*.5,.03),{z0:0,z1:.02,bevel:.01}).turned(1,Math.PI).moved(0,stand+h/2,-.01))
  m.put(lit,k.plate(k.rect(w-.022,h-.026),{z0:.012,z1:.0128}).moved(0,stand+h/2+.003,0))
  m.put(F.DARK_STEEL,k.tubeMesh([[0,.01,-.03],[0,stand*.6,-.035],[0,stand+h*.4,-.022]],.014,{n:8}),k.spin([[.09,0],[.09,.008],[.08,.014],[0,.014]],20).moved(0,0,-.02))
  return m
}
export function keyboard(){
  const m=model()
  m.put(F.PLASTIC,slab(-.21,.21,0,.014,-.07,.07,.004))
  for(let j=0;j<5;j++)for(let i=0;i<15;i++)if(j||i<4||i>10||i===7)
    m.put(F.BLACK,crate(-.2+i*.0268,-.2+i*.0268+.0225,.014,.021,.058-j*.0262-.0215,.058-j*.0262,'y-'))
  m.put(F.BLACK,crate(-.092,.068,.014,.021,.0365,.058,'y-'))
  m.put(F.PLASTIC,k.pod([.29,.014,.01],[.06,.032,.1],.8,10,6))
  return m
}
function printer(){
  const m=model()
  m.put(F.GREY,k.plate(k.rounded([[-.1,0],[.1,0],[.1,.13],[.02,.17],[-.1,.17]],.018),{z0:-.09,z1:.09,bevel:.008,back:true}).turned(1,HALF))
  m.crate(F.GAP,-.07,.07,.1,.108,.1,.104);m.put(F.WHITE,slab(-.055,.055,.098,.1,.09,.18,.0005).turned(0,.25).moved(0,.026,0))
  m.put(F.GREEN,k.disc(.004,0,.003,8).moved(.07,.075,.1))
  return m
}
export function chair(color=F.CLOTH){
  const m=model()
  for(let i=0;i<5;i++){
    const a=i/5*TAU
    m.put(F.PLASTIC,k.tubeMesh([[0,.1,0],[Math.sin(a)*.16,.095,Math.cos(a)*.16],[Math.sin(a)*.29,.065,Math.cos(a)*.29]],t=>.02-.006*t,{n:6}),
      k.spin([[.0,-.012],[.026,-.012],[.026,.012],[0,.012]],10).turned(2,HALF).turned(1,a).moved(Math.sin(a)*.29,.028,Math.cos(a)*.29))
  }
  m.put(F.CHROME,rod([0,.1,0],[0,.45,0],.022,12));m.put(F.PLASTIC,k.spin([[.03,.1],[.034,.12],[.034,.3],[.03,.31]],12))
  m.put(color,k.pod([0,.49,0],[.48,.1,.47],.35,20,8),k.pod([0,.86,.225],[.43,.5,.09],.4,18,10).turned(0,.0))
  m.put(F.PLASTIC,pipe([[0,.44,0],[0,.43,.24],[0,.72,.27]],.018,8,.06))
  for(const s of SIDES){m.put(F.PLASTIC,pipe([[s*.2,.44,.05],[s*.28,.46,.05],[s*.28,.68,.05]],.013,6,.03),k.pod([s*.28,.69,.03],[.06,.03,.25],.6,10,5))}
  return m
}
// A belt between two walls: rollers at its ends, slats of rubber, a motor below.
export function belt(w,long,{pitch=.11}={}){
  const m=model()
  m.put(F.RUBBER,crate(-w/2,w/2,-.012,0,-long/2,long/2))
  for(let z=-long/2+pitch/2;z<long/2;z+=pitch)m.put(F.PLASTIC,crate(-w/2+.01,w/2-.01,0,.004,z-.012,z+.012,'y-'))
  for(const e of SIDES)m.put(F.STEEL,k.spin([[0,-w/2],[.05,-w/2],[.05,w/2],[0,w/2]],16).turned(2,HALF).moved(0,-.05,e*long/2))
  return m
}
export function desk(){
  const m=model()
  for(const s of SIDES){
    const x=s*1.2
    // Passengers stand at -z. The body has a plinth, a lit joint, panels and a skirt of steel.
    m.slab(F.BLACK,x-.8,x+.8,0,.1,-1,-.4,.004)
    m.slab(F.WHITE,x-.85,x+.85,.11,1.06,-1.05,-.38,.03)
    m.slab(F.STEEL,x-.86,x+.86,.11,.27,-1.062,-.9,.012)
    m.crate(F.LAMP,x-.84,x+.84,.985,1,-1.053,-1.045)
    for(const v of [-.28,.28])m.crate(F.GAP,x+v-.003,x+v+.003,.27,.98,-1.0515,-1.04)
    m.put(F.WOOD,k.plate(k.rounded([[-.9,-.42],[.9,-.42],[.9,.42],[-.9,.42]],.07,5),{z0:0,z1:.045,bevel:.012,back:true}).turned(0,-HALF).moved(x,1.1,-.7))
    m.slab(F.ALUMINIUM,x-.8,x+.8,1.06,1.1,-1.02,-.4,.004)
    // A higher shelf for the passports, on glass.
    m.put(F.WOOD,slab(x-.62,x+.62,1.285,1.31,-1.06,-.86,.008))
    for(const e of [-.5,.5])m.put(F.STEEL,rod([x+e,1.14,-.96],[x+e,1.29,-.96],.012,8))
    m.crate(F.OWN,x-.3,x+.3,.52,.75,-1.0535,-1.049);m.put(F.WHITE,k.disc(.075,1.0535,1.056,24).turned(1,Math.PI).moved(x,.635,0))
    m.add(screen(.5,.31).at({at:[x-.05,1.145,-.62]}),keyboard().at({at:[x-.05,1.145,-.42]}),printer().at({at:[x+.45*s,1.145,-.6]}))
    m.put(F.WHITE,crate(x-.42,x-.21,1.145,1.152,-.52,-.22+.0,'y-'),crate(x-.44,x-.25,1.152,1.157,-.5,-.24,'y-'))
    m.add(chair().at({at:[x,0,.12],yaw:.35*s}))
    // The phone and its cord.
    m.put(F.BLACK,slab(x-s*.64-.08,x-s*.64+.08,1.145,1.18,-.62,-.42,.01),k.tubeMesh([[x-s*.64-.05,1.2,-.6],[x-s*.64-.05,1.215,-.52],[x-s*.64-.05,1.2,-.44]],t=>.016+.008*Math.abs(2*t-1)**3,{n:8,caps:'round'}))
    m.add(k.cable({from:[x-s*.64-.05,1.19,-.44],to:[x-s*.4,1.15,-.4],drop:.02,r:.004}))
  }
  scales(m)
  back(m)
  gantry(m)
  return m
}
function scales(m){
  // The scale for the bags lies between the desks, its belt runs through a gate of rubber.
  m.slab(F.STEEL,-.33,.33,.02,.2,-1.32,1,.01)
  m.add(belt(.52,1.1).at({at:[0,.4,-.72]}),belt(.52,1.05).at({at:[0,.42,.42]}))
  for(const s of SIDES){
    m.slab(F.STEEL,...sort(s*.29,s*.34),.08,.52,-1.3,1,.008)
    m.put(F.RUBBER,crate(...sort(s*.285,s*.345),.52,.545,-1.31,1))
    for(let i=0;i<7;i++)m.add(k.screw({at:[s*.341,.46,-1.15+i*.34],out:[s,0,0],r:.009}))
    m.slab(F.STEEL,...sort(s*.3,s*.36),.0,.09,-1.2,-1.08);m.slab(F.STEEL,...sort(s*.3,s*.36),.0,.09,.8,.92)
  }
  m.slab(F.STEEL,-.34,.34,.08,.4,-1.32,-1.29,.006);m.add(k.place(stripesOf(.62,.09),{out:[0,0,-1],at:[0,.33,-1.322]}))
  // Its display looks at both sides.
  m.put(F.STEEL,rod([.32,.5,-.35],[.32,1.32,-.35],.018,10))
  for(const e of SIDES)m.add(k.place([[F.BLACK,k.plate(k.rect(.2,.1,.012),{z0:0,z1:.03,bevel:.006})],[F.RED_LENS,k.plate(k.rect(.15,.045),{z0:.03,z1:.031})]],{out:[0,0,e],at:[.32,1.36,-.35]}))
}
const stripesOf=(w,h)=>{
  const list=[[F.YELLOW,k.plate(k.rect(w,h),{z0:0,z1:.002})]],n=8,step=w/n
  for(let i=0;i<n;i++)list.push([F.BLACK,k.plate([[-w/2+i*step,-h/2],[-w/2+(i+.45)*step,-h/2],[-w/2+Math.min(n,i+.95)*step,h/2],[-w/2+(i+.5)*step,h/2]],{z0:.002,z1:.003})])
  return list
}
function back(m){
  // Panels of the wall behind, with a hatch for the belt and a rail of steel.
  const z=.98
  m.slab(F.TINT,-2.3,2.3,0,3,z,1.12,.012)
  for(const x of [-1.53,-.77,0,.77,1.53])m.crate(F.GAP,x-.005,x+.005,.12,2.98,z-.0015,z+.002)
  for(const y of [1.02,2.03])m.crate(F.GAP,-2.28,2.28,y-.005,y+.005,z-.0015,z+.002)
  m.slab(F.STEEL,-2.3,2.3,0,.12,z-.02,z,.004);m.slab(F.STEEL,-2.3,2.3,1.0,1.04,z-.014,z,.004)
  m.slab(F.STEEL,-.42,.42,.36,1.06,z-.03,z+.01,.008);m.crate(F.GAP,-.36,.36,.4,1,z-.034,z-.028)
  for(let i=0;i<9;i++)m.crate(F.RUBBER,-.355+i*.0795,-.355+i*.0795+.074,.44,.99,z-.045-.006*(i%2),z-.038-.006*(i%2))
  for(const s of SIDES){
    // Leaflets, a screen with rows and a fire point.
    m.add(k.place([[F.BLACK,k.plate(k.rect(1.02,.6,.02),{z0:0,z1:.05,bevel:.01})],[F.SCREEN,k.plate(k.rect(.96,.54),{z0:.05,z1:.051})],
      ...[0,1,2,3,4].map(i=>[i?F.WHITE:F.AMBER_LENS,k.plate(k.rect(i?.5-.07*(i%3):.7,.03,0,1,i?-.17-.03*(i%2):-.07,.19-i*.09),{z0:.051,z1:.052})])],{out:[0,0,-1],at:[s*1.2,1.95,z-.002]}))
    m.add(k.place(k.extinguisher({h:.46}),{out:[0,0,-1],at:[s*2.08,.35,z-.09]}))
    m.slab(F.WHITE,s*2.08-.09,s*2.08+.09,1.14,1.32,z-.008,z,.002);m.crate(F.RED,s*2.08-.078,s*2.08+.078,1.152,1.308,z-.0095,z-.006)
  }
}
function gantry(m){
  // The sign above: a box of folded steel with lamps, on two round posts with a foot.
  m.slab(F.DARK_STEEL,-2.32,2.32,2.7,3.1,.135,.27,.014)
  for(const y of [2.7,3.1])m.slab(F.ALUMINIUM,-2.33,2.33,y-.012,y+.012,.1,.28,.004)
  for(const s of SIDES)m.slab(F.ALUMINIUM,...sort(s*2.3,s*2.335),2.69,3.11,.1,.28,.004)
  for(const x of [-1.6,-.8,0,.8,1.6]){
    m.put(F.STEEL,pipe([[x,3.1,.2],[x,3.2,.16],[x,3.2,-.12]],.009,6,.06))
    m.add(k.place([[F.BLACK,k.cup(.12,.06,.05)],[F.LAMP,k.plate(k.rect(.1,.04),{z0:-.012,z1:-.01})]],{out:[0,-.75,.66],at:[x,3.19,-.13]}))
  }
  for(const s of SIDES){
    const x=s*2.1
    m.put(F.STEEL,k.spin([[.1,0],[.1,.012],[.045,.03],[.036,.05],[.036,2.7]],18).moved(x,0,.2))
    m.add(bolts([[.07,0],[-.07,0],[0,.07],[0,-.07]].map(([a,b])=>[x+a,.012,.2+b]),[0,1,0],.011))
    m.add(k.place(k.camera({kind:'bullet'}),{out:[-s*.3,-.2,-1],at:[x,2.66,.12]}))
  }
}

// ---- eight seats back to back on one beam ----
export function seats(){
  const m=model()
  m.slab(F.DARK_STEEL,-1.62,1.62,.325,.395,-.06,.06,.012)
  for(const s of SIDES){
    const x=s*1.3
    // Cast feet that spread to both sides.
    m.put(F.ALUMINIUM,k.tubeMesh(k.curve([[x,.02,-.5],[x,.05,-.36],[x,.16,-.14],[x,.33,0]],5),t=>.02+.022*t,{n:10,caps:'round'}),
      k.tubeMesh(k.curve([[x,.02,.5],[x,.05,.36],[x,.16,.14],[x,.33,0]],5),t=>.02+.022*t,{n:10,caps:'round'}))
    for(const e of SIDES)m.put(F.PLASTIC,k.spin([[.032,0],[.032,.018],[.02,.026],[0,.026]],12).moved(x,0,e*.48))
    m.slab(F.PLASTIC,s*1.62-.012,s*1.62+.012,.315,.405,-.07,.07,.008)
  }
  for(const e of SIDES){
    for(const x of [-1.2,-.4,.4,1.2]){
      const one=seat()
      m.add(one.at({at:[x,0,0],yaw:e>0?0:Math.PI}))
    }
    for(const x of [-1.6,-.8,0,.8,1.6]){
      m.put(F.ALUMINIUM,pipe([[x,.36,e*.1],[x,.4,e*.2],[x,.64,e*.2],[x,.665,e*.27],[x,.665,e*.52]],.014,8,.05))
      m.put(F.PLASTIC,k.pod([x,.676,e*.4],[.052,.028,.26],.55,8,4))
    }
  }
  // Sockets for the telephones in the beam between the seats.
  for(const x of [-.8,.8]){
    m.slab(F.PLASTIC,x-.09,x+.09,.395,.45,-.05,.05,.01)
    for(const e of SIDES)for(const u of [-.045,.045])m.put(F.WHITE,crate(x+u-.026,x+u+.026,.404,.44,...sort(e*.05,e*.052)));
  }
  return m
}
// One seat that looks along +z: a shell of holed steel with two cushions in their piping.
function seat(){
  const m=model(),w=.33
  const curve=k.curve([[0,.405,.56],[0,.43,.5],[0,.425,.32],[0,.41,.16],[0,.47,.075],[0,.7,.04],[0,.96,-.005],[0,1.0,-.03]],5)
  const shell=(lift,half,out)=>facing(sheet(steps(-half,half,4),steps(0,curve.length-1,curve.length-1),(x,v)=>{
    const i=Math.min(curve.length-2,Math.max(0,Math.floor(v))),t=v-i,[a,b]=[curve[i],curve[i+1]],n=[-(b[2]-a[2]),b[1]-a[1]],l=Math.hypot(...n)||1
    const dy=-(b[2]-a[2])/l,dz=(b[1]-a[1])/l,cup=.03*(x/half)**4
    return [x,a[1]+(b[1]-a[1])*t+dy*(lift+cup),a[2]+(b[2]-a[2])*t+dz*(lift+cup)]
  }),out)
  m.put(F.ALUMINIUM,shell(0,w,[0,1,1]),shell(-.012,w,[0,-1,-1]))
  for(const s of SIDES)m.put(F.ALUMINIUM,k.tubeMesh(curve.map(([,y,z])=>[s*w,y+.012,z+.006]),.011,{n:6}))
  m.put(F.OWN,k.pod([0,.455,.315],[.6,.085,.43],.3,16,5),k.pod([0,0,0],[.58,.4,.07],.32,16,6).turned(0,-.14).moved(0,.745,.075))
  // Seams across the cushions.
  for(const z of [.2,.43])m.put(F.GAP,k.tubeMesh([[-.27,.494,z],[0,.4985,z],[.27,.494,z]],.0035,{n:4}))
  for(const y of [.66,.84])m.put(F.GAP,k.tubeMesh([[-.26,y,.112-(y-.745)*.14],[.26,y,.112-(y-.745)*.14]],.0035,{n:4}))
  return m
}

// ---- trolleys pushed into each other ----
export function trolleys(n=6){
  const m=model(),one=trolley()
  for(let i=0;i<n;i++)m.add(one.at({at:[0,0,(i-(n-1)/2)*.34]}))
  return m
}
function trolley(){
  const m=model(),bar=(path,r=.013,n=6,bend=.06)=>m.put(F.STEEL,pipe(path,r,n,bend))
  for(const s of SIDES){
    bar([[s*.2,.14,-.42],[s*.3,.2,.1],[s*.3,.24,.42],[s*.29,1.02,.5]],.015)
    bar([[s*.27,.3,.4],[s*.24,.27,-.34],[s*.22,.42,-.4]],.008)
    m.add(wheel(.075,.036,{nuts:0,n:14,tread:false,rim:F.PLASTIC}).at({at:[s*.3,.075,.42]}))
    m.put(F.STEEL,crate(s*.3-.03,s*.3+.03,.1,.2,.4,.44))
  }
  m.add(wheel(.06,.034,{nuts:0,n:12,tread:false,rim:F.PLASTIC}).at({at:[0,.06,-.4]}))
  bar([[-.2,.14,-.42],[.2,.14,-.42]],.013)
  for(let i=0;i<7;i++)m.put(F.STEEL,rod([-.27+i*.09,.285,.4],[-.22+i*.0733,.26,-.36],.0045,5))
  for(let i=0;i<5;i++)m.put(F.STEEL,rod([-.28,.35+i*.12,.425+.012*i],[.28,.35+i*.12,.425+.012*i],.0045,5))
  for(let i=0;i<8;i++)m.put(F.STEEL,rod([-.27+i*.077,.3,.42],[-.27+i*.077,.86,.475],.0045,5))
  // The basket for hand luggage, the bar with its brake.
  for(let i=0;i<9;i++)m.put(F.STEEL,pipe([[-.25+i*.0625,.98,.44],[-.25+i*.0625,.8,.4],[-.25+i*.0625,.8,.24],[-.25+i*.0625,.93,.2]],.004,4))
  for(const [y,z] of [[.98,.44],[.8,.4],[.8,.24],[.93,.2]])m.put(F.STEEL,rod([-.26,y,z],[.26,y,z],.006,5))
  m.put(F.TINT,k.tubeMesh([[-.3,1.035,.5],[.3,1.035,.5]],.022,{n:12,caps:'round'}))
  m.put(F.PLASTIC,k.tubeMesh([[-.2,1.0,.55],[.2,1.0,.55]],.01,{n:6}),slab(-.07,.07,1.005,1.075,.48,.52,.012))
  m.put(F.BLUE,k.plate(k.rect(.42,.17,.02),{z0:0,z1:.006,back:true}).turned(0,.1).moved(0,.62,.452))
  return m
}
