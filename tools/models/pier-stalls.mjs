import {F,TAU,at,ball,bear,block,boards,both,bulb,bulbs,bx,cloth,each,egg,framed,gather,kit,panel,pipe,rod,scribble,spin,nut,slab} from './pier-tools.mjs'

// A stall of the fair as one stands before it: painted boards, a panelled counter,
// striped cloth on a folding frame, a sign with bulbs, and what is sold in it. The
// measures are those of stall() in src/game/areas/pier-stalls.js; it faces +z.
const W=3.4,D=2.5,H=2.72,FRONT=D/2,BACK=-D/2
const striped=i=>Math.floor(i/4)%2?F.CREAM:F.WOOD_TINT

function shell(){
  const s=[]
  // Skids, floor boards and four posts.
  for(const z of [-.9,0,.9])s.push(...bx(F.WOOD,W-.1,.09,.12,0,.05,z))
  s.push(...each(12,i=>slab(F.WOOD,W-.12,.03,.18,0,.115,BACK+.18+i*.193)))
  for(const x of [-1,1])for(const z of [BACK+.05,FRONT-.09])s.push(...bx(F.WOOD_TINT,.1,H,.1,x*(W/2-.05),H/2,z,{bevel:.012}))
  // Back and sides, with a rail at top, middle and foot on the outside.
  const back=boards(W-.2,H-.12,{color:striped}),side=boards(D-.34,H-.12,{color:striped,nails:false})
  s.push(...at(back,0,.1,BACK+.05,{yaw:Math.PI}))
  for(const x of [-1,1])s.push(...at(side,x*(W/2-.05),.1,-.06,{yaw:x*Math.PI/2}))
  for(const y of [.19,H-.1])s.push(...bx(F.WOOD_TINT,W+.04,.13,.035,0,y,BACK-.005,{bevel:.008}),...both(bx(F.WOOD_TINT,.035,.13,D-.1,W/2-.005,y,0,{bevel:.008})))
  // The way in for whoever sells: a door in the left side with hinges and a knob.
  const door=[...bx(F.CREAM,.74,1.92,.03,0,.96,0),...bx(F.WOOD_TINT,.56,.62,.016,0,1.45,.02,{bevel:.006}),...bx(F.WOOD_TINT,.56,.78,.016,0,.58,.02,{bevel:.006}),
    ...framed(F.WOOD_TINT,.76,1.94,.06,-.01,.034).flatMap(p=>at([p],0,.96,0)),...ball(F.BRASS,.03,[.3,.98,.06]),...rod(F.BRASS,[.3,.98,.01],[.3,.98,.05],.012),
    ...panel(F.BRASS,.06,.16,.014,.018).flatMap(p=>at([p],.3,.96,0))]
  for(const y of [.3,1,1.7])door.push(...kit.hinge({kind:'door',h:.11,at:[-.385,y,.03],finish:F.BRASS}))
  s.push(...at(door,-(W/2+.0),.16,-.35,{yaw:-Math.PI/2}))
  // Meter box, conduit and a lead along the back, a vent and a spare bottle of gas.
  s.push(...at([...bx(F.GREY,.3,.4,.12,0,0,.06),...panel(F.DARK_STEEL,.24,.3,.12,.128),...nut({r:.012,at:[.1,0,.128]})],-1.25,.62,BACK-.02,{yaw:Math.PI}),
    ...pipe(F.GALVANISED,kit.bend([[1.25,.82,BACK-.06],[1.25,2.1,BACK-.06],[1.25,2.45,BACK-.06],[.6,2.45,BACK-.06]],.08),.014,6),
    ...pipe(F.RUBBER,kit.bend([[1.25,.42,BACK-.06],[1.25,.02,BACK-.1],[1.3,.015,BACK-.5],[1.62,.015,BACK-.62]],.12),.012,6),
    ...kit.louvre({w:.46,h:.3,blades:6,finish:F.GALVANISED,at:[1.1,2.18,BACK-.02],out:[0,0,-1]}))
  s.push(...gasBottle(1.02,0,BACK-.24))
  // The plate that the name on the back is written on.
  s.push(...at([...panel(F.WHITE,W*.7,.5,0,.022),...framed(F.BRASS,W*.7,.5,.035,0,.034),...[-1,1].flatMap(x=>[-1,1].flatMap(y=>nut({r:.01,at:[x*W*.335,y*.21,.022]})))],0,1.78,BACK-.028,{yaw:Math.PI}))
  return s
}
const gasBottle=(x,y,z)=>[...spin(F.GREY,[[0,.02],[.1,.02],[.115,.06],[.115,.46],[.09,.54],[.045,.57],[.045,.6],[0,.6]],14,[x,y,z]),
  ...spin(F.BRASS,[[.022,.58],[.022,.66],[0,.66]],8,[x,y,z]),...kit.valveWheel({r:.035,spokes:4,body:false,at:[x,y+.68,z],out:[0,1,0]}),
  ...each(3,i=>rod(F.GREY,[x+Math.sin(i*TAU/3)*.08,y+.53,z+Math.cos(i*TAU/3)*.08],[x+Math.sin(i*TAU/3)*.085,y+.7,z+Math.cos(i*TAU/3)*.085],.009,5)),
  ...pipe(F.GREY,kit.arc(.085,0,TAU,14).slice(0,-1).map(([a,b])=>[x+a,y+.7,z+b]),.01,5,{closed:true})]

