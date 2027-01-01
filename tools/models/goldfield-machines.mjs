import {F,bag,pair,box,face,prism,rod,beam,range,sides,dice,lathe,hoop,soft,turnedOn,disc} from './goldfield-tools.mjs'

// The machines of the farms. The front is -z, the road y=0. What rolls is a model of its
// own, `farmTyre`, so that the player's tractor can turn its wheels. No maker's marks.
const TAU=Math.PI*2
// A side view as [forward, up] pairs, `w` wide.
const flank=(outline,w,x=0,skip='')=>prism(outline,x-w/2,x+w/2,skip).turned(1,TAU/4)
const oval=(r,l,n,x,y,z)=>lathe([[0,-l/2],[r*.8,-l/2],[r,-l/2+.05],[r,l/2-.05],[r*.8,l/2],[0,l/2]],n).turned(2,TAU/4).moved(x,y,z)
const lamp=(b,x,y,z,s=.16)=>b.put(F.CHROME,box(x,y,z+.01,s+.04,s*.8+.04,.04)).put(F.LAMP,box(x,y,z-.012,s,s*.8,.03))

// Lugs in two rows like a herring bone, a deep rim with its bolts. Axis x, outside +x.
export const TYRE={d:1.8,w:.56}
function tyre(close){
  const r=TYRE.d/2,w=TYRE.w,b=bag(),n=close?40:18,lugs=close?22:11
  b.put(F.TYRE,lathe([[r*.56,-w/2+.04],[r*.62,-w/2],[r*.9,-w/2],[r*.955,-w/2+.05],[r*.96,0],[r*.955,w/2-.05],[r*.9,w/2],[r*.62,w/2],[r*.56,w/2-.04]],n).turned(2,-TAU/4))
  for(let i=0;i<lugs;i++)for(const s of sides){
    const a=(i+(s>0?.5:0))*TAU/lugs,at=(rr,da,x)=>[x,Math.cos(a+da)*rr,Math.sin(a+da)*rr]
    b.put(F.TYRE,beam(at(r*.975,.0,s*.01),at(r*.955,.15,s*w*.49),.075,.07))
  }
  b.put(F.CREAM,lathe([[r*.57,-w*.42],[r*.5,-w*.3],[r*.5,w*.1],[r*.3,w*.16],[r*.22,w*.3],[0,w*.3]],n).turned(2,-TAU/4),lathe([[0,-w*.1],[r*.5,-w*.12]],n,{inward:true}).turned(2,-TAU/4),lathe([[r*.5,w*.1],[r*.53,w*.36],[r*.57,w*.42]],n,{inward:true}).turned(2,-TAU/4))
  b.put(F.STEEL,...range(close?8:4,i=>{const a=i*TAU/(close?8:4);return rod([w*.24,Math.cos(a)*r*.16,Math.sin(a)*r*.16],[w*.34,Math.cos(a)*r*.16,Math.sin(a)*r*.16],.028,close?6:4,true)}),rod([w*.28,0,0],[w*.4,0,0],r*.09,close?10:6,true))
  return b
}

