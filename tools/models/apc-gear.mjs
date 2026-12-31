import {TAU} from '../../src/game/common.js'
import {sheet,steps} from '../../src/game/automotive-mesh.js'
import {F,around,at,bolt,bolts,box,brick,circle,cropped,disc,inset,pane,plate,ring,rivet,rivets,rolled,row,sack,set,shifted,stand,tube,wall,worn} from './apc-tools.mjs'

// What hangs on an army vehicle. Every piece is built in the coordinates of the
// wall `f` that it is fixed to: x to the right, y up, z out of the wall.
const away=(f,n,up)=>{
  const turn=v=>f.o.map((_,k)=>f.u[k]*v[0]+f.v[k]*v[1]+f.n[k]*v[2])
  return wall(f.o,turn(n),turn(up))
}
export {away}

export function grabHandle(m,f,w,h=.05,r=.009,finish=F.OWN){
  if(!m.fine)return
  const p=[[-w/2,0,0],[-w/2,0,h],[w/2,0,h],[w/2,0,0]].map(q=>at(f,...q))
  m.add(finish,tube(p,r,{n:m.fine?6:4,bend:h*.6,k:m.fine?3:1,caps:false}))
  if(m.fine)for(const x of [-w/2,w/2])m.add(finish,disc(shifted(f,x,0),r*2.2,.005,8),...rivets(f,[[x,r*1.6,.004],[x,-r*1.6,.004]],.0045,.004))
}
// Knuckles in a row along y, with a leaf on both sides.
export function hinge(m,f,long,r=.014,leaf=.05){
  if(!m.fine)return
  const n=3,step=long/n
  for(let i=0;i<n;i++){
    const y=-long/2+step*(i+.5),half=step*.47
    m.add(F.OWN,tube([at(f,0,y-half,r),at(f,0,y+half,r)],r,{n:8,edge:.004}))
  }
  for(const s of [-1,1]){
    m.add(F.OWN,plate(f,cropped(...[r*.3*s,(r*.3+leaf)*s].sort((a,b)=>a-b),-long/2,long/2,.008),.006,{bevel:.002,rim:0}))
    m.add(F.OWN,...rivets(f,[[s*leaf*.72,long*.28,.006],[s*leaf*.72,-long*.28,.006]],.007,.005))
  }
}
// A lever that turns on a boss, with a black grip.
export function lever(m,f,long=.16,angle=0){
  if(!m.fine)return
  const g=rolled(f,angle)
  m.add(F.OWN,disc(f,.026,.018,m.fine?12:6))
  m.add(F.DARK_STEEL,tube([at(g,0,0,.016),at(g,0,0,.034),at(g,long*.35,0,.04),at(g,long*.5,0,.045)],.009,{n:6,bend:.012,k:2}))
  m.add(F.PLASTIC,tube([at(g,long*.46,0,.045),at(g,long,0,.047)],.013,{n:m.fine?8:5}))
}
// Thick glass in a frame that is screwed on, with a rubber seal between.
export function window(m,f,w,h,{frame=.05,thick=.034,slant=0,wiper=0}={}){
  const o=[[-w/2,-h/2],[w/2,-h/2],[w/2-slant,h/2],[-w/2+Math.max(0,-slant),h/2]],out=inset(o,-frame)
  if(!m.fine){
    m.add(F.OWN,plate(f,out,thick,{bevel:0,rim:0}))
    m.add(F.WINDOW,pane(f,o,thick+.002))
    return
  }
  const seal=inset(o,.012)
  m.add(F.OWN,ring(f,out,o,thick,{bevel:.007}))
  m.add(F.RUBBER,ring(f,o,seal,thick-.008,{bevel:.003}))
  m.add(F.WINDOW,pane(f,seal,thick-.016))
  // Laminated edges show as a green step inside the pane.
  m.add(F.GLOSS_BLACK,ring(f,seal,inset(seal,.007),thick-.013,{bevel:.001}))
  const mid=inset(o,-frame*.5),screws=[]
  mid.forEach((p,i)=>{
    const q=mid[(i+1)%mid.length],n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/.13))
    for(let k=0;k<n;k++)screws.push([p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n,thick])
  })
  m.add(F.OWN,...bolts(f,screws,.0085,.008))
  if(wiper){
    const s=Math.sign(wiper),x=s*w*.1,y=-h/2-frame*.55,a=[x+s*w*.27,h*.16]
    m.add(F.DARK_STEEL,disc(shifted(f,x,y,thick),.018,.022,10))
    m.add(F.PLASTIC,tube([at(f,x,y,thick+.018),at(f,x+s*w*.09,-h*.24,thick+.026),at(f,...a,thick+.012)],.006,{n:5,bend:.05,k:2}))
    const d=[Math.cos(1.25)*s*.5,-Math.sin(1.25)*.5].map(v=>v*h*.74)
    m.add(F.RUBBER,tube([at(f,a[0]-d[0],a[1]-d[1],thick-.004),at(f,a[0]+d[0],a[1]+d[1],thick-.004)],.0075,{n:4}))
  }
}
// A prism in an armoured housing: the hood, the glass and its rim.
export function periscope(m,f,w=.15,h=.07,d=.07){
  if(!m.fine){m.add(F.GLOSS_BLACK,brick(f,[0,h/2,d/2],[w,h,d]));return}
  const side=[[0,0],[d,0],[d*.92,h],[d*.2,h*1.12],[0,h]]
  const g={o:at(f,w/2,0,0),u:f.n,v:f.v,n:f.u}
  m.add(F.OWN,plate(g,side,0,{base:-w,bevel:m.fine?.004:0,rim:0}))
  m.add(F.OWN,pane({o:at(f,-w/2,0,0),u:f.n.map(x=>-x),v:f.v,n:f.u.map(x=>-x)},side.map(([x,y])=>[-x,y])))
  const front=away(shifted(f,0,h*.48,d+.0005),[0,.08,1],[0,1,0])
  m.add(F.GAP,pane(front,box(-w*.44,w*.44,-h*.36,h*.36),.001))
  m.add(F.WINDOW,pane(front,box(-w*.4,w*.4,-h*.29,h*.29),.003))
  if(m.fine){
    m.add(F.RUBBER,ring(front,box(-w*.45,w*.45,-h*.37,h*.37),box(-w*.4,w*.4,-h*.29,h*.29),.007,{bevel:.002}))
  }
}
// Slats that lean out over dark depth.
export function louvre(m,f,w,h,n,{deep=.03,rim=.03,finish=F.OWN}={}){
  const o=box(-w/2,w/2,-h/2,h/2)
  m.add(F.GAP,pane(f,o,.001))
  if(m.fine){
    m.add(finish,ring(f,inset(o,-rim),o,deep,{bevel:.005}))
    m.add(F.OWN,...bolts(f,around(-w/2-rim,w/2+rim,-h/2-rim,h/2+rim,rim*.5,Math.max(2,Math.round(w/.2)),Math.max(2,Math.round(h/.2))).map(p=>[...p,deep]),.007,.006))
  }else m.add(finish,...[[-w/2-rim,w/2+rim,-h/2-rim,-h/2],[-w/2-rim,w/2+rim,h/2,h/2+rim]].map(b=>plate(f,box(...b),deep,{bevel:0,rim:0})))
  if(!m.fine)n=Math.ceil(n/2)
  const step=h/n
  for(let i=0;i<n;i++){
    const y=-h/2+step*(i+.5),g=away(shifted(f,0,y,deep*.45),[0,.62,.78],[0,.78,-.62])
    m.add(finish,brick(g,[0,0,0],[w,step*(m.fine?.86:1),m.fine?.006:.004]))
  }
}
// Head lamp: a bucket with a bowl, a bezel and a clear lens. The light in it is
// a part of its own, `out` metres in front of the wall.
export function headlamp(m,f,r=.095,deep=.12){
  const n=m.fine?24:10
  m.add(F.OWN,stand(f,[[r*.55,-deep*.4],[r*.98,deep*.25],[r*1.06,deep*.5],[r*1.06,deep*.8]],n))
  m.add(m.fine?F.DARK_STEEL:F.OWN,stand(f,[[r*1.06,deep*.76],[r*1.16,deep*.78],[r*1.18,deep*.95],[r*1.08,deep],[r*.96,deep*.98],[r*.94,deep*.9]],n))
  m.add(F.REFLECTOR,stand(f,[[r*.95,deep*.92],[r*.82,deep*.62],[r*.5,deep*.4],[0,deep*.32]],n,{inward:false}))
  if(!m.fine)return
  m.add(F.CLEAR,stand(f,[[r*.95,deep*.93],[r*.6,deep*1.03],[0,deep*1.08]],n))
  m.add(F.DARK_STEEL,...[0,1,2].map(i=>rivet(shifted(f,r*1.12*Math.cos(TAU*i/3+.5),r*1.12*Math.sin(TAU*i/3+.5),deep*.95),.006,.006)))
}
// Small lamp under a hood that only shows a slit to the ground.
export function blackout(m,f,r=.045){
  m.add(F.OWN,stand(f,[[r*.7,0],[r,.02],[r,.07],[r*.94,.074],[r*.94,.074],[0,.074]],m.fine?14:8))
  m.add(F.GAP,pane(f,box(-r*.72,r*.72,-r*.3,r*.1),.0755))
  m.add(F.CLEAR,pane(f,box(-r*.62,r*.62,-r*.2,r*.02),.0765))
  if(m.fine)m.add(F.OWN,set(f,sheet(steps(-1.25,1.25,8),[.066,.115],(a,z)=>[r*1.06*Math.sin(a),r*1.06*Math.cos(a),z],{flip:true})),
    set(f,sheet(steps(-1.25,1.25,8),[.066,.115],(a,z)=>[r*1.03*Math.sin(a),r*1.03*Math.cos(a),z])))
}
export function towEye(m,f,s=1){
  if(!m.fine){m.add(F.DARK_STEEL,brick(f,[0,-.02*s,.06],[.05*s,.18*s,.12*s]));return}
  const n=m.fine?10:6,side={o:at(f,.016*s,0,0),u:f.n,v:f.v,n:f.u}
  const lug=[[0,-.075],[.06,-.055],...Array.from({length:5},(_,i)=>{const a=-1.1+i*.55;return [.075+.05*Math.cos(a),.05*Math.sin(a)]}),[.06,.055],[0,.075]].map(p=>p.map(x=>x*s))
  m.add(F.OWN,plate(f,cropped(-.06*s,.06*s,-.1*s,.1*s,.02*s),.014,{rim:.02}))
  m.add(F.OWN,plate(side,lug,0,{base:-.032*s,bevel:.004,rim:0}))
  m.add(F.OWN,pane({o:at(f,-.016*s,0,0),u:f.n.map(x=>-x),v:f.v,n:f.u.map(x=>-x)},lug.map(([x,y])=>[-x,y])))
  // The shackle hangs down from its pin.
  const z=.082*s,w=.034*s
  m.add(F.STEEL,tube([at(f,-w*1.5,0,z),at(f,w*1.5,0,z)],.012*s,{n:n-2}))
  m.add(F.DARK_STEEL,tube([[-w,.005,z],[-w,-.075,z+.006],[-w*.7,-.125,z+.01],[w*.7,-.125,z+.01],[w,-.075,z+.006],[w,.005,z]].map(p=>at(f,p[0],p[1]*s,p[2])),.0125*s,{n:n-2,bend:.05*s,k:2}))
  if(m.fine)m.add(F.OWN,...bolts(f,[[-.042,.078,.014],[.042,.078,.014],[-.042,-.078,.014],[.042,-.078,.014]].map(p=>[p[0]*s,p[1]*s,p[2]]),.009*s,.009))
}

