import {TAU} from './common.js'
import {Mesh,merge,sheet,sweep,strip,bar,lathe,spline,cut,rounded,steps,mix,smooth,vertex} from './automotive-mesh.js'

// The skin of the city's jet, lofted in metres. x points right, y up from the
// ground it would stand on, z back. Positions along it are measured from the
// tip of the nose probe, as on a drawing.
export const LENGTH=15.06
const HALF=LENGTH/2,WING=2.25,AXIS=2.1
export const along=s=>s-HALF

// A smooth curve through rows of [station, ...values].
export const stations=rows=>spline(rows.map(r=>r[0]),rows.map(r=>r.slice(1)))
// Half width, top, bottom, height of the widest point, and how round the
// section is: 1 an ellipse, less has fuller corners.
export const spine=stations([
  [.76,.003,2.043,2.037,2.04,1],[.92,.07,2.11,1.97,2.04,1],[1.3,.183,2.223,1.857,2.04,1],[1.85,.3,2.343,1.745,2.045,1],
  [2.4,.388,2.44,1.672,2.06,.98],[3,.458,2.54,1.62,2.09,.95],[3.6,.516,2.625,1.59,2.12,.92],[4.3,.572,2.69,1.575,2.15,.9],
  [5,.625,2.735,1.575,2.18,.88],[5.8,.685,2.83,1.6,2.2,.88],[6.5,.73,2.945,1.6,2.22,.9],[7.4,.775,2.965,1.6,2.22,.9],
  [9,.8,2.905,1.6,2.2,.92],[10.5,.8,2.835,1.6,2.18,.94],[12,.74,2.77,1.55,2.14,.97],[13,.665,2.73,1.49,2.11,1],[13.75,.61,2.71,1.49,AXIS,1]])
// The air intake under the cockpit and the belly that it runs into.
const belly=stations([
  [4.98,.7,1.5,.99,1.28,.72],[5.5,.735,1.56,.965,1.3,.73],[6.2,.762,1.75,.95,1.33,.74],[7.2,.782,2,.96,1.4,.76],
  [8.5,.788,2.1,1.01,1.5,.79],[10,.78,2.1,1.1,1.62,.83],[11.5,.742,2.1,1.24,1.78,.89],[12.7,.68,2.1,1.38,1.95,.95],[13.75,.61,2.1,1.485,2.09,1]])
const hug=s=>.13*(1-smooth(5,6.6,s))
const power=(x,e)=>Math.sign(x)*Math.abs(x)**e
// a runs from the top (0) over the right side to the bottom (half a turn).
export const section=([w,top,low,mid,e],s,a,sag=0)=>{
  const x=power(Math.sin(a),e),c=power(Math.cos(a),e)
  return [w*x,mid+(c>0?(top-mid)*c+sag*x*x*Math.min(1,c*3):(mid-low)*c),along(s)]
}
const hump=(s,a)=>section(spine(s),s,a)
const trunk=(s,a)=>section(belly(s),s,a,hug(s))
const uv=(u,v,p)=>[p[2]*.2+.5,p[1]]

// Strakes, wing roots and the shelves that carry the tail: half width, height,
// half the thickness in the middle and at the rim.
export const shelf=stations([
  [4.55,.5,2.3,.1,.006],[5,.665,2.3,.115,.006],[5.6,.84,2.29,.14,.006],[6.2,.985,2.28,.17,.007],[6.9,1.13,2.27,.21,.01],[7.6,1.27,2.26,.25,.03],
  [8.3,1.31,WING,.27,.06],[10,1.31,2.245,.28,.075],[11.75,1.28,2.21,.27,.09],[13.2,1.23,2.16,.23,.085],[14.2,1.19,2.12,.12,.035]])
const plate=side=>(s,t)=>{
  const [w,y,thick,rim]=shelf(s)
  return [w*t,y+side*(rim+(thick-rim)*(1-t*t)),along(s)]
}

