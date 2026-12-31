import {mix,smooth} from '../../src/game/automotive-mesh.js'
import {plan,along,section,mouth,gaps,spine} from '../../src/game/fighter-mesh.js'
import {Bag,F,TAU,merge,sheet,sweep,strip,round,lathe,block,steps,vertex,put,rod,on,stick,line,bolt,lying,disc,fan,beam} from './jet-kit.mjs'

// Where the air goes in and where it comes out.
const {trunk,belly,nozzle,AXIS,cockpit,sill}=plan,S=along
const around=(r,a,y=AXIS)=>[r*Math.sin(a),y+r*Math.cos(a)]
// A band around the axis of the engine, from [radius, station] pairs.
const shell=(profile,n,{inward=false,y=AXIS,x=0}={})=>lying(lathe(profile,n,{inward})).moved(x,y,S(0))

// --- The mouth ----------------------------------------------------------------
// The lip is one bent sheet of metal with a rounded front edge.
export function lip(){
  const bag=new Bag(),rows=[[5.1,-.004],[5.03,-.004],[5,.0],[4.978,.004],[4.962,.012],[4.957,.02],[4.96,.029],[4.972,.037],[5,.044],[5.06,.05],[5.2,.055],[5.4,.06]]
  bag.add(F.OWN,mouth(rows).both())
  // The very edge, rubbed bright, and the row of screws that holds the lip.
  const edge=a=>{
    const [w,top,low,mid,e]=belly(4.98)
    return section([w-.02,Math.min(top,1.62)-.02,low+.02,mid,e],4.9545,a,plan.hug(4.98))
  }
  bag.add(F.ALUMINIUM,sweep(steps(0,Math.PI,40).map(a=>vertex(edge(a),[0,0,-1])),round(.0052,4)).both())
  bag.both(F.STEEL,...steps(.75,3.05,20).map(a=>stick(bolt(.0065,.0025),trunk,5.2,a)))
  bag.both(F.GAP,line(trunk,steps(.7,Math.PI-.01,18).map(a=>[5.235,a]),.008))
  // A plate in front keeps the slow air along the fuselage out of the duct.
  const y=x=>1.522-.20*x*x,front=x=>4.8+.12*(x/.56)**2
  const face=(up,h)=>sheet(steps(-.56,.56,10),[0,.08,1],(x,t)=>[x,y(x)+h,S(mix(front(x),5.05,t))],{up}).map(v=>v)
  const top=face(true,.012),low=face(true,0).reversed()
  bag.add(F.OWN,top,low)
  bag.add(F.ALUMINIUM,sweep(steps(-.56,.56,12).map(x=>vertex([x,y(x)+.006,S(front(x))],[0,0,-1])),round(.0068,4)))
  for(const x of steps(-.48,.48,8))bag.add(F.STEEL,put(bolt(.0062,.0022),[x,y(x)+.012,S(4.96)],[0,1,0]))
  for(const x of [-.3,0,.3])bag.add(F.DARK_STEEL,beam([x,y(x)+.01,S(4.93)],[x,y(x)+.1,S(5.02)],.016,.1))
  return bag
}
// The duct turns from a flat mouth into a round tube on its way to the engine.
const END=7.35,FAN=.425
function throatAt(s,a){
  const t=smooth(5.35,END,s),[w,top,low,mid,e]=belly(4.98)
  return section([mix(w-.06,FAN,t),mix(Math.min(top,1.62)-.06,1.5+FAN,t),mix(low+.06,1.5-FAN,t),mix(mid,1.5,t),mix(e,1,t)],s,a,plan.hug(4.98)*(1-t))
}
function ductInside(bag){
  const rows=[5.4,5.55,5.75,6,6.3,6.6,6.95,END]
  bag.add(F.GREY,sheet(rows,steps(0,Math.PI,16),throatAt,{flip:true,h:.03}).both())
  const seam=s=>steps(.02,Math.PI-.02,14).map(a=>on(throatAt,s,a,true))
  for(const s of [5.62,6.35])bag.both(F.GAP,sweep(seam(s),strip(.012,.004)))
  // First row of the engine: a cone, twisted blades and the ring around them.
  const z=S(END-.02),y=1.5
  bag.add(F.DARK_STEEL,disc(FAN,28).turned(0,-TAU/4).moved(0,y,z+.12))
  bag.add(F.WHITE,lying(lathe([[.0001,0],[.05,.03],[.09,.09],[.115,.17]],18)).moved(0,y,z-.13))
  bag.add(F.BLACK,sweep(steps(0,1,12).map(t=>{const a=t*TAU*1.1,r=.012+.1*t;return vertex([r*Math.sin(a),y+r*Math.cos(a),z-.13+.16*t*t+.012],[Math.sin(a)*.8,Math.cos(a)*.8,-.6])}),strip(.016,.004)))
  const vane=(a,r0,r1,w,twist,at,both)=>{
    const m=sheet([0,.5,1],[-1,0,1],(t,u)=>{
      const r=mix(r0,r1,t),lean=mix(twist,twist*1.7,t)
      return [u*w*.5*Math.cos(lean)*(1+t*.6),r,at+u*w*.5*Math.sin(lean)+.006*u*u]
    },{flip:true})
    return (both?merge(m,m.reversed()):m).turned(2,a)
  }
  bag.add(F.STEEL,fan(26,a=>vane(a,.11,FAN-.006,.062,.62,z+.03,false).moved(0,y,0)))
  bag.add(F.ALUMINIUM,fan(9,a=>merge(sheet([.1,FAN],[-1,0,1],(r,u)=>[u*.012*(1-Math.abs(u)*.2),r,z-.03+u*.04],{flip:true})).turned(2,a+.1).moved(0,y,0)))
}