// A steel can of twenty litres with its pressed cross and three grips.
export function jerryCan(m,f,finish=F.TINT){
  const w=.345,h=.40,d=.155
  const o=cropped(-w/2,w/2,0,h,.035)
  m.add(finish,plate(f,o,d,{base:.0,bevel:m.fine?.018:0,rim:m.fine?.03:0}))
  if(!m.fine)return
  for(const s of [-1,1])m.add(finish,tube([at(f,-.12*s,.06,d+.001),at(f,.12*s,.31,d+.001)],.011,{n:5,caps:false}))
  m.add(finish,ring(f,box(-.135,.135,.045,.325),box(-.118,.118,.062,.308),d+.006,{base:d-.004,floor:d-.002,bevel:.003}))
  for(const z of [.035,.078,.12])m.add(finish,tube([[-.115,h,z],[-.10,h+.038,z],[.055,h+.038,z],[.07,h,z]].map(p=>at(f,...p)),.0085,{n:6,bend:.03,k:2}))
  m.add(F.DARK_STEEL,stand(away(shifted(f,.118,h-.012,.078),[.35,1,0],[0,0,1]),[[.03,0],[.03,.028],[.026,.034],[0,.036]],10),
    brick(shifted(f,.105,h+.022,.078),[0,0,0],[.07,.012,.022]))
}
export function strap(m,f,w,h,d,{wide=.032,finish=F.CANVAS,buckle=true}={}){
  if(!m.fine)return
  m.add(finish,brick(f,[0,h/2,d+.003],[wide,h,.005]),brick(f,[0,h+.003,d/2],[wide,.006,d]))
  if(m.fine&&buckle)m.add(F.DARK_STEEL,ring(shifted(f,0,h*.55,d+.004),box(-wide*.72,wide*.72,-.02,.02),box(-wide*.5,wide*.5,-.011,.011),.006,{bevel:.0015}))
}
// A packed bag: soft body, flap, two straps with buckles and a carrying loop.
export function bag(m,f,w,h,d,seed=1,finish=F.CANVAS){
  const g=shifted(f,0,h/2,d/2)
  m.add(finish,set(g,sack([w,h,d],{seed,nu:m.fine?20:8,nv:m.fine?10:4})))
  if(!m.fine)return
  m.add(finish,set(shifted(f,0,h*.80,d/2),sack([w*1.02,h*.42,d*1.05],{seed:seed+2,nu:20,nv:7,e:.5})))
  for(const x of [-.27,.27]){
    m.add(F.LEATHER,tube([[x*w,h*.98,d*.35],[x*w,h*.86,d*1.01],[x*w,h*.45,d*1.05],[x*w,h*.12,d*.97]].map(p=>at(f,...p)),t=>.011,{n:4,bend:.03,k:2}))
    m.add(F.STEEL,ring(shifted(f,x*w,h*.5,d*1.045),box(-.02,.02,-.016,.016),box(-.013,.013,-.009,.009),.01,{bevel:.002}))
  }
  m.add(F.LEATHER,tube([[-.07,h*1.0,d*.5],[-.05,h*1.0+.035,d*.5],[.05,h*1.0+.035,d*.5],[.07,h*1.0,d*.5]].map(p=>at(f,...p)),.008,{n:5,bend:.02,k:2}))
}
// A rolled sheet or sleeping mat, tied with two straps. It lies along x.
export function bundle(m,f,long,r,finish=F.CANVAS,ties=2){
  const n=m.fine?14:7,ends=[-long/2,long/2]
  const path=steps(0,1,m.fine?10:2).map(t=>at(f,(t-.5)*long,r+.004*Math.sin(t*23),r+.004*Math.cos(t*17)))
  m.add(finish,tube(path,t=>r*(1-.045*Math.abs(Math.sin(t*9.4)))*(m.fine?1:.97),{n,caps:true}))
  if(!m.fine)return
  for(const x of ends){
    const s=Math.sign(x),g=away(shifted(f,x,r,r),[s,0,0],[0,1,0])
    // The coil at each end.
    m.add(F.GAP,set(g,sheet(steps(0,TAU*3,40),[0,1],(a,t)=>{const q=r*(.94-.29*a/TAU)-t*.006;return [q*Math.cos(a),q*Math.sin(a),.0025]},{up:false})))
  }
  for(let i=0;i<ties;i++){
    const x=(i/Math.max(1,ties-1)-.5)*long*.66
    m.add(F.LEATHER,set(away(shifted(f,x,r,r),[1,0,0],[0,1,0]),worn(sheet(steps(0,TAU,14),[-.014,.014],(a,z)=>[(r+.006)*Math.cos(a),(r+.006)*Math.sin(a),z]))))
    m.add(F.STEEL,ring(shifted(f,x,r,r*2+.004),box(-.019,.019,-.016,.016),box(-.012,.012,-.009,.009),.009,{bevel:.002}))
  }
}

