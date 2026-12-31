import {F,TAU,CLOTH,HARD,WHITE,numbers} from './rooms-kit.mjs'

// What belongs to walls, windows and ceilings.
// One metre of wall with its skirting board, stretched to its length. OWN
// leaves the paint to the material of the wall, which knows both rooms.
export const WALL={w:1,h:3.736,d:.126}
export function wall(m){
  const {h,d}=WALL,half=d/2
  if(!m.fine){m.box(F.OWN,0,h/2,0,1,h,d);return}
  // Faces lean less than sixty degrees: flatter ones would count as wall top.
  const foot=[[.021,0],[.021,.008],[.0185,.0135],[.0135,.0165],[.0135,.074],[.0125,.0785],[.0095,.0825],[.0085,.0885],[.0045,.0955],[.0035,.0985],[0,.1005]]
  for(const s of [-1,1])for(const [i,b] of foot.entries())if(i){
    const a=foot[i-1],p=(x,[z,y])=>[x*s,y,s*(half+z)]
    m.card(F.OWN,p(-.5,a),p(.5,a),p(.5,b),p(-.5,b))
  }
  for(const s of [-1,1])m.card(F.OWN,[-.5*s,.1005,s*half],[.5*s,.1005,s*half],[.5*s,h,s*half],[-.5*s,h,s*half])
  m.card(F.OWN,[-.5,h,half],[.5,h,half],[.5,h,-half],[-.5,h,-half])
  // From the stairs one looks up at the foot of a wall.
  const under=half+foot[0][0]
  m.card(F.OWN,[-.5,0,-under],[.5,0,-under],[.5,0,under],[-.5,0,under])
  // The ends that show beside an opening, with the outline of the skirting.
  for(const e of [-1,1]){
    const x=.5*e,q=(z0,z1,y0,y1)=>m.card(F.OWN,...(e>0?[[x,y0,z1],[x,y0,z0],[x,y1,z0],[x,y1,z1]]:[[x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0]]))
    q(-half,half,0,h)
    for(const s of [-1,1])q(s>0?half:-half-.0135,s>0?half+.0135:-half,0,.0765)
  }
}
// The same for a wall that runs along z.
export const turnedWall=m=>m.put(0,0,0,TAU/4,()=>wall(m))
// Hangs from y=0 in the corner between wall and ceiling: a cove with two beads.
export function cornice(m){
  const out=[[.0,-.095],[.006,-.095],[.006,-.088],[.010,-.084],[.010,-.079]]
  const n=m.n(8,2)
  for(let i=0;i<=n;i++){const a=i/n*TAU/4;out.push([.010+.055*(1-Math.cos(a)),-.079+.062*Math.sin(a)])}
  out.push([.071,-.017],[.071,-.011],[.077,-.009],[.082,-.006],[.082,0])
  m.profile(F.OWN,m.fine?out:[[0,-.095],[.010,-.082],[.028,-.032],[.066,-.012],[.082,0]],-.5,.5)
}
// A column radiator with valve and pipes, 1.2 m wide. The wall is z=0.
export function radiator(m){
  const n=m.n(20,10),step=1.12/n,y0=.09,y1=.60
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*step
    if(!m.fine){m.box(F.TINT,x,(y0+y1)/2,.09,step*.8,y1-y0,.09);continue}
    for(const z of [.062,.118])m.put(x,0,z,0,()=>m.lathe(F.TINT,0,0,0,[[.012,y0+.03],[.0165,y0+.055],[.0165,y1-.055],[.012,y1-.03]],6))
    // Head and foot of each section, bottom front first.
    const foot=[[.125,.004],[.136,.036],[.044,.036],[.055,.004]],head=[[.136,.01],[.125,.042],[.055,.042],[.044,.01]]
    for(const [y,shape] of [[y0,foot],[y1-.046,head]])m.profile(F.TINT,shape.map(([z,h])=>[z,y+h]),x-step*.46,x+step*.46,{closed:true})
  }
  for(const s of [-1,1])m.box(F.TINT,s*.42,.045,.09,.02,.09,.07).box(F.STEEL,s*.4,.42,.03,.03,.02,.06)
  if(!m.fine)return
  // Valve with its numbers on one side, the lock shield on the other.
  m.bar(F.CHROME,.0085,[[-.56,.113,.09],[-.612,.113,.09]],8).put(-.6,.113,.09,0,()=>m.drum(F.CHROME,0,-.013,0,.0125,.03,12))
  m.put(-.612,.113,.09,[0,0,TAU/4],()=>m.lathe(F.WHITE,0,0,0,[[.013,0],[.019,.008],[.021,.012],[.021,.05],[.018,.058],[0,.06]],14))
  m.bar(F.COPPER,.0075,[[-.6,.1,.09],[-.6,0,.09]],8).bar(F.COPPER,.0075,[[.6,.113,.09],[.6,0,.09]],8).bar(F.CHROME,.0085,[[.56,.113,.09],[.61,.113,.09]],8)
  m.drum(F.CHROME,.6,.095,.09,.012,.04,10)
  for(const s of [-1,1])m.lathe(F.WHITE,s*.6,0,.09,[[.02,0],[.02,.004],[.009,.007]],14)
  m.put(.575,.56,.09,[0,0,-TAU/4],()=>m.drum(F.BRASS,0,0,0,.006,.02,8))
}
// Double socket with a plug and its cable in one half.
export function socket(m){
  m.board(F.WHITE,0,0,.0045,.153,.082,.009,.003)
  if(!m.fine)return
  for(const s of [-1,1]){
    m.put(s*.0355,0,.009,[TAU/4,0,0],()=>m.lathe(F.WHITE,0,0,0,[[.0265,0],[.0265,.0015],[.0225,.0012],[.0215,-.006],[0,-.006]],18))
    for(const a of [-1,1])m.put(s*.0355+a*.0095,0,.0034,[TAU/4,0,0],()=>m.drum(F.GAP,0,0,0,.0028,.0004,8))
  }
  m.put(.0355,0,.006,[TAU/4,0,0],()=>m.lathe(F.WHITE,0,0,0,[[.019,0],[.018,.02],[.011,.036],[.006,.05],[0,.05]],14))
  m.cord(F.WHITE,.0032,[[.0355,0,.052],[.036,-.03,.07],[.05,-.15,.05],[.09,-.29,.045],[.17,-.296,.055],[.3,-.297,.04]],5,5)
}
// Two curtains on a pole for an opening 1.9 m wide, 2.9 m tall, open by day.
export function curtains(m){
  const top=2.86,n=m.n(58,18),rows=m.n(6,3),rnd=numbers(5)
  for(const s of [-1,1]){
    const p1=rnd()*6,p2=rnd()*6
    const cloth=(u,v)=>{
      // u runs from the wall to the middle, v up. Folds are deep below and
      // gathered in pleats at the pole.
      const y=.012+v*(top-.012),low=1-v,spread=.40+.05*low+.02*Math.sin(v*4+p1),x=.955-u*spread
      const wave=Math.sin(u*TAU*7+p1+.5*Math.sin(v*3+p2)),small=Math.sin(u*TAU*14.3+p2+v)
      const deep=(.022+.026*Math.min(1,low*3.5))*(1+.25*Math.sin(u*9+p2))
      return [s*(x+.008*small*low),y+(v===0?.006*wave:0),.085+deep*wave+.006*small]
    }
    m.skin(CLOTH,n,rows,cloth,{way:[0,0,1],both:true})
    if(!m.fine)continue
    // Heading tape, hooks and rings.
    for(let i=0;i<8;i++){
      const x=s*(.93-i*.054)
      m.put(x,top+.022,.085,[0,TAU/4,0],()=>m.bar(F.BRASS,.0022,Array.from({length:10},(_,k)=>[Math.cos(k/9*TAU)*.021,Math.sin(k/9*TAU)*.021,0]),3,{ends:false}))
      m.bar(F.BRASS,.0014,[[x,top+.002,.085],[x,top-.02,.085]],4)
    }
    // Gathered by a band that is hooked to the wall.
    m.lathe(F.BRASS,s*1.0,2.88,.085,[[0,-.022],[.02,-.014],[.026,0],[.02,.014],[0,.022]],12,[0,0,TAU/4])
    m.bar(F.BRASS,.007,[[s*.86,2.88,.085],[s*.86,2.88,0]],8).put(s*.86,2.88,0,[TAU/4,0,0],()=>m.drum(F.BRASS,0,0,0,.022,.006,14))
  }
  m.bar(F.BRASS,.0115,[[-.985,2.88,.085],[.985,2.88,.085]],12)
}
// Slats on ladders of cord, 1.2 wide and 1.7 long, hung from y=0 downwards.
export function blind(m){
  const w=1.2,h=1.7,n=m.fine?42:21,step=(h-.09)/n
  m.board(F.TINT,0,-.021,.035,w,.042,.05,.004)
  for(let i=0;i<n;i++){
    const y=-.066-i*step,tilt=.42
    if(m.fine)m.put(0,y,.035,[tilt,0,0],()=>{
      const at=(z,k)=>[[-w/2+.004,k,z],[w/2-.004,k,z]]
      const rows=[[-.0125,0],[-.005,.0018],[.005,.0018],[.0125,0]]
      for(let k=1;k<4;k++){const [a,b]=at(...rows[k-1]),[c,d]=at(...rows[k]);m.card(F.TINT,c,d,b,a,true)}
    })
    else m.card(F.TINT,[-w/2,y-.02,.05],[w/2,y-.02,.05],[w/2,y+.02,.03],[-w/2,y+.02,.03],true)
  }
  m.board(F.TINT,0,-h+.012,.035,w,.018,.028,.004)
  if(!m.fine)return
  for(const x of [-.42,0,.42])for(const z of [.022,.048])m.box(F.WHITE,x,-h/2-.01,z,.0018,h-.05,.0008)
  for(const x of [-.555,-.543])m.bar(F.WHITE,.0011,[[x,-.04,.064],[x,-1.05,.064]],4)
  m.lathe(F.WHITE,-.549,-1.085,.064,[[.003,.036],[.007,.004],[.005,0],[0,0]],8).bar(F.CLEAR,.004,[[.55,-.045,.066],[.552,-.95,.068]],6)
}
// Tile by tile of a hung ceiling there is an outlet for the air, and near it a
// sprinkler and a smoke detector. y=0 is the ceiling.
export function airOutlet(m){
  const ringAt=(a,za,b,zb,f)=>{
    const p=(r,z)=>[[-r,z,-r],[r,z,-r],[r,z,r],[-r,z,r]],A=p(a,za),B=p(b,zb)
    for(let i=0;i<4;i++){const j=(i+1)%4;m.card(f,A[i],A[j],B[j],B[i],true)}
  }
  ringAt(.297,-.001,.27,-.007,F.WHITE)
  if(!m.fine){m.card(F.GREY,[-.27,-.007,-.27],[.27,-.007,-.27],[.27,-.007,.27],[-.27,-.007,.27]);return}
  ringAt(.27,-.007,.262,.012,F.WHITE)
  m.card(F.GAP,[-.262,.03,-.262],[.262,.03,-.262],[.262,.03,.262],[-.262,.03,.262])
  for(const r of [.225,.165,.105])ringAt(r+.026,-.0085,r,.022,F.WHITE)
  m.board(F.WHITE,0,-.004,0,.12,.006,.12,.002)
}
export function sprinkler(m){
  m.lathe(F.WHITE,0,0,0,[[.036,0],[.034,-.004],[.02,-.0065],[.012,-.0065]].reverse(),18)
  m.lathe(F.BRASS,0,0,0,[[0,-.03],[.008,-.026],[.0095,-.006]],10)
  for(const s of [-1,1])m.bar(F.BRASS,.0022,[[s*.008,-.026,0],[s*.0125,-.038,0],[s*.003,-.053,0]],5)
  m.bar(F.RED_LENS,.0022,[[0,-.028,0],[0,-.05,0]],6)
  m.lathe(F.BRASS,0,-.056,0,[[0,0],[.017,.001],[.017,.0022],[0,.003]],14)
}
export function smokeDetector(m){
  m.lathe(F.WHITE,0,0,0,[[0,-.044],[.022,-.043],[.03,-.038],[.032,-.03],[.032,-.03],[.046,-.026],[.05,-.018],[.052,0]],m.n(26,12))
  if(!m.fine)return
  for(let i=0;i<12;i++){const a=i/12*TAU;m.put(Math.sin(a)*.0326,-.034,Math.cos(a)*.0326,a,()=>m.box(F.GAP,0,0,0,.009,.006,.0012))}
  m.ball(F.RED_LENS,.041,-.0275,0,.0024,6)
}
