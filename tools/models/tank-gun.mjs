// The gun of the tank with its canvas cover, and the machine gun on the roof.
import {FINISH as F} from '../../src/game/finishes.js'
import {merge,TAU,SIDES,slab,cube,prism,disc,turned,bolt,bolts,boltRing,tube,bent,stand,sheet,steps,lathe,worn,mix} from './tank-solid.mjs'
import {Pile} from './tank-pile.mjs'

const {sin,cos,PI}=Math
export const AXIS=2.0315,TRUNNION=-1.873
// Turned around y, laid along the gun: heights are metres in front of the trunnion.
const laid=m=>m.turned(0,-PI/2).moved(0,AXIS,TRUNNION)
const along=(profile,n,wear)=>laid(turned(profile,n,wear))

// ---- Mantlet: it follows the gun up and down but not its recoil ----------------
// Canvas in folds from the edge of the mantlet to a ring around the barrel.
function cover(close){
  const n=close?26:10,rows=close?24:3,from=[.35,.215],z0=.17,z1=.64,ring=.158
  const at=(a,t)=>{
    // A box with round corners becomes a circle.
    const c=cos(a),s=sin(a),box=1/Math.max(Math.abs(c)/from[0],Math.abs(s)/from[1],(Math.abs(c)/from[0]+Math.abs(s)/from[1])/1.62)
    const e=t*t*(3-2*t),fold=close?Math.sin(t*PI*9)*.5+.5:0
    const k=mix(box,ring,e)+Math.sin(t*PI)*(.03+.034*fold)*(1+.35*sin(a*3+t*7))+(close?.007*sin(a*11+t*19)*Math.sin(t*PI):0)-.02*Math.sin(t*PI)*Math.max(0,s)
    return [c*k,AXIS+s*k-.018*Math.sin(t*PI),TRUNNION-mix(z0,z1,t)]
  }
  const m=sheet(steps(0,TAU,n),steps(0,1,rows),at,{h:.01,k:.004}),v=m.v[(rows>>1)*6]
  return v[0]*v[3]+(v[1]-AXIS)*v[4]<0?m.reversed():m
}
export const COAX=[.42,-.02]
export function mantlet(close){
  const out=new Pile(),y=AXIS,z=TRUNNION
  const front=[[z-.1,y-.27],[z-.18,y-.235],[z-.18,y+.235],[z-.1,y+.27]]
  out.add(F.OWN,prism(0,[...front,[z+.3,y+.27],[z+.3,y-.27]],-.475,.475,{bevel:close?.012:0}))
  out.add(F.CANVAS,cover(close))
  if(!close)return out
  out.add(F.OWN,along([[.158,.6],[.174,.605],[.174,.605],[.174,.655],[.174,.655],[.15,.66]],26,.6))
  out.add(F.DARK_STEEL,laid(boltRing([0,.655,0],[0,1,0],.163,10,.0095,.008)))
  // The rim that clamps the canvas, screwed down all round.
  for(const s of SIDES){
    out.add(F.OWN,slab([-.37,y+s*.218-.014,z-.196],[.36,y+s*.218+.014,z-.176],{bevel:.004}))
    out.add(F.DARK_STEEL,bolts([-.33,y+s*.218,z-.196],[.32,y+s*.218,z-.196],8,[0,0,-1],.0105,.008))
  }
  for(const x of [-.36,.35])out.add(F.OWN,slab([x-.012,y-.23,z-.196],[x+.012,y+.23,z-.1761],{bevel:.004}))
  // Port and barrel of the machine gun beside the main gun.
  const [cx,cy]=COAX
  out.add(F.OWN,stand(turned([[.05,-.02],[.05,.05],[.05,.05],[.03,.055]],14,.8),[cx,y+cy,z-.17],[0,0,-1]))
  out.add(F.GAP,stand(turned([[.031,.053],[0,.053]],10,0),[cx,y+cy,z-.17],[0,0,-1]))
  out.add(F.DARK_STEEL,tube([[cx,y+cy,z-.2],[cx,y+cy,z-.4]],.0175,8,{caps:false,wear:.7}),stand(turned([[.0175,0],[.026,.01],[.026,.07],[.026,.07],[.012,.072]],9,.8),[cx,y+cy,z-.38],[0,0,-1]))
  out.add(F.GAP,stand(turned([[.0125,.0725],[0,.0725]],8,0),[cx,y+cy,z-.38],[0,0,-1]))
  return out
}

