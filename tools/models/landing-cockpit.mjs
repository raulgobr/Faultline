import {merge,sheet,steps} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {Build,brick,cube,lettering,rod} from './landing-kit.mjs'

// What one sees from the seat of the motor boat: dashboard with wheel, gauges
// and throttle, a framed windscreen, upholstery with piping, the ski arch.
const ASTERN=[-1,0,0],UP=[0,1,0]
const at=(parts,p,out,more)=>kit.place(parts,{at:p,out,...more})

// A cushion: puffed panels between seams, piping along the edge. It lies on
// y 0 and is w long (x), h high and d wide (z).
export function cushion(fine,w,h,d,{panels=3,across=false,color=F.CREAM,pipe=F.BLUE}={}){
  const b=new Build(fine)
  if(!fine)return b.put(color,brick([0,h/2,0],[w,h,d]))
  const e=.3,r=t=>Math.sign(t)*Math.abs(t)**e
  b.put(color,sheet(steps(0,kit.TAU,36),steps(-Math.PI/2,Math.PI/2,12),(a,v)=>{
    const c=Math.abs(Math.cos(v))**.34,x=.5*c*r(Math.cos(a)),z=.5*c*r(Math.sin(a)),along=(across?x:z)+.5
    const seam=Math.sin(v)>.3?.016*(1-Math.abs(Math.sin(Math.PI*along*panels))**.35):0
    return [x*w,h/2+h/2*r(Math.sin(v))-seam,z*d]
  },{h:.008,k:.008,flip:true}))
  const loop=steps(0,kit.TAU,32).slice(0,-1).map(a=>[.5*r(Math.cos(a))*w*.992,h*.8,.5*r(Math.sin(a))*d*.992])
  return b.put(pipe,kit.tubeMesh(loop,.0075,{n:5,closed:true}))
}
// A bucket seat on a pedestal: both parts of it in one, faces the bow.
export function seat(fine){
  const b=new Build(fine),y=.76
  if(!fine)return b.put(F.CREAM,brick([-.75,1.17,0],[.6,.22,.6])).put(F.WHITE,brick([-.75,.92,0],[.3,.3,.3])).put(F.CREAM,brick([-1.02,1.38,0],[.13,.46,.6]))
  b.put(F.ALUMINIUM,kit.spin([[.19,y],[.19,y+.012],[.07,y+.03],[.05,y+.06],[.05,y+.3],[.12,y+.32]],20).moved(-.75,0,0))
  b.put(F.CERAMIC,cube(true,[-.76,y+.345,0],[.56,.06,.56],.025))
  b.add(at(cushion(true,.6,.15,.6,{panels:4}).parts,[-.74,y+.37,0],[0,0,1]))
  // Rolled bolsters at the sides, the back with a shell behind it.
  for(const s of [-1,1])b.put(F.BLUE,kit.tubeMesh([[-1.0,y+.5,s*.29],[-.72,y+.51,s*.3],[-.48,y+.47,s*.27]],t=>.045+.012*Math.sin(Math.PI*t),{n:10,caps:'round'}))
  const back=cushion(true,.5,.13,.6,{panels:4}).parts
  b.add(kit.place(kit.place(back,{at:[0,0,0]}).map(([f,m])=>[f,m.turned(2,Math.PI/2+.12)]),{at:[-.95,y+.62,0]}))
  b.put(F.CERAMIC,sheet(steps(-.29,.29,10),steps(0,1,8),(z,t)=>[-1.115-.06*t-.05*Math.cos(z*5)*Math.max(0,Math.sin(Math.PI*t))**.5,y+.34+.56*t,z*(1-.12*t*t)],{flip:true}))
  b.put(F.CHROME,kit.tubeMesh(kit.bend([[-1.13,y+.5,-.22],[-1.24,y+.62,-.22],[-1.24,y+.62,.22],[-1.13,y+.5,.22]],.05,3),.011,{n:8}))
  b.put(F.BLACK,rod([-.52,y+.33,.2],[-.44,y+.33,.26],.009,6),kit.dome(.018,.02,10,3).moved(-.42,y+.33,.27))
  return b
}
export function bench(fine){
  const b=new Build(fine),y=.76
  b.put(F.CERAMIC,cube(fine,[-2.75,y+.15,0],[.68,.3,1.9],.035))
  if(!fine)return b.put(F.CREAM,brick([-2.75,1.17,0],[.7,.22,1.88]),brick([-3.05,1.4,0],[.16,.4,1.88]))
  for(const z of [-.63,0,.63]){
    b.add(at(cushion(true,.7,.15,.615,{panels:3}).parts,[-2.74,y+.31,z],[0,0,1]))
    b.add(cushion(true,.44,.14,.615,{panels:3}).parts.map(([f,m])=>[f,m.turned(2,Math.PI/2+.16).moved(-2.98,y+.64,z)]))
    b.add(at([[F.PLASTIC,kit.border(kit.rect(.5,.2,.03,3),kit.rect(.46,.16,.02,3),{z1:.012,bevel:.004})],[F.CERAMIC,kit.plate(kit.rect(.45,.15,.02,3),{z1:.008,bevel:.003})],[F.CHROME,kit.disc(.022,.006,.018,12)]],[-2.41,y+.15,z],[1,0,0]))
  }
  // Behind it a padded sun deck over the engine well, with cup holders.
  b.put(F.CERAMIC,cube(true,[-3.55,1.02,0],[.74,.34,1.72],.05))
  b.add(at(cushion(true,.66,.09,.78,{panels:3,across:true}).parts,[-3.55,1.185,-.41],[0,0,1]),at(cushion(true,.66,.09,.78,{panels:3,across:true}).parts,[-3.55,1.185,.41],[0,0,1]))
  for(const s of [-1,1])b.add(at([[F.CHROME,kit.turn([[.05,0],[.05,.006],[.04,.008],[.038,-.03]],18)],[F.GAP,kit.disc(.039,-.04,-.03,14,0)]],[-3.0,1.42,s*.94],UP))
  return b
}