export const TRACTOR={w:2.1,h:2.95,l:4.7}
function tractor(close){
  const b=bag(),n=close?14:8
  // Bonnet, with a grille that leans back, and a dark frame below it.
  b.put(F.TINT,flank([[.35,1.0],[2.02,1.0],[2.12,1.16],[2.05,1.52],[1.7,1.66],[.35,1.8]],.86))
  b.put(F.BLACK,flank([[2.0,1.04],[2.14,1.16],[2.08,1.5],[1.96,1.5]],.7)).put(F.DARK_STEEL,box(0,.86,-.85,.62,.34,2.3),box(0,.72,.95,.7,.6,1.2),rod([-.72,.62,-1.35],[.72,.62,-1.35],.09,n),rod([-.9,.92,1.12],[.9,.92,1.12],.13,n))
  // Weights in front, hitch and shaft behind.
  b.put(F.DARK_STEEL,...range(close?7:3,i=>box((i-(close?3:1))*(close?.115:.27),.82,-2.32,close?.095:.24,.42,.26)),box(0,.62,1.72,.34,.12,.5),rod([0,.78,1.5],[0,.78,1.95],.045,n,true),
    ...sides.map(s=>beam([s*.34,.66,1.45],[s*.42,.5,2.2],.07,.1)),...sides.map(s=>rod([s*.36,1.25,1.4],[s*.42,.52,2.02],.03,6)))
  // The cab: floor, four posts, a pale roof. Its panes are farmTractorGlass.
  const {z0,z1,y0,y1,w}=TRACTOR_CAB
  b.put(F.TINT,box(0,1.0,.45,1.3,.24,1.75)).put(F.CREAM,flank([[.62,2.72],[.66,2.8],[.45,2.95],[-1.3,2.95],[-1.5,2.86],[-1.46,2.72]],w+.16))
  for(const s of sides){
    b.put(F.BLACK,beam([s*(w/2-.05),y0,z0],[s*(w/2-.09),y1,z0+.06],.07,.07),beam([s*(w/2-.03),y0,.55],[s*(w/2-.07),y1,.55],.06,.06),beam([s*(w/2-.05),y0+.45,z1],[s*(w/2-.09),y1,z1-.05],.08,.08),box(s*(w/2-.04),y0,.42,.06,.07,1.7))
    // Fenders hold the light of the rear.
    const arc=range(close?8:5,i=>{const t=i/(close?7:4),a=-.35+t*2.35;return [1.12+Math.sin(a-1.05)*1.02,.92+Math.cos(a-1.05)*1.02]})
    for(let i=1;i<arc.length;i++){const [za,ya]=arc[i-1],[zb,yb]=arc[i],x0=s*.6,x1=s*1.05,p=[[x0,ya,za],[x1,ya,za],[x1,yb,zb],[x0,yb,zb]];b.put(F.TINT,face(...(s>0?p.slice().reverse():p)),face(...(s>0?p:p.slice().reverse())),beam([x1,ya,za],[x1,yb,zb],.05,.05))}
    b.put(F.RED_LENS,box(s*.86,1.72,1.98,.22,.12,.05)).put(F.AMBER_LENS,box(s*.98,1.98,-.3,.08,.14,.1))
    b.put(F.DARK_STEEL,...[.5,.8].map(y=>box(s*.86,y,.05,.36,.05,.32)),beam([s*.95,.5,-.1],[s*.78,1.1,-.1],.05,.05),beam([s*.72,2.3,-.38],[s*1.12,2.35,-.6],.03,.03)).put(F.BLACK,box(s*1.12,2.2,-.62,.22,.36,.05)).put(F.REFLECTOR,box(s*1.12,2.2,-.592,.18,.31,.01,'n'))
    lamp(b,s*.28,1.36,-2.1);lamp(b,s*.5,2.84,-.66,.15)
  }
  b.put(F.DARK_STEEL,rod([.5,1.5,-.55],[.5,2.62,-.55],.055,n,true),rod([.5,1.55,-.55],[.5,2.12,-.55],.09,n,true)).put(F.CHROME,rod([.5,2.6,-.55],[.5,2.78,-.5],.056,n)).put(F.AMBER_LENS,turnedOn([[.07,2.95],[.07,3.06],[0,3.09]],n,-.5,0,.9))
  if(close){
    b.put(F.GAP,...sides.flatMap(s=>range(9,i=>box(s*.432,1.26+i*.045,-1.45,.006,.02,.8,s>0?'l':'r'))),...range(7,i=>box(0,1.12+i*.055,-2.13+i*.008,.62,.018,.01)))
      .put(F.CHROME,...sides.map(s=>box(s*.437,1.62,-1.1,.008,.02,1.5))).put(F.RUBBER,rod([.2,.95,1.4],[.24,.7,1.95],.018,5),rod([-.2,.95,1.4],[-.18,.72,1.9],.018,5)).put(F.RED,box(.08,1.3,1.42,.06,.06,.06),box(-.08,1.3,1.42,.06,.06,.06))
    for(const s of sides)b.put(F.STEEL,...range(5,i=>box(s*.434,1.12+(i%2)*.56,-.5-i*.35,.008,.03,.03)))
  }
  return b
}

