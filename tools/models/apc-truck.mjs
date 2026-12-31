import {F,around,at,bolts,box,brick,circle,cropped,disc,FLAT,pane,plate,ring,rivets,rolled,row,shifted,stand,tube,wall} from './apc-tools.mjs'
import {badge,digits,grabHandle,hinge,lever,reflector,towEye} from './apc-gear.mjs'
import {front,rear,side,span} from './apc-cab.mjs'

// Frame, bed and tailgate of the squad's truck. y=0 is the road, -z the front.
const HUB=.56,DRIVEN=[1.5,2.79],FLOOR=1.22,HEAD=-1.36,TAIL=3.9,LONG=TAIL-HEAD,SIDE=1.215
const solid=(x0,x1,y0,y1,z0,z1)=>brick(FLAT,[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],[x1-x0,y1-y0,z1-z0])
const lying=(x,y,z)=>wall([x,y,z],[0,0,1])
const across=(x,y,z,s=1)=>wall([x,y,z],[s,0,0])

function rails(m){
  m.twice(h=>{
    h.add(F.OWN,solid(.482,.495,.76,1.0,-3.79,3.86),solid(.40,.495,.988,1.0,-3.79,3.86),solid(.40,.495,.76,.772,-3.79,3.86))
    if(h.fine)h.add(F.OWN,...rivets(side(1,.495),[-1.2,-.3,.6,1.2,1.8,2.45,3.1,3.6].flatMap(z=>[[-z,.82],[-z,.94],[-z-.09,.82],[-z-.09,.94]]),.012,.008))
    // Leaf springs with their clamps, dampers and the arms of the axles.
    for(const [z,y] of [[-2.78,.70],[2.145,.70]]){
      const long=z<0?.62:.92
      for(let i=0;i<(h.fine?6:2);i++){
        const l=long*(1-i*.15),drop=i*.017
        h.add(F.DARK_STEEL,tube([[.66,y+.02-drop,z-l],[.66,y-.07-drop,z],[.66,y+.02-drop,z+l]],.012,{n:4,bend:l*.6,k:3}))
      }
      h.add(F.DARK_STEEL,solid(.60,.72,y-.20,y-.02,z-.05,z+.05))
    }
    h.add(F.DARK_STEEL,tube([[.72,HUB,-2.62],[.66,1.0,-2.40]],.032,{n:8}),tube([[.70,.80,-2.50],[.66,1.02,-2.38]],.042,{n:8}))
    for(const z of [-3.62,3.62,-1.98]){
      if(z<-3)continue
      const f=rear(z)
      h.add(F.RUBBER,plate(f,box(.87,1.23,.36,.98),.014,{base:-.006,bevel:.003}))
      h.add(F.STEEL,plate(shifted(f,0,0,.014),box(.87,1.23,.92,.96),.005,{bevel:.002,rim:0}))
      if(h.fine)h.add(F.STEEL,...bolts(f,[[.90,.94,.019],[1.05,.94,.019],[1.20,.94,.019]],.008,.006))
      if(z>0)h.add(F.WHITE,pane(f,box(.90,1.20,.40,.47),.0146))
    }
  })
  for(const z of [-3.5,-1.5,-.35,.8,2.14,3.3])m.add(F.OWN,solid(-.48,.48,.80,.96,z-.04,z+.04))
  for(const z of [-2.78,...DRIVEN]){
    m.add(F.OWN,stand(across(-.88,HUB,z),[[.075,0],[.075,.55],[.17,.74],[.215,.88],[.17,1.02],[.075,1.21],[.075,1.76]],14))
    m.add(F.OWN,stand(lying(0,HUB,z-.24),[[.0,0],[.07,0],[.11,.05],[.16,.12],[.16,.36],[.10,.42],[0,.44]],14))
    if(m.fine)m.add(F.DARK_STEEL,...bolts(wall([0,HUB,z+.19],[0,0,1]),circle(.13,10).map(p=>[...p,0]),.012,.01))
  }
  m.add(F.DARK_STEEL,tube([[0,.62,-.6],[0,HUB,1.26]],.045,{n:10}),tube([[0,HUB,1.74],[0,HUB,2.55]],.045,{n:10}),tube([[0,.66,-1.2],[0,HUB,-2.55]],.04,{n:10}))
  // Engine, gearbox and transfer case close the view between the front wheels.
  m.add(F.OWN,solid(-.30,.30,.60,.98,-3.55,-2.35),solid(-.20,.20,.56,.92,-2.35,-1.5),solid(-.26,.26,.52,.86,-1.0,-.5))
}
function bumper(m){
  const f=front(-3.99)
  m.add(F.OWN,plate(front(-3.87),cropped(-1.25,1.25,.64,.94,.045),.135,{bevel:.012,rim:.03}))
  m.add(F.OWN,plate(shifted(f,0,0,.015),box(-.45,.45,.70,.88),.008,{bevel:.004,rim:.02}))
  digits(m,shifted(f,.16,.79,.0235),'47 201',.10)
  badge(m,shifted(f,-.30,.79,.0238),.065)
  for(const s of [-1,1]){
    // White ends for the driver of the next truck in the dark.
    m.add(F.WHITE,pane(shifted(f,-s*1.09,.79,.0156),box(-.10,.10,-.11,.11)))
    towEye(m,shifted(f,-s*.62,.79,.015),.95)
    m.add(F.DARK_STEEL,tube([[s*1.20,.92,-3.92],[s*1.20,1.24,-3.93]],.008,{n:5}),stand(wall([s*1.20,1.24,-3.93],[0,1,0],[0,0,1]),[[.004,0],[.02,.012],[.02,.028],[0,.04]],10))
  }
  if(m.fine)m.add(F.OWN,...bolts(f,[...row([-.92,.70],[.92,.70],5),...row([-.92,.88],[.92,.88],5)].map(p=>[...p,.015]),.012,.01))
}
// Fuel on the left, tools and air on the right.
function tanks(m){
  const o=[-.98,.76,-1.09],r=.26
  m.add(F.OWN,stand(lying(...o),[[0,0],[r-.03,0],[r,.03],[r,1.31],[r-.03,1.34],[0,1.34]],m.fine?28:12))
  for(const z of [.22,.67,1.12]){
    m.add(F.STEEL,stand(lying(o[0],o[1],o[2]+z-.025),[[r,0],[r+.009,.002],[r+.009,.048],[r,.05]],m.fine?28:12))
    m.add(F.DARK_STEEL,solid(-.70,-.49,.80,.98,o[2]+z-.03,o[2]+z+.03))
    if(m.fine)m.add(F.STEEL,...bolts(across(o[0]-.18,o[1]+.2,o[2]+z,-1),[[0,0]],.012,.03))
  }
  const cap=wall([-1.08,.985,-.72],[-.35,.94,0],[0,0,1])
  m.add(F.OWN,stand(cap,[[.05,-.03],[.05,.03]],14))
  m.add(F.STEEL,disc(shifted(cap,0,0,.03),.058,.022,14,.006))
  if(m.fine)m.add(F.STEEL,tube([[0,0,.052],[0,0,.07],[.05,.03,.07]].map(p=>at(cap,...p)),.006,{n:5}))
  m.add(F.OWN,plate(wall([-1.0,1.045,-.42],[0,1,0],[0,0,-1]),box(-.2,.2,-.46,.30),.0,{base:-.02}))
  if(m.fine)for(let i=0;i<9;i++)m.add(F.OWN,brick(FLAT,[-1.0,1.048,-.80+i*.085],[.36,.007,.02]))
  // Tool chest with two lids.
  const f=side(1,1.20)
  m.add(F.OWN,solid(.80,1.195,.55,.99,-1.14,.10))
  for(const [a,b] of [[-1.12,-.535],[-.505,.08]]){
    m.add(F.OWN,plate(f,span(1,a,b,.57,.97),.018,{base:-.01,bevel:.006}),plate(shifted(f,0,0,.018),span(1,a+.07,b-.07,.64,.90),.006,{bevel:.005,rim:.02}))
    for(const z of [a+.12,b-.12])hinge(m,rolled(shifted(f,-z,.97,.014),Math.PI/2),.08,.012,.035)
    lever(m,shifted(f,-(a+b)/2,.60,.018),.10,.2)
  }
  digits(m,shifted(f,.83,.80,.0245),'47',.12)
  for(const y of [.64,.86]){
    m.add(F.OWN,stand(lying(1.06,y,.20),[[0,0],[.06,.012],[.092,.05],[.092,.57],[.06,.608],[0,.62]],14))
    for(const z of [.32,.70])m.add(F.STEEL,stand(lying(1.06,y,z-.015),[[.092,0],[.0985,.002],[.0985,.028],[.092,.03]],14))
  }
  m.add(F.DARK_STEEL,tube([[1.06,.86,.82],[1.06,.86,.88],[.90,.86,.90],[.50,.90,.90]],.010,{n:6,bend:.03}),solid(.49,1.0,.93,.985,.28,.34),solid(.49,1.0,.93,.985,.67,.73))
}
// Exhaust behind the cab, with a perforated shield, and the spare wheel's rack.
function behindCab(m){
  const x=1.06,z=-1.72,up=wall([x,1.25,z],[0,1,0],[0,0,1])
  m.add(F.DARK_STEEL,tube([[.55,.82,-2.0],[x-.1,.84,-1.9],[x,.95,z],[x,1.25,z]],.05,{n:10,bend:.12}))
  m.add(F.RUSTY,stand(up,[[.05,0],[.10,.04],[.10,.86],[.05,.92],[.05,1.45]],16))
  m.add(F.RUSTY,tube([[x,2.68,z],[x,2.86,z],[x+.05,2.98,z+.10]],.05,{n:10,bend:.1}))
  m.add(F.STEEL,stand(up,[[.125,.10],[.125,.10],[.125,.80],[.119,.80],[.119,.10]],16))
  if(m.fine)for(let k=0;k<8;k++)for(let i=0;i<9;i++){
    const a=(k-1)*.36
    m.add(F.GAP,pane(wall([x+.1262*Math.cos(a),1.39+i*.08,z+.1262*Math.sin(a)],[Math.cos(a),0,Math.sin(a)]),circle(.013,6)))
  }
  for(const y of [1.42,1.98])m.add(F.STEEL,stand(shifted(up,0,0,y-1.25),[[.126,0],[.132,.002],[.132,.028],[.126,.03]],16),solid(x-.35,x-.10,y,y+.03,z-.015,z+.015))
  for(const s of [-1,1])m.add(F.OWN,tube([[-.32+s*.42,1.0,-1.62],[-.32+s*.42,2.20,-1.50]],.028,{n:8}))
  m.add(F.OWN,solid(-1.02,.38,1.02,1.10,-1.80,-1.46),tube([[-.80,2.16,-1.505],[.16,2.16,-1.505]],.024,{n:8}),solid(-.72,.10,1.60,1.72,-1.53,-1.49))
  m.add(F.STEEL,stand(lying(-.32,1.66,-1.80),[[.0,0],[.05,0],[.05,.03],[.022,.03],[.022,.12]],8))
  for(const s of [-1,1])m.add(F.CANVAS,tube([[-.32+s*.38,2.18,-1.50],[-.32+s*.38,2.24,-1.66],[-.32+s*.38,1.70,-1.82],[-.32+s*.38,1.08,-1.80]],.012,{n:4,bend:.06}))
}
function stern(m){
  m.add(F.OWN,plate(rear(3.80),cropped(-1.18,1.18,.86,1.10,.03),.10,{bevel:.008,rim:.03}))
  const f=rear(3.90)
  m.add(F.OWN,plate(shifted(f,0,.86),cropped(-.16,.16,-.14,.14,.03),.018,{bevel:.006}))
  m.add(F.DARK_STEEL,tube([[0,.84,3.91],[0,.84,4.0],[0,.77,4.045],[0,.72,3.99]],.03,{n:8,bend:.05}),tube([[0,.90,3.93],[0,.905,4.02],[0,.84,4.06]],.019,{n:7,bend:.04}))
  if(m.fine)m.add(F.STEEL,...bolts(f,[[-.12,.76,.018],[.12,.76,.018],[-.12,.96,.018],[.12,.96,.018]],.014,.012))
  for(const s of [-1,1]){
    // Lamps in a box behind three bars; the glowing parts are the vehicle's.
    const l=shifted(f,s*.955,.98)
    m.add(F.BLACK,ring(l,cropped(-.17,.17,-.085,.085,.02),cropped(-.15,.15,-.066,.066,.015),.075,{floor:.0,bevel:.004}),pane(l,box(-.15,.15,-.066,.066),.002))
    for(const x of [-.085,.0,.085])m.add(F.OWN,tube([[x,-.105,.0],[x,-.10,.095],[x,.10,.095],[x,.105,.0]].map(p=>at(l,...p)),.007,{n:5,bend:.03}))
    m.add(F.OWN,tube([[-.175,0,.0],[-.17,0,.095],[.17,0,.095],[.175,0,.0]].map(p=>at(l,...p)),.007,{n:5,bend:.03}))
    reflector(m,shifted(f,s*.70,.98,.0),.034)
    towEye(m,shifted(f,s*.40,.92,.0),.8)
  }
  digits(m,shifted(f,-.40,1.045,.0015),'47 201',.075)
}
export function frame(m){
  rails(m)
  bumper(m)
  tanks(m)
  behindCab(m)
  stern(m)
}

