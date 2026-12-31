// What stands in the lanes and on the square of the old quarter: stalls and their
// goods, the cast-iron lanterns, strings over the lane, benches, casks, washing.
import {F,TAU,arc,ball,bar,blade,box,build,cloth,crisp,dice,gem,iron,lobes,mix,pipe,plate,pod,rod,span,spiral,turned,two} from './east-core.mjs'

// ---- a market stall, 3.2 x 2.3 m, its counter towards +z

const EAVE=1.13,PITCH=.33
const roofAt=z=>2.61-Math.abs(z)*PITCH
export const stall=fine=>build(b=>{
  const n=10,w=3.2/n
  // Striped canvas over two slopes, hanging a little between the rafters.
  for(let i=0;i<n;i++)for(const s of two){
    const x0=(i-n/2)*w,own=i%2?F.CREAM:F.OWN
    const at=(u,v)=>{const x=x0+u*w,z=s*v*EAVE,dip=fine?.035*Math.sin((x+1.6)/3.2*TAU)**2*Math.sin(v*Math.PI):0;return [x,roofAt(z)-dip,z]}
    b.add(own,cloth(span(0,1,fine?2:1),span(0,1,fine?4:1),at))
    // The valance with its lobes and a seam where it is sewn on.
    const lobe=plate(lobes(x0,x0+w,2.24,1,.27,fine?6:2),0,.012,{back:true,rim:false})
    b.add(own,s>0?lobe.moved(0,0,EAVE):lobe.turned(1,Math.PI).moved(2*x0+w,0,-EAVE))
  }
  for(const x of [-1.45,1.45])for(const z of [-.85,.85]){
    b.add(F.WOOD,box(x,1.14,z,.075,2.28,.075,{bevel:fine?.01:0,skip:'u'}))
    if(fine)b.add(F.DARK_STEEL,box(x,.06,z,.092,.12,.092,{skip:'u'}),bar([x,2.02,z*.98],[x*.8,2.24,z*.98],.04,.04))
  }
  if(fine){
    for(const s of two)b.add(F.WOOD,bar([-1.6,roofAt(EAVE)-.03,s*1.08],[1.6,roofAt(EAVE)-.03,s*1.08],.04,.05),bar([-1.52,2.24,s*.85],[1.52,2.24,s*.85],.05,.08))
    b.add(F.WOOD,bar([-1.6,2.57,0],[1.6,2.57,0],.05,.06))
    for(const x of [-1.45,0,1.45])for(const s of two)b.add(F.WOOD,bar([x,2.55,0],[x,roofAt(EAVE)-.03,s*1.1],.04,.045))
    for(const x of [-1.45,1.45])b.add(F.WOOD,bar([x,2.24,-.85],[x,2.24,.85],.05,.07),bar([x,2.24,0],[x,2.54,0],.05,.05))
  }
  // A counter of three boards, trestles below, a pleated skirt before them.
  for(let i=0;i<(fine?4:1);i++)b.add(F.WOOD,fine?box(0,.875,-.06+i*.28,2.96,.05,.268,{bevel:.006}):box(0,.86,.35,2.9,.08,1.1))
  if(fine)b.add(F.WOOD,box(0,.85,.915,3,.1,.025,{bevel:.004}))
  const folds=fine?44:1,skirt=(u,v)=>{const x=(u-.5)*2.9;return [x,.84-v*.76,.9+(fine?.022*Math.sin(u*folds*Math.PI)*(.35+.65*v):0)]}
  b.add(F.OWN,cloth(span(0,1,folds*(fine?2:1)),[0,1],skirt))
  if(!fine)return
  b.add(F.CREAM,box(0,.79,.93,2.9,.045,.012,{skip:'b'}))
  for(const x of [-1.2,1.2])b.add(F.WOOD,bar([x,0,-.12],[x,.85,.1],.05,.05),bar([x,0,.75],[x,.85,.6],.05,.05),bar([x,.3,-.05],[x,.3,.7],.04,.05))
  b.add(F.WOOD,box(0,.32,.3,2.4,.03,.6))
  // Under the counter: spare crates, a sack, a roll of paper.
  b.add(F.WOOD,box(-.9,.47,.2,.55,.26,.45,{bevel:.008}),box(.8,.47,.25,.6,.26,.45,{bevel:.008}))
  b.add(F.SAND,pod([-.15,.2,-.45],[.5,.42,.42],.75,10,6),pod([.42,.18,-.55],[.46,.36,.4],.7,10,6))
  b.add(F.ROPE,rod([-.15,.38,-.45],[-.15,.46,-.45],.05,6),rod([.42,.33,-.55],[.42,.4,-.55],.05,6))
  // Two enamel lamps, a brass balance, price tickets on their spikes.
  for(const x of [-.75,.75])b.add(F.BLACK,rod([x,2.55,.12],[x,2.23,.12],.006,4)).add(F.GREEN,turned([[.03,2.27],[.05,2.23],[.17,2.14],[.175,2.13]],14).moved(x,0,.12))
    .add(F.WHITE,turned([[.17,2.13],[.05,2.215],[0,2.22]],14).moved(x,0,.12))
  b.add(F.BRASS,rod([1.28,2.2,.55],[1.28,1.78,.55],.006,4),bar([1.02,1.78,.55],[1.5,1.78,.55],.012,.03),ball(1.28,1.8,.55,.025,6,4))
  for(const x of [1.05,1.47]){
    b.add(F.BRASS,turned([[.0,-.03],[.07,-.02],[.11,.015],[.115,.02]],12).moved(x,1.45,.55))
    for(let k=0;k<3;k++){const a=k*TAU/3;b.add(F.BRASS,rod([x+Math.sin(a)*.11,1.47,.55+Math.cos(a)*.11],[x,1.77,.55],.0025,3))}
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.7+.12
    b.add(F.STEEL,rod([x,1.02,.8],[x,1.24,.8],.003,3))
    b.add(F.WHITE,box(x,1.27,.8,.13,.09,.006))
    b.add(F.BLACK,...[0,1,2].map(k=>box(x-.03+k*.028,1.27,.8045,.012,.045,.001,{skip:'btulr'})))
  }
})
export const stallBulbs=()=>build(b=>{for(const x of [-.75,.75])b.add(F.OWN,ball(x,2.155,.12,.045,8,6,1.2))})

