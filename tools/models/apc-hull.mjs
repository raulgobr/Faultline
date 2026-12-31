import {F,around,at,bolts,box,brick,cropped,disc,inset,pane,plate,ring,rivets,rolled,row,shifted,stand,tube,wall,weld} from './apc-tools.mjs'
import {away,badge,blackout,digits,grabHandle,headlamp,hinge,lever,reflector,towEye,window} from './apc-gear.mjs'

// The armoured hull: a V-shaped tub between the wheels, a body with a fold along
// the side, a glacis with a splash board, and a ramp behind. y=0 is the road, -z
// the front. Corners of the right-hand side, from the nose to the back:
const LOW=1.20,FOLD=1.64,ROOF=2.20,FRONT=-2.66,BACK=3.38
const A=[1.36,LOW],B=[1.42,FOLD],C=[1.15,ROOF]
const NOSE=[1.20,1.24,-3.56],CHEEK=[A[0],LOW,-2.98],HIP=[B[0],FOLD,FRONT],BROW=[C[0],ROOF,-2.14],TOE=[1.02,.70,-3.20]
const flip=([x,y,z])=>[-x,y,z]
export const HULL={LOW,FOLD,ROOF,FRONT,BACK,A,B,C}

// The walls that everything is fixed to. On the sides x is measured along the
// vehicle: `z(value)` turns a place along the road into it.
const slope=(a,b)=>{const d=[b[0]-a[0],b[1]-a[1]],l=Math.hypot(...d);return [d[1]/l,-d[0]/l,l]}
const [ux,uy,UP]=slope(B,C),[lx,ly,DOWN]=slope(A,B)
export const upper=s=>wall([s*(B[0]+C[0])/2,(FOLD+ROOF)/2,0],[s*ux,uy,0])
export const lower=s=>wall([s*(A[0]+B[0])/2,(LOW+FOLD)/2,0],[s*lx,ly,0])
export const glacis=wall([0,(NOSE[1]+FOLD)/2,(NOSE[2]+FRONT)/2],[0,.9138,-.4061])
export const brow=wall([0,(FOLD+ROOF)/2,(FRONT+BROW[2])/2],[0,.6805,-.7328])
export const nose=wall([0,(NOSE[1]+TOE[1])/2,(NOSE[2]+TOE[2])/2],[0,-.5547,-.8321])
export const roof=wall([0,ROOF,0],[0,1,0],[0,0,-1])
export const rear=wall([0,1.4,BACK],[0,0,1])
const up2=UP/2,low2=DOWN/2,span2=.4925,brow2=.382
// Along the vehicle on the wall of side s: its x grows towards the front on the
// right and towards the back on the left.
export const range=(s,z0,z1,y0,y1)=>s>0?box(-z1,-z0,y0,y1):box(z0,z1,y0,y1)
const along=(s,points)=>points.map(([z,y])=>[-s*z,y])

function facet(points){
  let n=[0,0,0],c=[0,0,0]
  points.forEach((p,i)=>{
    const q=points[(i+1)%points.length]
    n=n.map((v,k)=>{const a=(k+1)%3,b=(k+2)%3;return v+p[a]*q[b]-p[b]*q[a]})
    c=c.map((v,k)=>v+p[k]/points.length)
  })
  const f=wall(c,n,Math.abs(n[1])>.9*Math.hypot(...n)?[0,0,-1]:[0,1,0])
  return [f,points.map(p=>[0,1].map(k=>[f.u,f.v][k].reduce((s,x,j)=>s+x*(p[j]-c[j]),0)))]
}
const skin=(m,finish,points,thick=.012,gap=.004)=>{
  const [f,o]=facet(points)
  const mesh=plate(f,o.length?inset2(o,gap):o,thick,{bevel:.005,rim:.05,base:-.03})
  m.add(finish,mesh)
}
const inset2=(o,d)=>{
  const s=o.reduce((t,[x,y],i)=>{const q=o[(i+1)%o.length];return t+x*q[1]-q[0]*y},0)
  return inset(s<0?[...o].reverse():o,d)
}

