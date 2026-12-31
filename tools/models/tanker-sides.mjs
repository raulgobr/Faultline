import {FINISH as F} from '../../src/game/finishes.js'
import {steps,block} from '../../src/game/automotive-mesh.js'
import {Model,cube,tube,can,bolt,spin,plate,run,beam,coil} from './tanker-bits.mjs'
import {write,decal,box,wall} from './tanker-letters.mjs'

// What hangs beside and below the barrel: the alloy edges, the tubes for the
// delivery hoses, extinguishers, and the cabinet with couplings and hose reel.
const TAU=Math.PI*2,EDGE={x:1.15,y:1.46,from:-2.09,to:4.61}
const LONG=EDGE.to-EDGE.from,MID=(EDGE.from+EDGE.to)/2
const RAIL=[[-.075,-.055,-1,0],[-.075,.044,-.8,.6],[-.067,.055,-.2,1],[-.04,.055,0,1],[-.034,.05,0,1],[.034,.05,0,1],[.04,.055,0,1],[.067,.055,.2,1],[.075,.044,.8,.6],[.075,-.055,1,0]]
const face=s=>s>0?'x':'X'
// The baked light sits in the corners of the triangles. A long piece whose only
// corners lie under a lid or in a joint would be dark all along, so these have
// some in the open as well.

function edge(m,s){
  const {x,y,from,to}=EDGE
  const along=[from,from+.05,...steps(from+.4,to-.4,8),to-.05,to].map(z=>[s*x,y,z])
  m.put(F.ALUMINIUM,run(along,RAIL,[s,0,0]),cube([s*1.02,1.512,MID],[.27,.014,LONG-.05]))
  const n=24,k=(LONG-.1)/n
  for(let i=0;i<n;i++)m.put(i%2?F.WHITE:F.RED,cube([s*1.2015,y,from+.05+(i+.5)*k],[.003,.056,k-.004],'yYzZ'+(s>0?'X':'x')))
  for(let i=0;i<20;i++){
    const z=from+.18+i*(LONG-.36)/19
    m.put(F.STEEL,bolt([s*1.1,1.519,z],'y',.011,.008))
    if(i%3===1)for(const q of [-.055,.055])m.put(F.STEEL,can([s*1.204,y+q,z],face(s),.0085,.004,8))
  }
  for(const z of [from,to])m.put(F.PLASTIC,block([s*(x+.0),y,z],[.12,.158,.022],.006))
  // Outriggers from the frame carry the edge and the tube below it.
  for(const z of [-1.44,-.3,2.12,3.24,4.34]){
    m.put(F.DARK_STEEL,(s>0?q=>q:q=>q.mirrored())(plate([[.5,1.02],[.62,1.0],[1.13,1.39],[1.13,1.5],[.5,1.5]],.012,{back:true}).moved(0,0,z)))
    m.put(F.DARK_STEEL,cube([s*.8,1.012+.195,z+.006],[.06,.05,.04]))
  }
}
function hoses(m,s){
  const x=s*1.055,y=1.27,r=.096,a=-1.36,b=4.32,at=z=>[x,y,z]
  const straps=[-1.0,.2,1.4,2.6,3.8]
  m.put(F.WHITE,spin([a,a+.06,...straps.flatMap(z=>z<3?[z-.08,z+.08,z+.5]:[z-.08,z+.08]),b-.06,b].map(z=>[r,z]),22,'z',at(0)))
  for(const z of straps){
    m.put(F.DARK_STEEL,spin([[r+.002,-.02],[r+.008,-.016],[r+.008,.016],[r+.002,.02]],22,'z',at(z)))
    m.put(F.DARK_STEEL,cube([x,y+.108,z],[.05,.03,.036]),bolt([x+s*.035,y+.1,z],'y',.009,.018))
  }
  // Hinged lids at both ends, the rear one with a catch and a lock.
  for(const [z,w,axis] of [[b,1,'z'],[a,-1,'Z']]){
    m.put(F.RED,spin([[r+.004,-.03],[r+.012,-.03],[r+.012,.008],[r+.002,.018],[.03,.024],[0,.024]],22,axis,at(z)))
    m.put(F.STEEL,cube([x,y+r+.012,z-w*.01],[.06,.02,.05]),can([x-.035,y+r+.022,z-w*.0],'x',.0075,.07,8,{foot:true}))
    m.put(F.STEEL,cube([x,y-r-.004,z+w*.012],[.03,.05,.016]),cube([x,y-.02,z+w*.03],[.09,.016,.012]))
  }
  m.put(F.BRASS,block([x,y-r-.036,b+.03],[.034,.03,.016],.004));m.put(F.CHROME,tube([[x-.01,y-r-.024,b+.03],[x-.01,y-r-.004,b+.03],[x+.01,y-r-.004,b+.03],[x+.01,y-r-.024,b+.03]],.003,{n:5,bend:.008}))
  m.put(F.BLACK,decal(write('HOSE 4 IN',.045,{weight:1.2}),wall(face(s),[s*(1.055+r-.002),y,3.2],.0025)))
}
function extinguisher(m,s){
  const x=s*1.07,y=1.12,z=-1.78
  m.put(F.RED,block([x,y,z],[.23,.25,.6],.03),block([x+s*.118,y,z],[.02,.215,.565],.009))
  m.put(F.GAP,cube([x+s*.1085,y,z],[.004,.228,.578],face(-s)))
  m.put(F.WHITE,decal([...write('FIRE',.075,{weight:1.35}),box(.44,.008,0,.075),box(.44,.008,0,-.075)],wall(face(s),[x+s*.128,y,z],.001)))
  for(const q of [-.2,.2])m.put(F.STEEL,block([x+s*.132,y+.1,z+q],[.012,.045,.04],.004),can([x+s*.128,y-.112,z+q-.04],'z',.008,.08,8,{foot:true}))
  m.put(F.DARK_STEEL,cube([s*.9,y+.03,z-.15],[.22,.04,.05]),cube([s*.9,y+.03,z+.15],[.22,.04,.05]))
}

