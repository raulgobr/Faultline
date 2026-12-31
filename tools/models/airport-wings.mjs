import {finned,rootWing,straightWing,sweptAt,tipWing} from '../../src/game/areas/airport-mesh.js'
import {dense,pod} from '../../src/game/automotive-mesh.js'
import {F,TAU,beam,bead,bolt,box,face,hide,hose,model,patch,rect,rim,rod,slab,steps,surface,trace,turnedX,turnedZ,wheel} from './airport-kit.mjs'

// Wings, tail, engines and legs of the airliner from close by. Both sides of a wing
// carry the same seams, because the left wing is the right one turned over.
const {PI,cos,sin}=Math,SIDES=[1,-1]

// ---- wings ----
// A side of a wing: metres along the span, metres along the flight.
function sides(stations,upright){
  const point=(x,c,s)=>{const [y,h,z]=sweptAt(stations,x,c,s);return upright?[h,y,z]:[y,h,z]}
  const chord=x=>{const a=sweptAt(stations,x,0,1)[2];return [a,sweptAt(stations,x,1,1)[2]-a]}
  return SIDES.map(s=>{
    const out=()=>upright?[s,0,0]:[0,s,0]
    return {skin:surface((x,c)=>point(x,c,s),out),map:surface((x,z)=>{const [a,w]=chord(x);return point(x,(z-a)/w,s)},out),z:(x,c)=>{const [a,w]=chord(x);return a+c*w}}
  })
}
const oval=(x,z,w,h,n=12)=>Array.from({length:n},(_,i)=>[x+w/2*cos(TAU*i/n),z+h/2*sin(TAU*i/n)])
// `flap` is where the moving part begins, `cuts` are the gaps between its pieces.
export function wing(stations,{upright=false,flap=.72,slat=.1,cuts=[],slats=[],spoil=[],covers=[],moving=[],fine=true,n=6}){
  const m=model(),x0=stations[0][0],x1=stations.at(-1)[0]
  const xs=[...new Set([...stations.map(s=>s[0]),...steps(x0,x1,fine?n:2)])].sort((a,b)=>a-b)
  const front=fine?[0,.002,.008,.02,.045,slat]:[0,.01,.04,slat],back=fine?[slat,.2,.32,.45,.58,flap-.004]:[slat,.3,.5,flap-.01],tail=[flap+(fine?.004:.01),.82,.92,1]
  for(const {skin,map,z} of sides(stations,upright)){
    m.put(F.ALUMINIUM,hide(skin,xs,front)).put(F.OWN,hide(skin,xs,back),hide(skin,xs,tail)).put(F.GAP,hide(skin,xs,[flap-.012,flap+.012],-.006))
    const line=(c,a,b,w)=>trace(map,steps(a,b,Math.ceil((b-a)/1.6)).map(x=>[x,z(x,c)]),w,{closed:false,lift:.004})
    const across=(x,a,b,w)=>trace(map,steps(a,b,4).map(c=>[x,z(x,c)]),w,{closed:false,lift:.0045})
    if(!fine){for(const x of cuts)m.put(F.GAP,across(x,flap,.995,.05));continue}
    m.put(F.GAP,line(slat,x0,x1,.014))
    for(const x of cuts)m.put(F.GAP,across(x,flap,.995,.022))
    for(const x of slats)m.put(F.GAP,across(x,.004,slat,.012))
    for(const [a,b] of spoil){
      const w=(b-a)/3
      for(let i=0;i<3;i++)m.put(F.GAP,trace(map,dense([[a+w*i+.03,z(a+w*i+.03,flap-.14)],[a+w*(i+1)-.03,z(a+w*(i+1)-.03,flap-.14)],[a+w*(i+1)-.03,z(a+w*(i+1)-.03,flap-.02)],[a+w*i+.03,z(a+w*i+.03,flap-.02)]],.5),.013,{lift:.005}))
    }
    // Lines of screws and small lids along the tank.
    for(const [a,b,c,w] of covers)for(let x=a;x<b;x+=.62)m.put(F.GAP,trace(map,oval(x,z(x,c),.4,w),.01,{lift:.0045}))
    for(const x of steps(x0+.4,x1-.3,Math.round((x1-x0)/1.9)))m.put(F.GAP,across(x,slat+.01,flap-.15,.007))
    for(const x of moving)m.put(F.STEEL,bead(map,[[x,z(x,flap-.03)],[x,z(x,flap+.09)]],.07,.035,{closed:false}))
  }
  // Ribs where a wing has broken off.
  for(const [x,s] of [[x0,-1],[x1,1]]){
    const ring=(k,q)=>[...steps(0,1,9).map(c=>sweptAt(stations,x,c,1)),...steps(1,0,9).slice(1,-1).map(c=>sweptAt(stations,x,c,-1))].map(([a,b,c])=>upright?[b*k,a+q,c]:[a+q,b*k,c])
    const n=upright?[0,s,0]:[s,0,0],o=ring(1,0),i=ring(.8,-s*.02)
    for(let k=0;k<o.length;k++){const j=(k+1)%o.length;m.put(F.ALUMINIUM,face([o[k],o[j],i[j],i[k]],n))}
    m.put(F.DARK_STEEL,face(i,n))
  }
  return m
}
function wicks(m,stations,upright,xs){
  for(const x of xs){const [a,b,c]=sweptAt(stations,x,1,1),p=upright?[b,a,c]:[a,b,c];m.put(F.BLACK,rod([p[0],p[1],p[2]-.03],[p[0],p[1],p[2]+.2],.007,4))}
  return m
}
function landingLamp(m){
  const [{skin}]=sides(rootWing,false)
  for(const x of [1.95,2.3]){
    m.put(F.CLEAR,hide(skin,steps(x,x+.28,3),[.001,.01,.03,.05],.014)).put(F.REFLECTOR,hide(skin,steps(x+.02,x+.26,3),[.001,.01,.03,.048],.005))
  }
  return m
}
// The canoe below a flap that hides its rail.
function track(fine){
  const at=(a,t)=>{const k=Math.sin(PI*Math.min(1,t*.92+.04))**.62,tip=t<.3?1:1-.55*((t-.3)/.7)**2;return [cos(a)*.125*k,sin(a)*.2*k*tip+(sin(a)>0?.0:-.02)+.05*t,-1.15+t*2.5]}
  const m=model().put(F.OWN,hide(surface(at,p=>[p[0],p[1]-.03,0]),steps(0,TAU,fine?20:10),steps(0,1,fine?14:8)))
  if(!fine)return m
  const S=surface(at,p=>[p[0],p[1]-.03,0])
  for(const t of [.3,.66])m.put(F.GAP,trace(S,steps(0,TAU,20).slice(0,-1).map(a=>[a,t]),.006,{lift:.004}))
  return m
}