// ---- crates with what is sold, .62 x .82 m, the front lower when tilted

const slats=(b,fine)=>{
  const w=.62,d=.82
  if(!fine){b.add(F.WOOD,box(0,.09,0,w,.18,d,{skip:'u'}));return}
  for(const s of two)for(let k=0;k<2;k++){
    b.add(F.WOOD,box(s*(w/2-.007),.055+k*.09,0,.014,.075,d,{bevel:.003}),box(0,.055+k*.09,s*(d/2-.007),w-.03,.075,.014,{bevel:.003}))
  }
  for(const s of two)for(const e of two)b.add(F.WOOD,box(s*(w/2-.028),.1,e*(d/2-.028),.028,.2,.028))
  b.add(F.WOOD,box(0,.01,0,w-.02,.02,d-.02,{skip:'u'}))
  b.add(F.SAND,box(0,.1,0,w-.05,.04,d-.05,{skip:'ulrfb'}))
}
const nest=(b,rng,cols,rows,make)=>{
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=((i+.5)/cols-.5)*.54+(j%2?.02:-.02),z=((j+.5)/rows-.5)*.74
    make(x+(rng()-.5)*.02,z+(rng()-.5)*.02,rng,j*cols+i)
  }
}
export const crateRound=fine=>build(b=>{
  slats(b,fine)
  nest(b,dice(3),4,5,(x,z,rng,i)=>{
    const r=.066+rng()*.01,y=.17+rng()*.02,own=i%7===3?F.YELLOW:F.OWN
    if(!fine){b.add(own,gem(x,y,z,r*1.15));return}
    b.add(own,ball(x,y,z,r,8,6,.94))
    b.add(F.WOOD,rod([x,y+r*.8,z],[x+.012,y+r*1.25,z+.006],.004,3))
    if(i%3===0)b.add(F.GREEN,blade(x,y+r*.95,z,.06,.03,rng()*TAU,.35))
  })
  if(fine)for(const [x,z] of [[-.1,-.12],[.13,.1],[0,.26]])b.add(F.OWN,ball(x,.265,z,.066,8,6,.94))
})
export const crateLong=fine=>build(b=>{
  slats(b,fine)
  const rng=dice(5)
  for(let k=0;k<(fine?15:7);k++){
    const row=k%8,x=(row-3.5)*.07+(k>7?.03:0),y=.16+(k>7?.055:0),z=(rng()-.5)*.08,r=.026+rng()*.007,bend=(rng()-.5)*.05
    b.add(F.OWN,pipe([[x,y,z-.3],[x+bend*.5,y+.008,z-.1],[x+bend,y+.01,z+.12],[x+bend*.6,y,z+.3]],t=>r*(t<.02?.35:t>.98?.12:1-.25*t),fine?7:4))
    if(fine)for(let e=0;e<3;e++)b.add(F.GREEN,blade(x,y,z-.3,.13+rng()*.05,.02,Math.PI+(e-1)*.3,.25+rng()*.3))
  }
})
export const crateLeaf=fine=>build(b=>{
  slats(b,fine)
  const rng=dice(9)
  nest(b,rng,2,3,(x,z,_,i)=>{
    const own=i%3===1?F.CREAM:F.OWN
    if(!fine){b.add(F.OWN,gem(x,.2,z,.13));return}
    b.add(own,ball(x,.2,z,.085,8,6))
    for(let ring=0;ring<2;ring++)for(let k=0;k<7;k++)b.add(F.OWN,blade(x,.15,z,.15+ring*.035,.13,k/7*TAU+ring*.4+rng()*.2,1.02-ring*.52))
  })
})
// Cut flowers in a zinc bucket, for the stall next to the fountain.
export const flowerBucket=fine=>build(b=>{
  const rng=dice(12)
  b.add(F.GALVANISED,turned(crisp([[.1,0],[.1,.01],[.15,.26],[.16,.262],[.16,.275],[.15,.275]]),fine?14:8))
  for(let i=0;i<(fine?16:7);i++){
    const a=i*2.4,r=.16*Math.sqrt((i+.5)/16),lean=1+r*4,x=Math.sin(a)*r*lean,z=Math.cos(a)*r*lean,y=.46+rng()*.14
    if(fine)b.add(F.GREEN,rod([Math.sin(a)*r*.6,.2,Math.cos(a)*r*.6],[x,y,z],.004,3),blade(x*.8,y-.16,z*.8,.12,.03,a,.7))
    if(!fine){b.add(F.OWN,gem(x,y,z,.075));continue}
    for(let k=0;k<6;k++)b.add(F.OWN,blade(x,y,z,.05,.038,k/6*TAU,.35))
    b.add(F.YELLOW,gem(x,y+.012,z,.014))
  }
})

