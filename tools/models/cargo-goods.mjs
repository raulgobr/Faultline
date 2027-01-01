import {F,beam,bolt,box,face,hose,limb,model,rod,slab,steps,turnedX,turnedY,turnedZ} from './cargo-kit.mjs'
import {unit} from '../../src/game/automotive-mesh.js'

// What a freight hall holds: belts and slides, cages and units, scales, stalls for
// animals, flowers. On y=0, coloured parts in the colour of the part.
const {sin,cos}=Math,SIDES=[1,-1]
const GOODS=[F.CREAM,F.WOOD,F.WHITE,F.SAND,F.GREY,F.BLUE,F.RED,F.OLIVE]
const caster=(m,x,z,r=.06,fine=true)=>m.put(F.RUBBER,rod([x-.02,r,z],[x+.02,r,z],r,fine?12:6)).put(F.STEEL,box(x-.035,x+.035,r,r*2.4,z-.03,z+.03))
// A parcel with its tape and label, on `y`.
function parcel(m,x,y,z,w,h,d,n,fine){
  m.put(GOODS[n%GOODS.length],box(x-w/2,x+w/2,y,y+h,z-d/2,z+d/2,'y-'))
  if(fine)m.put(F.WHITE,box(x-w*.3,x+w*.05,y+h,y+h+.004,z-d*.3,z+d*.12)).put(F.SAND,box(x-w/2-.002,x+w/2+.002,y+h*.02,y+h+.003,z-.03,z+.03))
  return m
}