export function body(m){
  // The tub, and what is behind the wheels.
  const tub=[[0,.50],[.62,.50],[1.02,.80],[1.02,LOW]],z0=-3.14,z1=3.30
  for(let i=0;i<3;i++){
    const [a,b]=[tub[i],tub[i+1]]
    m.twice(h=>h.add(F.OWN,plate(...facet([[a[0],a[1],z1],[a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z1]]),.0,{base:-.01,bevel:0,rim:.05})))
  }
  skin(m,F.OWN,[flip(TOE),TOE,[.62,.50,z0],[-.62,.50,z0]],.004)
  m.twice(h=>{
    skin(h,F.OWN,[TOE,[1.02,.80,z0+.02],[.62,.50,z0]],.004)
    skin(h,F.OWN,[[1.02,LOW,2.98],[1.02,LOW,-2.98],[A[0],LOW,-2.98],[A[0],LOW,2.98]],0)
    skin(h,F.OWN,[TOE,NOSE,CHEEK])
    skin(h,F.OWN,[TOE,CHEEK,[1.02,LOW,-2.98]],.004)
    skin(h,F.OWN,[CHEEK,NOSE,HIP])
    skin(h,F.OWN,[[A[0],LOW,BACK],[A[0],LOW,CHEEK[2]],HIP,[B[0],FOLD,BACK]])
    skin(h,F.OWN,[[B[0],FOLD,BACK],HIP,BROW,[C[0],ROOF,BACK]])
    // Behind the last wheel the tub comes out to the side again.
    skin(h,F.OWN,[[1.02,.74,BACK],[1.02,.74,3.02],[A[0],LOW,3.02],[A[0],LOW,BACK]],.004)
    skin(h,F.OWN,[[1.02,.74,3.02],[1.02,LOW,3.02],[A[0],LOW,3.02]],.004)
  })
  skin(m,F.OWN,[flip(TOE),flip(NOSE),NOSE,TOE])
  skin(m,F.OWN,[flip(NOSE),flip(HIP),HIP,NOSE])
  skin(m,F.OWN,[flip(HIP),flip(BROW),BROW,HIP])
  skin(m,F.OWN,[flip(BROW),[-C[0],ROOF,BACK],[C[0],ROOF,BACK],BROW])
  skin(m,F.OWN,[[-1.02,.74,BACK],[1.02,.74,BACK],[A[0],LOW,BACK],[B[0],FOLD,BACK],[C[0],ROOF,BACK],[-C[0],ROOF,BACK],[-B[0],FOLD,BACK],[-A[0],LOW,BACK]])
  skin(m,F.OWN,[[-1.02,.74,BACK],[-.62,.50,3.2],[.62,.50,3.2],[1.02,.74,BACK]],.004)
  if(!m.fine)return
  // Welds where the big plates meet.
  const r=.011
  m.twice(h=>{
    h.add(F.OWN,weld([HIP,BROW],[.5,.6,-.6],r),weld([NOSE,HIP],[.6,.6,-.5],r),weld([[B[0],FOLD,BACK],HIP],[1,.2,0],r,.04),
      weld([BROW,[C[0],ROOF,BACK]],[.5,1,0],r,.04),weld([TOE,NOSE],[.7,-.2,-.8],r),weld([[1.42,FOLD,BACK],[1.15,ROOF,BACK]],[.7,.3,.7],r),
      weld([[A[0],LOW,BACK],[B[0],FOLD,BACK]],[.8,0,.8],r))
  })
  m.add(F.OWN,weld([flip(NOSE),NOSE],[0,.3,-1],r),weld([flip(HIP),HIP],[0,.9,-.5],r),weld([flip(BROW),BROW],[0,1,-.4],r),weld([[-C[0],ROOF,BACK],[C[0],ROOF,BACK]],[0,1,1],r))
}