// Wings and tail surfaces are flat plates with the section of a thin wing.
const camber=u=>2.6*Math.sqrt(Math.max(0,u))*(1-u)*(1-.35*u)+.02
export const wing={root:.9,tip:4.72,front:x=>6.7+x*.839,back:()=>11.75,y:()=>WING,thick:.021}
export const tail={root:1.1,tip:2.79,front:x=>12.55+(x-1.2)*.839,back:x=>15-Math.max(0,x-2.42)*.95,y:x=>2.14-(x-1.2)*.176,thick:.02}
const FLAP=.785,flap=[1.36,3.55]
export const surface=(plan,side)=>(x,u)=>{
  const a=plan.front(x),chord=plan.back(x)-a
  return [x,plan.y(x)+side*plan.thick*chord*camber(u),along(a+u*chord)]
}
const chords=[0,.006,.03,.1,.25,.5,FLAP]
function lifting(plan,xs,us,side){
  return sheet(xs,us,surface(plan,side),{flip:side>0,h:.004,k:.0015,uv:(x,u)=>[u,x*.2]})
}
// Closes the cut end of a wing between its two faces.
function rib(plan,x,us,sign){
  const m=new Mesh(),at=(u,s)=>vertex(surface(plan,s)(x,u),[sign,0,0],u,s)
  for(let i=1;i<us.length;i++)m.quad(at(us[i-1],1),at(us[i],1),at(us[i],-1),at(us[i-1],-1))
  return m
}
function wingSkin(side){
  const {root,tip}=wing,xs=[root,flap[0],...steps(flap[0],flap[1],4).slice(1),4.2,tip]
  const rear=(a,b)=>lifting(wing,[a,b],[FLAP,.9,1],side)
  return merge(lifting(wing,xs,chords,side),rear(root,flap[0]),rear(flap[1],tip))
}
const flapSkin=side=>lifting(wing,steps(flap[0]+.012,flap[1]-.012,3),[FLAP+.004,.88,1],side)
const tailSkin=side=>lifting(tail,[tail.root,1.6,2.1,2.42,2.62,tail.tip],[...chords.slice(0,-1),.75,1],side)

// Right-hand face of the fin. v is the height above the ground.
// Its foot ends above the nozzle, or it would show inside.
const fin={foot:2.68,top:4.88,front:y=>13.52-(4.8-y)*1.09-.5*smooth(3.1,2.6,y),back:y=>14.12+(y-2.7)*.24,rudder:.71}
export const blade=(y,u)=>{
  const a=fin.front(y),chord=fin.back(y)-a
  return [.028*chord*camber(u)*mix(1,.72,smooth(2.6,4.88,y)),y,along(a+u*chord)]
}
const upright=(ys,us)=>sheet(ys,us,blade,{h:.004,k:.0015,uv:(y,u)=>[u,y]})
const finSkin=ys=>merge(upright(ys,[0,.006,.03,.1,.25,.5,fin.rudder]),
  ...[[fin.foot,3],[4.5,fin.top]].filter(([a,b])=>a>=ys[0]&&b<=ys.at(-1)).map(([a,b])=>upright([a,b],[fin.rudder,.86,1])))

// Lathes turn around y. This lays them down with their nose to the front.
export const laid=(profile,n,x=0,y=0,s=0,options)=>lathe(profile,n,options).turned(0,TAU/4).moved(x,y,along(s))
const bullet=(length,r)=>[[.004,0],[r*.34,length*.02],[r*.62,length*.055],[r*.86,length*.115],[r,length*.2],[r,length*.66],
  [r*.86,length*.8],[r*.55,length*.92],[r*.16,length]]