// --- The nozzle ---------------------------------------------------------------
// Outer flaps with a seal between each two, their rods, and the inner row.
export function petals(){
  const bag=new Bag(),{from,to,wide,narrow}=nozzle,count=16,step=TAU/count
  const outer=[[wide,from],[wide*.993,from+.16],[wide*.972,from+.36],[mix(wide,narrow,.52)+.004,from+.68],[mix(wide,narrow,.8),from+.9],[narrow+.004,to]]
  const lift=(list,d)=>list.map(([r,s])=>[r+d,s])
  const span=(list,a,b,n,o={})=>lying(lathe(list,n,{from:a,to:b,...o})).moved(0,AXIS,S(0))
  for(let i=0;i<count;i++){
    const a=step*(i+.5),half=step*.41
    // The flap, its folded edges and its thickness at the rear.
    bag.add(F.OWN,span(lift(outer,.006),a-half,a+half,3))
    for(const side of [-1,1]){
      const b=a+side*half
      bag.add(F.OWN,sweep(outer.map(([r,s])=>{const [x,y]=around(r+.007,b);return vertex([x,y,S(s)],[Math.sin(b),Math.cos(b),0])}),[[-.007,0,-1,.2],[-.0045,.0075,-.4,.9],[.0045,.0075,.4,.9],[.007,0,1,.2]]))
    }
    bag.add(F.OWN,span([[narrow+.012,to],[narrow-.02,to+.002]],a-half,a+half,3))
    // Two stiffening ribs and the rod that moves it.
    for(const t of [-.45,.45]){
      const b=a+t*half
      bag.add(F.OWN,sweep(outer.slice(1).map(([r,s])=>{const [x,y]=around(r+.005,b);return vertex([x,y,S(s)],[Math.sin(b),Math.cos(b),0])}),[[-.005,0,-.9,.3],[0,.006,0,1],[.005,0,.9,.3]]))
    }
    const [ax,ay]=around(wide+.012,a),[bx,by]=around(wide*.976+.012,a)
    bag.add(F.DARK_STEEL,rod([ax,ay,S(from-.03)],[bx,by,S(from+.3)],.0085,6))
    bag.add(F.STEEL,put(block([0,.006,0],[.05,.016,.045],.004),[bx,by,S(from+.31)],[Math.sin(a),Math.cos(a),0]),put(block([0,.004,0],[.06,.018,.05],.004),[ax,ay,S(from-.04)],[Math.sin(a),Math.cos(a),0]))
    // Seals lie a little deeper and end a little earlier.
    const c=step*i
    bag.add(F.DARK_STEEL,span(lift(outer,-.004).map(([r,s],k)=>[r,k===5?s-.035:s]),c-step*.14,c+step*.14,2))
    // Inside: pale plates burnt brown towards the end, with dark joints.
    const inner=[[narrow-.02,to],[mix(wide,narrow,.72)-.055,from+.74],[wide*.80,from+.3],[wide*.80,from+.02]]
    bag.add(F.OWN,span(inner.slice(1),a-half*.97,a+half*.97,2))
    bag.add(F.OWN,span(inner.slice(0,2),a-half*.97,a+half*.97,2))
    bag.add(F.DARK_STEEL,span(lift(inner,.008),c-step*.13,c+step*.13,1))
  }
  // The ring in front of it, bolted to the fuselage.
  bag.add(F.OWN,shell([[.622,13.5],[.628,13.52],[.628,13.6],[.628,13.6],[.622,13.605],[.622,13.68],[.622,13.68],[.61,13.74]],48))
  bag.add(F.STEEL,shell([[.631,13.535],[.634,13.538],[.634,13.56],[.631,13.563]],48))
  bag.add(F.STEEL,fan(36,a=>put(bolt(.0068,.003),[...around(.629,a),S(13.585)],[Math.sin(a),Math.cos(a),0])))
  return bag
}
// Looking up the pipe: liner with rows of holes, the rings that hold the flame,
// the last wheel of the turbine and its cone.
function jetPipe(bag){
  const {wide}=nozzle,r=wide*.80,front=12.35
  bag.add(F.DARK_STEEL,shell([[r,13.76],[r,13.4],[r-.012,13.4],[r-.012,13],[r-.022,13],[r-.022,front]],28))
  bag.add(F.GREY,shell([[r-.004,13.62],[r-.004,13.52]],28),shell([[r-.016,13.3],[r-.016,13.2]],28))
  for(const [s,n,o] of [[13.57,30,0],[13.25,30,.5],[13.1,24,0]])bag.add(F.GAP,fan(n,(_,i)=>{
    const a=TAU*(i+o)/n
    return put(disc(.008,6),[...around(r-.006-(s<13.4?.012:0),a),S(s)],[-Math.sin(a),-Math.cos(a),0])
  }))
  // Gutters: rings open to the rear, on struts.
  const gutter=(radius,s)=>shell([[radius-.026,s+.05],[radius,s],[radius+.026,s+.05]],28)
  const back=(radius,s)=>shell([[radius+.024,s+.05],[radius,s+.012],[radius-.024,s+.05]],28)
  bag.add(F.OWN,gutter(.36,12.98),gutter(.21,12.9))
  bag.add(F.RUSTY,back(.36,12.98),back(.21,12.9))
  bag.add(F.DARK_STEEL,fan(12,a=>beam([.11*Math.sin(a),AXIS+.11*Math.cos(a),S(12.88)],[(r-.03)*Math.sin(a),AXIS+(r-.03)*Math.cos(a),S(12.98)],.014,.05,.003,[0,0,1])))
  bag.add(F.STEEL,shell([[.14,front],[.135,12.45],[.1,12.68],[.05,12.82],[.0001,12.86]],16))
  bag.add(F.GAP,disc(r-.02,24).turned(0,TAU/4).moved(0,AXIS,S(front+.0)))
  bag.add(F.DARK_STEEL,fan(30,a=>sheet([.13,r-.024],[-1,1],(q,u)=>[u*.022*Math.cos(.6),q,S(front+.05)-u*.022],{}).turned(2,a).moved(0,AXIS,0)))
}

// --- Everything dark: joints, ducts, the tub under the pilot --------------------
export function inside(){
  const bag=new Bag(),{from,to,half}=cockpit
  bag.add(F.OWN,gaps().both(),mouth([[5.4,.06],[5.42,.062]]).both())
  ductInside(bag)
  jetPipe(bag)
  // The tub: floor, walls, and the bulkheads in front of the feet and behind the seat.
  const deep=.66,floor=sill(4.8)-deep
  bag.both(F.GREY,sheet(steps(from,to,8),steps(0,1,4),(s,t)=>[half(s)*(1-.18*t*t),mix(sill(s)-.004,floor,t),S(s)],{flip:true}))
  bag.add(F.DARK_STEEL,sheet(steps(from,to,8),steps(-1,1,4),(s,t)=>[half(s)*.83*t,floor,S(s)],{up:true}))
  for(const [s,flip] of [[from+.004,1],[to-.004,-1]])bag.add(F.GREY,sheet([-1,1],[0,1],(t,h)=>[t*half(s),mix(floor,spine(s)[1]-.03,h),S(s)],{}).map(v=>{v[3]=0;v[4]=0;v[5]=flip}))
  return bag
}
