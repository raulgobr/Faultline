import {Model,F,TAU,CLOTH,SECOND,WHITE,WOOD,HARD,METAL,curve,numbers} from './rooms-kit.mjs'

// Everything one sits or lies on.
const rim=(cx,cz,w,d,y,r=.06,n=5)=>{
  const out=[]
  for(let q=0;q<4;q++)for(let i=0;i<=n;i++){
    const a=(q+i/n)*TAU/4,m=(q+.5)*TAU/4
    out.push([cx+Math.sign(Math.sin(m))*(w/2-r)+Math.sin(a)*r,typeof y==='function'?y(Math.sin(a),Math.cos(a)):y,cz+Math.sign(Math.cos(m))*(d/2-r)+Math.cos(a)*r])
  }
  return [...out,out[0]]
}
// A cushion with a piped seam: both halves bulge away from it.
export function cushion(m,f,x,y,z,w,h,d,q=0,{belly=.35,r=.07,piping=true,n=10}={}){
  return m.put(x,y,z,q,()=>{
    const k=m.n(n,4),half=s=>m.skin(f,k,k,(u,v)=>{
      const a=2*u-1,b=2*v-1,edge=Math.max(Math.abs(a),Math.abs(b)),round=Math.hypot(a,b)
      // The square runs into rounded corners.
      const pull=1-.10*Math.max(0,round-1)
      const lift=h/2*(Math.pow(Math.max(0,1-Math.pow(edge,5)),.42)*(1-belly)+belly*(1-a*a)*(1-b*b)*1.15)
      return [a*w/2*pull,s*lift,b*d/2*pull]
    },{way:[0,s,0]})
    half(1);half(-1)
    if(piping&&m.fine)m.bar(f,.0055,rim(0,0,w*.985,d*.985,0,r,3),5,{ends:false})
  })
}
export function officeChair(m){
  for(let i=0;i<5;i++)m.put(0,0,0,i/5*TAU+.2,()=>{
    m.bar(F.PLASTIC,[.03,.024,.017],[[0,.115,.03],[0,.1,.16],[0,.078,.292]],m.n(8,5),{flat:1.25})
    m.drum(F.DARK_STEEL,0,.05,.292,.006,.03,6)
    for(const s of [-1,1])m.put(s*.0135,.03,.3,[0,0,TAU/4],()=>m.drum(F.PLASTIC,0,-.0085,0,.0285,.017,m.n(12,8)))
    if(m.fine)m.pad(F.PLASTIC,0,.047,.3,.044,.03,.042,.012,1)
  })
  m.drum(F.PLASTIC,0,.085,0,.045,.06,14,.04).drum(F.PLASTIC,0,.145,0,.032,.13,12,.028).drum(METAL,0,.27,0,.0145,.13,12)
  m.board(F.PLASTIC,0,.407,-.01,.2,.035,.26,.01)
  if(m.fine){
    // Levers for height and tilt, and the wheel of the spring.
    m.bar(F.DARK_STEEL,.0055,[[.08,.405,.03],[.24,.4,.05]],6).pad(F.PLASTIC,.268,.4,.054,.06,.012,.028,.006,1)
    m.bar(F.DARK_STEEL,.005,[[-.08,.405,-.04],[-.235,.402,-.05]],6).pad(F.PLASTIC,-.26,.402,-.053,.05,.012,.024,.006,1)
    m.put(0,.4,.13,[TAU/4,0,0],()=>m.drum(F.PLASTIC,0,0,0,.026,.05,10))
  }
  // Seat: a shell and a cushion that rolls down over its front edge.
  const seat=(u,v,s)=>{
    const a=2*u-1,b=2*v-1,x=a*.25*(1-.1*Math.max(0,Math.hypot(a,b)-1)),z=.02+b*.24
    const edge=Math.pow(Math.max(0,1-Math.pow(Math.max(Math.abs(a),Math.abs(b)),6)),.45)
    const roll=-.05*Math.pow(Math.max(0,b-.35)/.65,2),dish=.012*(a*a)-.01*Math.exp(-((b+.2)**2)*4-a*a*3)
    return [x,.468+roll+(s>0?dish+.05*edge:-.028*edge),z]
  }
  const g=m.n(12,5)
  m.skin(CLOTH,g,g,(u,v)=>seat(u,v,1),{way:[0,1,0]}).skin(F.PLASTIC,m.n(8,4),m.n(8,4),(u,v)=>seat(u,v,-1),{way:[0,-1,0]})
  if(m.fine)m.bar(CLOTH,.0045,rim(0,.02,.488,.468,(s,c)=>.469-.05*Math.pow(Math.max(0,c-.35)/.65,2),.05,4),5,{ends:false})
  // Back: the frame behind, the cushion with its hollow for the spine.
  const back=(u,v,s)=>{
    const a=2*u-1,b=2*v-1,wide=.225*(1-.10*Math.max(0,b)-.06*Math.max(0,-b)),edge=Math.pow(Math.max(0,1-Math.pow(Math.max(Math.abs(a),Math.abs(b)),6)),.45)
    const y=.86+b*.275,lean=-.245-(y-.6)*.11+.03*Math.exp(-((y-.74)**2)*40)-.045*a*a*-1
    return [a*wide*(1-.08*Math.max(0,Math.hypot(a,b)-1)),y,lean+(s>0?.034*edge:-.014*edge)]
  }
  m.skin(CLOTH,g,m.n(14,6),(u,v)=>back(u,v,1),{way:[0,0,1]}).skin(F.PLASTIC,m.n(8,4),m.n(8,4),(u,v)=>back(u,v,-1),{way:[0,0,-1]})
  m.bar(F.PLASTIC,[.024,.024,.02],[[0,.41,-.1],[0,.44,-.285],[0,.74,-.292]],m.n(8,5),{flat:1.7})
  if(m.fine){
    m.put(0,.7,-.292,[TAU/4,0,0],()=>m.drum(F.PLASTIC,0,-.02,0,.022,.04,10))
    for(const y of [.68,.98])m.bar(CLOTH,.003,Array.from({length:9},(_,i)=>{const [x,h,z]=back(i/8*.96+.02,(y-.585)/.55,1);return [x,h,z+.001]}),4,{ends:false})
  }
  for(const s of [-1,1]){
    m.bar(F.PLASTIC,[.018,.016,.016,.015],[[s*.17,.415,0],[s*.27,.425,.0],[s*.288,.5,.005],[s*.288,.655,.02]],m.n(8,4),{flat:1.4})
    m.pad(F.PLASTIC,s*.285,.67,.04,.075,.03,.25,.014)
    if(m.fine)m.pad(METAL,s*.303,.55,.01,.008,.022,.016,.003,1)
  }
}
export function chair(m){
  const h=.45
  for(const s of [-1,1]){
    m.bar(WOOD,[.011,.015,.017],[[s*.2,0,.2],[s*.19,.25,.19],[s*.18,h,.178]],8)
    m.bar(WOOD,[.012,.017,.017,.015,.011],curve([[s*.2,0,-.235],[s*.183,h-.05,-.192],[s*.183,h+.05,-.192],[s*.186,.66,-.212],[s*.19,.875,-.255]],m.n(3,1)).filter((_,i,l)=>i%Math.ceil((l.length-1)/4)===0||i===l.length-1).slice(0,5),8)
    if(m.fine)m.bar(WOOD,.009,[[s*.193,.2,.19],[s*.196,.2,-.21]],6)
  }
  if(m.fine)m.bar(WOOD,.009,[[-.195,.2,.0],[.195,.2,.0]],6).board(WOOD,0,h-.035,.175,.34,.04,.018).board(WOOD,0,h-.035,-.18,.34,.04,.018)
  m.board(WOOD,0,h,0,.43,.026,.42,.008)
  cushion(m,CLOTH,0,h+.036,.008,.405,.05,.39,0,{r:.05,n:8})
  // Slats bend around the back of whoever sits here.
  for(const y of [.6,.72,.835]){
    const tall=y>.8?.072:.036,z=-.202-(y-.45)*.125,n=m.n(8,2)
    m.skin(WOOD,n,m.n(6,4),(u,v)=>{
      const a=2*u-1,t=v*TAU,bend=-.022*(1-a*a)
      return [a*.181,y+Math.sin(t)*tall/2*(Math.abs(Math.sin(t))>.7?1:.98),z+bend+Math.cos(t)*.0075]
    })
  }
}
export function stool(m){
  for(let i=0;i<4;i++){
    const a=(i+.5)/4*TAU,x=Math.sin(a),z=Math.cos(a)
    m.bar(F.DARK_STEEL,.011,[[x*.195,.012,z*.195],[x*.13,.71,z*.13]],8).drum(F.RUBBER,x*.195,0,z*.195,.015,.016,8)
  }
  const ring=(r,y,n=m.n(24,12))=>Array.from({length:n+1},(_,i)=>[Math.sin(i/n*TAU)*r,y,Math.cos(i/n*TAU)*r])
  m.bar(METAL,.008,ring(.178,.25),6,{ends:false}).bar(F.DARK_STEEL,.007,ring(.14,.6),6,{ends:false})
  m.drum(F.DARK_STEEL,0,.705,0,.16,.018,24)
  m.lathe(CLOTH,0,.722,0,[[.165,0],[.176,.012],[.178,.028],[.168,.044],[.13,.054],[.05,.0565],[.004,.057],[0,.057]],28)
  if(m.fine){m.bar(CLOTH,.004,ring(.1775,.735),5,{ends:false}).pad(CLOTH,0,.779,0,.024,.008,.024,.004,1);for(let i=0;i<6;i++)m.bar(CLOTH,.0022,[[0,.7805,0],[Math.sin(i/6*TAU)*.09,.7775,Math.cos(i/6*TAU)*.09],[Math.sin(i/6*TAU)*.165,.765,Math.cos(i/6*TAU)*.165]],4,{ends:false})}
}
// A pillow with four points and creases that run from them.
export function throwPillow(m,f,x,y,z,size,q,seed=1){
  const rnd=numbers(seed),a=rnd()*9,k=m.n(12,5)
  return m.put(x,y,z,q,()=>{
    for(const s of [1,-1])m.skin(f,k,k,(u,v)=>{
      const p=2*u-1,r=2*v-1,e=Math.max(Math.abs(p),Math.abs(r)),pinch=1-.13*(1-Math.abs(p*r))*e
      const t=.105*Math.pow(Math.max(0,(1-p*p)*(1-r*r)),.52)*(1+.10*Math.sin(p*7+a)*Math.sin(r*6+a*2))
      return [p*size/2*(Math.abs(r)>.5?1:pinch),r*size/2*(Math.abs(p)>.5?1:pinch),s*t]
    },{way:[0,0,s]})
  })
}
export function lounge(m,width,seats){
  const half=width/2,inner=(width-.34)/seats
  // Frame, a skirt with a seam, and feet that are turned.
  m.pad(CLOTH,0,.225,0,width-.05,.19,.82,.03).pad(CLOTH,0,.47,-.355,width-.1,.66,.15,.07)
  m.board(F.BLACK,0,.128,0,width-.12,.012,.76)
  for(const s of [-1,1])for(const z of [-.33,.33])
    m.put(s*(half-.12),0,z,[z>0?.09:-.09,0,s*-.09],()=>m.lathe(WOOD,0,0,0,[[0,0],[.013,0],[.013,0],[.021,.13],[.021,.13],[0,.13]],12))
  for(const s of [-1,1]){
    // Arms lean outwards and are rolled over at the top.
    const x=s*(half-.085),k=m.n(16,8)
    m.skin(CLOTH,k,m.n(8,3),(u,v)=>{
      const t=u*TAU,c=Math.cos(t),sn=Math.sin(t),p=(a,e)=>Math.sign(a)*Math.abs(a)**e,z=-.415+v*.85
      const y=.39+p(sn,.42)*.235,wide=.072+.014*Math.max(0,sn)
      return [x+p(c,.42)*wide+s*.006*Math.max(0,sn),y-.02*Math.max(0,sn)*v,z]
    })
    for(const v of [0,1])m.skin(CLOTH,m.n(12,6),1,(u,w)=>{
      const t=u*TAU,p=(a,e)=>Math.sign(a)*Math.abs(a)**e,sn=Math.sin(t)
      return [x+(p(Math.cos(t),.42)*(.072+.014*Math.max(0,sn))+s*.006*Math.max(0,sn))*w,.39+(p(sn,.42)*.235-.02*Math.max(0,sn)*v)*w,-.415+v*.85+(v?1:-1)*.012*(1-w)]
    },{way:[0,0,v?1:-1]})
    if(m.fine)m.bar(CLOTH,.005,Array.from({length:21},(_,i)=>{const t=i/20*TAU,p=(a,e)=>Math.sign(a)*Math.abs(a)**e,sn=Math.sin(t);return [x+p(Math.cos(t),.42)*(.073+.014*Math.max(0,sn)),.39+p(sn,.42)*.236-.02*Math.max(0,sn),.436]}),5,{ends:false})
  }
  for(let i=0;i<seats;i++){
    const x=(i-(seats-1)/2)*inner,tilt=(i%2-.5)*.02
    cushion(m,CLOTH,x,.4,.075,inner-.008,.17,.7,[.02,tilt,0],{belly:.3})
    m.put(x,.655,-.205,[-.17-TAU/4+Math.PI,0,tilt],()=>cushion(m,CLOTH,0,0,0,inner-.03,.2,.43,0,{belly:.45,r:.06}))
  }
}
export function sofa(m){
  lounge(m,2.1,3)
  throwPillow(m,SECOND,-.7,.655,-.02,.42,[-.32,.28,-.1],3)
  throwPillow(m,SECOND,.67,.665,-.045,.44,[-.3,-.24,.16],5)
  if(m.fine){
    throwPillow(m,WHITE,.4,.62,.03,.34,[-.42,-.1,-.1],8)
    // A blanket over one arm, with a fringe.
    const over=(u,v)=>{
      const t=(v-.5)*2,z=.02+u*.36+.012*Math.sin(t*5),wave=.006*Math.sin(u*19+t*3)
      const y=.643-.33*Math.pow(Math.abs(t),3.2),x=.965+Math.sign(t)*.092*Math.pow(Math.min(1,Math.abs(t)*2.2),.6)
      return [x+wave,y+wave,z]
    }
    m.skin(SECOND,10,18,over,{way:[0,1,0]})
    for(const v of [0,1])for(let i=0;i<13;i++){const [x,y,z]=over(i/12,v);m.box(SECOND,x,y-.02,z,.003,.045,.007,'yY')}
  }
}
export function armchair(m){
  lounge(m,.86,1)
  throwPillow(m,SECOND,.06,.66,-.02,.38,[-.34,.1,.14],11)
}
export function bedding(m){
  // Bed frame with rails, legs and a headboard of upright boards.
  for(const s of [-1,1])m.board(WOOD,s*.815,.19,.03,.032,.17,2.04,.008)
  m.board(WOOD,0,.19,1.045,1.66,.17,.032,.008).board(WOOD,0,.13,.0,1.6,.02,2.0)
  for(const s of [-1,1])m.board(WOOD,s*.80,.05,.99,.06,.1,.06,.008)
  for(let i=0;i<7;i++)m.board(WOOD,(i-3)*.242,.56,-1.042,.236,.9,.026,.006)
  m.board(WOOD,0,1.012,-1.042,1.72,.036,.055,.01)
  for(const s of [-1,1])m.board(WOOD,s*.835,.5,-1.042,.05,1,.05,.01)
  // Mattress with piping, and the sheet over it.
  m.pad(WHITE,0,.375,.01,1.56,.24,2.0,.06)
  if(m.fine)for(const y of [.283,.468])m.bar(WHITE,.006,rim(0,.01,1.565,2.005,y,.06,3),5,{ends:false})
  // The duvet: it hangs over both sides and the foot, and lies in creases.
  const fold=(x,z)=>.012*Math.sin(x*6+z*4.1)+.009*Math.sin(x*3.1-z*7.7+1)+.006*Math.sin(x*15+z*9)+.013*Math.exp(-((x*.7+z*.5-.3)**2)*60)
  const duvet=(u,v)=>{
    // Paper coordinates of the cloth: across and along, in metres.
    const a=(u*2-1)*1.13,b=-.42+v*1.66,over=Math.max(0,Math.abs(a)-.76),down=Math.max(0,b-.98)
    const x=Math.sign(a)*(Math.min(Math.abs(a),.76)+.085*(1-Math.exp(-over*9))),z=Math.min(b,.98)+.085*(1-Math.exp(-down*9))
    const fall=Math.max(0,over-.05)+Math.max(0,down-.05),plump=.055*(1-Math.pow(Math.abs(a)/1.13,6))
    const hang=over>0||down>0?.018*Math.sin((over?b:a)*17+.8)*Math.min(1,fall*6):0
    return [x+(over?Math.sign(a)*hang:0),.505+plump+fold(a,b)*(fall>0?.3:1)-fall,z+(down&&!over?hang:0)]
  }
  m.skin(CLOTH,m.n(38,14),m.n(30,10),duvet,{way:[0,1,0],both:!m.fine})
  // Turned down at the top: a white band with a soft edge.
  m.skin(WHITE,m.n(26,10),m.n(6,3),(u,v)=>{
    const a=(u*2-1)*1.0,over=Math.max(0,Math.abs(a)-.78),x=Math.sign(a)*(Math.min(Math.abs(a),.78)+.08*(1-Math.exp(-over*9))),t=v*Math.PI
    return [x,.565+fold(a,-.35)+.02*Math.sin(t)-Math.max(0,over-.04),-.34-.10*Math.cos(t)*-1-.02]
  },{way:[0,1,0]})
  for(const s of [-1,1]){
    m.put(s*.385,.6,-.76,[-.32,s*-.05,s*.03],()=>m.pillow(WHITE,0,0,0,.68,.17,.44,.5,24,12))
    if(m.fine)m.put(s*.36,.70,-.62,[-.55,s*.09,s*-.05],()=>m.pillow(SECOND,0,0,0,.6,.15,.38,.55,22,10))
  }
}