// ---- the fairing between the wings and the hull ----
function keel(fine){
  const m=model().put(F.OWN,pod([0,2.02,-.2],[3.9,1.36,9.6],.62,fine?40:24,fine?14:8)),low=x=>2.02-.68*Math.cos(Math.asin(Math.min(1,Math.abs(x)/1.95)))**.3
  const S=surface((x,z)=>[x,1.345,z],()=>[0,-1,0])
  for(const s of SIDES){
    m.put(F.BLACK,patch(S,rect(s*.78,1.35,1.05,1.7,.12),.012))
    if(!fine)continue
    m.put(F.ALUMINIUM,rim(S,rect(s*.78,1.35,1.15,1.8,.15),rect(s*.78,1.35,1.05,1.7,.12),.004,.016))
    m.put(F.GAP,trace(S,rect(s*.7,-1.6,1.1,1.5,.08),.012,{lift:.006}),trace(S,rect(s*.6,3.1,.8,.9,.08),.012,{lift:.006}))
    // Scoops for the coolers, and their outlets.
    m.put(F.GAP,patch(S,[[s*.55,-3.5],[s*.62,-3.25],[s*.72,-2.8],[s*.38,-2.8],[s*.48,-3.25]],.007))
    for(let i=0;i<7;i++)m.put(F.DARK_STEEL,beam([s*.42,1.335,-.55+i*.07],[s*.98,1.335,-.55+i*.07],.05,.012,false))
    for(let i=0;i<6;i++)m.put(F.GAP,patch(S,rect(s*(.3+.08*i),2.35,.04,.36),.007))
  }
  if(fine)m.put(F.GAP,trace(S,[[0,-4.1],[0,3.8]],.01,{closed:false,lift:.006})).put(F.STEEL,rod([0,1.36,3.4],[0,1.08,3.62],.03,8)).put(F.RED_LENS,turnedZ([[0,.09],[.05,.08],[.1,.045],[.12,0]],14).turned(0,PI/2).moved(0,1.35,.6)).put(F.ALUMINIUM,turnedZ([[-.02,.115],[.02,.11],[.02,.08]],14).turned(0,PI/2).moved(0,1.35,.6))
  return low?m:m
}

