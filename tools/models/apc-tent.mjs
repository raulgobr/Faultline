import {sheet,steps} from '../../src/game/automotive-mesh.js'
import {F,at,box,brick,circle,disc,pane,plate,rolled,sack,set,shifted,stand,tube,wall} from './apc-tools.mjs'

// Cloth of the squad's truck and the people who sit under it. `arch(t,slack,out)`
// is the line of the canvas from the ridge (t=0) over the shoulder to the hem.
const rows=[0,.03,.07,.12,.18,.24,.3,.36,.41,.45,.49,.52,.55,.58,.62,.67,.73,.79,.85,.9,.94,.97,1]
const taut=u=>Math.abs(Math.sin(Math.PI*u))**.55

export function bay(m,arch,long){
  // Pulled tight over the hoops, hanging between them, with folds that run up
  // from every rope at the hem.
  const point=(u,t,out)=>{
    const sag=taut(u),hang=Math.max(0,(t-.5)/.5),slope=Math.max(0,1-t/.5)
    const [x,y]=arch(t,sag,out)
    const fold=.017*hang*sag*Math.sin(u*Math.PI*6+t*2.2)+.007*hang*Math.sin(u*31+t*9)*sag+.006*sag*Math.sin(u*13+t*21)*(1-hang)
    return [x+(t>.5?fold:fold*.4),y+slope*(.010*sag*Math.sin(u*11+t*17))+(t<=.5?fold*.7:0),(u-.5)*long]
  }
  const cloth=(us,ts,out)=>sheet(us,ts,(u,t)=>point(u,t,out),{flip:true,h:.004,k:.004})
  const outside=cloth(steps(0,1,m.fine?18:6),rows,.012),inside=cloth(steps(0,1,8),rows,-.004).reversed()
  m.both(F.OWN,outside,inside)
  if(!m.fine)return
  // Bands of webbing over the hoops, a double seam in the middle, the hem.
  const band=(u0,u1,t0,t1,out)=>cloth(steps(u0,u1,Math.max(1,Math.round((u1-u0)*24))),rows.filter(t=>t>=t0&&t<=t1),out)
  m.both(F.OWN,band(0,.035,0,1,.0165),band(.965,1,0,1,.0165),band(.485,.515,0,1,.0155),band(0,1,.94,1,.0175))
  m.add(F.OWN,cloth(steps(0,1,16),[-.03,0,.03],.018))
  const stitch=(u,t0,t1)=>{
    for(let t=t0;t<t1;t+=.022){
      const a=point(u,t,.0195),b=point(u,t+.012,.0195)
      m.both(F.ROPE,tube([a,b],.0018,{n:3,caps:false}))
    }
  }
  stitch(.488,.0,.93);stitch(.512,.0,.93)
  // Eyelets, and the rope that laces the hem to the hooks of the drop sides.
  const holes=[.10,.365,.635,.90],lace=[]
  for(const u of holes){
    const p=point(u,.965,.0185),f=wall(p,[1,.02,0])
    m.both(F.BRASS,stand(f,[[.011,0],[.013,.004],[.020,.005],[.023,0]],10))
    m.both(F.GAP,pane(f,circle(.011,8),.0012))
    const knot=at(f,0,0,.006),hook=[1.306,1.596,p[2]*.985]
    lace.push(knot,hook)
  }
  for(let i=1;i<lace.length;i++){
    const a=lace[i-1],b=lace[i],c=a.map((v,k)=>(v+b[k])/2+(k===1&&i%2===0?-.012:0)+(k===0?.006:0))
    m.both(F.ROPE,tube([a,c,b],.0062,{n:5,bend:.05,k:3}))
  }
}
// The closed end of the tent, with a rolled window, straps and buckles.
export function end(m,arch,hem){
  const at0=(t,d,out=0)=>{
    const [x,y]=arch(t)
    return [x,y+(hem-y)*d,.035*Math.sin(d*Math.PI)*Math.cos(x*2)+.008*Math.sin(x*17+d*5)*d+out]
  }
  const down=steps(0,1,m.fine?10:2),face=out=>sheet(rows,down,(t,d)=>at0(t,d,out),{h:.004,k:.004})
  m.both(F.OWN,face(0),face(.012).reversed())
  if(!m.fine)return
  const f=wall([0,0,.052],[0,0,1]),b=wall([0,0,-.004],[0,0,-1])
  for(const [g,z] of [[f,.0],[b,.0]]){
    m.add(F.OWN,plate(shifted(g,0,2.30,z),box(-.42,.42,-.20,.20),.006,{base:-.03}))
    m.add(F.CLEAR,pane(shifted(g,0,2.30,z),box(-.36,.36,-.145,.145),.0066))
    m.add(F.GAP,pane(shifted(g,0,2.30,z),box(-.36,.36,-.145,.145),.0062))
    m.add(F.OWN,tube([[-.44,2.52,z+.02],[.44,2.52,z+.02]].map(p=>at(g,...p)),.032,{n:9}))
    for(const x of [-.28,.28])m.add(F.CANVAS,brick(g,[x,2.50,z+.03],[.03,.13,.06]))
    for(const x of [-.85,-.55,.55,.85]){
      m.add(F.CANVAS,plate(shifted(g,x,0,-.03),box(-.018,.018,1.76,2.34),.034,{bevel:.002,rim:0}))
      m.add(F.STEEL,plate(shifted(g,x,1.90,.0),box(-.028,.028,-.02,.02),.010,{bevel:.003,rim:0}))
    }
  }
}
// The flap over the tailgate, rolled up and tied to the last hoop.
export function roll(m,long,r){
  const f=wall([-long/2,0,0],[1,0,0],[0,1,0]),n=m.fine?22:8
  m.add(F.OWN,set(f,sheet(steps(0,Math.PI*2,n),steps(0,1,m.fine?26:4),(a,t)=>{
    const tie=[.08,.36,.64,.92].reduce((k,x)=>Math.max(k,Math.exp(-(((t-x)/.022)**2))),0)
    const q=r*(1.02-.16*tie+.05*Math.sin(a*3+t*9)+.03*Math.sin(a*7-t*31))
    return [q*Math.sin(a),q*Math.cos(a)-.012*Math.sin(t*Math.PI*3),t*long]
  },{h:.004,k:.004})))
  for(const s of [-1,1]){
    const g=wall([s*long/2,0,0],[s,0,0])
    m.add(F.OWN,disc(shifted(g,0,0,-.012),r*1.0,.012,n))
    if(!m.fine)continue
    const spiral=Array.from({length:40},(_,i)=>{const a=i*.42,q=r*(.95-i*.022);return at(g,q*Math.cos(a),q*Math.sin(a),.001)})
    m.add(F.GAP,tube(spiral,.0024,{n:3}))
  }
  for(const t of [.08,.36,.64,.92]){
    const x=(t-.5)*long
    m.add(F.CANVAS,stand(wall([x-.018,0,0],[1,0,0]),[[r*.90,0],[r*.93,.002],[r*.93,.034],[r*.90,.036]],14))
    if(m.fine)m.add(F.CANVAS,tube([[x,-r*.5,r*.8],[x+.01,-r*1.5,r*.95],[x-.004,-r*2.7,r*.9]],.010,{n:4,bend:.04}))
    m.add(F.STEEL,brick(wall([x,-r*.1,r*.92],[0,0,1]),[0,0,0],[.045,.032,.010]))
  }
}
// Somebody on the bench on the right-hand side who looks at the other bench.
// Where the face belongs the vehicle has a part of its own.
export function passenger(m){
  const lump=(p,s,finish,o)=>m.add(finish,sack(s,{nu:m.fine?11:6,nv:m.fine?6:3,...o}).moved(...p))
  const limb=(points,r,finish=F.OWN)=>m.add(finish,tube(points,r,{n:m.fine?8:4,bend:.06,k:2}))
  lump([.915,2.02,0],[.27,.58,.40],F.OWN,{e:.6,bulge:.03})
  lump([.905,2.06,0],[.33,.40,.43],F.OLIVE,{e:.35,bulge:.015,seed:4})
  lump([.90,2.30,0],[.17,.12,.17],F.OWN,{e:.8})
  for(const s of [-1,1]){
    limb([[.91,2.24,s*.19],[.80,1.98,s*.275],[.60,1.93,s*.075]],t=>.062-.018*t)
    lump([.575,1.935,s*.055],[.10,.075,.075],F.BLACK,{e:.7})
    limb([[.92,1.75,s*.105],[.45,1.775,s*.13],[.44,1.33,s*.135]],t=>.092-.040*t)
    lump([.455,1.775,s*.13],[.13,.13,.14],F.OLIVE,{e:.5,bulge:.02})
    lump([.385,1.272,s*.135],[.29,.105,.105],F.LEATHER,{e:.55,bulge:.02})
    lump([.445,1.345,s*.135],[.125,.13,.115],F.LEATHER,{e:.7,bulge:.02})
    if(m.fine)m.add(F.BLACK,tube([[.90,2.44,s*.112],[.80,2.33,s*.075],[.765,2.315,0]],.006,{n:4,bend:.04}))
  }
  for(const z of [-.13,0,.13]){
    lump([.735,1.98,z],[.075,.15,.105],F.OLIVE,{e:.35,bulge:.02,seed:z*9})
    if(m.fine)lump([.722,2.045,z],[.085,.055,.108],F.OLIVE,{e:.35,bulge:.02,seed:z*5})
  }
  // Helmet with its cover, a band, and goggles pushed up.
  const h=wall([.845,2.475,0],[.10,1,0],[0,0,1])
  m.add(F.OWN,stand(h,[[.150,-.045],[.158,-.040],[.155,-.02],[.148,.03],[.122,.085],[.075,.12],[0,.133]],m.fine?20:8))
  m.add(F.BLACK,stand(h,[[.144,-.046],[.150,-.045]],m.fine?20:8))
  if(m.fine){
    m.add(F.BLACK,stand(h,[[.153,.0],[.1545,.002],[.152,.024],[.150,.025]],20))
    lump([.692,2.515,0],[.045,.060,.17],F.GLOSS_BLACK,{e:.5,bulge:0})
  }
  // The rifle stands between the knees, muzzle up.
  const a=[.50,1.30,.05],b=[.62,2.28,-.03],g=wall(a,[b[0]-a[0],b[1]-a[1],b[2]-a[2]],[-1,.1,0])
  m.add(F.BLACK,brick(g,[0,0,.02],[.045,.13,.04]),brick(g,[0,.0,.14],[.032,.075,.24]),brick(g,[0,0,.40],[.045,.075,.30]),brick(g,[0,-.10,.42],[.028,.17,.065]),brick(g,[0,-.08,.30],[.030,.12,.04]))
  m.add(F.DARK_STEEL,stand(shifted(g,0,.012,.55),[[.026,0],[.026,.20],[.011,.21],[.011,.40],[.015,.40],[.015,.44],[0,.44]],10))
  if(m.fine)m.add(F.BLACK,brick(g,[0,.052,.40],[.030,.035,.17]),brick(g,[0,.045,.72],[.010,.04,.014]),tube([[0,.03,.03],[.05,.07,.3],[0,.04,.68]].map(p=>at(g,...p)),.006,{n:4,bend:.1}))
}