// ---- fifteen metres of a high belt, along X ----
function line(fine){
  const m=model(),L=7.5,Y=3.32
  m.put(F.RUBBER,box(-L,L,Y-.04,Y,-.52,.52)).put(F.GALVANISED,box(-L,L,Y-.3,Y-.24,-.5,.5))
  for(const s of SIDES)m.put(F.TINT,box(-L,L,Y-.34,Y+.1,s*.6-.05,s*.6+.05)).put(F.GALVANISED,rod([-L,Y+.42,s*.66],[L,Y+.42,s*.66],.025,fine?8:4))
  for(const x of [-6,0,6]){
    for(const s of SIDES)m.put(F.TINT,box(x-.07,x+.07,0,Y-.3,s*.6-.07,s*.6+.07),box(x-.16,x+.16,0,.03,s*.6-.16,s*.6+.16))
    m.put(F.TINT,box(x-.05,x+.05,1.4,1.52,-.55,.55),beam([x,.2,-.55],[x,1.4,.55],.05,.05,false),beam([x,1.52,.55],[x,2.9,-.55],.05,.05,false))
  }
  if(!fine)return m
  for(const s of SIDES)for(let x=-L+.75;x<L;x+=1.5)m.put(F.GALVANISED,rod([x,Y+.08,s*.66],[x,Y+.42,s*.66],.018,6))
  for(let x=-L+.25;x<L;x+=.5)m.put(F.STEEL,rod([x,Y-.18,-.52],[x,Y-.18,.52],.05,8))
  // The motor, its box, emergency cords, a portal that reads the labels.
  m.put(F.BLUE,turnedZ([[-.3,0],[-.3,.14],[.3,.14],[.3,0]],18).moved(-3,Y-.55,.35)).put(F.GREY,slab(-2.6,-2.2,Y-.8,Y-.35,.62,.82,.015)).put(F.RED,rod([-L,Y+.2,.72],[L,Y+.2,.72],.008,5))
  for(const s of SIDES)m.put(F.DARK_STEEL,box(2.4,2.56,Y,Y+1,s*.72-.05,s*.72+.05));m.put(F.DARK_STEEL,box(2.2,2.76,Y+.95,Y+1.15,-.78,.78)).put(F.RED_LENS,box(2.3,2.66,Y+.94,Y+.95,-.4,.4)).put(F.BLACK,slab(2.1,2.86,Y+1.15,Y+1.45,-.3,.3,.02))
  for(let i=0;i<9;i++)m.put(F.YELLOW,box(-L+.4+i*1.7,-L+1+i*1.7,Y-.2,Y-.1,.65,.653),box(-L+.4+i*1.7,-L+1+i*1.7,Y-.2,Y-.1,-.653,-.65))
  return m
}
// ---- from the belt down to the cages, towards +Z ----
function slide(fine){
  const m=model(),n=fine?10:5,W=.5
  const at=t=>{const u=t*t*(3-2*t);return [3.3-2.5*(t*.55+u*.45),4.5*t]}
  const rows=steps(0,1,n).map(at)
  for(let i=1;i<=n;i++){
    const [[y0,z0],[y1,z1]]=[rows[i-1],rows[i]],up=unit(0,z1-z0,y0-y1)
    m.put(F.ALUMINIUM,face([[-W,y0,z0],[-W,y1,z1],[W,y1,z1],[W,y0,z0]],up),face([[-W,y0-.04,z0],[W,y0-.04,z0],[W,y1-.04,z1],[-W,y1-.04,z1]],up.map(v=>-v)))
    for(const s of SIDES)m.put(F.TINT,face([[s*W,y0,z0],[s*W,y1,z1],[s*W,y1+.28,z1],[s*W,y0+.28,z0]],[-s,0,0]),face([[s*(W+.02),y0-.05,z0],[s*(W+.02),y0+.28,z0],[s*(W+.02),y1+.28,z1],[s*(W+.02),y1-.05,z1]],[s,0,0]),beam([s*(W+.01),y0+.29,z0],[s*(W+.01),y1+.29,z1],.05,.04,false))
  }
  for(const s of SIDES){m.put(F.TINT,beam([s*.5,0,4.3],[s*.5,.95,4.3],.06,.06),beam([s*.5,0,2.4],[s*.5,2,2.4],.06,.06),beam([s*.5,.2,2.4],[s*.5,.8,4.3],.04,.04,false))}
  m.put(F.TINT,box(-.52,.52,.3,.36,4.28,4.33))
  if(fine){
    parcel(m,-.12,.88,4.25,.42,.3,.36,3,true);parcel(m,.18,1.02,3.7,.34,.22,.5,1,true)
    m.put(F.YELLOW,box(-.16,.16,2.86,3.12,.17,.2)).put(F.AMBER_LENS,turnedY([[3.62,.05],[3.72,.05],[3.75,0]],10).moved(.56,0,.1)).put(F.STEEL,rod([.56,3.3,.1],[.56,3.62,.1],.015,6))
  }
  return m
}
// ---- a cage on wheels, full of parcels ----
function cage(fine){
  const m=model(),X=.4,Z=.35,wire=fine?.006:.012
  m.put(F.GALVANISED,box(-X,X,.17,.21,-Z,Z))
  for(const s of SIDES)for(const t of SIDES){m.put(F.GALVANISED,rod([s*X,.17,t*Z],[s*X,1.75,t*Z],.016,fine?8:4));caster(m,s*.32,t*.27,.07,fine)}
  for(const y of [.95,1.74])m.put(F.GALVANISED,rod([-X,y,-Z],[X,y,-Z],.012,5),...SIDES.map(s=>rod([s*X,y,-Z],[s*X,y,Z],.012,5)))
  const bars=fine?6:0
  for(let i=1;i<bars;i++)m.put(F.GALVANISED,rod([-X+i*2*X/bars,.2,-Z],[-X+i*2*X/bars,1.74,-Z],wire,4),...SIDES.map(s=>rod([s*X,.2,-Z+i*2*Z/bars],[s*X,1.74,-Z+i*2*Z/bars],wire,4)))
  const pile=[[-.18,.21,-.1,.38,.34,.42],[.2,.21,-.06,.34,.3,.5],[-.14,.55,-.02,.46,.26,.5],[.22,.51,-.1,.28,.36,.4],[-.05,.87,-.08,.62,.24,.42],[-.2,1.11,.02,.3,.3,.4],[.16,1.11,-.06,.36,.2,.44],[.14,1.31,-.02,.26,.2,.3]]
  pile.forEach(([x,y,z,w,h,d],i)=>parcel(m,x,y,z,w,h,d,i*3+1,fine))
  return m
}
// ---- a unit for the lower hold: its outside follows the hull of the plane ----
function unit_(fine){
  const m=model(),Z=.765,out=[[-.78,.1],[-1,.5],[-1,1.62],[.98,1.62],[.98,.1]]
  m.put(F.ALUMINIUM,slab(-.8,1,0,.1,-Z,Z,fine?.015:.005))
  for(const s of SIDES)m.put(F.TINT,face(out.map(([x,y])=>[x,y,s*Z]),[0,0,s]))
  const sheet=(a,b,n)=>m.put(F.TINT,face([[a[0],a[1],Z],[b[0],b[1],Z],[b[0],b[1],-Z],[a[0],a[1],-Z]],n))
  sheet(out[2],out[1],[-1,0,0]);sheet(out[1],out[0],unit(-.4,-.22,0));sheet(out[3],out[2],[0,1,0]);sheet(out[4],out[3],[1,0,0])
  const edge=(a,b)=>m.put(F.ALUMINIUM,...SIDES.map(s=>beam([a[0],a[1],s*Z],[b[0],b[1],s*Z],.06,.06,false)))
  out.forEach((p,i)=>i&&edge(out[i-1],p));edge(out[4],out[0])
  for(const p of out)m.put(F.ALUMINIUM,beam([p[0],p[1],-Z],[p[0],p[1],Z],.055,.055,false))
  if(!fine)return m
  for(const x of [-.55,-.1,.35])for(const s of SIDES)m.put(F.TINT,box(x-.025,x+.025,.12,1.6,s*(Z+.005)-.02,s*(Z+.005)+.02))
  // The curtain over its door with straps, a plate with numbers, rivets along the frame.
  m.put(F.CANVAS,box(.985,1.01,.14,1.56,-.68,.68)).put(F.YELLOW,...[-.4,0,.4].map(z=>box(1.01,1.018,.12,1.58,z-.025,z+.025)),box(1.01,1.018,.8,.85,-.68,.68)).put(F.STEEL,...[-.4,0,.4].map(z=>slab(1.01,1.04,.3,.4,z-.04,z+.04,.006)))
  m.put(F.WHITE,box(-.5,.1,1.1,1.4,Z+.02,Z+.024),box(-.5,.1,1.1,1.4,-Z-.024,-Z-.02)).put(F.BLACK,...[0,1,2,3,4].map(i=>box(-.44+i*.1,-.38+i*.1,1.2,1.32,Z+.024,Z+.026)))
  for(let x=-.7;x<1;x+=.14)for(const s of SIDES)m.put(F.STEEL,bolt([x,1.585,s*(Z+.03)],[0,0,s],.011,.006),bolt([x,.13,s*(Z+.03)],[0,0,s],.011,.006))
  return m
}
// ---- a sheet of aluminium with boxes below a net ----
function pallet(fine){
  const m=model(),X=1.55,Z=1.18,list=[]
  m.put(F.ALUMINIUM,slab(-1.59,1.59,0,.05,-1.22,1.22,fine?.012:.004))
  let n=0
  for(const [y,h] of [[.05,.78],[.83,.72],[1.55,.68]])for(let i=0;i<3;i++)for(let k=0;k<2;k++){
    const top=y>1.5
    if(top&&n%5===2){n++;continue}
    parcel(m,-1+i*1,y,-.56+k*1.12,.96-(n%3)*.06,h-(n%2)*.05,1.08-(n%4)*.05,n*5+2,fine);n++
  }
  if(!fine)return m
  // The net hangs over the edges and is hooked to the sheet.
  const over=(u,s,k)=>k?[[u,.06,s*(Z+.08)],[u,1.5,s*(Z+.04)],[u,2.3,s*.9],[u,2.32,0]]:[[s*(X+.06),.06,u],[s*(X+.04),1.5,u],[s*1.3,2.3,u],[0,2.32,u]]
  for(const s of SIDES){
    for(let i=0;i<=8;i++)m.put(F.ROPE,hose(over(-X+i*2*X/8,s,1),.012,3));for(let i=0;i<=6;i++)m.put(F.ROPE,hose(over(-Z+i*2*Z/6,s,0),.012,3))
    for(const y of [.4,.8,1.2,1.6,2])m.put(F.ROPE,rod([-X,y,s*(Z+.06)],[X,y,s*(Z+.06)],.01,3),rod([s*(X+.05),y,-Z],[s*(X+.05),y,Z],.01,3))
  }
  return m
}
// ---- six metres of rollers on which units are pushed by hand ----
function rollers(fine){
  const m=model()
  for(const s of SIDES)m.put(F.TINT,box(-3,3,.28,.5,s*1.6-.05,s*1.6+.05),box(-3,3,.5,.56,s*1.62-.03,s*1.62+.03))
  for(const x of [-2.8,0,2.8])for(const s of SIDES)m.put(F.TINT,box(x-.05,x+.05,0,.3,s*1.5-.05,s*1.5+.05))
  for(let i=0;i<(fine?20:10);i++){const x=-2.85+i*5.7/(fine?19:9);m.put(F.GALVANISED,rod([x,.46,-1.55],[x,.46,1.55],fine?.05:.06,fine?8:5))}
  m.put(F.TINT,box(-3,3,.26,.3,-.06,.06))
  if(fine)for(const x of [-2.94,2.94])m.put(F.YELLOW,slab(x-.05,x+.05,.5,.62,-.5,-.3,.01),slab(x-.05,x+.05,.5,.62,.3,.5,.01))
  return m
}
function scales(fine){
  const m=model()
  m.put(F.STEEL,slab(-1.8,1.8,.02,.16,-1.5,1.5,.02)).put(F.YELLOW,...SIDES.map(s=>box(-1.8,1.8,.16,.165,s*1.45-.04,s*1.45+.04)))
  m.put(F.DARK_STEEL,box(1.55,1.65,.16,1.3,-1.36,-1.26)).put(F.BLACK,slab(1.25,1.9,1.2,1.62,-1.4,-1.24,.02)).put(F.SCREEN,box(1.32,1.83,1.3,1.55,-1.24,-1.236))
  if(fine){for(let i=0;i<14;i++)for(let k=0;k<9;k++)m.put(F.STEEL,box(-1.65+i*.24,-1.55+i*.24,.16,.168,-1.2+k*.29,-1.17+k*.29));m.put(F.BLACK,slab(1.2,1.95,.9,1.1,-1.34,-1.06,.01)).put(F.WHITE,box(1.3,1.6,1.1,1.104,-1.28,-1.12))}
  return m
}

