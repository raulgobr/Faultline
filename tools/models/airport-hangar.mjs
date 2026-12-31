import * as kit from './kit.mjs'
import {F,TAU,Mesh,beam,bolt,box,face,hose,model,rod,slab,steps,turnedX,turnedY,turnedZ,vertex,wheel} from './airport-kit.mjs'
import {engine} from './airport-wings.mjs'

// One bay of a hangar from both sides: ribbed sheet on a frame of steel, trusses,
// skylights, doors on rails, and what stands along the walls. Modelled for the big
// hangar, 40 m wide; the flying club scales them.
const {PI,cos,sin}=Math,SIDES=[1,-1]
export const pieces=(m,...lists)=>{for(const list of lists)for(const [finish,mesh] of list)m.put(finish,mesh);return m}
// A steel section with two flanges from a to b.
export const girder=(a,b,w,h,t=.03)=>{
  const up=Math.abs(b[1]-a[1])>Math.hypot(b[0]-a[0],b[2]-a[2])?[0,0,1]:[0,1,0],o=k=>[a,b].map(p=>p.map((x,i)=>x+up[i]*k))
  return [beam(...o(h/2-t/2),...up[1]?[w,t]:[t,w]),beam(...o(-h/2+t/2),...up[1]?[w,t]:[t,w]),beam(a,b,...up[1]?[t,h-t]:[h-t,t],false)]
}
// Trapezoid sheet. `at(run,out)` places a point: metres along the wall, metres outwards.
export function ribbed(at,normal,from,to,y0,y1,fine,pitch=.32,deep=.05){
  const mesh=new Mesh(),n=fine?Math.round((to-from)/pitch):1,row=[]
  if(!fine)row.push([from,deep/2],[to,deep/2])
  else for(let i=0;i<n;i++){const a=from+(to-from)*i/n,p=(to-from)/n;row.push([a,0],[a+p*.42,0],[a+p*.52,deep],[a+p*.9,deep])}
  if(fine)row.push([to,0])
  for(let i=1;i<row.length;i++){
    const [a,b]=[row[i-1],row[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=normal((a[1]-b[1])/l,(b[0]-a[0])/l)
    mesh.quad(vertex(at(a,y0),n),vertex(at(b,y0),n),vertex(at(b,y1),n),vertex(at(a,y1),n))
  }
  return mesh
}

// ---- side wall, the outside towards +X ----
function wall(fine){
  const m=model(),out=(x0,s)=>[([u,d],y)=>[x0+s*d,y,u],(a,b)=>[s*b,0,a]]
  const sheets=(y0,y1,z0,z1)=>m.put(F.TINT,ribbed(...out(.1,1),z0,z1,y0,y1,fine),ribbed(...out(-.02,-1),z0,z1,y0,y1,fine))
  sheets(1,3.25,-4,4);sheets(4.55,8.2,-4,4);sheets(3.25,4.55,-4,-3.3);sheets(3.25,4.55,3.3,4)
  m.put(F.CONCRETE,box(-.3,.28,0,1,-4,4)).put(F.ALUMINIUM,box(.1,.31,1,1.05,-4,4))
  // A ribbon of windows in steel frames.
  m.put(F.WINDOW,box(.03,.07,3.3,4.5,-3.25,3.25))
  for(let i=0;i<=(fine?6:3);i++){const z=-3.3+6.6*i/(fine?6:3);m.put(F.DARK_STEEL,box(-.05,.16,3.25,4.55,z-.035,z+.035))}
  for(const y of [3.25,...fine?[3.92]:[],4.55])m.put(F.DARK_STEEL,box(-.05,.17,y-.035,y+.035,-3.3,3.3))
  for(const z of [-3.75,3.75])m.put(F.DARK_STEEL,...girder([-.36,0,z],[-.36,8.3,z],.3,.46))
  m.put(F.DARK_STEEL,...girder([-.1,8.32,-4],[-.1,8.32,4],.4,.4))
  for(const y of [2.1,5.4,6.9])m.put(F.GALVANISED,box(-.16,-.04,y-.08,y+.08,-4,4))
  m.put(F.GALVANISED,rod([.36,8.35,-4],[.36,8.35,4],.11,fine?12:6))
  if(!fine)return m
  for(const z of [-3.75,3.75])m.put(F.STEEL,box(-.62,-.1,1,1.03,z-.24,z+.24),...SIDES.flatMap(a=>SIDES.map(b=>bolt([-.36+a*.2,1.03,z+b*.18],[0,1,0],.03,.03))))
  for(const s of SIDES)m.put(F.STEEL,rod([-.3,4.7,s*-3.6],[-.3,8,s*3.6],.018,6))
  m.put(F.GALVANISED,rod([.3,.3,3.6],[.3,8.3,3.6],.055,10),hose([[.36,8.32,3.6],[.33,8.1,3.6],[.3,7.9,3.6]],.055,10),hose([[.3,.34,3.6],[.32,.16,3.6],[.5,.08,3.6]],.055,10))
  for(const y of [1.8,4.9,7.4])m.put(F.STEEL,box(.13,.36,y-.02,y+.02,3.53,3.67))
  // Vents, a lamp above, pipes and boxes within reach.
  pieces(m,kit.louvre({w:1.1,h:.7,at:[.17,2.35,-2.1],out:[1,0,0]}),kit.wallLamp({kind:'barn',size:.42,lit:true,at:[.17,5.3,0],out:[1,0,0]}),
    kit.cableTray({l:7.9,w:.24,h:.06,cables:5,at:[-.34,5.9,0],yaw:PI/2}),kit.pipe({path:[[-.3,7.4,-4],[-.3,7.4,4]],r:.045,joints:2,finish:F.RED}))
  m.put(F.GREY,slab(-.42,-.18,1.35,2.15,1.9,2.5,.015)).put(F.GAP,box(-.424,-.42,1.4,2.1,2.18,2.19)).put(F.RED,turnedY([[1.05,0],[1.05,.085],[1.5,.085],[1.56,.05],[1.6,.02]],14).moved(-.34,0,-2.9)).put(F.BLACK,hose([[-.34,1.6,-2.9],[-.44,1.62,-2.86],[-.46,1.3,-2.8],[-.44,1.1,-2.82]],.014,6))
  m.put(F.YELLOW,box(-.32,-.302,1.7,2.3,-3.3,-2.6)).put(F.BLACK,...[0,1,2].map(i=>box(-.325,-.302,1.76+i*.18,1.85+i*.18,-3.24,-2.66)))
  for(let z=-3.6;z<4;z+=.64)m.put(F.STEEL,bolt([.155,1.4,z],[1,0,0],.02,.01),bolt([.155,7.9,z],[1,0,0],.02,.01))
  return m
}

// ---- one bay of the roof ----
const WIDE=40.5,RISE=6,SHELL=.07,LIGHT=.62
const high=(u,top)=>RISE*((1-(2*u)**2)*(1-SHELL)+(top?SHELL:0)),lean=(u,s)=>{const d=-8*u*(1-SHELL)*RISE/WIDE,l=Math.hypot(1,d);return [-d/l*s,s/l,0]}
const bright=u=>Math.abs(Math.abs(u)-.235)<.1
function arch(m,z,fine,heavy=1){
  const n=fine?20:10,at=(u,d)=>[u*WIDE*.975,high(u)-.12-d,z],w=.16*heavy
  for(let i=0;i<n;i++){
    const a=-.5+i/n,b=a+1/n,c=(a+b)/2,deep=u=>.95*Math.min(1,(.5-Math.abs(u))*9+.12)
    m.put(F.DARK_STEEL,beam(at(a,0),at(b,0),w,w,false),beam(at(a,deep(a)),at(b,deep(b)),w,w,false),beam(at(a,deep(a)),at(c,0),w*.55,w*.55,false),beam(at(c,0),at(b,deep(b)),w*.55,w*.55,false))
  }
}
function roof(fine,last){
  const m=model(),us=steps(-.5,.5,fine?30:15),strips=[[-4,-LIGHT],[-LIGHT,LIGHT],[LIGHT,4]]
  const quad=(a,b,z0,z1,top,s,lift=0)=>{
    const mesh=new Mesh(),p=(u,z)=>vertex([u*WIDE,high(u,top)+lift,z],lean(u,s))
    mesh.quad(p(a,z0),p(b,z0),p(b,z1),p(a,z1))
    return mesh
  }
  for(let i=1;i<us.length;i++){
    const [a,b]=[us[i-1],us[i]],open=bright((a+b)/2)
    for(const [k,[z0,z1]] of strips.entries()){
      if(k===1&&open){if(fine)m.put(F.CLEAR,quad(a,b,z0,z1,true,1,.02));continue}
      m.put(F.TINT,quad(a,b,z0,z1,true,1),quad(a,b,z0,z1,false,-1))
    }
    if(open)for(const s of SIDES){
      const z=s*LIGHT,h=.09
      m.put(F.ALUMINIUM,face([[a*WIDE,high(a),z],[b*WIDE,high(b),z],[b*WIDE,high(b,true)+h,z],[a*WIDE,high(a,true)+h,z]],[0,0,-s]))
      if(fine)m.put(F.ALUMINIUM,beam([a*WIDE,high(a,true)+.05,z+s*.03],[b*WIDE,high(b,true)+.05,z+s*.03],.07,.12,false),beam([a*WIDE,high(a,true)+.03,-LIGHT],[a*WIDE,high(a,true)+.03,LIGHT],.04,.05,false))
    }
    // Standing seams run over the roof from eave to eave.
    if(fine)for(let z=-3.75;z<4;z+=.5)if(!open||Math.abs(z)>LIGHT)m.put(F.TINT,beam([a*WIDE,high(a,true)+.025,z],[b*WIDE,high(b,true)+.025,z],.025,.06,false))
  }
  for(const s of SIDES)for(let i=1;i<us.length;i++){const [a,b]=[us[i-1],us[i]];m.put(F.TINT,face([[a*WIDE,high(a),s*4],[b*WIDE,high(b),s*4],[b*WIDE,high(b,true),s*4],[a*WIDE,high(a,true),s*4]],[0,0,s]))}
  arch(m,-3.7,fine)
  if(last)arch(m,3.7,fine,1.5)
  for(const u of fine?[-.44,-.36,-.27,-.18,-.09,0,.09,.18,.27,.36,.44]:[-.36,-.18,0,.18,.36])m.put(F.GALVANISED,beam([u*WIDE,high(u)-.09,-4],[u*WIDE,high(u)-.09,4],.09,.16,false))
  // The vent on the ridge, and troughs around the two rows of lamps.
  m.put(F.GALVANISED,slab(-.75,.75,RISE+.02,RISE+.55,-3.4,3.4,.03))
  if(!fine)return m
  for(const s of SIDES)for(let i=0;i<4;i++)m.put(F.GAP,box(s>0?.75:-.755,s>0?.755:-.75,RISE+.12+i*.1,RISE+.17+i*.1,-3.3,3.3))
  for(const s of SIDES){
    const x=s*7*WIDE/40.5,y=RISE*.72
    m.put(F.GREY,box(x-.32,x+.32,y+.05,y+.14,-1.75,1.75),...SIDES.map(k=>face([[x+k*.32,y+.05,-1.75],[x+k*.32,y+.05,1.75],[x+k*.4,y-.12,1.75],[x+k*.4,y-.12,-1.75]],[k,.4,0])),...SIDES.map(k=>face([[x+k*.32,y+.05,-1.75],[x+k*.32,y+.05,1.75],[x+k*.4,y-.12,1.75],[x+k*.4,y-.12,-1.75]],[-k,-.4,0])))
    for(const z of [-1.5,1.5])m.put(F.STEEL,rod([x,y+.14,z],[x,high(x/WIDE)-.1,z],.01,5))
  }
  pieces(m,kit.pipe({path:[[3.2,4.75,-4],[3.2,4.75,4]],r:.06,joints:2,finish:F.RED}),kit.cableTray({l:8,w:.3,h:.07,cables:6,at:[-3.2,4.9,0],yaw:PI/2}))
  for(const z of [-2.6,0,2.6])m.put(F.BRASS,rod([3.2,4.75,z],[3.2,4.56,z],.018,6),turnedY([[4.53,.05],[4.545,.05]],10).moved(3.2,0,z))
  return m
}

// ---- one third of the back wall, the inside towards +Z ----
function back(fine){
  const m=model(),W=6.66,out=(z0,s)=>[([u,d],y)=>[u,y,z0+s*d],(a,b)=>[a,0,s*b]]
  for(const [z,s] of [[.08,1],[-.08,-1]])m.put(F.TINT,ribbed(...out(z,s),-W,W,1,5.6,fine),ribbed(...out(z,s),-W,W,7.2,8.4,fine),ribbed(...out(z,s),-W,-5.9,5.6,7.2,fine),ribbed(...out(z,s),5.9,W,5.6,7.2,fine))
  m.put(F.CONCRETE,box(-W,W,0,1,-.2,.2)).put(F.WINDOW,box(-5.9,5.9,5.65,7.15,-.03,.03))
  const n=fine?8:4
  for(let i=0;i<=n;i++){const x=-5.9+11.8*i/n;m.put(F.DARK_STEEL,box(x-.04,x+.04,5.6,7.2,-.1,.14))}
  for(const y of [5.6,...fine?[6.4]:[],7.2])m.put(F.DARK_STEEL,box(-5.9,5.9,y-.04,y+.04,-.1,.15))
  for(const x of [-W+.2,0,W-.2])m.put(F.DARK_STEEL,...girder([x,0,.32],[x,8.4,.32],.3,.4))
  for(const y of [2.4,4.4])m.put(F.GALVANISED,box(-W,W,y-.08,y+.08,.12,.24))
  if(!fine)return m
  pieces(m,kit.cableTray({l:13,w:.24,h:.06,cables:5,at:[0,4.75,.4]}),kit.pipe({path:[[-W,3.7,.3],[W,3.7,.3]],r:.04,joints:3,finish:F.YELLOW}))
  return m
}
// What the mechanics need, in three groups along the back wall.
function drums(m,list){
  for(const [x,z,finish] of list){
    m.put(finish,turnedY([[0,0],[0,.29],[.02,.3],[.28,.29],[.29,.305],[.31,.305],[.32,.29],[.58,.29],[.59,.305],[.61,.305],[.62,.29],[.87,.29],[.89,.3],[.89,.27],[.875,.26],[.875,0]],20).moved(x,0,z))
    m.put(F.STEEL,turnedY([[.875,.035],[.895,.03],[.895,0]],8).moved(x+.17,0,z))
  }
}
function bench(){
  const m=model()
  m.put(F.WOOD,slab(-2.2,2.2,.86,.93,.5,1.3,.01)).put(F.BLUE,slab(-2.15,-1.35,.1,.86,.55,1.25,.01),slab(1.35,2.15,.1,.86,.55,1.25,.01)).put(F.DARK_STEEL,...[-2.1,-.6,.6,2.1].map(x=>box(x-.04,x+.04,0,.86,.6,.68)))
  for(const s of SIDES)for(let i=0;i<4;i++)m.put(F.GAP,box(s*1.75-.38,s*1.75+.38,.1+i*.19,.107+i*.19,1.25,1.254)).put(F.STEEL,box(s*1.75-.16,s*1.75+.16,.2+i*.19,.215+i*.19,1.254,1.275))
  // Vice, lamp, manuals, and the board where every tool has its shadow.
  m.put(F.DARK_STEEL,slab(.7,.9,.93,1.12,.95,1.2,.02),slab(.7,.9,1.0,1.13,1.24,1.32,.02),rod([.8,1.05,1.1],[.8,1.05,1.48],.018,8),rod([.7,1.05,1.46],[.9,1.05,1.46],.01,6)).put(F.CREAM,box(-1.1,-.75,.93,.99,.7,1)).put(F.RED,box(-1.05,-.72,.99,1.04,.68,.96)).put(F.BLACK,slab(-.4,.1,1.06,1.42,.62,.66,.01)).put(F.SCREEN,box(-.37,.07,1.09,1.39,.66,.664))
  m.put(F.GREY,slab(-2.1,2.1,1.25,2.5,.36,.4,.008))
  for(let i=0;i<13;i++){const x=-1.95+i*.3,h=.16+.05*(i*7%5);m.put(i%3?F.STEEL:F.DARK_STEEL,box(x-.016,x+.016,2.28-h*1.6,2.28,.4,.418),turnedZ([[.4,.045],[.42,.045],[.42,.022]],10).moved(x,2.28-h*1.6,0)).put([F.RED,F.BLACK,F.YELLOW][i%3],rod([x,2.28-h*1.6-.12,.415],[x,2.28-h*1.6,.415],.018,6))}
  for(let i=0;i<9;i++)m.put([F.RED,F.BLUE,F.YELLOW,F.GREY][i%4],slab(-1.95+i*.45,-1.6+i*.45,1.27,1.42,.4,.56,.01))
  // A red tool chest on wheels.
  m.put(F.RED,slab(2.6,3.4,.18,1.12,.6,1.15,.015)).put(F.BLACK,slab(2.58,3.42,1.12,1.16,.58,1.17,.01),...[2.68,3.32].flatMap(x=>[.7,1.05].map(z=>turnedX([[-.025,0],[-.025,.08],[.025,.08],[.025,0]],12).moved(x,.08,z))))
  for(let i=0;i<6;i++)m.put(F.GAP,box(2.62,3.38,.2+i*.15,.206+i*.15,1.15,1.153)).put(F.CHROME,box(2.7,3.3,.3+i*.15,.315+i*.15,1.153,1.175))
  return m
}
function shelves(fine){
  const m=model()
  for(const x of [-2.4,0,2.4])for(const z of [.45,1.25])m.put(F.BLUE,box(x-.05,x+.05,0,3.2,z-.04,z+.04))
  for(const y of [.35,1.3,2.25])for(const s of SIDES)m.put(F.ORANGE,box(s*1.2-1.15,s*1.2+1.15,y-.1,y,1.21,1.29),box(s*1.2-1.15,s*1.2+1.15,y-.1,y,.41,.49)).put(F.GALVANISED,box(s*1.2-1.15,s*1.2+1.15,y-.02,y+.01,.45,1.25))
  for(const s of SIDES)for(let i=0;i<3;i++)m.add(wheel(.3+(s>0?.06:0),.24,{fine,sides:fine?20:10,holes:6}).moved(s*1.2-.75+i*.7,.66+(s>0?.06:0),.85))
  const crates=[[-2.2,-1.5,1.31,1.8,F.WOOD],[-1.4,-.75,1.31,1.7,F.GREY],[-.6,-.12,1.31,1.95,F.CREAM],[.15,.8,1.31,1.62,F.YELLOW],[.9,1.6,1.31,1.85,F.WOOD],[1.7,2.25,1.31,1.7,F.BLUE],[-2.2,-1.2,2.26,2.7,F.GREY],[-1,-.2,2.26,2.95,F.WOOD],[.2,1.1,2.26,2.6,F.CREAM],[1.2,2.2,2.26,2.85,F.OLIVE]]
  for(const [a,b,c,d,f] of crates){
    m.put(f,slab(a,b,c,d,.52,1.18,.015)).put(F.WHITE,box((a+b)/2-.1,(a+b)/2+.1,(c+d)/2-.05,(c+d)/2+.06,1.18,1.184))
    if(f===F.WOOD)m.put(F.WOOD,box(a,b,c+.05,c+.13,1.18,1.2),box(a,b,d-.13,d-.05,1.18,1.2))
  }
  drums(m,[[3.1,.8,F.BLUE],[3.75,.75,F.BLUE],[3.4,1.35,F.RED]])
  return m
}
function stores(){
  const m=model()
  // Bottles of gas in a cage, two tripod jacks, a sink with a mirror, a poster board.
  for(let i=0;i<4;i++)m.put([F.GREEN,F.GREY,F.GREEN,F.RED][i],turnedY([[0,0],[0,.11],[1.25,.11],[1.38,.07],[1.42,.035],[1.5,.035]],14).moved(-2+i*.27,0,.62)).put(F.BRASS,rod([-2+i*.27,1.5,.62],[-2+i*.27,1.57,.62],.03,8))
  m.put(F.STEEL,box(-2.2,-1.05,.5,.53,.76,.78),box(-2.2,-1.05,1.1,1.13,.76,.78))
  for(const x of [.3,1.7]){
    m.put(F.YELLOW,rod([x,.35,1.1],[x,1.55,1.1],.11,14)).put(F.CHROME,rod([x,1.55,1.1],[x,2,1.1],.07,12)).put(F.DARK_STEEL,turnedY([[2,.09],[2.04,.09],[2.04,0]],12).moved(x,0,1.1))
    for(let i=0;i<3;i++){const a=TAU*i/3+.4,p=[x+.6*cos(a),.05,1.1+.6*sin(a)];m.put(F.YELLOW,beam([x,1.25,1.1],p,.06,.06),beam([x,.42,1.1],p,.05,.05)).put(F.STEEL,turnedY([[0,.12],[.04,.12],[.05,.05]],12).moved(p[0],0,p[2]))}
  }
  m.put(F.CERAMIC,slab(-.6,-.05,.78,.95,.4,.85,.03)).put(F.CHROME,hose([[-.32,.95,.46],[-.32,1.15,.46],[-.32,1.18,.55],[-.32,1.12,.62]],.014,8)).put(F.WHITE,slab(2.6,3.8,1.2,2.2,.36,.4,.01))
  for(let i=0;i<6;i++)m.put([F.CREAM,F.YELLOW,F.RED,F.BLUE][i%4],box(2.7+(i%3)*.36,2.98+(i%3)*.36,1.28+(i>2?.45:0),1.62+(i>2?.45:0),.4,.404))
  drums(m,[[-3,.75,F.RED],[-3.6,.8,F.BLACK]])
  return m
}

// ---- the front ----
function front(fine){
  const m=model(),W=19.5
  m.put(F.OWN,box(-W,W,-.15,1.55,-.2,.2))
  m.put(F.DARK_STEEL,...girder([-20.2,-.24,0],[20.2,-.24,0],.7,.34)).put(F.ALUMINIUM,box(-W-.05,W+.05,1.55,1.62,-.26,.3))
  if(!fine)return m
  for(let x=-W;x<=W+.01;x+=2.6)m.put(F.GAP,box(x-.012,x+.012,-.15,1.55,.2,.204))
  for(const y of [-.1,1.48])m.put(F.OWN,box(-W,W,y-.03,y+.03,.2,.235))
  for(const z of [.45,.77])m.put(F.STEEL,box(-20,20,-.52,-.44,z-.05,z+.05),...steps(-19,19,14).map(x=>beam([x,-.3,.2],[x,-.46,z],.05,.05)))
  // Lamps on arms wash over the name.
  for(const x of [-9,-5.4,-1.8,1.8,5.4,9]){
    m.put(F.DARK_STEEL,hose([[x,1.6,.1],[x,1.95,.25],[x,2,.7],[x,1.9,.95]],.025,8),turnedY([[-.1,.03],[-.06,.09],[.06,.15]].map(([y,r])=>[y,r]).reverse(),14).moved(x,1.8,.98)).put(F.REFLECTOR,turnedY([[1.735,.13],[1.76,.0]],14).moved(x,0,.98))
  }
  return m
}
// Two leaves pushed to the side, seen from the front.
function door(fine){
  const m=model(),H=7.9
  for(const [x,z] of [[-.25,-.16],[.25,.16]]){
    const X=u=>x+u,out=s=>[([u,d],y)=>[x+u,y,z+s*(.03+d)],(a,b)=>[a,0,s*b]]
    for(const s of SIDES)m.put(F.OWN,ribbed(...out(s),-2.1,2.1,.35,3.1,fine,.28,.04),ribbed(...out(s),-2.1,2.1,3.9,H,fine,.28,.04))
    m.put(F.WINDOW,box(X(-2.05),X(2.05),3.15,3.85,z-.02,z+.02))
    for(const u of [-2.15,2.15])m.put(F.DARK_STEEL,box(X(u-.06),X(u+.06),.1,H+.05,z-.09,z+.09))
    for(const y of [.27,3.12,3.88,H])m.put(F.DARK_STEEL,box(X(-2.2),X(2.2),y-.07,y+.07,z-.09,z+.09))
    if(!fine)continue
    for(let i=1;i<4;i++)m.put(F.DARK_STEEL,box(X(-2.1+i*1.05-.025),X(-2.1+i*1.05+.025),3.12,3.88,z-.07,z+.07))
    for(const u of [-1.6,1.6])m.put(F.STEEL,turnedZ([[-.045,0],[-.045,.14],[-.03,.16],[.03,.14],[.045,.14],[.045,0]],20).moved(X(u),.13,z)).put(F.DARK_STEEL,box(X(u-.2),X(u+.2),.12,.3,z-.085,z-.055),box(X(u-.2),X(u+.2),.12,.3,z+.055,z+.085)).put(F.STEEL,box(X(u-.05),X(u+.05),H,H+.24,z-.02,z+.02))
    m.put(F.RUBBER,box(X(2.21),X(2.26),.2,H,z-.06,z+.06)).put(F.STEEL,hose([[X(1.8),1.2,z+.1],[X(1.8),1.2,z+.17],[X(1.8),1.6,z+.17],[X(1.8),1.6,z+.1]],.014,6))
    for(let i=0;i<9;i++)m.put(i%2?F.BLACK:F.YELLOW,box(X(2.09),X(2.216),.3+i*.2,.5+i*.2,z-.095,z+.095))
  }
  for(const z of [-.16,.16])m.put(F.STEEL,box(-3.2,3.2,0,.022,z-.04,z+.04))
  // A way in for people in the front leaf.
  if(fine)m.put(F.GAP,...[[-.95,-.93,.36,2.3],[-.09,-.07,.36,2.3],[-.95,-.07,2.29,2.31]].map(([a,b,c,d])=>box(a,b,c,d,.225,.24))).put(F.STEEL,box(-.24,-.12,1.14,1.18,.24,.28)).put(F.RED,box(-.85,-.55,1.6,1.8,.232,.24))
  return m
}

// ---- things on the floor ----
// A yellow stand with stairs around the tail of an aircraft.
function dock(){
  const m=model(),Y=F.YELLOW,post=(x,z,y0,y1)=>m.put(Y,box(x-.05,x+.05,y0,y1,z-.05,z+.05))
  for(const x of [-2.4,-.9,.9,2.4])for(const z of [-1.2,1.2])post(x,z,.12,3)
  for(const s of SIDES){
    m.put(F.GALVANISED,box(s*1.65-.8,s*1.65+.8,2.94,3,-1.25,1.25))
    for(const [a,b] of [[[-2.4,-1.2],[-.9,1.2]],[[-.9,-1.2],[-2.4,1.2]]])m.put(Y,beam([a[0]*-s,.3,a[1]],[b[0]*-s,2.85,b[1]],.05,.05))
    for(const y of [3.55,4.05])m.put(Y,rod([s*2.4,y,-1.2],[s*2.4,y,1.2],.024,8),rod([s*.9,y,-1.2],[s*2.4,y,-1.2],.024,8))
    for(const [x,z] of [[2.4,-1.2],[2.4,0],[2.4,1.2],[.9,-1.2],[1.65,-1.2]])post(s*x,z,3,4.08)
    m.put(F.BLACK,box(s*.86-.03,s*.86+.03,2.9,3.04,-1.2,1.2))
  }
  for(const x of [-2.4,-.9,.9,2.4])for(const z of [-1.2,1.2])m.put(F.BLACK,turnedX([[-.04,0],[-.04,.1],[.04,.1],[.04,0]],14).moved(x,.1,z))
  for(let i=0;i<12;i++)m.put(F.GALVANISED,box(1.3,2.1,.22+i*.245,.25+i*.245,4-i*.24-.13,4-i*.24+.13))
  for(const x of [1.27,2.13])m.put(Y,beam([x,.1,4.15],[x,3,1.25],.05,.16),rod([x,1.1,4.1],[x,4,1.25],.024,8),...[.15,.5,.85].map(t=>rod([x,.1+2.9*t,4.15-2.9*t],[x,1.05+2.92*t,4.12-2.87*t],.02,6)))
  return m
}
function stand(fine){
  // An engine out of its wing on the way to the workshop.
  const m=engine(fine).moved(0,1.75,-2)
  for(const s of SIDES){
    m.put(F.BLUE,box(s*.95-.07,s*.95+.07,.3,.44,-1.7,1.9),box(s*.95-.05,s*.95+.05,.44,1.7,-.9,-.76),box(s*.95-.05,s*.95+.05,.44,1.6,.5,.64),beam([s*.95,.44,-1.6],[s*.95,1.4,-.85],.07,.07),beam([s*.95,.44,1.6],[s*.95,1.4,.6],.07,.07))
    for(const z of [-1.5,1.7])m.put(F.BLACK,turnedX([[-.06,0],[-.06,.16],[.06,.16],[.06,0]],16).moved(s*.95,.16,z))
  }
  return m.put(F.BLUE,box(-.95,.95,.3,.42,-1.6,-1.48),box(-.95,.95,.3,.42,1.6,1.72)).put(F.YELLOW,rod([0,.36,-1.6],[0,.36,-2.9],.035,8)).put(F.CANVAS,turnedZ([[-2.02,0],[-2.02,.86],[-1.9,.93]],24).moved(0,1.75,0))
}

export function* hangar(){
  for(const fine of [true,false]){
    const plus=fine?'+':'',shade={reach:.5,strength:.8}
    yield {name:'hangarWall'+plus,model:wall(fine),shade}
    yield {name:'hangarRoof'+plus,model:roof(fine),shade:false}
    yield {name:'hangarRoofEnd'+plus,model:roof(fine,true),shade:false}
    yield {name:'hangarBack'+plus,model:back(fine),shade}
    yield {name:'hangarFront'+plus,model:front(fine),shade}
    yield {name:'hangarDoor'+plus,model:door(fine),shade:{reach:.3}}
    yield {name:'hangarShelves'+plus,model:shelves(fine),shade:{reach:.4}}
    yield {name:'hangarStand'+plus,model:stand(fine),shade:{reach:.4}}
  }
  yield {name:'hangarBench',model:bench(),shade:{reach:.3}}
  yield {name:'hangarStores',model:stores(),shade:{reach:.3}}
  yield {name:'hangarDock',model:dock(),shade:false}
}
