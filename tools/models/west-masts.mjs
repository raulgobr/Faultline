import {F,HALF,Model,SIDES,TAU,kit,letters,merge,sheet,slab,steps,vertex,Mesh} from './west-parts.mjs'

// Masts, aerials and tanks that stand high above Fort Calder.

// The close-up of `fortLattice`: six metres of a mast one metre wide. The game
// stretches it, so everything on it stays simple in its outline.
export const mastPiece=()=>{
  const m=new Model(true),bays=5,high=6/bays,at=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
  for(let k=0;k<4;k++){
    const [x,z]=at[k],[u,w]=at[(k+1)%4],sx=Math.sign(x),sz=Math.sign(z)
    // Legs are angle sections, their flat sides outwards.
    m.slab(F.OWN,x,3,z-sz*.045,.018,6,.1).slab(F.OWN,x-sx*.045,3,z,.1,6,.018)
    for(let i=0;i<bays;i++){
      const y=i*high,a=i%2?[u,y,w]:[x,y,z],b=i%2?[x,y+high,z]:[u,y+high,w],along=[u-x,0,w-z],out=[-(w-z),0,u-x]
      m.beam(F.OWN,a,b,.05,.014,out).beam(F.OWN,[x,y+high,z],[u,y+high,w],.045,.014,out)
      // A gusset with its bolts where the bars meet the leg.
      const px=i%2?x:u,pz=i%2?z:w,d=i%2?1:-1,o=[Math.sign(out[0])*.006,0,Math.sign(out[2])*.006]
      const g=[px+along[0]*.07*d+o[0],y+high-.05,pz+along[2]*.07*d+o[2]]
      m.slab(F.GALVANISED,...g,along[0]?.17:.014,.2,along[2]?.17:.014)
      for(const e of [-.05,.05])m.add(kit.bolt({r:.012,at:[g[0]+out[0]*.008+along[0]*e*.7,g[1]+e,g[2]+out[2]*.008+along[2]*e*.7],out,n:5,washer:false}))
    }
    // The flange at the foot, bolted to the piece below.
    m.slab(F.GALVANISED,x-sx*.05,.012,z-sz*.05,.17,.024,.17)
    for(const e of SIDES)m.add(kit.bolt({r:.014,at:[x-sx*.05+e*.05,.024,z-sz*.05-e*.05],out:[0,1,0],n:6}))
  }
  // Rungs up the inside of one face, and cables in clips.
  for(const s of SIDES)m.slab(F.GALVANISED,s*.17,3,-.4,.02,6,.03)
  for(let i=0;i<20;i++)m.bar(F.GALVANISED,[-.17,.15+i*.3,-.4],[.17,.15+i*.3,-.4],.011,6)
  for(let i=0;i<3;i++)m.bar(F.RUBBER,[.27+i*.05,0,-.42],[.27+i*.05,6,-.42],.018,6)
  for(let i=0;i<6;i++)m.slab(F.STEEL,.32,.5+i,-.42,.2,.03,.05)
  return m
}
// The close-up of `fortDish`: a bowl of one metre radius, open to +z.
export const dishPiece=()=>{
  const m=new Model(true),bowl=sheet(steps(0,1,9),steps(0,TAU,36),(r,a)=>[r*Math.cos(a),r*Math.sin(a),.42*r*r])
  m.put(F.OWN,bowl,bowl.reversed().moved(0,0,-.012))
  m.put(F.OWN,kit.tubeMesh(kit.arc(1,0,TAU,40).slice(0,-1).map(([a,b])=>[a,b,.42]),.022,{n:7,closed:true}))
  for(let i=0;i<12;i++){
    const a=i/12*TAU
    m.put(F.OWN,kit.tubeMesh(steps(.12,.99,6).map(r=>[r*Math.cos(a),r*Math.sin(a),.42*r*r-.035]),.016,{n:5}))
  }
  for(const r of [.35,.7])m.put(F.OWN,kit.tubeMesh(kit.arc(r,0,TAU,30).slice(0,-1).map(([a,b])=>[a,b,.42*r*r-.03]),.014,{n:5,closed:true}))
  m.put(F.DARK_STEEL,kit.turn([[.17,-.2],[.17,-.03],[.1,-.01]],18))
  for(let i=0;i<3;i++){const a=i/3*TAU+HALF;m.bar(F.STEEL,[Math.cos(a)*.82,Math.sin(a)*.82,.3],[Math.cos(a)*.07,Math.sin(a)*.07,.86],.014,6)}
  return m.put(F.WHITE,kit.turn([[0,.8],[.09,.8],[.11,.86],[.11,.95],[.07,.99],[0,1]],18))
}
// The white ball over an aerial: triangles of plastic in a frame of thin ribs.
const ball=(r,n)=>{
  const g=(1+Math.sqrt(5))/2,v=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(p=>{const l=Math.hypot(...p);return p.map(x=>x/l*r)})
  let list=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]].map(t=>t.map(i=>v[i]))
  const mid=(a,b)=>{const p=a.map((x,i)=>x+b[i]),l=Math.hypot(...p);return p.map(x=>x/l*r)}
  for(let k=0;k<n;k++)list=list.flatMap(([a,b,c])=>{const d=mid(a,b),e=mid(b,c),f=mid(c,a);return [[a,d,f],[d,b,e],[f,e,c],[d,e,f]]})
  return list
}
export const fortBall=fine=>{
  const m=new Model(fine),r=4.1,low=-3.35
  const mesh=new Mesh()
  for(const t of ball(r,2)){
    if(t.every(p=>p[1]<low))continue
    const c=t[0].map((x,i)=>(x+t[1][i]+t[2][i])/3),l=Math.hypot(...c)
    // Every panel is flat, so the ball shows its facets.
    mesh.tri(...t.map(p=>vertex(p,c.map(x=>x/l),p[0],p[1])))
  }
  m.put(F.OWN,mesh)
  if(fine)for(const t of ball(r+.012,2))for(let i=0;i<3;i++){
    const a=t[i],b=t[(i+1)%3]
    if(a[1]<low||b[1]<low||a[0]+a[1]*3+a[2]*7<b[0]+b[1]*3+b[2]*7)continue
    m.beam(F.GREY,a,b,.05,.02,a)
  }
  m.spin(F.GALVANISED,[[2.8,-3.5],[2.8,-3.0],[2.6,-2.95],[2.4,-2.95]],fine?32:16)
  return m.near(()=>{
    for(let i=0;i<16;i++){const a=i/16*TAU;m.box(F.STEEL,Math.sin(a)*2.83,-3.28,Math.cos(a)*2.83,.12,.3,.12,.01)}
    m.spin(F.RED_LENS,[[.07,0],[.07,.12],[0,.17]],14,0,r+.02,0)
  })
}
// The house below it, 8.4 m square and flat on top.
export const fortBallHouse=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,1.7,0,8.4,3.4,8.4,.03).box(F.SAND,0,3.5,0,9,.3,9,.04)
  m.box(F.DARK_STEEL,0,1.2,4.22,1.3,2.4,.12,.02).slab(F.WINDOW,2.7,2.1,4.21,1.5,.9,.03)
  if(!fine)return m
  for(let k=0;k<4;k++){
    const side=new Model(true)
    for(let i=1;i<13;i++)side.slab(F.CONCRETE,0,i*.255,4.205,8.3,.012,.012)
    for(const u of [-4,-2.05,2.05,4])side.box(F.STONE,u,1.7,4.24,.36,3.4,.12,.02)
    side.slab(F.GAP,0,3.34,4.36,8.6,.012,.02).tube(F.YELLOW,[[-4.4,4.65,4.4],[4.4,4.65,4.4]],.022,7).tube(F.YELLOW,[[-4.4,4.15,4.4],[4.4,4.15,4.4]],.016,6)
    for(let i=0;i<6;i++)side.bar(F.YELLOW,[-4.4+i*1.76,3.65,4.4],[-4.4+i*1.76,4.65,4.4],.022,7)
    if(k)side.add(kit.louvre({w:1.3,h:.8,at:[k%2?-.9:.9,2.3,4.2],finish:F.GALVANISED})).add(kit.wallLamp({kind:'bulkhead',size:.2,at:[2.9,2.9,4.2]}))
    m.add(side.parts,{yaw:k*HALF})
  }
  m.box(F.OWN,0,1.16,4.29,1.12,2.26,.05,.01).add(kit.grabHandle({w:.3,at:[-.38,1.15,4.315],roll:HALF})).add(kit.wallLamp({kind:'barn',size:.3,at:[0,2.95,4.2]})).box(F.STONE,0,.06,4.8,1.7,.12,1,.02)
  for(const y of [.45,1.2,1.95])m.bar(F.STEEL,[.58,y-.08,4.3],[.58,y+.08,4.3],.022,8,true)
  m.put(F.WHITE,kit.border(kit.rect(1.66,1.06),kit.rect(1.44,.84),{z1:.07,bevel:.01}).moved(2.7,2.1,4.2)).slab(F.WHITE,2.7,2.1,4.24,.05,.9,.04).box(F.STONE,2.7,1.5,4.28,1.8,.09,.24,.015)
  m.add(kit.ladder({h:4.4,w:.44,step:.3,stand:.16,cage:true,at:[-3,0,4.2],out:[0,0,1],finish:F.YELLOW})).tube(F.GALVANISED,kit.bend([[3.7,3.3,4.45],[3.7,2.9,4.33],[3.7,.2,4.33],[3.7,.08,4.5]],.1,3),.05,10)
  return m.add(letters('RD 1',.4,F.OLIVE,{at:[-1.3,2.5,4.213]}))
}
// The tank of the water tower, its middle at the origin, 8.6 m across.
export const fortTank=fine=>{
  const m=new Model(fine),n=fine?36:20,r=4.3
  m.spin(F.OWN,[[0,-3.35],[2,-3.25],[3.7,-2.95],[r,-2.5],[r,2.6],[r-.03,2.68]],n).spin(F.OLIVE,[[4.46,2.62],[4.46,2.72],[.5,4.25],[.42,4.4],[0,4.42]],n)
  m.spin(F.DARK_STEEL,[[r,-2.7],[5.1,-2.7],[5.1,-2.6],[r,-2.6]],n)
  // The balcony with its rail.
  const ring=(rad,y,t,f,k)=>m.put(f,kit.tubeMesh(kit.arc(rad,0,TAU,k).slice(0,-1).map(([a,b])=>[a,y,b]),t,{n:fine?5:3,closed:true}))
  ring(5.02,-1.55,.026,F.GALVANISED,fine?32:16);ring(5.02,-2.06,.018,F.GALVANISED,fine?32:16)
  for(let i=0;i<(fine?24:12);i++){const a=i/(fine?24:12)*TAU;m.bar(F.GALVANISED,[Math.cos(a)*5.02,-2.6,Math.sin(a)*5.02],[Math.cos(a)*5.02,-1.55,Math.sin(a)*5.02],.022,fine?6:3)}
  if(!fine)return m
  // Rings and staggered seams of riveted plates.
  for(const y of [-2.5,-.8,.9,2.55]){
    m.spin(F.OWN,[[r,y-.09],[r+.022,y-.085],[r+.022,y+.085],[r,y+.09]],n)
    if(Math.abs(y)<2)for(let i=0;i<40;i++){const a=i/40*TAU;m.add(kit.rivet({r:.03,at:[Math.cos(a)*(r+.02),y+(i%2?.05:-.05),Math.sin(a)*(r+.02)],out:[Math.cos(a),0,Math.sin(a)]}))}
  }
  for(let k=0;k<3;k++)for(let i=0;i<10;i++){const a=(i+k*.5)/10*TAU;m.beam(F.OWN,[Math.cos(a)*(r+.01),-2.4+k*1.7,Math.sin(a)*(r+.01)],[Math.cos(a)*(r+.01),-.9+k*1.7,Math.sin(a)*(r+.01)],.14,.02,[Math.cos(a),0,Math.sin(a)])}
  for(let i=0;i<24;i++){const a=i/24*TAU,c=Math.cos(a),s=Math.sin(a);m.beam(F.DARK_STEEL,[c*(r-.1),-3.0,s*(r-.1)],[c*5.05,-2.72,s*5.05],.06,.1).beam(F.OLIVE,[c*4.4,2.76,s*4.4],[c*.5,4.27,s*.5],.05,.05)}
  m.add(kit.ladder({h:7.1,w:.46,step:.3,stand:.2,cage:true,at:[0,-2.6,-r],out:[0,0,-1],finish:F.GALVANISED}))
  m.bar(F.GALVANISED,[.9,3.6,-1.2],[.9,4.6,-1.2],.09,10).spin(F.GALVANISED,[[.2,4.55],[.2,4.6],[.05,4.75]],14,.9,0,-1.2)
  return m.bar(F.CLEAR,[2.6,-2.3,-3.52],[2.6,2.4,-3.52],.03,8).bar(F.RED,[2.6,-2.3,-3.52],[2.6,.9,-3.52],.018,6)
}
