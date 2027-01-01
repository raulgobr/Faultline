import {F,PI,SIDES,TAU,beam,box,cos,face,hose,model,noise,rod,sin,slab,steps,surface,hide,turnedZ} from './airliners-kit.mjs'

// What shows when an airliner breaks apart. The torn end of a hull of one metre in
// radius, open towards +Z; slices of cabins of one metre in length and radius; the
// torn root of a wing. Everything stays inside the skin of the neighbour, so that a
// plane made of pieces looks whole until one of them leaves.
const at=(a,r,z)=>[cos(a)*r,sin(a)*r,z],dice=(i,k)=>noise(i*31+k)
export function torn(fine=true){
  const m=model(),n=fine?34:12
  // Ribs around the hull, then the stringers that ran from rib to rib.
  for(const z of fine?[-.5,-.27,-.04]:[-.05])m.put(F.GREEN,turnedZ([[z,.955],[z,.885],[z+.035,.885],[z+.035,.955]],fine?40:12).reversed())
  for(let i=0;i<n;i++){
    const a=TAU*(i+.5)/n,l=.02+.32*dice(i,1),b=(dice(i,2)-.5)*.16
    m.put(F.ALUMINIUM,beam(at(a,.945,-.6),at(a,.945,.0),.022,.03,false),beam(at(a,.945,0),at(a+b,.945-l*.35,l),.022,.03))
  }
  // Tongues of skin, bent inwards.
  for(let i=0;i<n;i++){
    const a=TAU*i/n,b=TAU*(i+1)/n,c=a+(b-a)*(.25+.5*dice(i,3)),l=.05+.42*dice(i,4)**2,r=.985-l*(.1+.45*dice(i,5)),k=.5+.2*dice(i,6)
    const p=[at(a,.985,-.03),at(b,.985,-.03),at(c+(b-a)*.12,.985-(.985-r)*.35,l*k),at(c,r,l)],o=[cos(c),sin(c),.3]
    m.put(F.OWN,face([p[0],p[1],p[2],p[3]],o)).put(F.ALUMINIUM,face([p[0],p[1],p[2],p[3]],o.map(v=>-v)))
  }
  // The floor breaks too, with its beams.
  m.put(F.GREY,slab(-.93,.93,-.25,-.225,-.6,-.02,.004))
  for(let i=0;i<(fine?9:4);i++){const x=-.84+1.68*(i+.5)/(fine?9:4),l=.05+.2*dice(i,9);m.put(F.GREY,slab(x-.085,x+.085,-.25,-.225,-.03,l,.002));if(fine)m.put(F.GREEN,box(x-.02,x+.02,-.34,-.25,-.6,l*.6))}
  if(!fine)return m
  // Mats that keep the cabin warm hang down between the ribs, and bundles of wires.
  for(let i=0;i<11;i++){
    const a=TAU*dice(i,11),w=.07+.09*dice(i,12),l=.1+.24*dice(i,13),p=at(a-w,.9,-.12),q=at(a+w,.9,-.12)
    const S=surface((u,v)=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u-v*v*l*(.6+.6*dice(i,14)),-.12+v*l*.9+.03*sin(u*7+i)],()=>[0,0,1]),sheet=hide(S,steps(0,1,4),steps(0,1,4))
    m.put(i%3?F.CREAM:F.CANVAS,sheet,sheet.reversed())
  }
  for(let i=0;i<13;i++){
    const a=PI*(.08+.84*dice(i,21)),p=at(a,.88,-.35),l=.1+.32*dice(i,22),d=(dice(i,23)-.5)*.3
    m.put([F.BLACK,F.WHITE,F.ORANGE,F.BLUE][i%4],hose([p,at(a,.87,-.05),[p[0]*.94+d*.3,p[1]*.94-l*.35,l*.6],[p[0]*.9+d,p[1]*.86-l,l*.72]],.006+.007*dice(i,24),5))
  }
  return m
}
// Rows of seats, panels and lockers along one metre. `rows` says where seats stand,
// in shares of the radius, `half` is the width of one.
function seat(m,x,z,w,k){
  m.put(F.OWN,slab(x-w*.46,x+w*.46,-.225+.2*k,-.225+.29*k,z-.2*k,z+.24*k,.02*k))
  m.put(F.OWN,slab(-w*.46,w*.46,0,.52*k,-.05*k,.05*k,.025*k).turned(0,.16).moved(x,-.225+.27*k,z+.24*k))
  m.put(F.WHITE,slab(x-w*.3,x+w*.3,-.225+.67*k,-.225+.8*k,z+.215*k,z+.25*k,.008*k))
  m.put(F.GREY,box(x-w*.52,x-w*.46,-.225+.38*k,-.225+.42*k,z-.12*k,z+.24*k),box(x-w*.3,x+w*.3,-.225,-.225+.2*k,z-.03*k,z+.06*k))
}
export function cabin(blocks,k,rows,fine=true){
  const m=model(),wall=surface((a,z)=>at(a,.925,z),p=>[-p[0],-p[1],0]),foot=-.245,n=fine?22:8
  // The panels at the wall, the ceiling and the lockers for bags.
  m.put(F.CREAM,hide(wall,steps(-.25,PI+.25,n),[-.5,.5]).reversed())
  for(const s of SIDES){
    m.put(F.WHITE,slab(s>0?.42:-.86,s>0?.86:-.42,.38,.6,-.5,.5,fine?.05:.002))
    if(fine){for(const z of [-.17,.17])m.put(F.GAP,box(s*.42-.003,s*.42+.003,.4,.58,z-.004,z+.004));m.put(F.LAMP,box(s*.5-.02,s*.5+.02,.374,.38,-.48,.48))}
  }
  m.put(F.CARPET,slab(-.92,.92,foot,-.225,-.5,.5,.002)).put(F.GREY,box(-.9,.9,foot-.012,foot,-.5,.5))
  for(let j=0;j<rows;j++)for(const x of blocks)seat(m,x,-.5+(j+.4)/rows,k*.46,k)
  // Below: ribs and the bags in the hold.
  for(const z of [-.25,.25])m.put(F.GREEN,turnedZ([[z,.93],[z,.87],[z+.03,.87],[z+.03,.93]],fine?28:8).reversed())
  for(let i=0;i<(fine?9:3);i++){const x=-.5+dice(i,31),z=-.45+.8*dice(i,32),w=.12+.12*dice(i,33),h=.09+.07*dice(i,34),y=-.78+.1*Math.floor(i/5);m.put([F.BLACK,F.BLUE,F.RED,F.GREEN,F.LEATHER][i%5],slab(x-w,x+w,y,y+h,z,z+.16,.02))}
  return m
}
// Freight: ribs, a floor with rollers and one container of light metal.
export function bay(fine=true){
  const m=model(),wall=surface((a,z)=>at(a,.93,z),p=>[-p[0],-p[1],0])
  m.put(F.GREY,hide(wall,steps(-.25,PI+.25,fine?22:8),[-.5,.5]).reversed()).put(F.STEEL,slab(-.92,.92,-.25,-.225,-.5,.5,.002))
  for(const z of [-.4,-.13,.14,.41])m.put(F.GREEN,turnedZ([[z,.93],[z,.86],[z+.03,.86],[z+.03,.93]],fine?30:8).reversed())
  if(fine)for(const x of steps(-.7,.7,6))for(const z of steps(-.45,.45,6))m.put(F.DARK_STEEL,rod([x-.06,-.222,z],[x+.06,-.222,z],.012,6))
  m.put(F.ALUMINIUM,slab(-.6,.6,-.2,.5,-.42,.42,.02))
  for(const x of [-.6,-.2,.2,.6])for(const s of SIDES)m.put(F.STEEL,box(x-.012,x+.012,-.2,.5,s*.425-.01,s*.425+.01))
  return m
}
// The root of a wing: spars, ribs and pipes, made for a chord and a thickness of one.
export function root(fine=true){
  const m=model()
  for(const [z,l] of [[.16,-.9],[.42,-.5],[.62,-.75]]){
    m.put(F.GREEN,box(l,.3,-.36,.36,z-.012,z+.012),box(l*.8,.3,.3,.37,z-.03,z+.03),box(l*.9,.3,-.37,-.3,z-.03,z+.03))
    if(fine)m.put(F.ALUMINIUM,face([[l,-.36,z-.012],[l,.36,z-.012],[l-.25,.1,z-.05]],[0,0,-1]),face([[l,-.36,z+.012],[l,.36,z+.012],[l-.25,.1,z-.05]],[0,0,1]))
  }
  if(!fine)return m
  for(let i=0;i<9;i++){const z=.08+.75*dice(i,41),y=-.25+.5*dice(i,42),l=-.2-.6*dice(i,43);m.put([F.STEEL,F.BLACK,F.ORANGE][i%3],hose([[.3,y,z],[0,y,z],[l*.6,y-.12,z+.02],[l,y-.5*dice(i,44),z+.05]],.012+.01*dice(i,45),6))}
  return m
}
// Seats that lie about: three in a row on their rails.
export function bench(fine=true){
  const m=model()
  for(const x of [-.5,0,.5])seat(m,x,0,.5,1)
  return m.moved(0,.225,0)
}
