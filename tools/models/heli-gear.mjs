import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,vertex} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'
import {foil,loft,ringOf,rod,slab,tube,turned,SIDES,TAU,bolt} from './heli-forms.mjs'
import {HALF,at,spot,height,head} from './heli-hull.mjs'
import {tyre} from './heli-tail.mjs'

// Main wheels with their struts, and everything that sits on the nose: the
// sensor ball, the lamp, wire cutters, probes, wipers and aerials.
const AXLE=[1.312,.335,-2.552]
export function mainGear(b,fine){
  const [x,y,z]=AXLE,n=fine?16:6
  for(const s of SIDES)tyre(b,[s*x,y,z],.334,.252,fine)
  // A blister on the flank takes the upper end of the shock absorber.
  b.both('shell',F.TINT,loft([[-3.2,.0],[-3.1,.4],[-2.95,.72],[-2.72,.94],[-2.45,1],[-2.2,.9],[-2,.6],[-1.88,.25],[-1.84,0]].map(([q,k])=>ringOf(1.13,1.12,q,.235*k+.01,.33*k+.01,.55,fine?14:6))))
  b.both('dark',F.TINT,rod([1.13,1.16,-2.62],[1.125,.66,-2.575],.062,n))
  b.both('dark',F.CHROME,rod([1.125,.68,-2.575],[1.12,.4,-2.552],.042,n))
  b.both('dark',F.TINT,rod([1.06,.335,z],[1.2,.335,z],.075,n),rod([.8,.86,-1.72],[1.1,.36,-2.5],.045,n))
  if(!fine)return
  // Scissor links in front, brake with its disc and hose, a jacking point.
  b.both('dark',F.STEEL,slab([1.125,.57,-2.7],[.07,.024,.13],.005,[.75,0,0]),slab([1.12,.45,-2.7],[.07,.024,.13],.005,[-.75,0,0]),rod([1.07,.51,-2.755],[1.18,.51,-2.755],.014,8))
  b.both('dark',F.DISC,kit.disc(.17,0,.014,16).turned(1,HALF).moved(1.17,y,z))
  b.both('dark',F.DARK_STEEL,slab([1.176,.47,-2.47],[.07,.11,.12],.012,[.6,0,0]))
  b.both('dark',F.RUBBER,tube([[1.16,.49,-2.44],[1.05,.62,-2.42],[1.06,.86,-2.5],[1.08,1,-2.52]],.0095,6,6))
  for(const h of [.665,.7])b.both('dark',F.STEEL,turned([1.125,h,-2.576],[1.125,h+.02,-2.577],[[.062,0],[.07,.003],[.07,.017],[.062,.02]],16))
  b.both('dark',F.RED,turned([1.125,.74,-2.58],[1.125,.77,-2.582],[[.0635,0],[.0635,.03]],16))
  b.pair('dark',bolt({r:.02,at:[.85,.8,-1.82],out:[1,0,0]}))
}
export function noseBall(b,fine){
  // A ball in a fork, with the large window, the small one and the ranger.
  const c=[0,1.72,-5.2],r=.205,n=fine?20:8
  b.add('trim',F.TINT,turned([0,1.75,-4.86],[0,1.735,-5.02],[[.27,0],[.262,.08],[.22,.13],[.12,.16],[0,.16]],n))
  b.add('dark',F.TINT,...SIDES.map(s=>loft([[-.13,.05],[-.1,.09],[.06,.13],[.24,.15]].map(([z,h])=>ringOf(s*(r+.022),c[1],c[2]+z,.022,h,.6,fine?10:5)),{caps:true})))
  b.add('dark',F.TINT,kit.spin(Array.from({length:fine?11:5},(_,i)=>{const a=-HALF+Math.PI*i/(fine?10:4);return [r*Math.cos(a),r*Math.sin(a)]}),n).moved(...c))
  const eye=(u,v,q,finish)=>{
    const d=Math.sqrt(Math.max(0,r*r-u*u-v*v)),out=[u*.35,v*.35,-1],o={at:[c[0]+u,c[1]+v,c[2]-d+q*.2],out}
    b.put('dark',kit.place([[F.DARK_STEEL,kit.turn([[q*1.25,-.02],[q*1.25,.022],[q*1.15,.03],[q,.03],[q*.97,.01]],fine?14:6)],[finish,kit.turn([[q*.98,.012],[0,.02]],fine?14:6)]],o))
  }
  eye(-.055,.03,.082,F.WINDOW)
  eye(.095,.055,.04,F.AMBER_LENS)
  eye(.075,-.075,.032,F.WINDOW)
  if(!fine)return
  const bolts=new Mesh()
  for(const s of SIDES)for(let i=0;i<8;i++){const a=TAU*i/8;head(bolts,vertex([s*(r+.045),c[1]+.045*Math.cos(a),c[2]+.02+.045*Math.sin(a)],[s,0,0]),.008,.007,6)}
  for(let i=0;i<14;i++){const a=TAU*i/14;head(bolts,vertex([.245*Math.sin(a),1.74+.245*Math.cos(a),-4.955],[.35*Math.sin(a),.35*Math.cos(a),-.87]),.0085)}
  b.add('dark',F.STEEL,bolts)
}
export const LAMP=[.62,.76,-3.62]
export function searchlight(b,fine){
  const [x,y,z]=LAMP,n=fine?16:7,run=p=>turned([x,y,z+.2],[x,y,z-.8],p,n)
  b.add('dark',F.BLACK,run([[0,-.07],[.09,-.05],[.135,.02],[.15,.12],[.155,.2],[.142,.205],[.138,.19]]))
  b.add('dark',F.TINT,rod([x,y+.12,z+.12],[x-.03,.95,z+.14],.032,fine?12:5))
  if(!fine)return
  b.add('dark',F.STEEL,run([[.151,.17],[.16,.172],[.16,.186],[.151,.19]]))
  for(const s of SIDES)b.add('dark',F.TINT,slab([x+s*.163,y+.05,z+.1],[.018,.2,.05],.005))
  b.add('dark',F.TINT,slab([x,y+.155,z+.1],[.34,.02,.05],.005))
  const fins=[]
  for(let i=0;i<5;i++)fins.push(run([[.1,-.03+i*.025],[.138,-.024+i*.025],[.1,-.018+i*.025]]))
  b.add('dark',F.BLACK,...fins)
  b.add('dark',F.RUBBER,tube([[x,y+.02,z+.26],[x-.02,y+.12,z+.34],[x-.04,.96,z+.3]],.01,6,5))
}
export function noseFittings(b,fine){
  cutters(b,fine)
  if(!fine)return
  for(const s of SIDES){
    // Pitot tube on a short arm, a bump of the warning receiver, wiper.
    const p=spot([-4.55,at(-4.55,1.9)])
    b.add('dark',F.STEEL,tube([[s*p[0],p[1],p[2]],[s*(p[0]+.11),p[1]+.015,p[2]-.02],[s*(p[0]+.14),p[1]+.02,p[2]-.12],[s*(p[0]+.14),p[1]+.02,p[2]-.36]],.011,7,5))
    b.add('dark',F.BLACK,slab([s*(p[0]+.005),p[1],p[2]],[.03,.05,.12],.008))
    const q=spot([-4.74,at(-4.74,1.5)])
    b.put('trim',kit.place([[F.GREY,kit.dome(.055,.05,10,3)],[F.STEEL,merge(...[0,1,2,3].map(i=>kit.disc(.006,0,.004,6).moved(.068*Math.cos(i*HALF+.78),.068*Math.sin(i*HALF+.78),0)))]],{at:[s*q[0],q[1],q[2]],out:[s*q[3],q[4],q[5]]}))
    wiper(b,s)
    // Blade aerial below the belly, a step light, tie-down rings.
    b.add('dark',F.STEEL,kit.turn([[.028,0],[.034,.006],[.034,.014],[.028,.02]],14).turned(1,HALF).moved(s*1.0,height(-1).low+.03,-1.1),kit.turn([[.028,0],[.034,.006],[.034,.014],[.028,.02]],14).turned(1,HALF).moved(s*1.0,height(1).low+.03,1.5))
  }
  for(const [x,z,h] of [[.25,.9,.24],[-.3,1.6,.17]])b.add('dark',F.BLACK,foil([{le:[x,.83,z],te:[x,.83,z+.24],t:.034},{le:[x,.83-h,z+.12],te:[x,.83-h,z+.22],t:.014}],[1,0,0],{n:5}))
  // Whips on the roof and a flat receiver.
  b.add('dark',F.BLACK,tube([[-.45,3.08,2.32],[-.47,3.7,2.5],[-.5,4.1,2.78]],.0065,5,5),kit.spin([[.03,3.05],[.03,3.1],[.012,3.13],[0,3.13]],10).moved(-.45,0,2.32))
}
function cutters(b,fine){
  // Blades that cut a cable before it reaches the rotor or the gear.
  const n=fine?6:2
  b.add('dark',F.BLACK,foil([{le:[0,3,-3.3],te:[0,3.02,-2.92],t:.03},{le:[0,3.5,-3.62],te:[0,3.5,-3.42],t:.022}],[1,0,0],{n}),
    foil([{le:[0,1.24,-4.78],te:[0,1.13,-4.62],t:.03},{le:[0,.86,-4.98],te:[0,.82,-4.86],t:.02}],[1,0,0],{n}))
  if(fine)b.add('dark',F.STEEL,slab([0,3.46,-3.655],[.006,.13,.05],.001,[-.55,0,0]),slab([0,.88,-5],[.006,.1,.04],.001,[.5,0,0]))
}
function wiper(b,s){
  const at2=(z,a,l)=>{const v=spot([z,a],l);return [s*v[0],v[1],v[2]]}
  const root=at2(-4.4,1.32,.02),tip=at2(-3.78,1.3,.05)
  b.add('dark',F.BLACK,tube([root,at2(-4.1,1.31,.055),tip],.0085,6,5),kit.spin([[.026,0],[.026,.03],[.014,.04],[0,.04]],12).moved(root[0],root[1]-.012,root[2]))
  b.add('dark',F.RUBBER,tube([-.36,-.18,0,.18,.36].map(d=>at2(-3.78+d*.35,1.3-d*.72,.012)),.0065,5))
  b.add('dark',F.BLACK,tube([-.2,0,.2].map(d=>at2(-3.78+d*.35,1.3-d*.72,.03)),.006,5))
}
