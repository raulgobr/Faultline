// Balconies and what people keep on them and outside their windows: pots,
// boxes with flowers, chairs, washing on a line.
import {BAY_BOX,F,TAU,WALL,aim,face,lathe,model,plus,unit,vertex,Mesh} from './escapes-kit.mjs'
import * as kit from './kit.mjs'

// Leaves as bent cards around a mound, seen from both sides. `bloom` puts heads
// of five petals between them.
export function shrub(k,x,y,z,rx,ry,rz,{n=90,seed=1,size=.07,bloom=null,heads=0}={}){
  const leaves=new Mesh(),count=k.fine?n*2:n/4,big=k.fine?size:size*1.9
  const spot=(i,m)=>{
    const t=(i+.5)/m,a=i*2.39996+seed,h=1-1.35*t,flat=Math.sqrt(Math.max(0,1-h*h)),j=.72+.28*Math.abs(Math.sin(i*12.7+seed))
    return {p:[x+Math.cos(a)*flat*rx*j,y+h*ry*j,z+Math.sin(a)*flat*rz*j],out:unit(Math.cos(a)*flat+.2*Math.sin(i),h+.35,Math.sin(a)*flat+.2*Math.cos(i*3)),a}
  }
  for(let i=0;i<count;i++){
    const {p,out,a}=spot(i,count),w=big*(.5+.14*Math.sin(i*5)),side=[-Math.sin(a+i),.2*Math.cos(i),Math.cos(a+i)]
    const mid=plus(p,out,big*.55),tip=plus(plus(p,out,big),[0,-1,0],big*.22)
    for(const s of [1,-1]){
      const v=q=>vertex(q,unit(out[0]*.4,s,out[2]*.4))
      leaves.quad(v(p),v(plus(mid,side,w)),v(tip),v(plus(mid,side,-w)))
    }
  }
  k.put(F.LEAF,leaves)
  if(!bloom)return
  const petals=new Mesh()
  for(let i=0;i<heads;i++){
    const {p,out}=spot(i*1.7+.4,heads*1.5),c=plus(p,out,size*.9),r=size*(.34+.1*Math.sin(i*4))
    const u=unit(out[2]||.01,0,-out[0]),w=[u[1]*out[2]-u[2]*out[1],u[2]*out[0]-u[0]*out[2],u[0]*out[1]-u[1]*out[0]]
    for(let j=0;j<5;j++){
      const at=(b,q,lift)=>plus(plus(plus(c,u,Math.cos(b)*q),w,Math.sin(b)*q),out,lift),b=TAU*j/5+i
      const v=q=>vertex(q,out)
      petals.quad(v(c),v(at(b-.5,r,.01)),v(at(b,r*1.3,.004)),v(at(b+.5,r,.01)))
    }
    if(k.fine)k.put(F.YELLOW,face([0,1,2,3].map(j=>plus(plus(plus(c,u,Math.cos(TAU*j/4)*r*.25),w,Math.sin(TAU*j/4)*r*.25),out,.012)),out))
  }
  k.put(bloom,petals)
}
export function pot(k,x,y,z,r,options={}){
  k.lathe(options.clay??F.TERRACOTTA,x,y,z,[[0,0],[r*.62,0],[r*.92,r*1.45],[r,r*1.45],[r*1.02,r*1.75],[r*.88,r*1.75],[r*.84,r*1.6]],18)
  k.lathe(F.TERRACOTTA,x,y-.002,z,[[0,.004],[r*.85,.004],[r*.95,.026],[r*.9,.028],[r*.8,.012]],16)
  k.put(F.SOIL,face(Array.from({length:12},(_,i)=>[x+Math.cos(-TAU*i/12)*r*.86,y+r*1.62,z+Math.sin(-TAU*i/12)*r*.86]),[0,1,0]))
  shrub(k,x,y+r*2.4,z,r*1.5,r*(options.tall??1.4),r*1.5,{n:70,seed:x*9+z,size:r*.5,...options})
}
// A folding chair of slats on a bent frame, seat at .44, looking towards +x.
function chair(k,x,y,z,turn,colour=F.WOOD){
  const c=Math.cos(turn),s=Math.sin(turn),at=(a,b,d)=>[x+a*c-d*s,y+b,z+a*s+d*c]
  for(const e of [-.19,.19]){
    k.tube(F.DARK_STEEL,[at(.2,0,e),at(-.17,.46,e),at(-.27,.88,e)],.0105,{n:7,turn:.1})
    k.tube(F.DARK_STEEL,[at(-.22,0,e*.86),at(.17,.45,e*.86)],.0105,{n:7})
  }
  for(let i=0;i<6;i++)k.beam(colour,at(-.15+i*.065,.455,-.2),at(-.15+i*.065,.455,.2),.05,.014,[0,1,0])
  for(let i=0;i<3;i++)k.beam(colour,at(-.215-i*.024,.62+i*.09,-.2),at(-.215-i*.024,.62+i*.09,.2),.012,.055,[c,0,s])
  k.rod(F.DARK_STEEL,at(-.2,.03,-.17),at(-.2,.03,.17),.008,6)
}
// Cloth on a line: shirts, towels, a pair of trousers, all a little in the wind.
function garment(k,finish,kind,x,y,z,w,h,seed){
  const m=new Mesh(),cols=8,rows=8,wave=(u,v)=>(.02+.05*v)*Math.sin(u*7+seed*2+v*2)+.05*v*Math.sin(seed)
  const wide=(v)=>kind==='shirt'?(v<.3?1:.72):kind==='trousers'?.62+.1*v:1
  const point=(u,v)=>[x+(u-.5)*w*wide(v),y-h*v-(kind==='shirt'&&v<.02?Math.abs(u-.5)<.16?.05:0:0)-.012*Math.sin(u*9),z+wave(u,v)]
  for(const s of [1,-1])for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    if(kind==='trousers'&&j>1&&(i===3||i===4))continue
    const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,b])=>{
      const u=a/cols,v=b/rows,d=(wave(u+.02,v)-wave(u-.02,v))/(.04*w)
      return vertex(plus(point(u,v),[0,0,s],.003),unit(-d*s,.1*s,s),u,v)
    })
    m.quad(...q)
  }
  k.put(finish,m)
  for(const u of kind==='trousers'?[.2,.8]:[.08,.92])k.box(F.WOOD,x+(u-.5)*w,y+.012,z,.014,.07,.02,.003)
}
// The line hangs outside the rail, clear of the flights.
function washing(k){
  const y=.66,z=1.93
  k.tube(F.WHITE,Array.from({length:13},(_,i)=>[-2.2+4.4*i/12,y-.09*(1-((i-6)/6)**2),z]),.004,{n:5})
  for(const s of [-1,1]){
    k.tube(F.TINT,[[s*2.2,-.9,1.77],[s*2.2,y-.08,1.77],[s*2.2,y+.02,z+.03]],.013,{n:7,turn:.06})
    k.ring(F.STEEL,[s*2.2,y,z],[1,0,0],.03,.006,10,4)
    for(const v of [-.84,-.36])k.box(F.STEEL,s*2.2,v,1.765,.05,.03,.04,.004)
  }
  const list=[['towel',F.WHITE,.52,.8],['shirt',F.BLUE,.62,.72],['shirt',F.CREAM,.58,.68],['trousers',F.CLOTH,.42,.98],['towel',F.RED,.42,.62],['shirt',F.WHITE,.6,.7]]
  let x=-1.98
  list.forEach(([kind,finish,w,h],i)=>{garment(k,finish,kind,x+w/2,y-.07-.02*Math.sin(i),z,w,h,i*1.7+.4);x+=w+.09})
}
// Life on a landing, in the corner that hatch and flight leave free: pots along
// the rail, a crate, a chair, a watering can.
function clutter(k){
  const y=-1.305
  pot(k,2,y,1.52,.15,{bloom:F.RED,heads:22,n:110})
  pot(k,1.63,y,1.57,.115,{tall:2.1})
  pot(k,1.3,y,1.57,.12,{clay:F.CERAMIC,bloom:F.WHITE,heads:14})
  pot(k,2.02,y,.62,.13,{tall:2.4,n:120})
  chair(k,.86,y,.92,.4,F.GREEN)
  k.box(F.BLUE,1.98,y+.14,1.06,.34,.27,.34,.012)
  for(let i=0;i<5;i++)k.crate(F.GAP,1.98,y+.06+i*.045,1.232,.28,.014,.002,'k')
  pot(k,1.98,y+.275,1.06,.1,{bloom:F.ORANGE,heads:16})
  const c=.92,d=1.54
  k.lathe(F.GALVANISED,c,y,d,[[0,0],[.1,0],[.095,.19],[.05,.2],[0,.2]],16)
  k.tube(F.GALVANISED,[[c-.08,y+.05,d],[c-.18,y+.12,d],[c-.28,y+.27,d]],.012,{n:7,turn:.05})
  k.lathe(F.GALVANISED,c-.29,y+.27,d,[[.012,0],[.04,.03],[0,.034]],10)
  k.tube(F.GALVANISED,[[c+.08,y+.05,d],[c+.18,y+.12,d],[c+.08,y+.24,d],[c-.02,y+.21,d]],.008,{n:6,turn:.06})
}
// A box of geraniums on two brackets under one window, centred on it.
function flowers(k){
  const y=-1.26,z=WALL+.245
  k.put(F.WOOD_TINT,...[[0,-.09,.115,1.24,.2,.018],[0,-.09,-.115,1.24,.2,.018]].map(([x,b,c,w,h,d])=>kit.box(w,h,d,[x,y+b,z+.13+c],.004)))
  for(const s of [-1,1])k.box(F.WOOD_TINT,s*.62,y-.09,z+.13,.02,.2,.25,.004)
  for(const b of [-.155,-.03])k.box(F.WOOD_TINT,0,y+b,z+.262,1.28,.03,.014,.004)
  k.crate(F.SOIL,0,y-.02,z+.13,1.2,.01,.21)
  for(const s of [-1,1]){
    k.crate(F.TINT,s*.42,y-.2,z+.08,.03,.008,.4)
    k.tube(F.TINT,[[s*.42,y-.2,z+.27],[s*.42,y-.24,z+.14],[s*.42,y-.46,z-.16],[s*.42,y-.5,z-.235]],.009,{n:7,turn:.12})
    k.box(F.TINT,s*.42,y-.34,z-.235,.035,.36,.01,.003)
  }
  for(let i=0;i<4;i++)shrub(k,-.45+i*.3,y+.05,z+.13,.22,.17,.15,{n:80,seed:i*3+1,size:.075,bloom:[F.RED,F.WHITE,F.RED,F.ORANGE][i],heads:18})
  // Trailing stems over the edge.
  for(let i=0;i<9;i++)shrub(k,-.56+i*.14,y-.16-.05*Math.sin(i*2.3),z+.285,.06,.17,.035,{n:22,seed:i,size:.05,bloom:i%3?null:F.WHITE,heads:4})
}

