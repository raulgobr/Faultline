import {Mesh,merge} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {HALF,LOW,TOP,FRONT,BACK,HUB,AXLES,BAND,DOOR,well as arch} from '../../src/game/ambulance.js'
import {at,bend,bezel,butt,cells,circle,edge,flood,flush,band,gather,grow,knob,lettering,marker,outline,paddle,pane,piano,place,rivetColumn,rivets,rubRail,sash,tread,tubeMesh} from './ambulance-parts.mjs'
import {antenna,bar,bolt,border,box,camera,disc,fan,grabHandle,louvre,mudFlap,plate,plateFrame,rect,rivet,screw,towHook} from './kit.mjs'

// The outside of the box body: panels with real openings between rounded
// corner posts, lockers, a side door, windows, rails, lamp frames, the roof
// and the frame of the rear doors. In metres, the road at y=0, front at -z.
const R=.07,X=HALF-R,ZF=FRONT+R,ZB=BACK-R,YT=TOP-R,AXLE=AXLES[1]
const RAIL=1.305,LOCK=[.62,1.272],PANE=[.24,1.1,1.66,2.2]

// ---- One flank. On the right the wall runs forward, on the left backward.
export function flank(s){
  const u=z=>-s*z,area=(z0,z1,y0,y1)=>[Math.min(u(z0),u(z1)),Math.max(u(z0),u(z1)),y0,y1]
  const parts=[],glass=[],panels=[],holes=[]
  const add=(...lists)=>{for(const list of lists)parts.push(...list)}
  const lockers=[[2.02,3.06],...(s<0?[[-1,-.2],[-.12,.88]]:[[-.1,.88]])].map(([a,b])=>area(a,b,...LOCK))
  for(const a of lockers){
    const {parts:door,panel}=flush(a),[x0,x1]=a,front=s<0?x0:x1,way=s<0?1:-1
    holes.push(outline(a,.022))
    panels.push(panel)
    add(door,piano(front,LOCK[0]+.03,LOCK[1]-.03),at(paddle(),(s<0?x1:x0)-way*.12,.7,.003))
  }
  const window=area(...PANE)
  holes.push(outline(window,.05,5))
  add(sash(window))
  glass.push(pane(window))
  if(s>0)entrance({area,holes,panels,glass,add,u})
  else{
    add(at(louvre({w:.34,h:.22,blades:7,d:.014,frame:.02,finish:F.ALUMINIUM}),u(-.66),1.86))
    add(at(inlet(),u(-.93),1.5))
  }
  const wall=plate(silhouette(u),{z0:-.03,z1:0,bevel:.003,holes})
  panels.push(wall)
  parts.push([F.OWN,wall])
  add(trims(s,u,area))
  const own=place(gather(parts),wallAt(s)),colours=cells(panels,BAND,u,ZF,ZB)
  return {parts:own,colours:colours.map(m=>place([[0,m]],wallAt(s))[0][1]),glass:place([[0,merge(...glass)]],wallAt(s))[0][1]}
}
export const wallAt=s=>({at:[s*HALF,0,0],out:[s,0,0]})
// The wall ends at the corner posts and leaves the wheel free.
function silhouette(u){
  const c=u(AXLE),r=.47,from=Math.asin((LOW-HUB)/r),x=[u(ZF),u(ZB)].sort((a,b)=>a-b)
  const round=Array.from({length:25},(_,i)=>{const a=Math.PI-from-(Math.PI-2*from)*i/24;return [c+r*Math.cos(a),HUB+r*Math.sin(a)]})
  return [[x[0],LOW],...round,[x[1],LOW],[x[1],YT],[x[0],YT]]
}
// The door behind the cab on the right, hinged at its front edge.
function entrance({area,holes,panels,glass,add,u}){
  const a=area(-1,-.22,.6,2.44),window=area(-.86,-.36,1.66,2.2),{parts,panel:whole}=flush(a,{lift:.004})
  const panel=plate(outline(grow(a,-.006),.018),{z0:-.02,z1:.004,bevel:.004,holes:[outline(window,.05,5)]})
  holes.push(outline(a,.022))
  panels.push(panel)
  add(parts.map(([f,m])=>[f,m===whole?panel:m]),sash(window,{slide:false}),at(paddle({w:.15,h:.095}),u(-.33),1.42,.004))
  glass.push(pane(window))
  for(const y of [.86,1.5,2.2])add(at(butt(),a[1]+.002,y,.002))
  // Kick plate below the chequer, a rail to pull oneself up, a gutter above.
  add([[F.ALUMINIUM,plate(rect(.7,.13,.01),{z0:.003,z1:.0065,bevel:.0015}).moved(u(-.61),.715,0)]],at(tread(.66,.1),u(-.61),.715,.0065))
  add(at(grabHandle({w:.62,r:.014,stand:.062,finish:F.YELLOW}),u(-.13),1.75,0,{roll:Math.PI/2}))
  add([[F.ALUMINIUM,box(.86,.014,.026,[u(-.61),2.478,.013],.004)],[F.RUBBER,box(.84,.008,.01,[u(-.61),2.468,.02],.003)]])
  add([[F.ALUMINIUM,box(.74,.03,.17,[u(-.61),.345,.065],.006)],...[-.3,.3].map(x=>[F.DARK_STEEL,box(.03,.12,.1,[u(-.61)+x,.3,.03],.006)])],place(tread(.7,.14,.036),{at:[u(-.61),.36,.065],out:[0,1,0]}),[[F.YELLOW,box(.74,.012,.006,[u(-.61),.352,.153],.002)]])
}
// Socket for shore power under a sprung lid.
const inlet=()=>[[F.RUBBER,plate(rect(.11,.13,.014),{z1:.005,bevel:.002})],[F.BLACK,plate(rect(.095,.112,.012),{z0:.004,z1:.024,bevel:.005})],
  [F.BLUE,plate(rect(.07,.07,.01),{z0:.023,z1:.032,bevel:.004}).moved(0,-.008,0)],[F.STEEL,bar([-.032,.034,.03],[.032,.034,.03],.004,6)],
  ...[-1,1].flatMap(x=>[-1,1].flatMap(y=>screw({r:.004,at:[x*.047,y*.057,.005]})))]
