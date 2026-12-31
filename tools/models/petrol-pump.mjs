import {F,K,crate,panel,pipe,prism,rim,soft,twice} from './petrol-tools.mjs'

// The fuel dispenser. One face is modelled and set twice. Beyond the close-up
// distance the same things are drawn from a few sharp boxes.
export const GRADES=[[-.27,F.GREEN],[0,F.BLACK],[.27,F.YELLOW]]
const HEAD=.22,BOOT=[1.075,.225]
// From the butt of each nozzle down, along the ground and up to the head.
const hoses=[
  [[-.27,.815,.345],[-.285,.62,.41],[-.35,.4,.425],[-.47,.31,.37],[-.585,.45,.27],[-.62,.95,.17],[-.59,1.42,.12],[-.52,1.6,.1]],
  [[0,.815,.345],[.03,.55,.44],[.16,.33,.47],[.36,.25,.45],[.56,.36,.37],[.655,.8,.27],[.64,1.3,.21],[.52,1.5,.19]],
  [[.27,.815,.345],[.285,.65,.4],[.34,.47,.4],[.45,.41,.33],[.56,.54,.23],[.6,.98,.12],[.575,1.44,.07],[.52,1.62,.06]]
]

// An automatic nozzle that hangs in its boot, spout up, and its boot.
function nozzle(cover){
  return [
    pipe(F.ALUMINIUM,K.curve([[0,.045,.078],[0,.1,.07],[0,.14,.045],[0,.15,.012]],5),.0105,{n:12}),
    ...[0,1,2,3].map(i=>[F.RUBBER,K.tubeMesh([[0,.03+i*.011,.0815],[0,.0355+i*.011,.0805],[0,.041+i*.011,.0795]],t=>t===.5?.029-i*.003:.021-i*.002,{n:12})]),
    [cover,K.tubeMesh(K.curve([[0,.034,.08],[0,-.02,.088],[0,-.085,.1],[0,-.15,.108],[0,-.2,.112]],4),t=>.033-.012*Math.min(1,t*1.7),{n:14,caps:'round'})],
    pipe(F.BLACK,K.curve([[0,-.012,.112],[0,-.03,.155],[0,-.1,.176],[0,-.172,.164],[0,-.2,.122]],5),.0085,{n:8}),
    pipe(F.STEEL,K.curve([[0,-.02,.12],[0,-.05,.14],[0,-.15,.15]],4),.0065,{n:6,caps:'round'}),
    [F.STEEL,K.tubeMesh([[0,-.2,.112],[0,-.212,.113],[0,-.214,.113],[0,-.232,.115],[0,-.234,.115],[0,-.262,.12]],t=>t>.25&&t<.7?.021:.0165,{n:12})],
    soft(F.WHITE,.03,.05,.004,0,-.055,.13,.001)
  ]
}
function boot(){
  const outer=K.rect(.2,.31,.032,4),inner=K.rect(.148,.255,.024,4)
  return [
    [F.PLASTIC,K.border(outer,inner,{z0:0,z1:.062,bevel:.009})],[F.GAP,K.plate(inner,{z0:0,z1:.005})],
    soft(F.STEEL,.05,.012,.03,0,.118,.02,.003),
    ...[-1,1].flatMap(x=>[-1,1].flatMap(y=>K.screw({r:.0055,at:[x*.086,y*.141,.06]})))
  ]
}
function terminal(){
  const x=.36,z=HEAD,keys=[]
  for(let i=0;i<3;i++)for(let k=0;k<4;k++)keys.push(soft(k===3&&i!==1?i?F.GREEN:F.RED:F.STEEL,.023,.016,.008,x+(i-1)*.031,1.505-k*.0225,z+.018,.002))
  return [
    panel(F.GLOSS_BLACK,.2,.37,x,1.5,z,z+.014,{r:.016,bevel:.005}),
    rim(F.STEEL,.152,.098,.01,x,1.61,z+.013,z+.02),panel(F.SCREEN,.13,.076,x,1.61,z+.013,z+.0155),
    panel(F.DARK_STEEL,.112,.1,x,1.472,z+.013,z+.017,{r:.008}),...keys,
    soft(F.PLASTIC,.12,.034,.03,x,1.391,z+.02,.009),crate(F.GAP,.088,.005,.002,x,1.391,z+.0355,'f'),
    soft(F.GREEN,.012,.005,.003,x+.048,1.4,z+.036,.001),
    rim(F.STEEL,.12,.03,.008,x,1.343,z+.013,z+.021,{r:.005}),crate(F.GAP,.1,.012,.002,x,1.343,z+.015,'f'),
    crate(F.WHITE,.062,.03,.0015,x-.006,1.329,z+.024,'fblrd'),
    // Contactless reader: a disc with the waves of the usual pictogram.
    ...[.008,.014,.02].map(r=>pipe(F.WHITE,K.arc(r,-.8,.8,5,[x+.062,1.41,z+.0155]),.0012,{n:4,caps:false}))
  ]
}
function screenPart(){
  const x=-.105,z=HEAD
  return [
    rim(F.GLOSS_BLACK,.63,.35,.048,x,1.5,z,z+.026,{r:.03,bevel:.009,n:4}),rim(F.STEEL,.65,.37,.011,x,1.5,z,z+.012,{r:.034,n:4}),
    crate(F.GLOSS_BLACK,.53,.008,.004,x,1.497,z+.012,'fud'),
    ...[-1,1].flatMap(s=>[-1,1].flatMap(t=>K.screw({r:.006,at:[x+s*.292,1.5+t*.152,z+.025]}))),
    ...K.perforated({w:.1,h:.05,pitch:.011,finish:F.DARK_STEEL,at:[-.415,1.262,z+.002]})
  ]
}
// The doors below: gap, hinges, locks, vents, brand panel, plates and labels.
function cabinet(){
  const z=.24,label=(finish,w,h,x,y)=>panel(finish,w,h,x,y,z+.012,z+.0135,{r:.004,bevel:.0005})
  const lines=(x,y,n,w,finish=F.BLACK)=>Array.from({length:n},(_,i)=>crate(finish,w*(i%3===1?.7:1),.0035,.0006,x-(i%3===1?w*.15:0),y-i*.0085,z+.014,'f'))
  return [
    [F.WHITE,K.plate(K.rect(.94,.8,.02,3),{z0:0,z1:z,bevel:.012}).moved(0,.52,0)],
    panel(F.GAP,.876,.752,0,.52,z-.001,z+.001),panel(F.WHITE,.864,.74,0,.52,z,z+.012,{r:.014,bevel:.005}),
    rim(F.ALUMINIUM,.656,.47,.012,0,.575,z+.011,z+.022,{r:.02}),panel(F.TINT,.634,.448,0,.575,z+.011,z+.022,{r:.012,bevel:.004}),
    ...K.louvre({w:.46,h:.075,blades:5,d:.012,frame:.01,screws:false,finish:F.GALVANISED,at:[0,.235,z+.012]}),
    ...[.27,.79].flatMap(y=>K.hinge({h:.09,at:[-.436,y,z+.008],finish:F.STEEL})),
    ...[.3,.74].flatMap(y=>[[F.CHROME,K.disc(.017,z+.01,z+.019,18).moved(.385,y,0)],crate(F.GAP,.0035,.016,.002,.385,y,z+.0195,'f')]),
    ...[-1,1].flatMap(s=>[.17,.86].flatMap(y=>K.screw({r:.0065,at:[s*.405,y,z+.012]}))),
    // Flammable: a red diamond with a flame. Beside it the calibration plate.
    ...K.place([panel(F.RED,.084,.084,0,0,0,.0015,{r:.006,bevel:.0004}),rim(F.WHITE,.074,.074,.003,0,0,.0014,.002,{r:.004,bevel:.0002})],{at:[-.375,.375,z+.012],roll:Math.PI/4}),
    [F.WHITE,K.plate([[-.012,-.016],[.012,-.016],[.017,0],[.009,.012],[.006,.004],[.001,.026],[-.007,.01],[-.012,.012],[-.016,0]],{z0:.002,z1:.0026}).moved(-.375,.378,z+.012)],
    label(F.ALUMINIUM,.09,.055,.385,.42),...lines(.385,.436,4,.066),
    label(F.YELLOW,.09,.064,-.38,.56),...lines(-.38,.578,5,.07),
    label(F.WHITE,.07,.1,.385,.55),...lines(.385,.588,9,.05)
  ]
}
function face(){
  const [y,z]=BOOT
  return [
    ...cabinet(),
    [F.PLASTIC,K.plate(K.rect(.95,.74,.03,4),{z0:0,z1:HEAD,bevel:.014}).moved(0,1.36,0)],
    panel(F.TINT,.96,.085,0,.965,0,.262,{r:.012,bevel:.01}),crate(F.CHROME,.94,.007,.004,0,.926,.262),
    ...screenPart(),...terminal(),
    ...GRADES.flatMap(([x,cover])=>[
      ...K.place([...boot(),...nozzle(cover)],{at:[x,y,z]}),
      panel(cover,.196,.05,x,1.262,HEAD,HEAD+.014,{r:.01,bevel:.004})
    ]).filter(([f,m])=>m.v.length),
    ...hoses.flatMap(path=>{
      const line=K.curve(path,6),[a,b]=[line[2],line[4]],top=path.at(-1)
      return [pipe(F.RUBBER,line,.0155,{n:9,caps:false}),[F.STEEL,K.tubeMesh([a,b],.0195,{n:10})],
        pipe(F.DARK_STEEL,K.curve([path.at(-2),[top[0]*1.03,top[1]-.03,top[2]],top],3).slice(2),.021,{n:10})]
    }),
    ...[[-.5,1.6,.1],[.5,1.5,.19],[.5,1.62,.06]].map(([x,h,d])=>soft(F.PLASTIC,.07,.075,.07,x,h+.03,d,.014))
  ]
}
function side(){
  return [
    soft(F.WHITE,.008,.68,.36,.472,.52,0,.003),crate(F.GAP,.002,.7,.006,.4715,.52,.1845),crate(F.GAP,.002,.7,.006,.4715,.52,-.1845),
    soft(F.DARK_STEEL,.008,.42,.3,.476,1.37,0,.003),...[-1,1].flatMap(s=>[.23,.81].flatMap(y=>K.screw({r:.006,at:[.476,y,s*.155],out:[1,0,0]}))),
    ...K.louvre({w:.22,h:.13,d:.012,frame:.012,screws:false,finish:F.DARK_STEEL,at:[.48,1.3,0],out:[1,0,0]})
  ]
}
export function pump(){
  return [
    prism(F.DARK_STEEL,.98,.56,0,.1,{r:.02,bevel:.012}),prism(F.BLACK,.93,.5,.1,.14),
    ...[-1,1].flatMap(x=>[-1,1].flatMap(z=>K.bolt({r:.016,at:[x*.455,.1,z*.245],out:[0,1,0]}))),
    ...twice([...face(),...side()]),
    prism(F.TINT,1.02,.56,1.71,1.845,{r:.035,bevel:.018}),prism(F.GAP,.95,.5,1.7,1.712),
    crate(F.CHROME,1.0,.006,.565,0,1.728,0),
    ...K.fin({l:.12,h:.045,w:.05,at:[.36,1.845,0]})
  ]
}
export function pumpFar(){
  const half=[
    crate(F.TINT,.634,.448,.02,0,.575,.252,'flrud'),crate(F.DARK_STEEL,.2,.37,.012,.36,1.5,.226,'flrud'),
    crate(F.SCREEN,.13,.076,.002,.36,1.61,.234,'f'),
    ...GRADES.flatMap(([x,cover])=>[crate(F.BLACK,.2,.31,.06,x,1.075,.255,'flrud'),crate(cover,.05,.22,.06,x,1.01,.33,'flrud'),crate(cover,.196,.05,.012,x,1.262,.228,'f')]),
    ...hoses.map(path=>[F.RUBBER,K.tubeMesh(path,.0165,{n:4,caps:false})])
  ]
  return [crate(F.BLACK,.98,.12,.56,0,.06,0),crate(F.WHITE,.94,.82,.49,0,.52,0),crate(F.TINT,.96,.085,.524,0,.965,0),
    crate(F.BLACK,.95,.74,.44,0,1.36,0),crate(F.TINT,1.02,.135,.56,0,1.7775,0),...twice(half)]
}
