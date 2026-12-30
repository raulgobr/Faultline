import {MAT as M,ID,TAU,vec,quat,part,seeded} from './common.js'
import {Mesh,merge,sheet,sweep,bar,round,steps,mix,smooth,vertex} from './automotive-mesh.js'
import {fighterPieces,along,stations,spine,section,surface,blade,shelf,wing,laid,tipRail} from './fighter-mesh.js'

// What is left of a jet that hit something at 150 m/s: the burnt end of the
// fuselage around its engine, and the pieces that were torn off. They are cut
// out of the surfaces in fighter-mesh.js, so they look like parts of that jet.
const SKIN=0x24211e,SOOT=0x0e0d0c,METAL=0x4c4640,STEEL=0x332e2a,PAINT=0x373a3c,RADOME=0x2f3234,CAP=0x12404e

// A torn edge over 0..1: a fixed row of random teeth with straight sides.
function tear(seed,teeth){
  const random=seeded(seed),row=Array.from({length:teeth},random)
  return t=>{
    const x=(t-Math.floor(t))*teeth,i=Math.floor(x)
    return mix(row[i],row[(i+1)%teeth],x-i)
  }
}
// Closes the gap between the two faces of a torn plate. at(t,side) is a point.
function seal(ts,at,normal){
  const m=new Mesh()
  for(let i=1;i<ts.length;i++)m.quad(...[[ts[i-1],1],[ts[i],1],[ts[i],-1],[ts[i-1],-1]].map(([t,side])=>vertex(at(t,side),normal)))
  return m
}

// --- The remains around the engine ------------------------------------------
const barrel=stations([[8,.79,2.93,1,1.95,.86],[9,.8,2.905,1.04,1.95,.87],[10.5,.8,2.83,1.15,1.95,.9],[12,.74,2.76,1.3,2,.94],
  [13,.665,2.72,1.42,2.07,.98],[13.75,.61,2.71,1.49,2.1,1]])
const around=steps(0,TAU,26)
// Dented all over. `open` bends the plates apart towards the break.
function tube(s,a,inset=0,open=0){
  const [w,top,low,mid,e]=barrel(s)
  const k=1-.085*Math.max(0,Math.sin(s*2.3+a*2)*Math.sin(a*3-s*1.4))+open*(.05+.11*Math.sin(a*4+1))
  return section([(w-inset)*k,mid+(top-mid-inset)*k,mid-(mid-low-inset)*k,mid,e],s,a)
}
function hulk(){
  const teeth=tear(71,13),front=a=>8.5+1.25*teeth(a/TAU)
  const wall=thick=>(t,a)=>tube(mix(front(a),13.7,t),a,thick*Math.min(1,Math.max(0,t)*16),1-smooth(0,.22,t))
  return {outside:sheet([0,.07,.16,.3,.5,.75,1],around,wall(0)),inside:sheet([0,.07,.16,.3,.5],around,wall(.05),{flip:true})}
}
// Broken roots of the wings and of the fin.
function stub(seed){
  const teeth=tear(seed,9),ss=steps(9.1,13.3,9)
  const at=(s,t,side)=>{
    const [w,y,thick,rim]=shelf(s),x=mix(.55,w*(.7+.62*teeth((s-9.1)/4.3)),t),k=Math.min(1,x/w)
    return [x,y+side*(rim*.6+(thick-rim)*(1-k*k))-.12*t*t,along(s)]
  }
  const face=side=>sheet(ss,[0,.5,1],(s,t)=>at(s,t,side),{flip:side<0})
  return merge(face(1),face(-1),seal(ss,(s,side)=>at(s,1,side),[1,0,0]))
}
function stump(){
  const teeth=tear(17,7)
  return sheet([0,1],steps(.08,.92,7),(t,u)=>blade(mix(2.66,2.8+.7*teeth(u),t),u),{h:.004,k:.0015}).both()
}
const frame=(s,from,to)=>sweep(steps(from,to,16).map(a=>vertex(tube(s,a,.055),[-Math.sin(a),-Math.cos(a),0])),bar(.1,.07))
const hose=(x,y,end,drop)=>sweep(steps(0,1,7).map(t=>
  vertex([x*(1+.35*t),y-drop*t*t+.05*Math.sin(t*7),along(mix(10.3,end,t))],[0,1,0])),round(.028,5))