// --- the dashboard ------------------------------------------------------------------------

function gauge(r=.052,angle=2){
  const parts=[[F.GLOSS_BLACK,kit.disc(r*.9,0,.004,20,0)],[F.CHROME,kit.turn([[r,0],[r*1.04,.008],[r*.98,.016],[r*.88,.014],[r*.86,.004]],24)]]
  for(let i=0;i<11;i++){const a=-2.3+4.6*i/10;parts.push([i>8?F.RED:F.WHITE,brick([0,r*.72,.0045],[i%5?.0016:.003,r*.16,.001]).turned(2,a)])}
  parts.push([F.ORANGE,brick([0,r*.3,.007],[.003,r*.72,.0016]).turned(2,angle)],[F.BLACK,kit.disc(r*.13,.004,.011,10)])
  return parts
}
function wheel(r=.19){
  const parts=[[F.LEATHER,kit.tubeMesh(kit.arc(r,0,kit.TAU,32).slice(0,-1),.0155,{n:9,closed:true})],[F.CHROME,kit.turn([[.045,-.05],[.05,-.01],[.044,.014],[.02,.022],[0,.022]],18)],[F.DARK_STEEL,rod([0,0,-.2],[0,0,-.04],.03,12)]]
  for(let i=0;i<3;i++)parts.push(...kit.place([[F.ALUMINIUM,kit.plate([[-.02,.03],[.02,.03],[.012,r-.008],[-.012,r-.008]],{z0:-.004,z1:.005,bevel:.002,back:true})],[F.GAP,kit.plate(kit.circle(.006,8,0,r*.55),{z0:.004,z1:.0056})]],{roll:i*kit.TAU/3+Math.PI}))
  parts.push([F.BLUE,kit.disc(.022,.02,.024,14)])
  return parts
}
export function helm(fine){
  const b=new Build(fine),x=.1
  if(!fine)return b.put(F.OWN,brick([.42,1.1,0],[.8,.5,1.9])).put(F.BLACK,brick([.5,1.37,0],[.7,.06,1.86]))
  // White moulding with a brow of black vinyl over a dash of varnished wood.
  const half=.96,profile=[[.72,.76],[.2,.76],[.2,1.02],[.1,1.08],[.14,1.34],[.1,1.375],[.12,1.405],[.3,1.425],[.86,1.34]]
  const part=(from,to,finish,n=1)=>b.put(finish,sheet(steps(-half,half,n),steps(from,to,to-from),(z,t)=>{const i=Math.max(0,Math.min(profile.length-2,Math.floor(t))),k=t-i,p=profile[i],q=profile[i+1];return [p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k,z]},{h:.001,k:.001}))
  part(1,3,F.CERAMIC);part(3,4,F.WOOD);part(4,8,F.LEATHER,6)
  for(const s of [-1,1])b.put(F.CERAMIC,kit.plate(profile.map(p=>p.slice()),{z0:0,z1:.012,back:true}).moved(0,0,s*half-.006))
  const dash=[-.99,.152,0],on=(z,v)=>[.1+.04*v,1.08+.26*v,z]
  const set=(parts,z,v,more)=>b.add(at(parts,on(z,v),dash,more))
  // Five gauges, a plotter, switches with lamps, starter, radio, glove box.
  for(const [z,v,r,a] of [[.36,.62,.062,1.4],[.6,.62,.062,-.6],[.2,.72,.036,.8],[.2,.34,.036,-1.2],[.76,.72,.036,.4],[.76,.34,.036,1.7]])set(gauge(r,a),z,v)
  set([[F.GLOSS_BLACK,kit.plate(kit.rect(.3,.2,.02,3),{z1:.02,bevel:.006})],[F.SCREEN,kit.plate(kit.rect(.25,.155,.004),{z0:.02,z1:.0212})],[F.GREEN,kit.plate([[-.12,-.07],[-.02,-.075],[-.05,.02],[-.12,.05]],{z0:.021,z1:.0216})],[F.CREAM,merge(...[0,1,2,3].map(i=>brick([-.05+i*.045,-.055+i*.03,.022],[.03,.004,.0008])))]],-.06,.55)
  set([[F.PLASTIC,kit.plate(kit.rect(.3,.075,.012,3),{z1:.006,bevel:.002})],...[0,1,2,3,4,5].flatMap(i=>[[F.GLOSS_BLACK,cube(true,[-.125+i*.05,0,.012],[.028,.045,.014],.004)],[i%2?F.AMBER_LENS:F.SCREEN,brick([-.125+i*.05,.03,.0065],[.008,.006,.002])]])],-.06,.1)
  set([[F.PLASTIC,kit.border(kit.rect(.44,.19,.025,3),kit.rect(.4,.15,.015,3),{z1:.008,bevel:.003})],[F.WOOD,kit.plate(kit.rect(.395,.145,.015,3),{z1:.007,bevel:.003})],[F.CHROME,cube(true,[0,.045,.014],[.07,.022,.014],.005)]],-.58,.5)
  set([[F.CHROME,kit.disc(.016,0,.008,14)],[F.STEEL,brick([0,0,.02],[.004,.02,.03])],[F.RUBBER,rod([0,-.01,.03],[.012,-.09,.03],.004,5)],[F.RED,brick([.013,-.1,.03],[.022,.04,.012])]],.9,.55)
  // Wheel, throttles on their pod, passenger's rail, footrest, compass.
  b.add(at(wheel(),[-.04,1.27,.48],[-.93,.36,0]))
  b.add(at([[F.PLASTIC,cube(true,[0,0,.03],[.09,.16,.07],.02)],...[-1,1].flatMap(s=>[[F.CHROME,kit.tubeMesh(kit.bend([[s*.05,0,.03],[s*.055,.0,.1],[s*.02,.05,.17]],.03,3),.008,{n:8})],[F.BLACK,kit.dome(.018,.03,12,4).moved(s*.02,.05,.165)]])],on(.93-.75,.0),[-.75,.66,0]))
  b.add(kit.grabHandle({w:.42,r:.011,stand:.06,finish:F.CHROME,at:on(-.58,1.02),out:dash}))
  b.add(at([[F.GLOSS_BLACK,kit.spin([[.07,0],[.066,.03],[.05,.045]],18)],[F.CLEAR,kit.spin([[.05,.045],[.046,.07],[.03,.09],[0,.098]],18)],[F.WHITE,kit.spin([[0,.03],[.04,.055],[.044,.062],[0,.062]],16)]],[.42,1.41,.48],[0,0,1]))
  b.put(F.WOOD,...[0,1,2,3].map(i=>brick([-.02+i*.055,.83+i*.0,.48],[.045,.02,.6])))
  b.add(kit.louvre({w:.4,h:.22,blades:6,d:.02,frame:.022,finish:F.WHITE,at:[.198,.9,-.5],out:ASTERN}))
  return b
}