// --- Pieces of the airframe, each one mesh in one colour --------------------
const ss=[.76,.84,.92,1.1,1.3,1.6,1.95,2.4]
// The opening stays under the canopy, which narrows towards the front.
const cockpit={from:3.86,to:5.72,half:s=>mix(.26,.37,smooth(3.7,4.5,s))}
function nose(){
  return sheet(ss,steps(0,Math.PI,14),hump,{h:.01,uv})
}
// Dark back, light flanks. The cockpit is cut out of the back.
const DIVIDE=1.12
function back(){
  const rows=[2.4,2.7,3,3.3,3.6,4,4.4,4.8,5.2,5.6,6,6.4,6.9,7.4,8.2,9,10,11,12,12.6,13.2,13.75]
  const skin=sheet(rows,steps(0,DIVIDE,6),hump,{uv,ab:(s,a,p)=>[s,p[0]]})
  const {from,to,half}=cockpit,[,rest]=cut(skin,rounded([[from,-1],[to,-1],[to,half(to)],[4.4,half(4.4)],[from,half(from)]],.2))
  return rest
}
function flanks(){
  const rows=[2.4,2.7,3,3.3,3.6,4,4.4,4.8,5.2,5.6,6,6.4,6.9,7.4,8.2,9,10,11,12,12.6,13.2,13.75]
  return sheet(rows,steps(DIVIDE,Math.PI,8),hump,{uv})
}
const lip=[4.98,5.2,5.5,6,6.6,7.2,8,9,10,11,12,12.6,13.2,13.75]
const duct=()=>sheet(lip,steps(0,Math.PI,18),trunk,{uv})
// The rim of the intake rolls inwards, then the duct runs back into the dark.
function mouth(rows){
  return sheet(rows.map((_,i)=>i),steps(0,Math.PI,18),(i,a)=>{
    const k=Math.max(0,Math.min(rows.length-1,i)),j=Math.min(rows.length-2,Math.floor(k)),t=k-j
    const s=mix(rows[j][0],rows[j+1][0],t),inset=mix(rows[j][1],rows[j+1][1],t),[w,top,low,mid,e]=belly(Math.max(4.98,s))
    return section([w-inset,Math.min(top,1.62)-inset,low+inset,mid,e],s,a,hug(4.98))
  },{flip:true,h:.05})
}
function roots(side){
  const rows=[4.55,4.8,5,5.3,5.6,5.9,6.2,6.55,6.9,7.25,7.6,8.3,10,11.75,12.5,13.2]
  // Behind the fuselage only the outer part goes on, beside the nozzle.
  return merge(sheet(rows,[0,.3,.55,.75,.9,1],plate(side),{flip:side<0,uv}),sheet([13.2,14.2],[.55,.75,.9,1],plate(side),{flip:side<0,uv}))
}
// The blunt end of the shelves, where the air brakes sit.
function stern(){
  const m=new Mesh(),at=(t,side)=>vertex(plate(side)(14.2,t),[0,0,1])
  for(const [a,b] of [[.55,.75],[.75,.9],[.9,1]])m.quad(at(a,1),at(b,1),at(b,-1),at(a,-1))
  return m
}
function ventral(){
  const make=sign=>sheet([0,1],[0,.05,.3,.7,1],(t,u)=>{
    const chord=mix(1.42,.82,t),x=mix(.5,.7,t)+sign*.02*camber(u)*2
    return [x,mix(1.5,.86,t),along(mix(11.55,11.98,t)+u*chord)]
  },{flip:sign>0})
  return merge(make(1),make(-1))
}
// The clear bubble. Its rows are half width, top and sill.
const bubble=stations([[3.24,.02,2.585,2.5],[3.45,.17,2.74,2.5],[3.75,.29,2.955,2.52],[4.15,.375,3.165,2.54],[4.6,.425,3.3,2.55],
  [5.05,.44,3.335,2.56],[5.5,.42,3.29,2.6],[5.95,.365,3.18,2.64],[6.45,.26,3.02,2.7],[6.9,.1,2.94,2.75]])
const dome=(s,a)=>{
  const [w,top,sill]=bubble(s)
  return [w*power(Math.sin(a),.9),sill+(top-sill)*power(Math.cos(a),.88),along(s)]
}
const arch=steps(0,TAU/4,8)
const canopy=()=>sheet([3.24,3.34,3.45,3.6,3.75,3.95,4.15,4.4,4.6,4.85,5.05,5.3,5.5,5.72],arch,dome,{h:.01,uv})
const fairing=()=>sheet([5.72,5.95,6.2,6.45,6.7,6.9],arch,dome,{h:.01,uv})
// The tub under the canopy, up to the edge that is cut into the back.
const sill=s=>{
  const [w,top,,mid,e]=spine(s)
  return mid+(top-mid)*Math.sqrt(1-(cockpit.half(s)/w)**(2/e))**e
}
function tub(){
  const {from,to,half}=cockpit
  return sheet([from,...steps(from+.1,to-.1,5),to],steps(-1,1,8),(s,t)=>{
    const deep=.62*Math.min(1,(s-from)*8,(to-s)*8)
    return [half(s)*Math.sin(t*TAU/4)*1.01,sill(s)-.004-deep*Math.cos(t*TAU/4),along(s)]
  },{up:true})
}
// The frame along both sides of the canopy.
const rails=()=>sweep(steps(3.32,6.6,14).map(s=>{const p=dome(s,TAU/4);return vertex([p[0]*.985,p[1],p[2]],[.8,.6,0])}),bar(.06,.018))
const bow=(s,w)=>sweep(arch.map(a=>{const p=dome(s,a);return vertex(p,[Math.sin(a),Math.cos(a),0])}),strip(w,.004))