// ---- Barrel ------------------------------------------------------------------
export function barrel(close){
  const out=new Pile(),r=.122
  if(!close){
    out.add(F.OWN,along([[r,.2],[r,1.95],[.17,2.0],[.172,2.05],[.172,2.65],[.17,2.7],[r,2.75],[r,4.1],[.14,4.11],[.14,4.4]],12,.3))
    out.add(F.GAP,along([[.14,4.405],[0,4.405]],12,0))
    return out
  }
  // Tubes of the thermal sleeve, a clamp over every joint.
  const joints=[.62,1.18,1.74,2.92,3.52,4.08],sleeve=(a,b,q=r)=>along([[q-.006,a],[q,a+.012],[q,b-.012],[q-.006,b]],22,.25)
  for(const [a,b] of [[.2,.62],[.62,1.18],[1.18,1.74],[1.74,1.95],[2.75,2.92],[2.92,3.52],[3.52,4.08]])out.add(F.OWN,sleeve(a,b))
  for(const a of joints){
    out.add(F.OWN,along([[r+.001,a-.03],[r+.011,a-.026],[r+.011,a+.026],[r+.001,a+.03]],22,.8))
    out.add(F.STEEL,cube([0,AXIS-r-.018,TRUNNION-a],[.05,.026,.034],{bevel:.004}),tube([[-.036,AXIS-r-.02,TRUNNION-a],[.036,AXIS-r-.02,TRUNNION-a]],.0075,6))
  }
  // The fume extractor: a fat sleeve with screwed rings.
  out.add(F.OWN,along([[r,1.925],[.132,1.93],[.132,1.955],[.132,1.955],[.166,2.03],[.172,2.06],[.172,2.06],[.172,2.31],[.172,2.31],[.179,2.315],[.179,2.315],[.179,2.375],[.179,2.375],[.172,2.38],[.172,2.38],[.172,2.63],[.172,2.63],[.166,2.66],[.132,2.735],[.132,2.735],[.132,2.76],[r,2.765]],26,.45))
  out.add(F.DARK_STEEL,laid(boltRing([0,1.955,0],[0,1,0],.143,12,.0085,.008)),laid(merge(...Array.from({length:10},(_,i)=>{const a=TAU*i/10;return bolt([sin(a)*.179,2.345,cos(a)*.179],[sin(a),0,cos(a)],.0095,.007)}))))
  // The muzzle: bare steel at the mouth, the mirror of the sight on top.
  out.add(F.OWN,along([[r,4.085],[.139,4.1],[.1415,4.12],[.1415,4.12],[.1415,4.36]],24,.5),along([[.1415,4.12],[.147,4.125],[.147,4.125],[.147,4.155],[.147,4.155],[.1415,4.16]],24,.9))
  out.add(F.STEEL,along([[.1415,4.36],[.1415,4.4],[.1415,4.4],[.132,4.409],[.132,4.409],[.066,4.409],[.066,4.409],[.0605,4.4]],24,.8))
  out.add(F.DARK_STEEL,laid(worn(lathe([[.0605,3.9],[.0605,4.401]],22,{inward:true}),.3)))
  out.add(F.GAP,along([[.0605,3.9],[0,3.9]],12,0))
  const z=TRUNNION-4.25,y=AXIS+.1415
  out.add(F.OWN,prism(0,[[z-.075,y-.01],[z+.075,y-.01],[z+.06,y+.052],[z-.05,y+.062]],-.034,.034,{bevel:.007}),slab([-.05,y-.012,z-.05],[.05,y+.006,z+.06],{bevel:.004}))
  out.add(F.WINDOW,slab([-.022,y+.008,z+.066],[.022,y+.042,z+.0725],{bevel:0}))
  out.add(F.DARK_STEEL,...SIDES.flatMap(s=>[-.03,.04].map(a=>bolt([s*.042,y+.006,z+a],[0,1,0],.007,.006))))
  return out
}