// Blocks of extra armour in two rows, bolted on with gaps between them.
const cells=[[-2.62,-1.79],[-1.765,-.52],[.52,1.765],[1.79,2.54],[2.565,3.34]]
export function armour(m,s){
  const u=upper(s),l=lower(s),tile=(f,o,t)=>{
    m.add(F.OWN,plate(f,o,t,{bevel:.012,rim:.055,base:.012}))
    if(!m.fine)return
    const xs=o.map(p=>p[0]),ys=o.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
    const slant=o.length===4&&Math.abs(o[0][0]-o[3][0])+Math.abs(o[1][0]-o[2][0])>.05
    const at4=slant?inset2(o,.05):around(x0,x1,y0,y1,.045,x1-x0>.5?3:2,2)
    m.add(F.OWN,...bolts(f,at4.map(p=>[...p,t]),.0135,.011))
  }
  // The first block of each row follows the slant of the nose.
  tile(l,along(s,[[-2.90,-low2+.02],[-2.22,-low2+.02],[-2.22,low2-.012],[-2.61,low2-.012]]),.062)
  tile(l,range(s,-2.20,-1.79,-low2+.02,low2-.012),.062)
  cells.slice(1).forEach(([a,b],i)=>{
    const mid=(a+b)/2
    if(b-a>1){tile(l,range(s,a,mid-.012,-low2+.02,low2-.012),.062);tile(l,range(s,mid+.012,b,-low2+.02,low2-.012),.062)}
    else tile(l,range(s,a,b,-low2+.02,low2-.012),.062)
  })
  const top=up2-.035,foot=-up2+.014
  tile(u,along(s,[[-2.60,foot],[-1.79,foot],[-1.79,top],[-2.08,top]]),.05)
  tile(u,range(s,-1.765,-.52,foot,top),.05)
  if(s<0)tile(u,range(s,.52,1.42,foot,top),.05)
}

// The way in between the second and the third wheel: a leaf that is bent like the
// side, hung at its front edge, and a step that folds down.
export function sideDoor(m,s){
  const u=upper(s),l=lower(s),z=[-.42,.42]
  const y1=up2-.09
  m.add(F.OWN,ring(u,range(s,-.485,.485,-up2+.004,up2-.03),range(s,z[0]-.012,z[1]+.012,-up2-.05,y1+.012),.03,{base:.01,floor:.01}))
  for(const a of [[-.485,z[0]-.012],[z[1]+.012,.485]])m.add(F.OWN,plate(l,range(s,...a,-low2+.01,low2),.03,{base:.01}))
  m.add(F.RUBBER,plate(u,range(s,z[0]-.01,z[1]+.01,-up2,y1+.01),.016,{bevel:0,rim:0}),plate(l,range(s,z[0]-.01,z[1]+.01,-low2+.01,low2),.016,{bevel:0,rim:0}))
  m.add(F.OWN,plate(u,range(s,...z,-up2+.004,y1),.05,{base:.014,bevel:.01}),plate(l,range(s,...z,-low2+.03,low2-.004),.05,{base:.014,bevel:.01}))
  const X=v=>-s*v
  window(m,shifted(u,X(.03),.06,.05),.30,.13,{frame:.04,thick:.03})
  // Firing port: a ball in a ring with a cover that swings away.
  const port=shifted(u,X(-.27),-.10,.05)
  m.add(F.OWN,disc(port,.055,.016,16),stand(port,[[.04,.016],[.036,.034],[.02,.045],[0,.047]],14))
  lever(m,shifted(l,X(.27),.10,.05),.17,s>0?Math.PI:0)
  grabHandle(m,rolled(shifted(l,X(.31),-.07,.05),Math.PI/2),.16,.045,.0095)
  for(const [f,y,h] of [[u,-.12,.17],[u,.12,.13],[l,.02,.2]])hinge(m,shifted(f,X(z[0]-.02),y,.045),h,.016,.05)
  if(m.fine)m.add(F.OWN,...rivets(u,around(-.42,.42,-up2+.01,y1,.022,7,4).map(p=>[...p,.05]),.007,.005),...rivets(l,around(-.42,.42,-low2+.03,low2,.022,7,3).map(p=>[...p,.05]),.007,.005))
  // Locker below with the step folded up in front of it.
  const w=wall([s*1.02,.96,0],[s,0,0])
  m.add(F.OWN,plate(w,range(s,-.40,.40,-.23,.235),.27,{bevel:.014,rim:.05}))
  const g=shifted(w,0,-.02,.27)
  m.add(F.OWN,plate(g,range(s,-.32,.32,-.17,.16),.02,{base:-.001}))
  m.add(F.GAP,...[-1,0,1].map(i=>pane(g,range(s,-.25,.25,i*.09-.018,i*.09+.018),.0212)))
  if(m.fine){
    m.add(F.DARK_STEEL,...[-1,0,1].flatMap(i=>row([-.24,i*.09],[.24,i*.09],9).map(([x,y])=>brick(shifted(g,x,y,.022),[0,0,0],[.012,.03,.008]))))
    for(const x of [-.24,.24])hinge(m,rolled(shifted(g,x,-.185,.004),Math.PI/2),.12,.012,.035)
    lever(m,shifted(g,X(.2),.19,.0),.11,s>0?Math.PI:0)
  }
}