function counter(){
  const s=[],z=FRONT-.03,w=W-.24
  // Plinth, five panels between stiles, a rounded top of three planks with a steel lip.
  s.push(...bx(F.DARK_STEEL,w,.12,.03,0,.16,z-.03),...bx(F.CREAM,w,.86,.04,0,.6,z-.06,{bevel:.004}))
  const n=5,cell=w/n
  for(let i=0;i<=n;i++)s.push(...bx(F.WOOD_TINT,.075,.82,.05,(i-n/2)*(cell-.012),.62,z-.03,{bevel:.012}))
  for(const y of [.27,.97])s.push(...bx(F.WOOD_TINT,w,.09,.054,0,y,z-.028,{bevel:.012}))
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*(cell-.012)
    s.push(...at([...panel(F.WOOD_TINT,.34,.4,0,.022,.02),...panel(F.CREAM,.24,.3,.02,.03,.015),...star(F.YELLOW,.085,.03,.042)],x,.62,z-.04))
  }
  for(let i=0;i<3;i++)s.push(...bx(F.WOOD,W+.1,.05,.185,0,1.08,FRONT-.25+i*.19,{bevel:.014}))
  s.push(...bx(F.ALUMINIUM,W+.11,.03,.012,0,1.075,FRONT+.227,{bevel:.004}))
  const bracket=[[F.WOOD_TINT,kit.plate([[0,0],[.03,0],[.06,.09],[.12,.16],[.2,.2],[.2,.24],[0,.24]],{z0:-.02,z1:.02,bevel:.006,back:true})]]
  for(const x of [-1.5,-.5,.5,1.5])s.push(...at(bracket,x,.81,z-.005,{yaw:-Math.PI/2}))
  // Behind it: a work top, a sink, a tin box for the money, napkins.
  s.push(...bx(F.ALUMINIUM,W-.3,.035,.42,0,.9,BACK+.34),...bx(F.STEEL,.4,.015,.28,.9,.922,BACK+.34),...each(3,i=>bx(F.WOOD,.04,.88,.36,(i-1)*1.5,.45,BACK+.34)),
    ...pipe(F.CHROME,kit.bend([[.9,.92,BACK+.16],[.9,1.18,BACK+.16],[.9,1.18,BACK+.32],[.9,1.1,BACK+.32]],.05),.012,7))
  return s
}
export const star=(f,r,z0,z1,n=5,inner=.45,bevel=(z1-z0)*.35)=>[[f,kit.plate(Array.from({length:n*2},(_,i)=>{const a=Math.PI/2+i*Math.PI/n,q=i%2?r*inner:r;return [Math.cos(a)*q,Math.sin(a)*q]}),{z0,z1,bevel})]]

