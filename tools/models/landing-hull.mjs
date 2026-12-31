import {merge,sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {Build,bead,brick,cube,flat,links,loop,mirrorZ,plating,rod,runs,spot,tyre} from './landing-kit.mjs'

// Hull, side walls, cargo deck and bow of the landing craft. Sides, walls and
// deck are modules that repeat along the ship, x from the middle of each.
export const SIDE=2.74,BAY=22.9/8,FIELD=23.1/8
const OUT=[0,0,1],IN=[0,0,-1],DOWN=[0,-1,0],TOP=[0,1,0]
const inwards=(parts,at)=>kit.place(parts,{at,out:IN})

// --- the hull below the walls, starboard ------------------------------------------

export function side(fine,fender){
  const b=new Build(fine),w=SIDE/2
  if(fine)b.put(F.OWN,plating(-w,w,.34,1.14,4.515,{pitch:SIDE/4,cols:3,rows:4,dent:.013}),plating(-w,w,1.24,2.18,4.515,{pitch:SIDE/4,cols:3,rows:4,dent:.013}))
  // Rubbing strake of rubber in a steel channel, and a half-round below it.
  b.put(F.OWN,cube(fine,[0,2.4,4.6],[SIDE,.035,.24],.006),cube(fine,[0,2.17,4.6],[SIDE,.035,.24],.006),cube(fine,[0,2.29,4.53],[SIDE,.26,.06]))
  b.put(F.RUBBER,rod([-w,2.285,4.63],[w,2.285,4.63],.098,fine?12:5,false))
  b.put(F.OWN,rod([-w,1.19,4.51],[w,1.19,4.51],.062,fine?8:4,false))
  if(!fine){
    if(fender)b.put(F.TYRE,kit.disc(.44,-.12,.12,10).moved(.1,1.72,4.84))
    return b
  }
  for(let i=0;i<4;i++){
    const x=-w+SIDE*(i+.5)/4
    b.put(F.OWN,brick([x,2.29,4.6],[.02,.2,.14]))
    b.add(kit.bolt({r:.016,at:[x+.09,2.418,4.65],out:TOP,washer:false}))
  }
  // Seams between the plates, and an old patch.
  b.put(F.DARK_STEEL,bead([-w+.02,.36,4.516],[-w+.02,2.15,4.516]))
  if(fender){
    b.put(F.TYRE,tyre(.45,.25).moved(.1,1.7,4.85))
    for(const s of [-1,1]){
      b.put(F.RUSTY,links([[.1+s*.27,2.24,4.75],[.1+s*.29,2.0,4.8],[.1+s*.25,1.86,4.86]],.08,.011))
      b.put(F.OWN,brick([.1+s*.27,2.24,4.7],[.05,.1,.12]))
    }
    b.put(F.RUSTY,runs(.12,1.42,4.52,.9,.85,3,6),spot(-1,1.9,4.521,.3,.16,7),runs(-1,1.86,4.519,.24,.5,8,3))
  }else{
    // A freeing port with its flap, and what the rain has washed out of it.
    b.put(F.OWN,kit.border(kit.rect(.74,.3,.03),kit.rect(.6,.18,.02),{z0:4.5,z1:4.545,bevel:.008}).moved(.3,1.93,0))
    b.put(F.GAP,kit.plate(kit.rect(.6,.18),{z0:4.5,z1:4.522}).moved(.3,1.93,0))
    b.put(F.OWN,kit.plate(kit.rect(.56,.15,.01),{z0:4.522,z1:4.536,bevel:.004}).turned(0,-.05).moved(.3,2.14,.02))
    for(const x of [.1,.5])b.put(F.STEEL,rod([x-.05,2.03,4.555],[x+.05,2.03,4.555],.014,6))
    b.put(F.RUSTY,runs(.3,1.8,4.5175,.55,1.3,5,8),runs(-.9,2.14,4.5175,.5,.7,11,4),spot(-.7,.6,4.518,.42,.2,3))
    b.put(F.OWN,kit.plate(kit.rect(.5,.36,.04),{z0:4.505,z1:4.527,bevel:.006}).moved(-.72,1.62,0))
    b.put(F.DARK_STEEL,...[[[-.97,1.8],[-.47,1.8]],[[-.47,1.8],[-.47,1.44]],[[-.47,1.44],[-.97,1.44]],[[-.97,1.44],[-.97,1.8]]].map(([p,q])=>bead([...p,4.522],[...q,4.522],.007)))
  }
  return b
}

// --- one bay of a side wall, starboard ----------------------------------------------

// Bulb flats outside, a guard pipe inside, a wide cap with a rail on top.
export function bay(fine,kind){
  const b=new Build(fine),w=BAY/2,n=4,step=BAY/n
  if(fine){
    b.put(F.OWN,plating(-w,w,2.6,4.93,4.487,{pitch:step,cols:3,rows:6,dent:.012}),
      plating(-w,w,2.62,4.93,0,{pitch:step,cols:2,rows:5,dent:.01}).turned(1,Math.PI).moved(0,0,3.954))
  }
  b.put(F.OWN,cube(fine,[0,4.985,4.22],[BAY,.05,.7],.012),cube(fine,[0,2.64,4.56],[BAY,.09,.2],.01))
  if(fine)b.put(F.OWN,brick([0,4.93,4.55],[BAY,.07,.02]),brick([0,4.93,3.89],[BAY,.07,.02]))
  for(let i=0;i<n;i++){
    const x=-w+step*(i+.5)
    b.put(F.OWN,cube(fine,[x,3.8,4.57],[.022,2.26,.19],.004),cube(fine,[x,3.8,4.665],[.11,2.26,.028],.008))
    b.put(F.OWN,cube(fine,[x,3.78,3.9],[.022,2.25,.13],.004))
    if(!fine)continue
    // Brackets at the foot, welds along the web, wear on the flange.
    for(const s of [-1,1])b.put(F.OWN,kit.plate([[0,0],[.16,0],[.03,.22],[0,.22]].map(([p,q])=>[s*p,q]),{z0:4.5,z1:4.515}).moved(x,2.69,.05))
    b.put(F.DARK_STEEL,bead([x+.017,2.7,4.49],[x+.017,4.9,4.49]),bead([x-.017,2.7,4.49],[x-.017,4.9,4.49]))
    b.put(F.RUSTY,runs(x,2.96+.3*(i%2),4.681,.09,.3,i+9,3),runs(x+.12,4.88,4.4895,.2,.5+.3*(i%3),i+2,3))
  }
  b.put(F.OWN,cube(fine,[0,3.78,4.56],[BAY,.024,.16],.004))
  // Inside: the pipe that keeps vehicles off the wall, scraped bare.
  b.put(F.STEEL,rod([-w,3.12,3.74],[w,3.12,3.74],.066,fine?12:5,false))
  if(!fine)return b
  for(const x of [-w+step,w-step]){
    b.put(F.OWN,brick([x,3.12,3.85],[.03,.16,.2]))
    b.put(F.RUSTY,rod([x-.05,3.12,3.74],[x+.05,3.12,3.74],.0685,12,false))
  }
  // Lashing rings, one in every other field.
  for(const x of [-step,step])b.add(inwards([[F.OWN,kit.plate(kit.rect(.16,.16,.02),{z1:.016,bevel:.004})],
    [F.STEEL,loop(.075,.013).moved(0,-.075,.045)],
    [F.OWN,cube(true,[0,0,.03],[.09,.05,.05],.012)]],[x,3.5,3.945]))
  // Cables in clips below the cap.
  for(const [y,r] of [[4.62,.016],[4.575,.012],[4.54,.012]])b.put(F.BLACK,rod([-w,y,3.885],[w,y,3.885],r,6,false))
  for(let i=0;i<n;i++)b.put(F.GALVANISED,brick([-w+step*(i+.98),4.58,3.875],[.03,.16,.045]))
  // Grab rail on stanchions above the cap.
  b.put(F.GALVANISED,rod([-w,5.2,4.4],[w,5.2,4.4],.021,8,false))
  for(const x of [-w+step*.5,w-step*1.5])b.put(F.GALVANISED,rod([x,5,4.4],[x,5.2,4.4],.018,8,false),kit.spin([[.045,5.01],[.045,5.022],[.02,5.03]],8).moved(x,0,4.4))
  b.put(F.DARK_STEEL,flat(spot(.5,-4.25,0,.7,.24,4),5.0118))
  b.put(F.RUSTY,flat(spot(-.8,-4.3,0,.5,.3,6),5.0115))
  return b.add(kind?stowed():lit())
}
// A bulkhead lamp and an extinguisher.
function lit(){
  const b=new Build(true)
  b.add(kit.wallLamp({kind:'bulkhead',size:1.15,finish:F.GREY,at:[.36,4.28,3.945],out:IN}))
  b.put(F.BLACK,kit.tubeMesh(kit.bend([[.36,4.4,3.9],[.36,4.5,3.88],[.36,4.56,3.88]],.03,2),.009,{n:6}))
  b.add(kit.extinguisher({h:.56,at:[-1.08,3.55,3.85],out:IN,n:12}))
  b.put(F.RED,kit.plate(kit.rect(.26,.8),{z1:.004}).turned(1,Math.PI).moved(-1.08,3.8,3.95))
  return b
}
// Lashing chains on hooks, outside a lifebuoy-free ladder.
function stowed(){
  const b=new Build(true)
  for(const [i,x] of [-1.16,-1.0,.3,.46].entries()){
    b.put(F.STEEL,kit.tubeMesh(kit.bend([[x,4.36,3.95],[x,4.36,3.84],[x,4.42,3.82]],.03,2),.012,{n:6}))
    b.put(i%2?F.GALVANISED:F.RUSTY,links([[x-.05,4.37,3.86],[x-.06,3.9-.07*i,3.86],[x,3.78-.07*i,3.85],[x+.06,3.9-.07*i,3.86],[x+.05,4.37,3.86]],.08,.0095))
  }
  for(let i=0;i<7;i++)b.put(F.GALVANISED,kit.tubeMesh([[.16,2.85+i*.3,4.49],[.16,2.85+i*.3,4.64],[.56,2.85+i*.3,4.64],[.56,2.85+i*.3,4.49]],.014,{n:5}))
  return b
}

// --- the cargo deck -------------------------------------------------------------------

export function deck(fine){
  const b=new Build(fine),w=FIELD/2,y=2.605,bars=10
  for(let i=0;i<bars;i++){
    const x=-w+FIELD*(i+.5)/bars
    // Bars across the deck, polished in the two lanes where tyres run.
    if(!fine){if(i%2)b.put(F.OWN,brick([x,y,0],[.05,.03,7.2]));continue}
    for(const [z,d,finish] of [[-3.05,1.1,F.OWN],[-1.32,1.5,F.STEEL],[0,.7,F.OWN],[1.32,1.5,F.STEEL],[3.05,1.1,F.OWN]])b.put(finish,cube(true,[x,y+.004,z],[.045,.026,d],.007))
  }
  b.put(F.OWN,cube(fine,[0,y+.03,3.86],[FIELD,.09,.05],.008),cube(fine,[0,y+.03,-3.86],[FIELD,.09,.05],.008))
  if(!fine)return b
  // Lashing pots: a dished ring with a cross in it.
  const pot=[[F.STEEL,kit.turn([[.15,0],[.146,.016],[.118,.016],[.112,.002]],18)],[F.GAP,kit.disc(.113,0,.003,14,.001)],
    ...[0,Math.PI/2].map(a=>[F.STEEL,cube(true,[0,0,.009],[.225,.034,.016],.005).turned(2,a)])]
  for(const z of [-2.35,0,2.35])b.add(kit.place(pot,{at:[-w+FIELD*.25,y,z],out:TOP}))
  for(const z of [-3.5,3.5]){
    b.put(F.OWN,cube(true,[w*.52,y+.012,z],[.24,.024,.16],.006))
    b.put(F.STEEL,kit.tubeMesh(kit.arc(.085,0,kit.TAU,14).slice(0,-1).map(([p,q])=>[w*.52+p,y+.04+.01*Math.abs(q/.085),z+q]),.014,{n:6,closed:true}))
    b.put(F.OWN,cube(true,[w*.52,y+.045,z-.08*Math.sign(z)],[.1,.04,.045],.01))
  }
  b.put(F.DARK_STEEL,bead([-w,y+.002,-3.85],[-w,y+.002,3.85],.01),bead([-w,y+.002,1.93],[w,y+.002,1.93]),bead([-w,y+.002,-1.93],[w,y+.002,-1.93]))
  // Rust where water stands, oil where engines do, and a worn centre line.
  const on=(mesh,h)=>flat(mesh,y+h)
  b.put(F.RUSTY,on(spot(-.6,3.3,0,1.1,.5,2),.0012),on(spot(.7,-3.4,0,.9,.36,5),.0012),on(spot(.9,-.6,0,.6,.5,12),.0012))
  b.put(F.BLACK,on(spot(-.2,.62,0,.5,.42,21),.0016),on(spot(.35,-1.5,0,.3,.5,31),.0016))
  for(const [x,l] of [[-1.05,.6],[-.35,.62],[.42,.7],[1.12,.5]])b.put(F.YELLOW,brick([x,y+.0005,.13],[l,.004,.1]))
  return b
}

// --- the bow: high bulwarks, rams, chains and winches ---------------------------------

export function bow(fine){
  const b=new Build(fine),top=[8.8,14]
  b.put(F.OWN,cube(fine,[11.4,6.19,4.22],[5.3,.05,.68],.012))
  b.put(F.OWN,...[9.3,10.35,11.4,12.45,13.5].map(x=>merge(cube(fine,[x,5.56,4.57],[.022,1.2,.19],.004),cube(fine,[x,5.56,4.665],[.11,1.2,.028],.008))))
  // The ram that lowers the ramp: cylinder, polished rod, eyes.
  const ram=(from,to,r,finish,n)=>b.put(finish,rod(from,to,r,n))
  ram([9.2,4.72,3.72],[11.9,3.78,3.72],.115,F.OWN,fine?16:6)
  ram([11.9,3.78,3.72],[13.7,3.16,3.72],.058,F.CHROME,fine?12:4)
  b.put(F.GLOSS_BLACK,cube(fine,[13.42,6.42,4.2],[.24,.34,.44],.02))
  if(!fine)return b
  b.put(F.OWN,plating(top[0],top[1],5,6.14,4.487,{pitch:1.05,cols:3,rows:4,dent:.012}),plating(-top[1],-top[0],5,6.14,0,{pitch:1.05,cols:2,rows:4,dent:.01}).turned(1,Math.PI).moved(0,0,3.954))
  b.put(F.OWN,plating(12.22,14.18,1.2,2.5,4.512,{pitch:.65,cols:3,rows:4,dent:.012}))
  for(const [x,y] of [[9.2,4.72],[11.95,3.76]])b.add(kit.place([[F.STEEL,kit.turn([[.125,-.03],[.132,-.02],[.132,.02],[.125,.03]],16)]],{at:[x+.1,y-.035,3.72],out:[.944,-.329,0]}))
  // Trunnion and clevis with their pins, and hoses to the cylinder.
  for(const [x,y] of [[9.12,4.75],[13.75,3.14]]){
    b.put(F.OWN,cube(true,[x,y,3.9],[.3,.34,.06],.02),cube(true,[x,y,3.55],[.22,.26,.03],.01))
    b.put(F.STEEL,rod([x,y,3.5],[x,y,3.96],.045,10),kit.disc(.075,0,.02,12).moved(x,y,3.95))
    b.add(kit.bolt({r:.03,at:[x,y,3.52],out:IN}))
  }
  for(const s of [0,1])b.put(F.RUBBER,kit.tubeMesh(kit.curve([[9.5+s*2.2,4.72-s*.76,3.72],[9.7+s*1.6,5.0,3.76],[10.1,5.1+s*.05,3.84],[9.4,5.3,3.9]],5),.018,{n:7}))
  // Chain that takes the weight of the ramp once it lies on the quay.
  b.put(F.GALVANISED,links(kit.sag([13.72,5.78,3.86],[14.12,3.0,3.86],.12,12),.14,.02))
  b.put(F.OWN,cube(true,[13.72,5.8,3.9],[.26,.22,.12],.02))
  b.add(winch())
  b.put(F.ROPE,rod([10.95,6.31,4.22],[13.3,6.28,4.22],.007,5))
  // Sheave at the end of the wall.
  b.add(kit.place([[F.STEEL,kit.turn([[.05,-.03],[.13,-.035],[.105,-.01],[.105,.01],[.13,.035],[.05,.03]],16)],[F.OWN,cube(true,[0,-.03,.055],[.12,.26,.014],.004)],[F.OWN,cube(true,[0,-.03,-.055],[.12,.26,.014],.004)]],{at:[13.62,6.32,3.96]}))
  // Lamp housing with a visor, bracket and cable.
  b.put(F.REFLECTOR,brick([13.297,6.42,4.2],[.004,.26,.36]))
  b.put(F.OWN,cube(true,[13.42,6.22,4.2],[.12,.1,.2],.01),brick([13.25,6.6,4.2],[.2,.012,.46]))
  b.put(F.BLACK,kit.tubeMesh(kit.curve([[13.54,6.4,4.2],[13.7,6.34,4.2],[13.72,6.22,4.24]],4),.012,{n:6}))
  // The hinge barrels of the ramp and the seal around the opening.
  for(const z of [3.1,2.2,1.3,.4])b.put(F.DARK_STEEL,rod([14.18,2.47,z-.17],[14.18,2.47,z+.17],.1,12),cube(true,[14.04,2.44,z],[.24,.16,.26],.02))
  b.put(F.RUBBER,cube(true,[14.02,3.9,3.93],[.07,2.5,.06],.02))
  b.put(F.WHITE,...[0,1,2,3].map(i=>brick([13.55,1.42+i*.28,4.519],[.2,.07,.004])))
  b.put(F.RUSTY,runs(13.2,2.4,4.52,1.4,.9,4,8),runs(11,5,4.4895,3,.9,6,7),runs(12.9,6.12,4.4895,1.6,.6,16,6))
  b.add(cleats(9.6),cleats(12.4))
  return b
}
// Drum with wire, brake band, motor and gearbox on a bed across the wall.
function winch(){
  const lying=(profile,n)=>kit.spin(profile,n).turned(0,Math.PI/2),drum=[[.05,-.2],[.17,-.2],[.17,-.18],[.105,-.18]]
  for(let i=0;i<=16;i++)drum.push([i%2?.128:.114,-.17+i*.34/16])
  drum.push([.105,.18],[.17,.18],[.17,.2],[.05,.2])
  return [[F.STEEL,lying(drum,18)],[F.OWN,lying([[.05,.2],[.19,.2],[.19,.27],[.12,.3],[0,.3]],16)],[F.OWN,lying([[0,-.42],[.1,-.42],[.12,-.4],[.12,-.24],[.05,-.21]],16)],
    [F.DARK_STEEL,brick([0,-.19,-.04],[.5,.04,.74])],...[-.215,.2].map(z=>[F.OWN,kit.plate([[-.2,-.2],[.2,-.2],[.07,.06],[-.07,.06]],{z0:-.012,z1:.012,back:true}).moved(0,0,z)]),
    ...[0,1,2,3,4,5].map(i=>[F.OWN,brick([.126,0,-.32],[.012,.02,.14]).turned(2,i*Math.PI/3)])].map(([f,m])=>[f,m.moved(10.75,6.42,4.22)])
}
function cleats(x){
  return kit.place([[F.OWN,merge(kit.tubeMesh(kit.curve([[-.2,.13,0],[-.1,.115,0],[.1,.115,0],[.2,.13,0]],3),.028,{n:8,caps:'round'}),
    rod([-.07,0,0],[-.07,.12,0],.03,8),rod([.07,0,0],[.07,.12,0],.03,8),cube(true,[0,.01,0],[.3,.02,.12],.006))]],{at:[x,6.215,4.4]})
}
export const bowPort=fine=>new Build(fine).add(bow(fine).parts.map(([f,m])=>[f,mirrorZ(m)]))

// --- the ramp, lying along +X from its hinge -------------------------------------------

export function ramp(fine){
  const b=new Build(fine),l=5
  // Its underside is the bow of the craft while it is raised.
  for(const z of [-3.62,-2.2,-.75,.75,2.2,3.62])b.put(F.OWN,cube(fine,[l/2-.05,-.35,z],[l-.3,.22,.03],.004),cube(fine,[l/2-.05,-.46,z],[l-.3,.028,.13],.008))
  for(const x of [.42,1.7,3,4.3])b.put(F.OWN,cube(fine,[x,-.33,0],[.03,.18,7.26],.004))
  for(const s of [-1,1])b.put(F.OWN,cube(fine,[l/2,.05,3.7*s],[l,.3,.09],.02))
  b.put(F.DARK_STEEL,cube(fine,[l+.17,-.06,0],[.5,.06,7.2],.012))
  b.put(F.YELLOW,cube(fine,[l-.1,-.005,0],[.18,.03,7.3],.006))
  const bars=fine?18:9
  for(let i=0;i<bars;i++){
    const x=.25+4.55*(i+.5)/bars
    if(!fine){b.put(F.STEEL,brick([x,.01,0],[.06,.04,7]));continue}
    for(const [z,d,finish] of [[-2.9,1.35,F.OWN],[-1.32,1.6,F.STEEL],[0,.85,F.OWN],[1.32,1.6,F.STEEL],[2.9,1.35,F.OWN]])b.put(finish,cube(true,[x,.008,z],[.05,.036,d],.01))
  }
  if(!fine)return b
  b.put(F.OWN,flatPlates(l))
  for(const z of [2.65,1.75,.85,-.05,-.95,-1.85,-2.75]){
    b.put(F.DARK_STEEL,rod([0,-.13,z-.17],[0,-.13,z+.17],.095,12),cube(true,[.2,-.1,z],[.4,.05,.24],.012))
    b.add(kit.bolt({r:.022,at:[.3,-.074,z+.06],out:TOP}),kit.bolt({r:.022,at:[.3,-.074,z-.06],out:TOP}))
  }
  // Black and yellow along the lip, lugs for the rams and the chains.
  for(let i=0;i<16;i++)b.put(F.BLACK,brick([l-.1,.0115,-3.4+i*.453],[.182,.003,.2]))
  for(const s of [-1,1]){
    for(const x of [1.2,3.9]){
      b.put(F.OWN,cube(true,[x,.27,3.7*s],[.2,.2,.05],.02))
      b.put(F.STEEL,kit.tubeMesh(kit.arc(.07,0,kit.TAU,14).slice(0,-1).map(([p,q])=>[x+p,.33+q,3.7*s]),.016,{n:6,closed:true}))
    }
    b.put(F.RUBBER,cube(true,[l/2,-.27,3.73*s],[l-.4,.07,.05],.02))
  }
  b.put(F.RUSTY,flat(spot(1.1,2.9,0,.9,.6,3),.0022),flat(spot(3.6,-2.8,0,1.2,.5,8),.0022),flat(spot(4.4,.3,0,.5,.7,14),.0022))
  // Where it lands: bent, bare and torn.
  b.put(F.STEEL,flat(spot(l+.24,1.4,0,.3,1.8,17),-.0288),flat(spot(l+.22,-1.7,0,.32,1.5,18),-.0288))
  // Underneath: dished plates, welds and rust between the frames.
  for(const [z0,z1] of [[-3.6,-2.2],[-2.2,-.75],[-.75,.75],[.75,2.2],[2.2,3.6]])for(const [x0,x1] of [[.45,1.7],[1.7,3],[3,4.3]])
    b.put(F.OWN,sheet(steps(x0,x1,5),steps(z0,z1,5),(x,z)=>[x,-.253+.012*Math.sin(Math.PI*(x-x0)/(x1-x0))**2*Math.sin(Math.PI*(z-z0)/(z1-z0))**2,z],{flip:false}))
  return b
}
// Worn paint between the bars.
const flatPlates=l=>merge(...[-1.32,1.32].map(z=>brick([l/2,-.0085,z],[l-.5,.02,1.7])))

// --- the stern ----------------------------------------------------------------------------

export function stern(fine){
  const b=new Build(fine),x=-15.2
  const aft=(parts,y,z)=>kit.place(parts,{at:[x,y,z],out:[-1,0,0]})
  b.put(F.OWN,cube(fine,[x-.12,2.29,0],[.24,.26,9],.03))
  for(const z of [-3.1,3.1])b.put(F.OWN,cube(fine,[x-.06,1.1,z],[.12,1.9,.1],.02))
  if(!fine)return b
  b.put(F.RUBBER,kit.tubeMesh([[x-.25,2.29,-4.4],[x-.25,2.29,4.4]],.095,{n:12}))
  b.put(F.OWN,plating(-4.45,4.45,.36,2.14,.012,{pitch:1.05,cols:3,rows:5,dent:.012}).turned(1,-Math.PI/2).moved(x,0,0))
  // Exhausts below the deck, with what they have blown on the plates.
  for(const z of [-1.9,1.9]){
    b.add(aft([[F.OWN,kit.turn([[.24,0],[.24,.03],[.17,.05],[.17,.14],[.15,.15],[.14,.02]],18)],[F.GAP,kit.disc(.15,.02,.03,14)]],1.05,z))
    b.put(F.BLACK,spot(z,.72,.02,.62,.9,5).turned(1,-Math.PI/2).moved(x,0,0))
    for(let i=0;i<8;i++)b.add(kit.place(kit.bolt({r:.014,washer:false}),{at:[x-.03,1.05+.21*Math.cos(i*.785),z+.21*Math.sin(i*.785)],out:[-1,0,0]}))
  }
  b.put(F.WHITE,...[0,1,2,3,4].map(i=>brick([x-.018,.5+i*.25,3.8],[.004,.06,.18])))
  b.put(F.RUSTY,merge(runs(-3.4,2.12,.0135,1.2,1.2,3,6),runs(.2,2.12,.0135,2.4,1.5,7,8),runs(3.5,2.12,.0135,1.2,.9,9,5)).turned(1,-Math.PI/2).moved(x,0,0))
  // Rungs up to the engine deck, and a kedge anchor in its bracket.
  for(let i=0;i<9;i++)b.put(F.GALVANISED,kit.tubeMesh(kit.bend([[x,.65+i*.3,-3.95],[x-.14,.65+i*.3,-3.95],[x-.14,.65+i*.3,-3.5],[x,.65+i*.3,-3.5]],.04,2),.014,{n:6}))
  b.put(F.DARK_STEEL,...anchor().map(m=>m.moved(x-.33,3.1,.1)))
  b.put(F.RUSTY,links([[x-.33,3.8,.1],[x-.3,4.2,.12],[x+.1,4.7,.15]],.11,.016))
  for(const y of [2.75,3.4])b.put(F.OWN,cube(true,[x-.14,y,.1],[.3,.06,.28],.015))
  return b
}
const anchor=()=>[rod([0,-.6,0],[0,.6,0],.045,10),rod([0,.45,-.45],[0,.45,.45],.03,8),kit.tubeMesh(kit.arc(.09,0,kit.TAU,12).slice(0,-1).map(([p,q])=>[0,.68+q,p]),.018,{n:6,closed:true}),
  kit.tubeMesh(kit.curve([[0,-.2,-.5],[0,-.52,-.32],[0,-.64,0],[0,-.52,.32],[0,-.2,.5]],4),t=>.03+.03*Math.sin(Math.PI*t),{n:8}),
  ...[-1,1].map(s=>cube(true,[0,-.24,.47*s],[.16,.22,.03],.01).turned(0,s*.5).moved(0,0,0))]
