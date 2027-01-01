import {foil,shapeOf,stationAt} from '../../src/game/airliner-shape.js'
import {F,PI,R,SIDES,TAU,TYPES,bead,beam,bolt,cos,dense,face,hide,max,min,model,paint,painted,patch,pod,rect,rod,sin,slab,steps,surface,trace,turnedZ,unit} from './airliners-kit.mjs'

// The engines, with a cowling of one metre in radius and the fan at the origin, and
// the pylons that carry them. The game scales them, see airliner-parts.js.
const profile=list=>{const f=z=>{let i=0;while(i<list.length-2&&z>list[i+1][0])i++;const [a,r]=list[i],[b,s]=list[i+1];return r+(s-r)*(z-a)/(b-a)};return f}
// Outside of the cowling: [z, radius]. The rear part slides back to brake.
const COWL=[[-.52,.9],[-.38,.945],[-.2,.975],[0,.993],[.2,1],[.45,.998],[.62,.99]],SLEEVE=[[.62,.99],[.85,.968],[1.1,.93],[1.35,.878],[1.6,.812],[1.74,.77]]
const outside=profile([...COWL,...SLEEVE.slice(1)]),along=z=>(z+.7)/2.45
export const cowl=surface((a,z)=>[cos(a)*outside(z),sin(a)*outside(z),z],p=>[p[0],p[1],0])
const turned=(list,n,region)=>painted(turnedZ(list,n),region,v=>along(v[2]))