const nozzle={from:13.72,to:14.78,wide:.605,narrow:.5}
function petals(){
  const {from,to,wide,narrow}=nozzle,out=new Mesh(),count=16
  for(let i=0;i<count;i++){
    const a=TAU*(i+.06)/count,b=TAU*(i+.94)/count
    const outer=[[wide,from],[wide*.985,from+.3],[mix(wide,narrow,.52),from+.68],[narrow,to]]
    const inner=[[narrow-.018,to],[mix(wide,narrow,.7)-.05,from+.7],[wide*.8,from+.25]]
    out.add(lathe(outer,2,{from:a,to:b}),lathe(inner,2,{from:a,to:b,inward:true}),lathe([outer[3],inner[0]],2,{from:a,to:b}))
  }
  return out.turned(0,TAU/4).moved(0,AXIS,along(0))
}
// What shows between the petals, and the dark tube in front of the flame.
const throat=()=>merge(laid([[nozzle.wide-.012,nozzle.from],[nozzle.narrow-.012,nozzle.to-.03]],24,0,AXIS),
  laid([[nozzle.wide*.86,nozzle.from-.2],[nozzle.narrow-.03,nozzle.to-.02]],24,0,AXIS,0,{inward:true}))
const collar=()=>laid([[.62,13.5],[.625,13.62],[.612,13.8]],32,0,AXIS)

const tank=()=>laid(bullet(5.3,.335),20,1.81,1.42,6.35)
function pylon(x,from,to,low,wide=.055){
  const high=WING-.03,row=(u,sign)=>[x+sign*wide*camber(u)*.9,u]
  const face=sign=>sheet([low,high],[0,.04,.3,.7,1],(y,u)=>{
    const lean=(high-y)*.55
    return [row(u,sign)[0],y,along(mix(from-lean,to-lean*.35,u))]
  },{flip:sign<0})
  return merge(face(1),face(-1))
}
// A rail on the wing tip, with the light at its front.
export const tipRail=()=>merge(laid([[.004,0],[.05,.06],[.075,.2],[.075,2.5],[.05,2.62],[.004,2.66]],10,4.86,WING,9.55),pylon(4.76,10.6,11.7,WING-.06,.05))
const probe=()=>laid([[.006,0],[.013,.12],[.018,.5],[.03,.82]],8,0,2.04)

