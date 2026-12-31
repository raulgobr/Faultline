import {Model,F,TAU,WHITE,DARK,CLOTH,METAL,curve} from './rooms-kit.mjs'
import {Goods,G} from './furniture-goods.mjs'
import {plate,rect} from './kit.mjs'

// Sanitary ware, in the frames of the plain models in furniture-shapes.js.
// Between the numbers of a list, v from 0 to 1.
const along=(list,v)=>{const x=v*(list.length-1),i=Math.max(0,Math.min(list.length-2,Math.floor(x)));return list[i]+(list[i+1]-list[i])*(x-i)}
const ring=(cx,cz,rx,back,frontwards,y,n=28)=>Array.from({length:n+1},(_,i)=>{const a=i/n*TAU,z=Math.cos(a);return [cx+Math.sin(a)*rx,y,cz+z*(z>0?frontwards:back)]})
export function toilet(m){
  // The bowl swells from its foot to the rim, then turns inwards and down.
  const rows=[[.118,.16,0],[.112,.15,.02],[.108,.145,.09],[.118,.165,.18],[.152,.21,.27],[.178,.247,.345],[.186,.262,.385],[.184,.26,.398],[.176,.25,.402],[.15,.216,.398],[.134,.196,.37],[.11,.16,.31],[.06,.085,.255],[.002,.003,.248]]
  m.skin(WHITE,30,rows.length-1,(u,v)=>{
    const a=u*TAU,i=v*(rows.length-1),k=Math.min(rows.length-2,Math.max(0,Math.floor(i))),t=i-k,row=rows[k].map((x,j)=>x+(rows[k+1][j]-x)*t),z=Math.cos(a)
    return [Math.sin(a)*row[0],row[2],.03+z*(z>0?row[1]:row[0]*1.08)]
  })
  m.lathe(F.WINDOW,0,.262,.055,[[.082,0],[0,.0005]],20)
  // Seat on rubber pads, lid leaning on the tank.
  m.bar(WHITE,.027,ring(0,.03,.155,.165,.222,.419),12,{ends:false,flat:.48})
  m.put(0,.43,-.145,[-.13,0,0],()=>m.add(WHITE,plate([...Array.from({length:22},(_,i)=>{const a=-1.45+i/21*(TAU/2+2.9-Math.PI);return [Math.sin(a)*.172,.225+Math.cos(a)*.2]}).filter(([x,y])=>y>.03),[.135,.004],[-.135,.004]],{z0:-.008,z1:.01,bevel:.005,back:true})))
  for(const s of [-1,1])m.put(s*.075,.424,-.15,[0,0,TAU/4],()=>m.drum(METAL,0,-.015,0,.011,.03,10))
  // Tank with a lid that stands over, two buttons for the water.
  m.pad(WHITE,0,.6,-.265,.375,.36,.165,.035,3).pad(WHITE,0,.79,-.262,.392,.028,.182,.012,2)
  m.drum(METAL,0,.803,-.262,.027,.005,20).box(F.GAP,.004,.8084,-.262,.0015,.0005,.05,'y')
  m.pad(WHITE,0,.3,-.25,.2,.32,.16,.04,2)
  // The pipe with its tap, a brush, and the paper on the wall.
  m.cord(METAL,.007,[[.16,.55,-.3],[.2,.4,-.33],[.2,.24,-.345]],7,4).put(.2,.24,-.35,[TAU/4,0,0],()=>m.drum(METAL,0,0,0,.017,.03,12))
  m.lathe(F.CERAMIC,-.29,0,-.25,[[0,0],[.045,0],[.05,.01],[.046,.11],[.04,.112],[.04,.02],[0,.02]],18).bar(METAL,.006,[[-.29,.06,-.25],[-.29,.38,-.25]],8).ball(METAL,-.29,.385,-.25,.011,8)
  m.put(.33,.68,-.345,0,()=>{m.board(METAL,0,.03,0,.05,.05,.008,.003).bar(METAL,.0045,[[0,.03,.004],[0,.03,.06],[-.075,.03,.06],[-.075,0,.06],[.075,0,.06]],7);m.put(0,0,.06,[0,0,TAU/4],()=>m.lathe(F.WHITE,0,-.05,0,[[.02,0],[.054,0],[.054,0],[.054,.1],[.054,.1],[.02,.1]],22));m.box(F.WHITE,0,-.085,.112,.1,.11,.001)})
}
function tap(m,x,y,z,reach=.13,high=.13){
  m.lathe(METAL,x,y,z,[[0,0],[.026,0],[.026,.004],[.018,.008],[.0165,.07],[.018,.074],[.0165,.082],[0,.084]],18)
  m.bar(METAL,[.0125,.012,.0115,.011,.0115],curve([[x,y+.055,z],[x,y+high,z+reach*.3],[x,y+high-.01,z+reach*.8],[x,y+high-.045,z+reach]],1),12)
  m.put(x,y+.084,z,[-.28,0,0],()=>m.pad(METAL,0,.012,.03,.02,.01,.085,.004,1))
}
export function basin(m){
  // Oval bowl: outside, a flat rim with a shelf for the tap, and the hollow.
  const outer=(u,k,e=.5)=>{const a=u*TAU,s=Math.sin(a),c=Math.cos(a),p=x=>Math.sign(x)*Math.abs(x)**e;return [p(s)*.28*k,p(c)*.22*k]}
  m.skin(WHITE,36,14,(u,v)=>{const [x,z]=outer(u,along([.36,.5,.7,.88,.97,1,1,.985],v),.62-.1*v);return [x,.66+.23*along([0,.08,.24,.5,.76,.93,.99,1],v),z*.98-.005]})
  const hollow=(k,u)=>{const a=u*TAU;return [Math.sin(a)*.222*k,.045+Math.cos(a)*.148*k]}
  m.skin(WHITE,36,1,(u,v)=>{const [x,z]=outer(u,.985,.52),[a,b]=hollow(1,u);return [x+(a-x)*v,.89,z*.98-.005+(b-z*.98+.005)*v]},{way:[0,1,0]})
  m.skin(WHITE,36,7,(u,v)=>{const [x,z]=hollow(Math.cos(v*Math.PI/2*.97)**.7,u);return [x,.89-.115*Math.sin(v*Math.PI/2),z]},{way:[0,1,0]})
  m.lathe(METAL,0,.7755,.045,[[.021,0],[.021,.002],[.016,.003],[.013,.001],[0,.001]],16).put(0,.86,-.098,[TAU/2-1.15,0,0],()=>m.lathe(METAL,0,0,0,[[.011,0],[.011,.002],[.007,.002],[.006,0],[0,0]],12))
  // The column, slightly waisted.
  m.lathe(WHITE,0,0,-.05,[[0,0],[.105,0],[.108,.01],[.092,.06],[.078,.3],[.082,.55],[.11,.7],[0,.7]],26)
  tap(m,0,.89,-.145)
  // Soap, and a glass with brushes.
  m.lathe(F.CREAM,.2,.89,-.13,[[0,0],[.03,0],[.032,.004],[.032,.1],[.02,.115],[.009,.118],[.009,.13],[0,.13]],16).bar(METAL,.004,[[.2,1.02,-.13],[.2,1.045,-.13],[.2,1.045,-.095]],6)
  m.lathe(F.CLEAR,-.2,.89,-.13,[[0,.003],[.028,0],[.033,.095],[.031,.095],[.026,.006],[0,.006]],16)
  for(const [i,f] of [F.BLUE,F.RED].entries())m.put(-.2,.895,-.13,[.16*(i?1:-1),i,.2*(i?-1:1)],()=>m.bar(f,.0035,[[0,0,0],[0,.17,0]],6).board(F.WHITE,.005,.16,0,.011,.024,.009,.002))
}
export function bathtub(m){
  // Skirt in front, a rolled rim and the hollow with sloping ends.
  m.pad(WHITE,0,.29,.34,1.66,.53,.05,.02,2).pad(WHITE,0,.29,-.34,1.66,.53,.05,.02,2)
  for(const s of [-1,1])m.pad(WHITE,s*.815,.29,0,.05,.53,.7,.02,2)
  const round=(k,u,w,d,e)=>{const a=u*TAU,p=x=>Math.sign(x)*Math.abs(x)**e;return [p(Math.sin(a))*w*k,p(Math.cos(a))*d*k]}
  m.skin(WHITE,52,8,(u,v)=>{
    const t=v*8,[x0,z0]=round(1,u,.852,.372,.22),[x1,z1]=round(1,u,.755,.292,.36),s=Math.min(1,t/3),bulge=Math.sin(Math.min(1,t/3)*Math.PI)
    if(t<=3)return [x0+(x1-x0)*s,.555+.032*bulge+.01*s,z0+(z1-z0)*s]
    const q=(t-3)/5,[x2,z2]=round(1-.32*Math.max(0,q)**1.6,u,.755,.292,.36+.14*q)
    return [x2*(1-.06*q),.565-.40*Math.sin(q*Math.PI/2),z2]
  },{way:[0,1,0]})
  m.skin(WHITE,30,3,(u,v)=>{const [x,z]=round(1-v*.999,u,.755*.68*.94,.292*.68,.5);return [x,.165-.004*v,z]},{way:[0,1,0]})
  m.lathe(METAL,-.42,.163,0,[[.03,0],[.03,.003],[.02,.005],[0,.005]],16).put(-.71,.44,0,[0,0,-TAU/4+.25],()=>m.lathe(METAL,0,0,0,[[.034,0],[.034,.006],[.026,.012],[0,.013]],18))
  // Mixer on the rim with two crossed handles, the hose and the shower.
  for(const s of [-1,1])m.lathe(METAL,-.79,.57,s*.075,[[0,0],[.022,0],[.02,.03],[.014,.04],[.014,.07],[0,.072]],14).put(-.79,.635,s*.075,.5,()=>m.bar(METAL,.0055,[[-.03,0,0],[.03,0,0]],7).bar(METAL,.0055,[[0,0,-.03],[0,0,.03]],7).ball(F.WHITE,0,.01,0,.009,8))
  m.bar(METAL,.0165,[[-.79,.6,-.1],[-.79,.6,.1]],12).bar(METAL,[.014,.014,.013,.013],[[-.79,.6,0],[-.76,.66,0],[-.68,.665,0],[-.645,.63,0]],12)
  m.bar(METAL,.0095,[[-.8,.75,-.3],[-.8,2.05,-.3]],10).cord(METAL,.007,[[-.79,.58,.03],[-.74,.42,.05],[-.77,.75,-.12],[-.775,1.4,-.26],[-.74,1.93,-.28]],8,8)
  for(const y of [.78,2.0])m.put(-.83,y,-.3,[0,0,TAU/4],()=>m.drum(METAL,0,-.03,0,.013,.03,10))
  m.put(-.62,2.06,-.24,[0,.9,-.35],()=>m.bar(METAL,[.011,.012,.013],[[-.16,.0,0],[-.06,.02,0],[0,.03,0]],9).lathe(METAL,0,-.012,0,[[0,.045],[.02,.043],[.052,.02],[.062,.008],[.062,0],[.056,-.001],[0,-.001]],24).lathe(F.GREY,0,-.0138,0,[[.054,.0006],[0,0]],20))
  // The rail of the curtain, a dish of soap, bottles and a flannel on the rim.
  m.bar(METAL,.0115,[[-.84,2.02,.36],[.84,2.02,.36]],10)
  for(const s of [-1,1])m.put(s*.84,2.02,.36,[0,0,TAU/4],()=>m.lathe(METAL,0,-.008,0,[[.03,0],[.03,.004],[.015,.014],[0,.014]],14))
  for(const [x,f,h] of [[.62,F.GREEN,.17],[.54,F.WHITE,.14],[.7,F.ORANGE,.19]])m.lathe(f,x,.58,-.335,[[0,0],[.026,0],[.028,.004],[.028,h*.78],[.014,h*.86],[.014,h],[0,h]],14)
}
export function sink(m){
  // A bowl of pressed steel in the opening of the worktop, a drainer beside it.
  const steel=F.STEEL,W=.24,D=.185,p=(x,e)=>Math.sign(x)*Math.abs(x)**e
  m.skin(steel,40,9,(u,v)=>{
    const a=u*TAU,t=v*9,e=.28,k=[1.06,1.05,.955,.94,.93,.92,.9,.82,.5,.02][Math.min(9,Math.floor(t))],k1=[1.06,1.05,.955,.94,.93,.92,.9,.82,.5,.02][Math.min(9,Math.floor(t)+1)],y=[.002,.006,.005,-.02,-.07,-.12,-.155,-.17,-.173,-.174],i=Math.min(9,Math.floor(t)),f=t-i,q=k+(k1-k)*f,h=y[i]+((y[Math.min(9,i+1)])-y[i])*f
    return [p(Math.sin(a),e+.25*v)*W*q,h,.02+p(Math.cos(a),e+.25*v)*D*q]
  },{way:[0,1,0]})
  m.lathe(METAL,0,-.172,.02,[[.043,0],[.043,.003],[.034,.004],[.028,-.001],[0,-.001]],20)
  for(let i=0;i<6;i++)m.put(0,-.1705,.02,i/6*TAU,()=>m.box(F.GAP,0,0,.018,.004,.0006,.014,'y'))
  // A tall tap with a pull-out head.
  m.lathe(METAL,0,.004,-.155,[[0,0],[.027,0],[.027,.005],[.0185,.01],[.0175,.09],[.0145,.095],[0,.096]],20)
  m.bar(METAL,.0125,curve([[0,.09,-.155],[0,.26,-.155],[0,.355,-.115],[0,.365,-.045],[0,.31,.005]],5),12).bar(F.PLASTIC,.0155,[[0,.315,.002],[0,.255,.02]],12)
  m.put(.019,.06,-.155,[0,0,-.35],()=>m.bar(METAL,[.009,.0075,.006],[[0,0,0],[.04,.012,0],[.095,.03,0]],8))
  m.pad(F.YELLOW,.285,.013,-.1,.045,.026,.075,.006,1).pad(F.GREEN,.285,.028,-.1,.045,.006,.075,.002,1)
  m.lathe(F.GREEN,.29,0,-.17,[[0,0],[.028,0],[.03,.005],[.028,.12],[.012,.14],[.012,.155],[0,.155]],14).bar(F.WHITE,.004,[[.29,.155,-.17],[.29,.18,-.17],[.29,.178,-.14]],6)
}

