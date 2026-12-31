import {F,TAU,DARK,WHITE,WOOD,CLOTH,HARD,SCREEN,SHADE,GARMENT,METAL,numbers,curve} from './rooms-kit.mjs'
import {Goods,G,vessel,bottle,packet,croissant,loaf} from './furniture-goods.mjs'
import {plate,rect} from './kit.mjs'

// What shops and cafes stand on their floors and counters.
export function till(m){
  // Drawer with a lock, a touch screen on a stalk, a printer with its strip.
  m.pad(F.PLASTIC,0,.05,0,.38,.09,.36,.008,1).board(F.PLASTIC,0,.045,.182,.36,.062,.008,.003).box(F.GAP,0,.078,.1866,.37,.0015,.001)
  m.put(.14,.047,.186,[TAU/4,0,0],()=>m.drum(METAL,0,0,0,.009,.004,14).box(F.GAP,0,.0042,0,.0015,.0006,.009,'y'))
  m.bar(F.PLASTIC,[.03,.024,.024],[[0,.09,-.06],[0,.16,-.05],[0,.21,-.01]],12)
  m.put(0,.24,.02,[-.45,0,0],()=>{
    m.pad(F.PLASTIC,0,0,-.004,.31,.225,.022,.008,2).card(SCREEN,[-.142,-.098,.0075],[.142,-.098,.0075],[.142,.1,.0075],[-.142,.1,.0075]).box(F.GREEN,.145,-.104,.0074,.004,.002,.001)
    m.pad(F.PLASTIC,0,.03,-.03,.12,.12,.036,.01,1)
  })
  // The display for the customer, the reader for cards on a curly cord.
  m.put(0,.36,-.09,[.1,Math.PI,0],()=>m.pad(F.PLASTIC,0,0,0,.17,.055,.024,.006,1).box(F.SCREEN,0,0,.0125,.14,.034,.001,'z')).bar(F.PLASTIC,.008,[[0,.2,-.05],[0,.36,-.085]],8)
  m.pad(F.PLASTIC,.135,.135,.06,.09,.085,.13,.012,2).box(F.GAP,.135,.1785,.075,.066,.001,.012,'y').skin(WHITE,3,7,(u,v)=>[.135+(u-.5)*.058,.178+.075*Math.sin(v*1.7),.072+.05*(1-Math.cos(v*1.7))*1.1],{way:[0,0,1],both:true})
  m.put(-.27,.012,.09,[-.2,.3,0],()=>{m.pad(F.PLASTIC,0,.012,0,.078,.024,.165,.008,1).box(F.SCREEN,0,.0246,-.045,.056,.001,.042,'y');for(let i=0;i<12;i++)m.board([F.GREY,F.GREY,F.GREY,F.GREEN][i===11?3:0],-.02+(i%3)*.02,.0255,-.008+(i/3|0)*.0185,.015,.004,.012,.001)})
  const spiral=Array.from({length:70},(_,i)=>{const t=i/69;return [-.27+.1*t+.006*Math.cos(i*1.1),.012+.008*Math.sin(i*1.1)+.01,.01-.1*Math.sin(t*Math.PI)*.6]})
  m.bar(F.RUBBER,.0018,spiral,4,{ends:false})
}
export function espresso(m){
  // Two groups. Body of steel with a rounded back, cups on top behind a rail.
  m.pad(F.STEEL,0,.36,-.06,.68,.2,.38,.03,3).pad(F.STEEL,0,.17,-.18,.64,.2,.12,.012,1).board(F.DARK_STEEL,0,.022,0,.66,.03,.48,.008)
  for(const s of [-1,1])m.pad(F.WOOD,s*.35,.33,-.05,.022,.24,.36,.01,1)
  for(let i=0;i<15;i++)m.board(F.STEEL,-.28+i*.04,.05,.09,.008,.012,.27,.002)
  m.board(F.DARK_STEEL,0,.037,.09,.62,.004,.29)
  for(const s of [-1,1]){
    m.lathe(METAL,s*.16,.19,.11,[[.036,0],[.04,.004],[.042,.03],[.036,.05],[.036,.08],[0,.08]],22)
    // Holder with a wooden grip and two spouts.
    m.lathe(METAL,s*.16,.157,.11,[[0,0],[.024,.002],[.032,.012],[.034,.034],[.034,.036]],20).bar(F.WOOD,[.009,.013,.015,.013],[[s*.16,.175,.142],[s*.16,.168,.19],[s*.165,.162,.25],[s*.168,.158,.285]],10)
    for(const q of [-1,1])m.bar(METAL,.005,[[s*.16,.16,.11],[s*.16+q*.018,.148,.112],[s*.16+q*.02,.136,.112]],7)
    m.lathe(F.WHITE,s*.16,.056,.112,[[0,.002],[.018,0],[.032,.03],[.034,.052],[.031,.052],[.028,.03],[0,.012]],18).lathe(F.SOIL,s*.16,.1,.112,[[.031,0],[0,.0004]],14)
    // Steam lances with their knobs, and a jug below the right one.
    m.bar(METAL,.005,curve([[s*.3,.27,.13],[s*.31,.24,.18],[s*.305,.12,.2],[s*.29,.085,.205]],3),8).put(s*.3,.33,.135,[TAU/4,0,0],()=>m.lathe(F.PLASTIC,0,0,0,[[0,0],[.022,0],[.024,.004],[.021,.02],[0,.022]],16))
    m.put(s*.16,.38,.133,[TAU/4,0,0],()=>m.lathe(METAL,0,0,0,[[.036,0],[.036,.006],[.03,.008]],24).lathe(F.WHITE,0,.004,0,[[.03,0],[0,.0005]],20).box(F.RED,.006,.0052,-.006,.002,.0006,.026,'y'))
  }
  m.lathe(F.STEEL,.29,.055,.15,[[0,.002],[.042,0],[.046,.006],[.04,.07],[.044,.1],[.041,.1],[.036,.07],[.04,.01],[0,.008]],22)
  for(let i=0;i<5;i++)m.put(-.03+i*.015,.33,.131,[TAU/4,0,0],()=>m.drum(i===4?F.RED:F.PLASTIC,0,0,0,.005,.004,10))
  // Cups, upside down in stacks.
  for(let i=0;i<12;i++)for(let k=0;k<(i%3?2:1);k++)m.lathe(F.WHITE,(i%6-2.5)*.1,.465+k*.033,-.14+(i/6|0)*.115,[[.038,0],[.034,.03],[.022,.055],[.02,.06],[0,.06]],16)
  m.bar(METAL,.0045,[[-.32,.46,-.21],[-.32,.51,-.21],[-.32,.51,.11],[.32,.51,.11],[.32,.51,-.21],[.32,.46,-.21]],7)
  for(const x of [-.32,0,.32])m.bar(METAL,.0045,[[x,.455,.11],[x,.51,.11]],6)
}
export function clothesRail(m){
  for(const s of [-1,1]){
    m.bar(F.DARK_STEEL,.013,[[s*.74,.05,0],[s*.74,1.52,0]],10).bar(F.DARK_STEEL,.013,[[s*.74,.055,-.25],[s*.74,.055,.25]],10)
    for(const z of [-.24,.24])m.put(s*.74,.024,z,[0,0,TAU/4],()=>m.drum(F.RUBBER,0,-.011,0,.024,.022,14)).drum(METAL,s*.74,.03,z,.008,.024,8)
    m.ball(F.DARK_STEEL,s*.74,1.525,0,.02,10)
  }
  m.bar(METAL,.0125,[[-.74,1.52,0],[.74,1.52,0]],12).bar(F.DARK_STEEL,.009,[[-.74,.2,0],[.74,.2,0]],8)
  const rnd=numbers(44)
  for(let i=0;i<17;i++){
    const x=(i-8)*.082,long=.62+.36*Math.abs(Math.sin(i*2.3+1)),lean=Math.sin(i*5.1)*.02,wide=.2+.03*Math.sin(i*1.7),kind=i%4
    // Hanger with its hook, then the garment: shoulders, sleeves, hem.
    m.bar(METAL,.0022,curve([[x,1.47,0],[x,1.5,.0],[x,1.532,.012],[x,1.537,-.004],[x,1.523,-.014]],3),5)
    m.bar(F.WOOD,[.006,.01,.006],[[x,1.425,-wide*.93],[x,1.468,0],[x,1.425,wide*.93]],8)
    const cloth=(nu,nv,at)=>m.skin(GARMENT,nu,nv,at)
    m.tone=(i+.5)/17
    cloth(22,14,(u,v)=>{
      const a=u*TAU,s=Math.sin(a),c=Math.cos(a),top=Math.max(0,(v-.86)/.14),span=v>.86?wide*(1-top*.72):wide*(1+(kind===1?.34:.10)*(1-v))
      const y=1.455-long+v*long,fold=.011*Math.sin(c*13+i+v*2)*(1-v*.7)
      return [x+lean*(1-v)+s*(.021+.004*(1-v))*(v>.95?.5:1)+fold,y-(v>.8?.035*Math.abs(c)*(v-.8)/.2:0),Math.sign(c)*Math.pow(Math.abs(c),.62)*span]
    })
    if(kind!==3)for(const s of [-1,1])cloth(9,9,(u,v)=>{
      const a=u*TAU,l=kind===2?.2:.5,r=.036-.012*v
      return [x+Math.sin(a)*r*.55+lean*v+.01*v,1.4-l*v-.02,s*(wide*.95+.035*Math.sin(v*2.2))+Math.cos(a)*r]
    })
    m.tone=null
    // A label on a thread.
    if(i%3===0)m.put(x+.025,1.33-.05*rnd(),wide*.7,[0,TAU/4,.1],()=>m.box(F.CREAM,0,0,0,.032,.052,.001).bar(F.WHITE,.0006,[[0,.026,0],[-.01,.07,0]],3))
  }
}
export function crate(m){
  for(const s of [-1,1]){
    for(const [y,h] of [[.045,.05],[.105,.05],[.16,.03]])m.board(WOOD,0,y,s*.19,.56,h,.011,.002).board(WOOD,s*.28,y,0,.011,h,.37,.002)
    for(const t of [-1,1])m.board(WOOD,t*.265,.09,s*.178,.022,.17,.022,.002)
    for(const t of [-1,1])for(const y of [.045,.105])m.put(t*.265,y,s*.1956,[s*TAU/4,0,0],()=>m.drum(F.STEEL,0,0,0,.003,.0012,6))
  }
  for(let i=0;i<5;i++)m.board(WOOD,0,.008,-.15+i*.075,.55,.009,.06,.001)
  const rnd=numbers(12)
  // Fruit in layers, each turned its own way, with a stalk or a dimple.
  for(let layer=0;layer<2;layer++)for(let i=0;i<(layer?5:6);i++)for(let k=0;k<(layer?3:4);k++){
    const x=(i-(layer?2:2.5))*.089+(k%2)*.02-.01+(rnd()-.5)*.012,z=(k-(layer?1:1.5))*.087+(rnd()-.5)*.012,y=.062+layer*.07+rnd()*.012,r=.043+.004*rnd()
    m.put(x,y,z,[rnd()-.5,rnd()*6,rnd()-.5],()=>m.skin(CLOTH,9,6,(u,v)=>{
      const a=u*TAU,b=(v-.5)*Math.PI*.996,c=Math.cos(b),dip=.011*Math.exp(-c*c*14)
      return [Math.sin(a)*c*r*(1+.02*Math.sin(a*5)),Math.sin(b)*(r-dip)*.96,Math.cos(a)*c*r]
    }).bar(F.WOOD,.0016,[[0,r*.72,0],[.003,r*1.12,.002]],4))
  }
  m.box(F.WHITE,0,.215,-.185,.15,.08,.003).box(F.BLACK,-.01,.225,-.1832,.08,.022,.0006,'zxXyY').box(F.RED,.045,.198,-.1832,.03,.02,.0006,'zxXyY').bar(F.WOOD,.004,[[0,.1,-.187],[0,.18,-.187]],5)
}
// --- counters: boxes from afar, the origin in the middle ---------------------------
export function counterShop(){
  const m=new Goods(),w=1.9,h=.95,d=.62,n=4,W=(w-.06)/n
  m.board(G.UPRIGHT,0,.0,-.01,w-.03,h-.1,d-.05,.004).board(F.BLACK,0,-h/2+.045,-.02,w-.08,.09,d-.1,.003)
  for(let i=0;i<n;i++)panel(m,(i-(n-1)/2)*W,.03,W-.03,h-.2,d/2-.035)
  for(const s of [-1,1])m.board(G.UPRIGHT,s*(w/2-.02),.02,d/2-.022,.04,h-.05,.044,.004)
  m.board(G.PAINT,0,h/2-.028,d/2-.014,w,.05,.034,.012).board(G.PAINT,0,-h/2+.105,d/2-.018,w-.02,.04,.03,.008)
  // Cards in a stand, a bell and jars of sweets.
  const top=h/2+.04
  m.put(w*.3,top,.2,.2,()=>{for(let i=0;i<4;i++)m.put(0,.012+i*.022,-i*.024,[-.3,0,0],()=>m.thing(i*5,.1,()=>m.box(G.SLEEVE,0,.05,0,.15,.1,.0016)));m.board(F.WOOD,0,.008,-.03,.18,.016,.13,.003)})
  m.put(w*.37,top,.22,0,()=>m.lathe(F.BLACK,0,0,0,[[0,0],[.042,0],[.042,.008],[.036,.012],[0,.012]],20).lathe(F.BRASS,0,.012,0,[[.037,0],[.036,.012],[.026,.028],[.01,.036],[.004,.037],[.004,.044],[0,.045]],22))
  m.put(w*.44,top,.03,0,()=>{for(let i=0;i<3;i++)m.lathe(F.CLEAR,0,0,-.1+i*.1,[[0,.002],[.036,0],[.04,.01],[.04,.1],[.03,.115],[.03,.12],[0,.12]],16).lathe(F.STEEL,0,.118,-.1+i*.1,[[.034,0],[.034,.012],[0,.014]],16);for(let i=0;i<24;i++)m.ball([F.RED,F.YELLOW,F.GREEN,F.ORANGE][i%4],.02*Math.sin(i*2.4),.012+.0032*i,-.1+(i%3)*.1+.02*Math.cos(i*2.4),.011,6)})
  return m.parts
}
function panel(m,x,y,w,h,z){
  for(const s of [-1,1])m.board(G.UPRIGHT,x+s*(w/2-.02),y,z+.008,.04,h,.02,.006).board(G.PAINT,x,y+s*(h/2-.02),z+.008,w-.08,.04,.02,.006)
  m.pad(G.UPRIGHT,x,y,z+.003,w-.13,h-.13,.012,.005,1)
}
export function counterBar(){
  const m=new Goods(),w=3.2,h=1,d=.62,n=6,W=(w-.08)/n
  m.board(G.UPRIGHT,0,0,-.02,w-.03,h-.08,d-.07,.004).board(F.BLACK,0,-h/2+.05,-.03,w-.08,.1,d-.12,.003)
  for(let i=0;i<n;i++)panel(m,(i-(n-1)/2)*W,.03,W-.05,h-.24,d/2-.05)
  for(let i=0;i<=n;i++)m.board(G.UPRIGHT,(i-n/2)*W,.02,d/2-.03,.045,h-.06,.05,.006)
  m.board(G.PAINT,0,h/2-.03,d/2-.022,w,.055,.05,.016).board(G.PAINT,0,-h/2+.12,d/2-.028,w-.02,.045,.045,.012)
  // A rail for the feet and hooks for bags.
  m.bar(F.BRASS,.019,[[-w/2+.06,-h/2+.17,d/2+.13],[w/2-.06,-h/2+.17,d/2+.13]],14)
  for(let i=0;i<5;i++){const x=(i-2)*(w-.4)/4;m.bar(F.BRASS,.011,[[x,-h/2+.12,d/2-.02],[x,-h/2+.13,d/2+.1],[x,-h/2+.17,d/2+.13]],8).ball(F.BRASS,x,-h/2+.17,d/2+.13,.026,12)}
  for(let i=0;i<4;i++)m.bar(F.BRASS,.005,curve([[(i-1.5)*.8,h/2-.09,d/2-.02],[(i-1.5)*.8,h/2-.12,d/2+.02],[(i-1.5)*.8,h/2-.1,d/2+.05]],3),7)
  // Glasses, a stand with cakes under a dome, menus and a jar for tips.
  const top=h/2+.04
  m.put(-w*.02,top,.06,0,()=>{
    m.lathe(F.CERAMIC,0,0,0,[[0,0],[.07,0],[.06,.01],[.02,.03],[.018,.07],[.03,.085],[.15,.092],[.155,.1],[0,.1]],32)
    for(let i=0;i<7;i++)m.put(0,.1,0,i/7*TAU,()=>i%2?loaf(m,i,0,.13,.066,.05,.066):croissant(m,i,0,.13,.8,0))
    m.lathe(F.CLEAR,0,.1,0,[[.142,0],[.142,.08],[.12,.135],[.06,.168],[0,.174]],30).ball(F.CLEAR,0,.288,0,.014,10)
  })
  m.put(w*.12,top,.14,0,()=>{for(let i=0;i<6;i++)m.lathe(F.CLEAR,(i%3)*.082,0,-(i/3|0)*.082,[[0,.004],[.028,0],[.035,.12],[.033,.12],[.026,.008],[0,.008]],14)})
  m.put(-w*.16,top,.16,.15,()=>{m.board(F.WOOD,0,.012,0,.16,.022,.05,.004);m.thing(3,.21,()=>m.box(G.LABEL,0,.125,0,.148,.21,.002,'y'),.02)})
  m.put(-w*.42,top,.1,0,()=>vessel(m,G.CHINA,11,0,0,.12,[.04,.05,.052,.046,.05],18))
  return m.parts
}
