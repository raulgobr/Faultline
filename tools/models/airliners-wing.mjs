import {CHORD,finAt,foil,movers,section,shapeOf,stationAt} from '../../src/game/airliner-shape.js'
import {F,Mesh,PI,R,SIDES,TYPES,abs,bead,beam,blade,bolt,box,cos,face,hide,max,min,model,paint,painted,patch,pod,rect,rim,rod,rounded,sin,slab,steps,surface,trace,turnedZ,unit} from './airliners-kit.mjs'

// Wings and tail of the airliners. Everything is made for the right side and mirrored.
// What moves is modelled around its hinge, see movers() in airliner-shape.js.
const FRONT=[0,.0015,.006,.015,.032,.06,.1,.16,.25,.36,.48,.58],COARSE=[0,.012,.06,.22,.45]
const uniq=list=>[...new Set(list.map(x=>+x.toFixed(4)))].sort((a,b)=>a-b)
const within=(x,ranges)=>ranges.some(([a,b])=>x>a&&x<b)

// `at(x,c,side)` gives a point. A sheet of a wing between two places of the span, from
// one share of the chord to another. Texture: region, share of the chord.
function skinOf(at,xs,cs,side,region,upright,lift=0){
  const S=surface((x,c)=>at(x,c,side),()=>upright?[side,0,0]:[0,side,0])
  return painted(hide(S,xs,cs,lift),region,v=>v[7])
}
// The end of a wing as a flat rib between two shares of the chord.
function rib(at,x,c0,c1,n,finish,m){
  const cs=steps(c0,c1,8),ring=[...cs.map(c=>at(x,c,1)),...cs.slice().reverse().map(c=>at(x,c,-1))]
  m.put(finish,face(ring,n))
}
const minus=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]]
const around=(m,at)=>m.moved(-at[0],-at[1],-at[2])