// --- windscreen ---------------------------------------------------------------------------------

// In the frame of its part: leaning back, .62 along its slope, 1.86 wide.
export function screen(fine){
  const b=new Build(fine),h=.62,w=1.86,bow=z=>-.16*(z/.93)**2+.05
  if(!fine)return b.put(F.WINDOW,sheet(steps(-w/2,w/2,4),steps(-h/2,h/2,1),(z,y)=>[bow(z),y,z],{flip:true}),sheet(steps(-w/2,w/2,4),steps(-h/2,h/2,1),(z,y)=>[bow(z)-.01,y,z]))
  const line=(y,out=0)=>steps(-w/2,w/2,18).map(z=>[bow(z)+out,y,z])
  b.put(F.CLEAR,sheet(steps(-w/2,w/2,18),steps(-h/2,h/2,3),(z,y)=>[bow(z)+.003,y,z],{flip:true}),sheet(steps(-w/2,w/2,18),steps(-h/2,h/2,3),(z,y)=>[bow(z)-.003,y,z]))
  b.put(F.CHROME,kit.tubeMesh(line(h/2),.013,{n:8}),kit.tubeMesh(line(-h/2,.004),.018,{n:8}))
  for(const z of [-w/2,-.32,.32,w/2])b.put(F.CHROME,rod([bow(z),-h/2,z],[bow(z),h/2,z],Math.abs(z)>.5?.014:.011,8))
  b.put(F.RUBBER,kit.tubeMesh(line(-h/2+.022,.004),.008,{n:6}))
  // Side wings run back along the coaming; wipers on the outside.
  for(const s of [-1,1]){
    const [x,z]=[bow(w/2),s*w/2]
    b.put(F.CLEAR,kit.plate([[0,-h/2],[-.5,-h/2+.02],[-.36,h*.18],[0,h/2]],{z0:-.003,z1:.003,back:true}).moved(x,0,z))
    b.put(F.CHROME,kit.tubeMesh([[x,h/2,z],[x-.36,h*.18,z],[x-.5,-h/2+.02,z]],.011,{n:8}))
    b.add(kit.wiper({l:.42,arm:.36,at:[bow(s*.45)+.02,-h/2+.02,s*.62],out:[1,0,0],roll:s>0?.35:Math.PI-.35}))
  }
  return b
}

