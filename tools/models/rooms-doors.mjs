import {F,TAU,HARD,WHITE} from './rooms-kit.mjs'

// Doors, their frames and the doors of lifts. A leaf hangs on x=0, closed
// along +x, .9 wide. A frame has unit width and is stretched to the opening.
const FACE=.022,WIDE=.9,TALL=2.14
// A strip of flat faces between two rectangles [x0,x1,y0,y1] at two depths.
function ring(m,f,a,za,b,zb,s){
  const at=([x0,x1,y0,y1],z)=>[[x0,y0,z*s],[x1,y0,z*s],[x1,y1,z*s],[x0,y1,z*s]],p=at(a,za),q=at(b,zb)
  for(let i=0;i<4;i++){
    const j=(i+1)%4,face=[p[i],p[j],q[j],q[i]]
    m.card(f,...(s>0?face:[face[1],face[0],face[3],face[2]]))
  }
}
const inset=([x0,x1,y0,y1],d)=>[x0+d,x1-d,y0+d,y1-d]
const flat=(m,f,[x0,x1,y0,y1],z,s)=>{
  const c=[[x0,y0,z*s],[x1,y0,z*s],[x1,y1,z*s],[x0,y1,z*s]]
  m.card(f,...(s>0?c:[c[1],c[0],c[3],c[2]]))
}
// Stiles and rails around `fields`, which share the columns xs and the rows ys.
function framed(m,f,xs,ys,z,s,field){
  const cols=[0,...xs.flat(),WIDE],rows=[.01,...ys.flat(),TALL]
  for(let i=0;i<cols.length-1;i++)for(let j=0;j<rows.length-1;j++){
    const box=[cols[i],cols[i+1],rows[j],rows[j+1]]
    if(i%2&&j%2)field(box,s)
    else flat(m,f,box,z,s)
  }
}
function raised(m,f,box,s){
  const steps=m.fine?[[0,FACE],[.003,FACE+.0015],[.008,FACE-.003],[.013,FACE-.0095],[.02,FACE-.0105],[.058,FACE-.003],[.0585,FACE-.002]]:[[0,FACE],[.014,FACE-.010],[.055,FACE-.003]]
  for(let i=1;i<steps.length;i++)ring(m,f,inset(box,steps[i-1][0]),steps[i-1][1],inset(box,steps[i][0]),steps[i][1],s)
  flat(m,f,inset(box,steps.at(-1)[0]),steps.at(-1)[1],s)
}
const round=(m,f,x,y,z,s,r,h,n=16)=>m.put(x,y,z*s,[s*TAU/4,0,0],()=>m.drum(f,0,0,0,r,h,n))
// A lever on its rose, and the rose of the key below it.
function lever(m,f,s){
  const x=.835,y=1.04
  round(m,f,x,y,FACE,s,.0265,.008,20)
  if(!m.fine){m.bar(f,.009,[[x,y,s*.024],[x,y,s*.066],[x-.12,y,s*.066]],6);return}
  round(m,f,x,y,FACE+.008,s,.013,.016,12)
  m.bar(f,[.0095,.0095,.0105,.0105,.009,.0085,.0075],[[x,y,s*.04],[x,y,s*.054],[x-.004,y,s*.064],[x-.016,y,s*.068],[x-.07,y+.001,s*.068],[x-.112,y-.001,s*.0665],[x-.122,y-.002,s*.056]],10,{flat:.8})
  round(m,f,x,y-.085,FACE,s,.0265,.007,20)
  round(m,F.GAP,x,y-.079,FACE+.007,s,.0045,.0006,8)
  m.box(F.GAP,x,y-.0905,s*(FACE+.0074),.0042,.015,.0006)
  for(const dy of [0,-.085])for(const a of [-1,1])round(m,F.STEEL,x+a*.019,y+dy,FACE+.006,s,.0028,.0022,6)
}
function hinges(m,f){
  for(const y of [.24,1.09,1.9]){
    m.drum(f,-.004,y,.027,.0085,.1,10)
    if(!m.fine)continue
    for(const h of [-.008,.1])m.ball(f,-.004,y+h+.004,.027,.0075,8)
    for(const h of [.033,.066])m.drum(F.GAP,-.004,y+h-.0007,.027,.0087,.0014,10)
    m.box(f,.018,y+.05,.0228,.04,.1,.0016)
    for(const h of [.02,.05,.08])m.put(.024,y+h,.0236,[TAU/4,0,0],()=>m.drum(F.STEEL,0,0,0,.0034,.001,6))
  }
}
function edges(m,f){
  m.box(f,WIDE/2,(TALL+.01)/2,0,WIDE,TALL-.01,FACE*2,'zZ')
  if(!m.fine)return
  // The plate of the lock in the edge, with its latch and bolt.
  m.box(F.ALUMINIUM,WIDE+.0006,1.0,0,.0012,.2,.022).board(F.BRASS,WIDE+.005,1.04,0,.01,.024,.012,.003).box(F.GAP,WIDE+.0014,.955,0,.0006,.034,.012)
}
// Four raised fields, brass: the doors of homes.
export function panelDoor(m){
  edges(m,HARD)
  for(const s of [-1,1]){
    framed(m,HARD,[[.115,.405],[.495,.785]],[[.24,.92],[1.14,2.02]],FACE,s,(box,k)=>raised(m,HARD,box,k))
    lever(m,F.BRASS,s)
  }
  hinges(m,F.BRASS)
}
// A plain leaf with a glass strip, kick plates and a closer: offices.
export function officeDoor(m){
  edges(m,HARD)
  const pane=[[.665,.785]],high=[[1.19,1.93]]
  for(const s of [-1,1]){
    framed(m,HARD,pane,high,FACE,s,(box,k)=>{
      const steps=[[-.012,FACE],[-.012,FACE+.005],[0,FACE+.006],[.004,FACE+.002],[.004,.004]]
      if(m.fine)for(let i=1;i<steps.length;i++)ring(m,F.ALUMINIUM,inset(box,steps[i-1][0]),steps[i-1][1],inset(box,steps[i][0]),steps[i][1],k)
      flat(m,F.WINDOW,m.fine?inset(box,.004):box,m.fine?.004:FACE+.001,k)
    })
    lever(m,F.STEEL,s)
    if(!m.fine)continue
    // Kick plate with its screws.
    m.board(F.ALUMINIUM,.45,.125,s*(FACE+.0008),.84,.2,.0016,.0006)
    for(const x of [.05,.32,.58,.85])for(const y of [.04,.21])round(m,F.STEEL,x,y,FACE+.0016,s,.0035,.0012,6)
  }
  hinges(m,F.STEEL)
  if(!m.fine)return
  // The closer with its arm folded.
  m.pad(F.ALUMINIUM,.2,2.075,.047,.24,.056,.046,.008,2).drum(F.STEEL,.13,2.1,.047,.011,.022,10)
  m.board(F.ALUMINIUM,.24,2.124,.06,.25,.006,.02,.002).put(.36,2.13,.075,-.5,()=>m.board(F.ALUMINIUM,-.1,0,0,.24,.006,.018,.002))
  m.drum(F.STEEL,.355,2.12,.06,.009,.016,8)
}
// The architrave is swept around the opening, mitred at the corners.
// `profile` runs from the opening outwards: [away from it, height over the wall].
function architrave(m,f,profile,s,half,top){
  const wall=.0625*s
  for(let i=1;i<profile.length;i++){
    const [a,za]=profile[i-1],[b,zb]=profile[i],A=wall+za*s,B=wall+zb*s
    const strip=(p,q,r,t)=>m.card(f,...(s>0?[p,q,r,t]:[q,p,t,r]))
    strip([-half-b,0,B],[-half-a,0,A],[-half-a,top+a,A],[-half-b,top+b,B])
    strip([half+a,0,A],[half+b,0,B],[half+b,top+b,B],[half+a,top+a,A])
    strip([-half-a,top+a,A],[half+a,top+a,A],[half+b,top+b,B],[-half-b,top+b,B])
  }
}
function lining(m,f,stop){
  for(const s of [-1,1])m.box(f,s*.4925,1.1,0,.015,2.2,.13)
  m.box(f,0,2.1925,0,1,.015,.13)
  if(!stop)return
  for(const s of [-1,1])m.board(f,s*.48,1.09,-.012,.012,2.17,.04,.002)
  m.board(f,0,2.178,-.012,.948,.012,.04,.002)
  // The plate that catches the latch.
  for(const s of [-1,1])m.box(F.BRASS,s*.4842,1.04,.03,.0016,.07,.024).box(F.GAP,s*.4832,1.04,.03,.0008,.03,.013)
}
// A rocker switch in its frame, x from the middle of the opening.
function switchPlate(m,x,y,s){
  m.put(x,y,.0605*s,s>0?0:TAU/2,()=>{
    m.board(F.WHITE,0,0,.005,.082,.082,.01,.003).box(F.GREY,0,0,.0102,.057,.057,.0006)
    m.put(0,0,.0105,[-.07,0,0],()=>m.board(F.WHITE,0,0,.002,.054,.054,.007,.0015))
  })
}
export function homeFrame(m){
  lining(m,HARD,m.fine)
  const profile=m.fine?[[-.008,0],[-.008,.008],[-.004,.011],[.002,.0115],[.008,.0085],[.012,.0095],[.03,.0135],[.046,.0175],[.052,.0215],[.06,.0215],[.063,.018],[.063,0]]:[[-.006,0],[-.006,.011],[.052,.018],[.063,.018],[.063,0]]
  for(const s of [-1,1]){
    architrave(m,HARD,profile,s,.485,2.185)
    if(!m.fine)continue
    // Blocks where it meets the floor.
    for(const x of [-1,1])m.board(HARD,x*.521,.075,s*.0725,.078,.15,.026,.003)
    switchPlate(m,s*.655,1.1,s)
  }
  // On one side the thermostat of the flat, with its dial.
  if(m.fine)m.board(F.WHITE,.655,1.42,.0745,.078,.108,.028,.006).put(.655,1.435,.0885,[TAU/4,0,0],()=>m.lathe(F.WHITE,0,0,0,[[.026,0],[.026,.006],[.022,.009],[0,.009]],20)).box(F.GAP,.655,1.449,.0979,.0022,.012,.0006).box(F.GREY,.655,1.387,.0888,.04,.012,.0008)
}
// Pressed steel with a plate for the name of the room beside it.
export function officeFrame(m){
  lining(m,HARD,m.fine)
  const profile=m.fine?[[-.008,0],[-.008,.01],[-.006,.012],[.042,.012],[.044,.01],[.044,0]]:[[-.008,0],[-.008,.012],[.044,.012],[.044,0]]
  for(const s of [-1,1]){
    architrave(m,HARD,profile,s,.485,2.185)
    if(!m.fine)continue
    switchPlate(m,s*.62,1.1,s)
    m.put(s*-.66,1.52,.0605*s,s>0?0:TAU/2,()=>{
      m.board(F.ALUMINIUM,0,0,.004,.16,.11,.008,.0015).box(F.WHITE,0,.012,.0083,.145,.07,.0008).box(F.BLACK,-.035,.026,.009,.055,.016,.0006)
      m.box(F.BLACK,-.02,.002,.009,.085,.006,.0006).box(F.BLACK,-.032,-.01,.009,.06,.006,.0006)
    })
  }
}
// Two leaves in a steel frame, a sill with grooves and the light above. The
// frame stands on the wall at z=0.
export function liftDoor(m){
  const w=1.0,h=2.14,f=F.ALUMINIUM
  for(const s of [-1,1])m.profile(f,[[0,0],[.05,0],[.05,.012]],0,0).board(f,s*(w/2+.045),h/2,.025,.09,h,.05,.006)
  m.board(f,0,h+.05,.025,w+.18,.1,.05,.006)
  for(const s of [-1,1]){
    m.board(F.OWN,s*w/4,h/2,.016,w/2-.004,h-.012,.012,.002)
    if(m.fine)for(let i=0;i<3;i++)m.box(F.GREY,s*(.09+i*.16),h/2,.0223,.003,h-.1,.0006)
  }
  m.box(F.GAP,0,h/2,.0235,.005,h-.01,.001)
  if(!m.fine)return
  m.board(F.DARK_STEEL,0,.006,.045,w,.012,.07,.002)
  for(let i=0;i<4;i++)m.box(F.GAP,0,.0122,.022+i*.015,w,.0008,.006)
  for(const s of [-1,1])for(let i=0;i<6;i++)round(m,F.STEEL,s*(w/2+.045),.12+i*.38,.05,1,.004,.0015,6)
}
export function liftPanel(m){
  m.board(F.ALUMINIUM,0,0,.006,.12,.3,.012,.004)
  if(!m.fine)return
  for(const y of [-.055,.035]){
    m.put(0,y,.012,[TAU/4,0,0],()=>m.lathe(F.STEEL,0,0,0,[[.026,0],[.026,.004],[.0235,.006],[.0235,.006],[.02,.004]],20))
    const s=y>0?1:-1
    m.card(F.BLACK,...(s>0?[[-.008,y-.005,.0225],[.008,y-.005,.0225],[.0005,y+.009,.0225],[-.0005,y+.009,.0225]]:[[-.0005,y-.009,.0225],[.0005,y-.009,.0225],[.008,y+.005,.0225],[-.008,y+.005,.0225]]))
  }
  m.box(F.GAP,0,.108,.0123,.07,.03,.0008).box(F.AMBER_LENS,0,.108,.0128,.02,.018,.0006)
  for(const x of [-1,1])for(const y of [-1,1])m.put(x*.05,y*.14,.012,[TAU/4,0,0],()=>m.drum(F.STEEL,0,0,0,.0035,.001,6))
  m.put(0,-.112,.012,[TAU/4,0,0],()=>m.drum(F.STEEL,0,0,0,.009,.002,12)).box(F.GAP,0,-.112,.0144,.002,.009,.0004)
}