// Rails, rivets, gutters, lamp frames and the metal skirt of a flank.
function trims(s,u,area){
  const parts=[],add=(...lists)=>{for(const list of lists)parts.push(...list)}
  const c=AXLE,gap=.55,runs=[[ZF+.03,c-gap],[c+gap,ZB-.03]]
  // Along the lockers above the chequer, broken by the side door.
  const [r0,r1]=area(s>0?-.16:ZF+.02,ZB-.02,0,0)
  add(rubRail(r0,r1,RAIL))
  for(const [a,b] of runs){
    const [x0,x1]=area(a,b,0,0),l=x1-x0,mid=(x0+x1)/2
    if(s>0&&a<0){
      const [d0,d1]=area(-.2,c-gap,0,0)
      add(skirt(d0,d1))
    }else add(skirt(x0,x1))
    add(l>.4?[[F.DARK_STEEL,box(l,.02,.02,[mid,LOW-.004,-.012],.004)]]:[])
  }
  // Flare of the wheel arch with its screws.
  const flare=[...ringPart(.535,1),...ringPart(.472,-1)].map(([x,y])=>[x+u(c),y+HUB])
  add([[F.RUBBER,plate(flare,{z1:.03,bevel:.012})]])
  for(let i=0;i<9;i++){
    const a=.34+(Math.PI-.68)*i/8
    add(rivet({r:.008,at:[u(c)+.505*Math.cos(a),HUB+.505*Math.sin(a),.03]}))
  }
  // Corner posts end in a joint with rivets beside it.
  for(const z of [ZF,ZB]){
    const k=z<0?1:-1,x=u(z)
    add([[F.GAP,box(.0035,YT-LOW,.001,[x,(LOW+YT)/2,.0004],.0002)]],rivetColumn(u(z+k*.018),LOW+.16,YT-.05,.115))
  }
  const [g0,g1]=area(ZF,ZB,0,0),lamps=[-.93,1.05,3.03]
  add([[F.ALUMINIUM,box(g1-g0,.012,.03,[(g0+g1)/2,YT+.004,.012],.004)],[F.ALUMINIUM,box(g1-g0,.02,.005,[(g0+g1)/2,YT+.012,.026],.002)]])
  add(rivets(g0+.05,g1-.05,YT-.012,.14))
  for(const z of lamps)add(at(bezel(.24,.1),u(z),2.58))
  // White floodlights, side markers, reflectors.
  for(const z of s<0?[-.4,.67]:[.67])add(at(flood(),u(z),2.42))
  for(const z of [-.55,.82])add(at(marker(),u(z),.592))
  add(at(marker(F.RED_LENS),u(3.02),.592))
  return parts
}
const ringPart=(r,way)=>Array.from({length:23},(_,i)=>{
  const t=way>0?i/22:1-i/22,a=.1+(Math.PI-.2)*t
  return [r*Math.cos(a),r*Math.sin(a)]
})
function skirt(x0,x1){
  const l=x1-x0,x=(x0+x1)/2
  if(l<.05)return []
  return [[F.ALUMINIUM,plate(rect(l,.14,.006),{z1:.006,bevel:.002}).moved(x,.49,0)],...at(tread(l-.07,.085),x,.49,.006),...rivets(x0+.03,x1-.03,.549,.16)].map(([f,m])=>[f,m.moved(0,0,.001)])
}