const engine=()=>laid([[.01,9.4],[.13,9.52],[.17,9.78],[.46,9.84],[.5,9.95],[.5,11.2],[.55,11.3],[.55,11.5],[.5,11.6],[.5,13.6]],18,0,2.02)

// --- What flies off ---------------------------------------------------------
const chord=[0,.04,.125,.25,.375,.5,.625,.75,.875,1]
// The outer wing, bent upwards. Its paint survives far from the fire.
function wingShard(seed,from){
  const teeth=tear(seed,8),scorch=tear(seed+1,8),inner=u=>from+.95*teeth(u*.999),middle=u=>3.15+.55*scorch(u*.999)
  const bend=x=>.05*(x-1.6)**2
  const at=(x,u,side)=>{const p=surface(wing,side)(x,u);return [p[0],p[1]+bend(x),p[2]]}
  const skin=(a,b,side,rows)=>sheet(rows,chord,(t,u)=>at(mix(a(u),b(u),t),u,side),{flip:side>0,h:.004,k:.0015})
  const tip=()=>wing.tip,both=(a,b,rows)=>merge(skin(a,b,1,rows),skin(a,b,-1,rows))
  return {burnt:merge(both(inner,middle,[0,.5,1]),seal(chord,(u,side)=>at(inner(u),u,side),[-1,0,0])),
    painted:merge(both(middle,tip,[0,.5,1]),tipRail().moved(0,bend(4.8),0))}
}
function finShard(){
  const teeth=tear(23,6),low=u=>2.95+.65*teeth(u*.999),us=[0,.04,.167,.333,.5,.667,.833,1]
  return merge(sheet([0,.4,1],us,(t,u)=>blade(mix(low(u),4.42,t),u),{h:.004,k:.0015}).both(),
    seal(us,(u,side)=>{const p=blade(low(u),u);return [p[0]*side,p[1],p[2]]},[0,-1,0]))
}
// Behind the radome a torn collar of the forward fuselage.
function noseShard(){
  const teeth=tear(31,12),rear=a=>2.75+1.15*teeth(a/TAU),cols=steps(0,TAU,24)
  const wall=thick=>(t,a)=>{
    const s=mix(2.4,rear(a),t),[w,top,low,mid,e]=spine(s),k=1-.12*smooth(0,.7,t)*Math.max(0,Math.sin(a*3+1))
    return section([(w-thick)*k,mid+(top-mid-thick)*k,mid-(mid-low-thick)*k,mid,e],s,a)
  }
  return merge(sheet([0,.35,.7,1],cols,wall(0)),sheet([0,.35,.7,1],cols,wall(.02),{flip:true}),laid([[.4,2.47],[.01,2.45]],14,0,2.06))
}
// A bent sheet of skin with a ragged outline.
function scrap(seed,w,d,curl){
  const a=tear(seed,7),b=tear(seed+1,6)
  const top=sheet(steps(-1,1,6),steps(-1,1,6),(u,v)=>[u*w*.5*(.66+.34*a(v*.5+.5)),curl*(1-u*u)+.06*Math.sin(v*3+u*2),v*d*.5*(.7+.3*b(u*.5+.5))],{up:true})
  return merge(top,top.reversed().moved(0,-.015,0))
}

let made=null
function build(){
  const {outside,inside}=hulk(),right=wingShard(41,1.75),left=wingShard(47,2.2)
  const meshes={
    hulkSkin:merge(outside,stub(5),stub(9).mirrored(),stump()),
    hulkLining:inside,
    hulkFrames:merge(frame(9.75,.6,5.7),frame(10.5,0,TAU),frame(11.3,0,TAU),hose(.45,1.75,8.3,.45),hose(-.3,1.6,8.7,.3),hose(-.5,2.4,8.45,.7)),
    hulkEngine:engine(),
    shardWing:right.burnt,shardWingTip:right.painted,
    shardWingL:left.burnt.mirrored(),shardWingTipL:left.painted.mirrored(),
    shardFin:finShard(),shardNose:noseShard(),
    shardSkin:scrap(53,1.9,1.35,.34),shardStrip:scrap(59,.8,2.1,.12)
  }
  return Object.fromEntries(Object.entries(meshes).map(([name,mesh])=>{
    const box=mesh.bounds()
    return [name,{mesh:mesh.pack(box),box}]
  }))
}
const wreckPieces=()=>made??=build()
export const wreckShapes=()=>Object.fromEntries(Object.entries(wreckPieces()).map(([name,{mesh}])=>[name,mesh]))

