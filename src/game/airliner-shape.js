import {TYPES} from './airliner-types.js'

// The curves of the airliners: hull, wings and tail as functions, and the hinges of
// everything that moves. The models in tools/models/airliners*.mjs are laid on them,
// the game takes the hinges.
const {min,max,abs,cos,sin,sqrt,PI,hypot}=Math

// A smooth line through points that never swings beyond them.
export function curve(points){
  const n=points.length,x=points.map(p=>p[0]),y=points.map(p=>p[1]),m=new Array(n).fill(0)
  const h=x.slice(1).map((v,i)=>v-x[i]),d=h.map((w,i)=>(y[i+1]-y[i])/w)
  m[0]=d[0]
  m[n-1]=d[n-2]
  for(let i=1;i<n-1;i++)if(d[i-1]*d[i]>0)m[i]=3*(h[i-1]+h[i])/((2*h[i]+h[i-1])/d[i-1]+(h[i]+2*h[i-1])/d[i])
  return t=>{
    if(t<=x[0])return y[0]
    if(t>=x[n-1])return y[n-1]
    let i=0
    while(t>x[i+1])i++
    const s=(t-x[i])/h[i],a=s*s*(3-2*s),b=s*(1-s)*(1-s)*h[i],c=s*s*(s-1)*h[i]
    return y[i]+(y[i+1]-y[i])*a+m[i]*b+m[i+1]*c
  }
}
// Near its tip a nose is round, so its lines are drawn over the root of the length.
const nosed=points=>{const f=curve(points.map(([t,v])=>[sqrt(t),v]));return t=>f(sqrt(max(0,t)))}
const BOTTOM=nosed([[0,0],[.012,.19],[.05,.37],[.12,.545],[.25,.735],[.4,.865],[.6,.96],[.8,.992],[1,1]])
const WIDTH=nosed([[0,0],[.012,.195],[.05,.37],[.12,.54],[.25,.73],[.4,.86],[.6,.955],[.8,.992],[1,1]])
const MIDDLE=curve([[0,0],[.3,.42],[.7,.9],[1,1]])
const TOPS={
  // The kink is the foot of the windscreen.
  liner:nosed([[0,0],[.012,.12],[.05,.215],[.12,.305],[.22,.385],[.32,.465],[.42,.645],[.52,.795],[.66,.905],[.82,.972],[1,1]]),
  tall:nosed([[0,0],[.012,.1],[.05,.185],[.12,.275],[.22,.385],[.34,.505],[.44,.615],[.54,.78],[.65,.89],[.8,.963],[1,1]]),
  prop:nosed([[0,0],[.02,.12],[.07,.21],[.16,.31],[.28,.41],[.38,.5],[.5,.75],[.62,.9],[.78,.975],[1,1]]),
  sharp:nosed([[0,0],[.015,.055],[.06,.13],[.15,.235],[.3,.375],[.42,.475],[.54,.72],[.66,.88],[.82,.97],[1,1]])
}
const TAILS={bottom:curve([[0,0],[.08,.012],[.25,.12],[.45,.36],[.65,.64],[.85,.88],[1,1]]),
  width:curve([[0,1],[.15,.985],[.35,.885],[.55,.7],[.75,.46],[.9,.25],[1,.11]]),top:curve([[0,0],[.4,.05],[.7,.28],[1,1]])}