// ---- the lantern that gives the quarter its name

const iron4=fine=>fine?14:8
export const lampPost=(fine,top=3.38)=>build(b=>{
  const n=iron4(fine),D=F.DARK_STEEL
  // A square plinth, a bell with rings, then the fluted shaft.
  b.add(D,box(0,.05,0,.34,.1,.34,{bevel:fine?.012:0,skip:'u'}))
  b.add(D,turned([[.15,.1],[.155,.14],[.155,.14],[.13,.17],[.12,.42],[.12,.42],[.135,.44],[.14,.47],[.125,.5],[.1,.53],[.085,.62],[.075,.66],[.075,.66],[.092,.68],[.092,.71],[.07,.73]],n))
  if(fine){
    for(let k=0;k<8;k++){const a=k/8*TAU;b.put(build(c=>c.add(D,box(0,.29,.126,.05,.2,.012,{bevel:.005,skip:'b'}))),{yaw:a})}
    // Flutes are the shaft itself: its radius goes in and out around it.
    const flutes=10,cols=flutes*4
    const at=(u,v)=>{const a=-u*TAU,k=Math.abs(Math.sin(u*flutes*Math.PI)),r=mix(.06,.04,v)*(.8+.2*k**.5);return [Math.sin(a)*r,mix(.72,top-.46,v),Math.cos(a)*r]}
    b.add(D,cloth(span(0,1,cols),[0,1],at,{both:false}))
  }else b.add(D,rod([0,.7,0],[0,top-.4,0],.052,6))
  b.add(D,turned([[.04,top-.47],[.062,top-.45],[.065,top-.42],[.05,top-.39],[.045,top-.33],[.075,top-.25],[.08,top-.23],[.08,top-.23],[.04,top-.21],[.036,top-.1],[.06,top-.05],[.075,top-.02],[0,top-.02]],n))
  if(!fine)return
  // The bar for the ladder of the lamplighter, with a ball at either end.
  b.add(D,rod([-.36,top-.62,0],[.36,top-.62,0],.012,6),ball(-.37,top-.62,0,.026,8,5),ball(.37,top-.62,0,.026,8,5),turned([[.045,-.04],[.062,-.03],[.062,.03],[.045,.04]],12).moved(0,top-.62,0))
  for(const s of two)b.add(D,iron(spiral(s*.12,top-.7,.075,.018,s>0?Math.PI/2:Math.PI/2,s>0?Math.PI/2-TAU*1.15:Math.PI/2+TAU*1.15,16),.012,-.008,.008))
  for(let k=0;k<8;k++){const a=k/8*TAU;b.put(build(c=>c.add(D,blade(0,top-.3,.05,.085,.045,0,.95))),{yaw:a})}
})
// Arms of a double post: scrolls that carry a lantern each.
export const lampArms=fine=>build(b=>{
  const D=F.DARK_STEEL
  for(const s of two){
    b.add(D,pipe([[0,2.95,0],[s*.14,2.9,0],[s*.34,2.94,0],[s*.52,3.06,0],[s*.6,3.2,0]],.022,fine?8:4))
    if(!fine)continue
    b.add(D,iron(spiral(s*.24,3.05,.1,.02,-Math.PI/2,s>0?-Math.PI/2+TAU*1.3:-Math.PI/2-TAU*1.3,20),.014,-.01,.01),
      iron(spiral(s*.45,2.93,.07,.015,Math.PI/2,s>0?Math.PI/2-TAU*1.2:Math.PI/2+TAU*1.2,16),.012,-.008,.008))
  }
  b.add(D,turned([[.045,2.84],[.06,2.88],[.06,3.0],[.045,3.04],[.03,3.2],[.05,3.24],[.03,3.3],[0,3.36]],iron4(fine)))
})
// The head stands on y=0: a frame that widens to the top, a tent with a chimney.
const LOW=.105,WIDE=.165,TALL=.44
export const lampHead=fine=>build(b=>{
  const D=F.DARK_STEEL,at=(sx,sz,t)=>{const r=mix(LOW,WIDE,t);return [sx*r,.05+t*TALL,sz*r]}
  for(const sx of two)for(const sz of two){
    b.add(D,bar(at(sx,sz,0),at(sx,sz,1),fine?.018:.024,fine?.018:.024,{caps:false}))
    if(fine)b.add(D,pipe([[sx*.02,-.06,sz*.02],[sx*.09,-.045,sz*.09],[sx*LOW,.05,sz*LOW]],.008,5))
  }
  const ring=(t,h)=>{const r=mix(LOW,WIDE,t)*2+.02;b.add(D,box(0,.05+t*TALL,0,r,h,r,{bevel:fine?.004:0,skip:fine?'':'u'}))}
  ring(0,.022);ring(1,.026)
  // A tent of copper sheet, open at the top under a small hood.
  const tent=(r0,y0,r1,y1)=>{for(let k=0;k<4;k++){const a=k*TAU/4;b.put(build(c=>c.add(D,plate([[-r0,0],[r0,0],[r1,1],[-r1,1]],0,0,{rim:false}).map(v=>{const t=v[1];v[1]=mix(y0,y1,t);v[2]=mix(r0,r1,t);const l=Math.hypot(y1-y0,r0-r1);v[3]=0;v[4]=(r0-r1)/l;v[5]=(y1-y0)/l}))),{yaw:a})}}
  tent(.235,.5,.085,.68)
  b.add(D,box(0,.495,0,.47,.018,.47,{skip:fine?'':'u'}))
  if(!fine){b.add(D,rod([0,.66,0],[0,.8,0],.06,6,true));return}
  b.add(D,turned([[.06,.67],[.06,.73],[.06,.73],[.1,.735],[.1,.75],[.03,.79],[.018,.8],[.018,.83],[.03,.845],[.03,.86],[.0,.9]],12))
  b.add(F.GAP,turned([[.052,.69],[.052,.73]],10))
  for(let k=0;k<4;k++)for(const s of two)b.put(build(c=>c.add(D,iron([[s*.235,.5],[s*.25,.53],[s*.235,.56]],.012,.22,.235))),{yaw:k*TAU/4})
  // A glazing bar in every pane, the little door with its hinge and the burner.
  for(let k=0;k<4;k++)b.put(build(c=>c.add(D,bar([0,.06,LOW+.004],[0,.48,WIDE+.004],.008,.008,{caps:false}))),{yaw:k*TAU/4})
  b.add(D,rod([.112,.12,.112],[.13,.2,.13],.01,5))
})
export const lampGlow=()=>build(b=>{
  const r=t=>mix(LOW,WIDE,t)-.012
  for(let k=0;k<4;k++)b.put(build(c=>c.add(F.OWN,plate([[-r(0),0],[r(0),0],[r(1),1],[-r(1),1]],0,0,{rim:false}).map(v=>{const t=v[1];v[1]=.06+t*(TALL-.02);v[2]=r(t);v[3]=0;v[4]=-.13;v[5]=.99}))),{yaw:k*TAU/4})
})

