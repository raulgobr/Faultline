import {F,Mesh,Model,SIDES,TAU,kit,letters,steps,vertex} from './west-parts.mjs'
import {dice,stem} from './pinewood-logs.mjs'

// Log cabins: walls of round logs with mortar between them, their crossed ends
// at the corners, and what belongs to a porch. A wall stands in the frame of its
// panel: x along it, y up, the outside at +z. The colour of the part is that of
// the peeled wood.
export const WALL={w:6,side:6.4,h:2.7,log:.3,t:.28}
const {log,t:T}=WALL,W=F.WOOD_TINT

// The round face of a log that lies along x, from a to b.
function flank(a,b,y,r,n,z=0,wobble=0,cap=0){
  const m=new Mesh(),at=(k,x)=>{
    const u=-Math.PI/2+Math.PI*k/n,q=r*(1+wobble*Math.sin(x*3+k*1.7))
    return vertex([x,y+Math.sin(u)*q,z+Math.cos(u)*q],[0,Math.sin(u),Math.cos(u)],u*r,x)
  }
  const xs=wobble?steps(a,b,3):[a,b]
  for(let i=1;i<xs.length;i++)for(let k=0;k<n;k++)m.quad(at(k,xs[i-1]),at(k,xs[i]),at(k+1,xs[i]),at(k+1,xs[i-1]))
  return m
}
function wall(w,h,shift,seed,fine,reach=()=>w/2){
  const m=new Model(fine),roll=dice(seed),n=Math.round(h/log)+(shift?1:0)
  for(let i=0;i<n;i++){
    const y=log*(i+(shift?0:.5)),a=reach(y)
    if(a<.1)continue
    const low=Math.max(0,y-log/2),high=Math.min(h,y+log/2)
    m.put(W,flank(-a,a,y,log/2,fine?7:3,T/2-log/2+.01,fine?.012:0))
    if(fine){
      // Cracks where the wood has dried, a knot or two, moss on the lowest logs.
      for(let k=0;k<3;k++){const x=(roll()-.5)*a*1.7,l=.3+roll()*.9,u=(roll()-.3)*.6;m.slab(F.GAP,x,y+Math.sin(u)*log*.49,T/2-log/2+.012+Math.cos(u)*log*.5,Math.min(l,a),.006,.004)}
      if(i)m.put(F.CREAM,new Mesh().add(kit.box(2*a,.05,.03,[0,y-log/2,T/2-.05],.008)))
    }else if(i)m.slab(F.CREAM,0,y-log/2,T/2-.07,2*a,.05,.03)
    // Inside the logs are hewn flat.
    m.slab(F.WOOD,0,(low+high)/2,-T/2+.02,2*a,high-low-.012,.04)
  }
  return m
}
export const pineLogWall=fine=>wall(WALL.w,WALL.h,false,11,fine)
export const pineLogSide=fine=>wall(WALL.side,WALL.h,true,23,fine)
export const GABLE={w:6.4,h:2.2}
export const pineLogGable=fine=>{
  const m=wall(GABLE.w,GABLE.h,false,37,fine,y=>GABLE.w/2*(1-y/GABLE.h))
  return m
}
// Where two walls cross: the walls run to -x and -z, their ends reach over.
export const pineCorner=fine=>{
  const m=new Model(fine),n=Math.round(WALL.h/log),r=log/2
  for(let i=0;i<=n;i++){
    if(i<n)m.put(W,stem({r:r*.98,long:.62,n:fine?12:6,taper:.05,seed:i+3}).turned(2,-Math.PI/2).moved(.14,log*(i+.5),-r+.01))
    if(i)m.put(W,stem({r:r*.98,long:.62,n:fine?12:6,taper:.05,seed:i+40}).turned(0,Math.PI/2).moved(-r+.01,log*i,.14))
  }
  if(!fine)return m
  // Rings on the ends.
  for(let i=0;i<n;i++)for(const q of [.12,.085,.05,.02])m.put(q>.1?F.SAND:F.WOOD,kit.disc(q,0,.004+.002*(3-q*20),12,0).turned(1,Math.PI/2).moved(.452,log*(i+.5),-r+.01))
  for(let i=1;i<=n;i++)for(const q of [.12,.085,.05,.02])m.put(q>.1?F.SAND:F.WOOD,kit.disc(q,0,.004+.002*(3-q*20),12,0).moved(-r+.01,log*i,.452))
  return m
}

