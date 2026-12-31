// Fronts of the old houses. A model for a wall has the face of the wall at z=0 and
// the ground, or the floor of its storey, at y=0.
import {F,Mesh,TAU,arc,ball,bar,blade,box,build,circle,cloth,crisp,dice,gem,iron,lobes,mix,mould,pipe,plate,rect,rod,span,spiral,turned,two} from './east-core.mjs'

// A moulding along x: the section runs from its lower edge to its upper one.
export const course=(x0,x1,y,section)=>mould([[x1,y],[x0,y]],section,{caps:true})
export const CROWN=[[0,0],[0,.04],[.03,.045],[.05,.09],[.09,.1],[.12,.17],[.16,.18],[.2,.25],[.25,.25],[.25,0]]
// The frame of an opening from its foot on the right, over the top, to the left.
const around=(half,y0,y1)=>[[half,y0],[half,y1],[-half,y1],[-half,y0]]
const CASE=[[0,0],[0,.035],[.02,.05],[.075,.05],[.09,.032],[.12,.032],[.12,0]]

// A panel with a sloping edge and a raised field.
export function fielded(b,finish,x,y,w,h,z,raise=.012,slope=.032){
  b.add(finish,mould(rect(x,y,w,h),[[0,z],[-slope,z+raise]],{closed:true}),plate(rect(x,y,w-slope*2,h-slope*2),z,z+raise,{rim:false}))
}
// One leaf with slats, its back at z=0. The first hinge side is -x.
export const shutter=(w,h,fine)=>build(b=>{
  const t=.045,st=.055
  if(!fine){b.add(F.OWN,box(0,0,t/2,w,h,t,{skip:'b'}));return}
  for(const s of two)b.add(F.OWN,box(s*(w/2-st/2),0,t/2,st,h,t,{skip:'b'}))
  const rails=[-h/2+.05,-h*.08,h/2-.04],inner=w-st*2
  rails.forEach((y,i)=>b.add(F.OWN,box(0,y,t/2,inner,i?.08:.1,t-.004,{skip:'blr'})))
  b.add(F.OWN,box(0,0,.006,inner,h-.1,.004,{skip:'blrtu'}))
  for(const [lo,hi] of [[rails[0]+.05,rails[1]-.04],[rails[1]+.04,rails[2]-.04]]){
    const n=Math.round((hi-lo)/.075)
    for(let i=0;i<n;i++){
      const y=lo+(i+.5)*(hi-lo)/n
      b.add(F.OWN,box(0,0,0,inner,.052,.007,{skip:'lrbtu'}).turned(0,-.75).moved(0,y,.026))
    }
  }
})
const hinges=(b,x,s,y0,y1)=>{
  for(const y of [y0,y1])b.add(F.DARK_STEEL,box(x+s*.1,y,.048,.2,.028,.007,{skip:'b'}),rod([x,y-.035,.03],[x,y+.035,.03],.011,6,true),ball(x+s*.205,y,.048,.016,6,4,.6))
}
// Earth, leaves that hang over the board, and blossoms in the colour of the part.
export const flowerBox=(w=1.36,fine=true,seed=2)=>build(b=>{
  const rng=dice(seed),d=.24
  if(!fine){
    b.add(F.WOOD,box(0,.11,d/2,w,.2,d,{skip:'b'}))
    for(let i=0;i<7;i++)b.add(i%2?F.LEAF:F.OWN,gem(((i+.5)/7-.5)*w,.25+(i%3)*.03,d/2+(i%2?.02:.05),.13,.1))
    return
  }
  for(const y of [.055,.15])b.add(F.WOOD,box(0,y,d-.01,w,.085,.02,{bevel:.004}))
  for(const s of two)b.add(F.WOOD,box(s*(w/2-.01),.1,d/2,.02,.18,d-.02,{bevel:.004}))
  b.add(F.SOIL,box(0,.175,d/2,w-.04,.02,d-.03,{skip:'ulrfb'}))
  for(const x of [-w*.33,w*.33])b.add(F.DARK_STEEL,bar([x,0,0],[x,0,d+.01],.025,.012),bar([x,0,d+.012],[x,.13,d+.012],.025,.01),bar([x,-.16,.006],[x,-.01,d*.8],.016,.012))
  for(let i=0;i<46;i++){
    const x=(rng()-.5)*(w-.06),z=d*(.25+.75*rng()),out=rng(),y=.18+rng()*.09
    b.add(F.LEAF,blade(x,y,z,.1+rng()*.09,.065,(rng()-.5)*2.6,out<.45?-.5-rng()*.6:.35+rng()*.9))
  }
  for(let i=0;i<17;i++){
    const x=((i+.5)/17-.5)*(w-.1)+(rng()-.5)*.05,low=i%4===1,y=low?.12+rng()*.04:.29+rng()*.1,z=low?d+.05:d*(.4+.55*rng()),r=.034+rng()*.012
    if(!low)b.add(F.LEAF,rod([x,.19,d*.5],[x,y,z],.004,3))
    for(let k=0;k<5;k++)b.add(F.OWN,blade(x,y,z,r*1.5,r*1.25,k/5*TAU+i,low?-.1:.4))
    b.add(F.YELLOW,gem(x,y+.012,z+.006,.011))
  }
})