// ---- the engine ----
const COWL=[[.24,1.02],[.45,1.055],[.8,1.085],[1.2,1.095],[1.55,1.085],[2,1.04],[2.55,.95],[3.02,.85]]
const cowlR=z=>{const i=Math.max(0,Math.min(COWL.length-2,COWL.findIndex(([q])=>q>z)-1)),[a,r]=COWL[i],[b,s]=COWL[i+1];return r+(s-r)*(z-a)/(b-a)}
const cowl=surface((a,z)=>[cos(a)*cowlR(z),sin(a)*cowlR(z),z],p=>[p[0],p[1],0])
function blades(m,n,fine){
  for(let i=0;i<n;i++){
    const t=i/n*TAU,us=steps(.24,.795,fine?5:2),at=(r,k,s)=>{
      const q=(r-.24)/.555,twist=.35+q*.75,w=.13+.07*Math.sin(q*2.2),a=t+(k*cos(twist)*0+k*sin(twist)*w)/Math.max(.3,r)+q*q*.12
      return [cos(a)*r,sin(a)*r,.56+k*cos(twist)*w+s*.006*(1-k*k)]
    }
    for(const s of SIDES){
      const S=surface((r,k)=>at(r,k,s),()=>[-s*sin(t)*.7,s*cos(t)*.7,s*-.7])
      m.put(F.DARK_STEEL,hide(S,us,fine?[-1,-.4,.3,1]:[-1,1]))
      if(fine)m.put(F.STEEL,hide(S,us,[-1,-.86],.002))
    }
  }
}
export function engine(fine){
  const m=model(),n=fine?48:20
  const lip=[[.13,.815],[.05,.842],[.012,.872],[0,.9],[.012,.93],[.055,.962],[.13,.995],[.24,1.02]]
  m.put(F.ALUMINIUM,turnedZ(fine?lip:lip.filter((_,i)=>i%2||!i),n))
  m.put(F.GREY,turnedZ([[.75,.8],[.4,.798],[.13,.815]],n))
  m.put(F.OWN,turnedZ(fine?COWL:COWL.filter((_,i)=>i%2===0||i===7),n))
  m.put(F.STEEL,turnedZ([[3.02,.85],[3.06,.838],[3.02,.815]],n)).put(F.DARK_STEEL,turnedZ([[3.02,.815],[2.4,.79],[1.7,.8]],n))
  m.put(F.BLACK,turnedZ([[.78,.8],[.78,.2]],n).reversed(),turnedZ([[1.72,.8],[1.72,.5]],n))
  // The hot core with its cone.
  m.put(F.STEEL,turnedZ([[1.7,.6],[2.3,.62],[2.9,.55],[3.4,.44],[3.42,.425]],n)).put(F.BLACK,turnedZ([[3.42,.425],[3,.42]],n),turnedZ([[3.02,.42],[3.02,.1]],n))
  m.put(F.DARK_STEEL,turnedZ([[3,.33],[3.35,.31],[3.7,.18],[3.95,.05],[3.97,0]],fine?28:14))
  blades(m,fine?24:12,fine)
  m.put(F.BLACK,turnedZ([[.2,0],[.215,.05],[.28,.12],[.4,.19],[.56,.235],[.7,.25]],fine?28:12))
  // A white curl on the hub shows people on the apron whether it turns.
  const hub=surface((a,z)=>{const r=.235*Math.sqrt(Math.max(0,(z-.2)/.36));return [cos(a)*r,sin(a)*r,z]},p=>[p[0],p[1],0])
  m.put(F.WHITE,trace(hub,steps(0,1,10).map(t=>[t*4.4,.23+t*.2]),.035,{closed:false,lift:.006}))
  pylon(m,fine)
  if(!fine)return m
  const hoop=(z,w)=>trace(cowl,steps(0,TAU,n).slice(0,-1).map(a=>[a,z]),w,{lift:.004}),run=(a,z0,z1,w=.01)=>trace(cowl,steps(z0,z1,6).map(z=>[a,z]),w,{closed:false,lift:.004})
  m.put(F.GAP,hoop(.26,.012),hoop(1.62,.018),run(-PI/2,.28,2.98,.014),run(PI/2-.16,.28,2.98),run(PI/2+.16,.28,2.98))
  m.put(F.RED,hoop(.92,.03))
  for(const s of SIDES){
    const S=surface((u,z)=>{const r=cowlR(z),a=s>0?u/1.08:PI-u/1.08;return [cos(a)*r,sin(a)*r,z]},p=>[p[0],p[1],0])
    m.put(F.GAP,trace(S,dense(rect(.25,1.12,.46,.42,.05),.2),.01,{lift:.005}),trace(S,dense(rect(-.5,2.1,.34,.6,.05),.2),.01,{lift:.005}))
    for(const z of [1.02,1.22])m.put(F.STEEL,patch(S,rect(.05,z,.05,.09,.01),.007))
    for(let i=0;i<6;i++)m.put(F.GAP,patch(S,rect(.62+i*.045,1.95,.022,.3),.0055))
    // Latches along the bottom hold the doors of the cowling together.
    for(const z of [.5,.9,1.3,1.8,2.3,2.8])m.put(F.STEEL,bead(cowl,[[-PI/2+s*.035,z-.07],[-PI/2+s*.035,z+.07]],.035,.014,{closed:false}))
  }
  const strake=[cos(.72),sin(.72)],r=1.07
  m.put(F.OWN,...SIDES.map(s=>face([[strake[0]*r+s*.008,strake[1]*r,.75],[strake[0]*r+s*.008,strake[1]*r,1.7],[strake[0]*(r+.26)+s*.008,strake[1]*(r+.26),1.7],[strake[0]*(r+.17)+s*.008,strake[1]*(r+.17),1.25]],[s*strake[1],-s*strake[0],0])))
  m.put(F.STEEL,rod([.1,-1.06,1.5],[.12,-1.2,1.62],.02,6)).put(F.BLACK,box(-.05,.05,-1.12,-1.02,2.0,2.35))
  for(let i=0;i<22;i++){const a=TAU*i/22;m.put(F.ALUMINIUM,beam([cos(a)*.3,sin(a)*.3,.77],[cos(a+.1)*.78,sin(a+.1)*.78,.77],.05,.01,false))}
  return m
}
function pylon(m,fine){
  // [z, lowest, highest, half width]
  const list=[[.72,1.02,1.1,.02],[1,1.03,1.2,.09],[1.7,.98,1.3,.15],[2.6,.8,1.34,.17],[3.4,.62,1.3,.17],[4.3,.72,1.16,.13],[5.3,.86,1.04,.04]]
  for(const s of SIDES){
    const S=surface((k,t)=>{const i=Math.min(list.length-2,Math.max(0,Math.floor(t))),q=t-i,[z,a,b,w]=list[i].map((x,j)=>x+(list[i+1][j]-x)*q);return [s*w,a+(b-a)*k,z]},()=>[s,0,0])
    m.put(F.GREY,hide(S,[0,1],list.map((_,i)=>i)))
    if(fine)m.put(F.GAP,trace(S,[[.12,2.2],[.88,2.2],[.88,3.6],[.12,3.6]],.012,{lift:.004}))
  }
  for(const k of [1,2])m.put(F.GREY,...list.slice(1).map((b,i)=>{const a=list[i];return face([[-a[3],a[k],a[0]],[a[3],a[k],a[0]],[b[3],b[k],b[0]],[-b[3],b[k],b[0]]],[0,k>1?1:-1,0])}))
}

