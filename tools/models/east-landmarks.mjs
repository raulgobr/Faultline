// The landmarks of the old quarter. Pieces of a wall have its face at z=0.
import {F,TAU,arc,ball,bar,blade,box,build,circle,crisp,gem,iron,mix,mould,pipe,plate,rect,rod,spiral,turned,two} from './east-core.mjs'

// ---- clock tower
const NUMERALS=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
// One numeral in strokes, upright in its own frame, h high.
function numeral(b,text,at,h){
  const wide={I:.42,V:.86,X:.86},total=[...text].reduce((t,c)=>t+wide[c]*h,0),t=h*.13
  let x=-total/2
  for(const c of text){
    const w=wide[c]*h,m=x+w/2
    x+=w
    const lines=c==='I'?[[[m,-h/2],[m,h/2]]]:c==='V'?[[[m-w*.36,h/2],[m,-h/2]],[[m+w*.36,h/2],[m,-h/2]]]:[[[m-w*.36,h/2],[m+w*.36,-h/2]],[[m+w*.36,h/2],[m-w*.36,-h/2]]]
    for(const [i,line] of lines.entries())b.put(build(e=>e.add(F.BLACK,iron(line,t*(i?.7:1.15),0,.03))),at)
    if(c==='I')b.put(build(e=>e.add(F.BLACK,box(m,h/2,.014,h*.3,h*.07,.03,{skip:'b'}),box(m,-h/2,.014,h*.3,h*.07,.03,{skip:'b'}))),at)
  }
}
const hand=(b,turn,long,wide,z)=>b.put(build(e=>{
  e.add(F.BLACK,plate([[-wide*.35,-long*.24],[wide*.35,-long*.24],[wide*.5,0],[wide*.32,long*.5],[wide*.9,long*.66],[0,long],[-wide*.9,long*.66],[-wide*.32,long*.5],[-wide*.5,0]],0,.03),plate(circle(0,-long*.25,wide*.85,12),0,.03))
}),{z,roll:turn})
// The dial itself burns behind it. Radius 1.55, ten past ten.
export const clockFace=fine=>build(b=>{
  const R=1.55,n=fine?48:16
  b.add(F.PATINA,mould(circle(0,0,R,n),fine?[[.3,0],[.3,.1],[.24,.15],[.16,.16],[.12,.2],[.04,.2],[0,.14],[0,.05]].reverse():[[.28,0],[.2,.16],[0,.1]].reverse(),{closed:true}))
  if(!fine){
    for(let i=0;i<12;i++){const a=i/12*TAU;b.add(F.BLACK,bar([Math.sin(a)*1.12,Math.cos(a)*1.12,.1],[Math.sin(a)*1.4,Math.cos(a)*1.4,.1],i%3?.05:.1,.02,{up:[0,0,1]}))}
    hand(b,.95,.86,.1,.12);hand(b,-1.05,1.25,.07,.14)
    return
  }
  b.add(F.BLACK,mould(circle(0,0,1.5,48),[[0,.075],[0,.095],[.03,.095],[.03,.075]].reverse(),{closed:true}),mould(circle(0,0,1.36,48),[[0,.075],[0,.09],[.018,.09],[.018,.075]].reverse(),{closed:true}),mould(circle(0,0,.86,40),[[0,.075],[0,.09],[.02,.09],[.02,.075]].reverse(),{closed:true}))
  for(let i=0;i<60;i++){
    const a=i/60*TAU
    b.add(F.BLACK,bar([Math.sin(a)*1.38,Math.cos(a)*1.38,.085],[Math.sin(a)*1.5,Math.cos(a)*1.5,.085],i%5?.022:.06,.016,{up:[0,0,1]}))
  }
  NUMERALS.forEach((text,i)=>{const a=i/12*TAU;numeral(b,text,{x:Math.sin(a)*1.115,y:Math.cos(a)*1.115,z:.075,roll:-a},.36)})
  // A sun of thin rays in the middle.
  for(let i=0;i<24;i++){const a=i/24*TAU;b.add(i%2?F.BRASS:F.BLACK,plate([[Math.sin(a-.05)*.3,Math.cos(a-.05)*.3],[Math.sin(a)*(i%2?.62:.8),Math.cos(a)*(i%2?.62:.8)],[Math.sin(a+.05)*.3,Math.cos(a+.05)*.3]],.076,.088))}
  hand(b,.95,.86,.1,.12);hand(b,-1.05,1.3,.072,.16)
  b.add(F.BRASS,ball(0,0,.2,.1,14,8,.6))
  // Rivets round the bezel, and stones about it at the four quarters.
  for(let i=0;i<24;i++){const a=(i+.5)/24*TAU;b.add(F.PATINA,gem(Math.sin(a)*1.79,Math.cos(a)*1.79,.12,.03))}
  for(let i=0;i<4;i++){const a=i/4*TAU;b.put(build(e=>e.add(F.STONE,plate([[-.17,1.8],[.17,1.8],[.24,2.12],[-.24,2.12]],0,.24),plate([[-.09,1.86],[.09,1.86],[.14,2.06],[-.14,2.06]],.24,.27))),{roll:-a})}
})
// An archway with two leaves of planks, 2.1 wide to its spring at 2.9.
const leafPlanks=(b,half,top,z)=>{
  for(const s of two)for(let i=0;i<6;i++){
    const w=half/6,x=s*(i+.5)*w,h=top(Math.abs(x))
    b.add(F.WOOD,box(x,h/2,z,w-.012,h,.07,{bevel:.007}))
  }
}
const strap=(b,s,x0,x1,y,z)=>{
  b.add(F.BLACK,bar([s*x0,y,z],[s*x1,y,z],.075,.018,{up:[0,1,0]}))
  for(const e of two)b.add(F.BLACK,iron(spiral(s*x1,y+e*.1,.1,.03,e>0?-Math.PI/2:Math.PI/2,(e>0?-Math.PI/2:Math.PI/2)-s*e*TAU*.8,10),.026,z-.009,z+.009))
  for(let i=0;i<4;i++)b.add(F.BLACK,gem(s*mix(x0,x1,(i+.5)/4),y,z+.012,.02))
}
export const archDoor=fine=>build(b=>{
  const half=1.05,spring=2.75,top=x=>spring+Math.sqrt(Math.max(0,half*half-x*x))
  const line=[[half,0],[half,spring*.5],...arc(0,spring,half,0,Math.PI,fine?18:8),[-half,spring*.5],[-half,0]]
  if(!fine){
    b.add(F.STONE,mould(line,[[0,0],[0,.14],[.36,.1],[.36,0]]));b.add(F.WOOD,plate(line,0,.05))
    return
  }
  b.add(F.STONE,mould(line,[[0,.0],[0,.1],[.04,.15],[.1,.15],[.13,.11],[.17,.11],[.2,.19],[.3,.2],[.36,.14],[.36,0]]))
  // The stones of the arch show their joints.
  for(let i=0;i<=13;i++){const a=i/13*Math.PI;b.add(F.GAP,bar([Math.cos(a)*1.23,spring+Math.sin(a)*1.23,.203],[Math.cos(a)*1.4,spring+Math.sin(a)*1.4,.17],.012,.012,{up:[0,0,1]}))}
  for(const s of two)for(let k=1;k<7;k++)b.add(F.GAP,box(s*1.29,k*.42,.204,.18,.012,.002,{skip:'btulr'}))
  b.add(F.STONE,plate([[-.15,3.72],[.15,3.72],[.22,4.3],[-.22,4.3]],0,.3),plate([[-.08,3.8],[.08,3.8],[.13,4.2],[-.13,4.2]],.3,.33))
  for(const s of two)b.add(F.STONE,box(s*1.24,.24,.12,.46,.48,.28,{bevel:.02}),box(s*1.24,spring,.12,.46,.12,.26,{bevel:.02}))
  leafPlanks(b,half,top,.035)
  for(const s of two)for(const y of [.55,1.5,2.45])strap(b,s,1.0,.32,y,.085)
  b.add(F.BLACK,box(0,1.6,.078,.05,3.4,.02,{bevel:.006}))
  for(const s of two)b.add(F.DARK_STEEL,pipe(circle(s*.24,1.24,.09,14).map(([x,y])=>[x,y,.1]),.014,6,{closed:true}),ball(s*.24,1.34,.09,.035,8,5),box(s*.13,1.05,.076,.07,.2,.012,{bevel:.003}))
  b.add(F.STONE,box(0,.1,.55,3.1,.2,1.1,{bevel:.025}),box(0,.28,.34,2.7,.16,.68,{bevel:.025}))
})
// A slit window with a stone frame, .44 by 1.8 m.
export const slit=fine=>build(b=>{
  const line=[[.22,-.9],[.22,.7],...arc(0,.7,.22,0,Math.PI,fine?10:4),[-.22,.7],[-.22,-.9]]
  b.add(F.WINDOW,plate(line,-.01,.02,{rim:false}))
  b.add(F.STONE,mould(line,fine?[[0,.02],[.05,.1],[.12,.1],[.15,.14],[.2,.14],[.2,0]]:[[0,.02],[.05,.12],[.2,.12],[.2,0]],{closed:true}))
  if(!fine)return
  b.add(F.STONE,box(0,-1.06,.1,.86,.12,.22,{bevel:.02}),box(0,1.24,.12,.16,.26,.16,{bevel:.02}))
  for(let k=0;k<5;k++)b.add(F.BLACK,box(0,-.7+k*.35,.035,.42,.014,.014))
  b.add(F.BLACK,box(0,-.02,.035,.016,1.76,.016))
})
// ---- church
const pointed=(w,y0,y1,n)=>{                 // an opening with a pointed head
  const r=w*1.05,a0=Math.acos((r-w/2)/r),right=[]
  for(let i=0;i<=n;i++){const a=a0*i/n;right.push([w/2-r+r*Math.cos(a),y1+r*Math.sin(a)])}
  return [[w/2,y0],...right,...right.slice(0,-1).reverse().map(([x,y])=>[-x,y]),[-w/2,y0]]
}
// Two lights and a quatrefoil under a pointed arch; h without the head.
export const lancet=fine=>build(b=>{
  const w=1.2,h=3,line=pointed(w,-h/2,h/2-.3,fine?7:3)
  b.add(F.WINDOW,plate(line,-.02,.015,{rim:false}))
  b.add(F.STONE,mould(line,fine?[[0,.015],[.03,.07],[.1,.08],[.13,.13],[.22,.14],[.26,.09],[.26,0]]:[[0,.015],[.06,.12],[.26,.1],[.26,0]],{closed:true}))
  if(!fine){b.add(F.STONE,box(0,-.2,.05,.09,h-.5,.06));return}
  b.add(F.STONE,box(0,-h/2-.12,.12,1.8,.16,.3,{bevel:.02}),box(0,-.36,.05,.09,h-.6,.08,{skip:'b'}))
  for(const s of two)b.add(F.STONE,iron(pointed(.52,-.4,.62,5).slice(1,-1).map(([x,y])=>[x+s*.3,y]),.07,.015,.09))
  b.add(F.STONE,iron([...circle(0,1.42,.2,12),[.2,1.42]],.055,.015,.09))
  for(let k=0;k<4;k++)b.add(F.STONE,gem(Math.cos(k*TAU/4+TAU/8)*.15,1.42+Math.sin(k*TAU/4+TAU/8)*.15,.05,.045))
  for(let k=0;k<7;k++)b.add(F.BLACK,box(0,-h/2+.25+k*.34,.02,w-.05,.012,.012))
  for(const s of two)for(const e of [.15,.45])b.add(F.BLACK,box(s*e,-.4,.02,.01,h-.7,.012))
})
// Bars of stone before the round window of the front, radius .78.
export const rose=fine=>build(b=>{
  const n=fine?32:12
  b.add(F.STONE,mould(circle(0,0,.76,n),fine?[[0,.03],[.03,.1],[.08,.1],[.11,.16],[.2,.17],[.26,.1],[.26,0]]:[[0,.03],[.06,.14],[.26,.1],[.26,0]],{closed:true}))
  for(let k=0;k<8;k++){const a=k/8*TAU;b.add(F.STONE,bar([Math.cos(a)*.15,Math.sin(a)*.15,.06],[Math.cos(a)*.76,Math.sin(a)*.76,.06],.05,.07,{up:[0,0,1]}))}
  if(!fine)return
  b.add(F.STONE,mould(circle(0,0,.12,14),[[0,.03],[0,.1],[.07,.1],[.07,.03]],{closed:true}))
  for(let k=0;k<8;k++){const a=(k+.5)/8*TAU,x=Math.cos(a)*.54,y=Math.sin(a)*.54;b.add(F.STONE,iron([...circle(x,y,.17,10),[x+.17,y]],.04,.03,.09))}
})
// Boards that let the sound out, 2.3 by 3.2 m.
export const louvres=fine=>build(b=>{
  const n=fine?11:5
  for(let i=0;i<n;i++)b.add(F.WOOD,box(0,0,0,2.3,.045,fine?.42:.6,{bevel:fine?.006:0}).turned(0,.62).moved(0,-1.45+(i+.5)*2.9/n,.1))
  if(!fine)return
  for(const s of two)b.add(F.STONE,box(s*1.12,0,.12,.14,3.1,.34,{bevel:.014}))
  b.add(F.STONE,box(0,-1.55,.16,2.6,.14,.46,{bevel:.02}))
})
export const bell=fine=>build(b=>{
  const n=fine?28:10,wall=[[.0,1.0],[.24,.98],[.36,.86],[.44,.5],[.54,.1],[.72,-.28],[.85,-.45],[.83,-.52],[.76,-.5]]
  b.add(F.BRASS,turned(fine?crisp(wall):wall,n),turned([[.76,-.5],[.5,-.02],[.36,.4],[.3,.8],[0,.86]],n))
  if(!fine)return
  for(const [y,r] of [[-.3,.735],[-.24,.705],[.42,.465],[.48,.45],[.8,.4]])b.add(F.BRASS,turned([[r-.01,y-.02],[r+.014,y],[r-.02,y+.02]],n))
  b.add(F.DARK_STEEL,rod([0,.84,0],[0,-.5,0],.03,8),ball(0,-.56,0,.12,12,8))
  b.add(F.WOOD,box(0,1.17,0,1.9,.26,.26,{bevel:.02}))
  b.add(F.DARK_STEEL,rod([-1.1,1.17,0],[1.1,1.17,0],.05,8,true))
  for(const x of [-.2,.2])b.add(F.DARK_STEEL,box(x,1.12,0,.07,.34,.3,{bevel:.008}))
  b.put(build(c=>{c.add(F.WOOD,mould(circle(0,0,.66,20),[[-.03,-.05],[-.03,.05],[.05,.05],[.05,-.05]],{closed:true}));for(let k=0;k<3;k++)c.add(F.WOOD,bar([Math.cos(k*TAU/6)*.64,Math.sin(k*TAU/6)*.64,0],[-Math.cos(k*TAU/6)*.64,-Math.sin(k*TAU/6)*.64,0],.06,.05))}),{x:.98,y:1.17,yaw:Math.PI/2})
})
// A cock that turns with the wind, over the points of the compass.
export const vane=fine=>build(b=>{
  b.add(F.BLACK,rod([0,-.9,0],[0,1.1,0],.04,fine?8:5),ball(0,-.55,0,.3,fine?16:8,fine?10:5))
  b.add(F.BRASS,plate([[-.62,1.35],[-.5,1.7],[-.36,1.78],[-.3,1.62],[-.16,1.42],[.08,1.36],[.22,1.52],[.24,1.74],[.3,1.9],[.36,1.84],[.42,1.9],[.46,1.8],[.44,1.74],[.56,1.68],[.45,1.64],[.42,1.44],[.3,1.16],[.08,1.02],[-.1,1.02],[-.34,1.14],[-.46,1.24]],-.02,.02,{back:true}))
  if(!fine)return
  b.add(F.BLACK,rod([.02,.95,0],[.02,1.05,0],.03,8),rod([-.62,.35,0],[.62,.35,0],.02,6),rod([0,.35,-.62],[0,.35,.62],.02,6))
  for(let k=0;k<4;k++){const a=k*TAU/4;b.add(F.BRASS,ball(Math.cos(a)*.64,.35,Math.sin(a)*.64,.05,8,5));b.put(build(c=>c.add(F.BLACK,iron(spiral(.3,.22,.12,.02,Math.PI/2,Math.PI/2-TAU*1.2,18),.018,-.008,.008))),{yaw:a})}
  b.add(F.BLACK,gem(.38,1.78,.024,.018),gem(.38,1.78,-.024,.018))
})

