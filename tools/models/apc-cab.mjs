import {F,around,at,bolts,box,brick,circle,cropped,disc,inset,pane,plate,ring,rivets,rolled,row,shifted,stand,tube,wall} from './apc-tools.mjs'
import {aerial,axe,badge,blackout,digits,extinguisher,grabHandle,headlamp,hinge,lever,louvre,shovel} from './apc-gear.mjs'

// Cab of the squad's truck: folded and riveted sheet over the front axle, two
// flat panes in rubber, doors on outer hinges. y=0 is the road, -z the front.
const LOW=.98,BELT=1.80,EAVE=2.66,TOP=2.78,FRONT=-3.86,BACK=-1.94
export const side=(s,x=1.21)=>wall([s*x,0,0],[s,0,0])
export const front=(z=FRONT)=>wall([0,0,z],[0,0,-1])
export const rear=z=>wall([0,0,z],[0,0,1])
export const span=(s,z0,z1,y0,y1)=>s>0?box(-z1,-z0,y0,y1):box(z0,z1,y0,y1)
const flip=([x,y,z])=>[-x,y,z]
export function facet(points){
  let n=[0,0,0]
  const c=[0,1,2].map(k=>points.reduce((s,p)=>s+p[k],0)/points.length)
  points.forEach((p,i)=>{
    const q=points[(i+1)%points.length]
    n=n.map((v,k)=>{const a=(k+1)%3,b=(k+2)%3;return v+p[a]*q[b]-p[b]*q[a]})
  })
  const f=wall(c,n,Math.abs(n[1])>.9*Math.hypot(...n)?[0,0,-1]:[0,1,0])
  return [f,points.map(p=>[f.u,f.v].map(a=>a.reduce((s,x,j)=>s+x*(p[j]-c[j]),0)))]
}
const sheetOf=(m,points,thick=.006)=>m.add(F.OWN,plate(...facet(points),thick,{bevel:.004,rim:.05,base:-.03}))
// Up to the belt the sides are upright, above it they lean in a little.
const upper=s=>wall([s*1.19,(BELT+EAVE)/2,0],[s*.9989,.0464,0])
const screen=wall([0,(BELT+EAVE)/2,(FRONT-3.68)/2],[0,.2049,-.9788])

export function cab(m){
  const A=[1.10,LOW,FRONT],B=[1.10,BELT,FRONT],C=[1.21,LOW,-3.72],D=[1.21,BELT,-3.72],E=[1.04,EAVE,-3.68],G=[1.17,EAVE,-3.56]
  const H=[.98,TOP,-3.56],I=[1.07,TOP,-3.46],J=[1.21,LOW,BACK],K=[1.21,BELT,BACK],L=[1.17,EAVE,BACK],M=[1.07,TOP,BACK]
  sheetOf(m,[flip(A),flip(B),B,A])
  sheetOf(m,[flip(B),flip(E),E,B])
  sheetOf(m,[flip(E),flip(H),H,E])
  sheetOf(m,[flip(H),flip(I),flip(M),M,I,H])
  m.add(F.OWN,plate(rear(BACK),[[-1.21,LOW],[1.21,LOW],[1.21,BELT],[1.17,EAVE],[1.07,TOP],[-1.07,TOP],[-1.17,EAVE],[-1.21,BELT]],.006,{base:-.03}))
  m.add(F.OWN,pane(wall([0,LOW,0],[0,-1,0],[0,0,-1]),[[-1.10,-FRONT],[1.10,-FRONT],[1.21,3.72],[1.21,-BACK],[-1.21,-BACK],[-1.21,3.72]]))
  // The opening for the wheel, with a lip and a dark well behind it.
  const r=.66,y0=.56,z0=-2.78,a0=Math.asin((LOW-y0)/r),arc=Array.from({length:m.fine?15:7},(_,i,n=m.fine?14:6)=>{const a=a0+(Math.PI-2*a0)*i/n;return [r*Math.cos(a),y0+r*Math.sin(a)]})
  for(const s of [-1,1]){
    const X=v=>-s*v,f=side(s),flat=([x,y,z])=>[X(z),y]
    for(const list of [[A,B,D,C],[B,E,G,D],[E,H,I,G],[G,I,M,L]])sheetOf(m,s>0?list:[...list].reverse().map(flip))
    m.add(F.OWN,plate(f,[flat(C),...arc.map(([z,y])=>[X(z0-z),y]),flat(J),flat(K),flat(D)],.006,{bevel:.004,base:-.03}))
    sheetOf(m,s>0?[D,G,L,K]:[D,G,L,K].reverse().map(flip))
    const lip=arc.map(([z,y])=>[s*1.215,y,z0+z])
    m.add(F.RUBBER,tube(lip,.022,{n:6,caps:true}))
    for(let i=1;i<arc.length;i++){
      const [p,q]=[arc[i-1],arc[i]],mid=[(p[0]+q[0])/2,(p[1]+q[1])/2],d=[z0+mid[0],mid[1]]
      const n=[0,y0-mid[1],-mid[0]],w=Math.hypot(p[0]-q[0],p[1]-q[1])
      m.add(F.BLACK,pane(wall([s*1.0,d[1],d[0]],n,[1,0,0]),box(-w/2,w/2,-.21,.21)))
    }
    m.add(F.BLACK,pane(wall([s*.79,0,0],[s,0,0]),span(s,z0-r,z0+r,.6,y0+r)))
    door(m,s)
    beside(m,s)
  }
  face(m)
  above(m)
  if(!m.fine)return
  for(const s of [-1,1]){
    const f=side(s),X=v=>-s*v
    m.add(F.OWN,...rivets(f,[...row([X(-3.66),1.02],[X(-3.66),1.76],9),...row([X(-1.98),1.02],[X(-1.98),1.76],9),...row([X(-2.36),1.03],[X(-2.36),1.76],9)].map(p=>[...p,.006]),.0075,.005))
    m.add(F.OWN,...rivets(upper(s),row([X(-1.98),-.39],[X(-1.98),.39],9).map(p=>[...p,.006]),.0075,.005))
  }
  m.add(F.OWN,...rivets(screen,[...row([-1.02,.40],[1.02,.40],16)].map(p=>[...p,.006]),.007,.005))
}