// ---- Machine gun on the ring of the commander ----------------------------------
export function machineGun(out){
  const x=.691,y=2.785,z=-.3,g=new Pile()
  // Arm and cradle that carry it.
  g.add(F.OWN,tube(bent([[x-.04,2.47,-.44],[x-.02,2.6,-.47],[x,2.64,-.42]],.05,3),.03,8,{wear:.6}),disc(.052,.05,12,.008).moved(x,2.625,-.42),
    ...SIDES.map(s=>slab([x+s*.066-.007,y-.115,z-.24],[x+s*.066+.007,y+.02,z+.02],{bevel:.004})),slab([x-.073,y-.125,z-.24],[x+.073,y-.108,z+.05],{bevel:.004}))
  g.add(F.DARK_STEEL,...SIDES.map(s=>bolt([x+s*.073,y-.02,z-.1],[s,0,0],.02,.014,{ring:true})))
  // Receiver with its cover, feed tray, bolt handle, spade grips and trigger.
  g.add(F.BLACK,slab([x-.052,y-.075,z-.24],[x+.052,y+.045,z+.27],{bevel:.006}),slab([x-.048,y+.047,z-.2],[x+.048,y+.072,z+.18],{bevel:.008}),slab([x-.075,y+.0,z-.12],[x+.075,y+.038,z+.02],{bevel:.004}),
    slab([x-.058,y-.09,z+.268],[x+.058,y+.055,z+.29],{bevel:.004}))
  g.add(F.DARK_STEEL,tube([[x+.05,y+.012,z+.1],[x+.105,y+.012,z+.1]],.011,7,{wear:.9}),tube([[x-.028,y+.074,z-.16],[x+.028,y+.074,z-.16]],.012,7,{wear:.9}),
    ...SIDES.map(s=>tube(bent([[x+s*.045,y+.04,z+.285],[x+s*.045,y+.04,z+.35],[x+s*.045,y-.075,z+.35],[x+s*.045,y-.075,z+.285]],.02,3),.008,6,{caps:false,wear:.8})),
    tube([[x-.045,y-.018,z+.35],[x+.045,y-.018,z+.35]],.007,5))
  g.add(F.WOOD,...SIDES.map(s=>tube([[x+s*.045,y-.06,z+.35],[x+s*.045,y+.025,z+.35]],.0145,8)))
  // Barrel: a jacket with rows of holes, the bare tube, a flash hider.
  const b=(p,n=12,w=.4)=>stand(turned(p,n,w),[x,y-.004,z-.24],[0,0,-1])
  g.add(F.BLACK,b([[.034,0],[.034,.02],[.034,.02],[.03,.025],[.03,.3],[.03,.3],[.034,.305],[.034,.33],[.034,.33],[.019,.335]]),b([[.019,.33],[.017,.66]],10),b([[.017,.655],[.026,.665],[.03,.74],[.03,.74],[.013,.742]],10,.8))
  g.add(F.GAP,b([[.0135,.7425],[0,.7425]],8,0),...[0,1,2,3,4].flatMap(i=>[0,1,2,3].map(j=>{
    const a=TAU*(i+(j%2)*.5)/5,q=[sin(a),cos(a)]
    return stand(turned([[.0095,.0008],[0,.0008]],5,0),[x+q[0]*.03,y-.004+q[1]*.03,z-.31-j*.062],[q[0],q[1],0])
  })))
  g.add(F.DARK_STEEL,prism(0,[[z-.86,y+.012],[z-.82,y+.012],[z-.83,y+.05],[z-.85,y+.05]],x-.004,x+.004,{bevel:0}),slab([x-.02,y+.07,z+.1],[x+.02,y+.105,z+.112],{bevel:.003}))
  // The box of its belt, and the belt over the edge.
  const c=[x-.155,y-.06,z-.05]
  g.add(F.OLIVE,cube(c,[.13,.19,.27],{bevel:.008,rim:.02}),cube([c[0],c[1]+.1,c[2]],[.138,.016,.278],{bevel:.004}),...SIDES.map(s=>tube([[c[0]-.066,c[1]-.03,c[2]+s*.07],[c[0]-.066,c[1]+.05,c[2]+s*.07]],.006,5)))
  g.add(F.STEEL,cube([c[0]-.068,c[1]+.08,c[2]],[.01,.05,.035],{bevel:.002}))
  g.add(F.OWN,slab([x-.09,y-.13,z-.17],[x-.06,y-.105,z+.07],{bevel:.003}),slab([c[0]-.07,c[1]-.105,c[2]-.14],[x-.06,c[1]-.093,c[2]+.14],{bevel:.003}))
  for(let i=0;i<9;i++){
    const t=i/8,px=mix(c[0]+.02,x-.06,t),py=c[1]+.112+.052*sin(t*PI*.62),q=stand(merge(turned([[.0068,-.04],[.0068,.03],[.0045,.042]],6,.5)),[px,py,c[2]-.0],[0,0,-1])
    g.add(F.BRASS,q)
    g.add(F.COPPER,stand(turned([[.0045,.042],[.0035,.058],[0,.066]],6,.5),[px,py,c[2]],[0,0,-1]))
  }
  out.join(g)
}