export function front(m){
  // Glacis: the splash board lies folded on it, its stays beside it.
  const g=glacis,W=.66
  const board=shifted(g,0,-.05,.012)
  m.add(F.OWN,plate(board,cropped(-W,W,-.20,.20,.05),.040,{base:.022,bevel:.004}))
  for(const x of [-.44,0,.44])m.add(F.OWN,plate(shifted(board,x,0,.04),box(-.028,.028,-.17,.17),.022,{bevel:.010,rim:.01}))
  for(const y of [-.185,.185])m.add(F.OWN,plate(shifted(board,0,y,.04),box(-W+.05,W-.05,-.012,.012),.012,{bevel:.004,rim:0}))
  if(m.fine){
    for(const x of [-.5,-.18,.18,.5])hinge(m,rolled(shifted(g,x,-.262,.03),Math.PI/2),.13,.014,.04)
    for(const x of [-.33,.33])lever(m,shifted(board,x,.2,.04),.10,Math.PI/2)
    m.add(F.OWN,...bolts(board,[[-.6,.15,.04],[.6,.15,.04],[-.6,-.15,.04],[.6,-.15,.04],[-.22,0,.04],[.22,0,.04]],.011,.009))
    m.add(F.RUBBER,...[-.58,.58].flatMap(x=>[-.13,.13].map(y=>disc(shifted(g,x,y,.012),.02,.024,8))))
  }
  badge(m,shifted(board,.24,0,.0405),.12)
  // A bar of anti-slip strips on the way up to the hatch, lifting eyes, handles.
  for(const s of [-1,1]){
    m.add(F.BLACK,...[0,1,2].map(i=>plate(shifted(g,s*(.83+i*.10),.30-i*.02,.012),box(-.036,.036,-.11,.11),.003,{bevel:0,rim:0})))
    m.add(F.DARK_STEEL,tube([[s*1.13,.22,.01],[s*1.13,.22,.075],[s*1.13,.31,.075],[s*1.13,.31,.01]].map(p=>at(g,...p)),.013,{n:7,bend:.035,k:3}))
    m.add(F.OWN,plate(shifted(g,s*1.13,.265,.012),box(-.045,.045,-.085,.085),.012))
    grabHandle(m,shifted(g,s*.45,.36,.012),.34,.055,.0115)
  }
  // Lamps on both corners behind a guard of bent tube.
  for(const s of [-1,1]){
    const x=s*.96,o=[x,1.36,-3.30],box0=wall(o,[0,0,-1])
    const shoe=wall([x,1.31,-3.30],[0,0,-1])
    m.add(F.OWN,plate(shoe,cropped(-.17,.17,-.09,.21,.03),.045,{base:-.22,bevel:.012,rim:.03}))
    const lamp=shifted(box0,s*-.045,.055,.045)
    headlamp(m,lamp,.088,.135)
    blackout(m,shifted(box0,s*.112,.085,.045),.036)
    if(m.fine){
      reflector(m,shifted(box0,s*.112,-.005,.045),.028,F.AMBER_LENS)
      m.add(F.RUBBER,tube([[x-s*.05,1.42,-3.10],[x-s*.05,1.46,-3.04],[x-s*.12,1.475,-3.0]],.011,{n:6,bend:.03}))
      m.add(F.OWN,...bolts(box0,[[-.145,-.06,.045],[.145,-.06,.045],[-.145,.13,.045],[.145,.13,.045]],.0085,.008))
    }
    // The guard: three hoops and a cross bar.
    const hoop=(dx,r)=>[[x+dx,1.255,-3.49],[x+dx,1.30,-3.545],[x+dx,1.50,-3.545],[x+dx,1.60,-3.44],[x+dx,1.585,-3.14],[x+dx,1.45,-3.085]]
    for(const dx of [-.185,s*-.045+.0,.185])m.add(F.OWN,tube(hoop(dx),.0125,{n:7,bend:.06,k:3,caps:false}))
    for(const [y,z] of [[1.345,-3.547],[1.602,-3.42]])m.add(F.OWN,tube([[x-.185,y,z],[x+.185,y,z]],.0105,{n:6,caps:false}))
  }
  // Below: tow eyes, a winch behind its rollers, a number, the bolted skid.
  const n=nose
  m.add(F.OWN,plate(shifted(n,0,.0,.012),cropped(-.42,.42,-.20,.20,.04),.03,{bevel:.008}))
  const win=shifted(n,0,.03,.042)
  m.add(F.OWN,ring(win,cropped(-.24,.24,-.10,.10,.02),cropped(-.20,.20,-.062,.062,.015),.045,{floor:-.04}))
  m.add(F.GAP,pane(win,box(-.20,.20,-.062,.062),-.035))
  for(const y of [-.045,.045])m.add(F.STEEL,tube([at(win,-.19,y,.035),at(win,.19,y,.035)],.017,{n:10}))
  for(const x of [-.175,.175])m.add(F.STEEL,tube([at(win,x,-.055,.02),at(win,x,.055,.02)],.015,{n:10}))
  m.add(F.STEEL,tube([at(win,.02,0,-.03),at(win,.02,-.0,.075),at(win,.05,-.05,.085)],.011,{n:7,bend:.03}))
  // The hook at the end of the rope.
  m.add(F.DARK_STEEL,tube([[.05,-.045,.085],[.055,-.10,.088],[.075,-.155,.09],[.045,-.195,.09],[.005,-.175,.09],[.008,-.145,.09]].map(p=>at(win,...p)),t=>.0165-.007*t,{n:8,bend:.03,k:3}))
  if(m.fine)m.add(F.OWN,...bolts(n,around(-.42,.42,-.20,.20,.035,5,3).map(p=>[...p,.042]),.011,.01))
  for(const s of [-1,1])m.on(shifted(n,s*.72,.02,.012),h=>towEye(h,wall([0,0,0],[0,0,1]),1.12))
  m.add(F.BLACK,plate(shifted(n,-.62,-.235,.012),box(-.20,.20,-.045,.045),.004,{bevel:0,rim:0}))
  m.on(shifted(n,-.62,-.235,.0165),h=>digits(h,wall([0,0,0],[0,0,1]),'4108',.062))
  // Horn and hoses in the corner under the nose.
  m.add(F.BLACK,stand(shifted(n,.99,.08,.012),[[.05,0],[.05,.02],[.03,.05],[.032,.07],[.05,.085],[.044,.085],[.02,.06],[0,.055]],14))

  // Two armoured windows, the post between them, and covers that fold down.
  const w=shifted(brow,0,-.055,.012)
  for(const s of [-1,1])window(m,shifted(w,-s*.615,0),.82,.41,{frame:.066,thick:.05,wiper:s,slant:0})
  m.add(F.OWN,plate(w,box(-.055,.055,-.27,.27),.075,{bevel:.014,rim:.02}))
  // Covers against splinters, propped open like the peak of a cap.
  for(const s of [-1,1]){
    const lid=wall([s*.615,2.236,-2.17],[0,.93,.367],[0,.367,-.93]),shape=cropped(-.45,.45,.02,.44,.05)
    m.add(F.OWN,plate(lid,shape,.026,{bevel:.006}),pane({...lid,u:lid.u.map(x=>-x),n:lid.n.map(x=>-x)},shape.map(([x,y])=>[-x,y]),0))
    m.add(F.OWN,plate(shifted(lid,0,.24,.026),box(-.37,.37,-.018,.018),.016,{bevel:.007,rim:.006}))
    m.add(F.STEEL,...[-.43,.43].map(x=>tube([at(lid,x,.30,.006),[s*.615+(s*.615>0?-1:-1)*-x*lid.u[0],2.02,-2.36]],.008,{n:6})))
    if(m.fine){
      for(const x of [-.3,.3])hinge(m,rolled(shifted(lid,x,.01,.01),Math.PI/2),.13,.017,.05)
      grabHandle(m,shifted(lid,0,.36,.026),.15,.04,.008)
      m.add(F.OWN,...bolts(lid,[[-.38,.39,.026],[.38,.39,.026],[-.38,.1,.026],[.38,.1,.026]],.01,.009))
      m.add(F.RUBBER,brick(shifted(lid,0,.415,-.008),[0,0,0],[.80,.03,.014]))
    }
  }
}

