import {F,TAU,beam,bolt,box,face,hose,model,rod,slab,steps,turnedX,turnedZ} from './cargo-kit.mjs'
import {fit,flash,ladder,spot} from './cargo-bits.mjs'

// What stands outside between the lanes: walls against the noise of the engine tests,
// the stand itself, the truck that takes the ice off wings, a steel hull on which the
// fire brigade practises, a trailer. On y=0.
const {PI,sin,cos}=Math,SIDES=[1,-1]
const wheels=(m,x,z,r,w,fine,finish=F.GREY)=>{
  m.put(F.TYRE,turnedX([[-w/2,r*.6],[-w/2,r*.9],[-w*.36,r],[w*.36,r],[w/2,r*.9],[w/2,r*.6]],fine?28:12).moved(x,r,z)).put(finish,turnedX([[-w*.42,0],[-w*.42,r*.6],[w*.42,r*.6],[w*.42,0]],fine?18:8).moved(x,r,z))
  if(fine)for(let i=0;i<8;i++)for(const s of SIDES)m.put(F.STEEL,bolt([x+s*w*.42,r+cos(TAU*i/8)*r*.36,z+sin(TAU*i/8)*r*.36],[s,0,0],r*.05,r*.06))
}

// ---- ten metres of wall, the side that swallows the noise towards +Z ----
function sound(fine){
  const m=model(),X=5,H=11.6,rows=fine?9:4,h=H/rows
  for(let i=0;i<rows;i++){
    const y=.3+i*h*.985
    m.put(F.TINT,box(-X+.02,X-.02,y,y+h*.94,-.12,.12)).put(F.DARK_STEEL,box(-X+.3,X-.3,y+h*.08,y+h*.86,.12,.135))
    if(!fine)continue
    for(let k=0;k<33;k++)m.put(F.GALVANISED,box(-X+.35+k*.285,-X+.42+k*.285,y+h*.08,y+h*.86,.135,.15))
  }
  m.put(F.CONCRETE,box(-X,X,0,.4,-.35,.35)).put(F.GALVANISED,box(-X,X,H-.02,H+.1,-.3,.3),face([[-X,H+.1,-.3],[X,H+.1,-.3],[X,H+.4,.7],[-X,H+.4,.7]],[0,.9,-.4]),face([[-X,H+.08,-.3],[X,H+.08,-.3],[X,H+.38,.7],[-X,H+.38,.7]],[0,-.9,.4]))
  // Lattice posts behind it, with a strut.
  for(const x of [-X+.4,0,X-.4]){
    for(const z of [-.24,-.94])m.put(F.DARK_STEEL,box(x-.1,x+.1,0,z<-.5?9.4:H,z-.07,z+.07))
    for(let i=0;i<(fine?9:5);i++){const s=9.2/(fine?9:5);m.put(F.DARK_STEEL,beam([x,i*s,-.24],[x,(i+.5)*s,-.94],.07,.07,false),beam([x,(i+.5)*s,-.94],[x,(i+1)*s,-.24],.07,.07,false))}
    m.put(F.CONCRETE,box(x-.45,x+.45,0,.3,-1.3,.2))
  }
  if(fine){m.put(F.YELLOW,box(-1.2,1.2,3,4.2,.16,.18)).put(F.BLACK,box(-1.1,1.1,3.08,4.12,.18,.183)).put(F.YELLOW,box(-1,1,3.5,3.7,.183,.186));fit(m,[2.4,.3,-.2],[0,0,-1],ladder(10.6));fit(m,[-3,H-.4,.16],[0,0,1],spot(.5,.4))}
  return m
}