// ---- porch ----
export const PORCH={rail:2.2,post:2.42}
const pole=(m,a,b,r,seed=1)=>{
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)
  return m.put(W,kit.tubeMesh(m.fine?[a,a.map((v,k)=>v+d[k]*.33+(k===2?.012*Math.sin(seed*3):0)),a.map((v,k)=>v+d[k]*.7+(k===0?.008*Math.cos(seed*5):0)),b]:[a,b],t=>r*(1.06-.12*t+(m.fine?.02*Math.sin(t*l*7+seed):0)),{n:m.fine?9:5,caps:true}))
}
export const pinePorchRail=fine=>{
  const m=new Model(fine),w=PORCH.rail
  pole(m,[-w/2,.95,0],[w/2,.95,0],.05,1)
  pole(m,[-w/2,.2,0],[w/2,.2,0],.042,2)
  for(const [a,b,k] of [[-w/2+.08,-.06,3],[.06,w/2-.08,4]]){pole(m,[a,.22,.01],[b,.92,.01],.032,k);pole(m,[b,.22,-.01],[a,.92,-.01],.032,k+3)}
  pole(m,[0,.2,0],[0,.95,0],.04,9)
  return m.near(()=>{for(const x of [-w/4,w/4])m.add(kit.bolt({r:.01,at:[x,.57,.045],out:[0,0,1]}))})
}
// A post with two branches that carry the beam.
export const pinePorchPost=fine=>{
  const m=new Model(fine),h=PORCH.post
  pole(m,[0,0,0],[0,h,0],.1,5)
  for(const s of SIDES)pole(m,[0,h-.72,0],[s*.52,h-.05,0],.05,6+s)
  return m.near(()=>m.box(F.STONE,0,.03,0,.34,.07,.34,.012).put(W,stem({r:.035,long:.1,n:8}).turned(0,Math.PI/2).moved(.03,1.2,.11)))
}
export const pineAntlers=fine=>{
  const m=new Model(fine),n=fine?8:4
  m.put(F.WOOD,kit.plate([[-.13,-.2],[0,-.3],[.13,-.2],[.15,.1],[0,.16],[-.15,.1]],{z0:0,z1:.03,bevel:fine?.008:0})).put(F.CREAM,kit.box(.1,.2,.09,[0,-.02,.07],.03))
  for(const s of SIDES){
    const beam=kit.curve([[s*.04,.08,.08],[s*.2,.2,.16],[s*.42,.34,.2],[s*.52,.6,.14],[s*.44,.82,.08]],fine?5:2)
    m.put(F.SAND,kit.tubeMesh(beam,t=>.024-.014*t,{n,caps:'round'}))
    for(const [t,x,y,z] of [[.12,.12,.2,.26],[.35,.3,.6,.32],[.58,.66,.62,.3],[.78,.7,.8,.16]]){
      const p=beam[Math.min(beam.length-1,Math.round(t*(beam.length-1)))]
      m.put(F.SAND,kit.tubeMesh([p,[s*x*.55+p[0]*.45,y*.5+p[1]*.5,z*.6+p[2]*.4],[s*x,y,z]],t=>.017-.012*t,{n,caps:'round'}))
    }
  }
  return m
}
// A door of planks with long hinges, foot at the origin, back at z=0.
export const pineDoor=fine=>{
  const m=new Model(fine),w=1,h=2.08
  for(const s of SIDES)m.box(F.WOOD,s*(w/2+.06),h/2+.05,.05,.12,h+.12,.14,.01)
  m.box(F.WOOD,0,h+.11,.05,w+.34,.14,.16,.01)
  if(!fine)return m.slab(W,0,h/2,.05,w,h,.06).slab(F.DARK_STEEL,-.12,1.7,.084,.7,.05,.01).slab(F.DARK_STEEL,-.12,.4,.084,.7,.05,.01)
  for(let i=0;i<6;i++)m.box(W,(i-2.5)*w/6,h/2,.05,w/6-.006,h,.06,.006)
  for(const y of [.4,1.7]){m.box(F.DARK_STEEL,-.14,y,.086,.68,.05,.012,.003);for(const x of [-.44,-.24,-.04,.16])m.add(kit.bolt({r:.01,at:[x,y,.092],out:[0,0,1]}))}
  // A small pane, a latch and the light over the door.
  m.box(F.WOOD,.02,1.46,.09,.36,.4,.03,.006).slab(F.WINDOW,.02,1.46,.107,.28,.32,.004).slab(F.WOOD,.02,1.46,.112,.02,.32,.008)
  return m.add(kit.grabHandle({w:.2,r:.009,stand:.05,at:[.38,1.02,.084],roll:Math.PI/2})).add(kit.wallLamp({kind:'barn',size:.24,at:[0,h+.42,.08]})).slab(F.STONE,0,.012,.24,w+.3,.05,.42)
}
// The window of a shop with its goods behind it, 2.4 by 1.5 m, centred.
export const pineShopWindow=fine=>{
  const m=new Model(fine),w=2.4,h=1.5
  for(const s of SIDES)m.box(F.TINT,s*(w/2),0,.05,.11,h+.2,.12,.008).box(F.TINT,0,s*(h/2+.02),.05,w+.1,.11,.12,.008)
  m.box(F.TINT,0,-h/2-.09,.11,w+.3,.06,.2,.008)
  for(const x of [-w/6,w/6])m.box(F.TINT,x,0,.045,.045,h-.08,.05,.004)
  m.box(F.TINT,0,h*.22,.045,w-.1,.045,.05,.004)
  return m
}
// What stands higher than the roof behind it, as in every timber town: boards,
// a moulded cornice on brackets. 10 m wide, foot at y=0, front at +z.
export const pineFalseFront=fine=>{
  const m=new Model(fine),w=10,h=2.1,n=fine?18:7
  // Several lengths of board: the ends stand in the shade of the trim, and one
  // long board would carry that shade over the whole front.
  for(let i=0;i<n;i++)for(const [a,b] of [[-5,-4.5],[-4.5,i%2?-1.4:-.4],[i%2?-1.4:-.4,i%2?1.9:2.8],[i%2?1.9:2.8,4.5],[4.5,5]])m.slab(W,(a+b)/2,(i+.5)*h/n,(i%2)*.004,b-a-.004,h/n-(fine?.006:.015),.08)
  m.slab(F.GAP,0,h/2,-.03,w-.02,h-.02,.02)
  m.box(F.TINT,0,h+.06,.12,w+.5,.12,.42,.02).box(F.TINT,0,h-.1,.08,w+.2,.2,.14,.015).box(F.TINT,0,.05,.05,w+.1,.1,.08,.01)
  for(let i=0;i<(fine?11:5);i++){const x=-w/2+.2+i*(w-.4)/((fine?11:5)-1);m.box(F.TINT,x,h-.18,.17,.14,.34,.2,.02)}
  for(const s of SIDES)m.box(F.TINT,s*w/2,h/2,.05,.2,h,.14,.012)
  return m.near(()=>{for(const s of SIDES)m.beam(F.WOOD,[s*w*.32,.3,-.05],[s*w*.32,-.2,-1.5],.08,.1).beam(F.WOOD,[s*w*.32,h-.2,-.05],[s*w*.32,-.2,-1.9],.08,.1)})
}
// An iron stove with its pipe, for the inside of a cabin.
export const pineStove=fine=>{
  const m=new Model(fine)
  m.box(F.BLACK,0,.52,0,.62,.62,.52,.03).box(F.BLACK,0,.86,0,.74,.05,.62,.012).spin(F.DARK_STEEL,[[.075,.88],[.075,2.75]],fine?14:6,0,0,-.12)
  for(const a of SIDES)for(const b of SIDES)m.beam(F.BLACK,[a*.24,.24,b*.2],[a*.3,0,b*.25],.05,.05)
  m.slab(F.ORANGE,0,.52,.264,.26,.16,.006)
  return m.near(()=>{
    m.box(F.DARK_STEEL,0,.52,.27,.4,.34,.02,.006).slab(F.LAMP,0,.52,.283,.24,.12,.002)
    for(const x of [-.08,0,.08])m.slab(F.BLACK,x,.52,.286,.014,.14,.004)
    m.add(kit.grabHandle({w:.1,r:.006,stand:.03,at:[.15,.52,.282],roll:Math.PI/2})).spin(F.BLUE,[[.1,.88],[.13,.92],[.12,1.02],[.05,1.06],[0,1.07]],16,-.18,0,.12).tube(F.BLUE,[[-.07,.98,.12],[.0,1.02,.12],[.03,1.07,.12]],.014,7)
  })
}
// A rocking chair for the porch, a barrel that catches the rain.
export const pineRocker=fine=>{
  const m=new Model(fine)
  for(const s of SIDES){
    m.put(W,kit.tubeMesh(steps(-.62,.62,fine?8:3).map(a=>[s*.26,.72-Math.cos(a)*.7,Math.sin(a)*.72]),.022,{n:fine?7:4}))
    m.bar(W,[s*.26,.06,.24],[s*.25,.66,.24],.02).bar(W,[s*.26,.08,-.26],[s*.23,1.18,-.42],.022).beam(W,[s*.27,.67,.3],[s*.27,.68,-.3],.07,.03)
  }
  m.box(W,0,.42,0,.5,.04,.5,.012).box(W,0,1.12,-.41,.5,.12,.03,.01)
  return fine?m.near(()=>{for(let i=0;i<5;i++)m.bar(W,[(i-2)*.09,.44,-.24],[(i-2)*.09,1.1,-.4],.011,6)}):m.beam(W,[0,.44,-.24],[0,1.08,-.4],.44,.02,[1,0,0])
}
export const pineBarrel=fine=>{
  const m=new Model(fine),n=fine?24:9
  m.spin(W,[[.26,0],[.32,.22],[.345,.45],[.32,.68],[.27,.9]],n)
  for(const [y,r] of [[.1,.293],[.28,.33],[.62,.332],[.8,.297]])m.put(F.RUSTY,kit.spin([[r,-.025],[r+.008,-.025],[r+.008,.025],[r,.025]],n).moved(0,y,0))
  return m.put(F.WINDOW,kit.disc(.262,0,.004,n,0).turned(0,-Math.PI/2).moved(0,.84,0))
}
export {letters,TAU}