// ---- strings over the lane, from the wall (z=.2) to the middle of it

export const hang=(t,high,sag)=>high-sag*(2*t-t*t)
const wire=(reach,sag,n)=>span(0,1,n).map(t=>[0,hang(t,0,sag),mix(.2,reach,t)])
export const paperString=fine=>build(b=>{
  const reach=4,sag=.9
  b.add(F.BLACK,pipe(wire(reach,sag,fine?14:5),.009,fine?5:3))
  b.add(F.DARK_STEEL,rod([0,0,.05],[0,0,.24],.02,6,true))
  if(fine)b.add(F.DARK_STEEL,turned([[.05,0],[.05,.015],[0,.016]],10).turned(0,Math.PI/2).moved(0,0,.04))
  for(let i=0;i<3;i++){
    const t=(i+.7)/3,y=hang(t,0,sag),z=mix(.2,reach,t)
    b.add(F.BLACK,rod([0,y,z],[0,y-.13,z],.005,3))
    b.add(F.BLACK,turned(crisp([[0,.035],[.1,.035],[.115,.0],[.115,-.035],[.1,-.04]]),fine?14:6).moved(0,y-.15,z),turned(crisp([[.1,.04],[.115,.035],[.115,0],[.08,-.03],[0,-.03]]),fine?14:6).moved(0,y-.7,z))
    if(!fine)continue
    // Hoops that hold the paper, a gilt collar, and a tassel of silk.
    b.add(F.BRASS,turned([[.118,.006],[.124,0],[.118,-.006]],14).moved(0,y-.185,z),turned([[.118,.006],[.124,0],[.118,-.006]],14).moved(0,y-.665,z))
    b.add(F.RED,rod([0,y-.73,z],[0,y-.8,z],.006,4),ball(0,y-.81,z,.022,8,5),turned([[.018,y-.82],[.026,y-.87],[.034,y-1.02],[0,y-1.01]],9).moved(0,0,z))
    b.add(F.YELLOW,turned([[.024,y-.845],[.028,y-.855],[.024,y-.865]],8).moved(0,0,z))
  }
})
export const bulbString=fine=>build(b=>{
  const reach=11.6,sag=1.5
  b.add(F.BLACK,pipe(wire(reach,sag,fine?18:7),.011,fine?5:3))
  b.add(F.DARK_STEEL,rod([0,0,.05],[0,0,.24],.022,6,true))
  for(let i=0;i<12;i++){
    const t=(i+.7)/12,y=hang(t,0,sag),z=mix(.2,reach,t)
    b.add(F.BLACK,fine?turned(crisp([[0,0],[.026,-.005],[.03,-.075],[.022,-.085]]),8).moved(0,y,z):gem(0,y-.04,z,.03,.045))
  }
})
export const bulbStringLit=()=>build(b=>{
  for(let i=0;i<12;i++){const t=(i+.7)/12;b.add(F.OWN,ball(0,hang(t,0,1.5)-.135,mix(.2,11.6,t),.055,8,5,1.15))}
})