// ---- covered market
export const marketPost=fine=>build(b=>{
  const G=F.OWN,n=fine?16:8
  if(!fine){b.add(G,turned([[.3,0],[.3,.8],[.15,.86],[.13,4.6],[.3,4.86],[.31,5.1]],n));return}
  b.add(F.STONE,box(0,.1,0,.8,.2,.8,{bevel:.025}))
  b.add(G,turned(crisp([[.32,.2],[.32,.32],[.27,.36],[.24,.74],[.29,.8],[.29,.88],[.18,.94],[.15,1.02]]),20),turned(crisp([[.128,4.2],[.17,4.24],[.17,4.3],[.13,4.36],[.16,4.5],[.27,4.74],[.31,4.78],[.31,4.86]]),20),box(0,4.94,0,.66,.16,.66,{bevel:.02}))
  // Eight flutes from the plinth to the capital.
  for(let k=0;k<16;k++){const a=k/16*TAU;b.add(G,rod([Math.sin(a)*.135,1.0,Math.cos(a)*.135],[Math.sin(a)*.118,4.24,Math.cos(a)*.118],.024,4))}
  for(let k=0;k<8;k++){const a=k/8*TAU;b.add(G,blade(Math.sin(a)*.14,4.44,Math.cos(a)*.14,.34,.16,Math.PI/2-a,.95))}
  for(const e of two)for(const s of two)b.add(F.DARK_STEEL,turned([[.035,.2],[.035,.24],[0,.25]],6).moved(e*.32,0,s*.32))
})
// A bracket of scrolls from the post to the beam, inwards along -x.
export const marketBracket=fine=>build(b=>{
  const G=F.OWN
  if(!fine){b.add(G,bar([0,3.6,0],[-1.5,5.05,0],.1,.1));return}
  b.add(G,iron(arc(-1.55,3.55,1.5,0,Math.PI/2,16),.075,-.04,.04),iron(spiral(-.42,4.62,.36,.06,-.2,-.2+TAU*1.25,30),.045,-.025,.025),iron(spiral(-1.02,4.78,.2,.04,Math.PI,Math.PI-TAU*1.1,20),.036,-.022,.022))
  for(let i=1;i<8;i++){const a=i/8*Math.PI/2;b.add(G,ball(-1.55+Math.cos(a)*1.5,3.55+Math.sin(a)*1.5,.0,.055,6,4))}
})
// One pitch of a bay: glass between bars, purlins and a rafter with ties. The
// frame is that of the slope, x up it, y off it; 5.4 m wide along z.
export const marketRoof=fine=>build(b=>{
  const L=7.4,B=5.36,n=fine?12:4
  b.add(F.OWN,box(-L*.42,0,0,L*.16,.05,B),box(L*.44,0,0,L*.12,.05,B))
  b.add(F.WINDOW,box(.02*L,.0,0,L*.72,.02,B,{skip:'lrfb'}))
  for(let i=0;i<=n;i++)b.add(F.OWN,box(.02*L,.03,(i/n-.5)*(B-.06),L*.74,.07,.045))
  for(const x of fine?[-.34,-.16,.02,.2,.38]:[-.34,.38])b.add(F.OWN,box(x*L,-.09,0,.1,.16,B,{bevel:fine?.01:0}))
  if(!fine)return
  for(let i=0;i<9;i++)for(const x of [-.42,.44])b.add(F.OWN,box(x*L,.04,(i-4)*.6,L*.14,.05,.04))
  for(const x of [-.1,.14])b.add(F.OWN,box(x*L,.045,0,.03,.03,B))
})
export const marketTruss=fine=>build(b=>{
  const W=6.4,R=2.6,G=F.OWN
  b.add(G,bar([-W,.06,0],[0,R+.06,0],.2,.14),bar([-W,-.2,0],[0,-.2,0],.1,.1))
  if(!fine)return
  for(let i=1;i<5;i++){const x=-W+W*i/5,y=R*i/5;b.add(G,rod([x,-.2,0],[x,y,0],.035,6),bar([x,-.2,0],[x+W/5,y+R/5,0],.06,.05),ball(x,-.2,0,.08,8,5))}
  b.add(G,mould(arc(-W/2,.55,.5,0,TAU,20).slice(0,20),[[0,-.03],[0,.03],[.05,.03],[.05,-.03]],{closed:true}))
  for(let i=0;i<20;i++)b.add(G,plate([[-W+W*i/20,-.42],[-W+W*(i+1)/20,-.42],[-W+W*(i+.72)/20,-.62],[-W+W*(i+.5)/20,-.7],[-W+W*(i+.28)/20,-.62]],-.012,.012,{back:true}))
  b.add(G,box(-W/2,-.38,0,W,.09,.04))
})