export const COMBINE={w:3.3,h:4,l:7.4}
function combine(close){
  const b=bag(),n=close?16:9,w=2.9
  // The long body: side doors, engine deck, the tank with its open lids.
  b.put(F.TINT,flank([[1.0,1.35],[1.0,2.9],[-2.6,2.9],[-3.45,2.35],[-3.45,1.5],[-2.6,1.2]],w)).put(F.CREAM,...sides.map(s=>box(s*(w/2+.012),2.62,.7,.03,.2,3.2)))
  b.put(F.DARK_STEEL,box(0,1.1,.4,2.0,.5,3.4),rod([-1.4,.95,-1.45],[1.4,.95,-1.45],.17,n),rod([-1.2,.6,2.3],[1.2,.6,2.3],.1,n))
  const lid=(p,q,r,s)=>b.put(F.TINT,face(p,q,r,s)).put(F.GALVANISED,face(s,r,q,p))
  lid([1.2,2.9,1.3],[1.2,2.9,-.95],[1.62,3.5,-1.1],[1.62,3.5,1.45]);lid([-1.2,2.9,-.95],[-1.2,2.9,1.3],[-1.62,3.5,1.45],[-1.62,3.5,-1.1])
  lid([-1.2,2.9,1.3],[1.2,2.9,1.3],[1.62,3.5,1.45],[-1.62,3.5,1.45]);lid([1.2,2.9,-.95],[-1.2,2.9,-.95],[-1.62,3.5,-1.1],[1.62,3.5,-1.1])
  b.put(F.SAND,turnedOn([[1.5,2.95],[1.1,3.2],[.4,3.42],[0,3.46]],n,0,0,.18))
  b.put(F.DARK_STEEL,box(0,3.05,2.05,2.3,.34,1.1)).put(F.GAP,box(1.46,2.2,2.2,.03,.8,1),box(-1.46,2.2,2.2,.03,.8,1))
  // The cab hangs in front, glass down to the feet: farmCombineGlass.
  const {z0,z1,y0,y1,w:c}=COMBINE_CAB
  b.put(F.BLACK,box(0,y0-.06,(z0+z1)/2,c,.14,z1-z0),...sides.flatMap(s=>[beam([s*(c/2-.04),y0,z0+.12],[s*(c/2-.04),y1,z0],.07,.07),box(s*(c/2-.04),(y0+y1)/2,z1,.08,y1-y0,.08)])).put(F.CREAM,soft(0,y1+.12,(z0+z1)/2-.04,c+.2,.26,z1-z0+.3,.05,''))
  for(const s of sides){lamp(b,s*.45,y1+.13,z0-.2,.2);lamp(b,s*.75,y1+.13,z0-.2,.2);b.put(F.DARK_STEEL,beam([s*.9,3.3,z0+.1],[s*1.5,3.3,z0-.1],.04,.04)).put(F.BLACK,box(s*1.55,3.05,z0-.12,.26,.5,.06))
    b.put(F.RED_LENS,box(s*1.2,2.1,3.47,.3,.16,.04)).put(F.AMBER_LENS,box(s*1.2,1.86,3.47,.3,.12,.04))}
  // Steps at the left, the feeder to the header, the tube that unloads, the chopper.
  b.put(F.DARK_STEEL,...range(5,i=>box(-1.32,.62+i*.3,-1.98,.5,.05,.28)),...sides.map(s=>beam([-1.32+s*.25,.5,-2.12],[-1.32+s*.25,2.1,-1.85],.05,.05)),flank([[1.0,1.35],[1.0,2.05],[3.1,1.15],[3.1,.5]],1.3))
  b.put(F.TINT,rod([1.3,2.75,-.9],[1.5,3.05,3.6],.19,n,true),box(1.52,2.9,3.6,.42,.5,.4)).put(F.DARK_STEEL,flank([[-3.3,1.75],[-3.3,1.1],[-3.75,.75],[-3.85,1.2]],1.9)).put(F.AMBER_LENS,turnedOn([[.08,0],[.08,.13],[0,.16]],n,-.6,y1+.24,z1-.1))
  b.put(F.DARK_STEEL,rod([-.8,3.2,2.2],[-.8,3.85,2.2],.08,n,true))
  if(close){
    for(const s of sides){
      b.put(F.GAP,...[-.75,.2,1.25].map(z=>box(s*(w/2+.002),2.1,z,.01,1.4,.018)),box(s*(w/2+.002),1.42,.1,.01,.018,2)).put(F.DARK_STEEL,...[-.55,.45,1.5].map(z=>box(s*(w/2+.02),1.75,z,.03,.05,.16)))
      b.put(F.DARK_STEEL,...range(10,i=>beam([s*1.478,1.84+i*.075,1.72],[s*1.478,1.84+i*.075,2.68],.02,.03)))
    }
    b.put(F.YELLOW,rod([-1.62,1.0,-2.1],[-1.62,2.9,-1.85],.022,6),rod([-1.03,2.05,-2.6],[-1.03,2.9,-2.6],.02,6)).put(F.STEEL,...range(16,i=>box((i-7.5)*.12,.9,3.72,.02,.34,.2)))
  }
  return b
}
// The header: a table six metres wide with its auger and a row of knives.
export const HEADER={w:6.4,h:1.3,l:1.9}
function header(close){
  const b=bag(),w=HEADER.w,n=close?14:8
  b.put(F.TINT,box(0,.75,.78,w,1.1,.1)).put(F.STEEL,flank([[-.8,.2],[-.8,.32],[.75,.14],[.75,.08]],w)).put(F.TINT,...sides.map(s=>flank([[-.85,.15],[-.85,1.25],[-.3,1.2],[1.1,.18],[1.1,.1]],.09,s*w/2)))
  b.put(F.STEEL,oval(.17,w-.2,n,0,.58,.38))
  const turns=close?26:12
  for(let i=0;i<turns;i++){const x=-w/2+.25+i*(w-.5)/(turns-1);if(Math.abs(x)>.6)b.put(F.GALVANISED,disc(0,0,0,.33,close?18:10,.015).turned(1,TAU/4+(x>0?.24:-.24)).moved(x,.58,.38))}
  b.put(F.GALVANISED,...range(close?42:16,i=>{const x=-w/2+.1+i*(w-.2)/(close?41:15);return prism([[-.035,0],[.035,0],[0,.24]],-.02,.02).turned(0,-TAU/4).moved(x,.11,-.72)}))
  for(const s of sides)b.put(F.DARK_STEEL,beam([s*(w/2-.03),1.2,.7],[s*(w/2-.03),1.15,-.45],.08,.08))
  return b
}
// The reel that bends the corn over the knives: six bars with tines, axis x.
export const REEL={w:6.1,d:1.2}
function reel(close){
  const b=bag(),r=REEL.d/2-.06,w=REEL.w
  b.put(F.DARK_STEEL,rod([-w/2,0,0],[w/2,0,0],.06,close?8:5))
  for(let i=0;i<6;i++){
    const a=i*TAU/6,y=Math.cos(a)*r,z=Math.sin(a)*r
    b.put(F.YELLOW,box(0,y,z,w,.05,.05)).put(F.DARK_STEEL,...[-1,0,1].map(k=>beam([k*(w/2-.1),0,0],[k*(w/2-.1),y,z],.04,.03)))
    b.put(F.STEEL,...range(close?30:10,k=>{const x=-w/2+.15+k*(w-.3)/(close?29:9);return beam([x,y,z],[x,y*.93-.16,z*1.0],.018,.018)}))
  }
  return b
}
export const TRAILER={w:2.5,h:2.7,l:7}
function trailer(close){
  const b=bag(),w=2.4,l=5.4
  b.put(F.DARK_STEEL,...sides.map(s=>box(s*.55,.95,.3,.12,.2,l)),beam([0,.9,-2.4],[0,.62,-3.9],.16,.14),...[.9,2.0].map(z=>rod([-1,.52,z],[1,.52,z],.08,8)),hoop(0,.6,-3.95,.1,.03,12,5).turned(0,TAU/4))
  b.put(F.TINT,box(0,1.12,.3,w,.12,l),...sides.map(s=>box(s*(w/2-.03),1.85,.3,.06,1.45,l)),...sides.map(s=>box(0,1.85,.3+s*(l/2-.03),w,1.45,.06)),...sides.map(s=>box(s*(w/2),2.58,.3,.12,.1,l+.1)),...sides.map(s=>box(0,2.58,.3+s*l/2,w,.1,.12)))
  b.put(F.TINT,...sides.flatMap(s=>range(close?9:5,i=>box(s*(w/2+.02),1.85,.3-l/2+.3+i*(l-.6)/(close?8:4),.08,1.4,.08))))
  // Full to the brim.
  const roll=dice(8),nx=close?8:4,nz=close?16:8,at=(i,k)=>[-w/2+.06+i*(w-.12)/nx,2.35+.32*Math.sin(Math.PI*i/nx)*Math.min(1,Math.sin(Math.PI*k/nz)*1.6)+roll()*.015,.3-l/2+.06+k*(l-.12)/nz],grid=range(nx+1,i=>range(nz+1,k=>at(i,k)))
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++)b.put(F.SAND,face(grid[i][k],grid[i][k+1],grid[i+1][k+1],grid[i+1][k]))
  for(const s of sides)for(const z of [.9,2.0])b.put(F.TYRE,rod([s*.82,.52,z],[s*1.18,.52,z],.52,close?22:12,true)).put(F.CREAM,rod([s*.8,.52,z],[s*1.2,.52,z],.27,close?14:8,true))
  b.put(F.RED_LENS,...sides.map(s=>box(s*1,1.0,3.02,.3,.12,.04)))
  return b
}
export const PLOUGH={w:2.2,h:1.6,l:4}
function plough(close){
  const b=bag()
  b.put(F.TINT,beam([-.6,.95,-1.7],[.7,.95,1.8],.16,.18),box(0,1.05,-1.75,1,.12,.14),beam([0,1.05,-1.75],[0,1.55,-1.6],.1,.1),beam([0,1.55,-1.6],[.1,1,-.6],.07,.07))
  for(let i=0;i<5;i++){
    const t=i/4,x=-.6+1.3*t,z=-1.5+3.1*t
    b.put(F.TINT,beam([x,.95,z],[x+.05,.3,z+.05],.08,.16)).put(F.CHROME,face([x-.1,.02,z-.42],[x+.42,.05,z+.2],[x+.55,.52,z+.42],[x+.05,.5,z-.1]),face([x+.05,.5,z-.1],[x+.55,.52,z+.42],[x+.42,.05,z+.2],[x-.1,.02,z-.42]))
    if(close)b.put(F.DARK_STEEL,disc(0,0,0,.24,18,.02).turned(1,TAU/4+.2).moved(x-.15,.34,z-.62)).put(F.STEEL,...range(3,k=>box(x+.02,.44+k*.14,z+.03,.03,.03,.2)))
  }
  b.put(F.TYRE,rod([.98,.32,1.7],[1.14,.32,1.7],.32,close?18:10,true)).put(F.CREAM,rod([.96,.32,1.7],[1.16,.32,1.7],.16,8,true)).put(F.TINT,beam([.7,.95,1.7],[1.05,.36,1.7],.07,.07))
  return b
}
export const SPRAYER={w:2.8,h:2.7,l:3.6}
function sprayer(close){
  const b=bag(),n=close?22:12
  b.put(F.WHITE,lathe([[0,-1.1],[.55,-1.08],[.78,-.95],[.85,-.7],[.85,.7],[.78,.95],[.55,1.08],[0,1.1]],n).turned(0,TAU/4).moved(0,1.42,0),turnedOn([[.24,0],[.24,.16],[0,.2]],n,0,2.24,-.2))
  b.put(F.DARK_STEEL,...sides.map(s=>box(s*.5,.68,0,.12,.16,2.9)),beam([0,.66,-1.4],[0,.6,-1.85],.14,.12),rod([-1,.55,.35],[1,.55,.35],.07,8),box(0,1.4,1.3,1.5,1.6,.1))
  for(const s of sides){
    b.put(F.TYRE,rod([s*.9,.6,.35],[s*1.14,.6,.35],.6,n,true)).put(F.CREAM,rod([s*.88,.6,.35],[s*1.16,.6,.35],.3,close?14:8,true))
    // The arms are folded up beside the tank.
    for(const k of [0,1]){const x=s*(1.12+k*.16);b.put(F.TINT,rod([x,.95+k*.1,1.4],[x,2.55,-1.3+k*.2],.035,5),rod([x,.72+k*.1,1.35],[x,2.3,-1.35+k*.2],.035,5),...range(close?9:4,i=>{const t=(i+.5)/(close?9:4);return rod([x,.72+k*.1+1.58*t,1.35-2.7*t],[x,.95+k*.1+1.6*t,1.4-2.7*t],.018,4)}))}
  }
  if(close)b.put(F.BLUE,rod([-.4,.9,-1.3],[-.4,1.3,-1.3],.1,10,true)).put(F.RUBBER,rod([-.4,1.3,-1.3],[-.1,1.1,-1.75],.025,5)).put(F.GALVANISED,hoop(0,1.42,-.6,.87,.02,22,4),hoop(0,1.42,.6,.87,.02,22,4))
  return b
}
// The crop duster: a low wing, a tall nose with the hopper before the pilot, bars below
// the wing that spray. It stands on two wheels and its tail.
export const PLANE={w:13.6,h:3.3,l:8.8}
function plane(close){
  const b=bag(),n=close?16:9
  // Rings along the body: [z, half width, bottom, top].
  const rings=[[-3.75,.36,1.2,2.0],[-3.4,.52,1.02,2.18],[-2.4,.6,.94,2.42],[-1.1,.62,.92,2.6],[-.2,.6,.95,2.66],[.9,.5,1.05,2.36],[2.6,.3,1.3,2.0],[4.3,.1,1.55,1.85]]
  const at=([z,w,lo,hi],i)=>{const a=i*TAU/n,c=Math.cos(a),s=Math.sin(a);return [Math.sign(s)*Math.abs(s)**.8*w,(lo+hi)/2+Math.sign(c)*Math.abs(c)**.8*(hi-lo)/2,z]}
  for(let k=1;k<rings.length;k++)for(let i=0;i<n;i++)b.put(k<3?F.TINT:k===3?F.WHITE:F.TINT,face(at(rings[k-1],i),at(rings[k-1],i+1),at(rings[k],i+1),at(rings[k],i)))
  b.put(F.DARK_STEEL,disc(0,0,0,.4,n,.02).turned(1,TAU/2).moved(0,1.6,-3.75)).put(F.CHROME,rod([0,1.6,-3.75],[0,1.6,-4.25],.2,n,true,.05))
  for(let k=0;k<3;k++){const a=k*TAU/3+.4,c=Math.cos(a),s=Math.sin(a);b.put(F.BLACK,beam([0,1.6,-4.02],[s*1.32,1.6+c*1.32,-4.02],.2,.035)).put(F.YELLOW,beam([s*1.2,1.6+c*1.2,-4.02],[s*1.33,1.6+c*1.33,-4.02],.21,.04))}
  // Wings, a little raised to their tips.
  const wing=(s)=>{
    const o=[[0,-1.55,.0],[6.7,-1.35,.34],[6.7,.0,.34],[0,.35,.0]],top=o.map(([x,z,y])=>[s*(x+.3),1.2+y+.09,z]),low=o.map(([x,z,y])=>[s*(x+.3),1.2+y-.07,z])
    const lead=[top[0],top[1]].map(p=>[p[0],p[1]-.06,p[2]-.16])
    const both=(...p)=>[face(...p),face(...p.slice().reverse())]
    b.put(F.TINT,...both(...top),...both(...low),...both(lead[0],lead[1],top[1],top[0]),...both(low[0],low[1],lead[1],lead[0]),...both(top[3],top[2],low[2],low[3])).put(F.WHITE,box(s*6.95,1.55,-.68,.14,.2,1.5))
    b.put(F.GALVANISED,rod([s*.8,1.12,.42],[s*6.3,1.4,.42],.03,close?6:4),...range(close?18:7,i=>{const x=.9+i*5.3/(close?17:6);return box(s*x,1.02+x*.051,.42,.03,.1,.03)}),...[1.6,3.6,5.6].map(x=>beam([s*x,1.17+x*.05,.2],[s*x,1.08+x*.051,.44],.03,.03)))
    if(close)b.put(F.GAP,box(s*4.9,1.545,-.14,2.8,.004,.015),box(s*2.2,1.41,-.02,2,.004,.015))
  }
  for(const s of sides)wing(s)
  // Glass over the pilot, tail, wheels.
  b.put(F.WINDOW,face([.42,2.5,-1.0],[-.42,2.5,-1.0],[-.32,3.0,-.55],[.32,3.0,-.55]),...sides.map(s=>{const p=[[s*.46,2.45,-1],[s*.44,2.42,.45],[s*.32,3,.15],[s*.32,3,-.55]];return face(...(s>0?p.slice().reverse():p))}),face([-.44,2.42,.45],[.44,2.42,.45],[.32,3,.15],[-.32,3,.15])).put(F.TINT,box(0,3.02,-.2,.7,.06,.75))
  b.put(F.TINT,prism([[-4.3,1.8],[-4.35,3.25],[-3.9,3.25],[-3.05,2.0]].map(([x,y])=>[x,y]),-.05,.05).turned(1,TAU/4),box(0,1.95,3.85,3.9,.07,.95)).put(F.WHITE,box(0,3.0,4.12,.115,.3,.5))
  for(const s of sides)b.put(F.DARK_STEEL,beam([s*.45,1.1,-1.8],[s*1.15,.42,-1.95],.1,.14)).put(F.TYRE,rod([s*1.08,.4,-1.95],[s*1.32,.4,-1.95],.4,n,true)).put(F.CREAM,rod([s*1.06,.4,-1.95],[s*1.34,.4,-1.95],.18,8,true))
  b.put(F.DARK_STEEL,beam([0,1.55,4.0],[0,.75,4.3],.07,.07)).put(F.TYRE,rod([-.06,.62,4.35],[.06,.62,4.35],.16,10,true)).put(F.DARK_STEEL,...sides.map(s=>rod([s*.5,1.35,-3.2],[s*.62,1.2,-2.5],.07,8,true)))
  return b
}