// ---- animals ----
// A horse looks over the half door of its box, towards +Z.
function stall(fine){
  const m=model(),X=1.2,Z=1.5,B=.12
  m.put(F.GALVANISED,box(-X,X,0,B,-Z,Z)).put(F.ALUMINIUM,box(-X,X,B,2.36,-Z,-Z+.05),box(-X,X,2.3,2.38,-Z,.7),...SIDES.map(s=>box(s*X-.03,s*X+.03,B,2.3,-Z,.75)),...SIDES.map(s=>box(s*X-.03,s*X+.03,B,1.35,.75,Z)))
  for(const s of SIDES)m.put(F.DARK_STEEL,box(s*X-.05,s*X+.05,B,2.38,.7,.8),box(s*X-.05,s*X+.05,B,1.4,Z-.08,Z+.02))
  m.put(F.WOOD,box(-X,X,B,1.32,Z-.05,Z)).put(F.DARK_STEEL,box(-X,X,1.32,1.4,Z-.08,Z+.02)).put(F.SAND,box(-X+.05,X-.05,B,B+.06,-Z+.06,Z-.06))
  // Neck and head.
  const n=fine?14:7,x=.1
  m.put(F.FUR,limb([[[x,.9,-.6],.27,.42],[[x,1.12,-.1],.25,.4],[[x,1.42,.42],.17,.3],[[x,1.72,.82],.13,.23],[[x,1.92,1.04],.1,.16]],n),
    limb([[[x,1.98,.98],.06,.06],[[x,1.96,1.06],.11,.15],[[x,1.84,1.25],.115,.165],[[x,1.66,1.46],.09,.12],[[x,1.5,1.64],.07,.085],[[x,1.42,1.73],.068,.075],[[x,1.38,1.77],.03,.03]],n),
    limb([[[x,.95,-1.1],.36,.44],[[x,.98,-.7],.36,.5],[[x,.95,-.4],.28,.44]],n),...SIDES.flatMap(s=>[rod([x+s*.07,2.02,.97],[x+s*.1,2.2,.98],.042,fine?8:4,{r2:.006})]))
  for(const s of SIDES)m.put(F.FUR,rod([x+s*.16,B,-.45],[x+s*.17,.95,-.4],.06,fine?8:4,{r2:.12}),rod([x+s*.2,B,-1.15],[x+s*.2,.9,-1.1],.06,fine?8:4,{r2:.14}))
  if(!fine)return m
  for(const s of SIDES)m.put(F.GLOSS_BLACK,turnedX([[-.012,0],[0,.024],[.012,0]],10).moved(x+s*.112,1.86,1.24)).put(F.BLACK,turnedX([[-.01,0],[0,.014],[.01,0]],8).moved(x+s*.055,1.45,1.72))
  // Mane, halter, a net with hay.
  for(let i=0;i<12;i++){const t=i/11;m.put(F.BLACK,beam([x,1.36+t*.66,.18+t*.78-.12],[x+.05*(i%3-1),1.16+t*.62,.16+t*.8-.06],.05,.05,false))}
  m.put(F.LEATHER,limb([[[x,1.64,1.4],.105,.14],[[x,1.61,1.44],.102,.135]],14),limb([[[x,1.97,1.02],.115,.17],[[x,1.93,1.07],.12,.175]],14)).put(F.ROPE,limb([[[-.75,1.2,1.62],.02,.02],[[-.75,1.05,1.64],.17,.12],[[-.75,.75,1.65],.2,.14],[[-.75,.55,1.64],.03,.03]],10)).put(F.ROPE,rod([-.75,1.38,1.52],[-.75,1.15,1.62],.01,4))
  m.put(F.WHITE,box(.35,.95,.55,.95,Z,Z+.006)).put(F.GREEN,box(.42,.62,.65,.85,Z+.006,Z+.009)).put(F.STEEL,...[-1,1].map(s=>slab(s*.95-.06,s*.95+.06,1.18,1.24,Z,Z+.05,.008)))
  for(let i=0;i<9;i++)for(const s of SIDES)m.put(F.GAP,box(s*(X+.03)-.002,s*(X+.03)+.002,1.7,1.95,-1.2+i*.2,-1.1+i*.2))
  return m
}
// Two boxes for dogs, one of them looks out, and small ones on top.
function kennel(fine){
  const m=model()
  for(const [x,y,w,h,k] of [[-.55,.02,1,.92,1],[.55,.02,1,.92,0],[-.72,.98,.62,.6,0],[0,.98,.62,.6,2],[.72,.98,.62,.6,0]]){
    const f=k?F.TINT:F.SAND
    m.put(f,box(x-w/2,x+w/2,y,y+.05,-.45,.42),box(x-w/2,x+w/2,y+h-.05,y+h,-.45,.42),box(x-w/2,x+w/2,y,y+h,-.45,-.4),box(x-w/2,x-w/2+.04,y,y+h,-.45,.42),box(x+w/2-.04,x+w/2,y,y+h,-.45,.42)).put(F.GAP,box(x-w/2+.05,x+w/2-.05,y+.05,y+h-.05,-.39,-.38))
    for(let i=1;i<(fine?9:4);i++)m.put(F.STEEL,rod([x-w/2+i*w/(fine?9:4),y+.05,.42],[x-w/2+i*w/(fine?9:4),y+h-.05,.42],.008,4))
    if(!k)continue
    const g=k===1?1:.62,fur=k===1?F.SAND:F.BLACK,at=([dx,dy,dz])=>[x+dx*g,y+.05+dy*g,dz*g+.04],ring=(p,a,b)=>[at(p),a*g,b*g]
    m.put(fur,limb([ring([0,.3,-.34],.05,.05),ring([0,.32,-.28],.15,.17),ring([0,.36,.02],.14,.18),ring([0,.46,.12],.1,.12)],fine?12:6),limb([ring([0,.56,.02],.05,.05),ring([0,.57,.08],.1,.1),ring([0,.55,.17],.1,.095),ring([0,.51,.24],.055,.05),ring([0,.49,.33],.045,.04),ring([0,.49,.35],.015,.015)],fine?12:6),
      ...SIDES.flatMap(s=>[rod(at([s*.08,.62,.09]),at([s*.13,.5,.1]),.035*g,6,{r2:.02*g}),rod(at([s*.08,0,.06]),at([s*.08,.36,.04]),.035*g,6),rod(at([s*.09,0,-.24]),at([s*.09,.32,-.24]),.04*g,6)]))
    if(fine)m.put(F.GLOSS_BLACK,...SIDES.map(s=>turnedZ([[-.01,0],[0,.013],[.01,0]],8).moved(...at([s*.045,.585,.245]))),turnedZ([[-.012,0],[0,.016],[.012,0]],8).moved(...at([0,.5,.355])))
  }
  if(fine)m.put(F.WHITE,box(-.85,-.35,.66,.84,.43,.434)).put(F.GREEN,box(-.8,-.66,.69,.81,.434,.436)).put(F.STEEL,...[-.55,.55].map(x=>hose([[x-.1,.94,0],[x-.08,1.02,0],[x+.08,1.02,0],[x+.1,.94,0]],.012,5)))
  return m
}
// ---- a trolley with flowers from the hills ----
function flowers(fine){
  const m=model(),X=.64,Z=.26
  for(const s of SIDES)for(const t of SIDES){m.put(F.GALVANISED,box(s*X-.02,s*X+.02,.12,1.88,t*Z-.02,t*Z+.02));caster(m,s*.55,t*.22,.06,fine)}
  const petals=[F.TINT,F.TINT,F.YELLOW,F.TINT,F.WHITE,F.RED]
  for(let k=0;k<3;k++){
    const y=.16+k*.58
    m.put(F.WOOD,box(-X,X,y,y+.025,-Z,Z))
    for(let i=0;i<4;i++)for(const t of SIDES){
      const x=-.47+i*.31,z=t*.125,f=petals[(i+k*2+(t>0))%6]
      m.put(F.BLACK,turnedY([[y+.03,.07],[y+.18,.09]],fine?10:5).moved(x,0,z)).put(F.LEAF,turnedY([[y+.17,.03],[y+.3,.12],[y+.34,.1]],fine?8:4).moved(x,0,z))
      if(!fine){m.put(f,turnedY([[y+.33,.11],[y+.4,.12],[y+.44,0]],5).moved(x,0,z));continue}
      for(let j=0;j<8;j++){const a=j*2.4,r=j?.045+.055*((j*7%5)/5):0,px=x+cos(a)*r,pz=z+sin(a)*r,h=y+.36+(j*3%4)*.016;m.put(f,turnedY([[h,.008],[h+.022,.028],[h+.06,.018]],5).moved(px,0,pz))}
    }
  }
  if(fine)m.put(F.WHITE,box(-.2,.2,1.72,1.86,.28,.284))
  return m
}

export function* goods(){
  for(const fine of [true,false]){
    const plus=fine?'+':''
    for(const [name,make] of Object.entries({frtLine:line,frtSlide:slide,frtCage:cage,frtUnit:unit_,frtPallet:pallet,frtRoller:rollers,frtScale:scales,frtStall:stall,frtKennel:kennel,frtFlowers:flowers}))
      yield {name:name+plus,model:make(fine),shade:fine?{reach:.6,strength:.7}:false}
  }
}
