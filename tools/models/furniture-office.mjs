import {F,TAU,CLOTH,SECOND,DARK,HARD,WHITE,WOOD,SCREEN,KEYS,SHADE,COLOUR,PAPER,METAL,numbers} from './rooms-kit.mjs'

// Desks and what stands on them.
export function desk(m){
  m.board(HARD,0,.7265,0,1.6,.027,.8,.004)
  m.board(F.PLASTIC,0,.7115,0,1.59,.003,.79)
  for(const s of [-1,1]){
    m.board(F.DARK_STEEL,s*.74,.36,0,.046,.66,.06,.006).pad(F.DARK_STEEL,s*.74,.018,0,.06,.026,.72,.01,1).board(F.DARK_STEEL,s*.74,.697,0,.05,.025,.7)
    if(m.fine)for(const z of [-.33,.33])m.drum(F.RUBBER,s*.74,0,z,.018,.008,10)
  }
  m.board(F.DARK_STEEL,0,.672,-.2,1.44,.05,.03)
  if(!m.fine)return
  m.board(F.DARK_STEEL,0,.672,.2,1.44,.05,.03)
  // Openings for cables, and the tray below with a strip of sockets.
  for(const s of [-1,1]){
    m.lathe(F.PLASTIC,s*.52,.7395,-.32,[[.034,0],[.034,.003],[.026,.004],[.024,.001],[0,.001]],14)
    m.bar(F.RUBBER,.0045,[[s*.52,.742,-.32],[s*.515,.76,-.31]],5)
  }
  m.profile(F.DARK_STEEL,[[-.36,.66],[-.36,.585],[-.27,.585],[-.27,.64]],-.6,.6).profile(F.DARK_STEEL,[[-.272,.64],[-.272,.587],[-.358,.587],[-.358,.66]],-.6,.6)
  m.board(F.WHITE,.12,.607,-.315,.42,.036,.05,.006)
  for(let i=0;i<5;i++)m.board(i%2?F.PLASTIC:F.GREY,-.03+i*.075,.635,-.315,.032,.03,.036,.005)
  m.cord(F.RUBBER,.004,[[.52,.72,-.32],[.5,.6,-.3],[.42,.57,-.33],[.29,.65,-.32],[.27,.64,-.315]],5,4)
  m.cord(F.RUBBER,.004,[[-.52,.72,-.32],[-.5,.56,-.33],[-.3,.6,-.3],[-.04,.66,-.32],[-.03,.64,-.315]],5,4)
  m.cord(F.PLASTIC,.0055,[[.33,.607,-.32],[.5,.5,-.34],[.66,.32,-.33],[.715,.08,-.3],[.72,.012,-.28]],5,4)
  m.board(HARD,0,.53,-.37,1.42,.34,.018)
}
// Keys as they are laid out: rows of [width, ...] in units of one key.
const ROWS=[[1,1,1,1,1,1,1,1,1,1,1,1,1,2],[1.5,1,1,1,1,1,1,1,1,1,1,1,1,1.5],[1.75,1,1,1,1,1,1,1,1,1,1,1,2.25],[2.25,1,1,1,1,1,1,1,1,1,1,2.75],[1.25,1.25,1.25,6.25,1.25,1.25,1.25,1.25]]
function keyboard(m,x,z,f=F.PLASTIC){
  m.put(x,0,z,[-.05,0,0],()=>{
    m.pad(f,0,.012,0,.44,.014,.138,.006,1)
    if(!m.fine){m.card(KEYS,[-.205,.0205,.058],[.205,.0205,.058],[.205,.0205,-.06],[-.205,.0205,-.06]);return}
    const u=.0188,key=(x0,z0,w)=>{
      const a=[x0+.0009,x0+w*u-.0009,z0+.0009,z0+u-.0009],t=.0026,y=.019,h=.0068
      const p=[[a[0],y,a[3]],[a[1],y,a[3]],[a[1],y,a[2]],[a[0],y,a[2]]],q=[[a[0]+t,y+h,a[3]-t],[a[1]-t,y+h,a[3]-t],[a[1]-t,y+h,a[2]+t*.6],[a[0]+t,y+h,a[2]+t*.6]]
      m.card(DARK,...q)
      for(let i=0;i<3;i++)m.card(DARK,p[i],p[(i+1)%4],q[(i+1)%4],q[i])
    }
    ROWS.forEach((row,j)=>{let at=-.21;for(const w of row){key(at,-.042+j*u,w);at+=w*u}})
    for(let j=0;j<4;j++)for(let i=0;i<3;i++)key(.0745+.076+i*u,-.042+j*u+(j>2?u:0),1)
    for(let i=0;i<12;i++)key(-.21+i*.0245,-.062,.98)
  })
}
function mouse(m,x,z){
  m.pillow(DARK,x,.013,z,.06,.034,.105,.75,12,7)
  if(m.fine)m.put(x,.0265,z-.028,[0,0,TAU/4],()=>m.drum(F.RUBBER,0,-.003,0,.0075,.006,8)).cord(F.RUBBER,.0018,[[x,.01,z-.05],[x-.01,.004,z-.14],[x-.09,.004,z-.24]],4,4)
}
// A screen of w times h whose lower edge stands y above the desk.
function monitor(m,x,y,z,w,h,yaw=0){
  m.put(x,0,z,yaw,()=>{
    const mid=y+h/2
    m.board(F.PLASTIC,0,mid,-.004,w,h,.02,.004)
    m.card(SCREEN,[-w/2+.008,y+.02,.0066],[w/2-.008,y+.02,.0066],[w/2-.008,y+h-.008,.0066],[-w/2+.008,y+h-.008,.0066])
    m.pad(F.PLASTIC,0,mid-.02,-.028,w*.62,h*.6,.032,.014,1)
    m.pad(F.PLASTIC,0,mid-.02,-.05,.11,.11,.03,.01,1).board(F.ALUMINIUM,0,(mid-.02)/2+.004,-.068,.052,mid,.016,.005)
    m.pad(F.ALUMINIUM,0,.007,-.04,.24,.012,.19,.005,1)
    if(!m.fine)return
    for(let i=0;i<9;i++)m.box(F.GAP,0,mid+h*.17+i*.006,-.0445,w*.4,.0025,.001,'zxXyY'.replace('z',''))
    m.box(F.GREEN,w/2-.02,y+.009,.0065,.006,.002,.001).cord(F.RUBBER,.0035,[[.05,mid-.06,-.05],[.06,mid-.17,-.075],[.02,.1,-.085],[.03,.012,-.1],[.09,.005,-.13]],5,4)
    // Notes stuck to the edge.
    m.card(F.YELLOW,[-w/2-.012,y+h*.55,.0075],[-w/2+.05,y+h*.56,.008],[-w/2+.052,y+h*.56+.06,.0072],[-w/2-.01,y+h*.55+.061,.0072])
  })
}
function telephone(m,x,z,yaw){
  m.put(x,0,z,yaw,()=>{
    m.plate(F.PLASTIC,[[0,0],[.19,0],[.19,.02],[0,.062]].map(([a,b])=>[a-.095,b]),-.09,.09)
    m.put(0,.042,-.055,[0,0,-.215],()=>m.pad(F.PLASTIC,-.0,.022,0,.2,.026,.044,.012,1).pad(F.PLASTIC,-.08,.012,0,.05,.028,.05,.01,1).pad(F.PLASTIC,.08,.012,0,.05,.028,.05,.01,1))
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)m.put(-.045+i*.03,.0535-i*.0066,.0+j*.028,[0,0,-.215],()=>m.board(F.GREY,0,0,0,.018,.006,.017,.002))
    m.cord(F.RUBBER,.003,[[-.09,.03,-.06],[-.13,.012,-.02],[-.13,.006,.05],[-.1,.012,.08]],5,5)
  })
}
function penCup(m,x,z){
  m.lathe(F.DARK_STEEL,x,0,z,[[0,.002],[.036,0],[.036,0],[.038,.095],[.038,.095],[.035,.095],[.034,.01],[0,.01]],14)
  const pens=[F.BLUE,F.RED,F.BLACK,F.YELLOW,F.GREEN]
  for(let i=0;i<5;i++)m.put(x,.012,z,[.2*Math.cos(i*2.4),i,.22*Math.sin(i*2.4+.4)],()=>m.drum(pens[i],0,0,0,.004,.13+.01*(i%3),6))
}
function sheets(m,x,z,yaw,n=3){
  for(let i=0;i<n;i++)m.put(x+i*.006,.002+i*.0016,z-i*.004,yaw+(i%2-.5)*.09,()=>m.card(PAPER,[-.105,0,.148],[.105,0,.148],[.105,.0,-.148],[-.105,0,-.148]))
}
function coffee(m,x,z,number=3){
  m.dye(number,()=>{
    m.lathe(COLOUR,x,0,z,[[0,.002],[.03,0],[.037,.006],[.0385,.09],[.0385,.09],[.036,.092],[.0345,.088],[.0335,.02],[0,.018]],18)
    m.bar(COLOUR,.0055,Array.from({length:8},(_,i)=>{const a=-1.25+i/7*2.5;return [x+.036+Math.cos(a)*.026,.047+Math.sin(a)*.03,z]}),6)
  })
  m.lathe(F.SOIL,x,.074,z,[[.0345,0],[0,.0005]],14)
}
export function workset(m){
  monitor(m,0,.135,-.18,.62,.37)
  keyboard(m,-.04,.13)
  m.board(F.CLOTH,.27,.0015,.14,.19,.003,.21).put(0,.003,0,0,()=>mouse(m,.27,.14))
  if(!m.fine)return
  telephone(m,-.52,-.12,.35)
  penCup(m,.42,-.2)
  sheets(m,-.5,.17,.18,3)
  m.put(.52,0,.02,-.2,()=>m.pad(F.BLACK,0,.009,0,.15,.016,.21,.004,1).bar(METAL,.0035,[[.082,.01,-.06],[.082,.01,.075]],6))
}
// Two screens side by side on one arm.
export function worksetTwin(m){
  monitor(m,-.275,.15,-.17,.53,.32,.24)
  monitor(m,.275,.15,-.17,.53,.32,-.24)
  keyboard(m,-.05,.13)
  mouse(m,.27,.14)
  if(!m.fine)return
  coffee(m,.42,.04,5)
  sheets(m,-.52,.14,-.12,4)
  m.pad(F.PLASTIC,.6,.02,-.13,.1,.04,.12,.008,1).box(F.GREEN,.6,.0405,-.09,.03,.001,.006)
}
// A portable computer on a stand, a pad to write on and a desk lamp.
export function worksetLight(m){
  m.put(0,.004,-.06,0,()=>{
    m.pad(F.ALUMINIUM,0,.008,0,.34,.014,.235,.006,1)
    if(m.fine){
      for(let j=0;j<5;j++)for(let i=0;i<13;i++)m.box(DARK,-.142+i*.0236,.0158,-.075+j*.0205,.0205,.0022,.0175,'y')
      m.box(F.GREY,0,.0153,.072,.1,.0006,.062,'y')
    }else m.card(KEYS,[-.15,.0155,.02],[.15,.0155,.02],[.15,.0155,-.09],[-.15,.0155,-.09])
    m.put(0,.014,-.116,[-.3,0,0],()=>m.board(F.ALUMINIUM,0,.115,0,.34,.23,.007,.003).card(SCREEN,[-.16,.014,.0042],[.16,.014,.0042],[.16,.22,.0042],[-.16,.22,.0042]))
  })
  mouse(m,.26,.05)
  // Lamp on two arms.
  m.drum(DARK,-.4,0,-.18,.075,.016,m.n(20,10)).bar(METAL,.006,[[-.4,.016,-.18],[-.46,.24,-.2]],6).bar(METAL,.006,[[-.46,.24,-.2],[-.3,.41,-.08]],6)
  m.put(-.29,.405,-.07,[.45,-.6,.2],()=>m.lathe(DARK,0,-.05,0,[[.062,0],[.06,.02],[.032,.06],[.02,.085],[0,.09]],m.n(18,9)).lathe(SHADE,0,-.046,0,[[.056,0],[0,.004]],m.n(14,8)))
  if(!m.fine)return
  for(const [x,y,z] of [[-.46,.24,-.2],[-.4,.02,-.18]])m.ball(F.BLACK,x,y,z,.012,8)
  sheets(m,.02,.2,.1,2)
  penCup(m,.42,-.16)
  coffee(m,-.24,.14,9)
  for(let i=0;i<4;i++)m.dye(12+i*3,()=>m.board(COLOUR,.5,.014+i*.026,.06,.17-i*.006,.024,.235-i*.01,.002))
}
// Drawers on castors beside the legs.
export function pedestal(m){
  m.board(F.TINT,0,.31,-.004,.4,.5,.5,.004)
  if(!m.fine)return
  for(const [y,h] of [[.468,.135],[.33,.125],[.158,.205]]){
    m.board(F.TINT,0,y,.253,.392,h,.016,.004)
    m.profile(F.DARK_STEEL,[[.262,y+h/2-.012],[.276,y+h/2-.014],[.276,y+h/2-.03],[.27,y+h/2-.03],[.27,y+h/2-.02],[.262,y+h/2-.02]],-.09,.09,{closed:true})
  }
  m.put(.16,.5,.262,[TAU/4,0,0],()=>m.drum(METAL,0,0,0,.009,.004,12))
  for(const x of [-.16,.16])for(const z of [-.2,.2]){
    m.put(x,.024,z,[0,0,TAU/4],()=>m.drum(F.RUBBER,0,-.012,0,.024,.024,10))
    m.board(F.DARK_STEEL,x,.05,z,.034,.014,.04)
  }
  // A folder and a plant pot's saucer have been left on it.
  m.dye(7,()=>m.put(.03,.5665,-.04,.2,()=>m.board(COLOUR,0,.009,0,.23,.018,.31,.003)))
}
// The cloth screen between two desks: frame, feet, notes on pins.
export function divider(m){
  m.board(CLOTH,0,0,0,1.555,.385,.024,.008)
  if(!m.fine)return
  for(const s of [-1,1])m.board(F.ALUMINIUM,s*.784,0,0,.018,.42,.032).board(F.ALUMINIUM,0,s*.202,0,1.55,.016,.032).board(F.DARK_STEEL,s*.62,-.235,0,.05,.06,.05)
  const rnd=numbers(21)
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const x=(rnd()-.5)*1.3,y=(rnd()-.5)*.14,z=s*.0135,w=rnd()<.5?.05:.074,h=rnd()<.5?.05:.105,f=i%3?PAPER:F.YELLOW
    m.card(f,...[[x-s*w,y-h,z],[x+s*w,y-h+.004,z+s*.003],[x+s*w,y+h,z],[x-s*w,y+h,z]])
    m.put(x,y+h-.01,z,[TAU/4*s,0,0],()=>m.drum(F.RED,0,0,0,.005,.008,8))
  }
}
export function roundTable(m){
  m.lathe(HARD,0,.72,0,[[0,0],[.47,0],[.492,.006],[.4995,.015],[.498,.023],[.488,.03],[.488,.03],[0,.03]],40)
  m.lathe(F.DARK_STEEL,0,0,0,[[0,0],[.25,0],[.25,0],[.25,.008],[.235,.016],[.09,.034],[.05,.055],[.036,.09],[.034,.62],[.05,.68],[.15,.705],[.15,.705],[.15,.72],[0,.72]],28)
}
export {monitor,keyboard,mouse,sheets,coffee,penCup}
