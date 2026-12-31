import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,steps,vertex} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'
import {HALF,around,shell,opened,grow,skin,at} from './heli-hull.mjs'
import {PANES,GATE} from './heli-body.mjs'
import {loft,ringOf,rod,slab,cube,tube,turned,SIDES} from './heli-forms.mjs'

// What one sees through the glass and the open doors.
const FLOOR=1.03,WALL=2.08
export function lining(b,fine){
  // The inside of the skin, padded behind, with the same openings.
  const zs=fine?steps(-4.45,WALL,15):steps(-4.45,WALL,4),inner=shell(zs,around(fine?13:6),-.075).reversed()
  b.both('room',F.CANVAS,opened(inner,[...Object.values(PANES).map(o=>grow(o,.012)),grow(GATE,-.004)]))
  b.add('room',F.ALUMINIUM,deck(-2.4,WALL,FLOOR,fine?12:3))
  b.add('room',F.GREY,deck(-4.4,-2.3,FLOOR+.05,fine?10:3))
  // Rear wall: quilted mats between straps.
  const mats=[]
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    if(fine)mats.push(kit.box(.53,.5,.07,[-.84+i*.56,1.4+j*.54,WALL-.05],.034))
  }
  b.add('room',F.CANVAS,slab([0,1.95,WALL],[2.5,2.05,.03],.004),...mats)
}
// A floor that reaches from flank to flank at any height.
function deck(z0,z1,y,n){
  const mesh=new Mesh(),half=z=>skin(z,at(z,y))[0]-.05,zs=steps(z0,z1,n)
  const p=(z,s,h=y)=>vertex([s*half(z),h,z],[0,h===y?1:-1,0],s*half(z),z)
  for(let i=0;i<n;i++)for(const h of [y,y-.05])mesh.quad(p(zs[i],-1,h),p(zs[i],1,h),p(zs[i+1],1,h),p(zs[i+1],-1,h))
  return mesh
}
export function cabin(b,fine){
  if(!fine){
    b.add('room',F.CANVAS,slab([0,1.5,.65],[1.1,.12,1.1],.02),slab([0,1.95,.65],[.12,.8,1.1],.02))
    return
  }
  floor(b)
  // Seats of tubes and canvas, back to back, two on each side, with belts.
  for(const z of [.35,.98])for(const s of SIDES){
    const x=s*.08,out=s*.52
    b.add('room',F.CANVAS,loft([[x,1.49],[x+s*.12,1.455],[x+s*.32,1.45],[out,1.475]].map(([q,y])=>[[q,y-.012,z-.25],[q,y+.012,z-.25],[q,y-.012,z],[q,y+.0,z+.25],[q,y-.02,z+.25]]),{closed:true}))
    b.add('room',F.CANVAS,slab([x+s*.03,1.95,z],[.03,.78,.5],.012,[0,0,s*.07]))
    b.add('room',F.STEEL,...[-.26,.26].flatMap(d=>[rod([x+s*.01,1.05,z+d],[x+s*.05,2.42,z+d],.014,8),rod([x,1.48,z+d],[out+s*.02,1.48,z+d],.014,8),rod([out,1.48,z+d],[x+s*.2,1.06,z+d],.011,7)]),rod([out+s*.02,1.48,z-.26],[out+s*.02,1.48,z+.26],.014,8))
    for(const d of [-.13,.13])b.add('room',F.BLACK,slab([x+s*.05,1.95,z+d],[.012,.76,.045],.003,[0,0,s*.07]),slab([x+s*.26,1.475,z+d*1.1],[.36,.008,.045],.003))
    b.add('room',F.STEEL,slab([x+s*.3,1.49,z],[.05,.02,.06],.005))
  }
  // Extinguisher, first-aid case, ammunition, a cable reel and a lamp.
  b.add('room',F.RED,turned([-.85,1.1,1.86],[-.85,1.55,1.86],[[.06,0],[.068,.02],[.068,.33],[.04,.38],[.02,.4],[0,.4]],16))
  b.add('room',F.BLACK,slab([-.85,1.52,1.84],[.03,.05,.11],.008),tube([[-.85,1.52,1.8],[-.78,1.42,1.78],[-.77,1.22,1.79]],.009,6,5))
  b.add('room',F.GREEN,slab([.85,1.75,1.93],[.34,.26,.13],.02))
  b.add('room',F.WHITE,slab([.85,1.75,1.862],[.13,.04,.004],.001),slab([.85,1.75,1.862],[.04,.13,.004],.001))
  for(const s of SIDES)for(const z of [-.62,-.34]){
    b.add('room',F.OLIVE,slab([s*.78,1.2,z],[.36,.3,.2],.014))
    b.add('room',F.YELLOW,slab([s*.965,1.24,z],[.002,.03,.14],.0005))
    b.add('room',F.STEEL,slab([s*.968,1.32,z],[.01,.035,.05],.003))
  }
  b.add('room',F.LAMP,slab([0,2.9,.2],[.1,.02,.5],.008))
  // Pipes and looms along the ceiling.
  for(const s of SIDES){
    b.add('room',F.BLACK,tube([[s*.42,2.93,-1.9],[s*.42,2.95,0],[s*.42,2.93,2]],.022,7))
    b.add('room',F.ALUMINIUM,tube([[s*.55,2.9,-1.9],[s*.55,2.92,0],[s*.55,2.9,2]],.013,6))
    b.add('room',F.STEEL,rod([s*.9,2.78,-.7],[s*.9,2.78,1.7],.012,7))
    for(let i=0;i<5;i++)b.add('room',F.BLACK,tube([[s*.9,2.77,-.4+i*.42],[s*.93,2.62,-.4+i*.42],[s*.87,2.62,-.4+i*.42],[s*.9,2.77,-.4+i*.42]],.006,4))
  }
}
function floor(b){
  // Plates with raised lozenges and rings to lash things to.
  const studs=new Mesh()
  for(let i=0;i<9;i++)for(let j=0;j<18;j++){
    const x=-1.14+i*.19+(j%2)*.095,z=-1.88+j*.146,l=.042,w=.012,y=FLOOR+.004,c=j%2?.7:-.7,q=(u,v)=>vertex([x+u*Math.cos(c)-v*Math.sin(c),y,z+u*Math.sin(c)+v*Math.cos(c)],[0,1,0])
    studs.quad(q(-l,0),q(0,-w),q(l,0),q(0,w))
  }
  b.add('room',F.STEEL,studs)
  for(const x of [-.72,0,.72])b.add('room',F.GAP,slab([x,FLOOR+.002,-.1],[.008,.002,4],.0005))
  for(const x of [-1.02,1.02])for(const z of [-.5,.4,1.3])b.add('room',F.STEEL,kit.turn([[.022,0],[.031,.008],[.022,.016]],8).turned(0,HALF).moved(x,FLOOR+.012,z),kit.disc(.045,-.002,.006,14).turned(0,-HALF).moved(x,FLOOR,z))
}
export function cockpit(b,fine){
  for(const s of SIDES)seat(b,s*.52,fine)
  dash(b,fine)
  if(!fine)return
  for(const s of SIDES){
    const x=s*.52
    // Stick with its grip, pedals, collective lever.
    b.add('desk',F.BLACK,tube([[x,1.1,-3.5],[x,1.38,-3.56],[x,1.6,-3.46],[x,1.74,-3.44]],.016,8,5),slab([x,1.76,-3.44],[.036,.12,.05],.014,[.15,0,0]))
    b.add('desk',F.RED,kit.box(.012,.012,.012,[x-.012,1.83,-3.45],.003))
    for(const d of SIDES)b.add('desk',F.STEEL,slab([x+d*.12,1.2,-3.98],[.09,.14,.018],.005,[-.5,0,0]),rod([x+d*.12,1.12,-3.9],[x+d*.12,1.2,-3.97],.011,6))
    b.add('desk',F.BLACK,rod([x-s*0-.3,1.22,-2.7],[x-.3,1.47,-3.1],.017,8),kit.box(.05,.045,.1,[x-.3,1.48,-3.12],.014))
  }
  overhead(b)
}
function seat(b,x,fine){
  // An armoured bucket with cushions, head rest and four belts.
  b.add('desk',F.GREY,slab([x,1.8,-2.36],[.54,.92,.045],.018,[-.12,0,0]),slab([x-.27,1.62,-2.55],[.035,.42,.4],.014),slab([x+.27,1.62,-2.55],[.035,.42,.4],.014))
  b.add('desk',F.CLOTH,slab([x,1.44,-2.64],[.46,.12,.5],.045),slab([x,1.82,-2.42],[.44,.72,.1],.045,[-.12,0,0]),slab([x,2.32,-2.33],[.26,.17,.09],.035,[-.12,0,0]))
  b.add('desk',F.DARK_STEEL,slab([x,1.21,-2.62],[.4,.34,.42],.02))
  if(!fine)return
  for(const d of SIDES)b.add('desk',F.BLACK,slab([x+d*.11,1.86,-2.365],[.045,.62,.006],.002,[-.12,0,0]),slab([x+d*.13,1.506,-2.68],[.045,.006,.4],.002),rod([x+d*.22,1.06,-2.86],[x+d*.22,1.06,-2.3],.016,7))
  b.add('desk',F.STEEL,kit.disc(.034,0,.018,14).turned(1,Math.PI).moved(x,1.56,-2.51))
}
function dash(b,fine){
  // Coaming, panel with four screens and rows of keys, console in the middle.
  b.add('desk',F.BLACK,loft([[-4.2,.34],[-4.06,.62],[-3.86,.86],[-3.72,.93],[-3.68,.94]].map(([z,w],i)=>[[-w,2.0-i*.0,z],[-w*.7,2.09,z],[0,2.13,z],[w*.7,2.09,z],[w,2.0,z],[w*.95,1.9,z],[-w*.95,1.9,z]]),{caps:true}))
  b.add('desk',F.DARK_STEEL,slab([0,1.74,-3.76],[1.78,.46,.05],.01,[-.16,0,0]))
  b.add('desk',F.DARK_STEEL,slab([0,1.33,-3.2],[.3,.5,1.1],.02))
  const face=(x,y,w,h,finish,lift=.03)=>slab([x,y,-3.76+lift+(y-1.74)*.16*-1],[w,h,.01],.002,[-.16,0,0])
  const screens=[-.68,-.35,.35,.68]
  b.add('desk',F.SCREEN,...screens.map(x=>face(x,1.78,.24,.2,F.SCREEN,.034)))
  if(!fine)return
  b.add('desk',F.BLACK,...screens.map(x=>face(x,1.78,.29,.25,F.BLACK,.026)))
  const keys=[],lit=[]
  for(const x of screens)for(let i=0;i<4;i++)keys.push(face(x-.09+i*.06,1.66,.03,.014,0,.033),face(x-.09+i*.06,1.9,.03,.014,0,.033))
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){keys.push(face(-.1+i*.066,1.63+j*.056,.04,.024,0,.031));if((i*3+j)%7===0)lit.push(face(-.12+i*.06,1.62+j*.045,.02,.008,0,.036))}
  for(let i=0;i<3;i++)for(let j=0;j<4;j++)keys.push(cube([-.08+i*.08,1.585,-3.58+j*.22],[.055,.014,.07]))
  b.add('desk',F.GREY,...keys).add('desk',F.AMBER_LENS,...lit)
  b.add('desk',F.BLACK,...SIDES.map(s=>merge(rod([s*.05,1.58,-3.0],[s*.05,1.7,-3.05],.009,6),kit.box(.03,.03,.05,[s*.05,1.71,-3.05],.01))))
  b.add('desk',F.STEEL,...screens.map(x=>merge(...[0,1,2].map(i=>kit.disc(.011,0,.018,5).moved(x-.06+i*.06,1.6,-3.7)))))
}
function overhead(b){
  b.add('desk',F.DARK_STEEL,slab([0,2.93,-2.98],[.5,.05,.62],.012,[-.08,0,0]))
  const keys=[]
  for(let i=0;i<5;i++)for(let j=0;j<4;j++)keys.push(cube([-.17+i*.085,2.89,-3.19+j*.14],[.024,.03,.016]))
  b.add('desk',F.WHITE,...keys.filter((_,i)=>i%5)).add('desk',F.RED,...keys.filter((_,i)=>i%5===0))
  b.add('desk',F.YELLOW,...SIDES.map(s=>rod([s*.2,2.86,-3.26],[s*.2,2.78,-3.3],.013,8)))
}
// Two pilots: helmet with visor and microphone, vest, arms on the levers.
export function crew(b,fine){
  for(const s of SIDES){
    const x=s*.52,n=fine?10:4,ball=(c,[w,h,d],e=1)=>loft(steps(-HALF,HALF,fine?6:3).map(a=>ringOf(x+c[0],c[1]+h*Math.sin(a),0,w*Math.cos(a)+.0005,d*Math.cos(a)+.0005,e,n).map(([u,v])=>[u,c[1]+h*Math.sin(a),c[2]+v-(c[1]+h*Math.sin(a))])))
    b.add('crew',F.OLIVE,ball([0,2.36,-2.55],[.135,.15,.155]))
    b.add('crew',F.GLOSS_BLACK,ball([0,2.35,-2.61],[.118,.062,.112]))
    b.add('crew',F.OLIVE,loft([[1.52,.17,.13],[1.72,.17,.12],[1.95,.2,.12],[2.08,.21,.1],[2.15,.13,.08],[2.24,.06,.06]].map(([y,w,d])=>ringOf(x,0,0,w,d,.75,n).map(([u,v])=>[u,y,-2.56+v]))))
    b.add('crew',F.SAND,loft([[1.62,.18,.14],[1.8,.185,.145],[2.02,.18,.13],[2.07,.16,.11]].map(([y,w,d])=>ringOf(x,0,0,w,d,.6,n).map(([u,v])=>[u,y,-2.565+v]))))
    const limb=(pts,r,finish=F.OLIVE)=>b.add('crew',finish,kit.tubeMesh(kit.curve(pts,2),t=>r*(1-.3*t),{n:fine?6:3,caps:fine&&'round'}))
    limb([[x+.2,2.05,-2.56],[x+.25,1.8,-2.62],[x+.12,1.72,-2.95],[x+.02,1.76,-3.34]],.062)
    limb([[x-.2,2.05,-2.56],[x-.29,1.78,-2.6],[x-.3,1.58,-2.85],[x-.3,1.52,-3.05]],.062)
    b.add('crew',F.BLACK,ball([.0,1.77,-3.41],[.042,.05,.055]),ball([-.3,1.51,-3.12],[.042,.045,.06]))
    for(const d of SIDES)limb([[x+d*.1,1.56,-2.62],[x+d*.13,1.6,-3.02],[x+d*.13,1.4,-3.3],[x+d*.12,1.16,-3.6]],.088)
    if(!fine)continue
    for(const d of SIDES)b.add('crew',F.BLACK,slab([x+d*.12,1.17,-3.74],[.09,.09,.26],.03),kit.disc(.045,0,.03,14).turned(1,d*HALF).moved(x+d*.128,2.33,-2.53),slab([x+d*.1,1.9,-2.7],[.045,.4,.012],.004,[.05,0,0]))
    b.add('crew',F.BLACK,tube([[x+.12,2.3,-2.6],[x+.11,2.26,-2.7],[x+.03,2.255,-2.72]],.006,5,4),kit.box(.025,.016,.016,[x+.02,2.255,-2.72],.005))
    b.add('crew',F.SAND,...[-.08,.0,.08].map(q=>slab([x+q,1.75,-2.715],[.065,.1,.035],.01)))
    // The lower face between visor and collar.
    b.add('crew',F.SKIN,ball([0,2.27,-2.6],[.078,.075,.085]))
  }
}