// ---- a bench with ends of cast iron, 1.9 m

export const bench=fine=>build(b=>{
  const back=y=>-.25-(y-.44)*.22
  for(let i=0;i<4;i++)b.add(F.OWN,box(0,.455-(i===3?.012:0),-.19+i*.125,1.9,.032,.105,{bevel:fine?.007:0}))
  for(let i=0;i<3;i++)b.add(F.OWN,box(0,0,0,1.9,.1,.03,{bevel:fine?.007:0}).turned(0,-.22).moved(0,.62+i*.135,back(.62+i*.135)))
  for(const s of two)b.put(build(c=>{
    const D=F.DARK_STEEL,z0=-.02,z1=.02
    // Drawn from the side: x is the depth of the bench, turned afterwards.
    if(!fine){c.add(D,iron([[-.36,0],[-.24,.42],[.2,.42],[.26,0]],.045,z0,z1),iron([[-.24,.42],[-.36,.95]],.045,z0,z1));return}
    c.add(D,iron([[-.38,0],[-.33,.05],[-.27,.2],[-.24,.42],[-.27,.6],[-.35,.96]],.034,z0,z1),iron([[.3,0],[.26,.05],[.23,.2],[.22,.4],[.14,.435],[-.24,.435]],.034,z0,z1),
      iron([[-.29,.68],[-.1,.7],[.1,.68],[.2,.62],[.235,.55],[.21,.49]],.03,-.024,.024),iron(spiral(-.02,.24,.13,.025,Math.PI/2,Math.PI/2+TAU*1.35,26),.02,z0,z1),
      iron(spiral(-.12,.57,.06,.015,-Math.PI/2,-Math.PI/2+TAU*1.2,16),.014,z0,z1),iron(arc(0,.02,.22,.35,Math.PI-.35,10),.018,z0,z1))
    for(const [x,y] of [[-.38,.012],[.3,.012]])c.add(D,box(x,y,0,.09,.024,.07))
  }),{x:s*.8,yaw:-Math.PI/2})
  if(fine)for(const x of [-.8,.8])for(let i=0;i<4;i++)b.add(F.STEEL,turned([[.011,0],[.009,.005],[0,.006]],7).moved(x,.471-(i===3?.012:0),-.19+i*.125))
})