export function sides(m){
  for(const s of [-1,1]){
    armour(m,s)
    sideDoor(m,s)
    const u=upper(s),X=v=>-s*v
    // Side window of the cab, and blocks with a prism further back.
    window(m,shifted(u,X(-2.04),-.005,.05),.34,.22,{frame:.045,thick:.032,slant:s>0?.09:-.09})
    const at2=shifted(u,X(-1.14),.05,.05)
    window(m,at2,.33,.12,{frame:.04,thick:.03})
    if(s<0)window(m,shifted(u,X(.86),.05,.05),.33,.12,{frame:.04,thick:.03})
    // Gutter above the blocks, grab rail, and the rail that the fender hangs on.
    m.add(F.OWN,tube([at(u,X(-2.0),up2-.012,.014),at(u,X(3.3),up2-.012,.014)],.013,{n:5}))
    const l=lower(s)
    m.add(F.OWN,plate(wall([s*1.355,LOW-.012,.0],[s,0,0]),range(s,-2.96,3.34,-.026,.030),.075,{bevel:.012,rim:.012}))
    if(m.fine){
      m.add(F.OWN,...rivets(wall([s*1.355,LOW-.012,.0],[s,0,0]),row([-3.25,0,.075],[2.85,0,.075],22),.009,.006))
      for(const z of [-2.75,2.95])reflector(m,shifted(l,X(z),-.1,.062),.026,z<0?F.AMBER_LENS:F.RED_LENS)
    }
    digits(m,shifted(l,X(-.99),.02,.063),'47',.20)
    badge(m,shifted(l,X(-2.41),.005,.0625),.13)
    // Rubber flaps between the wheels.
    for(const z of [-1.745,1.715])m.add(F.RUBBER,brick(wall([s*1.235,.93,z],[0,0,1]),[0,0,0],[.36,.52,.012]))
  }
}