// ---- Corner posts, front wall, roof and the frame around the rear doors
export function carcass(){
  const own=new Mesh(),parts=[]
  for(const s of [-1,1]){
    for(const [z,n] of [[ZF,-1],[ZB,1]]){
      own.add(edge([s*X,LOW,z],[s*X,YT,z],[s,0,0],[0,0,n],R),knob([s*X,YT,z],[s,1,n],R))
    }
    own.add(edge([s*X,YT,ZF],[s*X,YT,ZB],[s,0,0],[0,1,0],R))
  }
  own.add(edge([-X,YT,ZF],[X,YT,ZF],[0,0,-1],[0,1,0],R),edge([-X,YT,ZB],[X,YT,ZB],[0,0,1],[0,1,0],R))
  own.add(place([[0,plate([[-X,LOW],[X,LOW],[X,YT],[-X,YT]],{z0:-.01,z1:0})]],{at:[0,0,FRONT],out:[0,0,-1]})[0][1])
  const opening=rect(2*DOOR.x,DOOR.high-DOOR.low,.02,3,0,(DOOR.high+DOOR.low)/2)
  own.add(plate([[-X,LOW],[X,LOW],[X,YT],[-X,YT]],{z0:-.05,z1:0,bevel:.004,holes:[opening]}).moved(0,0,BACK))
  parts.push([F.OWN,own],...roof(),...tail())
  for(const s of [-1,1])parts.push([F.PLASTIC,arch(s)],...mudFlap({w:.3,h:.28,bolts:3,at:[s*.9,LOW,AXLE+.5]}))
  return gather(parts)
}
// Swaged sheets with sealed joints, seen from windows and from above.
function roof(){
  const up=(parts,x,z,more)=>place(parts,{at:[x,TOP,z],out:[0,1,0],...more}),parts=[],n=4,l=(ZB-ZF)/n
  for(let i=0;i<n;i++){
    const z=ZF+l*(i+.5)
    parts.push(...up([[F.OWN,plate(rect(2*X,l),{z0:-.01,z1:0})],...[-.72,-.36,0,.36,.72].map(x=>[F.OWN,box(.06,l*.8,.012,[x,0,.003],.0055)])],0,z))
    if(i)parts.push(...up([[F.GREY,box(2*X,.03,.004,[0,0,.002],.0018)],...rivets(-X+.05,X-.05,.022,.12,F.WHITE)],0,ZF+l*i))
  }
  // Marker lamps on the front edge, aerials, and a hatch that can be tilted.
  for(const x of [-.86,-.43,0,.43,.86])parts.push(...place(marker(F.AMBER_LENS,.1,.034),{at:[x,TOP-.018,FRONT+.018],out:[0,.72,-.72]}))
  parts.push(...antenna({kind:'car',h:.42,at:[-.72,TOP,-.55]}),...antenna({kind:'car',h:.3,at:[.72,TOP,-.55]}),
    [F.BLACK,place([[0,disc(.045,0,.03,18,.012)]],{at:[.3,TOP,-.6],out:[0,1,0]})[0][1]])
  parts.push(...up([[F.BLACK,border(rect(.56,.56,.05),rect(.5,.5,.04),{z1:.03,bevel:.008})],[F.WINDOW,plate(rect(.5,.5,.04),{z0:0,z1:.045,bevel:.03})]],0,.42))
  return parts
}
// Everything on the frame around the rear doors.
function tail(){
  const parts=[],add=(...lists)=>{for(const [list,x,y] of lists)parts.push(...place(list,{at:[x,y,BACK]}))}
  for(const s of [-1,1]){
    add([bezel(.27,.13,{d:.03}),s*.9,2.6-.012],[lampTub(),s*1.045,.62],[rivets(-.02,.02,0,.04),s*1.05,1.9])
    for(const y of [1.02,1.64,2.28])add([[[F.STEEL,box(.03,.13,.014,[0,0,.007],.003)],...bolt({r:.007,at:[0,.045,.013]}),...bolt({r:.007,at:[0,-.045,.013]})],s*1.05,y])
    // Catches that hold the open doors to the flank.
    parts.push(...place([[F.PLASTIC,box(.05,.07,.03,[0,0,.015],.008)],[F.STEEL,bar([0,0,.03],[0,0,.075],.006,8)],[F.RUBBER,disc(.02,.07,.085,12)]],{at:[s*HALF,2.35,2.36],out:[s,0,0]}))
    add([[[F.RED_LENS,plate(circle(.034,20),{z1:.012,bevel:.004})],[F.CHROME,border(circle(.04,20),circle(.034,20),{z1:.01,bevel:.003})]],s*.8,.7])
  }
  add([plateFrame({w:.34,h:.165,lamp:true}),0,.6],[[[F.ALUMINIUM,plate(rect(1.9,.02,.004),{z1:.006,bevel:.002})],...rivets(-.9,.9,0,.15)],0,.76])
  parts.push(...camera({kind:'dome',at:[0,2.685,BACK-.01],out:[0,.2,1],scale:.6}))
  // Gutter over the doors.
  parts.push([F.ALUMINIUM,box(2.02,.012,.034,[0,2.522,BACK+.017],.004)],[F.RUBBER,box(2,.008,.012,[0,2.513,BACK+.026],.003)])
  return parts
}
const lampTub=()=>[[F.CHROME,border(rect(.1,.37,.014),rect(.08,.34,.008),{z1:.024,bevel:.006})],[F.GLOSS_BLACK,plate(rect(.08,.34,.008),{z1:.004})],
  ...[-1,1].flatMap(y=>screw({r:.0035,at:[0,y*.177,.022]}))]

