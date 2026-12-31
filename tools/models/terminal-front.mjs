import {F,SIDES,TAU,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps} from './terminal-kit.mjs'

// The walls of glass of the hall, the gallery behind them and what stands on the floor
// inside. The glass itself is a part of the game; outside is -z here.
const W=12.48,SPRING=7.9,HALF=W/2-.3,HEAD=2.95,GAP=1.75
const top=x=>SPRING+3.2*(1-(2*x/W)**2)
const sort=(a,b)=>a<b?[a,b]:[b,a]

function wall(door){
  const m=model(),step=2.08
  // Mullions: a cap and a seal outside, a deep box with a flange inside.
  for(let i=-2;i<=2;i++){
    const x=i*step,foot=Math.abs(x)<GAP&&door?HEAD+.25:0,y=top(x)-.02
    m.slab(F.DARK_STEEL,x-.045,x+.045,foot,y,-.092,-.036,.014)
    m.crate(F.RUBBER,x-.06,x+.06,foot,y,-.036,-.026)
    m.crate(F.RUBBER,x-.06,x+.06,foot,y,.026,.036)
    m.slab(F.DARK_STEEL,x-.035,x+.035,foot,y,.036,.2,.006)
    m.slab(F.DARK_STEEL,x-.06,x+.06,foot,y,.2,.216,.005)
    m.crate(F.GAP,x-.037,x+.037,foot,y,.11,.118)
    if(!foot){
      m.slab(F.STEEL,x-.1,x+.1,.0,.02,.03,.3,.004)
      m.add(bolts([-.07,.07].flatMap(a=>[.09,.25].map(b=>[x+a,.02,b])),[0,1,0],.013))
    }
  }
  const runs=(y,a=HALF)=>door&&y<HEAD?[[-a,-GAP-.13],[GAP+.13,a]]:[[-a,a]]
  for(const y of [HEAD,5.45,SPRING])for(const [a,b] of runs(y)){
    m.slab(F.DARK_STEEL,a,b,y-.032,y+.032,-.08,-.036,.01)
    m.crate(F.RUBBER,a,b,y-.045,y+.045,-.036,-.026)
    m.crate(F.RUBBER,a,b,y-.045,y+.045,.026,.036)
    m.slab(F.DARK_STEEL,a,b,y-.028,y+.028,.036,.14,.006)
  }
  // Panes meet in black joints between the mullions, held by steel spiders.
  for(let i=-3;i<3;i++){
    const x=(i+.5)*step
    if(Math.abs(x)>HALF-.2)continue
    const low=door&&Math.abs(x)<GAP?HEAD:.14
    for(const z of [-.0275,.0275])m.crate(F.RUBBER,x-.008,x+.008,low,top(x)-.05,z-.002,z+.002)
    for(const y of [4.2,6.7]){
      for(const s of [-.0275,.0275])m.crate(F.RUBBER,x-step/2,x+step/2,y-.008,y+.008,s-.002,s+.002)
      m.add(spider().at({at:[x,y,0]}))
      m.rod(F.STEEL,[x-step/2,y,.18],[x+step/2,y,.18],.011,8)
    }
    m.rod(F.STEEL,[x,4.2,.18],[x,6.7,.18],.009,8)
    m.rod(F.STEEL,[x,6.7,.18],[x,top(x)-.05,.1],.009,8)
  }
  sill(m,runs(0),door)
  // Two rows of small squares, so that nobody walks into the glass.
  for(const y of [1.05,1.55])for(const [a,b] of runs(0))for(let x=a+.12;x<b-.08;x+=.13)
    m.crate(F.WHITE,x-.02,x+.02,y-.02,y+.02,-.0275,.0275,'x+x-y+y-')
  // The frame below the vault.
  const wide=W-.6,xs=steps(-wide/2,wide/2,24),arch=x=>SPRING+.02+3.2*(1-(2*x/wide)**2)
  const bend=(finish,z0,z1,h)=>{
    m.put(finish,facing(sheet(xs,[0,1],(x,v)=>[x,arch(x)-h,z0+(z1-z0)*v]),[0,-1,0]))
    for(const [z,s] of [[z0,-1],[z1,1]])m.put(finish,facing(sheet(xs,[0,1],(x,v)=>[x,arch(x)-h+(h+.05)*v,z]),[0,0,s]))
  }
  bend(F.DARK_STEEL,-.09,-.034,.07);bend(F.DARK_STEEL,.034,.17,.07);bend(F.RUBBER,-.034,-.026,.085);bend(F.RUBBER,.026,.034,.085)
  return m
}
function spider(){
  const m=model()
  m.put(F.STEEL,k.disc(.045,.12,.2,16),k.disc(.03,.2,.222,12))
  for(const [x,y] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
    m.put(F.STEEL,k.tubeMesh([[x*.03,y*.03,.16],[x*.09,y*.09,.13],[x*.135,y*.135,.085]],t=>.022-.007*t,{n:8,caps:'round'}))
    m.put(F.STEEL,k.disc(.03,.026,.05,12).moved(x*.14,y*.14,0),k.disc(.013,.05,.09,8).moved(x*.14,y*.14,0))
    m.put(F.STEEL,k.disc(.032,.026,.036,12).turned(1,Math.PI).moved(x*.14,y*.14,0))
  }
  return m
}
// The foot of the glass: a kick plate and a drain outside, a heater below a grille inside.
function sill(m,runs,door){
  for(const [a,b] of runs){
    m.slab(F.STEEL,a,b,0,.14,-.1,-.03,.012)
    m.slab(F.DARK_STEEL,a,b,0,.14,.03,.2,.008)
    m.crate(F.GAP,a,b,.002,.006,-.32,-.12)
    for(const z of [-.325,-.115])m.slab(F.STEEL,a,b,0,.014,z-.012,z+.012,.003)
    for(let x=a+.03;x<b;x+=.06)m.crate(F.STEEL,x-.009,x+.009,.004,.012,-.32,-.12,'y-')
    m.crate(F.GAP,a,b,.002,.006,.24,.52)
    for(const z of [.235,.525])m.slab(F.ALUMINIUM,a,b,0,.016,z-.014,z+.014,.003)
    for(let i=0;i<7;i++)m.crate(F.ALUMINIUM,a,b,.004,.014,.262+i*.036,.278+i*.036,'y-')
  }
}
export const front=()=>wall(false)
export function door(){
  const m=wall(true)
  // The portal: rounded posts and a head that holds the motor.
  for(const s of SIDES){
    const x=s*(GAP+.06)
    m.slab(F.ORANGE,x-.075,x+.075,0,HEAD+.02,-.22,.22,.022)
    m.slab(F.ALUMINIUM,...sort(s*(GAP-.018),s*(GAP-.012)),.02,HEAD-.02,-.17,.17,.003)
    m.slab(F.STEEL,x-.085,x+.085,0,.16,-.23,.23,.01)
    m.add(k.place([[F.GLOSS_BLACK,k.plate(k.rect(.09,.15,.012),{z0:0,z1:.014,bevel:.004})],[F.GREEN,k.disc(.024,.014,.022,16)],[F.STEEL,k.border(k.rect(.1,.16,.015),k.rect(.086,.146,.01),{z0:0,z1:.016})]],{out:[0,0,-1],at:[x,1.05,-.22]}))
  }
  m.slab(F.ORANGE,-GAP-.135,GAP+.135,HEAD,HEAD+.26,-.26,.26,.025)
  m.slab(F.ALUMINIUM,-GAP*2-.1,GAP*2+.1,HEAD-.13,HEAD+.02,-.2,-.07,.008)
  m.crate(F.GAP,-GAP*2-.08,GAP*2+.08,HEAD-.135,HEAD-.128,-.155,-.1)
  m.slab(F.LAMP,-GAP+.1,GAP-.1,HEAD-.012,HEAD-.004,.02,.07,.002)
  for(const s of SIDES){
    m.put(F.GLOSS_BLACK,k.pod([0,HEAD+.05,s*.275],[.3,.09,.07],.6,14,8))
    m.put(F.RED_LENS,k.disc(.01,0,.008,8).turned(1,s>0?0:Math.PI).moved(.1,HEAD+.06,s*.31))
  }
  // Two leaves stand open on their rails: slim frames, seals, bar handles and a lock.
  for(const s of SIDES){
    const c=s*(GAP+.95),z=-.12,leaf=model()
    leaf.slab(F.ALUMINIUM,-.86,.86,.02,.13,-.028,.028,.006)
    leaf.slab(F.ALUMINIUM,-.86,.86,2.56,2.66,-.028,.028,.006)
    for(const e of SIDES)leaf.slab(F.ALUMINIUM,...sort(e*.86,e*.81),.02,2.66,-.028,.028,.006)
    leaf.crate(F.RUBBER,-s*.872-.012,-s*.872+.012,.03,2.64,-.02,.02)
    leaf.crate(F.RUBBER,-.85,.85,.004,.022,-.012,.012)
    for(const e of SIDES)leaf.add(k.place(k.grabHandle({w:.9,r:.016,stand:.055}),{roll:Math.PI/2,out:[0,0,e],at:[-s*.72,1.15,e*.02]}))
    leaf.add(k.place([[F.STEEL,k.disc(.028,0,.012,16)],[F.GAP,crate(-.004,.004,-.013,.013,.012,.0125,'z-')]],{out:[0,0,-1],at:[-s*.78,.075,-.028]}))
    leaf.put(F.ORANGE,crate(-.8,.8,1.28,1.32,-.027,.027,'x+x-y+y-'))
    m.add(leaf.at({at:[c,0,z]}))
  }
  // A mat in its frame takes the dirt off the shoes.
  m.crate(F.CARPET,-GAP+.02,GAP-.02,.002,.014,-1.25,1.25,'y-')
  for(let i=0;i<48;i++)m.crate(F.ALUMINIUM,-GAP+.05+i*.0716,-GAP+.066+i*.0716,.006,.019,-1.24,1.24,'y-')
  for(const s of SIDES){
    m.slab(F.STEEL,...sort(s*GAP,s*(GAP-.03)),0,.02,-1.28,1.28,.004)
    m.slab(F.STEEL,-GAP,GAP,0,.02,s*1.265-.015,s*1.265+.015,.004)
  }
  m.crate(F.GAP,-GAP*2,GAP*2,.016,.021,-.135,-.105,'y-')
  // The green sign above the way out, for those inside.
  m.add(exit().at({at:[0,HEAD+.58,.3]}))
  return m
}
function exit(){
  const m=model()
  m.put(F.GREEN,k.plate(k.rect(.62,.26,.02),{z0:.02,z1:.05,bevel:.006}))
  m.put(F.WHITE,k.border(k.rect(.66,.3,.03),k.rect(.61,.25,.02),{z0:0,z1:.056,bevel:.006}))
  const man=(...p)=>m.put(F.WHITE,k.tubeMesh(p.map(([x,y])=>[x,y,.051]),.011,{n:6,flat:1}))
  m.put(F.WHITE,k.disc(.02,.05,.056,12).moved(-.05,.075,0))
  man([-.06,.045],[-.09,-.02]);man([-.09,-.02],[-.05,-.05],[-.06,-.1]);man([-.09,-.02],[-.13,-.055],[-.17,-.055]);man([-.06,.04],[-.02,.01],[.01,.03]);man([-.065,.04],[-.115,.03],[-.13,-.005])
  m.put(F.WHITE,k.border(k.rect(.13,.21,0,1,.17,0),k.rect(.1,.19,0,1,.17,-.006),{z0:.05,z1:.054}),k.plate([[.26,-.02],[.2,-.02],[.2,-.05],[.15,0],[.2,.05],[.2,.02],[.26,.02]],{z0:.05,z1:.056}))
  for(const s of SIDES)m.rod(F.STEEL,[s*.24,.14,.02],[s*.24,.32,-.02],.008,6)
  return m
}