// ---- the frame that holds an engine while it runs, the engine looks to -Z ----
function rig(fine){
  const m=model(),n=fine?36:16
  m.put(F.CONCRETE,box(-2.4,2.4,0,.5,-3.8,3.2))
  for(const s of SIDES)m.put(F.TINT,beam([s*2,.5,-1.2],[s*.7,5,-.6],.32,.36),beam([s*2,.5,2.6],[s*.7,5,1.6],.32,.36),beam([s*2,.6,-1.2],[s*2,.6,2.6],.26,.26),beam([s*1.35,2.8,-.9],[s*1.35,2.8,2.1],.2,.2))
  m.put(F.TINT,slab(-.9,.9,4.7,5.15,-1.3,2.2,.04)).put(F.DARK_STEEL,slab(-.25,.25,3.9,4.75,-.9,1.4,.03))
  const Y=2.6,e=model()
  e.put(F.WHITE,turnedZ([[-3.5,1.22],[-3.62,1.32],[-3.5,1.42],[-2.6,1.6],[-1.2,1.58],[0,1.34]],n)).put(F.CHROME,turnedZ([[-3.3,1.22],[-3.62,1.32],[-3.56,1.42],[-3.3,1.49]],n)).put(F.DARK_STEEL,turnedZ([[0,1.3],[-1.2,1.36],[-3.5,1.22]],n),turnedZ([[-.4,.8],[1.2,.62],[1.7,.5]],n),turnedZ([[1.7,.46],[.6,.5]],n),turnedZ([[.6,0],[.6,.5]],n))
  e.put(F.BLACK,turnedZ([[-2.35,1.33],[-2.35,0]],n)).put(F.GREY,turnedZ([[-3.05,0],[-2.8,.2],[-2.4,.42]],n)).put(F.STEEL,turnedZ([[1.1,.34],[1.8,.24],[2.3,0]],n))
  const blades=fine?20:10
  for(let i=0;i<blades;i++){const a=TAU*i/blades,p=[[cos(a)*.4,sin(a)*.4,-2.6],[cos(a+.13)*.4,sin(a+.13)*.4,-2.42],[cos(a+.24)*1.28,sin(a+.24)*1.28,-2.5],[cos(a+.02)*1.28,sin(a+.02)*1.28,-2.74]];e.put(F.STEEL,face(p),face([...p].reverse()))}
  m.add(e.moved(0,Y,0))
  if(!fine)return m
  for(let i=0;i<5;i++)m.put(i%2?F.RED:F.BLACK,hose([[.9-i*.12,4.7,1.2],[1.1-i*.1,4,1.8],[1.4,2.2,2.4-i*.1],[1.6,.7,2.8],[2.2,.55,3.1+i*.02]],.035,7))
  m.put(F.GREY,slab(-2.3,-1.5,.5,1.9,2.4,3.1,.03)).put(F.GAP,...[0,1,2,3].map(i=>box(-2.2,-1.6,.8+i*.2,.88+i*.2,3.1,3.103)))
  for(const x of [-2.2,2.2])for(const z of [-3.5,3])m.put(F.STEEL,bolt([x,.5,z],[0,1,0],.09,.09))
  m.add(flash().moved(0,5.15,1.6));for(let i=0;i<12;i++)m.put(i%2?F.BLACK:F.YELLOW,box(-2.4+i*.4,-2+i*.4,.3,.5,-3.812,-3.8))
  return m
}

// ---- a steel hull with doors and stubs of wings, black from many fires ----
function drill(fine){
  const m=model(),Y=2.9,R=1.75,n=fine?28:14,skin=(a,z,r=R)=>[cos(a)*r,Y+sin(a)*r,z]
  const holes=[[-7.4,-6.3,0],[-7.4,-6.3,1],[2,3.2,0],[2,3.2,1]],us=steps(0,TAU,n),zs=[-9.6,-7.4,-6.3,...steps(-4.8,1,fine?5:3),2,3.2,5,7.2]
  const cut=(a,z0,z1)=>holes.some(([p,q,left])=>z0>=p-.01&&z1<=q+.01&&(left?a>PI-.5&&a<PI+.62:a<.5||a>TAU-.62))
  for(let i=1;i<us.length;i++)for(let k=1;k<zs.length;k++){
    const a=(us[i-1]+us[i])/2
    if(cut(a,zs[k-1],zs[k]))continue
    const out=[cos(a),sin(a),0],f=(i*7+k*3)%5<2?F.RUSTY:F.DARK_STEEL
    m.put(f,face([skin(us[i-1],zs[k-1]),skin(us[i],zs[k-1]),skin(us[i],zs[k]),skin(us[i-1],zs[k])],out));m.put(F.RUSTY,face([skin(us[i-1],zs[k-1],R-.06),skin(us[i],zs[k-1],R-.06),skin(us[i],zs[k],R-.06),skin(us[i-1],zs[k],R-.06)],out.map(v=>-v)))
  }
  m.put(F.RUSTY,turnedZ([[-10,0],[-9.95,.7],[-9.8,1.3],[-9.6,1.75]],n).moved(0,Y,0),turnedZ([[7.2,1.75],[9.8,.6],[9.8,0]],n).moved(0,Y+.4,0).map(v=>{v[1]-=.4*Math.min(1,Math.max(0,(9.8-v[2])/2.6))}))
  // Floor, wings, tail, engines below, legs.
  m.put(F.STEEL,box(-1.5,1.5,1.85,1.93,-9.4,7)).put(F.DARK_STEEL,slab(-3,3,2,2.3,-2.6,1.2,.02),slab(-.14,.14,4.4,5.2,6.6,9.2,.02))
  for(const s of SIDES){m.put(F.RUSTY,turnedZ([[-3.6,.62],[-3.6,.7],[-1.2,.7],[-1.2,.5]],fine?18:9).moved(s*2.3,1.3,0),turnedZ([[-1.2,.45],[-3.6,.58]],fine?18:9).moved(s*2.3,1.3,0));for(const z of [-7,-1,5])m.put(F.DARK_STEEL,box(s*1.1-.12,s*1.1+.12,0,1.9,z-.12,z+.12))}
  if(!fine)return m
  for(const z of [-8.6,-4.8,-1.9,1,5])m.put(F.DARK_STEEL,turnedZ([[z-.05,R],[z-.05,R+.07],[z+.05,R+.07],[z+.05,R]],n).moved(0,Y,0))
  for(let i=0;i<6;i++)for(const s of SIDES)m.put(F.GAP,box(s*(R*.94)-.12,s*(R*.94)+.12,3.35,3.8,-4.6+i*.95,-4.1+i*.95)).put(F.RUSTY,slab(s*.75-.35,s*.75+.35,1.93,2.35,-4.6+i*1.1,-4.1+i*1.1,.02),slab(s*.75-.35,s*.75+.35,2.35,2.95,-4.18+i*1.1,-4.1+i*1.1,.02))
  for(const s of SIDES){m.put(F.YELLOW,rod([s*2,1.9,2],[s*2,3,2],.03,6),rod([s*2,1.9,3.2],[s*2,3,3.2],.03,6),rod([s*2,3,2],[s*2,3,3.2],.03,6)).put(F.STEEL,box(s*1.95-.4,s*1.95+.4,1.82,1.9,2,3.2));for(let i=0;i<7;i++)m.put(F.STEEL,box(s*(2.5+i*.26)-.14,s*(2.5+i*.26)+.14,1.62-i*.26,1.66-i*.26,2.1,3.1))}
  m.put(F.STEEL,hose([[1.4,1.2,-3],[1.4,.2,-3.4],[1.4,.08,-6],[2.6,.08,-9.4]],.06,8))
  return m
}