// Cloth over a folding frame, with a scalloped hem that hangs down in front.
function awning(){
  const s=[],n=11,w=W+.3,top=[2.9,1.12],low=[2.33,2.4],drop=.24
  const slope=(u,v)=>{
    const rib=Math.abs(Math.sin(u*Math.PI*2)),dip=.05*rib*Math.sin(v*Math.PI)
    return [(u-.5)*w,top[0]+(low[0]-top[0])*v-dip,top[1]+(low[1]-top[1])*v]
  }
  const colors=[F.OWN,F.CREAM]
  s.push(...cloth(n,colors,slope,{across:3,down:6,flip:true}))
  // Each scallop is a cloth of its own, so that its curve closes at both ends.
  s.push(...each(n,i=>{
    const f=(u,v)=>{const k=u,c=Math.sqrt(Math.max(0,1-(2*k-1)**2)),x=(i+k)/n;return [(x-.5)*w,low[0]-v*(drop*.5+drop*.5*c),low[1]+.004+Math.sin(x*TAU*4)*.012*v]}
    return cloth(1,[colors[i%2]],f,{across:8,down:3,flip:true})
  }))
  s.push(...each(n,i=>pipe(F.WHITE,Array.from({length:9},(_,k)=>{const t=k/8,c=Math.sqrt(Math.max(0,1-(2*t-1)**2)),x=(i+t)/n;return [(x-.5)*w,low[0]-drop*.5-drop*.5*c,low[1]+.006+Math.sin(x*TAU*4)*.012]}),.007,4,{caps:false})))
  // Front bar, three arms with an elbow, brackets on the wall.
  s.push(...rod(F.ALUMINIUM,[-w/2-.02,low[0]+.005,low[1]-.02],[w/2+.02,low[0]+.005,low[1]-.02],.02,8),...rod(F.ALUMINIUM,[-w/2,top[0]-.02,top[1]],[w/2,top[0]-.02,top[1]],.024,8))
  for(const x of [-W/2+.02,0,W/2-.02]){
    s.push(...rod(F.ALUMINIUM,[x,top[0]-.045,top[1]+.02],[x,low[0]-.02,low[1]-.03],.013,6))
    if(x)s.push(...rod(F.ALUMINIUM,[x,2.02,FRONT-.03],[x,2.32,1.95],.012,6),...bx(F.DARK_STEEL,.05,.1,.05,x,2.02,FRONT-.02),...ball(F.DARK_STEEL,.022,[x,2.32,1.95]))
  }
  return s
}
// The name board: a frame of bulbs and a crest with a sun on it.
function board(){
  const s=[],w=W*.96,h=.74,y=H+.5,z=FRONT-.02
  s.push(...bx(F.WOOD_TINT,w,h,.11,0,y,z,{bevel:.01}),...at(framed(F.CREAM,w-.14,h-.14,.085,0,.05),0,y,z+.05),...at(framed(F.BRASS,w-.17,h-.17,.014,0,.014),0,y,z+.056))
  const n=15
  for(const t of [-1,1])s.push(...bulbs(n,.024,i=>[((i+.5)/n-.5)*(w-.02),y+t*(h/2-.035),z+.1]))
  for(const t of [-1,1])s.push(...bulbs(3,.024,i=>[t*(w/2-.035),y+(i-1)*.17,z+.1]))
  const crest=Array.from({length:19},(_,i)=>{const a=Math.PI*i/18;return [Math.cos(a)*.62,Math.sin(a)*.36]})
  const inner=crest.map(([a,b])=>[a*.86,b*.84+.012])
  s.push(...at([[F.WOOD_TINT,kit.plate(crest,{z0:-.05,z1:.05,bevel:.01,back:true})],[F.CREAM,kit.border(crest,inner,{z0:.05,z1:.075,bevel:.008})]],0,y+h/2,z),
    ...at([...star(F.YELLOW,.17,0,.03,12,.62),[F.ORANGE,kit.dome(.085,.045,12,3,.028)]],0,y+h/2+.16,z+.05),
    ...bulbs(9,.02,i=>{const a=Math.PI*(i+.5)/9;return [Math.cos(a)*.575,y+h/2+Math.sin(a)*.33,z+.075]}),
    ...both([...bx(F.WOOD_TINT,.12,h+.12,.14,w/2-.02,y+.04,z),...ball(F.BRASS,.065,[w/2-.02,y+h/2+.16,z],10,7),...spin(F.BRASS,[[.05,0],[.035,.03],[.02,.05]],10,[w/2-.02,y+h/2+.07,z])]),
    ...each(4,i=>rod(F.DARK_STEEL,[(i-1.5)*.9,y+.15,z-.05],[(i-1.5)*.9,H+.1,z-.75],.014,5)))
  // The roof under it: felt on boards with a tin edge.
  s.push(...bx(F.ROOFING,W+.06,.05,D+.06,0,H+.085,-.1),...bx(F.WOOD,W+.02,.05,D+.02,0,H+.035,-.1),...bx(F.GALVANISED,W+.12,.07,.015,0,H+.08,BACK-.13),
    ...both(bx(F.GALVANISED,.015,.07,D+.1,W/2+.055,H+.08,-.1)),...spin(F.GALVANISED,[[.075,0],[.075,.26],[.15,.27],[.15,.29],[.02,.38],[0,.38]],14,[-1,H+.1,-.6]))
  return s
}
// Shelves on the back wall, a price list, a festoon of small bulbs under the roof.
function inside(){
  const s=[],z=BACK+.24
  for(const y of [1.42,1.9])s.push(...bx(F.WOOD,W*.88,.03,.27,0,y,z,{bevel:.006}),...each(4,i=>[...bx(F.DARK_STEEL,.02,.02,.24,(i-1.5)*.9,y-.03,z),...rod(F.DARK_STEEL,[(i-1.5)*.9,y-.17,BACK+.09],[(i-1.5)*.9,y-.03,z+.09],.008,5)]))
  const menu=(w,h,seed)=>[...panel(F.BLACK,w,h,0,.012),...framed(F.WOOD,w,h,.03,0,.024),...at(scribble(F.CREAM,w*.55,h*.8,6,.0125,seed),-w*.16,-h*.04,0),...at(scribble(F.YELLOW,w*.16,h*.8,6,.0125,seed+4),w*.34,-h*.04,0)]
  s.push(...both(at(menu(.42,.62,7),W/2-.0,1.72,.42,{yaw:Math.PI/2})),...at(menu(.5,.36,3),W/2-.32,.55,FRONT+.04))
  s.push(...pipe(F.RUBBER,kit.sag([-W/2+.1,2.56,FRONT-.12],[0,2.56,FRONT-.12],.09,10),.005,4),...pipe(F.RUBBER,kit.sag([0,2.56,FRONT-.12],[W/2-.1,2.56,FRONT-.12],.09,10),.005,4))
  s.push(...each(10,i=>{const t=(i%5+.5)/5,x=(i<5?-W/2+.1:0)+t*(W/2-.1),y=2.56-.09*4*t*(1-t);return bulb(.032,[x,y-.01,FRONT-.12],[0,-1,0])}))
  return s
}
// ---- What is sold, on the counter (y 1.105) and on the shelves (1.435 and 1.915)
const TOP=1.105,SHELF=1.915,LOW=1.435,Z=FRONT-.12,S=BACK+.24
const cone=(x,y,z,f,r=.045)=>[...spin(F.SAND,[[0,0],[r*.2,.005],[r,.15],[r,.16],[r*.9,.16]],10,[x,y,z]),...f?[...egg(f,r*2.3,r*2,r*2.3,[x,y+.185,z],1,9,6),...egg(f,r*1.7,r*1.5,r*1.7,[x+.004,y+.235,z],1,8,5)]:[]]
const box=(f,g,x,y,z,w=.22,h=.26,d=.16)=>[...bx(f,w,h,d,x,y+h/2,z,{bevel:.006}),...bx(g,w*.8,h*.34,.006,x,y+h*.56,z+d/2+.001,{bevel:.001})]
const jar=(f,x,y,z,r=.06,h=.2)=>[...spin(f,[[0,0],[r,0],[r,h*.72],[r*.7,h*.86],[r*.7,h*.9]],12,[x,y,z]),...spin(F.ALUMINIUM,[[r*.76,h*.86],[r*.76,h],[0,h]],12,[x,y,z])]