export function back(m){
  const f=rear,x=.78,y0=-.60,y1=.66
  // Frame, seal and leaf of the ramp.
  m.add(F.OWN,ring(shifted(f,0,0,.012),cropped(-x-.09,x+.09,y0-.05,y1+.09,.06),cropped(-x,x,y0,y1,.05),.045,{bevel:.010,floor:-.01}))
  m.add(F.RUBBER,ring(shifted(f,0,0,.012),cropped(-x,x,y0,y1,.05),cropped(-x+.026,x-.026,y0+.026,y1-.026,.045),.026,{bevel:.006}))
  const leaf=shifted(f,0,0,.022)
  m.add(F.OWN,plate(leaf,cropped(-x+.02,x-.02,y0+.02,y1-.02,.045),.05,{bevel:.012,rim:.06}))
  const face=shifted(leaf,0,0,.05)
  // A door in the ramp for whoever leaves in a hurry.
  m.add(F.OWN,ring(face,cropped(-.40,.40,-.40,.53,.09),cropped(-.355,.355,-.355,.485,.075),.022,{bevel:.006}))
  m.add(F.RUBBER,ring(face,cropped(-.355,.355,-.355,.485,.075),cropped(-.340,.340,-.340,.470,.07),.010,{bevel:.002}))
  m.add(F.OWN,plate(face,cropped(-.338,.338,-.338,.468,.07),.018,{bevel:.007,rim:.05}))
  const door=shifted(face,0,0,.018)
  window(m,shifted(door,-.02,.27),.26,.13,{frame:.04,thick:.03})
  lever(m,shifted(door,.22,-.02),.17,Math.PI)
  grabHandle(m,rolled(shifted(door,.25,.18),Math.PI/2),.18,.05,.010)
  for(const y of [.29,-.18])hinge(m,shifted(face,-.385,y,.02),.17,.019,.06)
  if(m.fine)m.add(F.OWN,...bolts(face,[...around(-.40,.40,-.40,.53,.0225,4,5)].map(p=>[...p,.022]),.008,.007))
  // Ribs and handles beside it, steps, three heavy hinges below.
  for(const s of [-1,1]){
    m.add(F.OWN,plate(shifted(face,s*.575,.06),cropped(-.045,.045,-.46,.46,.02),.032,{bevel:.013,rim:.02}))
    grabHandle(m,rolled(shifted(f,s*1.02,.42,.012),Math.PI/2),.42,.06,.0115)
    m.add(F.OWN,plate(shifted(f,s*.60,y0-.055,.012),cropped(-.10,.10,-.07,.10,.02),.085,{bevel:.014,rim:.02}))
    m.add(F.STEEL,tube([at(f,s*.60-.125,y0-.045,.06),at(f,s*.60+.125,y0-.045,.06)],.026,{n:10}))
    // The arm that lifts the ramp.
    m.add(F.STEEL,tube([at(f,s*.835,-.38,.075),at(f,s*.835,.22,.075)],.014,{n:8}))
    m.add(F.OWN,tube([at(f,s*.835,.02,.075),at(f,s*.835,.46,.075)],.024,{n:10}),brick(shifted(f,s*.835,.5,.05),[0,0,0],[.06,.08,.075]),brick(shifted(f,s*.835,-.4,.05),[0,0,0],[.06,.07,.075]))
  }
  if(m.fine)m.add(F.OWN,...bolts(shifted(f,0,0,.057),around(-x-.09,x+.09,y0-.05,y1+.09,.045,8,7),.0105,.009))
  digits(m,shifted(face,-.24,.587),'47',.085)
  badge(m,shifted(face,.575,-.38,-.03),.09)
  tail(m)
}
// Lamp clusters in cages, a step bar, the hitch, plate and markers.
function tail(m){
  const f=rear
  m.add(F.OWN,plate(wall([0,.60,3.28],[0,0,1]),cropped(-1.0,1.0,-.065,.075,.03),.20,{base:-.1,bevel:.014,rim:.03}))
  const step=wall([0,.676,3.38],[0,1,0],[0,0,-1])
  m.add(F.BLACK,...[-1,1].map(s=>plate(shifted(step,s*.66,0),box(-.24,.24,-.08,.08),.003,{bevel:0,rim:0})))
  // Pintle hook with its jaw and a locking pin.
  const h=shifted(f,0,-.80,.10)
  m.add(F.OWN,plate(h,cropped(-.085,.085,-.09,.09,.02),.022))
  m.add(F.DARK_STEEL,tube([[0,.01,.02],[0,.012,.09],[0,-.02,.145],[0,-.075,.135],[0,-.085,.095]].map(p=>at(h,...p)),t=>.026-.008*t,{n:9,bend:.04,k:3}),
    tube([[0,.05,.05],[0,.055,.12],[0,.02,.15]].map(p=>at(h,...p)),.013,{n:7,bend:.03}))
  if(m.fine)m.add(F.OWN,...bolts(h,[[-.06,.06,.022],[.06,.06,.022],[-.06,-.06,.022],[.06,-.06,.022]],.012,.011))
  for(const s of [-1,1]){
    m.on(shifted(f,s*.74,-.80,.10),k=>towEye(k,wall([0,0,0],[0,0,1]),.95))
    const c=shifted(f,s*1.095,.085,.012)
    m.add(F.OWN,plate(c,cropped(-.135,.135,-.185,.185,.03),.115,{bevel:.016,rim:.02}))
    const lens=shifted(c,0,0,.115)
    m.add(F.GAP,pane(lens,box(-.112,.112,-.165,.165),.001))
    // Only the two upper lamps light up, their glass is a part of its own.
    m.add(F.BLACK,ring(lens,box(-.112,.112,-.165,.165),box(-.094,.094,-.147,.147),.022,{bevel:.004}))
    m.add(F.REFLECTOR,pane(lens,box(-.094,.094,-.035,.125),.003))
    blackout(m,shifted(lens,-.045,-.095,.0),.032)
    reflector(m,shifted(lens,.05,-.095,.002),.030,F.RED_LENS)
    for(const y of [-.12,.0,.14])m.add(F.OWN,tube([[-.15,y,-.02],[-.15,y,.075],[.15,y,.075],[.15,y,-.02]].map(p=>at(lens,...p)),.009,{n:6,bend:.05,k:2,caps:false}))
    for(const x of [-.075,.075])m.add(F.OWN,tube([[x,-.2,-.02],[x,-.2,.068],[x,.2,.068],[x,.2,-.02]].map(p=>at(lens,...p)),.008,{n:6,bend:.05,k:2,caps:false}))
    // Tape that shines in the dark, and mud flaps.
    m.add(F.WHITE,plate(shifted(f,s*1.13,-.13,.012),box(-.13,.13,-.022,.022),.002,{bevel:0,rim:0}))
    m.add(F.RED,...[-.09,.0,.09].map(x=>plate(shifted(f,s*1.13+x,-.13,.014),[[-.03,-.022],[.0,-.022],[.03,.022],[.0,.022]],.0012,{bevel:0,rim:0})))
    m.add(F.RUBBER,plate(wall([s*1.235,.86,3.10],[0,0,1]),cropped(-.19,.19,-.26,.33,.02),.012,{bevel:.003,rim:0}),pane(wall([s*1.235,.86,3.099],[0,0,-1]),cropped(-.19,.19,-.26,.33,.02)))
  }
}