// Some shapes come from here, some are pieces of the whole jet.
const boxOf=name=>(wreckPieces()[name]??fighterPieces()[name]).box
// Named shapes with colours, placed around `centre`.
const placed=(list,centre)=>list.map(([name,color,mat=M.PLAIN])=>{
  const {p,s}=boxOf(name)
  return part(p[0]-centre.x,p[1]-centre.y,p[2]-centre.z,...s,color,mat,ID,name)
})
function extent(list){
  const lo=vec(1e9,1e9,1e9),hi=vec(-1e9,-1e9,-1e9)
  for(const [name] of list){
    const {p,s}=boxOf(name)
    lo.min(vec(p[0]-s[0]*.5,p[1]-s[1]*.5,p[2]-s[2]*.5))
    hi.max(vec(p[0]+s[0]*.5,p[1]+s[1]*.5,p[2]+s[2]*.5))
  }
  return {centre:lo.clone().add(hi).multiplyScalar(.5),s:hi.sub(lo)}
}

const remains=[['hulkSkin',SKIN],['hulkLining',SOOT],['hulkFrames',METAL,M.METAL],['hulkEngine',METAL,M.METAL],['jetPetals',STEEL,M.METAL]]
// The pieces, with their mass in tonnes.
const torn=[
  [.46,['shardWing',SKIN],['shardWingTip',PAINT]],
  [.41,['shardWingL',SKIN],['shardWingTipL',PAINT]],
  [.19,['shardFin',SKIN],['jetFinTop',CAP]],
  [.13,['jetTailTop',SKIN],['jetTailLow',PAINT]],
  [.13,['jetTailTopL',PAINT],['jetTailLowL',SKIN]],
  [.58,['shardNose',SKIN],['jetNose',RADOME]]
]
// Loose skin: mass, shape, where it came from, measured from the unit.
const sheets=[[.036,'shardSkin',[.7,.35,-1.6],.4],[.03,'shardStrip',[-.8,.1,.4],-.7],[.024,'shardSkin',[-.4,.5,2.4],2.1]]

// Everything for one wreck, made new for each jet. `parts`, `hulls` and `s`
// belong to the body that stays, centred on u.p. `casters` and `plain` replace
// what the unit has under these names, or it would still cast the shadow of a
// whole aeroplane. `pieces` are measured from u.p and u.q before the crash and
// bring `casters` too: a bent sheet must not cast the shadow of its box.
export function wreckFighter(u){
  const ground=u.s.y*.5,{centre,s}=extent(remains),parts=placed(remains,centre)
  const hull=(x,y,z,w,h,d,weight)=>({p:vec(x,y,z),q:quat(),s:vec(w,h,d),weight})
  const pieces=torn.map(([mass,...list])=>{
    const {centre,s}=extent(list)
    s.y=Math.max(.12,s.y)
    s.x=Math.max(.12,s.x)
    return piece(centre.clone().sub(vec(0,ground,0)),quat(),s,mass,placed(list,centre))
  })
  for(const [mass,name,at,turn] of sheets){
    const size=vec(...boxOf(name).s)
    pieces.push(piece(vec(...at),quat().setFromAxisAngle(vec(0,1,0),turn),size.clone().setY(Math.max(.1,size.y)),mass,
      [part(0,0,0,size.x,size.y,size.z,SKIN,M.PLAIN,ID,name)]))
  }
  return {parts,s,pieces,casters:parts.filter(a=>a.shape==='hulkSkin'||a.shape==='jetPetals'),plain:plainWreck(),
    hulls:[hull(0,-.06,-.25,1.5,1.62,s.z-1.3,9),hull(0,.02,s.z*.5-.55,1.15,1.15,1.1,1.6),hull(0,.2,.1,s.x*.9,.26,3.4,.8)]}
}
const piece=(p,q,s,mass,parts)=>({p,q,s,mass,parts,casters:parts})
function plainWreck(){
  const flat=quat().setFromAxisAngle(vec(1,0,0),Math.PI*.5)
  return [part(0,-.05,-.3,1.6,4.7,1.75,SKIN,M.PLAIN,flat,'drum'),part(0,0,2.55,1.15,1.1,1.15,STEEL,M.METAL,flat,'drum'),
    part(0,.2,.1,2.6,.2,3.4,SKIN),part(0,.95,1.2,.12,.6,1.6,SKIN)]
}