// ---- the gallery: a slab with a clad soffit, planks above and a rail of glass ----
export function gallery(){
  const m=model(),half=W/2-.01,y0=3.55,y1=3.89,z0=-2.7,z1=2.7
  m.crate(F.GAP,-half,half,y0+.03,y0+.035,z0+.05,z1)
  for(let i=0;i<10;i++)for(let j=0;j<8;j++){
    const x=-half+.02+i*1.244,z=z0+.1+j*.65
    m.put(F.OWN,slab(x,x+1.226,y0,y0+.028,z,z+.634,.006))
  }
  m.slab(F.DARK_STEEL,-half,half,y0-.01,y1+.01,z0-.02,z0+.09,.01)
  m.crate(F.LAMP,-half,half,y0+.05,y0+.062,z0-.023,z0-.019)
  for(const y of [y0+.04,y0+.09])m.crate(F.GAP,-half,half,y-.004,y+.004,z0-.022,z0-.019)
  for(let i=0;i<34;i++)for(let j=0;j<3;j++){
    const long=2*half/3,z=z0+.1+i*.153,x=-half+j*long+(i%3)*.4
    m.put(F.WOOD,crate(Math.max(-half,x+.003),Math.min(half,x+long-.003),y1,y1+.022+.001*((i*5+j)%3),z+.003,z+.15,'y-'))
  }
  // The rail: glass in a shoe, pairs of buttons, a round bar on brackets.
  const z=z0+.08
  m.slab(F.ALUMINIUM,-half,half,y1,y1+.11,z-.045,z-.014,.005)
  m.slab(F.ALUMINIUM,-half,half,y1,y1+.11,z+.014,z+.045,.005)
  m.put(F.STEEL,pipe([[-half,y1+.99,z],[half,y1+.99,z]],.03,14))
  for(let i=0;i<9;i++){
    const x=-half+.3+i*1.48
    m.slab(F.STEEL,x-.022,x+.022,y1+.02,y1+.95,z+.03,z+.045,.004)
    m.rod(F.STEEL,[x,y1+.94,z+.038],[x,y1+.98,z],.01,6)
    for(const y of [.35,.7])for(const e of SIDES)m.put(F.STEEL,k.disc(.026,.014,.03,12).turned(1,e>0?0:Math.PI).moved(x,y1+y,z))
    m.crate(F.RUBBER,x+.735,x+.745,y1+.1,y1+.93,z-.027,z+.027)
  }
  // Round columns with a foot, a groove and a head.
  for(const s of SIDES){
    m.put(F.OWN,k.spin([[.17,.05],[.17,2.9],[.165,2.9],[.165,2.92],[.17,2.92],[.17,3.3],[.24,3.5],[.24,3.56]],28).moved(s*4.1,0,-1.7))
    m.put(F.STEEL,k.spin([[.21,0],[.21,.03],[.185,.05],[.176,.16],[.17,.16]],28).moved(s*4.1,0,-1.7))
  }
  m.slab(F.ALUMINIUM,-2.86,2.86,y0-.045,y0+.01,-.74,-.71,.004);m.slab(F.ALUMINIUM,-2.86,2.86,y0-.045,y0+.01,-.49,-.46,.004)
  for(const x of [-4.6,-1.6,1.6,4.6])for(const v of [-2.1,1]){
    m.add(k.place([[F.WHITE,k.turn([[.1,0],[.1,.012],[.085,.016],[.076,-.02]],20)],[F.LAMP,k.disc(.076,-.022,-.012,16)]],{out:[0,-1,0],at:[x,y0,v]}))
    m.add(k.place([[F.CHROME,k.turn([[.035,0],[.03,.012],[.012,.014],[.012,.04],[0,.04]],10)],[F.STEEL,k.disc(.024,.05,.054,10)]],{out:[0,-1,0],at:[x+.62,y0,v+.32]}))
  }
  m.add(exit().at({at:[0,y0-.36,z0+.35],yaw:Math.PI}),exit().at({at:[0,y0-.36,z0+.4]}))
  return m
}
export {exit,sort}
