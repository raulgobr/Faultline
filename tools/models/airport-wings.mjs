import {finned,sweptAt} from '../../src/game/areas/airport-mesh.js'
import {dense} from '../../src/game/automotive-mesh.js'
import {F,TAU,beam,bead,box,face,hide,model,patch,rect,rod,steps,surface,trace,turnedZ} from './airport-kit.mjs'

// Wings and engines from close by. Both sides of a wing carry the same seams, because
// the left wing is the right one turned over.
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

// The fin of the light aircraft. Its wings are in airport-kite.mjs.
export function* wings(){
  for(const fine of [true,false]){
    const fin=wing(finned,{fine,upright:true,flap:.68,slat:.07,n:6,cuts:[.7],slats:[],covers:[],moving:[1.4,2.6,3.8,5]})
    if(fine)wicks(fin,finned,true,[3.2,4,4.8,5.6])
    yield {name:'linerFin'+(fine?'+':''),model:fin,shade:false}
  }
}