// ---- Bumper with a folding step, and the unit on the roof
export function step(){
  const parts=[],z=BACK
  parts.push([F.ALUMINIUM,box(1.96,.1,.2,[0,.47,z+.05],.014)],...place(tread(1.86,.16,.036),{at:[0,.52,z+.05],out:[0,1,0]}),...place(tread(1.2,.07,.036),{at:[0,.47,z+.15]}))
  parts.push([F.DARK_STEEL,box(1.1,.02,.02,[0,.522,z+.143],.004)])
  for(const s of [-1,1]){
    // Rubber dock buffers, reflectors, and the arms of the lower step.
    parts.push([F.RUBBER,box(.17,.11,.05,[s*.87,.47,z+.17],.014)],...[-.03,.03].map(y=>[F.RUBBER,box(.15,.014,.012,[s*.87,.47+y,z+.197],.005)]))
    for(const x of [-.055,.055])parts.push(...bolt({r:.009,at:[s*.87+x,.47,z+.194]}))
    parts.push([F.DARK_STEEL,tubeMesh(bend([[s*.56,.43,z-.05],[s*.56,.34,z+.02],[s*.56,.315,z+.12]],.05,4),.02,{n:8})])
    parts.push(...towHook({kind:'eye',w:.07,at:[s*.74,.4,z+.05]}))
  }
  parts.push([F.ALUMINIUM,box(1.2,.036,.2,[0,.31,z+.09],.008)],...place(tread(1.14,.16,.036),{at:[0,.328,z+.09],out:[0,1,0]}),[F.YELLOW,box(1.2,.03,.008,[0,.31,z+.192],.003)])
  return gather(parts)
}
export function roofUnit(){
  const parts=[[F.WHITE,box(.86,.13,.7,[0,.065,0],.035)],[F.PLASTIC,box(.9,.02,.74,[0,.01,0],.006)]]
  for(const s of [-1,1])parts.push(...place(fan({r:.14,blades:5,d:.03,n:14}),{at:[s*.2,.128,.02],out:[0,1,0]}),...place(louvre({w:.6,h:.08,blades:4,d:.012,frame:.012,finish:F.GREY}),{at:[s*.43,.066,0],out:[s,0,0]}))
  parts.push(...place(louvre({w:.7,h:.08,blades:4,d:.012,frame:.012,finish:F.GREY}),{at:[0,.066,.35]}))
  for(const x of [-.38,.38])for(const z of [-.3,.3])parts.push(...bolt({r:.01,at:[x,.13,z],out:[0,1,0]}))
  parts.push([F.RUBBER,tubeMesh(bend([[.3,.06,-.34],[.3,.02,-.5],[.42,.012,-.7]],.06,4),.014,{n:7})])
  return gather(parts).map(([f,m])=>[f,m.moved(0,TOP,1.7)])
}