// cuts: where the hull breaks into nose, front, middle, rear and tail.
// legs: height of the hinge of the nose leg and of each main leg.
// nose: [metres long, tip above the widest line], tail: [z where it begins, y of its
// end, radius of its end], wing, fin and stabiliser: stations [span, leading edge z, chord,
// height, thickness]. flaps, slats, spoilers, aileron: from and to along the span.
const SHAPES={
  narrow:{legs:[2.1,2.6],cuts:[-11.8,-4.8,2.4,8.6],yc:3.85,up:2.05,down:2.05,top:'liner',nose:[5.3,-.5],tail:[5.8,5.05,.2],
    wing:[[1.2,-6.05,6.7,2.62,.98],[1.98,-5.6,6.15,2.7,.88],[6.3,-3.35,3.95,3.05,.5],[16.9,2.16,1.5,4.3,.17]],
    flaps:[[2.15,6.2],[6.32,12.2]],slats:[[2.7,4.9],[6.7,16.3]],spoilers:[[4,6.1],[6.5,11.9]],aileron:[12.4,16.2],tip:[2.35,.42,.62],
    fin:[[0,11.4,6,5.55,.6],[6.2,16.05,2.15,11.75,.2]],stabiliser:[[.3,13.75,4,4.75,.42],[6.2,17.1,1.35,5.35,.14]]},
  wide:{legs:[2.95,4.1],cuts:[-21.6,-9.6,3.4,15.6],yc:5.5,up:2.9,down:2.9,top:'liner',nose:[7.7,-.85],tail:[11,7.35,.32],
    wing:[[1.8,-11.55,12.1,3.95,1.75],[2.86,-10.9,11.4,4.05,1.6],[9.5,-6.75,7.45,4.75,.92],[28.7,5.25,2.3,7.05,.27]],
    flaps:[[3.1,9.2],[9.6,20.6]],slats:[[4,8.4],[10.9,27.6]],spoilers:[[5.2,9.1],[9.9,20.2]],aileron:[20.9,27.4],tip:[2.7,.75,.6],
    fin:[[0,19.4,9.4,8,.95],[9,26.5,3.5,17,.32]],stabiliser:[[.5,23.9,6.4,6.75,.66],[9.9,29.5,2.2,7.75,.2]]},
  heavy:{legs:[3,4.35,2.95],cuts:[-23.4,-11.6,4.6,16.4],yc:5.75,up:4.45,down:3.25,top:'tall',nose:[9.6,-.85],tail:[13,7.6,.36],hump:[5,14.5,3.3],
    wing:[[2.1,-15.9,16.7,4.4,2.05],[3.25,-15,15.6,4.55,1.85],[12.2,-8.55,10.05,5.4,1.15],[36.9,8.25,3.1,8.65,.34]],
    flaps:[[3.5,11.9],[12.4,25.6]],slats:[[5,11],[14.1,35.6]],spoilers:[[6.2,11.7],[12.8,25.2]],aileron:[26,35.4],tip:[2.2,1.1,.55],
    fin:[[0,20.6,11.4,8.85,1.15],[11.9,30.3,3.9,20.8,.36]],stabiliser:[[.6,24.9,8.2,7.1,.82],[11.6,32.6,2.4,8.5,.24]]},
  regional:{legs:[1.35,1.42],cuts:[-9.4,-2.8,2.2,6],yc:2.4,up:1.42,down:1.42,top:'prop',nose:[3.6,-.35],tail:[3.6,3.35,.14],
    wing:[[0,-1.6,2.62,3.9,.48],[4.7,-1.6,2.62,3.92,.48],[13.4,-1.1,1.42,4.05,.2]],
    flaps:[[1.2,3.4],[4.95,9.6]],slats:[],spoilers:[[7.6,9.4]],aileron:[9.75,13.1],
    fin:[[0,8.2,4.4,3.7,.52],[3.75,10.9,2.35,7.45,.27]],stabiliser:[[0,10.75,2.2,7.5,.27],[3.7,11.45,1.25,7.5,.14]]},
  bizjet:{legs:[1.35,1.42],cuts:[-5.9,-2.4,1.4,4.4],yc:2.05,up:1.14,down:1.14,top:'sharp',nose:[4.5,-.32],tail:[2.4,2.95,.13],
    wing:[[.5,-2.65,4.3,1.28,.5],[1.1,-2.3,3.9,1.33,.44],[3.6,-.95,2.6,1.5,.29],[9.1,1.95,1.15,1.95,.12]],
    flaps:[[1.35,6.1]],slats:[],spoilers:[[2,5.6]],aileron:[6.3,8.7],tip:[1.25,.5,.5],
    fin:[[0,5.3,3.6,3,.42],[2.95,7.4,2.2,6.05,.24]],stabiliser:[[0,7.25,2.1,6.1,.24],[3.4,8.75,1.05,6,.11]]}
}
SHAPES.freighter=SHAPES.wide
export const shapeOf=type=>SHAPES[type]

// ---- the hull ----
// {w, yc, up, down}: half width, height of the widest line, and how far the hull
// reaches above and below it, at a place along the plane.
export function section(type,z){
  const {long,r}=TYPES[type],s=SHAPES[type],{yc,up,down}=s,[noseLong,tip]=s.nose,[from,endY,endR]=s.tail
  const roof=yc+(s.hump?up+(s.hump[2]-up)*smooth(s.hump[0],s.hump[1],z):up)
  if(z<noseLong-long*.5){
    const t=max(0,(z+long*.5)/noseLong),y=yc+tip,top=y+(roof-y)*TOPS[s.top](t),low=y+(yc-down-y)*BOTTOM(t),mid=y-tip*MIDDLE(t)
    const c=min(top,max(low,mid))
    return {w:r*WIDTH(t),yc:c,up:top-c,down:c-low}
  }
  if(z>from){
    const t=min(1,(z-from)/(long*.5-from)),top=roof+(endY+endR-roof)*TAILS.top(t),low=yc-down+(endY-endR-yc+down)*TAILS.bottom(t)
    const c=yc+(endY-yc)*t**1.35,m=min(top-endR*.5,max(low+endR*.5,c))
    return {w:max(endR,r*TAILS.width(t)),yc:m,up:top-m,down:m-low}
  }
  return {w:r,yc,up:roof-yc,down}
}
export const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// A point of the skin. The angle starts at +X and goes over the top.
export function skin(type,a,z){
  const {w,yc,up,down}=section(type,z),s=sin(a)
  return [cos(a)*w,yc+s*(s>0?up:down),z]
}
// Metres along the skin from the widest line to an angle between -PI/2 and PI/2.
export function arc(type,a,z=0,n=14){
  let sum=0,[x,y]=skin(type,0,z)
  for(let i=1;i<=n;i++){const [p,q]=skin(type,a*i/n,z);sum+=hypot(p-x,q-y);x=p;y=q}
  return a<0?-sum:sum
}
// The angle, and the metres along the skin, at which the full hull has a height.
export const angleAt=(type,y,z=0)=>{const {yc,up,down}=section(type,z),k=(y-yc)/(y>yc?up:down);return Math.asin(max(-1,min(1,k)))}
export const reachAt=(type,y,z=0)=>arc(type,angleAt(type,y,z),z,32)