// A window of a small house: case, sill, glazing bars, shutters and flowers. The
// panes themselves are those of the facade.
function sash(b,x,y0,y1,half,fine,{leaves=true,flowers=0,color=F.CREAM}={}){
  const w=.43,h=y1-y0+.06,mid=(y0+y1)/2
  const put=(what,at)=>b.put(what,at)
  if(!fine){
    b.add(color,box(x,y0-.05,.08,half*2+.34,.1,.17,{skip:'b'}),box(x,y1+.1,.05,half*2+.3,.16,.1,{skip:'b'}))
    if(leaves)for(const s of two)put(shutter(w,h,false),{x:x+s*(half+.13+w/2),y:mid})
    return
  }
  put(build(c=>{
    c.add(color,mould(around(half,y0,y1),CASE))
    c.add(F.STONE,box(0,y0-.045,.085,half*2+.36,.07,.18,{bevel:.01}),box(0,y0-.095,.05,half*2+.28,.035,.1,{skip:'b'}))
    for(const s of two)c.add(F.STONE,box(s*(half-.05),y0-.16,.045,.08,.12,.09,{bevel:.012}))
    c.add(color,course(-half-.15,half+.15,y1+.12,[[0,0],[0,.04],[.03,.05],[.045,.1],[.075,.1],[.09,0]]))
    // Sash bars, slender as they are: one upright and three across.
    const z=.012
    c.add(F.WHITE,box(0,mid,z,.024,y1-y0,.02,{skip:'btu'}),box(0,mid+.02,z+.004,half*2,.045,.03,{skip:'blr'}))
    for(const t of [.26,.76])c.add(F.WHITE,box(0,mix(y0,y1,t),z,half*2,.022,.02,{skip:'blr'}))
    for(const s of two)c.add(F.WHITE,box(s*(half-.018),mid,z,.036,y1-y0,.03,{skip:'btu'}))
    c.add(F.WHITE,box(0,y0+.03,z,half*2,.06,.032,{skip:'blr'}),box(0,y1-.02,z,half*2,.04,.03,{skip:'blr'}))
  }),{x})
  if(leaves)for(const s of two){
    put(shutter(w,h,true),{x:x+s*(half+.13+w/2),y:mid,z:.012})
    hinges(b,x+s*(half+.125),s,mid-h*.36,mid+h*.36)
    // The iron that holds an open leaf to the wall.
    b.add(F.DARK_STEEL,iron(spiral(x+s*(half+.13+w-.05),y0-.02,.012,.035,0,s*TAU*.8,10),.01,.06,.068))
  }
  if(flowers)put(flowerBox(half*2+.2,true,flowers),{x,y:y0-.02,z:.03},{[F.OWN]:flowers%2?F.RED:F.ORANGE})
}
export const EIGHTH=8.3/8
const HALF=.375

