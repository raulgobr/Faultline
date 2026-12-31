// The gate of the lantern lane, the statue of the lamplighter, the bandstand and
// the columns of the courthouse.
import {F,Mesh,TAU,arc,ball,bar,blade,box,build,circle,crisp,gem,iron,lobes,mix,mould,pipe,plate,rod,spiral,turned,two} from './east-core.mjs'

// Four corners as a thin sheet that shows on both sides, the first face up.
function sheet(a,b,c,d){
  const u=b.map((v,i)=>v-a[i]),v=d.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,m=new Mesh()
  const at=(p,k)=>[...p,...n.map(x=>x/l*k),0,0,0,0]
  m.quad(at(a,1),at(b,1),at(c,1),at(d,1))
  m.quad(at(d,-1),at(c,-1),at(b,-1),at(a,-1))
  return m
}

// ---- gate. OWN is the red lacquer.
export const gatePost=fine=>build(b=>{                 // brackets look along -x
  const O=F.OWN
  if(!fine){
    b.add(F.STONE,box(0,.45,0,.8,.9,.8,{skip:'d'}));b.add(O,turned([[.23,.9],[.23,5.2]],8),bar([0,3.4,0],[-1.1,4.6,0],.16,.16))
    return
  }
  b.add(F.STONE,box(0,.14,0,.92,.28,.92,{bevel:.03}),turned(crisp([[.4,.28],[.46,.4],[.47,.56],[.4,.7],[.33,.76],[.36,.84],[.3,.92]]),20))
  for(let k=0;k<8;k++){const a=k/8*TAU;b.add(F.STONE,gem(Math.sin(a)*.46,.5,Math.cos(a)*.46,.06))}
  b.add(O,turned([[.24,.9],[.245,2.2],[.225,5.2]],18))
  for(const y of [1.02,1.3,3.12,4.4])b.add(F.BRASS,turned(crisp([[.235,y-.05],[.262,y-.045],[.262,y+.045],[.235,y+.05]]),18))
  // A dragon-free cloud of scrolls carries the beam.
  b.add(O,iron(arc(-1.35,3.35,1.18,0,Math.PI/2,14),.15,-.07,.07),iron(spiral(-.5,4.16,.3,.05,-.4,-.4+TAU*1.2,26),.07,-.05,.05),iron(spiral(-.98,4.36,.16,.03,Math.PI,Math.PI-TAU,18),.055,-.045,.045))
  b.add(F.BRASS,ball(-.5,4.16,.0,.065,8,5),ball(-.98,4.36,0,.05,8,5))
  b.add(O,box(0,4.62,0,.62,.14,.62,{bevel:.02}),box(0,4.5,0,.5,.12,.5,{bevel:.02}))
})
export const gateBeam=fine=>build(b=>{
  const O=F.OWN,W=6.6
  if(!fine){
    b.add(O,box(0,4.9,0,W+1.6,.4,.42),box(0,5.75,0,W+1,.3,.42));b.add(F.BLACK,box(0,5.33,0,4.6,.62,.2))
    return
  }
  // Two beams with cut ends, struts between them and a frame for the name.
  const nose=(y,h,x)=>[[-x,y-h/2+.1],[-x+.12,y-h/2],[x-.12,y-h/2],[x,y-h/2+.1],[x+.06,y],[x,y+h/2],[-x,y+h/2],[-x-.06,y]]
  b.add(O,plate(nose(4.9,.4,W/2+.8),-.21,.21,{back:true}),plate(nose(5.75,.3,W/2+.5),-.21,.21,{back:true}))
  for(const s of two){
    for(const x of [2.62,3.3]){b.add(O,box(s*x,5.33,0,.2,.62,.3,{bevel:.012}));b.add(F.BRASS,box(s*x,5.33,0,.215,.07,.315,{bevel:.006}))}
    for(const z of two){
      b.add(F.BRASS,box(0,4.78,z*.216,W+1.4,.025,.012),box(0,5.03,z*.216,W+1.4,.025,.012),box(0,5.68,z*.216,W+.8,.02,.012))
      b.add(F.GREEN,plate([[s*2.8,5.06],[s*3.12,5.06],[s*3.12,5.6],[s*2.8,5.6]],z>0?.04:-.06,z>0?.06:-.04,{back:true}))
    }
    b.put(build(c=>{for(const e of two)c.add(F.BRASS,iron(spiral(e*.6,4.9,.13,.02,0,e*TAU*1.2,20),.024,.212,.226))}),{x:s*1.6})
    b.put(build(c=>{for(const e of two)c.add(F.BRASS,iron(spiral(e*.6,4.9,.13,.02,0,e*TAU*1.2,20),.024,.212,.226))}),{x:s*1.6,yaw:Math.PI})
  }
  b.add(F.BLACK,box(0,5.33,0,4.5,.56,.16))
  for(const z of two)b.add(F.BRASS,box(0,5.62,z*.085,4.66,.06,.05,{bevel:.01}),box(0,5.04,z*.085,4.66,.06,.05,{bevel:.01}),box(2.3,5.33,z*.085,.06,.62,.05,{bevel:.01}),box(-2.3,5.33,z*.085,.06,.62,.05,{bevel:.01}))
  // Heads of the rafters under the eaves.
  for(let i=0;i<25;i++)for(const z of two)b.add(i%2?O:F.GREEN,box((i-12)*.35,6.02,z*.72,.1,.12,.9,{bevel:.01}).turned(0,0))
  b.add(O,box(0,6.0,0,W+1.7,.2,.3,{bevel:.015}))
})
// Half round tiles in columns over both slopes, upturned at the ends.
export const gateRoof=fine=>build(b=>{
  const L=9,n=fine?32:0,rise=(x,z)=>7.02-Math.abs(z)*.56+Math.pow(Math.abs(x)/4.5,4)*.34+Math.pow(Math.abs(z)/1.4,2)*.1
  const steps=fine?12:4
  for(const s of two)for(let i=0;i<steps;i++)for(let k=0;k<(fine?3:1);k++){
    const rows=fine?3:1,x0=-L/2+L*i/steps,x1=x0+L/steps,z0=1.45*k/rows,z1=1.45*(k+1)/rows,at=(x,z)=>[x,rise(x,z),s*z]
    b.add(F.SLATE,sheet(at(x0,z0),at(x1,z0),at(x1,z1),at(x0,z1)))
  }
  if(!fine){b.add(F.SLATE,box(0,7.04,0,L,.14,.26));return}
  for(const s of two)for(let i=0;i<=n;i++){
    const x=-L/2+L*i/n
    b.add(F.SLATE,pipe([.06,.5,1,1.47].map(z=>[x,rise(x,z)+.02,s*z]),.052,6,{caps:true}))
    b.add(F.BRASS,plate(circle(x,rise(x,1.48)+.02,.05,8),s>0?1.475:-1.485,s>0?1.485:-1.475,{back:true}))
  }
  // The ridge with a crest of waves, and a carp at either end.
  b.add(F.SLATE,pipe(Array.from({length:13},(_,i)=>{const x=-L/2+L*i/12;return [x,rise(x,0)+.1,0]}),.12,8,{caps:true}))
  for(let i=0;i<24;i++){const x=(i-11.5)*.36;b.add(F.SLATE,plate([[x-.17,rise(x,0)+.15],[x+.17,rise(x,0)+.15],[x+.05,rise(x,0)+.33],[x-.09,rise(x,0)+.36],[x-.02,rise(x,0)+.27]],-.03,.03,{back:true}))}
  for(const s of two)b.add(F.PATINA,pipe([[s*4.1,7.5,0],[s*4.35,7.56,0],[s*4.6,7.75,0],[s*4.6,8.05,0],[s*4.4,8.25,0]],t=>.15*(1-t*.75),8,{caps:true}),plate([[s*4.4,8.2],[s*4.2,8.52],[s*4.42,8.4],[s*4.6,8.5],[s*4.5,8.22]],-.02,.02,{back:true}),plate([[s*4.42,7.68],[s*4.2,7.92],[s*4.44,7.98]],-.016,.016,{back:true}),ball(s*4.16,7.58,.1,.03,6,4),ball(s*4.16,7.58,-.1,.03,6,4))
})
// ---- the lamplighter in bronze, 2.9 m tall, from his boots at y=0
export const lamplighter=fine=>build(b=>{
  const B=F.OWN,n=fine?16:7
  // A coat to the knees, wide at the hem, with a cape over the shoulders.
  b.add(B,turned([[.0,.78],[.46,.76],[.5,.8],[.42,1.2],[.33,1.62],[.36,1.95],[.4,2.16],[.3,2.34],[.12,2.42],[.12,2.5]],n).moved(0,0,0))
  for(const s of two)b.add(B,pipe([[s*.19,.86,s>0?.06:-.05],[s*.2,.45,s>0?.12:-.03],[s*.2,.1,s>0?.1:-.06]],t=>.15-.045*t,fine?10:6),box(s*.2,.06,s>0?.18:.02,.2,.13,.42,{bevel:.03}))
  b.add(B,ball(0,2.68,.02,.2,fine?16:8,fine?11:6,1.18))
  b.add(B,pipe([[.34,2.16,.02],[.6,2.02,.2],[.86,2.34,.36]],t=>.125-.045*t,fine?9:5),pipe([[-.34,2.14,.0],[-.56,1.75,.06],[-.5,1.4,.26]],t=>.125-.045*t,fine?9:5))
  b.add(B,turned([[.36,2.84],[.36,2.87],[.21,2.9],[.2,3.2],[.23,3.22],[0,3.24]],n),rod([.88,.02,.38],[.88,4.24,.38],.035,fine?8:5,true),turned([[.0,4.94],[.1,4.86],[.34,4.72],[.34,4.68],[.0,4.7]],fine?6:4).moved(.88,0,.38))
  if(!fine)return
  for(const s of two){
    b.add(B,plate([[s*.05,2.3],[s*.3,2.2],[s*.2,1.9],[s*.06,1.62]],.3,.36).turned(0,.0))
    b.add(B,ball(s*.07,2.72,.2,.028,8,5),plate([[s*.03,2.8],[s*.12,2.8],[s*.11,2.82],[s*.04,2.83]],.18,.215),ball(s*.2,2.66,.02,.045,8,5))
    for(const [y,z] of [[.36,.0],[.42,.0]])b.add(B,turned([[.13,y],[.155,y+.02],[.13,y+.05]],10).moved(s*.2,0,z+(s>0?.1:-.04)))
  }
  // Nose, moustache, beard, the buttons, belt and the folds of the coat.
  b.add(B,ball(0,2.66,.22,.045,8,6),pipe([[-.13,2.575,.17],[-.05,2.6,.215],[0,2.585,.215],[.05,2.6,.215],[.13,2.575,.17]],t=>.03-.03*Math.abs(t-.5),6),plate([[-.13,2.55],[.13,2.55],[.09,2.4],[0,2.3],[-.09,2.4]],.1,.19))
  for(let k=0;k<5;k++)b.add(B,ball(.05,1.86-k*.17,.345+k*.018,.028,7,4))
  b.add(B,turned([[.345,1.56],[.375,1.57],[.375,1.64],[.345,1.65]],20),box(0,1.605,.375,.11,.1,.03,{bevel:.01}))
  for(let k=0;k<14;k++){const a=(k+.5)/14*TAU;b.add(B,pipe([[Math.sin(a)*.33,1.5,Math.cos(a)*.33],[Math.sin(a+.06)*.42,1.1,Math.cos(a+.06)*.42],[Math.sin(a)*.485,.78,Math.cos(a)*.485]],t=>.02+.028*t,5))}
  b.add(B,turned([[.41,2.14],[.45,2.08],[.4,2.02],[.35,2.0]],20),turned([[.21,2.9],[.225,2.93],[.222,2.98],[.205,2.99]],16))
  // Hands with fingers round the pole and the strap of a bag.
  for(let k=0;k<4;k++)b.add(B,pipe([[.8,2.3+k*.045,.36],[.86,2.31+k*.045,.44],[.94,2.31+k*.045,.4]],.022,5))
  b.add(B,ball(.86,2.36,.35,.075,8,6,1.3),ball(-.5,1.36,.28,.085,8,6,1.2),pipe([[.24,2.3,.2],[0,1.95,.38],[-.3,1.6,.32],[-.42,1.4,.1]],.026,5),box(-.46,1.2,.02,.16,.34,.42,{bevel:.03}),box(-.55,1.24,.02,.03,.2,.44,{bevel:.012}))
  // The lantern on his pole: frame and scrolls, its light is a part of its own.
  for(let k=0;k<4;k++){const a=(k+.5)*TAU/4;b.add(B,rod([.88+Math.sin(a)*.17,4.24,.38+Math.cos(a)*.17],[.88+Math.sin(a)*.26,4.7,.38+Math.cos(a)*.26],.018,5))}
  b.add(B,turned([[.05,4.18],[.2,4.22],[.2,4.26],[.0,4.26]],10).moved(.88,0,.38),ball(.88,4.99,.38,.05,8,6))
})
export const plinth=fine=>build(b=>{
  const S=F.STONE
  if(!fine){b.add(S,box(0,.5,0,2.9,1,2.9,{skip:'d'}),box(0,1.7,0,2,1.6,2),box(0,2.6,0,2.3,.26,2.3));b.add(F.BRASS,box(0,1.75,1.02,1.4,.8,.04));return}
  b.add(S,box(0,.18,0,2.9,.36,2.9,{bevel:.03}),box(0,.52,0,2.6,.34,2.6,{bevel:.03}),box(0,.84,0,2.3,.32,2.3,{bevel:.05}),box(0,1.7,0,1.96,1.5,1.96,{bevel:.012}),box(0,2.52,0,2.2,.14,2.2,{bevel:.03}),box(0,2.66,0,2.36,.14,2.36,{bevel:.025}))
  for(let k=0;k<4;k++)b.put(build(c=>{
    c.add(S,mould([[-.78,1.1],[.78,1.1],[.78,2.3],[-.78,2.3]],[[0,.98],[0,1.03],[-.05,1.03],[-.08,.98]],{closed:true}))
    if(k)c.add(S,mould(circle(0,1.7,.34,18),[[0,.98],[0,1.03],[-.05,1.03],[-.05,.98]],{closed:true}),ball(0,1.7,.98,.12,10,6))
  }),{yaw:k*TAU/4})
  // The plate with lines of raised letters, and a wreath under it.
  b.add(F.BRASS,box(0,1.78,1.0,1.3,.7,.05,{bevel:.012}))
  for(let r=0;r<4;r++)for(let i=0;i<9-r%2*2;i++)b.add(F.BLACK,box((i-(8-r%2*2)/2)*.115,1.99-r*.13,1.027,.08*(.6+.4*((i*7+r*3)%3)/2),.055,.006,{skip:'b'}))
  for(const [x,y] of [[-.58,1.5],[.58,1.5],[-.58,2.06],[.58,2.06]])b.add(F.BRASS,gem(x,y,1.03,.022))
})