// ---- fountain: a fish that stands on its chin and spouts, of a kind that swims
// nowhere: with a moustache and a fin like a sail.
export const spoutFish=fine=>build(b=>{
  const O=F.OWN,n=fine?16:7,spine=[[0,.2,.62],[0,.34,.5],[0,.44,.3],[0,.5,.06],[0,.62,-.16],[0,.86,-.26],[0,1.12,-.2],[0,1.3,-.04]]
  const r=[.1,.2,.26,.27,.23,.16,.09,.05],k=fine?21:7,at=t=>{const i=Math.min(6,Math.floor(t*7)),f=t*7-i;return spine[i].map((v,c)=>mix(v,spine[i+1][c],f))}
  b.add(O,pipe(Array.from({length:k+1},(_,i)=>at(i/k)),t=>{const i=Math.min(6,Math.floor(t*7)),f=t*7-i;return mix(r[i],r[i+1],f)},n,{caps:true}))
  for(const s of two)b.add(O,plate([[0,0],[.18,.1],[.34,.36],[.2,.32],[.1,.3],[0,.1]],-.015,.015,{back:true}).turned(s>0?-.5:Math.PI+.5,0).moved(s*.02,1.24,-.04))
  if(!fine)return
  // Mouth, eyes, moustache, scales on the back, the sail and two fins.
  b.add(O,pipe(circle(0,0,.09,12).map(([x,y])=>[x,.2+y,.7]),.035,7,{closed:true}))
  for(const s of two){
    b.add(O,ball(s*.17,.46,.5,.06,10,7),ball(s*.2,.475,.525,.028,8,5),pipe([[s*.08,.24,.68],[s*.22,.2,.7],[s*.34,.26,.62],[s*.4,.36,.56]],t=>.026*(1.1-t),6))
    b.add(O,plate([[0,0],[.3,-.12],[.42,-.02],[.4,.12],[.24,.16],[0,.12]],-.012,.012,{back:true}).turned(s>0?.5:Math.PI-.5,0).moved(s*.2,.38,.14))
  }
  for(let row=0;row<9;row++)for(let i=-2;i<3;i++){
    const t=.24+row*.07,[,y,z]=at(t),q=at(Math.min(1,t+.05)),ang=Math.atan2(q[1]-y,-(q[2]-z)),rr=.27-Math.abs(t-.42)*.38,a=(i+(row%2)*.5)*.5
    b.add(O,gem(Math.sin(a)*rr,y+Math.cos(a)*rr*Math.cos(ang),z+Math.cos(a)*rr*Math.sin(ang),.06,.035))
  }
  b.add(O,plate([[-.36,.62],[-.2,.98],[-.02,.86],[.1,.96],[.2,.76],[.3,.78],[.34,.6],[.0,.5]],-.014,.014,{back:true}).turned(Math.PI/2,0).moved(0,.04,.02))
})
export const basin=fine=>build(b=>{
  const S=F.OWN,n=fine?48:18
  b.add(S,turned(fine?crisp([[3.75,0],[3.75,.14],[3.62,.2],[3.6,.66],[3.72,.74],[3.86,.78],[3.92,.86],[3.9,.95],[3.6,.98],[3.42,.95],[3.4,.6]]):[[3.72,0],[3.62,.7],[3.9,.8],[3.9,.96],[3.42,.96],[3.4,.6]],n))
  if(!fine)return
  for(let i=0;i<16;i++)b.put(build(c=>{c.add(S,mould(rect(0,.43,1.02,.34),[[0,3.6],[0,3.655],[-.05,3.655],[-.05,3.6]].map(([o,z])=>[o,z]),{closed:true}));c.add(S,ball(0,.43,3.61,.1,10,6,1),box(.72,.43,3.62,.14,.52,.14,{bevel:.02}))}),{yaw:i/16*TAU})
})
export const bowl=fine=>build(b=>{
  const S=F.OWN,n=fine?36:12
  b.add(S,turned(fine?crisp([[.72,.86],[.72,1.0],[.5,1.06],[.36,1.2],[.32,1.5],[.4,1.62],[.34,1.7],[.38,2.0],[.6,2.2],[1.1,2.4],[1.26,2.5],[1.3,2.62],[1.24,2.68],[1.14,2.64],[1.0,2.52]]):[[.7,.86],[.34,1.2],[.36,2],[1.26,2.5],[1.28,2.66],[1.1,2.6],[1,2.5]],n))
  if(!fine)return
  for(let i=0;i<20;i++){const a=i/20*TAU;b.add(S,gem(Math.sin(a)*.98,2.33,Math.cos(a)*.98,.1,.12))}
  for(let i=0;i<8;i++){const a=i/8*TAU;b.add(S,blade(Math.sin(a)*.34,1.98,Math.cos(a)*.34,.34,.2,Math.PI/2-a,.9))}
})
// A lantern of stone and copper on top, with a finial like a pine cone.
export const fountainCrown=fine=>build(b=>{
  const S=F.OWN,n=fine?20:8
  b.add(S,turned(fine?crisp([[.3,2.6],[.2,2.72],[.16,3.1],[.24,3.2],[.2,3.3],[.3,3.42],[.55,3.52],[.58,3.6],[.5,3.64],[.2,3.6]]):[[.28,2.6],[.16,3.1],[.55,3.5],[.55,3.62],[.2,3.62]],n))
  b.add(F.PATINA,turned([[.2,3.62],[.12,3.7],[.26,3.86],[.24,4.05],[.12,4.24],[0,4.34]],n))
  if(!fine)return
  for(let r=0;r<5;r++)for(let i=0;i<9;i++){const a=(i+(r%2)*.5)/9*TAU,y=3.8+r*.09,q=[.25,.275,.25,.2,.14][r];b.add(F.PATINA,gem(Math.sin(a)*q,y,Math.cos(a)*q,.05,.05))}
  for(let i=0;i<4;i++){const a=i/4*TAU+.4;b.add(S,ball(Math.sin(a)*.52,3.56,Math.cos(a)*.52,.07,8,5))}
})
