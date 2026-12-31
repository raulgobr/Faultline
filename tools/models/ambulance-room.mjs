import {Mesh,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {FLOOR} from '../../src/game/ambulance.js'
import {at,bend,circle,gather,grow,lettering,outline,place,tubeMesh,vent} from './ambulance-parts.mjs'
import {bar,border,box,cable,camera,disc,dome,extinguisher,grabHandle,plate,rect,screw,spin,tube,well} from './kit.mjs'

// The room behind the rear doors: cupboards with glazed fronts and supplies,
// drawers, a worktop with instruments, seats with belts, rails and lamps.
// Walls are drawn in their own frame: x along the wall, y up, z into the room.
const CEILING=2.6,Z0=-1,Z1=3.18
const LEFT=x=>({at:[x,0,0],out:[1,0,0]}),RIGHT=x=>({at:[x,0,0],out:[-1,0,0]})
const collect=()=>{
  const parts=[]
  return {parts,on:(where,...lists)=>{for(const list of lists)parts.push(...place(list,where))}}
}
// Goods on a shelf, always the same ones.
const chance=seed=>{const x=Math.sin(seed*91.7)*43758.5;return x-Math.floor(x)}
const GOODS=[F.WHITE,F.BLUE,F.CREAM,F.RED,F.WHITE,F.GREEN,F.ORANGE,F.WHITE,F.GREY]
function goods(x0,x1,y,depth,seed,high=.15){
  const parts=[]
  for(let x=x0,i=0;x<x1-.05;i++){
    const w=.05+.08*chance(seed+i),h=high*(.5+.5*chance(seed+i*3.1)),kind=chance(seed+i*7.7)
    if(x+w>x1)break
    if(kind<.25)parts.push([F.CLEAR,spin([[w*.36,0],[w*.36,h*.75],[w*.16,h*.86],[w*.16,h],[0,h]],10).moved(x+w/2,y,-depth*.4)],[GOODS[i%9],spin([[w*.37,h*.2],[w*.37,h*.55]],10).moved(x+w/2,y,-depth*.4)])
    else parts.push([GOODS[Math.floor(chance(seed+i*5.3)*9)],box(w,h,depth*.6,[x+w/2,y+h/2,-depth*.42],.004)],[F.WHITE,plate(rect(w*.6,h*.3),{z0:0,z1:.001}).moved(x+w/2,y+h*.55,-depth*.12)])
    x+=w+.008
  }
  return parts
}

// ---- Cupboards along the left wall
export function fit(){
  const {parts,on}=collect(),wall=LEFT(-1)
  // Upper row: x runs forward (-z), so the rear end is at -2.35.
  const A=-2.35,B=.95,units=5,wide=(B-A)/units,D=.3,y0=2.03,y1=2.49,front=LEFT(-1+D)
  on(front,[[F.OWN,border(rect(B-A,y1-y0,.02,3,(A+B)/2,(y0+y1)/2),rect(B-A-.05,y1-y0-.05,.01,2,(A+B)/2,(y0+y1)/2),{z0:-D,z1:0,bevel:.006})]])
  on(wall,[[F.OWN,plate(rect(B-A,y1-y0,0,1,(A+B)/2,(y0+y1)/2),{z0:0,z1:.004})]])
  // The end that one sees from the street is closed.
  on({at:[-1+D/2,0,-A],out:[0,0,1]},[[F.OWN,plate(rect(D,y1-y0,.01,2,0,(y0+y1)/2),{z0:-.01,z1:.004,bevel:.003})]],at(vent(.14,.07),0,2.12,.004))
  for(let i=0;i<units;i++){
    const x0=A+wide*i,x1=x0+wide,mid=(x0+x1)/2
    if(i)on(front,[[F.OWN,box(.018,y1-y0-.04,D-.01,[x0,(y0+y1)/2,-D/2],.003)]])
    on(front,[[F.OWN,box(wide-.02,.012,D-.05,[mid,2.255,-D/2],.003)]],goods(x0+.03,x1-.03,2.262,D,i*9+1,.17),goods(x0+.03,x1-.03,2.058,D,i*9+4.4,.16))
    for(const k of [0,1]){
      const a=[k?mid-.012:x0+.012,k?x1-.012:mid+.012,y0+.03,y1-.03],z=k?.004:-.008
      on(front,[[F.ALUMINIUM,border(outline(a,.006,2),outline(grow(a,-.014),.004,2),{z0:z-.004,z1:z+.004,bevel:.0015})],[F.CLEAR,plate(outline(grow(a,-.013)),{z0:z-.001,z1:z})]],
        [[F.BLACK,box(.014,.07,.012,[k?a[0]+.02:a[1]-.02,2.26,z+.008],.004)]])
    }
    on(front,[[[F.RED,F.BLUE,F.GREEN,F.YELLOW,F.ORANGE][i],plate(rect(.16,.022,.004,2,mid,y0+.012),{z0:0,z1:.004,bevel:.001})]])
  }
  lower(on,A,B)
  bulkhead(on)
  return gather(parts)
}
function lower(on,A,B){
  const D=.39,front=LEFT(-1+D),y0=FLOOR+.07,y1=1.4,units=5,wide=(B-A)/units
  on(front,[[F.OWN,box(B-A,y1-y0,D-.02,[(A+B)/2,(y0+y1)/2,-D/2-.01],.006)],[F.BLACK,box(B-A-.02,.08,D-.06,[(A+B)/2,FLOOR+.035,-D/2-.03],.004)]])
  const handle=[[F.ALUMINIUM,box(.15,.012,.012,[0,0,.022],.004)],...[-.055,.055].map(x=>[F.ALUMINIUM,box(.012,.01,.02,[x,0,.01],.003)])]
  for(let i=0;i<units;i++){
    const x0=A+wide*i,mid=x0+wide/2,rows=i%2?[.17,.17,.18]:[.52]
    let y=y0+.006
    for(const h of rows){
      on(front,[[F.OWN,plate(rect(wide-.012,h-.008,.008,2,mid,y+h/2),{z0:-.012,z1:.004,bevel:.004})]],at(handle,mid,y+h-.045,.004),
        [[[F.BLUE,F.RED,F.GREEN,F.YELLOW,F.ORANGE][(i+rows.length)%5],plate(rect(.07,.026,.004,2,x0+.08,y+h-.045),{z0:.003,z1:.0052,bevel:.0008})]])
      if(h>.4)on(front,at(vent(.2,.08),mid,y+.1,.003),[[F.STEEL,disc(.012,.004,.012,12).moved(x0+wide-.06,y+h-.045,0)]])
      y+=h
    }
  }
  // The end panel, the worktop with its raised rim, a sink.
  on({at:[-1+D/2,0,-A],out:[0,0,1]},[[F.OWN,plate(rect(D-.01,y1-y0,.008,2,0,(y0+y1)/2),{z0:-.01,z1:.006,bevel:.003})],[F.YELLOW,box(D-.02,.02,.004,[0,1.33,.007],.001)]],
    [[F.RED,box(.13,.17,.05,[-.03,1.12,.03],.01)],[F.WHITE,box(.075,.022,.004,[-.03,1.12,.056],.001)],[F.WHITE,box(.022,.075,.004,[-.03,1.12,.0562],.001)]])
  on(LEFT(-1),[[F.GREY,box(B-A+.02,.03,D+.03,[(A+B)/2,1.415,(D+.03)/2],.008)],[F.ALUMINIUM,box(B-A+.02,.02,.008,[(A+B)/2,1.436,D+.022],.003)],[F.ALUMINIUM,box(.008,.02,D,[A-.005,1.436,D/2],.003)]])
  on({at:[-.8,1.431,-.55],out:[0,1,0]},[[F.STEEL,border(rect(.27,.36,.04),rect(.23,.32,.03),{z1:.005,bevel:.002})],[F.STEEL,well(rect(.23,.32,.03),{z:.002,depth:.1})]])
  on({at:[-.93,1.43,-.55]},[[F.CHROME,tubeMesh(bend([[0,0,0],[0,.17,0],[.11,.17,0],[.11,.12,0]],.04,4),.009,{n:8})],[F.CHROME,disc(.02,0,.012,14).turned(0,-Math.PI/2)]])
  instruments(on)
}
// Between worktop and glazed cupboards.
function instruments(on){
  const wall=LEFT(-1)
  // Rail with things clamped to it, sockets, gas outlets with flow meters.
  on(wall,[[F.ALUMINIUM,box(2.9,.028,.012,[-.75,1.93,.03],.003)],...steps(-2.1,.6,5).map(x=>[F.ALUMINIUM,box(.02,.02,.03,[x,1.93,.015],.003)])])
  on(wall,[[F.GREY,plate(rect(.62,.11,.01,3,-.05,1.56),{z1:.02,bevel:.005})]],[-.27,-.12,.03,.18].flatMap(x=>[[F.WHITE,plate(rect(.08,.075,.008,2,x,1.56),{z0:.02,z1:.026,bevel:.002})],[F.GAP,plate(circle(.022,14,x,1.56),{z0:.026,z1:.0266})]]))
  for(const [x,c] of [[-1.42,F.GREEN],[-1.54,F.GREEN],[-1.66,F.YELLOW]])on(wall,at([[F.STEEL,box(.06,.09,.04,[0,0,.02],.008)],[c,disc(.018,.04,.052,14)],[F.CLEAR,spin([[.011,.03],[.011,.15]],10).moved(0,0,.055)],[F.WHITE,box(.004,.11,.003,[0,.09,.046],.001)],[c,disc(.014,0,.02,12).moved(0,.02,.06)],[F.RED,disc(.0045,0,.005,8).moved(0,.09,.055)]],x,1.62))
  // Monitor with traces, on an arm; its leads hang down.
  on({at:[-.84,1.72,1.34],out:[.8,-.08,.6]},monitor())
  on({at:[0,0,0]},cable({from:[-.86,1.6,1.3],to:[-.8,1.45,1.02],drop:.03,r:.004}),cable({from:[-.84,1.6,1.36],to:[-.74,1.45,1.6],drop:.05,r:.004}),[[F.DARK_STEEL,tubeMesh(bend([[-1,1.76,1.24],[-.92,1.76,1.24],[-.88,1.74,1.32]],.03,3),.014,{n:8})]])
  // Sharps box, gloves, disinfectant, a pump and a tray on the worktop.
  on({at:[-.85,1.43,2.17],out:[1,0,.25]},[[F.YELLOW,box(.17,.2,.13,[0,.1,0],.016)],[F.RED,box(.176,.03,.136,[0,.212,0],.01)],[F.GAP,box(.08,.004,.04,[0,.228,.01],.001)],[F.WHITE,plate(rect(.1,.07,.006,2,0,.1),{z0:.065,z1:.067})],[F.BLACK,plate([[-.025,.08],[.025,.08],[0,.122]],{z0:.067,z1:.068})]])
  for(const [i,c] of [F.BLUE,F.GREEN,F.WHITE].entries())on(wall,[[c,box(.23,.105,.085,[-1.98,1.52+i*.112,.05],.006)],[F.GAP,plate(Array.from({length:14},(_,k)=>[-1.98+.05*Math.cos(k*Math.PI/7),1.525+i*.112+.022*Math.sin(k*Math.PI/7)]),{z0:.092,z1:.0935})],[F.WHITE,dome(.03,.022,8,2,.09).moved(-1.98,1.52+i*.112,0)]])
  on(wall,at([[F.WHITE,box(.1,.2,.09,[0,0,.05],.02)],[F.CLEAR,box(.07,.09,.004,[0,.03,.096],.001)],[F.GREY,box(.08,.03,.05,[0,-.09,.07],.008)]],-1.2,1.62))
  on({at:[-.82,1.431,.78]},pump())
  on({at:[-.8,1.432,.02],out:[0,1,0]},[[F.STEEL,border(rect(.24,.34,.03),rect(.225,.325,.026),{z1:.024,bevel:.003})],[F.STEEL,plate(rect(.23,.33,.028),{z1:.003})]])
  on({at:[-.8,1.436,.02]},goods(-.09,.1,0,.2,3.3,.09).map(([f,m])=>[f,m.moved(0,0,.06)]))
}
const monitor=()=>{
  const beat=[[0,0],[.18,0],[.22,.1],[.26,0],[.3,-.12],[.34,.8],[.4,-.3],[.44,0],[.6,.16],[.7,0],[1,0]]
  const lines=[]
  for(const [y,h,c] of [[.045,.035,F.GREEN],[-.005,.022,F.RED],[-.045,.02,F.YELLOW]]){
    const points=[0,1].flatMap(k=>beat.map(([x,v])=>[-.12+(k+x)*.09,y+v*h,.0385]))
    lines.push([c,tubeMesh(points,.0012,{n:4,caps:false})])
  }
  return [[F.BLACK,box(.34,.24,.075,[0,0,0],.022)],[F.PLASTIC,border(rect(.33,.23,.02),rect(.27,.155,.008,2,-.02,.02),{z0:.03,z1:.044,bevel:.004})],[F.SCREEN,plate(rect(.272,.157,.008,2,-.02,.02),{z0:.03,z1:.037})],...lines.map(([f,m])=>[f,m.moved(-.01,.02,0)]),
    ...[.08,.05,.02,-.01].map(y=>[F.GREEN,plate(rect(.024,.004,.001,1,.09,y),{z0:.0375,z1:.038})]),...steps(-.11,.06,5).map((x,i)=>[i===5?F.RED:F.GREY,box(.022,.014,.008,[x,-.088,.043],.003)]),[F.ORANGE,disc(.017,.04,.052,16).moved(.125,-.085,0)],
    [F.BLACK,tubeMesh(bend([[-.11,.11,0],[-.11,.16,0],[.11,.16,0],[.11,.11,0]],.03,4),.011,{n:8})],...steps(-.07,.07,6).map(x=>[F.GAP,box(.008,.002,.05,[x,.1201,0],.0005)])]
}
const pump=()=>[[F.WHITE,box(.24,.16,.17,[0,.08,0],.02)],[F.GREY,box(.2,.05,.004,[0,.115,.086],.001)],[F.SCREEN,box(.09,.032,.004,[-.04,.115,.088],.001)],...[.04,.07].map(x=>[F.BLUE,disc(.009,.086,.093,10).moved(x,.115,0)]),
  [F.CLEAR,spin([[.045,0],[.05,.01],[.05,.13],[.044,.14]],14).moved(.17,.0,.02)],[F.GREEN,spin([[.052,.13],[.052,.152],[.02,.16],[0,.16]],14).moved(.17,0,.02)],[F.CLEAR,tubeMesh(bend([[.17,.16,.02],[.17,.2,.02],[.05,.21,.04],[.02,.16,.05]],.03,4),.006,{n:6})]]

// Locker behind the cab, seen through the open doors.
function bulkhead(on){
  const wall={at:[0,0,-.67]},w=1.3,h=1.58,x=.3,y=1.6
  on(wall,[[F.OWN,box(w,h,.32,[x,y,-.16],.012)]])
  for(const [x0,x1,y0,y1] of [[-.33,.28,1.96,2.36],[.32,.93,1.96,2.36],[.42,.93,.86,1.3],[.42,.93,1.34,1.92],[-.33,-.16,.86,1.92]]){
    const a=[x0,x1,y0,y1]
    on(wall,[[F.OWN,plate(outline(a,.014),{z0:0,z1:.012,bevel:.005})],[F.ALUMINIUM,box(.1,.012,.014,[(x0+x1)/2,y0+.05,.02],.004)],[F.BLUE,plate(rect(.12,.03,.004,2,(x0+x1)/2,y1-.05),{z0:.011,z1:.0132,bevel:.0008})]])
  }
  on(wall,at(camera({kind:'dome',scale:.7}),.3,2.47,-.1))
  on({at:[-.5,FLOOR+.01,-.84]},extinguisher({h:.46}))
  on({at:[0,0,Z0]},[[F.WHITE,plate(rect(.4,.2,.01,2,-.52,2.12),{z1:.006,bevel:.002})],[F.GREEN,plate(rect(.36,.16,.006,2,-.52,2.12),{z0:.006,z1:.0075})],[F.WHITE,lettering('EXIT',-.52,2.12,.08,{z:.009})]])
}

// ---- Seats
export function seats(){
  const {parts,on}=collect(),n=4,A=-2.43,wide=.615
  // Bench on the right: x runs to the rear, its cushions in four pieces.
  on(RIGHT(.99),[[F.WHITE,box(2.5,.42,.44,[1.2,1.02,.22],.012)],[F.BLACK,box(2.48,.05,.4,[1.2,FLOOR+.025,.2],.004)]])
  for(let i=0;i<n;i++){
    const x=-.02+wide*(i+.5)
    on(RIGHT(.99),[[F.OWN,cushion(wide-.012,.47,.085).moved(0,0,0)]].map(([f,m])=>[f,m.turned(0,-Math.PI/2).moved(x,1.235,.235)]),
      [[F.OWN,cushion(wide-.03,.27,.06).moved(x,1.47,.0)]],[[F.BLACK,plate(rect(wide-.04,.006,.002,1,x,1.47),{z0:.055,z1:.0615})]])
    on(RIGHT(.77-.24),[[F.WHITE,plate(rect(wide-.03,.3,.01,2,x,1.02),{z1:.008,bevel:.004})],[F.STEEL,box(.09,.02,.014,[x,1.12,.014],.004)]])
    if(i<3)on(RIGHT(.99),belt(x))
  }
  on({at:[.1,0,-.42]},attendant())
  return gather(parts)
}
// Upholstery: a pad with a soft edge and a welt. Its front looks at +z.
const cushion=(w,h,d)=>plate(rect(w,h,Math.min(w,h)*.16,5),{z0:0,z1:d,bevel:d*.42})
function belt(x){
  const line=[[x+.14,1.3,.05],[x+.14,1.335,.15],[x+.1,1.34,.3],[x+.02,1.335,.4]]
  const strap=pts=>[F.BLACK,tubeMesh(pts,.022,{n:4,flat:.12})]
  return [strap(line),strap([[x-.18,1.3,.05],[x-.18,1.335,.16],[x-.12,1.34,.34]]),[F.RED,box(.04,.014,.055,[x+.01,1.345,.42],.004)],[F.STEEL,box(.03,.006,.03,[x-.11,1.343,.36],.002)]]
}
// Seat at the head of the stretcher, looking to the rear.
function attendant(){
  const seat=cushion(.46,.44,.1).turned(0,-Math.PI/2),parts=[[F.OWN,seat.moved(0,1.2,0)],[F.OWN,cushion(.45,.6,.1).moved(0,1.62,-.22)],[F.OWN,cushion(.28,.17,.09).moved(0,2.02,-.21)],[F.BLACK,box(.4,.6,.03,[0,1.62,-.235],.01)]]
  parts.push([F.DARK_STEEL,box(.3,.4,.26,[0,1,0],.02)],[F.PLASTIC,box(.44,.04,.42,[0,1.19,0],.012)])
  for(const s of [-1,1]){
    parts.push([F.BLACK,box(.055,.04,.32,[s*.26,1.44,-.02],.014)],[F.DARK_STEEL,box(.03,.03,.12,[s*.25,1.43,-.2],.006)])
    parts.push([F.BLACK,tubeMesh([[s*.09,1.94,-.115],[s*.1,1.7,-.105],[s*.11,1.45,-.1],[s*.14,1.33,-.02]],.022,{n:4,flat:.12})],[F.STEEL,bar([s*.05,1.92,-.18],[s*.05,1.98,-.18],.007,6)])
  }
  parts.push([F.RED,box(.045,.06,.016,[0,1.36,-.085],.005)])
  return parts
}

// ---- Bottles at the front, with valves, gauges and straps
export function oxygen(){
  const parts=[]
  for(const x of [.62,.82]){
    parts.push([F.OWN,spin([[.05,.82],[.07,.835],[.075,.86],[.075,1.5],[.066,1.56],[.034,1.61],[.026,1.63]],18).moved(x,0,-.58)],[F.WHITE,spin([[.0755,1.36],[.0755,1.46]],18).moved(x,0,-.58)],[F.BLACK,spin([[.077,1.34],[.077,1.36]],18).moved(x,0,-.58)])
    parts.push([F.BRASS,spin([[.026,1.63],[.026,1.68],[.018,1.69],[.018,1.72],[0,1.72]],12).moved(x,0,-.58)],[F.BLACK,spin([[.03,1.72],[.034,1.73],[.034,1.748],[0,1.752]],10).moved(x,0,-.58)])
    parts.push(...place([[F.CHROME,disc(.03,0,.022,16)],[F.WHITE,disc(.026,.022,.0232,16)],[F.RED,box(.002,.02,.001,[.004,.006,.0236],.0003)]],{at:[x+.04,1.67,-.545],out:[0,.2,1]}))
    for(const y of [1.02,1.38])parts.push([F.BLACK,spin([[.0785,y-.018],[.0785,y+.018]],18).moved(x,0,-.58)],[F.STEEL,box(.045,.045,.01,[x+.02,y,-.5],.003)])
  }
  parts.push(...tube({path:[[.62,1.66,-.55],[.62,1.66,-.47],[.72,1.78,-.5],[.82,1.86,-.62]],r:.006,finish:F.GREEN}))
  return gather(parts)
}

// ---- Walls, ceiling and floor
export function room(){
  const {parts,on}=collect(),depth=Z1-Z0,zm=(Z0+Z1)/2,h=CEILING-FLOOR,ym=(CEILING+FLOOR)/2
  // Walls shine a little by themselves, as in the plain model.
  const wall=(w,where)=>on(where,[[F.OWN,plate(rect(w,h,0,1,0,ym),{z0:-.001,z1:0})]])
  wall(depth,{at:[-1,0,zm],out:[1,0,0]})
  wall(depth,{at:[1,0,zm],out:[-1,0,0]})
  wall(2,{at:[0,0,Z0]})
  on({at:[0,CEILING,zm],out:[0,-1,0]},[[F.OWN,plate(rect(2,depth),{z0:-.001,z1:0})]])
  for(const [s,where] of [[1,RIGHT(1)],[-1,LEFT(-1)]]){
    const u=z=>s*z
    // Coves, joints with cover strips, inner frame of the window.
    on(where,[[F.WHITE,box(depth,.05,.05,[u(zm),CEILING-.012,.012],.022)],[F.GREY,box(depth,.06,.02,[u(zm),FLOOR+.03,.008],.008)],...[.18,1.16,2.42].map(z=>[F.GREY,box(.03,h-.1,.004,[u(z),ym,.002],.0015)])])
    const a=[Math.min(u(.24),u(1.1)),Math.max(u(.24),u(1.1)),1.66,2.2]
    on(where,[[F.PLASTIC,border(outline(grow(a,.035),.07,5),outline(a,.05,5),{z1:.016,bevel:.006})],[F.WINDOW,plate(outline(a,.05,5),{z1:.004})]])
  }
  on(RIGHT(1),at(grabHandle({w:.9,r:.013,stand:.06,finish:F.YELLOW}),1.75,2.32),[[F.WHITE,plate(rect(.5,.34,.012,3,2.1,2.02),{z1:.008,bevel:.003})],[F.BLUE,plate(rect(.46,.05,.004,2,2.1,2.15),{z0:.008,z1:.009})],...[2.08,2.04,2,1.96,1.92].map((y,i)=>[F.GREY,plate(rect(.4-.07*(i%3),.012,.002,1,2.09-.03*(i%3),y),{z0:.008,z1:.009})])],
    at([[F.BLACK,box(.13,.2,.05,[0,0,.025],.012)],[F.SCREEN,box(.09,.05,.004,[0,.05,.051],.001)],...[-.03,0,.03].flatMap(x=>[-.01,-.04,-.07].map(y=>[F.GREY,box(.018,.016,.006,[x,y,.052],.003)]))],2.6,1.62))
  ceiling(on)
  return gather(parts)
}
function ceiling(on){
  const down={at:[0,CEILING,0],out:[0,-1,0],up:[0,0,1]}
  for(const s of [-1,1]){
    // Frames around the strip lights, and a rail to hold on to.
    for(const z of [0,1.1,2.2])on(down,[[F.WHITE,border(rect(.21,.98,.02,3,s*.42,z),rect(.165,.93,.01,2,s*.42,z),{z1:.034,bevel:.008})]])
    on(down,[[F.YELLOW,tubeMesh(bend([[s*.17,-.35,0],[s*.17,-.35,.075],[s*.17,2.75,.075],[s*.17,2.75,0]],.05,4),.015,{n:8})],...[.4,1.2,2].flatMap(z=>[[F.YELLOW,bar([s*.17,z,0],[s*.17,z,.07],.009,6)],[F.STEEL,disc(.026,0,.006,12).moved(s*.17,z,0)]])])
  }
  on(down,at(vent(.17,.26,7,F.WHITE),0,-.62),at(vent(.17,.26,7,F.WHITE),0,1.65))
  // Hooks with a drip that is ready for use.
  for(const z of [.9,1.35])on({at:[.0,CEILING,z]},[[F.STEEL,tubeMesh(bend([[0,0,0],[0,-.09,0],[.04,-.11,0],[.05,-.07,0]],.02,3),.005,{n:6})],[F.STEEL,disc(.02,0,.006,12).turned(0,Math.PI/2)]])
  on({at:[.045,CEILING-.1,.9]},[[F.CLEAR,plate(rect(.11,.2,.03,4,0,-.12),{z0:-.018,z1:.018,bevel:.014,back:true})],[F.WHITE,plate(rect(.07,.07,.004,2,0,-.1),{z0:.018,z1:.019})],[F.BLUE,box(.03,.03,.018,[0,-.232,0],.004)],[F.CLEAR,tubeMesh([[0,-.24,0],[0,-.36,.01],[.02,-.52,.05],[.1,-.62,.12]],.0035,{n:5})],[F.CLEAR,spin([[.009,-.31],[.011,-.3],[.011,-.26],[.006,-.25]],8)]])
}
export function floor(){
  const {parts,on}=collect(),up={at:[0,FLOOR+.005,0],out:[0,1,0]}
  on(up,[[F.OWN,plate(rect(1.98,4.16,0,1,0,-1.08),{z0:-.03,z1:0})]])
  for(const s of [-1,1]){
    on(up,[[F.ALUMINIUM,border(rect(.075,2.75,.006,2,s*.24,-1.72),rect(.04,2.7,.004,2,s*.24,-1.72),{z1:.014,bevel:.004})],[F.DARK_STEEL,plate(rect(.042,2.7,.004,2,s*.24,-1.72),{z1:.003})],...steps(-3,-.45,8).flatMap(y=>screw({r:.006,at:[s*.27,y,.0135]}))])
    on(up,[[F.YELLOW,plate(rect(.05,2.75,.004,2,s*.44,-1.72),{z1:.002})]])
  }
  // Lock of the stretcher.
  on(up,[[F.DARK_STEEL,plate(rect(.2,.34,.02,3,0,-.62),{z1:.03,bevel:.008})],[F.RED,box(.05,.16,.03,[0,-.62,.045],.01)],[F.STEEL,box(.12,.05,.05,[0,-.78,.045],.01)]])
  return gather(parts)
}