// ---- bandstand
export const bandPost=fine=>build(b=>{                 // brackets along x, z is out
  const O=F.OWN
  if(!fine){b.add(O,turned([[.12,0],[.09,.9],[.09,3.9]],6));return}
  b.add(O,box(0,.12,0,.34,.24,.34,{bevel:.02}),turned(crisp([[.14,.24],[.15,.3],[.1,.36],[.09,.8],[.13,.86],[.14,.95],[.09,1.04],[.075,1.4],[.07,3.3],[.1,3.36],[.1,3.42],[.07,3.46],[.12,3.7],[.14,3.86]]),14))
  for(const s of two)b.add(O,iron([...arc(s*.95,3.0,.85,s>0?Math.PI:0,Math.PI/2,10)],.045,-.02,.02),iron(spiral(s*.36,3.56,.17,.02,s>0?Math.PI:0,(s>0?Math.PI:0)-s*TAU*1.2,20),.028,-.012,.012))
})
export const bandRail=fine=>build(b=>{                 // 3.1 m from post to post
  const O=F.OWN,L=3.1
  b.add(O,box(0,.98,0,L,.07,.09,{bevel:fine?.012:0}),box(0,.16,0,L,.05,.05))
  const n=fine?14:7
  for(let i=0;i<n;i++)b.add(O,rod([((i+.5)/n-.5)*L,.16,0],[((i+.5)/n-.5)*L,.96,0],.013,fine?6:3))
  if(fine)for(let i=0;i<13;i++){const x=(i/13+.5/13-.5)*L;b.add(O,mould(circle(x,.84,.085,10),[[0,-.008],[0,.008],[.018,.008],[.018,-.008]],{closed:true}),gem(x,.6,0,.03,.06))}
})
export const bandRoof=fine=>build(b=>{                 // six slopes with a swing to them
  const n=6,ring=(r,y,k)=>[Math.sin(k/n*TAU)*r,y,Math.cos(k/n*TAU)*r],levels=[[4.3,3.86],[3.1,4.24],[1.6,4.86],[.5,5.5]]
  for(let i=0;i<3;i++)for(let k=0;k<n;k++){const [r0,y0]=levels[i],[r1,y1]=levels[i+1];b.add(F.OWN,sheet(ring(r0,y0,k),ring(r0,y0,k+1),ring(r1,y1,k+1),ring(r1,y1,k)))}
  b.add(F.OWN,turned([[.55,5.45],[.5,5.8],[.6,5.86],[.3,6.05],[.12,6.3],[.05,6.7],[0,6.72]],fine?18:6))
  for(let k=0;k<n;k++){
    const a=ring(4.24,3.72,k),c=ring(4.24,3.72,k+1)
    b.add(F.WHITE,bar(a,c,.12,.3))
    if(!fine)continue
    b.add(F.OWN,pipe(levels.map(([r,y])=>ring(r,y+.02,k)),.05,6))
    for(const t of [.25,.5,.75])b.add(F.OWN,pipe(levels.slice(0,3).map(([r,y])=>{const p=ring(r,y+.012,k),q=ring(r,y+.012,k+1);return p.map((v,i)=>mix(v,q[i],t))}),.02,5))
    // A valance of cut boards under the eaves.
    const mid=(k+.5)/n*TAU,half=4.3*Math.sin(TAU/12),dist=4.3*Math.cos(TAU/12)
    b.put(build(d=>{d.add(F.WHITE,plate(lobes(-half,half,3.66,15,.24,5),dist-.02,dist+.02,{back:true}));for(let i=0;i<15;i++)d.add(F.GAP,plate(circle((i-7)*half*2/15,3.58,.035,8),dist+.0205,dist+.0215,{rim:false}))}),{yaw:mid})
    b.add(F.WOOD,bar(ring(.3,4.0,k),ring(4.1,3.82,k),.1,.12))
  }
  if(fine)b.add(F.BRASS,ball(0,6.72,0,.12,12,8),rod([0,6.7,0],[0,7.3,0],.02,6),plate([[0,7.05],[.5,7.12],[.42,7.2],[.5,7.28],[0,7.3]],-.01,.01,{back:true}))
})