// Seams of the panels, as thin strips just above the skin.
function seams(){
  const out=new Mesh(),line=(points,w=.016)=>out.add(sweep(points,strip(w,.004)))
  const on=(f,u,v,flip)=>{
    const p=f(u,v),h=.004,du=f(u+h,v).map((x,k)=>x-f(u-h,v)[k]),dv=f(u,v+h).map((x,k)=>x-f(u,v-h)[k]),s=flip?-1:1
    const n=[du[1]*dv[2]-du[2]*dv[1],du[2]*dv[0]-du[0]*dv[2],du[0]*dv[1]-du[1]*dv[0]],l=(Math.hypot(...n)||1)*s
    return vertex(p,n.map(x=>x/l))
  }
  for(const s of [2.41,6.55,8.1,9.7,11.3,12.7])line(steps(.02,1.5,9).map(a=>on(hump,s,a)))
  for(const s of [6.1,7.5,9,10.6,12.1])line(steps(1.6,Math.PI-.01,9).map(a=>on(trunk,s,a)))
  line(steps(6.6,13.4,14).map(s=>on(hump,s,.62)))
  for(const side of [1,-1]){
    const f=surface(wing,side),flip=side>0
    line(steps(1.36,4.68,8).map(x=>on(f,x,.13,flip)))
    line(steps(1.2,4.68,8).map(x=>on(f,x,.46,flip)),.012)
    line(steps(1.36,3.55,6).map(x=>on(f,x,FLAP-.006,flip)),.03)
    for(const x of [1.36,2.5,3.55,4.2])line(steps(.13,x===1.36||x===3.55?1:FLAP-.02,6).map(u=>on(f,x,u,flip)),x===1.36||x===3.55?.024:.012)
  }
  line(steps(3,4.5,6).map(y=>on(blade,y,fin.rudder-.006)),.026)
  for(const y of [3,4.5])line(steps(fin.rudder,1,3).map(u=>on(blade,y,u)),.02)
  line(steps(2.75,4.8,7).map(y=>on(blade,y,.16)),.012)
  return out
}

// A weapon as long as a car is wide, nose at z=-half its length.
const dart={length:3,r:.092}
const dartBody=()=>lathe([[.004,-1.5],[.028,-1.46],[.052,-1.38],[.074,-1.25],[.088,-1.08],[dart.r,-.9],[dart.r,1.44],[.078,1.5]],14).turned(0,TAU/4)
function dartFins(){
  const out=new Mesh()
  for(const [z0,z1,span,sweep_] of [[-.28,.12,.25,.24],[1.02,1.44,.3,.26]])for(let i=0;i<4;i++){
    const face=sign=>sheet([dart.r*.8,span],[0,.1,.5,1],(r,u)=>[r,sign*.012*camber(u),mix(z0+(r-.07)/(span-.07)*sweep_,z1,u)],{flip:sign>0})
    out.add(merge(face(1),face(-1)).turned(2,TAU*(i+.5)/4))
  }
  return out
}
const dartBands=()=>merge(lathe([[dart.r+.002,-.84],[dart.r+.002,-.78]],14),lathe([[dart.r+.002,.52],[dart.r+.002,.6]],14)).turned(0,TAU/4)
// A pointed flame along +z, one long and one wide. Light without a body is
// drawn stronger where a face looks at the eye. The normals turn back along
// the flame, so its tail fades out instead of ending in a hard cone.
const plume=()=>lathe([[.36,0],[.46,.06],[.5,.16],[.485,.3],[.44,.45],[.37,.6],[.28,.75],[.17,.88],[.004,1]],16).turned(0,TAU/4).map(v=>{
  const lean=smooth(.12,1,v[2])*TAU/4,r=Math.hypot(v[3],v[4])||1
  v[3]*=Math.cos(lean)/r;v[4]*=Math.cos(lean)/r;v[5]=Math.sin(lean)
})

// Dark plates inside the gaps around the rudder and the flaps.
function gaps(){
  const inner=side=>sheet([2.96,4.54],[fin.rudder-.03,fin.rudder+.05],(y,u)=>{const p=blade(y,u);return [p[0]*.6*side,p[1],p[2]]},{flip:side<0})
  const slot=side=>sheet([flap[0]-.02,flap[1]+.02],[FLAP-.03,FLAP+.04],(x,u)=>{
    const p=surface(wing,side)(x,u)
    return [p[0],WING+(p[1]-WING)*.6,p[2]]
  },{flip:side>0})
  return merge(inner(1),slot(1),slot(-1))
}

// --- Markings of the Breakwater air wing: its letters and three waves -------
const letters=[[[0,0],[0,1],[.46,1],[.6,.88],[.6,.64],[.46,.52],[0,.52]],[[.46,.52],[.64,.38],[.64,.14],[.48,0],[0,0]],
  [[.86,1],[1.06,0],[1.27,.72],[1.48,0],[1.68,1]]]