// Planks, drop sides in four leaves, benches and the hoops of the tent.
export function bed(m,hoops){
  const planks=m.fine?11:1,wide=2.40/planks
  for(let i=0;i<planks;i++)m.add(F.WOOD,solid(-1.2+i*wide+.004,-1.2+(i+1)*wide-.004,FLOOR-.045,FLOOR-(i%3)*.002,HEAD+.05,TAIL-.01))
  for(const x of m.fine?[-.62,0,.62]:[])m.add(F.STEEL,solid(x-.03,x+.03,FLOOR-.01,FLOOR+.004,HEAD+.06,TAIL-.02))
  for(let i=0;i<8;i++)m.add(F.OWN,solid(-1.2,1.2,FLOOR-.15,FLOOR-.045,HEAD+.2+i*.68,HEAD+.27+i*.68))
  const board=wall([0,0,HEAD],[0,0,-1])
  m.add(F.OWN,plate(board,box(-1.24,1.24,FLOOR-.08,FLOOR+.72),.03,{base:-.03,bevel:.006}),pane(rear(HEAD+.03),box(-1.24,1.24,FLOOR-.08,FLOOR+.72)))
  for(let i=0;i<7;i++)m.add(F.OWN,plate(shifted(board,-1.05+i*.35,FLOOR+.32,.03),cropped(-.05,.05,-.33,.33,.03),.022,{bevel:.016,rim:.01}))
  const leaf=LONG/4
  for(const s of [-1,1]){
    const f=side(s,SIDE)
    m.add(F.OWN,solid(s>0?1.17:-1.255,s>0?1.255:-1.17,FLOOR-.085,FLOOR-.005,HEAD-.03,TAIL+.02))
    m.add(F.OWN,pane(side(-s,-SIDE+.028),span(-s,HEAD,TAIL,FLOOR,FLOOR+.58)))
    for(let i=0;i<4;i++){
      const a=HEAD+i*leaf+.045,b=a+leaf-.09,c=(a+b)/2
      m.add(F.OWN,plate(f,span(s,a,b,FLOOR+.012,FLOOR+.58),.030,{base:-.028,bevel:.006}))
      const g=shifted(f,0,0,.030),X=v=>-s*v
      // Three pressed fields, a rail along the top and hinges at the bottom.
      for(let k=0;k<3;k++){
        const w=(b-a-.12)/3,x=a+.06+(k+.5)*w
        m.add(F.OWN,plate(shifted(g,X(x),FLOOR+.29),cropped(-w/2+.035,w/2-.035,-.175,.175,.03),.010,{bevel:.009,rim:.03}))
      }
      m.add(F.OWN,plate(g,span(s,a,b,FLOOR+.525,FLOOR+.58),.018,{bevel:.007,rim:.01}),plate(g,span(s,a,b,FLOOR+.015,FLOOR+.055),.012,{bevel:.006,rim:.01}))
      for(const z of [a+.2,b-.2])hinge(m,shifted(rolled(shifted(f,X(z),FLOOR-.0,.040),Math.PI/2),0,0),.10,.015,.045)
      if(m.fine)m.add(F.OWN,...rivets(g,[...row([X(a+.03),FLOOR+.1],[X(a+.03),FLOOR+.48],5),...row([X(b-.03),FLOOR+.1],[X(b-.03),FLOOR+.48],5)],.008,.006))
      // Hooks for the ropes of the canvas.
      if(m.fine)for(const z of [a+.13,c,b-.13])m.add(F.DARK_STEEL,tube([[X(z),FLOOR+.40,.03],[X(z),FLOOR+.40,.062],[X(z),FLOOR+.375,.070],[X(z),FLOOR+.36,.058]].map(p=>at(f,...p)),.007,{n:5,bend:.012}))
      if(i===1)digits(m,shifted(g,X(c),FLOOR+.29,.0105),'47',.20)
      if(i===2)badge(m,shifted(g,X(c),FLOOR+.29,.0105),.115)
      if(i===0||i===3){
        m.add(F.WHITE,pane(shifted(f,X(c),FLOOR-.045,.0405),box(-.12,.0,-.022,.022)))
        m.add(F.RED,pane(shifted(f,X(c),FLOOR-.045,.0405),box(.0,.12,-.022,.022)))
      }
    }
    // Posts with their latches.
    for(let i=0;i<5;i++){
      const z=Math.min(TAIL-.04,Math.max(HEAD+.03,HEAD+i*leaf)),p=shifted(f,-s*z,0,0)
      m.add(F.OWN,plate(p,box(-.034,.034,FLOOR-.0,FLOOR+.60),.040,{base:-.03,bevel:.006,rim:.01}))
      if(!m.fine)continue
      m.add(F.STEEL,brick(p,[0,FLOOR+.47,.05],[.17,.035,.014]),brick(p,[0,FLOOR+.47,.066],[.03,.075,.018]))
      m.add(F.DARK_STEEL,tube([[0,FLOOR+.46,.07],[.02,FLOOR+.40,.095],[.02,FLOOR+.33,.085]].map(q=>at(p,...q)),.008,{n:6,bend:.02}))
    }
    // Benches: three slats on folded legs.
    for(const x of [.76,.9,1.04])m.add(F.WOOD,solid(s*x-.052,s*x+.052,FLOOR+.415,FLOOR+.447,HEAD+.12,TAIL-.16))
    for(let i=0;i<6;i++){
      const z=HEAD+.32+i*.92
      m.add(F.DARK_STEEL,solid(s*.90-.19,s*.90+.19,FLOOR+.385,FLOOR+.415,z-.016,z+.016),tube([[s*.75,FLOOR+.39,z],[s*.80,FLOOR,z]],.014,{n:6}),tube([[s*1.05,FLOOR+.39,z],[s*1.0,FLOOR,z]],.014,{n:6}))
    }
  }
  for(let i=0;i<=4;i++){
    const z=HEAD+.04+i*(LONG-.08)/4
    m.add(F.DARK_STEEL,tube(hoops.map(([x,y])=>[x,y,z]),.019,{n:7,caps:false}),tube(hoops.map(([x,y])=>[-x,y,z]),.019,{n:7,caps:false}))
  }
}
// The tailgate hangs in hinges; its inside shows two foot rungs.
export function gate(m){
  const f=rear(TAIL+.02),y0=FLOOR+.02,X=1.2
  m.add(F.OWN,plate(f,box(-X,X,y0,y0+.55),.026,{base:-.026,bevel:.006}))
  const back=wall([0,0,TAIL-.006],[0,0,-1])
  m.add(F.OWN,plate(back,box(-X,X,y0,y0+.55),.003,{bevel:.002}))
  const g=shifted(f,0,0,.026)
  for(const x of [-.90,-.30,.30,.90])m.add(F.OWN,plate(shifted(g,x,y0+.27),cropped(-.25,.25,-.17,.17,.035),.012,{bevel:.010,rim:.03}))
  m.add(F.OWN,plate(g,box(-X,X,y0+.50,y0+.55),.020,{bevel:.007,rim:.01}))
  for(const x of [-1.05,-.6,0,.6,1.05])m.add(F.OWN,plate(g,box(x-.028,x+.028,y0,y0+.55),.022,{bevel:.006,rim:.01}))
  for(const x of [-.6,.6]){
    m.add(F.STEEL,tube([[x-.17,y0+.32,TAIL-.01],[x-.16,y0+.32,TAIL-.05],[x+.16,y0+.32,TAIL-.05],[x+.17,y0+.32,TAIL-.01]],.014,{n:6,bend:.02}))
    m.add(F.STEEL,tube([[x-.17,y0+.14,TAIL-.01],[x-.16,y0+.14,TAIL-.05],[x+.16,y0+.14,TAIL-.05],[x+.17,y0+.14,TAIL-.01]],.014,{n:6,bend:.02}))
  }
  digits(m,shifted(g,-.90,y0+.27,.0125),'47',.17)
  badge(m,shifted(g,.90,y0+.27,.0125),.10)
  for(const s of [-1,1]){
    lever(m,shifted(g,s*1.13,y0+.46,.022),.12,s>0?Math.PI*.5:Math.PI*.5)
    m.add(F.RED,pane(g,box(s*.45-.05,s*.45+.05,y0+.51,y0+.54),.0205))
    m.add(F.WHITE,pane(g,box(s*.33-.05,s*.33+.05,y0+.51,y0+.54),.0205))
  }
  if(m.fine)m.add(F.OWN,...rivets(g,around(-X,X,y0,y0+.50,.02,17,5),.008,.006))
  grabHandle(m,shifted(g,0,y0+.44,.022),.22,.045,.010)
}