// Curtains and towels: boxes from afar. The origin is the middle of the box.
// The curtain hangs outside the tub, so all its folds lie in front of z=0.
export function curtain(){
  const m=new Goods(),w=1,h=1.78,n=13
  m.thing(1,h,()=>m.skin(CLOTH,96,10,(u,v)=>{
    const a=u*TAU*n/2,down=1-v,flare=.35+.65*Math.min(1,down*1.6)
    return [(u-.5)*w*(1-.03*Math.sin(v*3))+.008*Math.sin(a*2+v*2)*flare,(v-.5)*h,.036+(.023*flare+.005)*Math.sin(a+.5*Math.sin(v*4+u*7))+.005*Math.sin(u*23+v*5)]
  },{way:[0,0,1],both:true}),-h/2)
  // Rings on the rail and the weighted hem.
  for(let i=0;i<n;i++){const x=((i+.5)/n-.5)*w;m.put(x,h/2+.03,-.02,[0,TAU/4,0],()=>m.bar(METAL,.0022,Array.from({length:15},(_,k)=>[Math.sin(k/14*TAU)*.022,Math.cos(k/14*TAU)*.026,0]),5,{ends:false}))}
  return m.parts
}
export function towel(){
  const m=new Goods(),w=.44,h=.66
  const hang=(x,wide,long,f,number)=>m.thing(number,h,()=>m.skin(f,18,22,(u,v)=>{
    const t=(v-.5)*2,s=Math.sign(t),fall=Math.max(0,Math.abs(t)-.03),l=s>0?long:long*.8
    return [x+(u-.5)*wide*(1-.03*fall)+.004*Math.sin(t*4+u*5),h/2-.002-l*fall,s*.013*Math.min(1,Math.abs(t)*14)+.007*Math.sin(u*11+t*2.5)*fall+.004]
  },{way:[0,0,1],both:true}),-h/2)
  hang(0,w,h,CLOTH,2)
  hang(.31,.13,h*.55,G.CLOTH,9)
  m.box(CLOTH,0,-h/2+.05,.018,w*.985,.012,.004,'zxXyY').box(CLOTH,0,-h/2+.075,.018,w*.985,.005,.004,'zxXyY')
  return m.parts
}
