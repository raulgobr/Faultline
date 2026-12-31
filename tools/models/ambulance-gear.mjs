import {Mesh,sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {gearShapes} from '../../src/game/medic-gear.js'
import {bend,gather,lettering,place,tubeMesh,turn} from './ambulance-parts.mjs'
import {bar,bolt,box,disc,plate,rect,ring} from './kit.mjs'

// What the crew carries. The head of the stretcher is at -z, its deck at y=0,
// the ground of the wheels at y=0 of their own part.
const SIDES=[-1,1]
const tube=(path,r,finish=F.OWN,turned=.05,n=9)=>[finish,tubeMesh(bend(path,turned,5),r,{n})]
const strap=(path,w,finish=F.BLACK)=>[finish,tubeMesh(path,w,{n:4,flat:.1})]

// Frame: a ring of tube with grips at both ends, folding side rails, cross
// members, the lever that lets the legs fold, a stand for the drip.
function frame(){
  const parts=[],x=.27,l=1.21
  parts.push([F.OWN,tubeMesh(bend([[0,0,-l],[x,0,-l],[x,0,l],[-x,0,l],[-x,0,-l],[-.0001,0,-l]],.09,6),.016,{n:10})])
  for(const z of [-1,-.62,-.2,.2,.62,1])parts.push([F.OWN,bar([-x,-.012,z],[x,-.012,z],.012,8)])
  // Second, lower ring that the legs hang on, with castings at the corners.
  for(const s of SIDES){
    parts.push([F.DARK_STEEL,box(.03,.03,1.5,[s*.25,-.035,0],.006)])
    for(const z of [-.7,.7])parts.push([F.BLACK,box(.05,.06,.09,[s*.255,-.03,z],.012)],...bolt({r:.009,at:[s*.281,-.03,z],out:[s,0,0]}))
    // Rail that folds down: bent tube, five bars, a red release.
    const y=.16,out=s*.292
    parts.push(tube([[out,.01,-.34],[out,y,-.3],[out,y,.54],[out,.01,.58]],.011,F.ALUMINIUM,.06))
    for(const z of steps(-.18,.42,4))parts.push([F.ALUMINIUM,bar([out,.01,z],[out,y,z],.007,7)])
    parts.push([F.PLASTIC,box(.03,.03,1,[out,.004,.12],.007)],[F.RED,box(.024,.026,.09,[out,.02,.5],.007)],[F.RUBBER,tubeMesh([[out,y,-.2],[out,y,.02]],.0145,{n:9})])
    // Grips to push and pull, in yellow so that they are found in the dark.
    for(const k of SIDES)parts.push([F.BLACK,tubeMesh([[s*.1,0,k*l],[s*.2,0,k*l]],.021,{n:10})],[F.YELLOW,tubeMesh([[s*.2,0,k*l],[s*.215,0,k*l]],.022,{n:10})])
  }
  // Raised back rest with its gas spring, foot rest, lever.
  parts.push(tube([[-.21,.02,-.42],[-.21,.035,-1.02],[.21,.035,-1.02],[.21,.02,-.42]],.01,F.ALUMINIUM,.05),[F.BLACK,bar([0,-.02,-.3],[0,.02,-.7],.014,9)],[F.CHROME,bar([0,.018,-.68],[0,.03,-.86],.006,7)])
  parts.push([F.RED,box(.12,.016,.05,[.13,-.03,l-.04],.006)],[F.BLACK,box(.17,.09,.05,[-.1,-.05,l-.05],.012)],[F.YELLOW,plate(rect(.13,.03,.004),{z1:.001}).moved(-.1,-.045,l-.0245)])
  // Drip stand folded along the side, an oxygen bottle in its cradle.
  parts.push([F.CHROME,bar([-.24,-.055,-.6],[-.24,-.055,.55],.008,8)],tube([[-.24,-.055,.55],[-.24,-.055,.62],[-.2,-.055,.62],[-.2,-.055,.58]],.005,F.CHROME,.015))
  parts.push(...place([[F.GREEN,turn([[.03,-.2],[.05,-.18],[.052,-.16],[.052,.13],[.042,.17],[.02,.19]],16)],[F.WHITE,turn([[.0525,.05],[.0525,.12]],16)],[F.BRASS,turn([[.02,.19],[.02,.22],[0,.225]],10)]],{at:[.09,-.085,-.86],out:[0,0,1]}))
  for(const z of [-.98,-.8])parts.push([F.BLACK,tubeMesh(Array.from({length:12},(_,i)=>[.09+.056*Math.cos(i*Math.PI/6),-.085+.056*Math.sin(i*Math.PI/6),z]),.012,{n:4,flat:.2,closed:true})])
  return gather(parts)
}
// Mattress of four welded cushions with piping, buckled straps at both sides.
function mattress(){
  const parts=[],lengths=[[-.97,-.4],[-.395,.02],[.025,.45],[.455,.97]],w=.5
  for(const [a,b] of lengths){
    const m=(a+b)/2,l=b-a
    parts.push(...place([[F.OWN,plate(rect(w,l,.05,5),{z0:0,z1:.078,bevel:.024})],[F.BLACK,plate(rect(w+.006,l+.002,.052,5),{z0:.022,z1:.03,bevel:.003,back:true})]],{at:[0,.016,m],out:[0,1,0]}))
    // Stitched panel on top.
    for(const x of [-.15,.15])parts.push([F.BLACK,box(.003,.0016,l-.09,[x,.0945,m],.0006)])
  }
  for(const z of [-.55,.15])for(const s of SIDES){
    parts.push(strap([[s*.13,.1,z],[s*.23,.1,z],[s*.268,.075,z],[s*.275,.0,z]],.024))
    if(s>0)parts.push([F.RED,box(.05,.014,.045,[.1,.104,z],.004)],[F.STEEL,box(.02,.006,.034,[.13,.105,z],.002)])
  }
  return gather(parts)
}
function pillow(){
  const {p,s:[w,h,d]}=gearShapes().litterPillow.box,mesh=new Mesh()
  for(const k of SIDES)mesh.add(sheet(steps(-1,1,16),steps(-1,1,14),(u,v)=>{
    const q=Math.max(0,(1-u**4)*(1-v**4))**.42,dent=.35*Math.exp(-6*(u*u+v*v)),fold=.05*Math.sin(u*11+v*5)*Math.sin(v*9-u*3)
    return [p[0]+u*w*.5*(1-.06*v*v),p[1]+k*h*.5*q*(k>0?1-dent+fold:.8),p[2]+v*d*.5*(1-.06*u*u)]
  },{flip:k>0,h:.02,k:.02}))
  return [[F.OWN,mesh],[F.WHITE,tubeMesh([[-w*.48,p[1],p[2]],[-w*.48,p[1]+.004,p[2]+.02]],.002,{n:4})]]
}
// Four castors: fork, tyre, rim with holes, brake pedal, swivel.
function castors(){
  const parts=[],r=.075
  for(const x of [-.25,.25])for(const z of [-.62,.62]){
    const side=Math.sign(x),wheel=[[F.RUBBER,turn([[.056,-.014],[.068,-.014],[r,-.007],[r,.007],[.068,.014],[.056,.014]],22)],
      [F.GREY,turn([[.056,-.012],[.05,-.006],[.02,-.006],[.016,-.016],[0,-.016]],16,{inward:true})],[F.GREY,turn([[.056,.012],[.05,.006],[.02,.006],[.016,.016],[0,.016]],16)],...ring([[F.GAP,disc(.009,.006,.0068,8).moved(.036,0,0)]],6),...bolt({r:.008,at:[0,0,.016]})]
    parts.push(...place(wheel,{at:[x,r,z],out:[side,0,0]}))
    for(const k of [-.024,.024])parts.push(...place([[F.STEEL,plate([[-.018,.066],[-.012,-.004],[0,-.014],[.012,-.004],[.03,.1],[-.022,.1]],{z0:-.0025,z1:.0025,bevel:.001,back:true})]],{at:[x+k,r,z],out:[1,0,0]}))
    parts.push([F.STEEL,box(.062,.008,.056,[x,r+.1,z],.003)],[F.DARK_STEEL,disc(.022,0,.022,14).turned(0,-Math.PI/2).moved(x,r+.102,z)],[F.RED,box(.034,.008,.05,[x,r+.078,z+Math.sign(z)*.05],.003)])
  }
  // Axles that tie the pairs together.
  for(const z of [-.62,.62])parts.push([F.STEEL,bar([-.25,.19,z],[.25,.19,z],.011,8)])
  return gather(parts)
}

// ---- The bag: padded shell, zips with pullers, pockets, reflecting bands,
// two grips and a shoulder strap
function bag(){
  const parts=[],w=.24,h=.27,d=.46,y=.15,side=[[1,0,0],[-1,0,0]]
  parts.push(...place([[F.OWN,plate(rect(w,d,.05,5),{z0:0,z1:h,bevel:.04,back:true})]],{at:[0,y-h/2,0],out:[0,1,0]}))
  const loop=(k,lift)=>bend([[-w/2-k,lift,-d/2-k],[w/2+k,lift,-d/2-k],[w/2+k,lift,d/2+k],[-w/2-k,lift,d/2+k]],.05,5)
  for(const [lift,r,f] of [[.235,.005,F.BLACK],[.228,.0025,F.STEEL],[.03,.006,F.BLACK]])parts.push([f,tubeMesh([...loop(.0015,lift),loop(.0015,lift)[0]],r,{n:6})])
  for(const out of side){
    parts.push(...place([[F.OWN,plate(rect(.34,.15,.03,5),{z1:.034,bevel:.014})],[F.BLACK,tubeMesh(bend([[-.155,-.02,.03],[-.155,.052,.03],[.155,.052,.03],[.155,-.02,.03]],.03,4),.0036,{n:5})],[F.STEEL,box(.008,.026,.004,[.12,.036,.037],.001)],
      [F.WHITE,plate(rect(.25,.026,.002,1,0,-.02),{z0:.033,z1:.0352})],[F.BLACK,box(.026,.1,.006,[-.13,-.01,.034],.002)],[F.BLACK,box(.026,.1,.006,[.13,-.01,.034],.002)],
      ...[-.13,.13].map(x=>[F.PLASTIC,box(.034,.024,.012,[x,-.034,.038],.003)])],{at:[out[0]*w/2,.105,0],out}))
  }
  for(const s of SIDES){
    parts.push(...place([[F.OWN,plate(rect(.16,.14,.025,4),{z1:.026,bevel:.012})],[F.BLACK,box(.13,.005,.004,[0,.045,.026],.001)],[F.STEEL,box(.007,.02,.004,[.05,.036,.029],.001)],[F.STEEL,tubeMesh([[-.02,.085,.004],[-.02,.1,.01],[.02,.1,.01],[.02,.085,.004]],.003,{n:5})]],{at:[0,.11,s*d/2],out:[0,0,s]}))
    parts.push([F.RUBBER,box(.16,.014,.05,[0,.012,s*.15],.005)])
  }
  parts.push(...place([[F.WHITE,lettering('EMS',0,0,.045,{z:0})]],{at:[0,y+h/2+.0006,.13],out:[0,1,0]}))
  return gather(parts)
}
const trim=()=>gather([-1,1].flatMap(s=>[...place([[F.OWN,plate(rect(.4,.03,.003,1),{z0:0,z1:.0016})]],{at:[s*.1205,.205,0],out:[s,0,0]}),
  ...place([[F.OWN,plate(rect(.02,.08),{z0:.0345,z1:.036})],[F.OWN,plate(rect(.08,.02),{z0:.0345,z1:.0361})]],{at:[s*.12,.135,0],out:[s,0,0]})]))
function grips(){
  const parts=[]
  for(const s of SIDES)parts.push(strap(bend([[s*.05,.17,-.11],[s*.06,.285,-.1],[s*.03,.345,-.05],[s*.03,.345,.05],[s*.06,.285,.1],[s*.05,.17,.11]],.04,5),.014,F.OWN))
  parts.push([F.OWN,box(.075,.03,.09,[0,.345,0],.012)],strap(bend([[0,.25,-.23],[.03,.31,-.2],[.09,.3,-.05],[.1,.29,.1],[.02,.3,.2],[0,.25,.23]],.08,5),.018,F.OWN))
  return gather(parts)
}
export function* gear(draft){
  const all=gearShapes(),shade=!draft&&{reach:.12,strength:.8}
  for(const [name,parts] of Object.entries({litterFrame:frame(),litterPad:mattress(),litterPillow:pillow(),litterWheels:castors(),medicBag:bag(),medicBagTrim:trim(),medicBagGrip:grips()}))
    yield {name:name+'+',box:all[name].box,parts,shade}
}
