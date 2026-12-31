import {TAU} from '../../src/game/common.js'
import {steps} from '../../src/game/automotive-mesh.js'
import {F,around,at,bolts,box,brick,circle,cropped,disc,pane,plate,ring,rolled,row,shifted,stand,tube,wall} from './apc-tools.mjs'
import {lower,roof,upper} from './apc-hull.mjs'
import {aerial,away,axe,bag,bundle,cable,extinguisher,grabHandle,hinge,jerryCan,lever,louvre,periscope,pickaxe,shovel,strap} from './apc-gear.mjs'

// Everything that is bolted onto the hull of the carrier: the running gear
// between its wheels, the hatches of the roof, exhaust, tools and luggage.
const WHEELS=[-2.395,-1.082,1.048,2.393],HUB=.578
const L2=.2222,X=(s,z)=>-s*z

export function runningGear(m){
  if(!m.fine){
    for(const z of WHEELS)m.add(F.DARK_STEEL,brick(wall([0,HUB,z],[0,0,1]),[0,0,0],[2.1,.14,.14]))
    return
  }
  m.twice(h=>{
    for(const z of WHEELS){
      const a=[1.06,HUB,z],arm=(y0,y1,x0,w,r)=>{
        for(const s of [-1,1])h.add(F.OWN,tube([[x0,y0,z+s*w],[1.03,y1,z+s*.03]],r,{n:7,caps:false}))
      }
      arm(.60,.44,.62,.24,.030)
      arm(.90,.74,1.0,.17,.022)
      h.add(F.DARK_STEEL,tube([[.45,HUB+.01,z],a],.037,{n:8}))
      const axle=wall([.70,HUB+.01,z],[1,0,0])
      h.add(F.RUBBER,stand(axle,[[.085,0],[.085,.03],[.066,.045],[.08,.06],[.06,.075],[.074,.09],[.053,.105],[.066,.12],[.045,.14]],12))
      const hub=wall([.985,HUB,z],[1,0,0])
      h.add(F.OWN,stand(hub,[[.05,0],[.17,.01],[.185,.03],[.185,.075]],16),brick(wall([1.0,HUB,z],[1,0,0]),[0,0,0],[.12,.36,.06]))
      // Spring and damper stand in front of the axle.
      const foot=[1.0,.52,z+.13],head=[.985,1.17,z+.10],p=t=>foot.map((v,k)=>v+(head[k]-v)*t)
      h.add(F.BLACK,tube([p(0),p(.55)],.030,{n:8}))
      h.add(F.CHROME,tube([p(.5),p(1)],.014,{n:6}))
      h.add(F.OWN,tube([p(.28),p(.31)],.075,{n:10}))
      h.add(F.YELLOW,tube(steps(0,1,34).map(t=>{const q=p(.31+t*.66),b=TAU*4.2*t;return [q[0]+.057*Math.cos(b),q[1],q[2]+.057*Math.sin(b)]}),.0105,{n:4}))
      h.add(F.RUBBER,tube([[.9,1.05,z-.12],[.96,.86,z-.17],[1.0,.66,z-.12]],.010,{n:5,bend:.1}))
      h.add(F.RUBBER,tube([[1.0,1.17,z-.2],[1.0,1.08,z-.2]],.05,{n:8}))
    }
    // Pipes along the tub and the housings of the final drives.
    for(const y of [.98,1.05])h.add(F.DARK_STEEL,tube([[1.035,y,-2.9],[1.035,y,2.95]],.012,{n:5}))
    for(const z of [-1.74,1.72])h.add(F.OWN,tube([[.40,.565,z-.45],[.40,.565,z+.45]],.13,{n:10}))
  })
}