// ---- legs ----
function strut(m,x,y0,y1,r,fine){
  m.put(F.GREY,rod([x,y0+(y1-y0)*.42,0],[x,y1,0],r,fine?16:8)).put(F.CHROME,rod([x,y0,0],[x,y0+(y1-y0)*.45,0],r*.68,fine?16:6))
  if(fine)m.put(F.STEEL,rod([x,y0+(y1-y0)*.41,0],[x,y0+(y1-y0)*.45,0],r*1.12,16),rod([x,y0+(y1-y0)*.8,0],[x,y0+(y1-y0)*.84,0],r*1.12,16))
}
function links(m,y0,y1,z){
  // Two arms like scissors keep the wheels straight.
  const mid=[0,(y0+y1)/2,z*2.1]
  for(const s of SIDES)m.put(F.STEEL,beam([s*.07,y0,z],[s*.02,mid[1],mid[2]],.035,.06),beam([s*.07,y1,z],[s*.02,mid[1],mid[2]],.035,.06))
  m.put(F.DARK_STEEL,rod([-.06,mid[1],mid[2]],[.06,mid[1],mid[2]],.035,8))
}
const chock=(m,x,z,s)=>{
  m.put(F.YELLOW,...SIDES.map(k=>face([[x+k*.2,.0,z],[x+k*.2,.0,z+s*.26],[x+k*.2,.17,z+s*.2],[x+k*.2,.17,z+s*.14]],[k,0,0])))
  m.put(F.YELLOW,face([[x-.2,0,z],[x+.2,0,z],[x+.2,.17,z+s*.14],[x-.2,.17,z+s*.14]],[0,.5,-s]),face([[x-.2,.17,z+s*.14],[x+.2,.17,z+s*.14],[x+.2,.17,z+s*.2],[x-.2,.17,z+s*.2]],[0,1,0]),face([[x-.2,.17,z+s*.2],[x+.2,.17,z+s*.2],[x+.2,0,z+s*.26],[x-.2,0,z+s*.26]],[0,.2,s]))
}
function mainLeg(fine){
  const m=model(),r=.58,wide=.4
  for(const s of SIDES)m.add(wheel(r,.42,{fine,sides:fine?26:10}).moved(s*wide,r,0))
  m.put(F.DARK_STEEL,rod([-wide,r,0],[wide,r,0],.075,fine?12:6))
  strut(m,0,r-.02,2.5,.125,fine)
  m.put(F.GREY,beam([0,1.5,.05],[-.95,2.42,.05],.09,.07),beam([0,1.35,0],[0,2.4,-1.1],.08,.06))
  // The door hangs on the outer side of the leg.
  m.put(F.OWN,slab(.27,.3,.98,2.42,-.42,.42,.012))
  if(!fine)return m
  m.put(F.GREY,box(.255,.27,1.05,2.36,-.34,.34)).put(F.STEEL,rod([.27,1.25,.1],[.06,1.35,.02],.022,8),rod([.27,2.1,.1],[.06,2.1,.02],.022,8))
  links(m,.72,1.42,.13)
  for(const s of SIDES){
    m.put(F.DISC,turnedX([[-.08,.12],[-.08,.29],[-.05,.3],[.05,.3],[.08,.29],[.08,.12]],24).moved(s*.17,r,0))
    for(let i=0;i<6;i++){const a=TAU*i/6+.3;m.put(F.DARK_STEEL,rod([s*.07,r+cos(a)*.2,sin(a)*.2],[s*.13,r+cos(a)*.2,sin(a)*.2],.036,8))}
    m.put(F.RUBBER,hose([[s*.1,r+.2,.06],[s*.13,.98,.17],[s*.06,1.2,.2],[.05*s,1.62,.13],[.05*s,2.4,.12]],.013,6))
    chock(m,s*wide,r*.62,1);chock(m,s*wide,-r*.62,-1)
  }
  m.put(F.STEEL,rod([-.34,2.05,.05],[-.6,2.3,-.35],.03,8)).put(F.DARK_STEEL,bolt([.13,1.72,0],[1,0,0],.03,.02),bolt([.13,2.05,0],[1,0,0],.03,.02)).put(F.RED,box(-.015,.015,1.5,1.9,.14,.146))
  m.put(F.STEEL,turnedX([[-.02,.06],[-.02,.085],[.02,.085],[.02,.06],[-.02,.06]],14).moved(0,.42,.0))
  return m
}
function noseLeg(fine){
  const m=model(),r=.38,wide=.24
  for(const s of SIDES)m.add(wheel(r,.24,{fine,sides:fine?22:8}).moved(s*wide,r,0))
  m.put(F.DARK_STEEL,rod([-wide,r,0],[wide,r,0],.05,fine?12:6))
  strut(m,0,r-.02,1.95,.085,fine)
  m.put(F.GREY,beam([0,1.18,0],[0,1.86,-.85],.06,.05))
  if(!fine)return m
  links(m,.5,1.05,.1)
  for(const s of SIDES){
    m.put(F.STEEL,rod([s*.09,1.28,.02],[s*.3,1.28,.02],.045,12),rod([s*.3,1.28,.02],[s*.36,1.28,.02],.026,8))
    // Lamps for landing and taxiing, one above the other.
    for(const [y,k] of [[1.52,.085],[1.32,.065]]){
      const lamp=model().put(F.GLOSS_BLACK,turnedZ([[-.02,k*.98],[.09,k*.7],[.11,0]],18)).put(F.STEEL,turnedZ([[-.02,k*.9],[-.03,k],[-.02,k*1.04],[.0,k]],18)).put(F.REFLECTOR,turnedZ([[.05,0],[.03,k*.6],[-.015,k*.9]],18).reversed()).put(F.CLEAR,turnedZ([[-.03,0],[-.02,k*.9]],18).reversed())
      m.add(lamp.moved(s*.16,y,-.12))
    }
    m.put(F.RUBBER,hose([[s*.04,.62,.09],[s*.08,.9,.14],[s*.05,1.2,.11],[s*.04,1.85,.08]],.01,6))
    chock(m,s*wide,r*.6,1);chock(m,s*wide,-r*.6,-1)
  }
  m.put(F.DARK_STEEL,beam([-.16,1.42,-.08],[.16,1.42,-.08],.03,.3)).put(F.STEEL,rod([0,.36,-.2],[0,.36,-.06],.03,8),turnedX([[-.02,.03],[-.02,.055],[.02,.055],[.02,.03],[-.02,.03]],12).moved(0,.36,-.23))
  m.put(F.RED,box(-.03,.03,.8,1.02,-.09,-.084))
  return m
}

