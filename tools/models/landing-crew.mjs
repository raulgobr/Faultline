import {pod,sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {Build,cube,lettering,rod} from './landing-kit.mjs'

// Two of the crew in working clothes, helmet, goggles and life vest. Feet at
// y 0, facing +X. The skin has the colour of the part.
const ring=(y,x,dx,dz)=>[y,x,dx,dz]
// A body out of rings: height, where its middle is, half depth and half width.
const trunk=(rows,n,wave=0)=>sheet(steps(0,kit.TAU,n),steps(0,rows.length-1,(rows.length-1)*2),(a,t)=>{
  const i=Math.max(0,Math.min(rows.length-2,Math.floor(t))),k=t-i,m=rows[i].map((v,j)=>v+(rows[i+1][j]-v)*k)
  const c=Math.cos(a),s=Math.sin(a),e=.82,fold=1+wave*Math.sin(t*9+a*3)
  return [m[1]+m[2]*fold*Math.sign(c)*Math.abs(c)**e,m[0],m[3]*fold*Math.sign(s)*Math.abs(s)**e]
},{flip:true,h:.01,k:.01})

function sailor(fine,hands,look){
  const b=new Build(fine),n=fine?18:7,limb=(path,r,finish)=>b.put(finish,kit.tubeMesh(fine?kit.curve(path,5):path,r,{n:fine?11:5,caps:'round'}))
  for(const s of [-1,1]){
    limb([[-.01,.93,s*.085],[.035,.52,s*.115],[-.02,.12,s*.125]],t=>.092-.032*t+(fine?.0045*Math.sin(t*46):0),F.OLIVE)
    b.put(F.BLACK,fine?pod([.045,.055,s*.13],[.29,.12,.105],.62,14,7):kit.box(.28,.1,.1,[.04,.05,s*.13],0))
    if(fine)b.put(F.BLACK,rod([-.02,.05,s*.127],[-.015,.24,s*.125],.062,11),kit.spin([[.066,.225],[.068,.24],[.064,.25]],11).moved(-.015,0,s*.125)).put(F.OLIVE,cube(true,[.03,.7,s*.185],[.16,.18,.03],.012))
  }
  b.put(F.OLIVE,trunk([ring(.86,0,.105,.165),ring(.97,0,.115,.17),ring(1.12,.005,.11,.165),ring(1.3,.01,.125,.195),ring(1.43,0,.11,.205),ring(1.5,-.01,.07,.12),ring(1.53,-.01,.05,.06)],n,fine?.012:0))
  // Arms from the shoulder over the elbow to a glove.
  for(const [i,s] of [-1,1].entries()){
    const h=hands[i],e=[h[0]*.42-.05,(1.42+h[1])/2-.09,s*.27]
    limb([[0,1.42,s*.2],e,[h[0]-.04,h[1],h[2]]],t=>.062-.02*t+(fine?.003*Math.sin(t*40):0),F.OLIVE)
    b.put(F.BLACK,fine?pod([h[0]+.01,h[1],h[2]],[.13,.085,.08],.7,10,6):kit.box(.1,.08,.08,h,0))
  }
  // Vest: two pads in front, one behind, a collar, webbing and reflectors.
  b.put(F.ORANGE,trunk([ring(1.06,.01,.15,.2),ring(1.1,.015,.172,.212),ring(1.3,.02,.18,.22),ring(1.42,.005,.15,.2),ring(1.46,0,.11,.15)],n))
  if(!fine)return head(b,false,look)
  for(const s of [-1,1])b.put(F.ORANGE,cube(true,[.165,1.26,s*.095],[.08,.32,.155],.03))
  b.put(F.ORANGE,cube(true,[-.165,1.27,0],[.07,.34,.3],.03),kit.tubeMesh(kit.curve([[.09,1.43,-.1],[-.02,1.49,-.13],[-.11,1.51,0],[-.02,1.49,.13],[.09,1.43,.1]],5),.042,{n:9,caps:'round'}))
  for(const y of [1.17,1.33])b.put(F.BLACK,kit.tubeMesh(steps(0,kit.TAU,22).slice(0,-1).map(a=>[.02+.2*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.7,y,.222*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.7]),.012,{n:4,closed:true}),cube(true,[.222,y,0],[.02,.045,.06],.006))
  for(const s of [-1,1])b.put(F.WHITE,cube(true,[.206,1.385,s*.095],[.006,.035,.1],.002))
  b.put(F.BLACK,lettering('CREW',.07,{y:1.24,z:.202}).turned(1,-Math.PI/2),kit.box(.05,.13,.06,[.12,1.0,-.19]),rod([.12,1.06,-.2],[.12,1.18,-.2],.005,5))
  return head(b,true,look)
}
function head(b,fine,look){
  const up=mesh=>mesh.turned(2,look),at=mesh=>up(mesh).moved(0,1.55,0)
  b.put(F.SKIN,at(fine?pod([.012,.12,0],[.2,.25,.158],.86,18,12):kit.box(.17,.2,.14,[.01,.1,0],0)),at(rod([-.012,-.06,0],[0,.06,0],.055,fine?12:5)))
  if(fine){
    b.put(F.SKIN,at(kit.plate([[-.017,0],[.017,0],[.004,.062],[-.004,.062]],{z1:.026,bevel:.008}).turned(1,Math.PI/2).moved(.104,.09,0)),...[-1,1].map(s=>at(pod([-.005,.115,s*.082],[.045,.062,.018],.9,8,5))))
    b.put(F.BLACK,at(kit.tubeMesh(kit.arc(.09,-1.1,1.1,10).map(([x,z])=>[x+.018,.138,z]),.024,{n:7,caps:'round'})),at(kit.box(.004,.006,.042,[.103,.052,0],0)))
    b.put(F.WINDOW,at(kit.tubeMesh(kit.arc(.094,-.75,.75,10).map(([x,z])=>[x+.026,.14,z]),.019,{n:7,caps:'round'})))
    for(const s of [-1,1])b.put(F.PLASTIC,at(pod([-.01,.12,s*.098],[.075,.095,.045],.8,10,6))).put(F.BLACK,at(kit.tubeMesh(kit.curve([[.05,.2,s*.09],[.055,.06,s*.083],[.06,-.002,0]],4),.0055,{n:4})))
    b.put(F.BLACK,at(kit.tubeMesh(kit.curve([[.0,.09,.112],[.07,.05,.085],[.115,.045,.03]],4),.004,{n:4})))
  }
  // Steel helmet with a rolled rim.
  b.put(F.GREY,at(sheet(steps(0,kit.TAU,fine?22:8),steps(.02,1,fine?8:3),(a,t)=>{const r=Math.sin(t*1.72),y=.158+.128*Math.cos(t*1.72);return [.004+.146*r*Math.cos(a),y,.124*r*Math.sin(a)]},{h:.01,k:.01})))
  if(fine)b.put(F.GREY,at(kit.tubeMesh(steps(0,kit.TAU,22).slice(0,-1).map(a=>[.004+.145*Math.cos(a),.139,.123*Math.sin(a)]),.007,{n:5,closed:true})))
  return b
}
// One behind the gun with both hands on its grips, one with a hand on the rail.
export const gunner=fine=>sailor(fine,[[.43,1.03,-.07],[.43,1.03,.07]],-.04)
export const hand=fine=>sailor(fine,[[.28,.98,-.3],[.12,.86,.27]],-.1)