const waves=[0,1,2].map(k=>steps(0,1,12).map(t=>[t*1.5-k*.12,.36*k+.1*Math.sin(t*TAU*1.5)]))
// Strokes in the plane of a surface: at(x,y) gives the point and its normal.
const strokes=(lines,at,w)=>merge(...lines.map(l=>sweep(l.map(([x,y])=>at(x,y)),strip(w,.007))))
function finMarks(){
  const out=new Mesh()
  for(const side of [1,-1]){
    // Both sides read from left to right.
    const at=(size,s,y0)=>(x,y)=>{
      const h=y0+y*size,chord=fin.back(h)-fin.front(h)
      const p=blade(h,(s+(side>0?1.7-x:x)*size-fin.front(h))/chord)
      return vertex([p[0]*side,p[1],p[2]],[side,0,0])
    }
    out.add(strokes(letters,at(.36,13.12,3.32),.052),strokes(waves,at(.42,13.3,3.92),.05))
  }
  return out
}
// One emblem on top of the left wing and one below the right wing.
function wingMarks(){
  // In front of the flaps, so that no seam cuts through it.
  const at=(side,face)=>(x,y)=>{
    const out=2.75+(x-.7)*.8,front=wing.front(out),s=10.12+(.36-y)*face
    const p=surface(wing,face)(out,(s-front)/(wing.back()-front))
    return vertex([p[0]*side,p[1],p[2]],[0,face,0])
  }
  return merge(strokes(waves,at(-1,1),.11),strokes(waves,at(1,-1),.11))
}

// Pieces of a unit, with the box that each instance is scaled to.
let made=null
function build(){
  const pack=mesh=>{const box=mesh.bounds();return {mesh:mesh.pack(box),box}}
  const ys=[fin.foot,2.8,3,3.4,3.9,4.42]
  const pieces={
    jetNose:nose().both(),
    jetTop:merge(back(),roots(1),wingSkin(1),fairing()).both(),
    jetFinTop:finSkin([4.42,4.5,fin.top]).both(),
    jetSides:merge(flanks(),duct(),ventral(),finSkin(ys)).both(),
    jetUnder:merge(roots(-1),wingSkin(-1),rib(wing,wing.tip,[0,.03,.25,.5,1],1),stern()).both(),
    jetPods:merge(tank(),pylon(1.81,7.3,10.9,1.7),pylon(3.05,9.35,11.35,1.93),pylon(3.99,10.05,11.5,1.93),tipRail()).both(),
    jetMouth:merge(mouth([[4.98,0],[4.955,.012],[4.965,.035],[5.02,.05],[5.4,.06]])).both(),
    jetDark:merge(mouth([[5.4,.06],[6.4,.12],[7.2,.42]]).both(),throat(),tub(),gaps().both()),
    jetCanopy:canopy().both(),
    jetBow:merge(bow(5.72,.09),rails()).both(),
    jetMarks:merge(finMarks(),wingMarks()),
    jetPetals:merge(petals(),collar()),
    jetSeams:seams().both(),
    jetProbe:probe(),
    jetFlapTop:flapSkin(1),jetFlapLow:flapSkin(-1),
    jetTailTop:tailSkin(1),jetTailLow:tailSkin(-1),
    jetRudder:upright([3.004,3.5,4,4.496],[fin.rudder+.008,.86,1]).both(),
    dartBody:dartBody(),dartFins:dartFins(),dartBands:dartBands(),
    plume:plume()
  }
  const out=Object.fromEntries(Object.entries(pieces).map(([name,mesh])=>[name,pack(mesh)]))
  for(const name of ['jetFlapTop','jetFlapLow','jetTailTop','jetTailLow'])out[name+'L']=pack(pieces[name].mirrored())
  return out
}
export const fighterPieces=()=>made??=build()
export const fighterShapes=()=>Object.fromEntries(Object.entries(fighterPieces()).map(([name,{mesh}])=>[name,mesh]))

// Points on the airframe that other modules need, before centring.
export const marks={
  nozzle:[0,AXIS,along(nozzle.to)],
  hinge:[flap[0],WING,along(wing.front(2.4)+(wing.back()-wing.front(2.4))*FLAP)],
  pivot:[tail.root,tail.y(tail.root),along(13.95)],
  rudder:[0,3.6,along(mix(fin.front(3.6),fin.back(3.6),fin.rudder))],
  tip:[4.9,WING,along(12.1)]
}