// The door of a small house with the three windows beside it. OWN is the colour of
// the door and the shutters. `hand` tells on which side the longer wall is.
export const houseDoor=(hand,fine)=>build(b=>{
  const S=F.STONE,C=F.CREAM
  for(const [i,k] of [-4,-2,2].entries())sash(b,hand*k*EIGHTH,1.16,3.36,HALF,fine,{flowers:i===1?3:i===2?6:0})
  if(!fine){
    b.add(C,box(0,1.78,.06,1.62,3.56,.16,{skip:'bu'}))
    b.add(F.OWN,box(0,1.45,.142,1.06,2.1,.02,{skip:'bu'}))
    b.add(F.TERRACOTTA,box(0,0,0,1.9,.09,.8).turned(0,.28).moved(0,3.42,.4))
    b.add(S,box(0,.32,.35,1.5,.2,.7,{skip:'bu'}))
    return
  }
  // Pilasters on plinths, a cornice, and an arch over the fanlight.
  for(const s of two){
    b.add(C,box(s*.69,1.72,.06,.2,2.5,.12,{bevel:.008}),box(s*.69,.42,.08,.25,.16,.16,{bevel:.012}),box(s*.69,3.02,.08,.25,.05,.16,{bevel:.012}),box(s*.69,3.1,.075,.22,.09,.15,{bevel:.01}))
    for(const e of [-.05,0,.05])b.add(F.GAP,box(s*.69+e,1.7,.1205,.014,2.1,.001,{skip:'btulr'}))
  }
  b.add(C,box(0,3.2,.07,1.62,.12,.14,{bevel:.006}),course(-.82,.82,3.26,CROWN.map(([o,z])=>[o*.6,z*.72+.06])))
  b.add(C,box(0,2.555,.1,1.12,.09,.13,{bevel:.012}),mould(around(.56,.42,3.12),[[0,0],[0,.09],[.03,.1],[.03,0]]))
  // Bars of the fanlight stand before the lit pane: a fan of five and a hoop.
  for(let k=1;k<5;k++){const a=k/5*Math.PI;b.add(F.WHITE,bar([Math.cos(a)*.1,2.6+Math.sin(a)*.09,.185],[Math.cos(a)*.52,2.6+Math.sin(a)*.42,.185],.018,.016,{up:[0,0,1]}))}
  b.add(F.WHITE,iron(arc(0,2.6,.1,0,Math.PI,8),.018,.175,.193),iron(arc(0,2.6,.3,0,Math.PI,12).map(([x,y])=>[x*1.2,y]),.016,.177,.191))
  // The leaf: frame, six raised panels, brass at the height of a hand.
  b.add(F.OWN,box(0,1.475,.06,1.04,2.1,.06,{skip:'b'}))
  for(const s of two)for(const [y,h] of [[.86,.62],[1.62,.68],[2.24,.36]])fielded(b,F.OWN,s*.245,y,.38,h,.0905,.014,.034)
  b.add(F.BRASS,box(0,1.24,.096,.26,.055,.01,{bevel:.003}),box(0,.5,.093,.98,.12,.004,{skip:'b'}),ball(.44,1.28,.14,.032,10,6),rod([.44,1.28,.09],[.44,1.28,.14],.012,8),box(.44,1.28,.094,.05,.14,.006,{bevel:.002}))
  b.add(F.GAP,box(0,1.243,.1015,.2,.012,.001,{skip:'btulr'}))
  b.add(F.BRASS,pipe(arc(0,1.88,.05,-Math.PI*1.1,Math.PI*.1,10).map(([x,y])=>[x,y,.125]),.008,6),ball(0,1.93,.115,.022,8,5))
  for(const y of [.7,1.5,2.3])b.add(F.STEEL,rod([-.525,y-.05,.095],[-.525,y+.05,.095],.009,6,true))
  // Two worn steps, a scraper for boots and a mat.
  b.add(S,box(0,.32,.35,1.6,.2,.7,{bevel:.022}),box(0,.43,.19,1.3,.03,.34,{bevel:.01}))
  b.add(F.CARPET,box(0,.427,.47,.7,.018,.38,{bevel:.004}))
  b.add(F.DARK_STEEL,bar([-1.0,.22,.2],[-1.0,.42,.2],.018,.018),bar([-1.0,.22,.5],[-1.0,.42,.5],.018,.018),bar([-1.0,.38,.2],[-1.0,.38,.5],.008,.05),ball(-1,.44,.2,.02,6,4),ball(-1,.44,.5,.02,6,4))
  // The hood on two carved brackets, with courses of tiles.
  for(const s of two)b.put(build(c=>c.add(C,plate([[0,0],[.05,.02],[.09,.12],[.2,.2],[.24,.3],[.44,.36],[.62,.38],[.62,.44],[0,.44]],-.045,.045,{back:true}),plate(circle(.12,.27,.05,10),.045,.055),plate(circle(.12,.27,.05,10).map(([x,y])=>[x,y]),-.055,-.045,{back:true}))),{x:s*.72,y:3.0,z:0,yaw:-Math.PI/2})
  for(let k=0;k<4;k++)for(let i=0;i<9;i++)b.add(F.TERRACOTTA,box(0,0,0,.215,.02,.26,{bevel:.007}).turned(0,.3).moved((i-4)*.222+(k%2?.05:-.05),3.42+.075*(3-k)*.92+.02,.14+k*.21))
  b.add(C,box(0,3.4,.86,2.04,.05,.04,{bevel:.006}).turned(0,0),bar([-.98,3.6,.06],[-.98,3.38,.86],.04,.07),bar([.98,3.6,.06],[.98,3.38,.86],.04,.07))
  // Number, bell pull, a lamp of its own and the pipe of the gutter beside it.
  b.add(F.BLUE,plate(circle(1.02*hand,1.98,.1,16).map(([x,y])=>[mix(1.02*hand,x,1.25),y]),0,.012))
  b.add(F.WHITE,mould(circle(1.02*hand,1.98,.088,16).map(([x,y])=>[mix(1.02*hand,x,1.25),y]),[[0,.013],[.006,.013]],{closed:true}))
  b.add(F.WHITE,iron([[1.02*hand-.05,1.94],[1.02*hand-.05,2.02]],.013,.012,.014),iron([[1.02*hand+.005,2.02],[1.02*hand+.05,2.02],[1.02*hand+.02,1.94]],.013,.012,.014))
  b.put(wallLantern(),{x:-1.04*hand,y:2.42})
})
// A small lantern on a scroll. Its glass is frosted, the light of the door is above.
export const wallLantern=()=>build(b=>{
  const D=F.DARK_STEEL
  b.add(D,box(0,.1,.01,.09,.24,.02,{bevel:.006}))
  b.put(build(c=>c.add(D,iron(spiral(.13,.13,.1,.03,Math.PI,-Math.PI*.9,20),.012,-.007,.007),iron([[0,.04],[.1,.05],[.21,.19],[.24,.24]],.014,-.008,.008))),{yaw:-Math.PI/2})
  const z=.24
  b.add(D,turned([[0,.24],[.02,.22],[.1,.17],[.115,.15],[.115,.14],[0,.14]],6).moved(0,0,z),turned([[0,-.17],[.02,-.15],[.05,-.13],[.055,-.12],[0,-.12]],6).moved(0,0,z),ball(0,.255,z,.02,6,4))
  b.add(F.CERAMIC,turned([[.05,-.12],[.09,.14]],6).moved(0,0,z))
  for(let k=0;k<6;k++){const a=k/6*TAU;b.add(D,rod([Math.sin(a)*.052,-.12,z+Math.cos(a)*.052],[Math.sin(a)*.093,.14,z+Math.cos(a)*.093],.007,4))}
})
// The storey above: a string course, and four windows when one stands before it.
export const houseUpper=fine=>build(b=>{
  for(const [i,k] of [-3,-1,1,3].entries())sash(b,k*EIGHTH,4.66,7.2,HALF,fine,{flowers:fine&&i%2?i+4:0})
  if(!fine)b.add(F.CREAM,box(0,3.94,.06,8.3,.18,.14,{skip:'b'}))
  else b.add(F.CREAM,course(-4.15,4.15,3.84,[[0,0],[0,.05],[.03,.07],[.06,.12],[.1,.13],[.14,.13],[.18,.06],[.18,0]]))
})
// The foot of the wall in two courses of stone, with a grating for the cellar.
export const socle=fine=>build(b=>{
  if(!fine){b.add(F.OWN,box(0,.52,0,8.3,1.04,.08,{skip:'bu'}));return}
  for(let row=0;row<2;row++)for(let i=0;i<10;i++){
    const w=.83,x=(i-4.5)*w+(row?w*.24:-w*.24)
    b.add(F.OWN,box(Math.max(-4.15+w*.3,Math.min(4.15-w*.3,x)),.24+row*.5,0,w-.012,.488,.08+((i*7+row*3)%4)*.006,{bevel:.014}))
  }
  b.add(F.OWN,course(-4.15,4.15,.99,[[0,0],[0,.065],[.03,.075],[.055,.03],[.055,0]]))
  for(const x of [-2.1,2.1]){
    b.add(F.GAP,box(x,.6,.046,.62,.3,.004,{skip:'b'}))
    for(let k=0;k<7;k++)b.add(F.DARK_STEEL,rod([x-.27+k*.09,.45,.056],[x-.27+k*.09,.75,.056],.009,5))
    b.add(F.STONE,mould(rect(x,.6,.62,.3),[[0,.045],[0,.065],[.07,.065],[.07,.04]],{closed:true}))
  }
})
// Corner stones, long and short in turn.
export const quoins=(h,drain,fine)=>build(b=>{
  if(!fine){b.add(F.OWN,box(0,h/2,0,.3,h,.4,{skip:'u'}));return}
  const n=Math.round(h/.42)
  for(let i=0;i<n;i++)b.add(F.OWN,box(0,(i+.5)*h/n,i%2?.004:.012,i%2?.3:.4,h/n-.014,i%2?.4:.42,{bevel:.018}))
  if(!drain)return
  // The rain pipe comes down beside them.
  b.add(F.GALVANISED,rod([.29,.3,.27],[.29,h-.1,.27],.045,8),pipe([[.29,.32,.27],[.29,.26,.28],[.29,.22,.36]],.045,8))
  for(let y=.9;y<h;y+=1.5)b.add(F.GALVANISED,turned(crisp([[.05,-.04],[.058,-.035],[.058,.035],[.05,.04]]),8).moved(.29,y,.27),box(.29,y,.215,.03,.02,.06))
})