// Cabs with glass all around. The panes are a shape of their own, and what is seen
// through them is the inside of a road vehicle with its driver, see cabin-parts.js: a
// baked room around the head of whoever sits there. `head` is its height and place.
const TRACTOR_CAB={z0:-.42,z1:1.32,y0:1.12,y1:2.72,w:1.5,head:[2.33,.768],land:.38},COMBINE_CAB={z0:-2.5,z1:-1.05,y0:1.95,y1:3.45,w:1.75,head:[3.24,-1.5],land:.22}
// The four walls as outlines, turned to the outside or to the inside, or only what lies
// between two shares of their height.
function walls({z0,z1,y0,y1,w},inside,from=0,until=1,low=.04){
  const lean=.03,x=y=>w/2-.02-(y-y0)*lean,list=[]
  for(const s of sides)list.push([s>0?'r':'l',[[s*x(y0),y0+low,z0+.05],[s*x(y0),y0+low,z1-.06],[s*x(y1),y1,z1-.06],[s*x(y1),y1,z0+.07]]])
  list.push(['f',[[w/2-.08,y0+low,z0],[-w/2+.08,y0+low,z0],[-w/2+.11,y1,z0+.06],[w/2-.11,y1,z0+.06]]],['k',[[-w/2+.08,y0+low,z1],[w/2-.08,y0+low,z1],[w/2-.11,y1,z1-.05],[-w/2+.11,y1,z1-.05]]])
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
  return list.map(([side,[a,b,c,d]])=>{
    const p=[mix(a,d,from),mix(b,c,from),mix(b,c,until),mix(a,d,until)]
    return face(...((side==='r')!==inside?p.reverse():p))
  })
}
const glass=cab=>()=>bag().put(F.OWN,...walls(cab,false))
// Seat, console, pedals, posts, and what the panes on the far side let through: the sky,
// and below it the field.
const room=cab=>()=>{
  const b=bag(),{z0,z1,y0,y1,w,land,head:[hy,hz]}=cab,to=a=>a.moved(0,-hy,-hz),seat=hy-.76
  b.put(F.WHITE,...walls(cab,true,land).map(to)).put(F.SAND,...walls(cab,true,0,land).map(to)).put(F.PLASTIC,to(box(0,y0+.02,(z0+z1)/2,w-.06,.05,z1-z0-.06))).put(F.CREAM,to(box(0,y1-.01,(z0+z1)/2,w-.14,.04,z1-z0-.1)))
  b.put(F.BLACK,...sides.flatMap(s=>[z0+.04,z1-.05].map(z=>to(beam([s*(w/2-.06),y0,z],[s*(w/2-.1),y1,z],.07,.07)))))
  b.put(F.CLOTH,to(box(0,seat-.07,hz+.03,.5,.14,.5)),to(box(0,seat+.3,hz+.28,.47,.66,.12)),to(box(0,seat+.73,hz+.31,.28,.17,.08)))
    .put(F.PLASTIC,to(box(0,(y0+seat)/2-.06,hz+.05,.34,seat-y0-.1,.36)),to(box(.42,seat+.08,hz-.06,.19,.3,.62)),to(box(0,(y0+hy-.5)/2,hz-.86,.46,hy-.5-y0,.16)),to(rod([0,hy-.55,hz-.8],[0,hy-.38,hz-.46],.032,7)))
    .put(F.SCREEN,to(box(.42,seat+.4,hz-.42,.2,.15,.03))).put(F.DARK_STEEL,to(rod([.42,seat+.2,hz-.4],[.42,seat+.36,hz-.41],.012,5)))
    .put(F.RED,to(box(.38,seat+.29,hz-.16,.035,.12,.035))).put(F.YELLOW,to(box(.46,seat+.29,hz-.2,.035,.12,.035)),to(box(.46,seat+.29,hz-.05,.035,.12,.035)))
  return b
}