const clamp=(m,f,x,y,w=.05)=>{
  m.add(F.OWN,plate(shifted(f,x,y),box(-w*.5,w*.5,-.035,.035),.008,{bevel:.002,rim:0}))
  m.add(F.DARK_STEEL,tube([[x,y-.03,.006],[x,y-.026,.044],[x,y+.026,.044],[x,y+.03,.006]].map(p=>at(f,...p)),.0065,{n:5,bend:.02,k:2,caps:false}))
  if(m.fine)m.add(F.OWN,...rivets(f,[[x-w*.32,y+.022,.008],[x+w*.32,y-.022,.008]],.005,.004))
}
// Tools lie along x, their steel at the right-hand end.
export function shovel(m,f,long=1.05){
  const z=.034,a=-long/2,b=long/2-.28,n=m.fine?8:5
  m.add(F.WOOD,tube([at(f,a+.09,0,z),at(f,b,0,z)],.0165,{n}))
  m.add(F.WOOD,tube([at(f,a+.012,-.055,z),at(f,a+.012,.055,z)],.013,{n:6}))
  for(const s of [-1,1])m.add(F.DARK_STEEL,tube([at(f,a+.012,s*.045,z),at(f,a+.05,s*.032,z),at(f,a+.10,0,z)],.0085,{n:5}))
  const blade=(t,s)=>{const w=.112*(t<.7?1:Math.sqrt(1-((t-.7)/.32)**2)),x=b+.02+t*.27;return [x,s*w,z+.018*(1-s*s)+.012*Math.sin(t*2.6)-.012]}
  const leaf=set(f,sheet(steps(0,1,m.fine?8:3),steps(-1,1,m.fine?6:2),blade))
  m.add(F.DARK_STEEL,leaf,leaf.reversed(),tube([at(f,b-.1,0,z),at(f,b+.09,0,z+.012)],t=>.021-.012*t,{n}))
  if(m.fine)for(const x of [a+.3,b-.18])clamp(m,f,x,0)
}
export function axe(m,f,long=.86){
  const z=.034,a=-long/2,b=long/2,n=m.fine?8:5
  m.add(F.WOOD,tube(steps(0,1,m.fine?6:1).map(t=>at(f,a+long*t,-.012*Math.sin(t*5),z)),t=>.0145+.004*Math.cos(t*6),{n}))
  const head=[[b-.075,.045],[b-.02,.045],[b-.005,-.02],[b+.02,-.14],[b-.04,-.155],[b-.105,-.14],[b-.082,-.02]]
  m.add(F.DARK_STEEL,plate(shifted(f,0,0,z),head,.014,{base:-.014,bevel:.007,rim:0}))
  m.add(F.STEEL,plate(shifted(f,0,0,z),[[b+.013,-.112],[b+.02,-.14],[b-.04,-.155],[b-.105,-.14],[b-.096,-.112]],.0085,{base:-.0085,bevel:.006,rim:0}))
  if(m.fine)for(const x of [a+.18,b-.24])clamp(m,f,x,0)
}
export function pickaxe(m,f,long=.9){
  const z=.034,a=-long/2,b=long/2-.05,n=m.fine?8:5
  m.add(F.WOOD,tube([at(f,a,0,z),at(f,b+.05,0,z)],t=>.0155+.006*t*t,{n}))
  m.add(F.DARK_STEEL,tube(steps(-1,1,m.fine?10:4).map(t=>at(f,b-.05*t*t,t*.27,z)),t=>.021*(1-Math.abs(t*2-1)**2.4)+.004,{n}))
  m.add(F.DARK_STEEL,brick(f,[b,0,z],[.055,.07,.05]))
  if(m.fine)for(const x of [a+.2,b-.24])clamp(m,f,x,0)
}
export function crowbar(m,f,long=1.1){
  m.add(F.DARK_STEEL,tube([[-long/2,.035,.03],[-long/2+.04,0,.03],[long/2-.06,0,.03],[long/2,-.012,.045]].map(p=>at(f,...p)),.0125,{n:6,bend:.05,k:2}))
  if(m.fine)for(const x of [-long*.3,long*.25])clamp(m,f,x,0,.044)
}
export function extinguisher(m,f){
  const g=away(shifted(f,0,0,.075),[0,1,0],[0,0,1]),n=m.fine?16:8
  m.add(F.RED,stand(g,[[.05,0],[.062,.012],[.062,.30],[.05,.335],[.022,.352]],n))
  m.add(F.BLACK,stand(g,[[.0625,.10],[.0625,.17]],n))
  m.add(F.DARK_STEEL,stand(g,[[.02,.35],[.02,.385],[.014,.39],[.014,.40],[0,.40]],8),brick(f,[.03,.40,.075],[.10,.012,.022]),brick(f,[.022,.42,.075],[.085,.01,.018]))
  m.add(F.RUBBER,tube([[-.02,.385,.075],[-.07,.36,.085],[-.082,.22,.085],[-.078,.06,.085]].map(p=>at(f,...p)),.0085,{n:6,bend:.05,k:2}))
  m.add(F.OWN,plate(f,box(-.04,.04,.03,.31),.012,{bevel:.002,rim:0}))
  if(m.fine)for(const y of [.07,.25])m.add(F.STEEL,set(shifted(g,0,0,y),worn(sheet(steps(0,TAU,16),[-.011,.011],(a,z)=>[.0645*Math.cos(a),.0645*Math.sin(a),z]))))
}
// A steel rope with spliced eyes, clipped along the points.
export function cable(m,points,r=.013){
  m.add(F.STEEL,tube(points,r,{n:m.fine?7:4,bend:.12,k:m.fine?4:1}))
  if(!m.fine)return
  for(const [a,b] of [[points[0],points[1]],[points.at(-1),points.at(-2)]]){
    const d=b.map((x,k)=>x-a[k]),l=Math.hypot(...d),p=t=>a.map((x,k)=>x+d[k]/l*t)
    m.add(F.DARK_STEEL,tube([p(-.005),p(.09)],r*1.7,{n:8}))
  }
}
export function aerial(m,p,high,lean=[0,0]){
  const f=wall(p,[0,1,0],[0,0,-1]),top=(t,k=1)=>[p[0]+lean[0]*t*t*k,p[1]+high*t,p[2]+lean[1]*t*t*k]
  m.add(F.OWN,disc(f,.045,.014,m.fine?12:6))
  m.add(F.RUBBER,stand(f,[[.03,.012],[.034,.03],[.024,.045],[.03,.06],[.021,.075],[.025,.09],[.014,.115]],m.fine?10:5))
  m.add(F.GLOSS_BLACK,tube(steps(.05,1,m.fine?8:3).map(t=>top(t)),t=>.0075-.005*t,{n:m.fine?5:3}))
  if(m.fine)m.add(F.OWN,...bolts(f,circle(.034,4).map(q=>[...q,.012]),.005,.005))
}
// Two strokes of white tape or paint, and a small reflector in a rubber rim.
export function reflector(m,f,r=.03,finish=F.RED_LENS){
  if(m.fine)m.add(F.RUBBER,disc(f,r*1.25,.008,14))
  m.add(finish,disc(f,r,.012,m.fine?14:8))
}
// Painted signs are thin sheets on the armour. The unit is invented: a split
// bolt in a broken ring.
export function badge(m,f,s,finish=F.WHITE){
  const z=.0025,arc=(a,b)=>set(f,sheet(steps(a,b,m.fine?10:4),[s*.82,s],(t,r)=>[r*Math.sin(t),r*Math.cos(t),z]))
  m.add(finish,arc(.35,2.6),arc(3.5,5.75))
  m.add(finish,pane(f,[[.10,.62],[.40,.62],[.12,.10],[.34,.10],[-.22,-.66],[-.02,-.10],[-.28,-.10]].map(p=>p.map(x=>x*s)),z))
}
// Block numbers of seven strokes.
const strokes={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'}
export function digits(m,f,text,high,finish=F.WHITE){
  const w=high*.55,t=high*.15,z=.0025
  const bars={a:[0,w,high-t,high],g:[t*.5,w-t*.5,high/2-t/2,high/2+t/2],d:[0,w,0,t],b:[w-t,w,high/2,high],c:[w-t,w,0,high/2],f:[0,t,high/2,high],e:[0,t,0,high/2]}
  ;[...text].forEach((c,i)=>{
    const x=(i-text.length/2)*(w+t*1.2)+t*.6
    for(const k of strokes[c]??'')m.add(finish,pane(shifted(f,x,-high/2),box(...bars[k]),z+(k<'d'?0:.0002)))
  })
}
