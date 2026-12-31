import {F,K,Mesh,crate,dice,panel,pipe,prism,rim,soft,turned} from './petrol-tools.mjs'

// What the shop sells. A thing stands with its foot at the origin and shows
// its front to +Z. `fine` is for the close-up, otherwise boxes will do.
const TONES=[F.RED,F.YELLOW,F.BLUE,F.GREEN,F.WHITE,F.ORANGE,F.CREAM,F.BLACK]
const pick=(r,list)=>list[Math.min(list.length-1,Math.floor(r()*list.length))]

function bottle(r,w,h,fine){
  const body=pick(r,[F.AMBER_LENS,F.RED_LENS,F.GREEN,F.WINDOW,F.BLUE,F.ORANGE,F.CERAMIC]),label=pick(r,TONES),cap=pick(r,TONES),a=w*.46
  if(!fine)return [crate(body,a*1.8,h*.7,a*1.8,0,h*.35,0,'flru'),crate(label,a*1.84,h*.25,a*1.84,0,h*.38,0,'flr'),crate(cap,a*.7,h*.3,a*.7,0,h*.85,0,'flru')]
  return [turned(body,[[a*.9,0],[a,h*.05],[a,h*.56],[a*.8,h*.68],[a*.36,h*.86],[a*.36,h*.92]],0,0,0,8),[label,K.spin([[a*1.03,h*.2],[a*1.03,h*.5]],8)],turned(cap,[[a*.42,h*.91],[a*.42,h],[0,h]],0,0,0,7)]
}
function can(r,w,h,fine){
  const tone=pick(r,TONES),a=w*.47
  if(!fine)return [crate(tone,a*1.8,h,a*1.8,0,h/2,0,'flru')]
  return [turned(tone,[[a*.88,h*.03],[a,h*.08],[a,h*.9],[a*.84,h*.97]],0,0,0,8),[F.ALUMINIUM,K.spin([[a*.86,h*.965],[a*.8,h],[0,h*.985]],8)],[pick(r,TONES),K.spin([[a*1.02,h*.35],[a*1.02,h*.62]],8)]]
}
function carton(r,w,h,fine){
  const tone=pick(r,TONES),ink=pick(r,TONES.filter(t=>t!==tone)),d=.07+r()*.06
  return [crate(tone,w*.92,h,d,0,h/2,-d/2+.05,'flru'),crate(ink,w*.7,h*.3,.002,0,h*.62,.0512,'f'),...(fine?[crate(pick(r,TONES),w*.36,h*.18,.002,w*.12,h*.25,.0512,'f'),crate(ink,w*.6,h*.03,.001,0,h*.4,.0512,'f')]:[])]
}
// A crisp packet: a pillow with flat crimped ends.
function bag(r,w,h,fine){
  const tone=pick(r,TONES),ink=pick(r,TONES.filter(t=>t!==tone))
  if(!fine)return [crate(tone,w*.9,h,.05,0,h/2,0,'flru')]
  const bulge=(u,v)=>.036*Math.sqrt(Math.max(0,(1-u*u)*(1-v**4)))+.003,m=new Mesh(),n=5
  const at=(i,k)=>{const u=-1+2*i/n,v=-1+2*k/n;return [u*w*.46,h*(.5+v*.5),bulge(u,v)]}
  for(let i=0;i<n;i++)for(let k=0;k<n;k++){
    const p=[at(i,k),at(i+1,k),at(i+1,k+1),at(i,k+1)],normal=q=>K.minus(q,[0,h*.5,-.09]),unit=v=>{const l=K.length(v);return v.map(x=>x/l)}
    m.quad(...p.map(q=>[...q,...unit(normal(q)),q[0],q[1],q[0],q[1]]))
  }
  return [[tone,m],crate(ink,w*.5,h*.26,.004,0,h*.56,.037,'f'),crate(F.ALUMINIUM,w*.92,.012,.006,0,h-.006,0,'fu')]
}
const kinds={bottle:[bottle,.075,.1],can:[can,.066,.08],carton:[carton,.12,.24],bag:[bag,.15,.2]}
// One row on a shelf, `h` metres high at most: runs of the same thing.
export function row(r,width,h,fine,kind){
  const parts=[]
  for(let x=-width/2+.02;x<width/2-.08;){
    const [make,lo,hi]=kinds[kind??pick(r,Object.keys(kinds))],w=r(lo,hi),tall=h*r(.68,.94),n=1+Math.floor(r()*4),seed=Math.floor(r()*1e6)
    for(let i=0;i<n&&x+w<width/2;i++,x+=w)parts.push(...K.place(make(dice(seed),w,tall,fine),{at:[x+w/2,0,r(-.012,.012)],yaw:fine?r(-.12,.12):0}))
    x+=.012
  }
  return parts
}
const tags=(r,width,y,z)=>{
  const parts=[soft(F.WHITE,width,.034,.008,0,y,z,.002)]
  for(let x=-width/2+.1;x<width/2-.06;x+=r(.13,.26))parts.push(crate(pick(r,[F.YELLOW,F.YELLOW,F.RED,F.CREAM]),.055,.027,.002,x,y,z+.005,'f'))
  return parts
}