// A round hatch: coaming, seal, domed lid with its hinge and a handle.
function hatch(m,x,z,r,turn=0){
  const f=rolled(shifted(roof,x,-z,.012),turn)
  m.add(F.OWN,disc(f,r*1.14,.03,28,.008))
  m.add(F.RUBBER,disc(shifted(f,0,0,.03),r*1.02,.012,28,.003))
  m.add(F.OWN,stand(shifted(f,0,0,.042),[[r,0],[r,.022],[r*.95,.032],[r*.6,.040],[0,.044]],28))
  hinge(m,rolled(shifted(f,0,-r*1.09,.04),Math.PI/2),.2,.018,.06)
  if(!m.fine)return
  grabHandle(m,shifted(f,0,r*.45,.075),.16,.045,.009)
  lever(m,shifted(f,-.05,-.02,.082),.12,.4)
  m.add(F.OWN,...bolts(f,circle(r*1.08,14,0,0,.2).map(p=>[...p,.03]),.0095,.008))
}
export function onRoof(m){
  // Hatches of driver and commander, three prisms in front of each.
  for(const s of [-1,1]){
    hatch(m,s*.62,-1.70,.235)
    for(const [dx,z,turn] of [[-.24,-1.93,.42],[0,-1.995,0],[.24,-1.93,-.42]]){
      const p=wall([s*.62+dx,2.212,z],[0,1,0],[0,0,-1])
      // The glass looks along the road, slightly to its own side.
      const g=away(rolled(p,turn),[0,1,0],[0,0,1])
      periscope(m,shifted(g,0,0,-.04),.15,.075,.07)
    }
  }
  // Bearing ring under the turret.
  const c=wall([0,2.212,-.511],[0,1,0],[0,0,-1])
  m.add(F.OWN,disc(c,.86,.018,m.fine?40:16))
  if(m.fine)m.add(F.OWN,...bolts(c,circle(.825,28).map(p=>[...p,.018]),.0095,.009))
  // Behind it the engine breathes on the right, the squad climbs out on the left.
  const grille=shifted(roof,.60,-1.35,.012)
  louvre(m,grille,.80,1.10,13,{deep:.05,rim:.045})
  for(const [i,z] of [.98,1.68].entries()){
    const f=shifted(roof,-.58,-z,.012)
    m.add(F.OWN,ring(f,cropped(-.44,.44,-.32,.32,.05),cropped(-.39,.39,-.27,.27,.04),.035,{bevel:.007}))
    m.add(F.RUBBER,plate(f,cropped(-.385,.385,-.265,.265,.04),.03,{bevel:0,rim:0}))
    m.add(F.OWN,plate(f,cropped(-.375,.375,-.255,.255,.04),.05,{base:.02,bevel:.012}))
    const t=shifted(f,0,0,.05)
    m.add(F.OWN,...[-.22,0,.22].map(x=>plate(shifted(t,x,0),box(-.016,.016,-.2,.2),.012,{bevel:.006,rim:.005})))
    if(!m.fine)continue
    for(const y of [-.17,.17])hinge(m,shifted(f,-.40,y,.035),.12,.016,.05)
    grabHandle(m,rolled(shifted(t,.30,0),Math.PI/2),.16,.045,.009)
    lever(m,shifted(t,.11,i?-.1:.1),.13,.3)
    m.add(F.OWN,...bolts(f,around(-.44,.44,-.32,.32,.025,5,4).map(p=>[...p,.035]),.008,.007))
  }
  luggage(m)
  for(const s of [-1,1]){
    aerial(m,[s*1.02,2.214,2.02],2.15,[s*.16,.30])
    // Eyes to lift the hull by, and rails along the edge of the roof.
    for(const z of [-1.52,3.18]){
      const e=wall([s*1.06,2.212,z],[0,1,0],[0,0,-1])
      m.add(F.OWN,plate(e,box(-.04,.04,-.07,.07),.012))
      m.add(F.DARK_STEEL,tube([[0,-.045,.01],[0,-.045,.07],[0,.045,.07],[0,.045,.01]].map(p=>at(e,...p)),.013,{n:7,bend:.04,k:3}))
    }
  }
}
// A rack behind the spare wheel with what a squad brings along.
function luggage(m){
  const f=shifted(roof,.62,-2.72,.012),w=.84,d=1.0,h=.26,r=.0125
  for(const z of [.02,h])m.add(F.OWN,tube([[-w/2,-d/2,z],[w/2,-d/2,z],[w/2,d/2,z],[-w/2,d/2,z],[-w/2,-d/2,z]].map(p=>at(f,...p)),r,{n:6}))
  for(const [x,y] of [...row([-w/2,-d/2],[w/2,-d/2],4),...row([-w/2,d/2],[w/2,d/2],4),[-w/2,0],[w/2,0]])m.add(F.OWN,tube([at(f,x,y,0),at(f,x,y,h)],r*.8,{n:5,caps:false}))
  const stand2=(x,y,turn)=>rolled(shifted(f,x,y,.01),turn),up=(g)=>away(g,[0,-1,0],[0,0,1])
  bag(m,shifted(up(stand2(-.18,-.12,.1)),0,0,0),.44,.32,.30,1)
  bag(m,shifted(up(stand2(.22,-.10,-.15)),0,0,0),.36,.38,.28,3)
  bag(m,shifted(up(stand2(.0,.42,.05)),0,0,0),.60,.27,.32,5,F.CLOTH)
  bundle(m,shifted(up(f),0,.29,-.10),.80,.085,F.CANVAS,3)
  // Straps that hold the spare wheel down on its bed.
  const b=wall([-.50,2.212,2.70],[0,1,0],[0,0,-1])
  for(const x of [-.3,.3])m.add(F.OWN,plate(shifted(b,x,0),box(-.05,.05,-.52,.52),.03,{bevel:.006}))
  m.add(F.DARK_STEEL,tube([at(b,0,0,.0),at(b,0,0,.245)],.03,{n:8}),brick(shifted(b,0,0,.235),[0,0,0],[.26,.05,.02]))
  if(m.fine)m.add(F.OWN,disc(shifted(b,0,0,.245),.05,.022,8))
}