// ---- the tall houses: a bay of 5.2 m with two windows

const W=1.3
export const bayTrim=fine=>build(b=>{
  for(const s of two){
    const x=s*W
    if(!fine){b.add(F.OWN,box(x,.6,.08,1.66,.13,.34,{skip:'b'}),box(x,3.6,.055,1.7,.22,.26,{skip:'b'}));continue}
    b.add(F.OWN,box(x,.625,.1,1.72,.07,.22,{bevel:.014}),box(x,.565,.06,1.6,.06,.14,{bevel:.012}))
    for(const e of two){
      // Consoles under the sill and under the hood, drawn from the side.
      b.put(build(c=>c.add(F.OWN,plate([[0,0],[.03,.01],[.05,.07],[.1,.12],[.14,.2],[0,.2]],-.05,.05,{back:true}))),{x:x+e*.62,y:.34,yaw:-Math.PI/2})
      b.put(build(c=>c.add(F.OWN,plate([[0,0],[.045,.015],[.06,.08],[.1,.14],[.15,.22],[.16,.28],[0,.28]],-.055,.055,{back:true}))),{x:x+e*.8,y:3.36,yaw:-Math.PI/2})
    }
    b.add(F.OWN,box(x,3.57,.045,1.52,.17,.09,{bevel:.01}),course(x-.92,x+.92,3.64,CROWN.map(([o,z])=>[o*.62,z*.72+.02])))
    b.add(F.OWN,plate([[x-.1,3.46],[x+.1,3.46],[x+.14,3.7],[x-.14,3.7]],0,.13),plate([[x-.055,3.5],[x+.055,3.5],[x+.08,3.66],[x-.08,3.66]],.13,.145))
  }
})
export const bayShutters=fine=>build(b=>{
  for(const s of two)for(const e of two){
    const x=s*W+e*.98,y=2.08
    b.put(shutter(.46,2.72,fine),{x,y,z:.012})
    if(!fine)continue
    hinges(b,s*W+e*.755,e,y-1,y+1)
    b.add(F.DARK_STEEL,iron(spiral(x+e*.19,.66,.014,.04,0,e*TAU*.8,10),.011,.06,.07))
  }
})
export const cornice=fine=>build(b=>{
  // The top of the wall: a board, dentils, consoles and the gutter on the crown.
  if(!fine){
    b.add(F.OWN,box(0,3.62,.12,5.22,.2,.28,{skip:'b'}),box(0,3.88,.28,5.24,.26,.62,{skip:'b'}))
    for(let i=0;i<5;i++)b.add(F.OWN,box((i-2)*1.04,3.68,.24,.2,.22,.46,{skip:'bt'}))
    return
  }
  b.add(F.OWN,course(-2.61,2.61,3.4,[[0,0],[0,.05],[.03,.06],[.05,.035],[.24,.035],[.26,.08],[.3,.09],[.3,0]]))
  b.add(F.OWN,course(-2.62,2.62,3.76,[[0,0],[0,.5],[.04,.52],[.06,.56],[.12,.58],[.16,.6],[.16,.0]]))
  for(let i=0;i<26;i++)b.add(F.OWN,box((i-12.5)*.2,3.645,.13,.11,.1,.09,{skip:'bt'}))
  for(let i=0;i<5;i++){
    b.put(build(c=>{
      c.add(F.OWN,plate([[0,0],[.06,.0],[.1,.05],[.12,.12],[.2,.17],[.34,.2],[.42,.22],[.46,.27],[.46,.33],[0,.33]],-.085,.085,{back:true}))
      for(const z of two)c.add(F.OWN,plate(circle(.08,.22,.045,10),z>0?.085:-.1,z>0?.1:-.085,{back:true}))
    }),{x:(i-2)*1.04,y:3.43,yaw:-Math.PI/2})
    if(i<4)fielded(b,F.OWN,(i-1.5)*1.04,3.545,.72,.13,.036,.01,.02)
  }
  // Half a pipe on brackets, open to the sky.
  const half=arc(.62,3.98,.075,Math.PI,TAU,8)
  b.put(build(c=>c.add(F.GALVANISED,plate([...half,...arc(.62,3.98,.066,TAU,Math.PI,8)],-2.6,2.6,{back:true}))),{yaw:-Math.PI/2})
  for(let i=0;i<6;i++)b.put(build(c=>c.add(F.DARK_STEEL,iron([[.52,3.93],...arc(.62,3.98,.083,Math.PI,TAU,7),[.705,4.02]],.01,-.012,.012))),{x:(i-2.5)*.9,yaw:-Math.PI/2})
})