// ---- the fixed wing ----
export function wingPiece(type,fine=true){
  const t=TYPES[type],s=shapeOf(type),w=s.wing,m=model(),at=(x,c,k)=>foil(w,x,c,k),x0=w[0][0],x1=w.at(-1)[0]
  const spoil=[[s.spoilers[0][0],s.spoilers.at(-1)[1]]],ail=[s.aileron],marks=uniq([x0,...w.map(a=>a[0]),...s.flaps.flat(),...s.spoilers.flat(),...s.aileron,x1])
  if(!fine)marks.splice(0,marks.length,...uniq(w.map(a=>a[0])))
  const step=(x1-x0)/(fine?15:4)
  for(let i=1;i<marks.length;i++){
    const a=marks[i-1],b=marks[i],mid=(a+b)/2,xs=steps(a,b,fine?Math.max(1,Math.round((b-a)/step)):type==='regional'?1:2)
    const flap=fine&&within(mid,s.flaps),raised=flap&&within(mid,s.spoilers),aileron=fine&&within(mid,ail)
    const top=aileron?CHORD.aileron-.004:raised?CHORD.spoiler:flap?CHORD.lip:1,low=aileron?CHORD.aileron-.004:flap?CHORD.cove:1
    const rows=end=>[...(fine?FRONT:COARSE).filter(c=>c<end-.02),...(end>.9?(fine?[.7,.84]:[.72]):end>.7?[.7]:[]),end]
    m.put(F.OWN,skinOf(at,xs,rows(top),1,fine?R.WING:R.WING+.25),skinOf(at,xs,rows(low),-1,fine?R.WING:R.WING+.25))
    if(top<1){
      // The wall of the hollow into which the flap slides.
      const S=surface((x,k)=>{const p=at(x,low,-1),q=at(x,top,1);return [x,p[1]+(q[1]-p[1])*k,p[2]+(q[2]-p[2])*k]},()=>[0,-.4,1])
      m.put(aileron?F.GREY:F.DARK_STEEL,hide(S,xs,[0,1]))
    }
  }
  if(fine)for(const x of [...s.flaps.flat(),...s.aileron])for(const k of [1,-1])rib(at,x,.63,1,[k,0,0],F.GREY,m)
  rib(at,x0,0,1,[-1,0,0],F.DARK_STEEL,m)
  winglet(type,m,fine)
  tracks(type,m,fine)
  legSlot(type,m,fine)
  if(fine)wingDetails(type,m,at)
  return m
}
// The hollow in the underside that the leg folds into, open while the leg is down.
function legSlot(type,m,fine){
  const t=TYPES[type],{wing}=shapeOf(type),[[x1,z]]=t.gear.main,k=t.gear.tyre[1]/.58,x0=max(wing[0][0],t.r*.82)+.04,half=.36*k
  if(t.propellers||x1-x0<.3)return
  const low=(x,z,d)=>{const [,front,chord]=stationAt(wing,x);return [x,foil(wing,x,(z-front)/chord,-1)[1]-d,z]},xs=steps(x0,x1+.26*k,fine?6:1)
  const strip=(a,b,d)=>hide(surface((x,u)=>low(x,z+a+(b-a)*u,d),()=>[0,-1,0]),xs,[0,1])
  m.put(F.BLACK,strip(-half,half,.012))
  if(fine)for(const s of [-1,1])m.put(F.ALUMINIUM,strip(s*half-.03,s*half+.03,.018))
}
// The wing tip bends up. A plain round end where there is none.
function winglet(type,m,fine){
  const s=shapeOf(type),w=s.wing,[xt,zt,ct,yt,tt]=w.at(-1),n=fine?9:2
  if(!s.tip){
    const tip=surface((x,c)=>{const p=foil(w,xt,c,x>0?1:-1);return [xt+.22*max(0,1-abs(x))**.8*max(0,sin(PI*min(1,c*1.05+.02))),yt+(p[1]-yt)*abs(x)**.7,p[2]]},()=>[1,0,0])
    m.put(F.OWN,painted(hide(tip,[-1,-.6,0,.6,1],[0,.03,.12,.4,.7,1]),R.WING,.5))
    return
  }
  const [high,out,small]=s.tip,bend=PI*.44,rho=min(.9,high*.34),path=[]
  for(const q of steps(0,1,n)){const a=bend*q;path.push([xt+rho*sin(a),yt+rho*(1-cos(a)),a,rho*a])}
  const [xb,yb,,l]=path.at(-1),up=high-(yb-yt)
  for(const q of steps(0,1,fine?5:1).slice(1))path.push([xb+out*q*.4+up*q*Math.tan(PI/2-bend)*.5,yb+up*q,bend+(PI/2-bend)*.4*q,l+up*q])
  const total=path.at(-1)[3],f=u=>{const i=max(0,min(path.length-2,Math.floor(u))),k=u-i,a=path[i],b=path[i+1];return a.map((v,j)=>v+(b[j]-v)*k)}
  const point=side=>(u,c)=>{
    const [x,y,a,d]=f(u),k=d/total,chord=ct*(1-k*(1-small)),z=zt+d*.62+k*k*.35,h=foil(w,xt,c,side,0)[1]-yt
    return [x-sin(a)*h*(1-.45*k),y+cos(a)*h*(1-.45*k),z+chord*c]
  }
  const us=steps(0,path.length-1,path.length-1),cs=fine?[0,.004,.02,.06,.16,.35,.6,.82,1]:[0,.03,.3,1]
  for(const side of SIDES){
    const S=surface(point(side),p=>side>0?[-.4,1,0]:[.4,-1,0])
    m.put(F.OWN,painted(hide(S,us,cs),R.TIP,v=>v[1]))
  }
  const ring=[...steps(0,1,6).map(c=>point(1)(path.length-1.0001,c)),...steps(1,0,6).map(c=>point(-1)(path.length-1.0001,c))]
  m.put(F.OWN,painted(face(ring,[0,1,0]),R.TIP,9))
  if(!fine)return
  // A clear cap over the lamps at the bend.
  const lens=surface(point(1),()=>[-.4,1,0])
  m.put(F.CLEAR,hide(lens,[.2,1.4,2.6],[0,.02,.06,.12],.012)).put(F.CHROME,hide(lens,[.3,1.4,2.5],[0,.02,.06,.11],.004))
}
// The canoes below the wing that hide the rails of the flaps.
function tracks(type,m,fine){
  const s=shapeOf(type),w=s.wing,list=[]
  for(const [i,[a,b]] of s.flaps.entries()){const n=i?Math.max(2,Math.round((b-a)/(TYPES[type].long*.09))):1;for(let k=0;k<n;k++)list.push(i?a+(b-a)*(k+.5)/n:a+(b-a)*.78)}
  if(type==='bizjet')list.splice(0,list.length,2.6,4.9)
  for(const x of list){
    const [,front,chord,y,thick]=stationAt(w,x),long=chord*.56+.5,z=front+chord*.9,wide=.1+thick*.26,tall=.16+thick*.42
    const at=(a,q)=>{const k=max(0,sin(PI*min(1,q*.93+.035)))**.6,up=sin(a);return [x+cos(a)*wide*.5*k,y-thick*.32-tall*.22+up*tall*.5*k*(up<0&&q>.35?1-.45*((q-.35)/.65)**2:1),z-long*.6+long*q]}
    const S=surface(at,p=>[p[0]-x,p[1]-(y-thick*.32-tall*.22),0])
    m.put(F.OWN,painted(hide(S,steps(0,PI*2,fine?18:6),steps(0,1,fine?14:4)),R.TRACK,v=>v[7]))
    if(fine)m.put(F.GAP,trace(S,steps(0,PI*2,18).slice(0,-1).map(a=>[a,.62]),.01,{lift:.003}))
  }
}
function wingDetails(type,m,at){
  const t=TYPES[type],s=shapeOf(type),w=s.wing,[,root]=w[1],half=w.at(-1)[0],r=t.r
  const top=surface((x,c)=>at(x,c,1),()=>[0,1,0]),low=surface((x,c)=>at(x,c,-1),()=>[0,-1,0]),chordAt=x=>stationAt(w,x)[2]
  // Small vanes keep the air close to the skin in front of the ailerons.
  const from=t.propellers?half*.62:half*.36,to=half*.9
  for(let x=from;x<to;x+=half*.022){
    const c=.2,p=top.at(x,c),h=.045+r*.012,l=.16,q=[[p[0],p[1]-.01,p[2]],[p[0]+.035,p[1]-.01,p[2]+l],[p[0]+.035,p[1]+h,p[2]+l],[p[0]+.01,p[1]+h*.5,p[2]+l*.35]]
    m.put(F.GREY,face(q,[1,0,-.2]),face(q,[-1,0,.2]))
  }
  // Rods at the trailing edge let the charge of the air out.
  for(const x of steps(s.aileron[0]+.3,half-.15,5)){const p=at(x,1,1);if(x>s.aileron[1])m.put(F.BLACK,rod([p[0],p[1],p[2]-.03],[p[0],p[1]-.02,p[2]+.22],.006,4))}
  // Landing lamps in the root of the leading edge.
  const x=w[1][0]+r*.16,W=surface((x,c)=>at(x,abs(c),c<0?-1:1),()=>[0,0,-1])
  const e=.62/chordAt(x)*.09
  m.put(F.CLEAR,hide(top,steps(x,x+r*.2,3),[0,e*.05,e*.3,e],.012)).put(F.REFLECTOR,hide(top,steps(x+.02,x+r*.2-.02,3),[0,e*.05,e*.3,e*.9],.004))
  for(const k of [.07,.14])m.put(F.CHROME,bead(top,[[x+r*k-.01,e*.12],[x+r*k+.01,e*.7]],r*.03,.012,{closed:false,lift:.004}))
  // Below: lids of the tanks, the fuelling panel, a scoop for the vent.
  for(let x=w[1][0]+r*.7;x<half*.86;x+=half*.055){
    const c=.34,k=.42/chordAt(x),ring=Array.from({length:14},(_,i)=>[x+.13*cos(PI*2*i/14),c+k*.55*sin(PI*2*i/14)])
    m.put(F.GREY,patch(low,ring,.004)).put(F.GAP,trace(low,ring,.012,{lift:.0055}))
  }
  const f=half*.43,k=.3/chordAt(f)
  m.put(F.GAP,trace(low,[[f-.3,.16],[f+.3,.16],[f+.3,.16+k*1.3],[f-.3,.16+k*1.3]],.014,{lift:.005})).put(F.STEEL,...[-.14,.14].map(d=>turnedZ([[0,.07],[.03,.07],[.03,.05],[.0,.05]],12).turned(0,PI/2).moved(...low.at(f+d,.16+k*.65,.002))))
  const v=half*.8,g=.4/chordAt(v)
  m.put(F.GAP,patch(low,[[v-.02,.42],[v+.02,.42],[v+.09,.42+g],[v-.09,.42+g]],.005))
}