// ---- a cask of staves and hoops, .66 x .9 m

export const cask=fine=>build(b=>{
  const n=fine?18:10,at=y=>.33-.055*((y-.45)/.45)**2
  b.add(F.OWN,turned([[at(0)-.012,.0],...span(0,.9,fine?8:4).map(y=>[at(y),y]),[at(.9)-.012,.9]],n))
  b.add(F.OWN,turned([[at(.9)-.02,.9],[at(.9)-.024,.865],[at(.9)-.024,.865],[0,.865]],n))
  for(const y of fine?[.045,.15,.29,.61,.75,.855]:[.12,.32,.58,.78])b.add(F.STEEL,turned([[at(y)+.001,y-.024],[at(y)+.006,y-.024],[at(y)+.006,y+.024],[at(y)+.001,y+.024]],n))
  if(!fine)return
  // Joints between the staves, the bung and a brass tap.
  for(let k=0;k<n;k++){const a=(k+.5)/n*TAU;b.put(build(c=>c.add(F.GAP,box(0,.45,.327,.005,.28,.01,{skip:'btulr'}))),{yaw:a})}
  b.add(F.WOOD,rod([0,.45,.325],[0,.45,.352],.028,8,true))
  b.add(F.GAP,box(0,.867,0,.004,.004,.5,{skip:'ubf'}),box(.1,.867,0,.004,.004,.46,{skip:'ubf'}),box(-.1,.867,0,.004,.004,.46,{skip:'ubf'}))
})