// --- the arch behind the seats ---------------------------------------------------------------------

export function arch(fine){
  const b=new Build(fine),n=fine?12:4
  const hoop=dx=>kit.bend([[-2.3+dx,.93,-1.06],[-2.16+dx*.7,1.95,-.98],[-2.1+dx*.6,2.15,-.8],[-2.1+dx*.6,2.15,.8],[-2.16+dx*.7,1.95,.98],[-2.3+dx,.93,1.06]],.18,fine?4:1)
  b.put(fine?F.CHROME:F.STEEL,kit.tubeMesh(hoop(0),.03,{n}))
  if(!fine)return b
  b.put(F.CHROME,kit.tubeMesh(hoop(-.34),.024,{n}))
  for(const s of [-1,1]){
    for(const y of [1.25,1.6,1.95])b.put(F.CHROME,rod([-2.26+(y-.93)*.1,y,s*(1.06-.07*(y-.93))],[-2.55+(y-.93)*.13,y,s*(1.06-.07*(y-.93))],.014,8))
    for(const x of [-2.3,-2.64])b.put(F.CHROME,kit.spin([[.075,.9],[.075,.915],[.04,.935]],16).moved(x,0,s*1.06))
    b.add(kit.workLamp({w:.12,h:.07,d:.04,cells:[4,2],at:[-2.05,2.09,s*.55],out:[1,-.12,0]}))
    // Speakers in pods, rod holders with rods in them.
    b.add(at([[F.GLOSS_BLACK,kit.turn([[0,-.13],[.06,-.12],[.09,-.06],[.095,.04],[.09,.06]],20)],[F.CHROME,kit.turn([[.092,.055],[.096,.064],[.084,.07]],20)],[F.PLASTIC,kit.turn([[.084,.062],[.03,.045],[.018,.06],[0,.062]],18)]],[-2.13,2.0,s*.36],[1,-.2,0]))
    b.put(F.CHROME,rod([-2.52,1.95,s*.62],[-2.62,2.25,s*.62],.024,10))
  }
  // Canvas top rolled up behind it, tow pylon, all-round lamp, aerial.
  b.put(F.BLUE,kit.tubeMesh(steps(-.86,.86,20).map(z=>[-2.32,2.19+.006*Math.sin(z*21),z]),t=>.075+.006*Math.sin(t*40),{n:12,caps:'round'}))
  for(const z of [-.6,-.2,.2,.6])b.put(F.BLACK,kit.tubeMesh(kit.arc(.083,0,kit.TAU,14).slice(0,-1).map(([p,q])=>[-2.32+p,2.19+q,z]),.009,{n:4,closed:true}))
  b.put(F.CHROME,kit.spin([[.05,2.17],[.045,2.24],[.02,2.27],[.02,2.62],[.034,2.63]],14).moved(-2.05,0,0))
  b.put(F.LAMP,kit.spin([[.03,2.63],[.032,2.69],[0,2.7]],12).moved(-2.05,0,0))
  b.put(F.WHITE,kit.spin([[.03,2.15],[.03,2.24],[.012,2.27],[.006,3.5],[0,3.5]],8).moved(-2.3,0,-.78),kit.spin([[.09,2.17],[.1,2.2],[.09,2.25],[.04,2.28],[0,2.285]],18).moved(-2.05,0,.32))
  return b
}