export function* wings(){
  yield {name:'plankWing+',model:wing(straightWing,{flap:.72,slat:.07,n:8,cuts:[.4,3.4,6.6,9.7],spoil:[[.6,3.2],[3.6,6.4]],covers:[[.8,9.4,.3,.24]],moving:[1.4,2.8,4.4,5.8,7.4,8.8]}),shade:false}
  for(const fine of [true,false]){
    const plus=fine?'+':''
    const inner=wing(rootWing,{fine,n:7,cuts:[2.1,5.62],slats:[3.3,5.3,7.4],spoil:[[2.5,5.2],[5.9,9.1]],covers:[[2.6,9.2,.24,.24],[2.6,8.9,.42,.26]],moving:[3.1,4.7,6.6,8.3]})
    if(fine)landingLamp(inner)
    yield {name:'linerRoot'+plus,model:inner,shade:false}
    const outer=wing(tipWing,{fine,n:6,flap:.74,cuts:[12.9,16.3],slats:[11,13,15],spoil:[[9.9,12.6]],covers:[[9.8,16.4,.36,.2]],moving:[10.6,12.2,13.6,15.4]})
    if(fine)wicks(outer,tipWing,false,[13.4,14.2,15,15.8,16.5])
    yield {name:'linerTip'+plus,model:outer,shade:false}
    const fin=wing(finned,{fine,upright:true,flap:.68,slat:.07,n:6,cuts:[.7],slats:[],covers:[],moving:[1.4,2.6,3.8,5]})
    if(fine)wicks(fin,finned,true,[3.2,4,4.8,5.6])
    yield {name:'linerFin'+plus,model:fin,shade:false}
    yield {name:'linerTrack'+plus,model:track(fine),shade:false}
    yield {name:'linerKeel'+plus,model:keel(fine),shade:{reach:.6}}
    yield {name:'linerEngine'+plus,model:engine(fine),shade:{reach:.7}}
    yield {name:'linerGear'+plus,model:mainLeg(fine),shade:{reach:.35}}
    yield {name:'linerNoseGear'+plus,model:noseLeg(fine),shade:{reach:.3}}
  }
}
