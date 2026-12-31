import {F,K,crate,panel,pipe,prism,rim,soft,turned,twice} from './petrol-tools.mjs'

// What stands on the lot and lies in it: price board, air and water, vents of
// the tanks, gas bottles, stacks of water, ice, kerbs and covers.

// ---- Price board ---------------------------------------------------------
export const ROWS=[4.2,3.48,2.76,2.04],PRICES=['359','419','395','000']
const segments={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'}
const places={a:[0,1],g:[0,0],d:[0,-1],f:[-1,.5],b:[1,.5],e:[-1,-.5],c:[1,-.5]}
// Seven bars per digit with pointed ends, as on every price board.
function digit(n,x,y,z,only){
  const w=.185,h=.38,t=.036
  return Object.entries(places).filter(([name])=>only?segments[n].includes(name):!segments[n].includes(name)).map(([name,[a,b]])=>{
    const flat='agd'.includes(name),l=(flat?w-t:h/2-t*.5)/2-.004,k=t/2
    const o=[[-l,0],[-l+k,-k],[l-k,-k],[l,0],[l-k,k],[-l+k,k]].map(([p,q])=>flat?[p,q]:[q,p])
    return K.plate(o,{z0:0,z1:only?.007:.003,bevel:0}).moved(x+a*(w-t)/2,y+b*(h-t)/2,z)
  })
}
const digitX=[.25,.5,.735]
const eachPrice=(z,only,finish)=>ROWS.flatMap((y,k)=>[...PRICES[k]].flatMap((c,i)=>digit(c,digitX[i],y,z,only).map(m=>[finish,m])))
export const prices=()=>K.place(twice([...eachPrice(.142,true,F.OWN),...ROWS.map(y=>[F.OWN,K.disc(.021,.142,.149,8).moved(.372,y-.17,0)])]),{yaw:Math.PI/2})
export function board(){
  const face=[
    // Brand panel, bent forward from the frame, and the four price modules.
    panel(F.TINT,2.06,1.6,0,5.45,0,.16,{r:.05,bevel:.02,n:4}),rim(F.ALUMINIUM,2.09,1.63,.014,0,5.45,0,.146,{r:.055,n:4}),
    panel(F.BLACK,1.96,4.35,0,2.47,0,.13,{r:.03,bevel:.012}),panel(F.GAP,1.86,2.98,0,3.12,.128,.1305),
    ...ROWS.flatMap((y,k)=>[panel(F.PLASTIC,1.84,.68,0,y,.129,.136,{r:.012}),rim(F.DARK_STEEL,1.84,.68,.022,0,y,.13,.148,{r:.014,bevel:.004}),
      panel(F.GLOSS_BLACK,.8,.5,.49,y,.135,.1395,{r:.012}),rim(F.STEEL,.83,.53,.012,.49,y,.134,.146,{r:.016}),
      panel([F.GREEN,F.RED,F.YELLOW,F.BLUE][k],.055,.5,-.885,y,.135,.141,{r:.008}),
      ...[-1,1].flatMap(s=>[-1,1].flatMap(t=>K.screw({r:.008,at:[s*.895,y+t*.312,.147]})))]),
    ...eachPrice(.139,false,F.PLASTIC),
    // The door to the inside, warning label, vents and the lamp above.
    rim(F.GAP,.9,1.02,.006,0,.98,.129,.1312,{r:.014}),panel(F.BLACK,.88,1.0,0,.98,.129,.138,{r:.012}),...[.68,1.28].flatMap(y=>K.hinge({h:.1,at:[-.452,y,.132]})),
    [F.CHROME,K.disc(.02,.138,.147,18).moved(.38,.98,0)],crate(F.GAP,.004,.02,.002,.38,.98,.1475,'f'),...K.louvre({w:.5,h:.16,d:.014,screws:false,finish:F.DARK_STEEL,at:[0,.7,.138]}),
    [F.YELLOW,K.plate([[-.09,1.12],[.09,1.12],[0,1.275]],{z0:.138,z1:.1395})],[F.BLACK,K.plate([[.004,1.245],[-.02,1.19],[0,1.19],[-.008,1.15],[.022,1.205],[.002,1.205],[.014,1.245]],{z0:.1395,z1:.1402})]
  ]
  return K.place([
    ...twice(face),prism(F.CONCRETE,2.1,.5,0,.3,{r:.03,bevel:.025}),prism(F.STEEL,2.0,.34,.3,.318,{r:.012}),
    ...[-.9,-.3,.3,.9].flatMap(x=>[-1,1].flatMap(z=>K.bolt({r:.02,at:[x,.318,z*.15],out:[0,1,0]}))),
    ...[-1,1].flatMap(s=>[.8,1.6,2.4,3.2,4,4.4].map(y=>crate(F.GAP,.004,.006,.24,s*.981,y,0,'lrud'))),
    prism(F.ALUMINIUM,2.12,.36,6.388,6.412,{r:.04,bevel:.008}),
    pipe(F.DARK_STEEL,K.bend([[.75,.02,.3],[.75,.12,.3],[.75,.12,.1]],.05),.02,{n:10})
  ],{yaw:Math.PI/2})
}
export const boardFar=()=>K.place([crate(F.BLACK,1.96,6.2,.26,0,3.2,0),crate(F.TINT,2.06,1.6,.32,0,5.45,0),crate(F.CONCRETE,2.1,.32,.5,0,.16,0),
  ...twice(ROWS.map(y=>crate(F.PLASTIC,1.84,.6,.02,0,y,.129,'flrud')))],{yaw:Math.PI/2})

// ---- Air and water -------------------------------------------------------
const coil=(x,finish)=>K.place([
  ...[0,1,2].flatMap(k=>[.165,.14,.115].map(r=>[finish,K.tubeMesh(K.arc(r,0,K.TAU,20).slice(0,-1).map(([a,b])=>[a,b,.022+k*.022]),.0105,{n:7,closed:true})])),
  [F.STEEL,K.disc(.09,0,.075,20)],[F.DARK_STEEL,K.disc(.19,0,.008,28)],[F.STEEL,K.disc(.05,.075,.085,16)],...K.bolt({r:.014,at:[0,0,.085]})],{at:[x*.23,.72,0],out:[x,0,0]})
export function air(){
  const z=.17
  return [
    prism(F.CONCRETE,.66,.54,0,.06,{r:.03,bevel:.012}),prism(F.TINT,.46,.34,.06,1.4,{r:.035,bevel:.01}),prism(F.WHITE,.53,.41,1.4,1.5,{r:.05,bevel:.03}),
    rim(F.STEEL,.36,.27,.014,0,1.15,z,z+.014,{r:.025}),panel(F.GLOSS_BLACK,.335,.245,0,1.15,z,z+.006,{r:.018}),
    ...[-.08,0,.08].map((x,i)=>[[F.GREY,F.GREEN,F.RED][i],K.disc(.019,z,z+.014,16).moved(x,.99,0)]),
    panel(F.WHITE,.38,.12,0,.86,z,z+.004,{r:.012}),panel(F.GAP,.36,.56,0,.4,z-.001,z+.001),panel(F.TINT,.35,.55,0,.4,z,z+.008,{r:.012}),
    ...K.louvre({w:.24,h:.1,d:.012,frame:.012,screws:false,at:[0,.24,z+.008]}),[F.CHROME,K.disc(.012,z+.008,z+.015,14).moved(.14,.5,0)],
    soft(F.STEEL,.1,.045,.02,.0,.6,z+.012,.006),crate(F.GAP,.004,.026,.002,0,.6,z+.0225,'f'),
    ...coil(1,F.RUBBER),...coil(-1,F.BLUE),
    // The inflator with its gauge hangs on a hook, the tap beside it drips.
    pipe(F.RUBBER,K.curve([[.34,.57,.04],[.35,.2,.12],[.26,.05,.3],[.1,.05,.42],[-.08,.06,.38],[-.14,.3,.24],[-.13,.62,.2]],6),.011,{n:8}),
    pipe(F.CHROME,[[-.13,.62,.2],[-.13,.71,.195],[-.1,.75,.2]],.014,{n:10}),...K.place([[F.CHROME,K.disc(.036,0,.02,20)],[F.WHITE,K.disc(.031,.02,.021,20)],crate(F.RED,.003,.024,.001,.004,.008,.0215,'f')],{at:[-.13,.7,.21]}),
    pipe(F.BRASS,K.bend([[-.225,.36,.08],[-.3,.36,.08],[-.3,.31,.08]],.02),.011,{n:8}),...K.valveWheel({r:.026,body:false,at:[-.27,.4,.08],out:[0,1,0]}),
    ...[-1,1].flatMap(s=>K.bolt({r:.014,at:[s*.28,.06,.2],out:[0,1,0]}))
  ]
}
export const airFar=()=>[crate(F.TINT,.46,1.4,.34,0,.7,0),crate(F.WHITE,.52,.12,.4,0,1.44,0),crate(F.CONCRETE,.62,.06,.5,0,.03,0),crate(F.WHITE,.38,.12,.006,0,.86,.171,'f'),
  ...[[1,F.RUBBER],[-1,F.BLUE]].map(([s,f])=>[f,K.place([[f,K.disc(.17,0,.07,10)]],{at:[s*.23,.72,0],out:[s,0,0]})[0][1]])]

// ---- Vents of the tanks --------------------------------------------------
export function vents(){
  const parts=[prism(F.CONCRETE,1.5,.4,0,.07,{bevel:.02})]
  for(const [i,s] of [-1,0,1].entries()){
    const x=s*.42,rain=[[.02,0],[.075,.02],[.078,.05],[.05,.09],[0,.1]]
    parts.push(pipe(F.GALVANISED,[[x,.05,0],[x,4.12,0]],.0375,{n:14}),turned(F.STEEL,[[.09,.07],[.09,.085],[.05,.09],[.045,.12]],x,0,0,16),
      ...K.ring(K.bolt({r:.01,at:[.072,0,0]}),4).flatMap(([f,m])=>K.place([[f,m]],{at:[x,.085,0],out:[0,1,0]})),
      turned(F.GALVANISED,[[.0375,4.1],[.052,4.115],[.052,4.17],[.04,4.18]],x,0,0,14),turned(F.DARK_STEEL,rain.map(([r,y])=>[r,y+4.2]),x,0,0,16),
      ...[0,1,2,3].map(k=>{const a=k*Math.PI/2+.4;return pipe(F.STEEL,[[x+.04*Math.cos(a),4.16,.04*Math.sin(a)],[x+.055*Math.cos(a),4.235,.055*Math.sin(a)]],.004,{n:5})}),
      [[F.GREEN,F.BLACK,F.YELLOW][i],K.tubeMesh([[x,1.4,0],[x,1.55,0]],.0385,{n:14,caps:false})],...K.flange({r:.0375,at:[x,2.2,0],out:[0,1,0]}))
  }
  for(const y of [1.1,3])parts.push(soft(F.GALVANISED,1.24,.06,.03,0,y,-.056,.004),...[-.42,0,.42].flatMap(x=>K.clamp({r:.0375,stand:.041,at:[x,y,-.041]})))
  return parts
}
export const ventsFar=()=>[...[-.42,0,.42].flatMap(x=>[pipe(F.GALVANISED,[[x,0,0],[x,4.12,0]],.0375,{n:6,caps:false}),crate(F.DARK_STEEL,.15,.1,.15,x,4.25,0)]),crate(F.GALVANISED,1.24,.06,.04,0,1.1,-.05),crate(F.GALVANISED,1.24,.06,.04,0,3,-.05)]

// ---- Gas bottles ---------------------------------------------------------
const bottle=(finish,n)=>[
  turned(finish,[[.13,.0],[.15,.02],[.152,.05],[.152,.36],[.14,.42],[.1,.46],[.045,.475]],0,0,0,n),turned(F.BRASS,[[.03,.47],[.03,.5],[.018,.505],[.018,.55],[0,.552]],0,0,0,8),
  ...(n>12?[[finish,K.tubeMesh(K.arc(.095,.35,K.TAU-.35,14).map(([x,z])=>[x,.545,z]),.008,{n:6})],...[1,2.4,3.9,5.3].map(a=>pipe(finish,[[.1*Math.cos(a),.455,.1*Math.sin(a)],[.095*Math.cos(a),.545,.095*Math.sin(a)]],.007,{n:5})),
    soft(F.BLACK,.05,.03,.03,.03,.53,0,.006),[F.WHITE,K.plate(K.rect(.1,.1,.01),{z0:.15,z1:.1535}).moved(0,.24,0)],[F.RED,K.plate([[-.03,.24],[0,.21],[.03,.24],[0,.27]],{z0:.1535,z1:.1542})],
    turned(F.BLACK,[[.153,.08],[.1545,.082],[.1545,.095],[.153,.097]],0,0,0,n)]:[])]
const bottles=n=>[0,1].flatMap(k=>[-.66,-.22,.22,.66].flatMap((x,i)=>K.place(bottle(k?F.ORANGE:i%3?F.BLUE:F.GREY,n),{at:[x,.11+k*.7,-.02],yaw:i*.35-.5})))
export function cage(){
  const parts=[...bottles(18),prism(F.DARK_STEEL,1.98,.7,1.47,1.52,{bevel:.012}),soft(F.DARK_STEEL,1.94,.05,.66,0,.075,0,.008),crate(F.GALVANISED,1.86,.02,.6,0,.795,0)]
  for(const x of [-.94,.94])for(const z of [-.3,.3])parts.push(prism(F.DARK_STEEL,.05,.05,0,1.48,{r:.006,x,z}),prism(F.STEEL,.12,.12,0,.012,{r:.01,x,z}))
  const mesh=(w,h,o)=>K.meshGrille({w,h,pitch:.075,r:.0026,frame:.018,dark:false,finish:F.GALVANISED,rim:F.DARK_STEEL,...o})
  for(const s of [-1,1])parts.push(...mesh(.9,1.34,{at:[s*.464,.78,.315]}),...mesh(.58,1.34,{at:[s*.95,.78,0],out:[s,0,0]}))
  parts.push(...mesh(1.82,1.34,{at:[0,.78,-.32],out:[0,0,-1]}),...[-1,1].flatMap(s=>[.35,1.2].flatMap(y=>K.hinge({kind:'heavy',h:.09,leaf:.12,at:[s*.92,y,.33]}))),
    soft(F.STEEL,.2,.03,.02,0,.8,.345,.004),...K.padlock({w:.05,at:[0,.79,.37]}),...K.chain({from:[-.12,.86,.34],to:[.12,.86,.34],drop:.07,r:.004}),
    // No open flame, and a flammable gas diamond.
    panel(F.WHITE,.3,.3,-.46,1.12,.332,.336,{r:.02}),[F.RED,K.border(K.circle(.125,28),K.circle(.1,28),{z0:.336,z1:.3375}).moved(-.46,1.12,0)],[F.BLACK,K.plate(K.rect(.12,.022),{z0:.336,z1:.337}).moved(-.47,1.12,0)],
    ...K.place([crate(F.RED,.21,.024,.001,0,0,0,'f')],{at:[-.46,1.12,.338],roll:-.785}),...K.place([panel(F.RED,.2,.2,0,0,0,.004,{r:.01}),rim(F.WHITE,.18,.18,.007,0,0,.004,.005,{r:.008,bevel:.0004})],{at:[.46,1.12,.332],roll:.785}),
    [F.WHITE,K.plate([[-.03,-.05],[.03,-.05],[.045,-.01],[.025,.03],[.018,.01],[.003,.065],[-.018,.02],[-.03,.03],[-.042,-.01]],{z0:.336,z1:.3375}).moved(.46,1.115,0)])
  return parts
}
export function cageFar(){
  const parts=[...bottles(7),crate(F.DARK_STEEL,1.94,.06,.66,0,1.49,0),crate(F.DARK_STEEL,1.94,.1,.66,0,.05,0),crate(F.DARK_STEEL,1.9,1.4,.02,0,.76,-.31)]
  for(const x of [-.94,0,.94])parts.push(crate(F.DARK_STEEL,.05,1.5,.05,x,.75,.3))
  for(let i=1;i<10;i++)if(i!==5)parts.push(crate(F.GALVANISED,.014,1.42,.014,-.94+i*.188,.76,.31,'flr'))
  return parts
}

// ---- Ice and stacks of water ---------------------------------------------
export function iceBox(){
  const door=[panel(F.WHITE,.6,1.36,0,.95,.36,.392,{r:.02,bevel:.008}),rim(F.RUBBER,.61,1.37,.012,0,.95,.352,.362,{r:.02}),panel(F.BLUE,.5,.5,0,1.25,.392,.394,{r:.02}),
    // Three ice cubes on the door.
    ...[[-.09,1.17,.2],[.08,1.15,-.15],[0,1.32,.35]].flatMap(([x,y,a])=>K.place([panel(F.WHITE,.13,.13,0,0,0,.004,{r:.02}),panel(F.CERAMIC,.09,.09,.008,.008,.004,.0055,{r:.012,bevel:.0005}),crate(F.BLUE,.03,.006,.001,-.03,.045,.006,'f')],{at:[x,y,.394],roll:a})),
    ...K.hinge({h:.1,at:[-.3,.42,.37]}),...K.hinge({h:.1,at:[-.3,1.48,.37]})]
  const parts=[prism(F.BLACK,1.24,.7,0,.1),prism(F.WHITE,1.3,.72,.1,1.66,{r:.02,bevel:.01}),soft(F.BLUE,1.3,.24,.74,0,1.78,.01,.02),...K.louvre({w:1.1,h:.1,d:.014,screws:false,finish:F.DARK_STEEL,at:[0,.19,.36]}),
    ...K.place(door,{at:[-.31,0,0]}),...K.mirror(K.place(door,{at:[-.31,0,0]})),...[-1,1].flatMap(s=>K.grabHandle({w:.3,stand:.05,r:.012,at:[s*.05,.88,.392],roll:Math.PI/2})),
    soft(F.STEEL,.13,.03,.02,0,.7,.4,.004),...K.padlock({w:.04,at:[0,.695,.415]}),...K.place(K.fan({r:.12}),{at:[.65,1.0,-.1],out:[1,0,0]})]
  return parts
}
export const iceBoxFar=()=>[crate(F.WHITE,1.3,1.6,.72,0,.86,0),crate(F.BLACK,1.24,.1,.7,0,.05,0),crate(F.BLUE,1.3,.24,.74,0,1.78,.01),...[-.31,.31].map(x=>crate(F.BLUE,.5,.5,.004,x,1.25,.362,'f')),crate(F.GAP,.012,1.36,.004,0,.95,.361,'f')]
const flask=(n)=>[turned(F.CERAMIC,n>6?[[.036,0],[.041,.012],[.041,.1],[.037,.108],[.041,.116],[.041,.17],[.015,.24]]:[[.041,0],[.041,.17],[.015,.24]],0,0,0,n),turned(F.BLUE,[[.017,.243],[.017,.262],[0,.263]],0,0,0,n>6?8:5),
  ...(n>6?[turned(F.BLUE,[[.0415,.09],[.0425,.092],[.0425,.138],[.0415,.14]],0,0,0,n)]:[])]
// Packs of six in film on a pallet, a sack of charcoal, canisters of screenwash.
// What stands in the middle of the lower layers cannot be seen.
function six(n,x,layer,z){
  const parts=[]
  for(let i=0;i<3;i++)for(let k=0;k<2;k++){
    const a=x+(i-1)*.086,b=z+(k-.5)*.086
    if(layer>1||Math.abs(a)>.32||Math.abs(b)>.28)parts.push(...K.place(flask(n),{at:[a,0,b]}))
  }
  if(n>6)parts.push(...K.place([rim(F.CERAMIC,.262,.176,.004,0,0,0,.06,{r:.04,bevel:.001})],{at:[x,.02,z],out:[0,1,0]}))
  return parts
}
export function crates(n=7){
  const parts=[]
  for(let i=0;i<7;i++)parts.push(crate(F.WOOD,.1,.02,.8,-.8+i*.2667,.13,0,n>6?'fblrud':'fu'))
  for(const z of [-.35,0,.35])parts.push(crate(F.WOOD,1.7,.022,.1,0,.109,z,'fblrd'),...[-.78,0,.78].map(x=>crate(F.WOOD,.14,.08,.1,x,.058,z)),crate(F.WOOD,1.7,.018,.1,0,.009,z))
  for(let layer=0;layer<3;layer++){
    if(layer)parts.push(crate(F.CREAM,.86,.006,.74,-.39,.14+layer*.27-.004,0))
    for(let i=0;i<3;i++)for(let k=0;k<4;k++)if(layer<2||i<2&&k>0)parts.push(...K.place(six(n,(i-1)*.275,layer,(k-1.5)*.182),{at:[-.39,.14+layer*.27,0]}))
  }
  for(let layer=0;layer<3;layer++)for(let i=0;i<2;i++)for(let k=0;k<3-(layer>1?1:0);k++)
    parts.push(...K.place(n>6?canister():[crate(F.BLUE,.19,.25,.21,0,.125,0),crate(F.WHITE,.12,.12,.002,0,.12,.106,'f')],{at:[.3+i*.24,.14+layer*.272,(k-1+(layer>1?.5:0))*.235],yaw:(k*7+i*3+layer)%5*.05-.1}))
  parts.push(...K.place(sack(n),{at:[.72,.14,.1],yaw:1.45,pitch:-.1}))
  return parts
}
const canister=()=>[prism(F.BLUE,.19,.21,0,.2,{r:.03,bevel:.022}),soft(F.BLUE,.16,.05,.05,-.005,.225,-.02,.014),turned(F.WHITE,[[.02,.19],[.02,.226],[.025,.228],[.025,.25],[0,.252]],.05,0,.05,12),panel(F.WHITE,.13,.12,0,.1,.104,.1065,{r:.01}),crate(F.RED,.1,.03,.001,0,.128,.107,'f'),crate(F.BLUE,.09,.006,.001,0,.09,.107,'f'),crate(F.BLUE,.09,.006,.001,0,.075,.107,'f')]
const sack=n=>[[F.CREAM,K.cup(.4,.62,.09,{e:.35,p:2.2,n:n>6?20:8,rings:n>6?5:2}).moved(0,.31,0)],...K.place([[F.CREAM,K.cup(.4,.62,.09,{e:.35,p:2.2,n:n>6?20:8,rings:n>6?5:2}).moved(0,.31,0)]],{yaw:Math.PI}),panel(F.BLACK,.26,.3,0,.32,.082,.092,{r:.02}),crate(F.RED,.22,.06,.002,0,.4,.0925,'f')]

// ---- In the ground -------------------------------------------------------
// Kerb stones around an island, a metre each, with a worn yellow edge.
export function island(){
  const parts=[],l=10.6,d=1.04,stone=(n,at,yaw)=>{
    const o=[[-.07,0],[.07,0],[.07,.13],[.062,.16],[.045,.178],[.02,.186],[-.07,.186]]
    const solid=K.place([[F.CONCRETE,K.plate(o,{z0:.004,z1:n-.004,back:true,crease:.9})]],{at:[-n/2,0,0],out:[1,0,0],up:[0,1,0],scale:[-1,1,1]})
    const paint=[[.0712,.05],[.0712,.13],[.0632,.1612],[.0458,.1794],[.02,.1874],[.0,.1874]]
    const coat=K.place([[F.YELLOW,K.plate([...paint,...paint.slice().reverse().map(([x,y])=>[x-.004,y-.003])],{z0:.01,z1:n-.01,crease:.9})]],{at:[-n/2,0,0],out:[1,0,0],up:[0,1,0],scale:[-1,1,1]})
    parts.push(...K.place([...solid,...coat],{at,yaw}))
  }
  for(const s of [-1,1]){
    for(let i=0;i<10;i++)stone(l/10,[-l/2+(i+.5)*l/10,0,s*(d/2-.02)],s>0?0:Math.PI)
    stone(d-.14,[s*(l/2-.02),0,0],s>0?Math.PI/2:-Math.PI/2)
  }
  return parts
}
// An iron cover in a painted collar: raised studs, two lift holes, a seal.
export function lid(){
  const studs=[]
  for(let i=-4;i<=4;i++)for(let k=-4;k<=4;k++)if(Math.hypot(i,k)<4.4&&(i||Math.abs(k)!==3))studs.push(crate(F.DARK_STEEL,.044,.044,.006,i*.078,k*.078,.041,'flrud'))
  return K.place([[F.TINT,K.border(K.circle(.56,32),K.circle(.45,32),{z0:0,z1:.022,bevel:.006})],[F.STEEL,K.border(K.circle(.452,32),K.circle(.405,32),{z0:0,z1:.036,bevel:.005})],[F.GAP,K.disc(.41,0,.024,32)],
    [F.DARK_STEEL,K.disc(.392,0,.038,32)],...studs,...[-1,1].flatMap(s=>[panel(F.GAP,.07,.03,0,s*.234,.038,.0386,{r:.012}),...K.bolt({r:.014,at:[s*.428,0,.036]}),...K.bolt({r:.014,at:[0,s*.428,.036]})])],{out:[0,1,0]})
}
// A channel with a cast grate across the slab.
export function drain(){
  const parts=[crate(F.GAP,8.78,.01,.24,0,.034,0,'u'),...[-1,1].map(s=>soft(F.STEEL,8.8,.03,.024,0,.036,s*.13,.004))]
  for(let i=0;i<110;i++)parts.push(crate(F.DARK_STEEL,.034,.012,.236,-4.36+i*.08,.044,0,'lru'))
  for(let i=0;i<=11;i++)parts.push(crate(F.DARK_STEEL,.05,.014,.236,-4.4+i*.8,.045,0,'lru'))
  return parts
}