// Silencer behind a perforated shield, its pipe turned away from the hull.
function exhaust(m){
  const u=upper(1),z0=1.50,z1=2.50,f=shifted(u,X(1,(z0+z1)/2),.0,.0)
  m.add(F.RUSTY,tube([at(f,-.48,0,.13),at(f,.48,0,.13)],.10,{n:14}))
  m.add(F.DARK_STEEL,tube([at(f,.44,0,.13),at(f,.62,0,.13),at(f,.70,0,.02)],.045,{n:10,bend:.08}))
  m.add(F.RUSTY,tube([at(f,-.46,.02,.13),at(f,-.66,.04,.14),at(f,-.76,.10,.20)],.052,{n:12,bend:.1,k:4,caps:false}))
  const mouth=away(shifted(f,-.757,.098,.198),[-.70,.42,.45],[0,0,1])
  m.add(F.GAP,pane(mouth,circle(.047,12)))
  // The shield is bent around it: three strips with rows of slots.
  for(const [y,z,tilt] of [[-.10,.17,-.75],[0,.245,0],[.10,.17,.75]]){
    const g=away(shifted(f,0,y,z),[0,Math.sin(tilt),Math.cos(tilt)],[0,Math.cos(tilt),-Math.sin(tilt)])
    m.add(F.OWN,plate(g,cropped(-.47,.47,-.075,.075,.015),.006,{base:-.004,bevel:.002,rim:.015}))
    if(!m.fine)continue
    m.add(F.GAP,...Array.from({length:22},(_,i)=>pane(shifted(g,-.42+(i>>1)*.084,(i%2?.032:-.032)),[[-.026,-.013],[.026,-.013],[.030,0],[.026,.013],[-.026,.013],[-.030,0]],.0065)))
  }
  m.add(F.OWN,...[-.40,.40].map(x=>brick(shifted(f,x,0,.06),[0,0,0],[.05,.30,.13])))
  if(m.fine)m.add(F.OWN,...bolts(f,[[-.40,.13,.125],[.40,.13,.125],[-.40,-.13,.125],[.40,-.13,.125]],.011,.01))
  // Air for the engine in front of it.
  louvre(m,shifted(u,X(1,.98),.0,.014),.74,.40,8,{deep:.05,rim:.04})
}

export function stowage(m){
  exhaust(m)
  // A cage of tubes along both sides, filled on the left, with cans on the right.
  for(const [s,z0,z1] of [[-1,1.50,3.30],[1,2.72,3.30]]){
    const u=upper(s),q=(z,y,d)=>at(u,X(s,z),y,d),r=.0115
    for(const [y,d] of [[-.255,.17],[-.03,.235],[.20,.245]])m.add(F.OWN,tube([q(z0,y,.01),q(z0,y,d),q(z1,y,d),q(z1,y,.01)],r,{n:6,bend:.05,k:3,caps:false}))
    const n=Math.max(2,Math.round((z1-z0)/.30))
    for(let i=0;i<=n;i++){const z=z0+(z1-z0)*i/n;m.add(F.OWN,tube([q(z,-.27,.0),q(z,-.255,.17),q(z,-.03,.235),q(z,.20,.245)],r*.85,{n:5,bend:.03,k:2,caps:false}))}
  }
  const u=upper(-1),bags=[[1.76,.46,.40,.20,2,F.CANVAS],[2.24,.42,.44,.20,4,F.CLOTH],[2.70,.44,.37,.21,6,F.CANVAS],[3.10,.32,.42,.19,8,F.OLIVE]]
  for(const [z,w,h,d,seed,finish] of bags)bag(m,shifted(u,X(-1,z),-.25,.015),w,h,d,seed,finish)
  bundle(m,shifted(u,X(-1,2.38),.17,.03),1.5,.075,F.CANVAS,4)
  const cans=upper(1)
  for(const z of [2.88])jerryCan(m,shifted(cans,X(1,z),-.24,.015))
  bag(m,shifted(cans,X(1,3.15),-.24,.015),.25,.38,.18,7,F.CANVAS)
  // Tools on the left, the towing rope and an extinguisher on the right.
  const l=lower(-1),deep=.064
  shovel(m,shifted(l,X(-1,1.13),.11,deep),1.10)
  crossed(m,l,deep)
  for(const [i,z] of [2.75,3.13].entries()){
    const can=shifted(l,X(-1,z),-.185,.066)
    jerryCan(m,can,i?F.TINT:F.TINT)
    strap(m,can,.05,.40,.155,{wide:.035})
  }
  const p=lower(1),on=(z,y,d=.085)=>at(p,X(1,z),y,d)
  cable(m,[on(.62,-.10),on(.80,-.13),on(2.95,-.13),on(3.18,-.02),on(2.95,.11),on(1.02,.11),on(.86,.02),on(1.02,-.055),on(2.75,-.055),on(2.92,.0)],.0135)
  if(m.fine)for(const z of [1.25,2.0,2.62])m.add(F.OWN,plate(shifted(p,X(1,z),-.01,.064),box(-.03,.03,-.17,.17),.05,{base:.035,bevel:.004,rim:0}),...bolts(p,[[X(1,z),-.16,.114],[X(1,z),.14,.114]],.008,.007))
  extinguisher(m,shifted(p,X(1,-1.98),-.205,.062))
}
function crossed(m,l,deep){
  axe(m,shifted(l,X(-1,1.05),-.06,deep),.84)
  pickaxe(m,shifted(l,X(-1,2.12),.02,deep),.92)
}