// ---- a trailer with a box, its doors towards +Z ----
function van(fine){
  const m=model(),X=1.27,Z=6.7,Y0=1.15,Y1=4.08
  m.put(F.TINT,box(-X,X,Y0,Y1,-Z,Z,'y-')).put(F.DARK_STEEL,box(-.55,.55,.85,1.15,-Z+.4,Z-.2),box(-X,X,1.08,1.18,-Z,Z)).put(F.ALUMINIUM,...SIDES.flatMap(s=>[box(s*X-.03,s*X+.03,Y0-.02,Y0+.12,-Z,Z),box(s*X-.03,s*X+.03,Y1-.1,Y1+.02,-Z,Z),box(s*X-.03,s*X+.03,Y0,Y1,Z-.06,Z+.02),box(s*X-.03,s*X+.03,Y0,Y1,-Z-.02,-Z+.06)]),box(-X,X,Y1-.08,Y1+.02,Z-.06,Z+.02))
  for(const z of [2.6,3.9,5.2])for(const s of SIDES)wheels(m,s*.98,z,.5,.34,fine)
  for(const s of SIDES)m.put(F.DARK_STEEL,box(s*.7-.07,s*.7+.07,.05,.95,-3.4,-3.26),box(s*.7-.16,s*.7+.16,0,.06,-3.5,-3.16)).put(F.WHITE,box(s*X-.008,s*X+.008,.55,1.05,-2.6,1.7)).put(F.RED_LENS,box(s*.95-.2,s*.95+.2,.92,1.04,Z-.02,Z+.03))
  m.put(F.RUBBER,...SIDES.map(s=>box(s*.98-.2,s*.98+.2,.25,.95,5.8,5.83))).put(F.DARK_STEEL,box(-1.2,1.2,.45,.55,Z-.2,Z-.1)).put(F.RED,...[0,1,2,3].map(i=>box(-1.1+i*.6,-.8+i*.6,.46,.54,Z-.1,Z-.095)))
  if(!fine)return m
  for(let i=1;i<20;i++)for(const s of SIDES)m.put(F.TINT,box(s*(X+.006)-.006,s*(X+.006)+.006,Y0+.12,Y1-.1,-Z+i*.67-.02,-Z+i*.67+.02))
  // The doors with their bars and hinges.
  m.put(F.GAP,box(-.008,.008,Y0+.05,Y1-.1,Z+.001,Z+.006));for(const x of [-.85,-.3,.3,.85]){m.put(F.CHROME,rod([x,Y0+.06,Z+.05],[x,Y1-.14,Z+.05],.018,8));for(const y of [1.3,2.2,3.2,3.9])m.put(F.STEEL,box(x-.05,x+.05,y-.03,y+.03,Z,Z+.07));m.put(F.STEEL,box(x-.02,x+.24*(x<0?1:-1),2,2.04,Z+.05,Z+.08))}
  for(const s of SIDES)for(const y of [1.5,2.3,3.1,3.8])m.put(F.STEEL,box(s*1.24-.06,s*1.24+.06,y-.05,y+.05,Z,Z+.04))
  m.put(F.RUBBER,rod([-.5,Y0,-Z-.05],[-.5,1.8,-Z-.05],.03,6),rod([.5,Y0,-Z-.05],[.5,1.8,-Z-.05],.03,6)).put(F.YELLOW,box(-1.2,1.2,Y0+.02,Y0+.08,Z+.02,Z+.024),...SIDES.map(s=>box(s*(X+.031)-.002,s*(X+.031)+.002,Y0,Y0+.06,-Z,Z)))
  return m
}

export function* outside(){
  for(const fine of [true,false]){
    const plus=fine?'+':''
    for(const [name,make] of Object.entries({cgoSound:sound,cgoRig:rig,cgoDrill:drill,cgoVan:van}))yield {name:name+plus,model:make(fine),shade:fine?{reach:.8,strength:.7}:false}
  }
}