const B=1.95,EDGE=1.42,FLOOR=-1.83
// A slab on two consoles, iron rails that belly out, a door with two leaves.
function balcony(k){
  const {fine}=k
  k.put(F.CONCRETE,kit.box(2*B+.16,.15,EDGE-WALL+.1,[0,FLOOR-.075,(EDGE+WALL)/2+.03],fine?.018:0))
  k.box(F.CONCRETE,0,FLOOR-.18,(EDGE+WALL)/2-.03,2*B,.06,EDGE-WALL-.08,.012)
  if(fine)k.crate(F.GAP,0,FLOOR-.151,EDGE+.04,2*B+.1,.004,.02)
  k.crate(F.STONE,0,FLOOR+.003,(EDGE+WALL)/2,2*B-.02,.006,EDGE-WALL-.06,'b')
  for(const x of [-1.35,1.35])for(let i=0;i<(fine?6:3);i++){
    const n=fine?6:3,t=i/n,d=(EDGE-WALL)*.8*(1-t*t*.86)
    k.box(F.CONCRETE,x,FLOOR-.21-.34*(t+.5/n),WALL+d/2,.2,.34/n+.002,d,fine?.008:0)
  }
  rails(k)
  door(k)
  if(!fine)return
  // Somebody lives here.
  k.lathe(F.WHITE,1.02,FLOOR+.7,.82,[[0,0],[.29,0],[.3,.012],[.29,.024],[0,.024]],26)
  k.rod(F.DARK_STEEL,[1.02,FLOOR,.82],[1.02,FLOOR+.7,.82],.02,9)
  k.lathe(F.DARK_STEEL,1.02,FLOOR,.82,[[.2,0],[.2,.012],[.05,.03],[.02,.06]],18)
  chair(k,1.5,FLOOR,.86,Math.PI)
  chair(k,.45,FLOOR,.8,-.2)
  k.lathe(F.CERAMIC,.95,FLOOR+.724,.76,[[0,.004],[.03,.004],[.038,.075],[.034,.075],[.028,.01]],12)
  k.lathe(F.GLOSS_BLACK,1.1,FLOOR+.724,.9,[[.03,0],[.035,.01],[.035,.16],[.013,.22],[.013,.27],[0,.27]],12)
  for(const [x,z,r,o] of [[-1.66,1.12,.17,{bloom:F.RED,heads:24,n:120}],[-1.7,.62,.15,{tall:2.6,n:130}],[-1.28,1.2,.12,{bloom:F.WHITE,heads:14}],[1.72,1.2,.12,{tall:1.9}]])pot(k,x,FLOOR+.006,z,r,o)
}
// Bars from the slab to the rail that curve outwards below the middle.
function rails(k){
  const {fine}=k,top=FLOOR+1.04,n=fine?33:13,m=fine?10:4
  const bar=(x,z,dx,dz)=>k.tube(F.TINT,fine?[[0,0],[.1,.05],[.3,.09],[.52,.06],[.72,.012],[.98,0]].map(([h,o])=>[x+dx*o,FLOOR+.03+h,z+dz*o]):[[x,FLOOR,z],[x+dx*.08,FLOOR+.3,z+dz*.08],[x,top,z]],fine?.0075:.012,{n:fine?6:4,caps:false})
  for(let i=0;i<=n;i++)bar(-B+2*B*i/n,EDGE,0,1)
  for(let i=1;i<m;i++)for(const s of [-1,1])bar(s*B,WALL+(EDGE-WALL)*i/m,s,0)
  for(const [y,r] of [[top,.024],[top-.13,.01],[FLOOR+.06,.012]])
    k.tube(F.TINT,[[-B,y,WALL],[-B,y,EDGE],[B,y,EDGE],[B,y,WALL]],r,{n:fine?9:5,turn:fine?.05:0})
  if(!fine)return
  for(let i=0;i<n;i++)k.ring(F.TINT,[-B+2*B*(i+.5)/n,top-.066,EDGE],[0,0,1],.045,.006,14,4)
  for(const s of [-1,1])k.put(F.TINT,aim(lathe([[0,-.008],[.05,-.008],[.05,.008],[0,.008]],12),[s*B,top,WALL],[s*B,top,WALL+.02]))
}
// It stands in a deep surround, in front of the sills that run along the wall.
function door(k){
  const w=1.04,h=2.68,z=.42,y=FLOOR+h/2,{fine}=k,mid=(WALL+z+.1)/2,deep=z+.1-WALL
  for(const s of [-1,1])k.box(F.STONE,s*(w/2+.06),y,mid,.12,h,deep,.012)
  k.box(F.STONE,0,FLOOR+h+.09,mid+.01,w+.32,.18,deep+.02,.014)
  k.box(F.STONE,0,FLOOR+h+.21,mid+.05,w+.44,.06,deep+.1,.016)
  k.crate(F.GAP,0,y,z-.02,w,h,.01,'k')
  for(const s of [-1,1]){
    k.box(F.WOOD_TINT,s*(w/2-.02),y,z+.03,.04,h,.08,.008)
    for(const e of [.04,w/2-.075])k.box(F.WOOD_TINT,s*e,y,z+.035,.07,h-.06,.045,.01)
    for(const [v,t] of [[.13,.24],[.95,.06],[1.72,.04],[h-.08,.11]])k.box(F.WOOD_TINT,s*.24,FLOOR+v,z+.033,.36,t,.04,.008)
    k.crate(F.WINDOW,s*.24,y+.06,z+.02,.38,h-.2,.006,'k')
    if(fine){
      k.rod(F.BRASS,[s*.04,FLOOR+1.05,z+.055],[s*.04,FLOOR+1.05,z+.1],.009,8)
      k.rod(F.BRASS,[s*.04,FLOOR+1.05,z+.096],[s*.14,FLOOR+1.05,z+.096],.009,8,true)
      k.box(F.BRASS,s*.04,FLOOR+1.02,z+.06,.03,.2,.006,.002)
    }
  }
  k.box(F.WOOD_TINT,0,FLOOR+h-.02,z+.03,w,.05,.08,.008)
  k.box(F.STONE,0,FLOOR+.02,z+.07,w+.1,.045,.2,.01)
  if(fine)k.add(kit.wallLamp({kind:'lantern',size:1.7,lit:true,finish:F.BLACK,at:[.86,FLOOR+2.2,WALL]}))
}
export function* green(){
  const slab=[[0,FLOOR-.075,.83],[4.06,.15,1.34]]
  yield model('escapeClutter',...BAY_BOX,clutter,{reach:.2})
  yield model('escapeWashing',...BAY_BOX,washing,{reach:.2})
  yield model('windowFlowers',[0,-1.35,.55],[1.28,.2,.27],flowers,{reach:.15})
  yield model('frontBalcony',...slab,balcony,{fine:false,reach:.4})
  yield model('frontBalcony+',...slab,balcony,{reach:.4})
}