function pillow(m,f,o,z=.006,wide=.034){
  if(!m.fine){m.add(F.WINDOW,pane(f,o,z+.002));m.add(F.RUBBER,ring(f,inset(o,-wide),o,z+.006,{floor:z}));return}
  m.add(F.RUBBER,ring(f,inset(o,-wide),o,z+.016,{floor:z+.002,bevel:.007}))
  m.add(F.STEEL,ring(shifted(f,0,0,z+.013),inset(o,-wide*.62),inset(o,-wide*.38),.0045,{bevel:.0015}))
  m.add(F.WINDOW,pane(f,o,z+.006))
}
function door(m,s){
  const X=v=>-s*v,f=side(s),u=upper(s),z=[-3.55,-2.40],h=(EAVE-BELT)/2
  // The gap around the leaf shows its black seal.
  m.add(F.GAP,plate(f,span(s,z[0]-.014,z[1]+.014,1.286,BELT),.008,{bevel:0,rim:0}),plate(u,span(s,z[0]-.014,z[1]+.014,-h,h-.04),.008,{bevel:0,rim:0}))
  m.add(F.OWN,plate(f,span(s,...z,1.30,BELT+.001),.022,{base:.004,bevel:.006}),plate(u,span(s,...z,-h-.001,h-.054),.022,{base:.004,bevel:.006}))
  const leaf=shifted(f,0,0,.022),pressed=shifted(leaf,X(-2.98),1.52)
  m.add(F.OWN,plate(pressed,cropped(-.42,.42,-.15,.13,.03),.008,{bevel:.007,rim:.03}))
  const glass=s>0?box(X(-2.50),X(-3.22),-.33,.29):box(X(-3.22),X(-2.50),-.33,.29),small=s>0?box(X(-3.28),X(-3.47),-.33,.29):box(X(-3.47),X(-3.28),-.33,.29)
  for(const o of [glass,small])pillow(m,u,cropped(Math.min(o[0][0],o[1][0]),Math.max(o[0][0],o[1][0]),-.33,.29,.035),.022,.03)
  for(const y of [1.38,1.72])hinge(m,shifted(f,X(z[0]-.02),y,.016),.13,.017,.06)
  // Handle in a pressed bowl, the lock below it.
  const g=shifted(leaf,X(-2.55),1.70)
  m.add(F.BLACK,plate(g,cropped(-.085,.085,-.035,.035,.02),.002,{bevel:0,rim:0}))
  m.add(F.DARK_STEEL,tube([[-.07,0,.003],[-.06,0,.036],[.06,0,.036],[.07,0,.003]].map(p=>at(g,...p)),.0105,{n:7,bend:.02,k:3}))
  if(m.fine){
    m.add(F.STEEL,disc(shifted(leaf,X(-2.52),1.63),.014,.007,12))
    m.add(F.OWN,...rivets(leaf,around(...(s>0?[2.40,3.55]:[-3.55,-2.40]),1.30,1.80,.025,9,5),.0065,.0045))
  }
  digits(m,shifted(pressed,X(-.18),-.01,.0082),'47',.13)
  badge(m,shifted(pressed,X(.20),-.01,.0085),.075)
}
// Steps, rails, mirrors and what is clamped behind the door.
function beside(m,s){
  const X=v=>-s*v,f=side(s),u=upper(s)
  for(const [y,z,w] of [[.62,-3.52,.40],[.94,-3.50,.36]]){
    m.add(F.OWN,plate(wall([s*1.14,y,z],[0,1,0],[0,0,-1]),box(-.13,.13,-w/2,w/2),.0,{base:-.045,bevel:.008}))
    m.add(F.GAP,...(m.fine?[-1,0,1]:[]).flatMap(i=>[-1,0,1].map(k=>pane(wall([s*1.14+i*.07,y+.001,z+k*.11],[0,1,0],[0,0,-1]),circle(.022,8)))))
    m.add(F.OWN,pane(wall([s*1.14,y-.045,z],[0,-1,0],[0,0,-1]),box(-.13,.13,-w/2,w/2)))
  }
  for(const z of [-3.68,-3.36])m.add(F.OWN,tube([[s*1.10,1.0,z],[s*1.10,.60,z]],.014,{n:6}))
  m.add(F.OWN,tube([[s*1.21,1.34,-2.27],[s*1.272,1.36,-2.27],[s*1.255,2.42,-2.27],[s*1.19,2.44,-2.27]],.0135,{n:7,bend:.04,k:3}))
  // Two mirrors on a frame of tube.
  const a=[s*1.17,2.50,-3.62],b=[s*1.45,2.46,-3.80],c=[s*1.45,1.80,-3.80],d=[s*1.21,1.76,-3.70]
  m.add(F.DARK_STEEL,tube([a,b,c,d],.0125,{n:7,bend:.06,k:3}),tube([[s*1.20,2.12,-3.62],[s*1.45,2.10,-3.80]],.010,{n:6}))
  for(const [y,h] of [[2.22,.36],[1.92,.17]]){
    const g=wall([s*1.45,y,-3.785],[-s*.12,0,1])
    m.add(F.BLACK,plate(g,cropped(-.105,.105,-h/2,h/2,.03),.024,{base:-.03,bevel:.014,rim:0}),pane({...g,u:g.u.map(x=>-x),n:g.n.map(x=>-x),o:at(g,0,0,-.03)},cropped(-.105,.105,-h/2,h/2,.03)))
    m.add(F.CHROME,pane(g,cropped(-.088,.088,-h/2+.016,h/2-.016,.022),.0245))
  }
  if(s<0){
    louvre(m,shifted(u,X(-2.17),.10,.006),.24,.42,9,{deep:.03,rim:.025})
    m.on(rolled(shifted(f,X(-2.135),1.42,.006),Math.PI/2),h=>axe(h,wall([0,0,0],[0,0,1]),.66))
  }else{
    m.on(rolled(shifted(u,X(-2.10),-.02,.006),-Math.PI/2),h=>shovel(h,wall([0,0,0],[0,0,1]),.98))
    extinguisher(m,shifted(f,X(-2.16),1.08,.006))
  }
}
function face(m){
  const f=front(),x=.60
  // Grille: a frame, a dark net and bars that stand out.
  const g=shifted(f,0,1.36,.006)
  m.add(F.OWN,ring(g,cropped(-x-.05,x+.05,-.27,.27,.04),cropped(-x,x,-.22,.22,.03),.035,{bevel:.009,floor:-.02}))
  m.add(F.GAP,pane(g,box(-x,x,-.22,.22),.001))
  if(m.fine)for(let i=0;i<34;i++)m.add(F.DARK_STEEL,brick(g,[-x+.018+i*.0353,0,.008],[.006,.44,.005]))
  for(let i=0;i<7;i++)m.add(F.OWN,m.fine?plate(shifted(g,0,-.18+i*.06,.012),box(-x,x,-.017,.017),.026,{bevel:.008,rim:.006}):brick(g,[0,-.18+i*.06,.02],[x*2,.03,.026]))
  for(const k of [-.3,.3])m.add(F.OWN,brick(g,[k,0,.022],[.022,.44,.03]))
  // The flap above it for oil and water, with locks and handles to climb by.
  const flap=shifted(f,0,1.71,.006)
  m.add(F.GAP,plate(flap,box(-.72,.72,-.062,.062),.002,{bevel:0,rim:0}))
  m.add(F.OWN,plate(flap,box(-.708,.708,-.052,.052),.014,{base:.0,bevel:.006,rim:.03}))
  for(const k of [-.5,.5])lever(m,shifted(flap,k,0,.014),.09,k>0?Math.PI:0)
  for(const k of [-.82,.82])grabHandle(m,shifted(f,k,1.70,.006),.20,.055,.0105)
  badge(m,shifted(f,-.90,1.54,.0065),.085)
  digits(m,shifted(f,.90,1.54,.0065),'47',.11)
  for(const s of [-1,1]){
    // Lamps in deep bowls behind two bars, indicators above them.
    const l=shifted(f,-s*.845,1.22,.006)
    m.add(F.OWN,plate(l,cropped(-.15,.15,-.14,.14,.03),.03,{bevel:.010,rim:.02}))
    headlamp(m,shifted(l,0,0,.03),.098,.075)
    for(const k of [-.055,.055])m.add(F.OWN,tube([[-.15,k,.02],[-.14,k,.135],[.14,k,.135],[.15,k,.02]].map(p=>at(l,...p)),.0095,{n:6,bend:.05,caps:false}))
    m.add(F.OWN,tube([[0,-.15,.02],[0,-.13,.128],[0,.13,.128],[0,.15,.02]].map(p=>at(l,...p)),.0095,{n:6,bend:.05,caps:false}))
    if(m.fine)m.add(F.OWN,...bolts(l,[[-.125,.115,.03],[.125,.115,.03],[-.125,-.115,.03],[.125,-.115,.03]],.008,.007))
    blackout(m,shifted(f,-s*.66,1.055,.006),.036)
    // Windscreen: one flat pane on each side of a post, wiper below.
    const w=shifted(screen,-s*.52,-.005,0),o=cropped(-.455,.455,-.335,.325,.04)
    pillow(m,w,o,.006,.042)
    if(m.fine){
      const p=[-s*-.10,-.405]
      m.add(F.DARK_STEEL,disc(shifted(w,...p,.006),.02,.026,10))
      m.add(F.BLACK,tube([at(w,...p,.03),at(w,p[0]+s*.10,-.22,.05),at(w,p[0]+s*.17,-.10,.034)],.0075,{n:5,bend:.06}))
      m.add(F.RUBBER,tube([at(w,p[0]+s*.05,-.33,.022),at(w,p[0]+s*.29,.13,.022)],.009,{n:4}))
      m.add(F.BLACK,tube([at(w,p[0]+s*.08,-.27,.032),at(w,p[0]+s*.17,-.10,.036),at(w,p[0]+s*.26,.07,.032)],.006,{n:4}))
    }
  }
  if(m.fine)m.add(F.OWN,...rivets(f,[...row([-1.05,1.80-.03],[-1.05,1.02],8),...row([1.05,1.80-.03],[1.05,1.02],8),...row([-.95,1.02],[.95,1.02],15)].map(p=>[...p,.006]),.0075,.005))
}
function above(m){
  // Peak over the panes on three brackets.
  const v=wall([0,2.69,-3.80],[0,.97,-.24],[0,-.24,-.97])
  m.add(F.OWN,plate(v,cropped(-1.02,1.02,-.08,.16,.04),.008,{base:-.008,bevel:.003}),pane({...v,u:v.u.map(x=>-x),n:v.n.map(x=>-x),o:at(v,0,0,-.008)},cropped(-1.02,1.02,-.08,.16,.04)))
  for(const x of [-.9,0,.9])m.add(F.OWN,brick(v,[x,.02,-.03],[.02,.2,.05]))
  // Ring of the roof hatch with its lid, for whoever keeps a look-out.
  const f=wall([0,TOP+.006,-2.62],[0,1,0],[0,0,-1]),r=.40
  m.add(F.OWN,disc(f,r*1.12,.035,m.fine?36:14,.01),disc(shifted(f,0,0,.035),r,.022,m.fine?36:14,.008))
  m.add(F.RUBBER,stand(shifted(f,0,0,.03),[[r*1.02,0],[r*1.035,.012],[r*1.0,.018]],m.fine?36:14))
  for(const x of [-.2,.2])hinge(m,rolled(shifted(f,x,-r*.98,.05),Math.PI/2),.12,.017,.05)
  grabHandle(m,shifted(f,0,.14,.057),.2,.05,.010)
  lever(m,shifted(f,0,-.05,.057),.13,.6)
  if(m.fine)m.add(F.OWN,...bolts(f,circle(r*1.07,20).map(p=>[...p,.035]),.009,.008))
  // Pressed ribs, marker lamps and an aerial.
  const roof=wall([0,TOP+.006,0],[0,1,0],[0,0,-1])
  for(const x of [-.80,-.62,.62,.80])m.add(F.OWN,plate(shifted(roof,x,2.7),cropped(-.03,.03,-.62,.62,.02),.012,{bevel:.010,rim:.01}))
  for(const x of [-.72,-.24,.24,.72]){
    const l=wall([x,2.725,-3.615],[0,.707,-.707])
    m.add(F.BLACK,disc(l,.036,.014,14))
    m.add(F.AMBER_LENS,stand(l,[[.028,.014],[.026,.028],[.014,.036],[0,.038]],12))
  }
  aerial(m,[-.98,TOP+.006,-2.08],1.3,[-.08,.16])
}