// From further away: one shell, a dark hole and the cone behind.
function plainShell(n=10){
  const m=model(),pick=(list,...i)=>i.map(k=>list[k])
  m.put(F.ALUMINIUM,turnedZ([[-.5,.775],[-.7,.838],[-.52,.9]],n)).put(F.OWN,turned(pick(COWL,0,2,6),n,R.COWL)).put(F.GREY,turnedZ([[.05,.82],[-.5,.775]],n))
  return m.put(F.STEEL,turnedZ([[.95,.58],[1.75,.565],[2.42,.405]],n)).put(F.DARK_STEEL,turnedZ([[2.42,.405],[2.3,.3],[2.86,0]],n))
}
export function turbofan(fine=true,sides=20){
  if(!fine)return plainShell(sides)
  const m=model(),n=44
  const lip=[[-.5,.775],[-.6,.79],[-.665,.812],[-.7,.838],[-.688,.862],[-.64,.882],[-.58,.893],[-.52,.9]]
  m.put(F.ALUMINIUM,turnedZ(fine?lip:lip.filter((_,i)=>i%3===0||i===7),n))
  m.put(F.OWN,turned(COWL.filter((_,i)=>fine||i%2===0),n,R.COWL))
  // The intake with its lining, then the case around the fan.
  m.put(F.GREY,turnedZ([[-.12,.825],[-.3,.8],[-.5,.775]],n)).put(F.STEEL,turnedZ([[.22,.83],[.12,.832],[-.12,.825]],n))
  m.put(F.BLACK,turnedZ([[.62,.83],[.22,.83]],n),turnedZ([[.3,.83],[.3,.2]],n).reversed())
  // Below the sleeve: the cascades that turn the air, seen when it is back.
  m.put(F.DARK_STEEL,turnedZ([[.62,.9],[1.2,.875],[1.22,.8]],n))
  // The hot core.
  const core=[[.95,.58],[1.35,.6],[1.75,.565],[2.15,.475],[2.42,.405]]
  m.put(F.STEEL,turnedZ(core,n)).put(F.DARK_STEEL,turnedZ([[2.42,.405],[2.4,.385],[2,.4]],n),turnedZ([[1.95,.31],[2.3,.3],[2.6,.2],[2.82,.075],[2.86,0]],fine?36:8))
  m.put(F.BLACK,turnedZ([[2,.4],[2,.05]],n),turnedZ([[.95,.8],[.95,.5]],n))
  // Guide vanes behind the fan, struts in the duct.
  for(let i=0;i<24;i++){const a=TAU*i/24;m.put(F.ALUMINIUM,beam([cos(a)*.34,sin(a)*.34,.26],[cos(a+.09)*.82,sin(a+.09)*.82,.26],.055,.012,false))}
  m.put(F.ALUMINIUM,turnedZ([[.2,.42],[.22,.44],[.29,.44]],40))
  for(let i=0;i<22;i++){const a=TAU*i/22;for(const z of [.74,1])m.put(F.STEEL,beam([cos(a)*.905,sin(a)*.905,z],[cos(a+.24)*.9,sin(a+.24)*.9,z+.01],.06,.02,false))}
  const hoop=(z,w,f=F.GAP)=>m.put(f,trace(cowl,steps(0,TAU,n).slice(0,-1).map(a=>[a,z]),w,{lift:.003}))
  hoop(-.515,.008);hoop(-.1,.01)
  const run=(a,z0,z1,w=.009)=>m.put(F.GAP,trace(cowl,steps(z0,z1,6).map(z=>[a,z]),w,{closed:false,lift:.003}))
  run(-PI/2,-.1,.61,.012);run(PI/2-.2,-.1,.61);run(PI/2+.2,-.1,.61)
  for(const s of SIDES){
    const S=surface((u,z)=>{const r=outside(z),a=s>0?u:PI-u;return [cos(a)*r,sin(a)*r,z]},p=>[p[0],p[1],0]),lid=(u,z,h,w)=>m.put(F.GAP,trace(S,dense(rect(u,z,h,w,.04),.15),.008,{lift:.0035}))
    lid(.25,.24,.34,.3);lid(-.5,.32,.24,.36);lid(.85,.1,.16,.2)
    for(const z of [.16,.32])m.put(F.STEEL,patch(S,rect(.09,z,.04,.07,.01),.005))
    for(let i=0;i<7;i++)m.put(F.GAP,patch(S,rect(.6+i*.036,.42,.018,.22),.004))
    for(const z of [-.02,.14,.3,.46])m.put(F.STEEL,bead(cowl,[[-PI/2+s*.035,z-.05],[-PI/2+s*.035,z+.05]],.03,.012,{closed:false}))
    // A strake on each shoulder keeps the air on the wing.
    const a=PI/2-s*.82,p=(z,h)=>[cos(a)*(outside(z)+h),sin(a)*(outside(z)+h),z],o=[-sin(a),cos(a),0],q=[p(-.22,-.01),p(.42,-.01),p(.42,.24),p(.12,.2)]
    for(const k of SIDES)m.put(F.OWN,painted(face(q.map(v=>v.map((x,j)=>x+o[j]*k*.008)),o.map(x=>x*k)),R.PLAIN))
    m.put(F.OWN,painted(beam(q[0],q[3],.018,.012),R.PLAIN),painted(beam(q[3],q[2],.018,.012),R.PLAIN))
  }
  m.put(F.STEEL,rod([.08,-.98,.5],[.1,-1.1,.62],.018,6)).put(F.BLACK,slab(-.045,.045,-1.03,-.97,.3,.56,.01))
  // Bolts around the lip.
  for(let i=0;i<30;i++){const a=TAU*(i+.5)/30;m.put(F.STEEL,bolt(cowl.at(a,-.5,.001),cowl.normal(a,-.5),.007,.003))}
  return m
}
// The rear half of the cowling with its teeth, which mix the cold air with the still one.
export function sleeve(fine=true,sides=20){
  if(!fine)return model().put(F.OWN,turned([SLEEVE[0],SLEEVE[3],SLEEVE[5]],sides,R.COWL)).put(F.BLACK,turnedZ([[1.74,.75],[1.5,.55]],sides))
  const m=model(),n=48,teeth=16
  m.put(F.OWN,turned(SLEEVE,n,R.COWL))
  m.put(F.DARK_STEEL,turnedZ([[1.74,.75],[1.4,.82],[.95,.86],[.64,.955]],n)).put(F.STEEL,turnedZ([[.625,.99],[.625,.94]],n).reversed())
  for(let i=0;i<teeth;i++){
    const at=(a,z,r)=>[cos(a)*r,sin(a)*r,z],a=TAU*i/teeth,b=TAU*(i+1)/teeth,c=(a+b)/2
    m.put(F.OWN,painted(face([at(a,1.738,.77),at(c,1.738,.772),at(c,1.86,.735)],[cos(c),sin(c),.3]),R.COWL,1),painted(face([at(c,1.738,.772),at(b,1.738,.77),at(c,1.86,.735)],[cos(c),sin(c),.3]),R.COWL,1))
    m.put(F.DARK_STEEL,face([at(a,1.738,.752),at(b,1.738,.752),at(c,1.86,.727)],[-cos(c),-sin(c),0]))
  }
  for(const s of SIDES)for(const a of [PI/2-s*.16,-PI/2+s*.05])m.put(F.GAP,trace(cowl,steps(.64,1.72,8).map(z=>[a,z]),.01,{closed:false,lift:.003}))
  m.put(F.GAP,trace(cowl,steps(0,TAU,n).slice(0,-1).map(a=>[a,.632]),.014,{lift:.003}))
  return m
}
// Twenty-two wide blades with a swept edge around a hub with a white curl on it.
// `plain` is the one in the mesh of the whole plane, without blades.
export function fan(fine=true,plain=false){
  const m=model(),n=22,hub=surface((a,z)=>{const r=.27*Math.sqrt(max(0,(z+.36)/.42));return [cos(a)*r,sin(a)*r,z]},p=>[p[0],p[1],0])
  m.put(F.BLACK,turnedZ(steps(0,1,fine?10:1).map(t=>[-.36+.42*t*t,.27*t]),fine?32:8))
  if(!fine){
    m.put(plain?F.DARK_STEEL:F.BLACK,turnedZ([[.02,.82],[.02,.2]],plain?10:18).reversed())
    if(!plain)for(let i=0;i<n;i++){
      const a=TAU*i/n,p=(r,q,z)=>[cos(a+q)*r,sin(a+q)*r,z]
      m.put(F.STEEL,face([p(.27,0,-.03),p(.55,-.02,-.05),p(.81,.1,-.03),p(.81,.25,-.01),p(.55,.16,-.01),p(.27,.34,-.01)],[0,0,-1]))
    }
    return m
  }
  m.put(F.BLACK,turnedZ([[.06,.27],[.16,.27]],32))
  m.put(F.WHITE,trace(hub,steps(0,1,14).map(t=>[t*4.7,-.345+.3*t]),.034,{closed:false,lift:.004}))
  for(let i=0;i<n;i++){
    const t=i/n*TAU,us=steps(.26,.818,5),at=(r,k,s)=>{
      const q=(r-.26)/.558,twist=.3+q*.82,half=(.095+.06*sin(q*2.4)),bend=.1*sin(q*PI)-.09*q*q,a=t+(k*half*sin(twist))/max(.3,r)+bend*.35
      return [cos(a)*r+-sin(a)*s*.006*(1-k*k)*cos(twist),sin(a)*r+cos(a)*s*.006*(1-k*k)*cos(twist),.05+k*half*cos(twist)*1.05-.05*q*q+s*.006*(1-k*k)*-sin(twist)]
    }
    for(const s of SIDES){
      const S=surface((r,k)=>at(r,k,s),()=>[-s*sin(t)*.7,s*cos(t)*.7,s*-.7])
      m.put(F.DARK_STEEL,hide(S,us,[-.82,0,1])).put(F.ALUMINIUM,hide(S,us,[-1,-.82]))
    }
  }
  return m
}
// What the eye sees of a fan at speed: a dim disc with the curl drawn out to rings.
// It closes the engine from both ends, or one looks through it.
export function blur(){
  const m=model(),hub=surface((a,z)=>{const r=.27*Math.sqrt(max(0,(z+.36)/.42));return [cos(a)*r,sin(a)*r,z]},p=>[p[0],p[1],0])
  m.put(F.BLACK,turnedZ(steps(0,1,8).map(t=>[-.36+.42*t*t,.27*t]),32)).put(F.GREY,trace(hub,steps(0,TAU,32).slice(0,-1).map(a=>[a,-.2]),.05,{lift:.003}))
  return m.put(F.DARK_STEEL,turnedZ([[.02,.26],[.03,.55],[0,.82]],48)).put(F.BLACK,turnedZ([[.02,.82],[.05,.55],[.04,.26]],24))
}