// ---- the shops

// Board for the name with its cornice, and what is under the window (`riser`).
export const shopBoard=fine=>build(b=>{
  if(!fine){b.add(F.OWN,box(0,3.3,.12,5.16,.6,.26,{skip:'b'}));b.add(F.CREAM,box(0,3.68,.18,5.22,.16,.44,{skip:'b'}));return}
  b.add(F.OWN,box(0,3.3,.11,5.16,.6,.24,{skip:'b'}),mould(rect(0,3.3,4.7,.5),[[0,.23],[0,.262],[-.025,.27],[-.05,.25],[-.06,.23]],{closed:true}))
  b.add(F.CREAM,course(-2.62,2.62,3.6,[[0,0],[0,.27],[.03,.28],[.05,.33],[.09,.34],[.12,.4],[.17,.41],[.17,0]]))
  for(let i=0;i<30;i++)b.add(F.CREAM,box((i-14.5)*.172,3.625,.3,.09,.055,.07,{skip:'bt'}))
  for(const s of two){
    // A carved console closes the board at either end.
    b.put(build(c=>{
      c.add(F.CREAM,plate([[0,0],[.1,.0],[.16,.05],[.17,.14],[.24,.22],[.3,.36],[.42,.44],[.43,.6],[0,.6]],-.1,.1,{back:true}))
      for(const z of two)c.add(F.CREAM,plate(circle(.28,.5,.07,12),z>0?.1:-.115,z>0?.115:-.1,{back:true}),plate(circle(.1,.08,.05,10),z>0?.1:-.115,z>0?.115:-.1,{back:true}))
    }),{x:s*2.46,y:3.02,yaw:-Math.PI/2})
  }
  // A rail with lamps shines on what lies in the window.
  b.add(F.DARK_STEEL,box(0,2.985,.24,4.3,.03,.06,{skip:'t'}))
  for(let i=0;i<5;i++)b.add(F.DARK_STEEL,turned([[.02,2.975],[.05,2.955],[.06,2.93]],10).moved((i-2)*.9,0,.25))
})
export const shopLamps=()=>build(b=>{for(let i=0;i<5;i++)b.add(F.OWN,ball((i-2)*.9,2.925,.25,.045,8,5))})
export const shopRiser=fine=>build(b=>{
  if(!fine){b.add(F.OWN,box(0,.24,.05,5.16,.48,.14,{skip:'bu'}));return}
  b.add(F.OWN,box(0,.25,.05,5.16,.46,.12,{skip:'bu'}),box(0,.05,.075,5.16,.1,.13,{bevel:.01}))
  for(let i=0;i<4;i++)fielded(b,F.OWN,(i-1.5)*1.16,.28,1.02,.26,.1105,.018,.035)
  b.add(F.OWN,box(0,.475,.085,5.16,.05,.17,{bevel:.012}))
  b.add(F.BRASS,box(0,.503,.13,4.9,.008,.03,{skip:'u'}))
})
// Cloth on two folding arms. The part leans, so the model is built upright here
// and turned into its frame by the list in east.mjs.
export const awning=fine=>build(b=>{
  const n=9,w=4.9,top=[3.24,.3],low=[2.74,1.82],sw=w/n
  for(let i=0;i<n;i++){
    const x0=(i-n/2)*sw,own=i%2?F.CREAM:F.OWN,at=(u,v)=>[x0+u*sw,mix(top[0],low[0],v)-(fine?.03*Math.sin(v*Math.PI):0),mix(top[1],low[1],v)]
    b.add(own,cloth([0,1],span(0,1,fine?5:1),at))
    b.add(own,plate(lobes(x0,x0+sw,low[0],2,.2,fine?6:2),low[1]-.004,low[1]+.004,{back:true,rim:false}))
    if(fine)b.add(i%2?F.OWN:F.CREAM,plate(lobes(x0,x0+sw,low[0],2,.2,6).slice(2).concat(lobes(x0,x0+sw,low[0]+.02,2,.2,6).slice(2).reverse()),low[1]+.004,low[1]+.007,{rim:false}))
  }
  if(!fine)return
  b.add(F.ALUMINIUM,bar([-w/2,low[0]-.005,low[1]],[w/2,low[0]-.005,low[1]],.05,.04),rod([-w/2-.03,3.25,.24],[w/2+.03,3.25,.24],.06,10,true))
  for(const s of two){
    const a=[s*2.1,3.1,.26],k=[s*1.35,2.92,.98],e=[s*2.0,2.72,1.78]
    b.add(F.ALUMINIUM,bar(a,k,.045,.05),bar(k,e,.04,.045),ball(...k,.04,8,5),ball(...a,.045,8,5))
    b.add(F.DARK_STEEL,box(s*2.1,3.12,.2,.12,.2,.06,{bevel:.008}),box(s*(w/2+.02),3.25,.21,.03,.17,.16,{bevel:.01}))
  }
  // The eye for the crank.
  b.add(F.STEEL,rod([2.3,3.18,.26],[2.3,2.96,.3],.008,5),pipe(circle(2.3,2.93,.03,8).map(([x,y])=>[x,y,.31]),.007,5,{closed:true}))
})
// A board with a gilt rim on a bracket of scrolls. It looks along x, z is out.
export const bladeSign=fine=>build(b=>{
  const outline=()=>{
    const w=.5,h=.43,r=.1
    return [[-w+r,-h],[-.12,-h],[0,-h-.05],[.12,-h],[w-r,-h],...arc(w,-h,r,Math.PI,Math.PI/2,4),[w,h-r],...arc(w,h,r,-Math.PI/2,-Math.PI,4),[.16,h],[0,h+.06],[-.16,h],...arc(-w,h,r,0,-Math.PI/2,4),[-w,-h+r],...arc(-w,-h,r,Math.PI/2,0,4)]
  }
  b.put(build(c=>{
    if(!fine){c.add(F.OWN,box(0,0,0,1,.86,.1));c.add(F.DARK_STEEL,box(-.11,.52,0,1.1,.05,.05));return}
    const o=outline(),D=F.DARK_STEEL
    c.add(F.OWN,plate(o,-.035,.035,{back:true}))
    c.add(F.BRASS,mould(o,[[0,-.045],[0,.045],[-.012,.052],[-.034,.045],[-.034,.034]],{closed:true}),mould(o,[[-.034,-.034],[-.034,-.045],[-.012,-.052],[0,-.045]],{closed:true}))
    // x runs out from the wall, which is at -.68.
    c.add(D,iron([[-.68,.62],[.52,.62]],.028,-.014,.014),ball(.54,.62,0,.035,8,6),turned([[.02,.0],[.03,.03],[.0,.1]],8).turned(2,-Math.PI/2).moved(.55,.62,0),box(-.67,.5,0,.02,.62,.1,{bevel:.006}))
    c.add(D,iron(spiral(-.36,.88,.22,.03,-Math.PI/2,-Math.PI/2-TAU*1.4,34),.02,-.01,.01),iron(spiral(.02,.79,.14,.02,-Math.PI/2,-Math.PI/2+TAU*1.4,28),.018,-.009,.009),iron([[-.66,.2],[-.6,.36],[-.42,.52],[-.2,.605]],.022,-.011,.011))
    for(let k=0;k<3;k++)c.add(D,blade(.26+k*.05,.63+k*.03,0,.12,.05,Math.PI/2,.5+k*.35))
    for(const x of [-.34,.34]){
      c.add(D,pipe(circle(x,.585,.03,8).map(([a,y])=>[a,y,0]),.007,5,{closed:true}),pipe(circle(0,0,.028,8).map(([a,y])=>[x,.535+y,a]),.007,5,{closed:true}),pipe(circle(x,.48,.03,8).map(([a,y])=>[a,y,0]),.007,5,{closed:true}))
    }
    for(const y of [.25,.72])for(const z of [-.032,.032])c.add(F.STEEL,gem(-.655,y,z,.012))
  }),{yaw:-Math.PI/2})
})
// Two arms for lanterns of paper, with what hangs on the lanterns.
export const lanternArms=fine=>build(b=>{
  const D=F.DARK_STEEL
  for(const s of two)b.put(build(c=>{
    c.add(D,rod([0,3.02,.08],[0,3.02,.8],.018,fine?6:4,true))
    c.add(F.BLACK,turned(crisp([[0,2.93],[.09,2.93],[.1,2.9],[.1,2.86],[0,2.86]]),fine?14:6).moved(0,0,.62),turned(crisp([[0,2.36],[.09,2.36],[.1,2.39],[.1,2.42],[0,2.42]]),fine?14:6).moved(0,0,.62))
    if(!fine)return
    c.add(D,box(0,3.02,.02,.09,.2,.03,{bevel:.006}),ball(0,3.02,.82,.028,8,5))
    c.put(build(e=>e.add(D,iron(spiral(.26,3.13,.1,.02,-Math.PI/2,-Math.PI/2+TAU*1.3,24),.014,-.008,.008),iron([[.04,2.88],[.12,2.93],[.3,3.0]],.014,-.008,.008))),{yaw:-Math.PI/2})
    c.add(F.BLACK,rod([0,3.0,.62],[0,2.92,.62],.006,4))
    c.add(F.BRASS,turned([[.1,2.435],[.108,2.425],[.1,2.415]],14).moved(0,0,.62),turned([[.1,2.865],[.108,2.855],[.1,2.845]],14).moved(0,0,.62))
    c.add(F.RED,ball(0,2.32,.62,.026,8,5),turned([[.02,2.3],[.03,2.25],[.042,2.04],[0,2.05]],10).moved(0,0,.62),rod([0,2.36,.62],[0,2.32,.62],.006,4))
    c.add(F.YELLOW,turned([[.026,2.275],[.031,2.265],[.026,2.255]],8).moved(0,0,.62))
  }),{x:s*2.28})
})
// Two leaves with glass between their rails, side posts and a light above.
export const shopDoor=fine=>build(b=>{
  const O=F.OWN,z=.02
  if(!fine){
    b.add(O,box(0,1.5,z,.14,3,.08),box(0,2.42,z,3.2,.1,.08))
    for(const s of two)b.add(O,box(s*1.62,1.5,0,.2,3,.2,{skip:'b'}),box(s*.82,.42,z,1.36,.8,.06,{skip:'b'}))
    return
  }
  for(const s of two){
    b.add(O,box(s*1.62,1.5,0,.18,3,.2,{bevel:.014}),box(s*1.62,.16,.01,.22,.32,.24,{bevel:.014}),box(s*1.62,2.9,.01,.22,.1,.24,{bevel:.014}))
    b.add(O,box(s*1.62,1.55,.105,.07,2.3,.014,{bevel:.005}))
    b.put(build(c=>{
      // One leaf, its hinges at x=1.5.
      const y0=.04,y1=2.36
      for(const x of [.09,1.45])c.add(O,box(x,(y0+y1)/2,z,.13,y1-y0,.055,{bevel:.007}))
      for(const [y,h] of [[.14,.2],[.86,.11],[2.3,.13]])c.add(O,box(.77,y,z,1.24,h,.052,{bevel:.007}))
      c.add(O,box(.77,.5,z-.005,1.24,.62,.03,{skip:'btulr'}))
      fielded(c,O,.77,.52,1.06,.46,z+.011,.018,.045)
      for(const x of [.44,1.1])c.add(O,box(x,1.58,z,.024,1.34,.03,{skip:'btu'}))
      c.add(O,box(.77,1.86,z,1.24,.024,.03,{skip:'blr'}))
      c.add(F.BRASS,box(.77,.13,z+.028,1.18,.14,.004,{skip:'b'}),pipe([[.1,1.02,z+.03],[.1,1.03,z+.085],[.1,1.42,z+.085],[.1,1.43,z+.03]],.012,8),box(.1,.94,z+.03,.05,.09,.006,{bevel:.002}))
      for(const y of [.35,1.2,2.1])c.add(F.STEEL,rod([1.525,y-.055,z+.03],[1.525,y+.055,z+.03],.011,6,true))
      c.add(F.STEEL,box(1.1,2.3,z+.045,.24,.06,.045,{bevel:.006}),bar([1.0,2.3,z+.07],[1.38,2.38,z+.07],.014,.014))
      // The light above the leaf with a cross of bars.
      c.add(O,box(.77,2.68,z,.03,.46,.03,{skip:'btu'}),box(.4,2.68,z,.02,.46,.03,{skip:'btu'}),box(1.14,2.68,z,.02,.46,.03,{skip:'btu'}))
    }),{sx:s})
  }
  b.add(O,box(0,2.41,z,3.1,.1,.1,{bevel:.012}),box(0,2.94,z,3.1,.08,.1,{bevel:.01}),box(0,2.68,z,.09,.46,.07,{bevel:.008}))
  b.add(F.BRASS,box(0,.012,.03,3.06,.024,.14,{bevel:.006}))
})
// A bay window over the door, a storey high, on a foot and under a roof of its own.
const BOW=[[-1.25,0],[-1.25,.62],[-.86,.92],[.86,.92],[1.25,.62],[1.25,0]]
export const oriel=fine=>build(b=>{
  const O=F.OWN
  if(!fine){
    b.add(O,box(0,2,.46,2.5,3.5,.9,{skip:'b'}))
    b.add(F.WINDOW,box(0,2.15,.92,2.1,2.3,.02,{skip:'b'}))
    for(const s of two)b.add(F.WINDOW,box(s*1.256,2.15,.48,.02,2.3,.6,{skip:s>0?'l':'r'}))
    b.add(O,box(0,2.15,.935,.1,2.3,.03,{skip:'b'}),box(0,2.62,.935,2.1,.08,.03,{skip:'b'}))
    return
  }
  // Each side of the bay as a flat field of its own, turned into place.
  for(let i=0;i<5;i++){
    const [x0,z0]=BOW[i],[x1,z1]=BOW[i+1],w=Math.hypot(x1-x0,z1-z0),yaw=Math.atan2(-(z1-z0),x1-x0),at={x:(x0+x1)/2,z:(z0+z1)/2,yaw}
    b.put(build(c=>{
      const n=w>1?3:1,p=w/n
      c.add(O,box(0,.62,-.03,w,.74,.06,{skip:'blr'}),box(0,3.62,-.03,w,.26,.06,{skip:'blr'}))
      for(let k=0;k<n;k++){
        const x=(k-(n-1)/2)*p
        fielded(c,O,x,.64,p-.16,.5,.0005,.022,.04)
        c.add(F.WINDOW,box(x,2.24,-.045,p-.08,2.5,.004,{skip:'btulr'}))
        c.add(O,mould(rect(x,2.24,p-.1,2.46),[[0,-.045],[0,.01],[.05,.02],[.05,-.04]],{closed:true}))
        c.add(F.WHITE,box(x,2.62,-.022,p-.1,.05,.03,{skip:'blr'}),box(x,1.8,-.025,.02,1.6,.022,{skip:'btu'}),box(x,3.05,-.025,.02,.82,.022,{skip:'btu'}),box(x,1.8,-.025,p-.1,.02,.022,{skip:'blr'}))
      }
      c.add(O,course(-w/2,w/2,.95,[[0,0],[0,.05],[.04,.08],[.06,.08],[.06,0]]),course(-w/2,w/2,3.72,[[0,0],[0,.03],[.04,.05],[.07,.12],[.12,.13],[.12,0]]),course(-w/2,w/2,.24,[[0,0],[0,.05],[.05,.02],[.05,0]]))
    }),at)
    // A slender column on every corner.
    if(i)b.add(O,turned([[.06,.24],[.06,.34],[.045,.4],[.045,3.4],[.065,3.5],[.065,3.72]],8).moved(x0,0,z0))
  }
})
// The foot narrows downwards to a carved knob, the roof is sheet copper with seams.
const bowed=(y0,k0,y1,k1)=>{
  const list=[]
  for(let i=0;i<5;i++){
    const [a,b]=[BOW[i],BOW[i+1]],at=([x,z],k,y)=>[x*k,y,z*k]
    list.push([at(a,k0,y0),at(b,k0,y0),at(b,k1,y1),at(a,k1,y1)])
  }
  return list
}
const skin=(b,finish,quads)=>{for(const [p,q,r,s] of quads){const u=q.map((v,i)=>v-p[i]),v=s.map((x,i)=>x-p[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,m=n.map(x=>x/l);const at=p=>[...p,...m,0,0,0,0];b.add(finish,quad(at(p),at(q),at(r),at(s)))}}
const quad=(a,b,c,d)=>{const m=new Mesh();m.quad(a,b,c,d);return m}
export const orielFoot=fine=>build(b=>{
  skin(b,F.OWN,bowed(-.36,.42,-.14,.74))
  skin(b,F.OWN,bowed(-.14,.74,.02,.97))
  skin(b,F.OWN,bowed(.02,1.03,.24,1.03))
  if(!fine)return
  skin(b,F.OWN,bowed(-.6,.1,-.36,.42))
  b.add(F.OWN,ball(0,-.64,.06,.075,10,6),turned([[0,-.86],[.03,-.8],[.02,-.72],[.05,-.68]],8).moved(0,0,.06))
  for(const s of two)b.put(build(c=>c.add(F.OWN,plate([[0,-.7],[.06,-.66],[.1,-.5],[.3,-.36],[.42,-.18],[.7,-.05],[.74,.02],[0,.02]],-.05,.05,{back:true}))),{x:s*.9,yaw:-Math.PI/2})
})
export const orielRoof=fine=>build(b=>{
  const P=F.PATINA
  skin(b,P,bowed(3.84,1.12,3.88,1.12));skin(b,P,bowed(3.88,1.12,4.12,.7));skin(b,P,bowed(4.12,.7,4.42,.16))
  if(fine)for(let i=1;i<5;i++){const [x,z]=BOW[i];b.add(P,pipe([[x*1.12,3.885,z*1.12],[x*.7,4.125,z*.7],[x*.16,4.425,z*.16]],.016,5))}
  if(fine)for(const x of [-.45,0,.45])b.add(P,pipe([[x*1.12,3.885,.92*1.12],[x*.7,4.125,.92*.7],[x*.16,4.425,.92*.16]],.012,5))
})
export const downpipe=fine=>build(b=>{
  const G=F.GALVANISED
  b.add(G,rod([0,0,0],[0,4,0],.05,fine?10:6))
  if(!fine)return
  for(const y of [.35,2.35])b.add(G,turned(crisp([[.052,-.05],[.064,-.045],[.064,.045],[.052,.05]]),10).moved(0,y,0),box(0,y-.09,-.07,.03,.03,.1),box(0,y-.09,-.115,.09,.05,.01))
})
// The band of stone between the shop and the storeys above it.
export const belt=fine=>build(b=>{
  if(!fine)b.add(F.OWN,box(0,0,0,5.22,.18,.3,{skip:'b'}))
  else b.add(F.OWN,course(-2.61,2.61,-.1,[[0,-.12],[0,.06],[.03,.08],[.05,.12],[.1,.15],[.14,.15],[.16,.12],[.2,.02],[.2,-.12]]))
})