// ---- Lettering in one part
export function text(){
  const mesh=new Mesh(),on=(m,where)=>mesh.add(place([[0,m]],where)[0][1])
  for(const s of [-1,1]){
    const u=z=>-s*z
    on(lettering('AMBULANCE',u(1.9),1.487,.21),wallAt(s))
    on(lettering('BREAKWATER CITY EMS',u(1.92),2.37,.088),wallAt(s))
    on(pulse(u(2.12),1.95,.19),wallAt(s))
    on(lettering('M27',u(s<0?-.6:.1),2.17,.12),wallAt(s))
  }
  on(lettering('AMBULANCE',0,2.605,.1),{at:[0,0,BACK]})
  on(lettering('M27',.62,.62,.09),{at:[0,0,BACK]})
  return mesh
}
function pulse(x,y,r){
  const circleBand=border(circle(r*1.06,40,x,y),circle(r*.93,40,x,y),{z0:.0035,z1:.004})
  const beat=[[-.8,0],[-.36,0],[-.17,.54],[.1,-.52],[.28,.17],[.4,0],[.8,0]]
  const line=lineOf(beat.map(([a,b])=>[x+a*r,y+b*r]),r*.07)
  return merge(circleBand,line)
}
const lineOf=(points,w)=>band(points,w,.004)