// ---- what moves on the wings ----
// A closed section between two places: `line` gives its points at a place of the span,
// each with the texture place.
function bar(line,xs,region,m=model(),finish=F.OWN,ends=F.GREY){
  const n=line(xs[0]).length,centre=x=>{const l=line(x);return l.reduce((s,p)=>s.map((v,k)=>v+p[k]/l.length),[0,0,0])}
  const S=surface((x,u)=>{const l=line(x),i=min(n-1,max(0,Math.floor(u))),j=min(n-1,i+1),k=min(1,max(0,u-i)),a=l[i],b=l[j];return [0,1,2].map(q=>a[q]+(b[q]-a[q])*k)},p=>{const c=centre(p[0]);return [0,p[1]-c[1],p[2]-c[2]]})
  m.put(finish,painted(hide(S,xs,steps(0,n-1,n-1)),region,v=>line(xs[0])[min(n-1,Math.round(v[7]))][3]))
  for(const [x,k] of [[xs[0],-1],[xs.at(-1),1]])m.put(ends,face(line(x).map(p=>p.slice(0,3)),[k,0,0]))
  return m
}
const spread=(a,b,n)=>steps(a,b,n)
export function movingPart(type,{id,kind,at}){
  const s=shapeOf(type),w=s.wing,P=(x,c,k)=>foil(w,x,c,k),m=model()
  if(kind==='flap'){
    const [a,b]=s.flaps[id.startsWith('flap1')?1:0],nose=.175
    const line=x=>{
      const top=c=>{const p=P(x,c,1),q=P(x,c,-1),k=c>=CHORD.lip?1:.84*Math.sqrt(max(0,1-((CHORD.lip-c)/nose)**2));return [x,q[1]+(p[1]-q[1])*k+(c<CHORD.lip?0:0),p[2],c]}
      const low=c=>[...P(x,c,-1),c]
      return [top(1),top(.93),top(.86),top(CHORD.lip),top(CHORD.lip-.004),top(.77),top(.71),top(.665),top(CHORD.flap+.003),low(CHORD.flap+.012),low(.72),low(.82),low(.92),low(1)]
    }
    bar(line,spread(a+.02,b-.02,5),R.FLAP,m)
    // A second small wing in front lets the air through when the flap is out.
    for(const x of steps(a+(b-a)*.2,b-(b-a)*.2,2)){const p=P(x,.7,-1);m.put(F.STEEL,box(p[0]-.05,p[0]+.05,p[1]-.02,p[1]+.1,p[2]-.12,p[2]+.18))}
  }else if(kind==='slat'){
    for(const [a,b] of s.slats){
      const n=Math.max(1,Math.round((b-a)/(TYPES[type].long*.07)))
      for(let i=0;i<n;i++){
        const x0=a+(b-a)*i/n+.012,x1=a+(b-a)*(i+1)/n-.012,xs=spread(x0,x1,2)
        const T=surface((x,c)=>P(x,c,1),()=>[0,1,-.2]),B=surface((x,c)=>P(x,c,-1),()=>[0,-1,-.2])
        m.put(F.ALUMINIUM,hide(T,xs,[0,.0015,.006,.018,.04],.009),hide(B,xs,[0,.0015,.006,.018,.05],.009))
        m.put(F.OWN,painted(hide(T,xs,[.04,.085,CHORD.slat],.009),R.FLAP,.1))
        // Its hollow back, seen when it is out.
        m.put(F.GREY,hide(T,xs,[.012,.05,CHORD.slat],-.004).reversed(),hide(B,xs,[.012,.05],-.004).reversed())
        const edge=(S,c,n)=>{const v=xs.map(x=>[S.at(x,c,.009),S.at(x,c,-.004)]);for(let j=1;j<v.length;j++)m.put(F.GREY,face([v[j-1][0],v[j][0],v[j][1],v[j-1][1]],n))}
        edge(T,CHORD.slat,[0,0,1])
        edge(B,.05,[0,0,1])
        for(const [x,k] of [[x0,-1],[x1,1]])m.put(F.GREY,face([...steps(0,CHORD.slat,6).map(c=>T.at(x,c,.009)),...steps(CHORD.slat,.0,5).map(c=>T.at(x,c,-.03))],[k,0,0]))
      }
    }
  }else if(kind==='spoiler'){
    for(const [a,b] of s.spoilers){
      const n=Math.max(1,Math.round((b-a)/(TYPES[type].long*.052)))
      for(let i=0;i<n;i++){
        const x0=a+(b-a)*i/n+.015,x1=a+(b-a)*(i+1)/n-.015,xs=[x0,x1],T=surface((x,c)=>P(x,c,1),()=>[0,1,0])
        m.put(F.OWN,painted(hide(T,xs,[CHORD.spoiler+.002,.74,CHORD.lip-.002],.004),R.FLAP,.7))
        m.put(F.GREY,hide(T,xs,[CHORD.spoiler+.002,CHORD.lip-.002],-.03).reversed())
        const q=[[x0,CHORD.spoiler+.002],[x1,CHORD.spoiler+.002],[x1,CHORD.lip-.002],[x0,CHORD.lip-.002]]
        q.forEach((p,j)=>{const o=q[(j+1)%4],n=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]][j];m.put(F.GREY,face([T.at(...p,.004),T.at(...o,.004),T.at(...o,-.03),T.at(...p,-.03)],n))})
        // The jack that lifts it.
        const j=T.at((x0+x1)/2,.75,-.03);m.put(F.STEEL,rod(j,[j[0],j[1]-.16,j[2]-.1],.022,6))
      }
    }
  }else if(kind==='aileron'){
    const [a,b]=s.aileron,line=x=>{const c0=CHORD.aileron,mid=c=>{const p=P(x,c,1),q=P(x,c,-1);return [x,(p[1]+q[1])/2,p[2],c]};return [[...P(x,1,1),1],[...P(x,.88,1),.88],[...P(x,c0+.035,1),.78],mid(c0+.002),[...P(x,c0+.035,-1),.78],[...P(x,.88,-1),.88],[...P(x,1,-1),1]]}
    bar(line,spread(a+.02,b-.02,4),R.FLAP,m)
    for(const x of steps(a+.5,b-.3,4)){const p=P(x,1,1);m.put(F.BLACK,rod([p[0],p[1],p[2]-.03],[p[0],p[1]-.02,p[2]+.2],.006,4))}
  }else if(kind==='elevator'){
    const [q0,q1]=[s.stabiliser[0][0],s.stabiliser[1][0]],Q=(x,c,k)=>foil(s.stabiliser,x,c,k,0)
    hinged(m,Q,spread(q0+(q1-q0)*(s.stabiliser[0][0]>.2?.12:.05),q1-.08,4),CHORD.elevator,R.TAIL,false)
    for(const x of steps(q1*.55,q1-.25,3)){const p=Q(x,1,1);m.put(F.BLACK,rod([p[0],p[1],p[2]-.03],[p[0],p[1],p[2]+.2],.006,4))}
  }else if(kind==='rudder'){
    const top=s.fin[1][0],Q=(h,c,k)=>finAt(s.fin,h,c,k)
    hinged(m,Q,spread(top*.05,top-.06,6),CHORD.rudder,R.FIN,true)
    for(const h of steps(top*.5,top-.3,3)){const p=Q(h,1,1);m.put(F.BLACK,rod([p[0],p[1],p[2]-.03],[p[0],p[1],p[2]+.2],.006,4))}
  }
  return around(m,at)
}
// A rudder with a round front and hinges.
function hinged(m,at,xs,c0,region,upright){
  const cs=[c0+.03,.8,.9,1]
  for(const k of SIDES)m.put(F.OWN,skinOf(at,xs,cs,k,region,upright))
  const S=surface((x,a)=>{const p=at(x,c0+.03,1),q=at(x,c0+.03,-1),z=p[2]-(at(x,c0+.03,1)[2]-at(x,c0+.004,1)[2])*cos(a),k=(sin(a)+1)/2;return [q[0]+(p[0]-q[0])*k,q[1]+(p[1]-q[1])*k,z]},()=>[0,0,-1])
  m.put(F.OWN,painted(hide(S,xs,[-PI/2,-.6,0,.6,PI/2]),region,c0))
  for(const [x,k] of [[xs[0],-1],[xs.at(-1),1]])rib(at,x,c0+.03,1,upright?[0,k,0]:[k,0,0],F.GREY,m)
}