// ---- wings ----
const bulge=c=>max(0,5*(.2969*sqrt(max(0,c))-.126*c-.3516*c*c+.2843*c**3-.1036*c**4))
export function stationAt(stations,x){
  let i=0
  while(i<stations.length-2&&x>stations[i+1][0])i++
  const a=stations[i],b=stations[i+1],k=(x-a[0])/(b[0]-a[0])
  return a.map((v,j)=>v+(b[j]-v)*k)
}
// A point of a wing: metres along the span, share of the chord, 1 above and -1 below.
export function foil(stations,x,c,side,camber=.012){
  const [,front,chord,y,thick]=stationAt(stations,x)
  return [x,y+side*bulge(c)*thick+camber*chord*sin(PI*c)*(1-c*.4),front+chord*c]
}
// The same for the fin, whose span goes up.
export function finAt(stations,h,c,side){
  const [,front,chord,y,thick]=stationAt(stations,h)
  return [side*bulge(c)*thick,y,front+chord*c]
}

// ---- hinges ----
// Shares of the chord at which the movable parts begin. The flap lies below the
// spoilers when it is in.
export const CHORD={slat:.13,spoiler:.67,lip:.82,cove:.66,flap:.645,aileron:.745,rudder:.68,elevator:.68}
const between=(p,q)=>{const d=p.map((v,k)=>q[k]-v),l=hypot(...d);return d.map(v=>v/l)}
const mirrored=([x,y,z])=>[-x,y,z]
// Everything that moves on wings and tail: {id, kind, side, shape, at, axis, turn, shift}.
// At its full way a part is turned by `turn` around `axis` through `at` and moved by `shift`.
export function movers(type){
  const s=SHAPES[type],name=TYPES[type].like??type,out=[]
  const add=(id,kind,at,to,turn,shift=[0,0,0])=>{
    const axis=between(at,to)
    for(const side of [1,-1])out.push({id:id+(side>0?'R':'L'),kind,side,shape:name+id[0].toUpperCase()+id.slice(1)+(side>0?'R':'L'),
      at:side>0?at:mirrored(at),axis:side>0?axis:mirrored(axis).map(v=>-v),turn,shift:side>0?shift:mirrored(shift)})
  }
  const point=(x,c,k=0)=>{const [,front,chord,y]=stationAt(s.wing,x);return [x,y+k*chord,front+chord*c]}
  s.flaps.forEach(([a,b],i)=>{
    const [,,chord]=stationAt(s.wing,(a+b)*.5)
    add('flap'+(i||''),'flap',point(a,.72,-.02),point(b,.72,-.02),.62,[0,-.045*chord,.13*chord])
  })
  if(s.slats.length){const [,,chord]=stationAt(s.wing,(s.slats[0][0]+s.slats.at(-1)[1])*.5);add('slat','slat',point(s.slats[0][0],.05),point(s.slats.at(-1)[1],.05),-.36,[0,-.05*chord,-.085*chord])}
  add('spoiler','spoiler',point(s.spoilers[0][0],CHORD.spoiler,.03),point(s.spoilers.at(-1)[1],CHORD.spoiler,.03),-.85)
  add('aileron','aileron',point(s.aileron[0],CHORD.aileron+.02),point(s.aileron[1],CHORD.aileron+.02),.4)
  const tail=(x,c)=>{const [,front,chord,y]=stationAt(s.stabiliser,x);return [x,y,front+chord*c]}
  add('elevator','elevator',tail(s.stabiliser[0][0],CHORD.elevator+.02),tail(s.stabiliser[1][0],CHORD.elevator+.02),.42)
  const high=h=>{const [,front,chord,y]=stationAt(s.fin,h);return [0,y,front+chord*(CHORD.rudder+.02)]},top=s.fin[1][0]
  out.push({id:'rudder',kind:'rudder',side:0,shape:name+'Rudder',at:high(0),axis:between(high(0),high(top)),turn:.45,shift:[0,0,0]})
  return out
}