function corn(){
  const s=[],x=-.8,z=Z-.06
  // The popper: a red cart top with glass on four sides, a kettle and a heap.
  s.push(...bx(F.RED,.86,.2,.46,x,TOP+.1,z),...bx(F.YELLOW,.8,.05,.012,x,TOP+.1,z+.235),...bx(F.RED,.9,.09,.5,x,TOP+.86,z),...spin(F.RED,[[.46,0],[.4,.07],[.12,.13],[0,.14]],4,[x,TOP+.9,z]).flatMap(p=>[p]))
  for(const a of [-1,1])for(const b of [-1,1])s.push(...bx(F.BRASS,.025,.62,.025,x+a*.41,TOP+.51,z+b*.21))
  s.push(...bx(F.CLEAR,.8,.6,.006,x,TOP+.51,z+.215),...both(bx(F.CLEAR,.006,.6,.4,.41,TOP+.51,0)).flatMap(p=>at([p],x,0,z)))
  s.push(...spin(F.STEEL,[[.1,0],[.13,.03],[.13,.16],[.1,.19],[0,.2]],14,[x+.08,TOP+.52,z]),...rod(F.DARK_STEEL,[x+.08,TOP+.7,z],[x+.08,TOP+.82,z],.012),...rod(F.DARK_STEEL,[x+.08,TOP+.6,z],[x+.36,TOP+.66,z],.009))
  s.push(...bx(F.LAMP,.5,.02,.05,x,TOP+.8,z),...each(64,i=>{const a=i*2.4,r=.36*Math.sqrt((i+.5)/64),h=.2*(1-r/.4);return egg(i%4?F.CREAM:F.YELLOW,.075,.06,.07,[x+Math.cos(a)*r,TOP+.22+h*(.75+.25*((i*7)%5)/5),z+Math.sin(a)*r*.5],1,5,3)}))
  // Cobs with their husks in a steel tray, and one on a stick.
  s.push(...bx(F.STEEL,1,.02,.36,.45,TOP+.012,Z-.03),...bx(F.STEEL,1,.05,.012,.45,TOP+.03,Z+.15),...bx(F.STEEL,1,.05,.012,.45,TOP+.03,Z-.21))
  for(let i=0;i<5;i++)s.push(...at(cob(),.1+i*.175,TOP+.055,Z-.03,{pitch:Math.PI/2,yaw:.12*((i%3)-1)}))
  s.push(...each(8,i=>cone(-1.2+(i%4)*.42,SHELF,S+(i>3?.05:-.05),null)),...each(5,i=>box(i%2?F.RED:F.CREAM,i%2?F.CREAM:F.RED,-1+i*.5,LOW,S)),...jar(F.YELLOW,1.18,TOP,Z,.035,.2),...jar(F.RED,1.3,TOP,Z,.035,.2))
  return s
}
function cob(){
  const s=egg(F.YELLOW,.075,.26,.075,[0,.02,0],1,8,6)
  s.push(...each(7,i=>{const a=i/7*TAU;return each(7,k=>egg(F.YELLOW,.026,.029,.018,[Math.sin(a)*.036*Math.cos((k-3)*.34),.02+(k-3)*.032,Math.cos(a)*.036*Math.cos((k-3)*.34)],1,4,2))}))
  for(let i=0;i<3;i++){const a=i/3*TAU;s.push(...kit.place(egg(F.GREEN,.07,.17,.02,[0,0,0],1,6,3),{at:[Math.sin(a)*.03,-.1,Math.cos(a)*.03],yaw:a,pitch:-.18}))}
  return [...s,...rod(F.WOOD,[0,-.12,0],[0,-.24,0],.008,5)]
}
function ices(){
  const s=[],x=.72,z=Z-.06,flavours=[F.RED,F.YELLOW,F.GREEN,F.ORANGE,F.CREAM,F.WHITE]
  // A cold counter with a slanting pane and six tubs of ice.
  s.push(...bx(F.WHITE,1.1,.2,.52,x,TOP+.1,z),...bx(F.CHROME,1.12,.03,.54,x,TOP+.21,z),...bx(F.CLEAR,1.04,.34,.008,x,TOP+.38,z+.2,{pitch:-.35}),...both(rod(F.CHROME,[.53,TOP+.22,.25],[.53,TOP+.54,.13],.01)).flatMap(p=>at([p],x,0,z)),
    ...rod(F.CHROME,[x-.53,TOP+.54,z+.13],[x+.53,TOP+.54,z+.13],.012))
  flavours.forEach((f,i)=>{const px=x-.36+(i%3)*.36,pz=z+(i>2?-.12:.1);s.push(...bx(F.STEEL,.3,.03,.18,px,TOP+.225,pz),...each(5,k=>egg(f,.13,.09,.11,[px-.08+(k%3)*.08,TOP+.25+(k>2?.03:0),pz+(k%2?.03:-.03)],1,7,5)))})
  s.push(...rod(F.STEEL,[x-.1,TOP+.28,z+.1],[x-.02,TOP+.5,z+.02],.012),...egg(F.STEEL,.06,.05,.06,[x-.11,TOP+.27,z+.1]))
  // Cones in a wooden rack, lemons in a bowl, a dispenser with a tap.
  s.push(...bx(F.WOOD,.8,.025,.2,-.45,TOP+.13,Z),...both(bx(F.WOOD,.025,.13,.2,.38,TOP+.065,0)).flatMap(p=>at([p],-.45,0,Z)),...each(5,i=>cone(-.75+i*.15,TOP+.04,Z,[F.RED,F.CREAM,F.YELLOW,F.GREEN,F.ORANGE][i])))
  s.push(...spin(F.STEEL,[[0,.01],[.08,.01],[.17,.1],[.18,.1],[.09,0],[0,0]],16,[-1.2,TOP,Z]),...each(11,i=>{const a=i*2.4,r=i<7?.1:.04;return egg(F.YELLOW,.075,.06,.06,[-1.2+Math.cos(a)*r,TOP+(i<7?.09:.14),Z+Math.sin(a)*r],1,7,5)}))
  s.push(...spin(F.CLEAR,[[.13,.12],[.13,.44]],18,[-.05,TOP,Z-.22]),...spin(F.YELLOW,[[0,.13],[.12,.13],[.12,.34],[0,.34]],16,[-.05,TOP,Z-.22]),...spin(F.CHROME,[[.14,0],[.14,.12],[0,.12]],16,[-.05,TOP,Z-.22]),...spin(F.CHROME,[[.14,.44],[.1,.5],[0,.52]],16,[-.05,TOP,Z-.22]),...rod(F.CHROME,[-.05,TOP+.08,Z-.1],[-.05,TOP+.08,Z-.02],.014))
  s.push(...each(6,i=>jar([F.RED,F.YELLOW,F.GREEN][i%3],-1.1+i*.44,SHELF,S,.065,.22)),...each(6,i=>box(F.WHITE,[F.YELLOW,F.RED,F.GREEN][i%3],-1.1+i*.44,LOW,S,.24,.2)))
  return s
}
function candy(){
  const s=[],x=.72,z=Z-.1,tints=[F.TINT,F.WHITE,F.BLUE,F.TINT,F.YELLOW]
  // The spinning bowl with a wisp in it.
  s.push(...bx(F.WHITE,.66,.22,.5,x,TOP+.11,z),...bx(F.RED,.67,.05,.51,x,TOP+.06,z),...spin(F.ALUMINIUM,[[.2,.22],[.33,.3],[.36,.5],[.365,.5],[.35,.51],[.345,.5],[.31,.31],[.2,.24],[0,.24]],24,[x,TOP,z]),
    ...spin(F.CHROME,[[.07,.22],[.07,.36],[.05,.4],[0,.4]],14,[x,TOP,z]),...each(3,i=>[[F.TINT,kit.tubeMesh(kit.arc(.2+i*.045,i,i+5.4,20).map(([a,b],k)=>[x+a,TOP+.35+i*.03+.02*Math.sin(k),z+b]),.024,{n:6})]]),...ball(F.RED,.025,[x+.2,TOP+.12,z+.26]),...ball(F.GREEN,.025,[x+.27,TOP+.12,z+.26]))
  const wisp=(f,px,py,pz,k=1)=>[...rod(F.WHITE,[px,py-.36,pz],[px,py+.05,pz],.008,5),...each(12,i=>{const a=i*2.4,h=(i/11-.5);return egg(f,.17*k,.15*k,.17*k,[px+Math.cos(a)*.075*k*Math.cos(h*2),py+h*.24*k+.08,pz+Math.sin(a)*.075*k*Math.cos(h*2)],1,7,5)})]
  s.push(...bx(F.WOOD,1.5,.05,.16,-.6,TOP+.14,Z),...each(3,i=>bx(F.WOOD,.05,.14,.16,-1.3+i*.7,TOP+.07,Z)),...tints.flatMap((f,i)=>wisp(f,-1.2+i*.3,TOP+.42,Z)))
  // Bags of it hang from the roof, tins stand on the shelves.
  s.push(...each(5,i=>{const px=-1.3+i*.65;return [...egg(tints[i%5],.2,.3,.15,[px,2.2,.55],1,8,5),...egg(F.CLEAR,.23,.36,.18,[px,2.2,.55],1,8,5),...rod(F.RED,[px,2.36,.55],[px,2.6,.55],.006,4)]}))
  s.push(...each(6,i=>jar(tints[i%5],-1.15+i*.46,SHELF,S,.09,.26)),...each(5,i=>box(tints[(i+1)%5],F.WHITE,-1+i*.5,LOW,S,.26,.22)))
  return s
}
const can=(f,x,y,z)=>[...spin(F.ALUMINIUM,[[0,0],[.075,0],[.08,.012]],11,[x,y,z]),...spin(f,[[.077,.012],[.077,.2]],11,[x,y,z]),...spin(F.ALUMINIUM,[[.08,.2],[.075,.212],[.07,.203],[0,.203]],11,[x,y,z]),...spin(F.CREAM,[[.0785,.08],[.0785,.13]],11,[x,y,z])]
const toys=(y,z,n=4)=>each(n,i=>at(bear([F.WOOD,F.TINT,F.BLUE,F.YELLOW,F.WHITE,F.GREEN][i%6],i%6===4?F.TINT:F.CREAM,.3+.03*(i%2)),(i-(n-1)/2)*2.7/n,y,z,{yaw:.25*((i%3)-1)}))
function cans(){
  const s=[],z=S-.02
  s.push(...bx(F.WOOD,1.6,.04,.3,0,1.38,z+.4),...each(2,i=>bx(F.WOOD_TINT,.08,1.3,.26,(i-.5)*1.4,.7,z+.4)))
  ;[4,3,2,1].forEach((n,row)=>s.push(...each(n,i=>can([F.RED,F.TINT,F.BLUE,F.YELLOW][(i+row)%4],(i-(n-1)/2)*.175,1.4+row*.213,z+.4))))
  s.push(...bx(F.WOOD,.56,.03,.34,.85,TOP+.015,Z),...framed(F.WOOD,.5,.28,.03,0,.05).flatMap(p=>at([p],.85,TOP+.02,Z,{pitch:-Math.PI/2})),...each(6,i=>[...ball([F.RED,F.WHITE,F.YELLOW][i%3],.05,[.68+(i%3)*.16,TOP+.08,Z+(i>2?.07:-.07)],9,6),...pipe(F.WHITE,kit.arc(.0505,0,TAU,10).slice(0,-1).map(([a,b])=>[.68+(i%3)*.16+a,TOP+.08,Z+(i>2?.07:-.07)+b]),.003,4,{closed:true})]))
  return [...s,...toys(SHELF,S),...toys(LOW,S-.03,2).flatMap(p=>at([p],0,0,0)),...prizes()]
}
// Bears that hang along the sides, high enough to be wanted.
const prizes=()=>both(each(2,i=>[...at(bear([F.TINT,F.YELLOW][i],F.CREAM,.4),W/2-.2,1.86+(i%2)*.3,-.5+i*.6,{yaw:-1.3}),...rod(F.CREAM,[W/2-.2,2.24+(i%2)*.3,-.5+i*.6],[W/2-.2,2.68,-.5+i*.6],.004,4)]))
function dough(){
  const s=[],x=-.8,z=Z-.1
  const ringOf=(f,px,py,pz,o={})=>at([[F.WOOD,kit.tubeMesh(kit.arc(.062,0,TAU,11).slice(0,-1),.036,{n:6,closed:true})],[f,kit.tubeMesh(kit.arc(.062,0,TAU,11).slice(0,-1).map(([a,b])=>[a,b,.011]),.031,{n:6,closed:true})]],px,py,pz,{pitch:-Math.PI/2,...o})
  // The fryer: two baskets in hot fat, a thermostat, a hood above.
  s.push(...bx(F.STEEL,.86,.26,.5,x,TOP+.13,z),...bx(F.DARK_STEEL,.76,.01,.36,x,TOP+.262,z),...both([...bx(F.WOOD,.32,.012,.32,.19,TOP+.268,0),...kit.meshGrille({w:.33,h:.33,pitch:.03,r:.0022,dark:false,finish:F.STEEL,at:[.19,TOP+.275,0],out:[0,1,0]}),...rod(F.BLACK,[.19,TOP+.3,.17],[.19,TOP+.4,.36],.012)]).flatMap(p=>at([p],x,0,z)),
    ...each(3,i=>spin(F.BLACK,[[.024,0],[.022,.03],[0,.03]],10).flatMap(p=>at([p],x-.25+i*.25,TOP+.1,z+.25,{pitch:Math.PI/2}))))
  s.push(...each(6,i=>ringOf(F.WOOD,x-.28+(i%3)*.14+(i>2?.22:0),TOP+.285,z+(i%2?.07:-.07))))
  s.push(...bx(F.WHITE,1.25,.02,.4,.55,TOP+.012,Z),...bx(F.CHROME,1.25,.012,.34,.55,TOP+.2,Z-.02),...each(3,i=>rod(F.CHROME,[-.03+i*.58,TOP+.02,Z-.15],[-.03+i*.58,TOP+.2,Z-.15],.008)),
    ...each(12,i=>ringOf([F.RED,F.CREAM,F.WHITE,F.YELLOW][i%4],.03+(i%6)*.205,TOP+(i>5?.24:.055),Z+(i>5?-.02:.03),{roll:i})))
  s.push(...jar(F.WHITE,1.28,TOP,Z-.05,.045,.2),...each(7,i=>box(i%2?F.TINT:F.WHITE,F.CREAM,-1.2+i*.4,SHELF,S,.3,.12,.24)),...each(5,i=>jar(F.CREAM,-1+i*.5,LOW,S,.09,.24)))
  return s
}
function rings(){
  const s=[],glass=[F.GREEN,F.BLUE,F.TINT]
  const bottle=(f,x,y,z)=>[...spin(f,[[0,0],[.042,0],[.045,.01],[.045,.17],[.018,.24],[.016,.31],[.02,.312],[.02,.33],[0,.33]],8,[x,y,z]),...spin(F.CREAM,[[.0458,.06],[.0458,.13]],8,[x,y,z])]
  s.push(...bx(F.WOOD,1.7,.05,.8,-.1,.72,.3),...each(2,i=>bx(F.WOOD_TINT,.08,.7,.7,-.1+(i-.5)*1.5,.36,.3)),...each(28,i=>bottle(glass[(i*5)%3],-.1+(i%7-3)*.22,.745,.3+(Math.floor(i/7)-1.5)*.19)))
  const hoop=(f,x,y,z,o)=>at([[f,kit.tubeMesh(kit.arc(.085,0,TAU,14).slice(0,-1),.009,{n:4,closed:true})]],x,y,z,o)
  s.push(...hoop(F.RED,-.1,1.03,.3,{pitch:1.35}),...hoop(F.YELLOW,.3,1.0,.46,{pitch:1.8}),...each(3,j=>[...rod(F.WOOD,[.75+j*.25,TOP,Z],[.75+j*.25,TOP+.2,Z],.012),...each(4,i=>hoop([F.RED,F.YELLOW,F.WHITE,F.BLUE][(i+j)%4],.75+j*.25,TOP+.015+i*.022,Z,{pitch:Math.PI/2}))]))
  return [...s,...toys(SHELF,S),...toys(LOW,S-.02,2),...prizes()]
}

export const stallBody=()=>gather([...shell(),...counter(),...awning(),...board(),...inside()])
export const goods={fairCorn:corn,fairIces:ices,fairCandy:candy,fairCans:cans,fairDough:dough,fairRings:rings}
export {block}