// ---- the turboprop ----
// Its nacelle in the frame of the plane, so that it meets the wing.
export function nacelle(type,fine=true){
  const m=model(),[[x,y,z,r]]=TYPES[type].engines,[,front,chord,high]=stationAt(shapeOf(type).wing,x),n=fine?36:10
  const list=[[z+.12,.33,.36,0],[z+.35,.47,.56,-.02],[z+.8,.56,.74,-.06],[z+1.5,.6,.84,-.06],[z+2.6,.6,.86,-.02],[front+chord*.55,.56,.74,.02],[front+chord*1.02,.4,.42,.1],[front+chord*1.35,.12,.12,.2]]
  const S=surface((a,t)=>{const i=min(list.length-2,max(0,Math.floor(t))),k=t-i,e=k*k*(3-2*k),[q,w,h,d]=list[i].map((v,j)=>v+(list[i+1][j]-v)*(j?e:k)),c=cos(a),s=sin(a),g=(Math.abs(c)**2.5+Math.abs(s)**2.5)**(-1/2.5);return [x+c*g*w,y+d+s*g*h,q]},p=>[p[0]-x,p[1]-y,0])
  m.put(F.OWN,painted(hide(S,steps(0,TAU,n),steps(0,7,fine?21:7)),R.COWL,v=>v[7]/7)).put(F.DARK_STEEL,turnedZ([[z+.12,.34],[z+.12,.0]],n).reversed().moved(x,y,0))
  // The scoop below the spinner and the outlet on the outer side.
  m.put(F.BLACK,pod([x,y-.55,z+.36],[.62,.24,.3],.5,fine?20:8,fine?8:4))
  if(!fine)return m
  m.put(F.ALUMINIUM,trace(surface((a,q)=>[x+cos(a)*(.32+q),y-.55+sin(a)*(.13+q),z+.2],()=>[0,0,-1]),steps(0,TAU,24).slice(0,-1).map(a=>[a,0]),.05,{lift:.02}))
  for(const s of SIDES){
    const a=s>0?-.35:PI+.35,p=S.at(a,3.4,-.05),q=S.at(a,4,.12)
    m.put(F.DARK_STEEL,rod(p,[q[0],q[1],q[2]],.15,16),rod([q[0],q[1],q[2]-.02],[q[0]+s*.03,q[1]-.02,q[2]+.16],.13,16,{r2:.12})).put(F.BLACK,rod([q[0]+s*.03,q[1]-.02,q[2]+.161],[q[0]+s*.03,q[1]-.02,q[2]+.166],.105,16))
    for(const [u,v,h,w] of [[s>0?.35:PI-.35,2.4,.5,.9],[s>0?-.15:PI+.15,1.6,.4,.7]])m.put(F.GAP,trace(S,rect(u,v,h,w,.08),.02,{lift:.003}))
  }
  for(const t of [1,2.9,4.4])m.put(F.GAP,trace(S,steps(0,TAU,n).slice(0,-1).map(a=>[a,t]),.03,{lift:.003}))
  return m
}
// Six curved blades, each a metre wide at most a third of it, made for a disc of one metre.
export function propeller(fine=true){
  const m=model(),n=6
  m.put(F.OWN,painted(turnedZ(steps(0,1,fine?10:3).map(t=>[-.34+.4*t**1.8,.165*Math.sin(t*PI/2)]),fine?28:8),R.TIP,.5)).put(F.DARK_STEEL,turnedZ([[.06,.165],[.1,.16]],fine?28:8))
  for(let i=0;i<n;i++){
    const t=i/n*TAU,us=fine?[.13,.2,.3,.42,.55,.68,.8,.9,.965,1]:[.13,.55,1],at=(r,k,s)=>{
      const q=(r-.13)/.87,twist=.32+q*.86,half=(.05+.045*Math.sin(min(1,q*1.25)*PI*.86))*(q>.93?Math.sqrt(max(.02,1-((q-.93)/.07)**2)):1),lag=.1*sin(q*PI*.9)-.2*q**3
      const a=t+(k*half*sin(twist)+lag*.45)/max(.2,r),thick=(.022-.017*q)*(1-k*k)
      return [cos(a)*r-sin(a)*s*thick*cos(twist),sin(a)*r+cos(a)*s*thick*cos(twist),k*half*cos(twist)-s*thick*sin(twist)+lag*.3]
    }
    for(const s of SIDES){
      const S=surface((r,k)=>at(r,k,s),()=>[-s*sin(t)*.7,s*cos(t)*.7,s*-.7])
      m.put(F.BLACK,hide(S,us.filter(u=>u<=.9),fine?[-1,-.75,0,1]:[-1,1])).put(F.YELLOW,hide(S,us.filter(u=>u>=.9&&u<=.965),fine?[-1,0,1]:[-1,1])).put(F.BLACK,hide(S,us.filter(u=>u>=.965),fine?[-1,0,1]:[-1,1]))
      if(fine)m.put(F.STEEL,hide(S,us.filter(u=>u>=.42&&u<=.9),[-1,-.8],.0015))
    }
    if(fine)m.put(F.STEEL,rod([cos(t)*.1,sin(t)*.1,0],[cos(t)*.19,sin(t)*.19,0],.035,10))
  }
  return m
}
// At speed the eye sees the spinner, a veil with the ring of the yellow tips and ghosts
// of the blades. Veil and ghosts are drawn with holes to look through.
export const propellerHub=()=>model().put(F.OWN,painted(turnedZ(steps(0,1,8).map(t=>[-.34+.4*t**1.8,.165*Math.sin(t*PI/2)]),24),R.TIP,.5))
export function propellerDisc(){
  const m=model()
  for(const [r0,r1,stuff] of [[.17,.9,F.BLACK],[.9,.965,F.YELLOW],[.965,1,F.BLACK]])
    m.put(stuff,turnedZ([[-.03*r0*r0,r0],[-.03*r1*r1,r1]],40),turnedZ([[-.03*r1*r1,r1],[-.03*r0*r0,r0]],40))
  return m
}