// ---- columns, for a shaft of 1 m across and 4 m high
export const fluted=fine=>build(b=>{
  if(!fine){b.add(F.OWN,turned([[.5,-2],[.5,2]],14));return}
  const out=[],n=20
  for(let i=0;i<n;i++)for(const [t,r] of [[0,.5],[.12,.5],[.3,.468],[.5,.455],[.7,.468],[.88,.5]]){const a=(i+t)/n*TAU;out.push([Math.cos(a)*r,Math.sin(a)*r])}
  b.put(build(c=>c.add(F.OWN,plate(out,-2,2,{back:true}))),{pitch:-Math.PI/2})
})
export const columnFoot=fine=>build(b=>{
  const S=F.OWN
  if(!fine){b.add(S,box(0,.24,0,1.12,.48,1.12,{skip:'d'}));return}
  b.add(S,box(0,.12,0,1.14,.24,1.14,{bevel:.02}),turned([[.54,.24],[.57,.3],[.54,.36],[.48,.375],[.46,.4],[.5,.42],[.51,.46],[.47,.5],[.42,.52]],28))
})
export const columnHead=fine=>build(b=>{
  const S=F.OWN
  if(!fine){b.add(S,box(0,0,0,1.16,.3,1.16));return}
  b.add(S,box(0,.1,0,1.2,.1,1.2,{bevel:.02}),turned([[.4,-.36],[.44,-.34],[.4,-.3],[.42,-.06],[.52,.02],[.52,.05]],28))
  for(const s of two){
    b.add(S,...two.map(e=>iron(spiral(e*.44,-.06,.19,.03,Math.PI/2,Math.PI/2-e*TAU*1.6,30),.05,s>0?.4:-.52,s>0?.52:-.4)))
    for(const e of two)b.add(S,ball(e*.44,-.06,s*.5,.045,8,5))
  }
  for(let i=0;i<20;i++){const a=i/20*TAU;b.add(S,blade(Math.sin(a)*.42,-.24,Math.cos(a)*.42,.16,.1,Math.PI/2-a,1.1))}
  b.add(S,box(0,0,0,1.02,.09,.9,{bevel:.02}))
})