// Coolers along the back wall: frames, handles, wire shelves, rows of drinks.
export function cooler(fine){
  const r=dice(911),w=3.2,parts=[crate(F.BLACK,w,.17,.42,0,.085,.24,'fu'),crate(F.TINT,w,.2,.2,0,2.32,.2,'fud')]
  for(let k=0;k<5;k++){
    const y=.19+k*.405
    parts.push(...K.place(row(r,w-.1,.33,fine,k===4?'can':'bottle'),{at:[0,y+.012,.3]}))
    if(fine)parts.push(...K.place(row(r,w-.1,.3,false,'bottle'),{at:[0,y+.012,.21]}))
    parts.push(crate(F.WHITE,w-.06,.012,.3,0,y,.24,'fud'))
    if(fine)parts.push(...tags(r,w-.1,y,.392))
  }
  for(let i=0;i<=4;i++)parts.push(crate(F.BLACK,.05,2.04,.05,-w/2+.025+i*(w-.05)/4,1.2,.42,'fblr'))
  for(const y of [.2,2.2])parts.push(crate(F.BLACK,w,.05,.05,0,y,.42,'fud'))
  if(!fine)return parts
  for(let i=0;i<4;i++){
    const x=-w/2+.025+(i+.5)*(w-.05)/4
    parts.push(rim(F.BLACK,.74,1.98,.032,x,1.2,.43,.462,{r:.01}),rim(F.RUBBER,.75,1.99,.01,x,1.2,.424,.434,{r:.01}),...K.grabHandle({w:.42,stand:.045,r:.011,finish:F.CHROME,at:[x+(i%2?-.33:.33),1.25,.462],roll:Math.PI/2}),
      crate(F.LAMP,.018,1.9,.012,x+(i%2?.345:-.345),1.2,.41,'flr'),panel(F.WHITE,.1,.06,x-(i%2?-.2:.2),1.94,.44,.441,{r:.006,bevel:.0002}))
  }
  return [...parts,...K.louvre({w:3,h:.11,d:.012,frame:.012,screws:false,finish:F.DARK_STEEL,at:[0,.09,.45]})]
}
// A shelf in the middle of the shop, stocked on both sides.
export function shelf(fine){
  const r=dice(407),w=2.7,parts=[crate(F.CREAM,w,1.34,.03,0,.74,0,'fbu'),crate(F.DARK_STEEL,w,.12,.6,0,.06,0,'fblru')]
  for(const s of [0,Math.PI]){
    const side=[]
    for(const [y,z,h,kind] of [[.125,.2,.33],[.51,.165,.3,'carton'],[.88,.14,.26,'bag'],[1.2,.12,.2,'can']]){
      side.push(...K.place(row(r,w-.1,h,fine,kind),{at:[0,y+.01,z+.05]}),crate(F.CREAM,w-.02,.016,z*1.4,0,y,z*.72,'fud'))
      if(fine)side.push(...tags(r,w-.04,y,z*1.42))
    }
    parts.push(...K.place(side,{yaw:s}))
  }
  for(const x of [-1,1])parts.push(...fine?[prism(F.CREAM,.035,.05,.1,1.44,{r:.006,bevel:.002,x:x*(w/2-.018)}),
    ...K.place([panel(F.TINT,.5,1.1,0,.75,0,.012,{r:.03}),...[.4,.62,.84,1.06].flatMap((y,k)=>K.place(row(dice(31+k),.42,.17,true,'bag'),{at:[0,y,.06]}))],{at:[x*w/2,0,0],yaw:x*Math.PI/2})]:[crate(F.CREAM,.035,1.34,.05,x*(w/2-.018),.75,0)])
  return K.gather(parts)
}
// Counter with till, card machine, coffee, sweets and a glass case.
export function counter(fine){
  const parts=[crate(F.WOOD,.62,.94,2.16,.01,.47,0),crate(F.BLACK,.74,.045,2.24,0,.985,0),crate(F.TINT,.02,.6,2.0,-.31,.55,0,'lfbud')],top=1.0075
  if(!fine)return [...parts,crate(F.BLACK,.3,.28,.36,.05,1.15,-.5),crate(F.STEEL,.34,.34,.4,.08,1.18,.62)]
  const r=dice(77),front=out=>K.place(out,{at:[-.32,0,0],yaw:-Math.PI/2})
  parts.push(...front([...[-.68,0,.68].map(x=>rim(F.WOOD,.64,.8,.05,x,.52,0,.016,{r:.012})),...[.2,.42,.64].flatMap(y=>[...K.place(row(r,2,.16,true,'carton'),{at:[0,y,.07]}),crate(F.STEEL,2.04,.01,.13,0,y-.006,.06,'fud'),crate(F.STEEL,2.04,.03,.004,0,y+.012,.125,'fb')])]),
    ...K.place([panel(F.BLACK,.36,.26,0,.2,-.012,.012,{r:.014,bevel:.004}),panel(F.SCREEN,.32,.21,0,.2,.012,.0135),crate(F.BLUE,.3,.03,.001,0,.285,.0142,'f'),...[0,1,2,3].flatMap(i=>[0,1,2].map(k=>panel(pick(r,TONES),.055,.04,-.11+i*.072,.135+k*.052,.0137,.0145,{r:.006,bevel:.0002}))),
      [F.BLACK,K.tubeMesh([[0,.1,-.02],[0,0,-.05]],.02,{n:10})],soft(F.BLACK,.24,.02,.2,0,.01,-.04,.006)],{at:[.06,top,-.5],yaw:Math.PI/2}),
    ...K.place([soft(F.BLACK,.085,.03,.17,0,.05,0,.008),crate(F.SCREEN,.06,.002,.05,0,.067,-.045,'u'),...[0,1,2].flatMap(i=>[0,1,2].map(k=>crate(F.WHITE,.014,.004,.012,-.02+i*.02,.067,.005+k*.018,'uflr')))],{at:[-.2,top,-.18],yaw:-1.7,pitch:.3}),
    soft(F.STEEL,.4,.46,.42,.1,top+.23,.72,.02))
  const machine=[panel(F.BLACK,.36,.17,0,.33,0,.014,{r:.02}),panel(F.SCREEN,.12,.07,-.08,.34,.014,.0155),...[.03,.075,.12].map(x=>[F.CHROME,K.disc(.014,.014,.022,12).moved(x,.34,0)]),soft(F.CHROME,.05,.05,.07,-.07,.2,.03,.01),soft(F.CHROME,.05,.05,.07,.07,.2,.03,.01),
    soft(F.DARK_STEEL,.34,.02,.12,0,.02,.06,.004),turned(F.WHITE,[[.024,0],[.034,.085],[.036,.087],[.032,.087]],-.07,.03,.06,12),turned(F.WHITE,[[.024,0],[.034,.085],[.036,.087],[.032,.087]],.07,.03,.06,12)]
  parts.push(...K.place(machine,{at:[-.1,top,.72],yaw:-Math.PI/2}),...K.place([crate(F.CREAM,.4,.008,.24,0,.004,0),...[0,1,2].flatMap(k=>[crate(F.STEEL,.4,.05,.006,0,.03+k*.05,.11-k*.09,'fb'),...K.place(row(r,.38,.09,true,'carton'),{at:[0,.012+k*.045,.06-k*.09]})])],{at:[-.18,top,.2],yaw:-Math.PI/2}))
  return parts
}