// ---- pylons ----
export function pylon(type,index,m,fine=true){
  const t=TYPES[type],s=shapeOf(type),[x,y,z,r]=t.engines[index],w=s.wing,hub=[x,y]
  if(type==='bizjet'){
    // From the side of the hull to the cowling.
    const S=k=>surface((u,q)=>[.6+(x-r*.86-.6)*u,y+k*.1*Math.sqrt(max(0,1-(q*2-1)**2))-.06*(1-u),z-.2+1.9*q],()=>[0,k,0])
    for(const k of SIDES)m.put(F.OWN,painted(hide(S(k),steps(0,1,fine?4:1),fine?[0,.04,.15,.35,.6,.85,1]:[0,.3,1]),R.PLAIN))
    return m
  }
  const [,front,chord]=stationAt(w,x),wing=(q,k)=>{const c=(q-front)/chord;return c<=0?foil(w,x,0,1)[1]:foil(w,x,min(.98,c),k)[1]}
  const list=[],z0=z-r*.05,z1=front+chord*.62
  for(const u of steps(0,1,fine?14:4)){
    const q=z0+(z1-z0)*u,e=(q-z)/r,shell=e<1.7?outside(e):.55
    const top=q<front?hub[1]+r*outside(min(1.7,e))*.985+(foil(w,x,.0,1)[1]+.12*r-(hub[1]+r*outside(min(1.7,e))*.985))*Math.min(1,((q-z0)/(front-z0))**1.5):wing(q,-1)+.05
    const low=e<1.6?hub[1]+r*shell*.93:Math.min(top-.02,hub[1]+r*.45+(q-(z+1.6*r))/(z1-z-1.6*r)*(wing(z1,-1)-hub[1]-r*.45))
    list.push([q,Math.min(low,top-.01),top,r*.13*Math.sqrt(max(.04,sin(PI*min(1,u*.93+.05))))])
  }
  const f=t=>{const i=min(list.length-2,max(0,Math.floor(t))),k=t-i;return list[i].map((v,j)=>v+(list[i+1][j]-v)*k)}
  for(const k of SIDES){
    const S=surface((u,t)=>{const [q,a,b,wd]=f(t);return [x+k*wd,a+(b-a)*u,q]},()=>[k,0,0])
    m.put(F.OWN,painted(hide(S,[0,.5,1],list.map((_,i)=>i)),R.PLAIN))
    if(fine)m.put(F.GAP,trace(S,[[.2,6.5],[.8,6.5],[.8,9.5],[.2,9.5]],.014,{lift:.003}),trace(S,[[.05,4.2],[.95,4.2]],.012,{closed:false,lift:.003}))
  }
  for(const j of [1,2])for(let i=1;i<list.length;i++){const a=list[i-1],b=list[i];m.put(F.OWN,painted(face([[x-a[3],a[j],a[0]],[x+a[3],a[j],a[0]],[x+b[3],b[j],b[0]],[x-b[3],b[j],b[0]]],[0,j>1?1:-1,0]),R.PLAIN))}
  return m
}