export function* machines(){
  const std=(name,{w,h,l},make,more)=>pair(name,[0,h/2,0],[w,h,l],make,more)
  yield* pair('farmTyre',[0,0,0],[TYRE.w,TYRE.d,TYRE.d],tyre,{shade:{reach:.2,strength:.6}})
  yield* std('farmTractor',TRACTOR,tractor)
  yield* std('farmCombine',COMBINE,combine)
  yield* std('farmHeader',HEADER,header,{shade:false})
  yield* pair('farmReel',[0,0,0],[REEL.w,REEL.d,REEL.d],reel,{shade:false})
  yield* std('farmTrailer',TRAILER,trailer)
  yield* std('farmPlough',PLOUGH,plough)
  yield* std('farmSprayer',SPRAYER,sprayer)
  yield* std('farmPlane',PLANE,plane)
  for(const [name,cab,{w,h,l}] of [['farmTractor',TRACTOR_CAB,TRACTOR],['farmCombine',COMBINE_CAB,COMBINE]]){
    yield {name:name+'Glass',box:{p:[0,h/2,0],s:[w,h,l]},parts:glass(cab)().parts,shade:false}
    // The box of a room is that of the tall cabs, EXTENT.heavy in cabin-parts.js.
    yield {name:name+'Cabin',box:{p:[0,0,0],s:[2.6,2.8,4.2]},parts:room(cab)().parts,shade:false}
  }
}
