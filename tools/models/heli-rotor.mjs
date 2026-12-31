import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,vertex,mix} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'
import {foil,loft,ringOf,rod,slab,tube,turned,SIDES,TAU} from './heli-forms.mjs'
import {head} from './heli-hull.mjs'

// Rotor head and blades. The mast stands at x=z=0; the blades leave it at
// y=4.158 along plus and minus x and z.
const AXIS=4.158
const about=(mesh,i)=>mesh.turned(1,TAU*i/4)
export function mast(b,fine){
  // What does not turn: the lower ring of the swash plate and what tilts it.
  const n=fine?30:10
  b.add('dark',F.STEEL,kit.spin([[.115,3.78],[.115,3.99],[0,3.99]],n))
  b.add('dark',F.ALUMINIUM,kit.spin([[.13,3.8],[.25,3.8],[.272,3.812],[.272,3.838],[.25,3.85],[.13,3.85]],n))
  if(!fine)return
  for(const a of [.6,2.7,4.8]){
    const s=Math.sin(a),c=Math.cos(a)
    b.add('dark',F.TINT,rod([.4*s,3.56,.4*c],[.33*s,3.71,.33*c],.038,12))
    b.add('dark',F.CHROME,rod([.33*s,3.71,.33*c],[.285*s,3.81,.285*c],.018,10))
    b.add('dark',F.STEEL,kit.disc(.028,-.02,.02,10).turned(1,a+Math.PI/2).moved(.283*s,3.815,.283*c))
    b.add('dark',F.RUBBER,tube([[.42*s,3.6,.42*c],[.47*s,3.68,.47*c],[.4*s,3.74,.4*c],[.34*s,3.7,.34*c]],.008,5,4))
  }
  // The scissor that keeps the lower ring from turning along.
  b.add('dark',F.STEEL,slab([-.25,3.77,.17],[.02,.13,.045],.004,[0,-.95,0]),slab([-.2,3.72,.14],[.02,.045,.13],.004,[0,-.95,0]))
}
export function rotorHead(b,fine){
  const n=fine?18:5
  b.add('head',F.ALUMINIUM,kit.spin([[.13,3.862],[.24,3.862],[.262,3.874],[.262,3.9],[.24,3.912],[.13,3.912]],n))
  b.add('head',F.DARK_STEEL,kit.spin([[.1,3.9],[.1,4.03],[.2,4.05],[.24,4.075],[.24,4.235],[.2,4.262],[.1,4.27]],n))
  // The cap over the hub.
  b.add('head',F.TINT,kit.spin([[.1,4.27],[.29,4.275],[.315,4.295],[.3,4.325],[.2,4.368],[.08,4.384],[0,4.386]],n))
  for(let i=0;i<4;i++)arm(b,i,fine)
  if(!fine)return
  const bolts=new Mesh()
  for(let i=0;i<12;i++){const a=TAU*i/12;head(bolts,vertex([.262*Math.sin(a),4.345,.262*Math.cos(a)],[.32*Math.sin(a),.93,.32*Math.cos(a)]),.0095)}
  for(let i=0;i<16;i++){const a=TAU*i/16;head(bolts,vertex([.215*Math.sin(a),4.258,.215*Math.cos(a)],[0,1,0]),.013,.016,6)}
  b.add('head',F.STEEL,bolts)
}
function arm(b,i,fine){
  const put=(finish,...m)=>b.add('head',finish,...m.map(x=>about(x,i))),n=fine?11:4
  // Forked hub arm, rubber bearing, grip, and the two bolts that hold the blade.
  put(F.DARK_STEEL,...(fine?SIDES:[0]).map(s=>slab([0,AXIS+s*.066,.34],[.17,fine?.026:.158,.3],.008)))
  put(F.STEEL,loft([[.36,.075,.05],[.46,.088,.062],[.62,.088,.06],[.78,.1,.05],[.86,.125,.043]].map(([z,w,h])=>ringOf(0,AXIS,z,w,h,.5,n)),{caps:true}))
  put(F.DARK_STEEL,...(fine?SIDES:[0]).map(s=>slab([0,AXIS+s*.043,.93],[.25,fine?.017:.103,.34],.006)))
  if(!fine){put(F.STEEL,rod([.17,3.9,.2],[.2,4.13,.42],.018,4));return}
  put(F.RUBBER,...[0,1,2].map(k=>kit.spin([[.071,0],[.08,.011],[.071,.022]],10).turned(0,Math.PI/2).moved(0,AXIS,.275+k*.028)))
  put(F.STEEL,...[-.07,.07].map(x=>turned([x,AXIS-.085,.98],[x,AXIS+.085,.98],[[0,0],[.034,0],[.034,.022],[.024,.022],[.024,.148],[.034,.148],[.034,.17],[0,.17]],6)))
  // Pitch horn, its link down to the turning ring, and the lead-lag damper.
  put(F.DARK_STEEL,slab([.15,AXIS-.02,.52],[.2,.04,.07],.012),slab([.235,AXIS-.02,.5],[.04,.05,.11],.012))
  put(F.STEEL,rod([.235,3.93,.12],[.235,AXIS-.05,.47],.0125,9),slab([.235,3.9,.12],[.06,.045,.06],.01))
  put(F.BRASS,turned([.235,3.975,.187],[.235,4.02,.254],[[.0125,0],[.02,.004],[.02,.03],[.0125,.034]],6))
  put(F.TINT,rod([-.2,AXIS+.01,.2],[-.15,AXIS+.01,.47],.036,12))
  put(F.CHROME,rod([-.15,AXIS+.01,.47],[-.125,AXIS+.01,.62],.016,9))
  put(F.STEEL,kit.disc(.026,-.03,.03,10).turned(0,Math.PI/2).moved(-.122,AXIS+.01,.635),kit.disc(.03,-.045,.045,10).turned(0,Math.PI/2).moved(-.205,AXIS+.01,.19))
  // Heating and tracking wires in black sleeves.
  put(F.RUBBER,tube([[.02,4.25,.18],[.05,4.27,.34],[.06,4.235,.6],[.09,4.2,.84],[.12,4.19,1.08]],.0085,4,3))
}
// One blade along z, from 4.09 m inside its middle: chord .46, twisted, with a
// bright front edge, a root cuff, trim tabs and a swept yellow tip.
const MID=4.09,HALF=3.2765
export const bladeBox={p:[0,0,0],s:[.363,.067,6.553]}
export function blade(b,fine){
  const row=(r,{w=.46,t=.052,sweep=0,k=1}={})=>{
    const tw=.13*(1-(r-.8)/6.5)-.05,front=w*.3-sweep,rear=-w*.7-sweep,z=r-MID
    return {le:[front,front*tw,z],te:[rear,rear*tw,z],t:t*k}
  }
  const n=fine?9:2,root=[row(.86,{w:.2,t:.075}),row(1.1,{w:.24,t:.078}),row(1.55,{w:.46,t:.06})]
  const plain=[row(1.55),row(3.2),row(5),row(6.62)],tip=[row(6.62),row(6.95),row(7.12,{w:.45,sweep:.02,t:.046}),row(7.28,{w:.38,sweep:.1,t:.036}),row(MID+HALF,{w:.27,sweep:.19,t:.02})]
  b.add('blade',F.OWN,foil(root,[0,1,0],{n}),foil(plain,[0,1,0],{n,caps:false}))
  b.add('blade',F.YELLOW,foil(tip.slice(0,2),[0,1,0],{n,caps:false}))
  b.add('blade',F.OWN,foil(tip.slice(1),[0,1,0],{n}))
  if(!fine)return
  // The strip on the front edge is worn bright by sand, in three lengths.
  const strip=(a,c)=>foil([a,c].map(r=>{const e=row(r),f=q=>mix(e.le[0],e.te[0],q);return {le:[f(-.006),e.le[1],e.le[2]],te:[f(.13),e.le[1]*mix(1,-.7/.3,.13),e.le[2]],t:e.t*.98}}),[0,1,0],{n:6,caps:false})
  b.add('blade',F.STEEL,strip(1.6,3.24),strip(3.25,4.94),strip(4.95,6.6))
  const at=(r,x,y)=>{const e=row(r);return [x,x*(e.le[1]/e.le[0])+y,e.le[2]]}
  // Trim tabs, their rivets, and the balance cover at the tip.
  for(const [r,l] of [[4.9,.5],[5.5,.36]]){
    b.add('blade',F.ALUMINIUM,slab(at(r,-.355,0),[.075,.005,l],.002))
    const heads=new Mesh()
    for(let i=0;i<l*20;i++)for(const y of [1,-1]){const p=at(r-l/2+.03+i*.05,-.312,y*.006);head(heads,vertex(p,[0,y,0]),.0055)}
    b.add('blade',F.STEEL,heads)
  }
  const cuff=new Mesh()
  for(let i=0;i<9;i++)for(const y of [1,-1]){const p=at(1.62,.1-i*.042,y*.029);head(cuff,vertex(p,[0,y,0]),.0075)}
  for(let i=0;i<5;i++)for(const y of [1,-1]){const p=at(6.68,.07-i*.05,y*.026);head(cuff,vertex(p,[0,y,0]),.0065)}
  b.add('blade',F.STEEL,cuff)
  for(const r of [2.6,3.9,5.9])b.add('blade',F.YELLOW,slab(at(r,-.12,.0275),[.3,.0015,.02],.0005))
}