// ---- The coupling cabinet on the left ---------------------------------------
const CAB={z0:-.12,z1:2.02,x:-1.16,back:-.6,y0:.42,y1:1.13,wall:1.27}
const PRODUCTS=[['1',F.GREEN],['2',F.YELLOW],['3',F.RED],['4',F.BLUE],['5',F.WHITE]]
function outlet(m,z,name,color){
  const x=-.95,y=.685,at=q=>[q,y,z],turn=(profile,finish,q=x,n=20)=>m.put(finish,spin(profile,n,'X',at(q)))
  // Down from the tank, round a bend, through the valve to the coupling.
  m.put(F.STEEL,tube([[-.7,1.13,z],[-.7,y,z],[x+.06,y,z]],.049,{n:12,bend:.09,steps:4,caps:false}))
  for(const q of [-.755,-.835])turn([[.05,-.008],[.08,-.008],[.08,.008],[.05,.008]],F.STEEL,q)
  turn([[.066,0],[.066,.064]],F.RED,-.763)
  for(let i=0;i<6;i++){const t=(i+.5)/6*TAU;m.put(F.DARK_STEEL,can([-.744,y+.068*Math.cos(t),z+.068*Math.sin(t)],'X',.0065,.105,6))}
  m.put(F.DARK_STEEL,can([-.8,y+.06,z],'y',.012,.08,8));m.put(color,run([[-.8,y+.145,z],[-.93,y+.17,z]],beam(.026,.01)),run([[-.93,y+.17,z],[-1.03,y+.165,z]],beam(.034,.014)))
  // The coupling: body, sealing ring, dust cap and its two cam levers.
  turn([[.05,-.09],[.056,-.02],[.082,-.01],[.082,.02],[.07,.028],[.07,.062]],F.ALUMINIUM)
  turn([[.0715,.03],[.079,.033],[.079,.05],[.0715,.053]],color)
  turn([[.066,.06],[.0765,.064],[.0765,.1],[.068,.112],[.03,.118],[0,.118]],F.PLASTIC)
  turn([[.052,.1145],[.044,.1185],[.04,.1175]],F.STEEL)
  for(const s of [-1,1]){
    m.put(F.BRASS,run([[x-.03,y+.01,z+s*.083],[x-.075,y-.008,z+s*.094],[x-.068,y-.075,z+s*.096]],beam(.02,.009),[0,0,s]))
    m.put(F.STEEL,can([x-.03,y+.01,z+s*.079],s>0?'z':'Z',.009,.02,8),tube(steps(0,TAU,8).slice(0,-1).map(t=>[x-.068,y-.09+.013*Math.cos(t),z+s*.1+.013*Math.sin(t)]),.0028,{n:4,closed:true}))
  }
  // A bead chain keeps the cap; the number stands on a plate above.
  for(let i=0;i<9;i++){const t=i/8;m.put(F.CHROME,cube([x-.1+.02*t,y-.07-.12*Math.sin(t*Math.PI)*.6-.02*t,z+.02+.07*t],[.007,.01,.007]))}
  m.put(F.WHITE,cube([-1.147,.975,z],[.006,.07,.12],'x'));m.put(F.BLACK,decal(write(name,.05,{weight:1.4}),wall('X',[-1.15,.975,z-.034],.001)))
  m.put(color,cube([-1.1512,.975,z+.03],[.003,.05,.042],'x'))
}
function reel(m){
  const at=[-.9,.775,1.62],n=30
  for(const q of [-.2,.2]){
    m.put(F.RED,spin([[.052,-.005],[.27,-.005],[.284,-.012],[.29,0],[.284,.012],[.27,.005],[.052,.005]],n,'z',[at[0],at[1],at[2]+q]))
    for(let i=0;i<6;i++){const t=i/6*TAU;m.put(F.RED,run([[at[0]+.06*Math.cos(t),at[1]+.06*Math.sin(t),at[2]+q*1.03],[at[0]+.268*Math.cos(t),at[1]+.268*Math.sin(t),at[2]+q*1.03]],beam(.028,.006),[0,0,Math.sign(q)]))}
  }
  for(const r of [.23,.185])m.put(F.RUBBER,coil(at,'z',r,.35,10,.0185,{n:6,around:18}))
  m.put(F.DARK_STEEL,spin([[.16,-.19],[.16,.19]],20,'z',at),can([at[0],at[1],at[2]-.25],'z',.03,.5,12))
  for(const q of [-.235,.235])m.put(F.STEEL,cube([at[0],.6,at[2]+q],[.09,.36,.012]),spin([[.03,-.02],[.055,-.02],[.055,.02],[.03,.02]],14,'z',[at[0],at[1],at[2]+q]))
  // Hose end and nozzle in its holster.
  m.put(F.RUBBER,tube([[-1.12,.82,1.5],[-1.165,.66,1.44],[-1.16,.53,1.36],[-1.14,.62,1.285]],.0185,{n:8,bend:.09}))
  m.put(F.BLACK,block([-1.13,.71,1.275],[.045,.12,.06],.014));m.put(F.CHROME,tube([[-1.13,.76,1.275],[-1.13,.85,1.27],[-1.1,.93,1.25]],.013,{n:8,bend:.05}))
  m.put(F.BLACK,tube([[-1.145,.67,1.3],[-1.175,.7,1.32],[-1.17,.78,1.29]],.007,{n:6,bend:.02}))
}
function cabinet(m){
  const {z0,z1,x,back,y0,y1,wall:w}=CAB,mid=(z0+z1)/2,long=z1-z0,deep=back-x,cx=(x+back)/2
  // White inside and out, so that the couplings stand out in the shade.
  m.put(F.WHITE,cube([cx,y0,mid],[deep,.02,long]),cube([cx,y1,mid],[deep,.02,long]),cube([back,.775,mid],[.016,.71,long],'X'))
  const sheet=(axis,wide,p)=>m.put(F.WHITE,decal([box(wide,.71)],wall(axis,p,0),.12))
  sheet('X',long,[back-.008,.775,mid])
  for(const z of [z0,w,z1]){
    m.put(F.WHITE,cube([cx,.775,z],[deep,.71,.02],'zZ'))
    sheet('z',deep,[cx,.775,z+.01]);sheet('Z',deep,[cx,.775,z-.01])
  }
  // Rolled edges all round the opening, on small countersunk screws.
  m.put(F.ALUMINIUM,...[[y0,.03],[y1,.03]].map(([y])=>run([[x,y,z0-.012],[x,y,z1+.012]],beam(.044,.014),[-1,0,0])),
    ...[z0,w,z1].map(z=>run([[x,y0,z],[x,y1,z]],beam(.036,.014),[-1,0,0])))
  for(let i=0;i<14;i++)for(const y of [y0,y1])m.put(F.DARK_STEEL,can([x-.014,y,z0+.06+i*(long-.12)/13],'X',.006,.0025,7))
  // The shutter is rolled up under the roof, its last laths still show.
  m.put(F.ALUMINIUM,spin([[.05,0],[.05,long-.05]],14,'z',[x+.07,y1-.065,z0+.025]))
  for(const [a,b] of [[z0,w],[w,z1]]){
    for(let i=0;i<3;i++)m.put(F.ALUMINIUM,block([x+.016,y1-.035-i*.031,(a+b)/2],[.012,.029,b-a-.045],.005))
    m.put(F.BLACK,run([[x+.016,y1-.125,a+.03],[x+.016,y1-.125,b-.03]],beam(.02,.012),[-1,0,0]));m.put(F.CHROME,tube([[x+.0,y1-.12,(a+b)/2-.07],[x-.022,y1-.13,(a+b)/2-.06],[x-.022,y1-.13,(a+b)/2+.06],[x+.0,y1-.12,(a+b)/2+.07]],.006,{n:6,bend:.02}))
    m.put(F.LAMP,cube([x+.2,y1-.014,(a+b)/2],[.03,.006,b-a-.3],'y'));m.put(F.ALUMINIUM,cube([x+.2,y1-.01,(a+b)/2],[.05,.006,b-a-.26]))
  }
  // Drip tray with a grid, and black and yellow foil along the sill.
  m.put(F.GAP,cube([cx,y0+.014,mid],[deep-.05,.004,long-.06]))
  for(let i=0;i<34;i++)m.put(F.GALVANISED,cube([cx,y0+.028,z0+.06+i*(long-.12)/33],[deep-.06,.016,.006],'Y'))
  m.put(F.YELLOW,cube([x-.0155,y0,mid],[.003,.026,long],'x'))
  for(let i=0;i<28;i++)m.put(F.BLACK,decal([[[-.02,-.013],[.018,-.013],[.036,.013],[-.002,.013]]],wall('X',[x-.0165,y0,z0+.04+i*(long-.08)/27],.001)))
  PRODUCTS.forEach(([name,color],i)=>outlet(m,.03+i*.255,name,color))
  reel(m);panel(m)
}
// Gauges, buttons and the big red one that shuts every foot valve.
function panel(m){
  const {x,w=1.27}=CAB,z=w-.055
  m.put(F.BLACK,block([x+.03,.9,1.45],[.05,.13,.2],.012));m.put(F.SCREEN,cube([x+.003,.92,1.45],[.004,.05,.15],'x'))
  m.put(F.WHITE,decal(write('0418.6',.032,{weight:1.1}),wall('X',[x+.001,.92,1.45],.001)))
  for(let i=0;i<4;i++)m.put([F.GREEN,F.WHITE,F.WHITE,F.RED][i],can([x+.005,.865,1.39+i*.04],'X',.011,.006,10))
  m.put(F.YELLOW,block([x-.012,.86,-.12],[.02,.12,.09],.006));m.put(F.RED,spin([[.014,0],[.014,.02],[.034,.024],[.034,.036],[.024,.046],[0,.048]],16,'X',[x-.02,.86,-.12]))
  for(let i=0;i<3;i++){
    const p=[x+.1,1.02,.16+i*.255]
    m.put(F.CHROME,spin([[.03,-.014],[.037,-.012],[.037,.008],[.031,.01]],18,'X',p));m.put(F.WHITE,can([p[0]+.0,p[1],p[2]],'X',.031,.004,18))
    m.put(F.RED,decal([box(.004,.024,0,.008).map(([a,b])=>[a+b*(.6-i*.5),b])],wall('X',[p[0]-.004,p[1],p[2]],.001)))
    m.put(F.STEEL,tube([[p[0]+.014,p[1],p[2]],[p[0]+.1,p[1],p[2]],[p[0]+.1,1.12,p[2]]],.006,{n:5,bend:.03}))
  }
  // Earth cable on its little drum: it comes first, before any hose.
  const at=[x+.07,.52,1.98]
  m.put(F.BLACK,spin([[.0,-.03],[.045,-.03],[.045,-.022],[.028,-.022],[.028,.022],[.045,.022],[.045,.03],[0,.03]],14,'z',[at[0],at[1],at[2]-.05]))
  m.put(F.YELLOW,coil([at[0],at[1],at[2]-.05],'z',.034,.036,6,.004,{n:5,around:10}));m.put(F.GREEN,tube([[at[0]-.034,at[1],at[2]-.05],[x-.01,.46,1.9],[x-.004,.5,1.8]],.004,{n:5,bend:.05}))
}

export function sides(){
  const m=new Model()
  for(const s of [-1,1]){edge(m,s);hoses(m,s);extinguisher(m,s)}
  cabinet(m)
  return m
}