// ---- the tail ----
export function tailPiece(type,fine=true,m=model()){
  const s=shapeOf(type),top=s.fin[1][0],Q=(h,c,k)=>finAt(s.fin,h,c,k),hs=steps(0,top,fine?9:2),end=fine?CHORD.rudder-.004:1
  const cs=[...(fine?FRONT:COARSE).filter(c=>c<end-.02),...fine?[]:[.72],end]
  for(const k of SIDES)m.put(F.OWN,skinOf(Q,hs,cs,k,R.FIN,true))
  if(fine){
    const S=surface((h,k)=>{const p=Q(h,end,1),q=Q(h,end,-1);return [q[0]+(p[0]-q[0])*k,p[1],p[2]]},()=>[0,0,1])
    m.put(F.GREY,hide(S,hs,[0,1]))
  }
  // A round cap on the fin.
  const cap=surface((k,c)=>{const p=Q(top,c,1);return [p[0]*k,p[1]+.09*Math.sqrt(max(0,1-k*k))*max(0,sin(PI*min(1,c+.03)))**.4,p[2]]},()=>[0,1,0])
  m.put(F.OWN,painted(hide(cap,fine?[-1,-.7,0,.7,1]:[-1,0,1],fine?[0,.03,.12,.3,.6,.85,1]:[0,.2,1]),R.FIN,9))
  dorsal(type,m,fine)
  const Z=(x,c,k)=>foil(s.stabiliser,x,c,k,0),[x0,x1]=[s.stabiliser[0][0],s.stabiliser[1][0]],zs=steps(x0,x1,fine?6:1),e=fine?CHORD.elevator-.004:1
  for(const side of SIDES){
    const half=model()
    for(const k of SIDES)half.put(F.OWN,skinOf(Z,zs,[...(fine?FRONT:COARSE).filter(c=>c<e-.02),...fine?[]:[.72],e],k,R.TAIL,false))
    if(fine){const S=surface((x,k)=>{const p=Z(x,e,1),q=Z(x,e,-1);return [x,q[1]+(p[1]-q[1])*k,p[2]]},()=>[0,0,1]);half.put(F.GREY,hide(S,zs,[0,1]))}
    const tip=surface((k,c)=>{const p=Z(x1,c,k>0?1:-1),y=s.stabiliser[1][3];return [x1+.12*Math.sqrt(max(0,1-k*k))*max(0,sin(PI*min(1,c+.03)))**.5,y+(p[1]-y)*abs(k),p[2]]},()=>[1,0,0])
    half.put(F.OWN,painted(hide(tip,fine?[-1,-.6,0,.6,1]:[-1,0,1],fine?[0,.03,.12,.4,.7,1]:[0,.3,1]),R.TAIL,.5))
    if(fine)half.put(F.ALUMINIUM,...SIDES.map(k=>hide(surface((x,c)=>Z(x,c,k),()=>[0,k,0]),zs,[0,.0015,.006,.02],.004)))
    m.add(side>0?half:half.mirrored())
  }
  if(!fine)return m
  m.put(F.ALUMINIUM,...SIDES.map(k=>hide(surface((h,c)=>Q(h,c,k),()=>[k,0,0]),hs,[0,.0015,.006,.02],.004)))
  if(s.stabiliser[0][0]<.1){
    // Where fin and tailplane meet high up sits a bullet.
    const [,z,c,y]=s.stabiliser[0];paint(m,R.FIN,9,pod([0,y,z+c*.46],[.52,.56,c*1.6],.4,20,12))
  }
  return m
}
// The ridge in front of the fin.
function dorsal(type,m,fine){
  const s=shapeOf(type),long={regional:3.4,narrow:2.3,bizjet:1.6}[type]
  if(!long)return
  const [,z0,,y0,thick]=s.fin[0],h=s.fin[1][0]*.24,front=finAt(s.fin,h,0,1),n=fine?6:2
  const S=side=>surface((u,k)=>{const z=z0-long+(front[2]+.25-z0+long)*u,{yc,up}=section(type,z),low=yc+up-.06,top=low+(front[1]-low)*max(0,u)**1.7;return [side*(thick*.42*u*(1-k)+.012),low+(top-low)*k,z]},()=>[side,.3,0])
  for(const side of SIDES)m.put(F.OWN,painted(hide(S(side),steps(0,1,n),[0,.6,1]),R.FIN,9))
}
export const wingMovers=type=>movers(type)