// ---- washing on two lines between posts, 6 m

export const washing=fine=>build(b=>{
  for(const s of two){
    b.add(F.WOOD,box(s*3,1.02,0,.08,2.04,.08,{bevel:fine?.012:0,skip:'u'}),box(s*3,1.95,0,.07,.07,.5,{bevel:fine?.01:0}))
    if(fine)for(const e of two)b.add(F.WOOD,bar([s*3,1.7,0],[s*3,1.94,e*.2],.04,.04)),b.add(F.STEEL,rod([s*3,1.98,e*.2],[s*3,2.03,e*.2],.008,5,true))
  }
  const line=(x,z)=>1.98-.1*(1-(x/3)**2)
  for(const e of two)b.add(F.ROPE,pipe(span(-3,3,fine?12:4).map(x=>[x,line(x),e*.2]),.006,fine?5:3))
  const peg=(x,z)=>fine&&b.add(F.WOOD,box(x,line(x)+.005,z,.012,.07,.018))
  const hangs=(finish,x0,x1,drop,z,wave)=>{
    b.add(finish,cloth(span(0,1,fine?10:2),span(0,1,fine?5:1),(u,v)=>{const x=mix(x0,x1,u)*(1-.03*v);return [x,line(mix(x0,x1,u))-.01-v*drop-(1-v)*.03*Math.sin(u*Math.PI),z+(fine?wave*v*Math.sin(u*9+z*7):0)+.05*v*v]}))
    for(const x of [x0+.03,(x0+x1)/2,x1-.03])peg(x,z)
  }
  hangs(F.WHITE,-2.75,-1.55,1.15,-.2,.05);hangs(F.OWN,-1.35,-.55,.8,-.2,.04);hangs(F.CREAM,.75,1.75,1.05,-.2,.05);hangs(F.BLUE,1.95,2.65,.55,-.2,.04)
  hangs(F.OWN,-2.6,-2,.6,.2,.035);hangs(F.RED,1.2,1.75,.62,.2,.03);hangs(F.WHITE,2.05,2.4,.42,.2,.02)
  // Shirts and trousers, cut out and bent by the wind.
  const garment=(finish,outline,x,z)=>{
    const m=plate(outline,-.004,.004,{back:true,rim:false}).map(v=>{v[2]+=.05*Math.max(0,-v[1])**1.5+.018*Math.sin(v[0]*16+x)})
    b.add(finish,m.moved(x,line(x)-.01,z))
    if(fine)for(const dx of [-.14,.14])peg(x+dx,z)
  }
  const shirt=[[-.24,0],[.24,0],[.42,-.24],[.3,-.32],[.23,-.22],[.23,-.72],[-.23,-.72],[-.23,-.22],[-.3,-.32],[-.42,-.24]]
  const trousers=[[-.2,0],[.2,0],[.24,-.92],[.06,-.94],[0,-.36],[-.06,-.94],[-.24,-.92]]
  garment(F.WHITE,shirt,-.05,.2);garment(F.BLUE,trousers,.65,.2);garment(F.OWN,shirt,-1.25,.2);garment(F.GREY,trousers,.15,-.2)
  if(fine)for(let i=0;i<4;i++)garment(i<2?F.GREY:F.RED,[[-.045,0],[.045,0],[.045,-.18],[.12,-.24],[.09,-.29],[-.02,-.26],[-.045,-.2]],2.62+(i-2)*.13,.2)
})
