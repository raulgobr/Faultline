import {merge,sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {Build,bead,brick,coil,cube,flat,lettering,lifebuoy,loop,mirrorZ,plating,rod,runs,spot} from './landing-kit.mjs'

// Everything behind the cargo deck of the landing craft: the engine house with
// its doors, the wheelhouse to starboard, mast and gun on its roof, funnels,
// rafts and winch beside it. All in the frame of the craft.
const AHEAD=[1,0,0],ASTERN=[-1,0,0],RIGHT=[0,0,1],LEFT=[0,0,-1],UP=[0,1,0]
const at=(parts,p,out,more)=>kit.place(parts,{at:p,out,...more})
const PORTSIDE=parts=>parts.map(([f,m])=>[f,mirrorZ(m)])

// Handrails: posts, a top rail and a middle one, along points on the deck.
export function rails(b,path,{h=1,r=.022,every=1.25,finish=F.WHITE}={}){
  const lift=(p,y)=>[p[0],p[1]+y,p[2]],fine=b.fine
  b.put(finish,kit.tubeMesh(fine?kit.bend(path.map(p=>lift(p,h)),.12,3):path.map(p=>lift(p,h)),r,{n:fine?8:3}))
  b.put(finish,kit.tubeMesh(path.map(p=>lift(p,h*.5)),r*.7,{n:fine?6:3}))
  for(let i=1;i<path.length;i++){
    const a=path[i-1],c=path[i],l=kit.length(kit.minus(c,a)),n=Math.max(1,Math.round(l/every))
    for(let k=i===1?0:1;k<=n;k++){
      const p=kit.between(a,c,k/n)
      b.put(finish,rod(p,lift(p,h),r*.85,fine?8:3,false))
      if(fine)b.put(finish,kit.spin([[r*2.6,0],[r*2.6,.012],[r*1.1,.03]],8).moved(...p))
    }
  }
}
// A watertight door with its dogs and hand wheel, facing +Z, foot at y 0.
function hatchDoor(fine,w=.78,h=1.62){
  const b=new Build(fine),y=h/2
  if(!fine)return b.put(F.OWN,brick([0,y,.03],[w,h,.06]))
  const edge=kit.rect(w,h,.16,5,0,y),inner=kit.rect(w-.1,h-.1,.12,5,0,y)
  b.put(F.OWN,kit.border(kit.rect(w+.16,h+.16,.22,5,0,y),edge,{z1:.05,bevel:.01}),kit.plate(kit.rect(w-.03,h-.03,.15,5,0,y),{z0:.01,z1:.07,bevel:.014}))
  b.put(F.GAP,kit.border(edge,kit.rect(w-.04,h-.04,.14,5,0,y),{z0:0,z1:.02}))
  b.put(F.OWN,kit.border(inner,kit.rect(w-.19,h-.19,.08,5,0,y),{z0:.07,z1:.082,bevel:.006}),brick([0,y+.18,.085],[w-.2,.05,.03]),brick([0,y-.36,.085],[w-.2,.05,.03]))
  // Six dogs, two hinges and the wheel.
  for(const s of [-1,1])for(const v of [.16,.5,.84])b.add(kit.place([[F.STEEL,kit.disc(.03,0,.06,10)],[F.STEEL,cube(true,[.05,0,.05],[.15,.03,.02],.006)],[F.RUBBER,rod([.11,0,.05],[.16,0,.05],.014,6)]],{at:[s*(w/2+.035),h*v,.05],roll:s>0?2.5:.62}))
  for(const v of [.22,.78])b.put(F.STEEL,rod([-w/2-.03,h*v-.08,.08],[-w/2-.03,h*v+.08,.08],.022,8)).put(F.OWN,cube(true,[-w/2+.07,h*v,.085],[.22,.07,.02],.006))
  b.put(F.STEEL,loop(.14,.012,18).moved(.04,y,.13),rod([.04,y,.07],[.04,y,.14],.02,8),...[0,1,2].map(i=>rod([-.13,0,0],[.13,0,0],.009,5,false).turned(2,i*Math.PI/3+.3).moved(.04,y,.13)))
  b.add(kit.grabHandle({w:.3,at:[w/2+.2,y+.1,0],roll:Math.PI/2}))
  b.put(F.WHITE,lettering('4-2',.07,{x:0,y:h-.32,z:.0835}))
  b.put(F.RUSTY,runs(-.1,.2,.0845,.4,.16,5,3),runs(w/2+.04,h*.5,.0525,.08,.3,9,3))
  return b
}
function porthole(r=.17){
  return [[F.OWN,kit.turn([[r*1.45,0],[r*1.45,.02],[r*1.3,.035],[r*1.12,.035],[r*1.05,.015]],20)],[F.BRASS,kit.turn([[r*1.1,.02],[r*1.08,.05],[r*.95,.055],[r*.88,.03]],20)],[F.WINDOW,kit.disc(r*.9,0,.034,18,.002)],
    ...kit.ring(kit.rivet({r:.013,at:[r*1.28,0,.032]}),8)]
}

export function house(fine){
  const b=new Build(fine),x=-8.9
  // Upper edge with a gutter, and stiffeners on both sides.
  b.put(F.OWN,cube(fine,[-12,4.68,4.36],[6.4,.1,.08],.012),cube(fine,[-12,4.68,-4.36],[6.4,.1,.08],.012),cube(fine,[-8.83,4.68,0],[.08,.1,8.7],.012))
  for(const z of [-3.3,2.7])b.add(at(hatchDoor(fine).parts,[x,2.72,z],AHEAD))
  if(!fine)return b
  for(const s of [-1,1]){
    const wall=new Build(true)
    wall.put(F.OWN,plating(-15.1,-8.9,2.62,4.5,4.262,{pitch:1.24,cols:3,rows:5,dent:.012}))
    for(const v of [-14.48,-13.24,-10.76,-9.52])wall.put(F.DARK_STEEL,bead([v,2.6,4.262],[v,4.6,4.262]))
    wall.add(at(porthole(),[-14.1,3.95,4.262],RIGHT),at(porthole(),[-9.95,3.95,4.262],RIGHT))
    wall.put(F.OWN,cube(true,[-12,2.62,4.33],[6.2,.08,.15],.01))
    wall.put(F.RUSTY,runs(-14.1,3.7,4.265,.3,.7,4,4),runs(-9.95,3.7,4.265,.3,.9,6,4),runs(-12,4.55,4.264,4.8,.8,8,12),spot(-13.4,2.95,4.266,.6,.22,4))
    b.add(s>0?wall:PORTSIDE(wall.list))
  }
  // The face towards the cargo: vents, a hose, a ladder, pipes and a lamp.
  b.put(F.OWN,plating(-4.2,4.2,2.66,4.6,.012,{pitch:1.4,cols:3,rows:5,dent:.01}).turned(1,Math.PI/2).moved(x,0,0))
  b.add(kit.louvre({w:1,h:.62,finish:F.OWN,at:[x+.012,3.9,-1.55],out:AHEAD}),kit.louvre({w:.8,h:.5,finish:F.OWN,at:[x+.012,4.05,1.35],out:AHEAD}))
  b.add(kit.ladder({h:2.35,w:.44,step:.3,stand:.16,finish:F.WHITE,at:[x+.01,2.62,.05],out:AHEAD}))
  b.add(at(reel(),[x+.01,3.3,-2.25],AHEAD),kit.wallLamp({kind:'bulkhead',size:1.2,finish:F.GREY,at:[x+.012,4.42,2.7],out:AHEAD}),kit.wallLamp({kind:'bulkhead',size:1.2,finish:F.GREY,at:[x+.012,4.42,-3.3],out:AHEAD}))
  b.add(kit.pipe({path:[[x+.1,2.62,1.9],[x+.1,4.5,1.9],[x+.1,4.5,3.9]],r:.035,bend:.1,finish:F.RED}),kit.pipe({path:[[x+.08,2.62,.75],[x+.08,4.62,.75]],r:.025,finish:F.OWN}))
  b.add(kit.valveWheel({r:.08,finish:F.RED,at:[x+.14,3.3,1.9],out:AHEAD}),kit.extinguisher({h:.6,at:[x+.11,2.95,1.45],out:AHEAD}))
  b.put(F.WHITE,lettering('MAX 62 T',.2,{x:0,y:2.95,z:.0145}).turned(1,Math.PI/2).moved(x,0,-1.45))
  b.put(F.YELLOW,...[...Array(14)].map((_,i)=>brick([x+.016,2.69,-3.95+i*.6],[.004,.1,.3])))
  b.put(F.RUSTY,merge(runs(1.5,3.58,.0135,.9,.7,4,6),runs(-1.35,3.78,.0135,.7,.8,14,5),runs(3.9,4.5,.0135,.5,1.3,24,4)).turned(1,Math.PI/2).moved(x,0,0))
  return b
}
// A fire hose on its reel, facing +Z.
function reel(){
  const wound=kit.tubeMesh(steps(0,kit.TAU*5,70).map((a,i)=>[Math.cos(a)*(.13+i*.0018),Math.sin(a)*(.13+i*.0018),.09+.03*Math.sin(a*2.5)]),.026,{n:6})
  return [[F.RED,kit.turn([[.34,.02],[.34,.035],[.09,.035]],24)],[F.CANVAS,wound],[F.RED,kit.border(kit.circle(.34,24),kit.circle(.3,24),{z0:.15,z1:.165,bevel:.004,back:true})],
    ...[0,1,2,3].map(i=>[F.RED,cube(true,[.16,0,.158],[.3,.03,.012],.003).turned(2,i*Math.PI/2+.4)]),[F.BRASS,rod([.2,-.3,.1],[.2,-.52,.1],.02,10)],[F.CANVAS,rod([.31,-.05,.1],[.2,-.3,.1],.026,8)],[F.STEEL,kit.disc(.05,0,.18,12)]]
}

// --- the wheelhouse ---------------------------------------------------------------------

function pane(fine,w,h,wiper){
  const b=new Build(fine),r=Math.min(w,h)*.14
  b.put(F.WINDOW,fine?kit.plate(kit.rect(w,h,r,4),{z0:0,z1:.016}):brick([0,0,.01],[w,h,.02]))
  if(!fine)return b
  b.put(F.OWN,kit.border(kit.rect(w+.13,h+.13,r*1.5,4),kit.rect(w,h,r,4),{z1:.045,bevel:.012}))
  b.put(F.RUBBER,kit.border(kit.rect(w,h,r,4),kit.rect(w-.045,h-.045,r*.8,4),{z0:.004,z1:.032,bevel:.008}))
  for(const s of [-1,1])for(const t of [-1,0,1])b.add(kit.rivet({r:.009,at:[s*(w/2+.036),t*h*.38,.044]}))
  if(wiper)b.add(kit.wiper({l:h*.72,arm:h*.62,at:[wiper*w*.3,h*.44,.02],roll:-Math.PI/2-.5*wiper}),[[F.BLACK,cube(true,[wiper*w*.3,h*.5+.06,.07],[.14,.1,.09],.02)]])
  return b
}
export function bridge(fine){
  const b=new Build(fine),front=-9.35,back=-13.25,s0=-.05,s1=3.85
  for(const [i,z] of [.62,1.9,3.18].entries())b.add(at(pane(fine,1.08,.92,i===1?0:i?-1:1).parts,[front,6.2,z],AHEAD))
  for(const x of [-11.55,-10.15])for(const s of [-1,1])if(s<0||x>-11)b.add(at(pane(fine,1.16,.9).parts,[x,6.2,s>0?s1:s0],s>0?RIGHT:LEFT))
  b.add(at(pane(fine,.95,.8).parts,[back,6.2,.9],ASTERN),at(hatchDoor(fine,.76,1.72).parts,[-11.75,4.78,s1],RIGHT))
  // Visor over the front, and the drip edge of the roof.
  b.put(F.OWN,cube(fine,[-8.98,6.8,1.9],[.74,.03,4.4],.008).turned(2,0))
  if(!fine)return b
  for(const z of [-.1,.85,1.9,2.95,3.9])b.put(F.OWN,kit.plate([[0,0],[.62,0],[.02,-.26]],{z0:-.008,z1:.008,back:true}).moved(-9.35,6.79,z))
  // A round clear-view screen in the middle window.
  b.add(at([[F.CHROME,kit.turn([[.23,.03],[.235,.05],[.215,.06],[.205,.04]],28)],[F.DARK_STEEL,kit.disc(.045,.02,.07,12)],[F.STEEL,brick([.11,0,.045],[.2,.02,.012])]],[front,6.2,1.9],AHEAD))
  // Plates below the windows, seams, a hand rail and steps all round.
  b.put(F.OWN,plating(-3.8,0,4.7,5.6,.012,{pitch:.95,cols:3,rows:4,dent:.008}).turned(1,Math.PI/2).moved(front,0,0))
  for(const s of [-1,1]){
    const z=s>0?s1:s0,out=s>0?RIGHT:LEFT
    b.add(kit.grabHandle({w:1.7,r:.016,stand:.08,finish:F.WHITE,at:[-10.35,5.5,z],out}))
    b.put(F.OWN,brick([-11.3,4.72,z+s*.05],[3.9,.1,.1]))
  }
  b.add(kit.grabHandle({w:3.2,r:.016,stand:.08,finish:F.WHITE,at:[front+.012,5.5,1.9],out:AHEAD}))
  // Side lamps in their screens, lifebuoy, name board, fire axe, junction boxes.
  for(const s of [-1,1])b.put(F.BLACK,cube(true,[-10.15,6.85,1.9+2.12*s],[.62,.36,.03],.01),cube(true,[-10.44,6.85,1.9+2.24*s],[.03,.36,.26],.01),cube(true,[-10.15,6.68,1.9+2.24*s],[.62,.025,.26],.006))
  const tones={ring:F.ORANGE,bands:F.WHITE,line:F.ROPE}
  b.add(at(lifebuoy(.36).map(([k,m])=>[tones[k],m]),[-12.85,5.55,s1],RIGHT),at(lifebuoy(.36).map(([k,m])=>[tones[k],m]),[-10.1,5.22,s0],LEFT))
  b.add(at([[F.GREY,cube(true,[0,0,.07],[.34,.46,.14],.02)],[F.GREY,cube(true,[0,0,.145],[.3,.42,.012],.005)],...kit.latch({w:.03,h:.08,at:[.12,.05,.15]})],[back,5.4,2.2],ASTERN))
  b.add(kit.cable({path:[[back-.03,5.65,2.3],[back-.03,6.95,2.3]],r:.014}),kit.cable({path:[[back-.03,5.65,2.14],[back-.03,6.95,2.14]],r:.01}))
  b.add(kit.ladder({h:2.5,w:.4,step:.3,stand:.15,finish:F.WHITE,at:[back,4.7,3.3],out:ASTERN}))
  b.put(F.RUSTY,runs(-10.2,5.72,s1+.002,1.1,.8,4,6),runs(-12.8,6.95,s1+.002,.7,.9,14,4),merge(runs(-1.9,5.66,.0145,3.4,.8,8,10)).turned(1,Math.PI/2).moved(front,0,0))
  return b
}

// --- roof: rails, mast, radar, aerials, lamps ----------------------------------------------

export function roof(fine){
  const b=new Build(fine),y=7.14
  b.put(F.OWN,kit.spin([[.17,y],[.15,y+.3],[.1,9.4],[.075,10.62],[0,10.62]],fine?14:5).moved(-12.6,0,1.9))
  // Scanner on its gearbox, on a bracket ahead of the mast.
  b.put(F.WHITE,cube(fine,[-12.22,9.86,1.9],[.17,.15,1.85],.05),fine?kit.spin([[.2,9.42],[.22,9.46],[.22,9.68],[.12,9.76],[.06,9.8]],18).moved(-12.22,0,1.9):brick([-12.22,9.6,1.9],[.4,.3,.4]))
  b.put(F.OWN,cube(fine,[-12.4,9.38,1.9],[.7,.05,.36],.012),cube(fine,[-12.6,9.98,1.9],[.08,.08,2.3],.02))
  rails(b,[[-9.3,y,-.2],[-13.4,y,-.2],[-13.4,y,4],[-9.3,y,4]],{h:.62,every:1.05,r:.018})
  if(!fine)return b
  b.put(F.BLACK,brick([-12.128,9.86,1.9],[.004,.06,1.6]))
  b.add(kit.ladder({h:2.9,w:.3,step:.3,stand:.17,finish:F.WHITE,at:[-12.72,y+.1,1.9],out:ASTERN}))
  // Stays with turnbuckles.
  for(const [x,z] of [[-13.4,-.1],[-13.4,3.9],[-9.5,3.9],[-9.5,-.1]]){
    const from=[x,y+.04,z],to=[-12.6+(x+12.6)*.06,10.45,1.9+(z-1.9)*.04],p=kit.between(from,to,.07),q=kit.between(from,to,.17)
    b.put(F.STEEL,rod(from,to,.008,5,false),rod(p,q,.02,8))
  }
  // Yard with a horn, two domes, whips and mast lamps.
  b.add(kit.beacon({r:.07,h:.16,at:[-12.6,10.02,.85]}),kit.beacon({r:.05,h:.12,finish:F.CLEAR,at:[-12.6,10.02,2.95]}))
  b.put(F.WHITE,kit.spin([[.2,8.62],[.27,8.68],[.28,8.86],[.2,9.05],[.09,9.13],[0,9.15]],20).moved(-12.05,0,1.9),cube(true,[-12.3,8.6,1.9],[.5,.04,.3],.01))
  b.put(F.WHITE,kit.spin([[.07,7.2],[.07,7.6],[.1,7.62],[.1,7.7],[.06,7.76],[0,7.77]],14).moved(-13.1,0,.2),kit.spin([[.05,7.14],[.05,7.5],[.085,7.52],[.085,7.6],[0,7.66]],14).moved(-13.1,0,.55))
  for(const [x,z,h] of [[-13.25,3.75,3.6],[-13.25,3.35,2.6],[-9.6,-.05,3.1]])b.put(F.BLACK,kit.spin([[.035,y],[.035,y+.18],[.02,y+.2],[.016,y+.7],[.007,y+h],[0,y+h]],8).moved(x,0,z))
  for(const s of [-1,1])b.add(at([[F.BRASS,kit.turn([[.02,-.28],[.03,-.05],[.05,.08],[.1,.16],[.105,.17],[.095,.17],[.04,.06]],16)]],[-9.75,7.42,1.9+s*.16],AHEAD))
  b.put(F.DARK_STEEL,brick([-9.95,7.33,1.9],[.3,.05,.5]),rod([-9.95,7.14,1.9],[-9.95,7.33,1.9],.03,8))
  // Searchlight: yoke and drum. Its light is a part of its own.
  b.add(at([[F.DARK_STEEL,kit.turn([[0,-.26],[.12,-.25],[.2,-.14],[.225,0],[.235,.16],[.25,.18],[.25,.22],[.225,.22]],22)],[F.CHROME,kit.turn([[.226,.2],[.24,.225],[.205,.235],[.2,.21]],22)],
    ...[0,1,2,3].map(i=>[F.DARK_STEEL,kit.turn([[.2+.007*i,-.13+i*.05],[.245,-.125+i*.05],[.245,-.115+i*.05],[.2+.007*i,-.11+i*.05]],18)])],[-9.72,7.46,.6],AHEAD))
  for(const s of [-1,1])b.put(F.OWN,cube(true,[-9.72,7.36,.6+s*.275],[.07,.4,.02],.006),kit.disc(.04,0,.03,10).moved(-9.72,7.46,.6+(s>0?.28:-.31)))
  b.put(F.OWN,cube(true,[-9.72,7.17,.6],[.12,.04,.57],.01),kit.spin([[.13,y],[.13,y+.02],[.06,y+.04]],14).moved(-9.72,0,.6))
  // Hatch, ventilator, a locker for flags, non-slip strips, rust along the edge.
  b.put(F.OWN,cube(true,[-11.4,y+.05,.7],[.72,.09,.72],.02),cube(true,[-11.4,y+.11,.7],[.62,.03,.62],.012))
  b.add(kit.grabHandle({w:.2,at:[-11.12,y+.125,.7],out:UP,roll:Math.PI/2}))
  b.add(kit.toolBox({w:.8,h:.4,d:.4,finish:F.GREY,tread:false,at:[-13.2,y,2.9],out:AHEAD}))
  b.put(F.BLACK,...[0,1,2,3].map(i=>brick([-10.9+i*.34,y+.002,2.9],[.16,.004,1.6])))
  b.put(F.RUSTY,flat(spot(-12.2,-3.4,0,1.1,.7,5),y+.0016),flat(spot(-9.8,-1.3,0,.7,.4,9),y+.0016),flat(spot(-12.6,-1.9,0,.8,.7,19),y+.0014))
  return b
}

// --- the machine gun behind its shield --------------------------------------------------------

export function gun(fine){
  const b=new Build(fine),x=-10.1,y=8.13,z=3.1
  b.put(F.OWN,kit.spin([[.2,7.14],[.2,7.18],[.09,7.24],[.07,7.9],[.1,7.96],[0,7.96]],fine?16:6).moved(x-.2,0,z))
  b.put(F.DARK_STEEL,cube(fine,[x-.2,y,z],[.78,.15,.12],.015),rod([x+.18,y+.02,z],[x+1.42,y+.02,z],.024,fine?12:4))
  const shield=kit.rect(1.04,.86,.12,3)
  b.put(F.OWN,...[-1,1].map(s=>cube(fine,[x+.16,y+.02,z+s*.31],[.022,.86,.42],.008).moved(0,0,0)),cube(fine,[x+.16,y-.26,z],[.022,.3,.2],.006))
  if(!fine)return b
  b.put(F.OWN,kit.border(shield,kit.rect(.98,.8,.1,3),{z0:.012,z1:.03,bevel:.006}).turned(1,Math.PI/2).moved(x+.16,y+.02,z))
  for(const s of [-1,1])for(const t of [-.3,0,.3])b.add(kit.bolt({r:.014,at:[x+.172,y+.02+t,z+s*.42],out:AHEAD}))
  // Cooling jacket with holes, flash hider, cover, feed tray, sights, spade grips.
  b.put(F.DARK_STEEL,rod([x+.18,y+.02,z],[x+.62,y+.02,z],.04,14),kit.place([[0,kit.turn([[.03,0],[.036,.02],[.036,.1],[.026,.12]],12)]],{at:[x+1.36,y+.02,z],out:AHEAD})[0][1])
  for(let i=0;i<6;i++)for(let k=0;k<4;k++){
    const a=k*Math.PI/2+(i%2)*.78
    b.put(F.GAP,kit.place([[0,kit.disc(.011,0,.002,7,0)]],{at:[x+.24+i*.065,y+.02+Math.sin(a)*.04,z+Math.cos(a)*.04],out:[0,Math.sin(a),Math.cos(a)]})[0][1])
  }
  b.put(F.DARK_STEEL,cube(true,[x-.12,y+.09,z],[.4,.05,.11],.015),cube(true,[x-.3,y+.15,z],[.02,.09,.06],.004),brick([x+.6,y+.08,z],[.012,.08,.012]))
  for(const s of [-1,1])b.put(F.BLACK,rod([x-.72,y-.06,z+s*.07],[x-.72,y+.1,z+s*.07],.018,10),brick([x-.65,y+.1,z+s*.05],[.15,.02,.03]),brick([x-.65,y-.05,z+s*.05],[.15,.02,.03]))
  // Can and belt.
  b.put(F.OLIVE,cube(true,[x-.1,y-.13,z+.24],[.34,.24,.17],.015),cube(true,[x-.1,y+.0,z+.24],[.36,.025,.19],.008))
  const belt=kit.curve([[x-.1,y+.02,z+.24],[x-.1,y+.12,z+.17],[x-.1,y+.09,z+.08]],5)
  for(const p of belt)b.put(F.BRASS,rod([p[0]-.075,p[1],p[2]],[p[0]+.05,p[1],p[2]],.0085,6),rod([p[0]+.05,p[1],p[2]],[p[0]+.078,p[1],p[2]],.005,5))
  b.put(F.OWN,cube(true,[x-.2,y-.13,z],[.18,.14,.17],.02),rod([x-.2,y-.1,z-.12],[x-.2,y-.1,z+.12],.022,10))
  // Spent cases on the roof.
  for(let i=0;i<14;i++)b.put(F.BRASS,rod([-.045,0,0],[.045,0,0],.008,6).turned(1,i*2.4).moved(x-.2+.45*Math.sin(i*5.1),7.15,z+.42*Math.cos(i*3.7)))
  return b
}

// --- the engine deck to port of the wheelhouse ----------------------------------------------------

export function engine(fine){
  const b=new Build(fine),y=4.66
  rails(b,[[-9.0,y,-4.25],[-15,y,-4.25],[-15,y,4.25],[-13.5,y,4.25]],{h:.98})
  if(fine)rails(b,[[-9.0,y,4.25],[-9.35,y,4.25]],{h:.98,every:.4})
  // Funnels: lagging in straps, a cut-off tip with a flap, soot.
  for(const z of [-2.7,-1.4]){
    const n=fine?22:8
    b.put(F.OWN,kit.spin([[.36,y],[.36,y+.06],[.31,y+.1],[.31,6.5],[.27,6.56],[.2,6.58]],n).moved(-13.1,0,z))
    b.put(fine?F.RUSTY:F.BLACK,kit.tubeMesh([[-13.1,6.5,z],[-13.1,6.72,z],[-13.22,6.98,z]],.2,{n,caps:!fine}))
    if(!fine)continue
    b.put(F.GAP,kit.place([[0,kit.disc(.192,-.02,0,16,0)]],{at:[-13.215,6.965,z],out:[-.42,.907,0]})[0][1])
    b.add(kit.place([[F.DARK_STEEL,kit.disc(.215,0,.02,18)],[F.DARK_STEEL,brick([-.24,0,.01],[.1,.12,.05])]],{at:[-13.36,7.12,z],out:[-.95,.3,0]}))
    for(const h of [5.0,5.5,6.0,6.4])b.put(F.STEEL,kit.spin([[.312,h],[.322,h+.004],[.322,h+.036],[.312,h+.04]],n).moved(-13.1,0,z),cube(true,[-12.76,h+.02,z],[.06,.05,.05],.01))
    b.put(F.BLACK,sheet(steps(.6,2.6,10),[6.05,6.35,6.49],(a,h)=>[-13.1-Math.sin(a)*.3135,h,z+Math.cos(a)*.3135]))
  }
  b.put(F.OWN,cube(fine,[-10.6,4.93,-2.1],[1.5,.54,2.6],.03))
  // Rafts in their canisters.
  for(const x of [-9.7,-14.4]){
    b.put(F.WHITE,kit.place([[0,kit.turn([[0,-.65],[.2,-.65],[.29,-.58],[.31,-.5],[.31,-.03],[.335,-.02],[.335,.02],[.31,.03],[.31,.5],[.29,.58],[.2,.65],[0,.65]],fine?22:8)]],{at:[x,5.06,-3.7],out:AHEAD})[0][1])
    if(!fine)continue
    for(const s of [-.38,.38])b.put(F.BLACK,kit.place([[0,kit.turn([[.312,-.025],[.318,-.02],[.318,.02],[.312,.025]],22)]],{at:[x+s,5.06,-3.7],out:AHEAD})[0][1]),
      b.put(F.OWN,cube(true,[x+s,4.74,-3.7],[.06,.18,.62],.012),cube(true,[x+s,4.9,-3.42],[.05,.3,.05],.01),cube(true,[x+s,4.9,-3.98],[.05,.3,.05],.01))
    b.put(F.ORANGE,lettering('RAFT 12',.11,{y:-.05}).turned(1,Math.PI).moved(x,5.02,-4.015))
  }
  if(!fine)return b
  // Engine hatch: louvres, lid, clips, handles.
  for(const z of [-2.75,-1.45])b.put(F.OWN,cube(true,[-10.6,5.215,z],[1.36,.05,1.16],.016))
  for(const z of [-2.75,-1.45])b.add(kit.grabHandle({w:.26,at:[-10.6,5.24,z],out:UP}),kit.latch({w:.05,h:.13,at:[-9.85,5.12,z],out:AHEAD}))
  for(const z of [-2.7,-1.5])b.add(kit.louvre({w:.95,h:.32,finish:F.OWN,at:[-9.85,4.9,z],out:AHEAD}))
  b.add(kit.louvre({w:1.1,h:.34,finish:F.OWN,at:[-10.6,4.93,-3.4],out:LEFT}))
  // Mushroom vents, bollards, capstan, rope, cans, a coiled hose.
  for(const [x,z] of [[-11.9,-3.3],[-11.9,-.5]])b.put(F.OWN,kit.spin([[.16,y],[.16,y+.03],[.11,y+.05],[.11,y+.42],[.24,y+.4],[.25,y+.45],[.2,y+.54],[.08,y+.58],[0,y+.585]],18).moved(x,0,z))
  for(const z of [-3.6,3.55])for(const x of [-14.62,-14.2])b.put(F.OWN,kit.spin([[.13,y],[.13,y+.3],[.165,y+.33],[.165,y+.38],[.12,y+.41],[0,y+.41]],16).moved(x,0,z*(x<-14.4?1:1)))
  b.put(F.OWN,kit.spin([[.3,y],[.3,y+.08],[.2,y+.14],[.15,y+.3],[.16,y+.42],[.23,y+.5],[.23,y+.55],[.12,y+.6],[0,y+.6]],20).moved(-14.25,0,1.2))
  for(let i=0;i<8;i++)b.put(F.OWN,brick([0,0,.2],[.03,.26,.05]).turned(1,i*Math.PI/4).moved(-14.25,y+.28,1.2))
  b.put(F.ROPE,coil(.36,5,2,.022).moved(-14.3,y,2.35),coil(.3,4,2,.02).moved(-12.4,y,-.55),kit.tubeMesh(kit.curve([[-14.0,y+.02,2.35],[-13.85,y+.02,1.9],[-13.98,y+.28,1.4],[-14.05,y+.3,1.25]],5),.022,{n:6}))
  for(const [i,z] of [-3.95,-3.72].entries())b.add(kit.jerryCan({h:.47,finish:i?F.OLIVE:F.OLIVE,at:[-12.2-.02*i,y,z],yaw:0}))
  b.add(kit.toolBox({w:1,h:.42,d:.42,finish:F.OWN,at:[-13.32,y,-.35],out:ASTERN}))
  b.put(F.RUSTY,flat(spot(-13.1,2.05,0,1.5,2,5),y+.0016),flat(spot(-14.4,-1.2,0,1,.9,8),y+.0016),flat(spot(-9.5,1.2,0,.6,1.1,17),y+.0016))
  return b
}
