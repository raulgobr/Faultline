import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,sweep,block,pod,sheet,steps,mix,vertex} from '../../src/game/automotive-mesh.js'
import {Model,cube,tube,can,bolt,spin,plate,soft,run,beam} from './trucks-bits.mjs'
import {write,decal,box,wall} from './trucks-letters.mjs'

const HUB=.52,TRACK=1.02

// The end of a tank bulges a little. A flat one would mirror a single colour.
function dished(outline,[x,y],z,dir){
  const mesh=new Mesh(),rows=[[1,0,.8],[.9,.02,.35],[.5,.033,.12],[0,.037,0]]
  const at=([px,py,nx,ny],[k,lift,lean])=>{
    const l=Math.hypot(lean,1),out=Math.sign(nx*px+ny*py)*lean/l
    return vertex([x+px*k,y+py*k,z+dir*lift],[nx*out,ny*out,dir/l])
  }
  for(let i=1;i<outline.length;i++)for(let j=1;j<rows.length;j++)
    mesh.quad(at(outline[i-1],rows[j-1]),at(outline[i],rows[j-1]),at(outline[i],rows[j]),at(outline[i-1],rows[j]))
  return mesh
}
// Two rails of pressed steel with everything that hangs between them. `fine`
// is the close-up. The plain version keeps the same outline in a tenth of it.
export class Chassis{
  constructor({axles,steered=-3.37,from=-4.3,to=4.62,guard,fine}){
    Object.assign(this,{axles,steered,from,to,fine,guardFinish:guard})
    this.m=new Model()
  }
  build(){
    this.rails()
    this.runningGear()
    for(const z of this.axles)this.guard(z)
    return this
  }
  rails(){
    const {m,fine,from,to}=this,long=to-from,mid=(from+to)/2
    for(const s of [-1,1]){
      if(!fine){m.put(F.OWN,cube([s*.42,.9,mid],[.09,.28,long]));continue}
      m.put(F.OWN,cube([s*.46,.9,mid],[.012,.28,long]),cube([s*.42,1.034,mid],[.08,.012,long]),cube([s*.42,.766,mid],[.08,.012,long]))
      for(let i=0;i<13;i++)for(const y of [.84,.96])m.put(F.DARK_STEEL,bolt([s*.466,y,from+.5+i*(long-.7)/12],s>0?'x':'X',.013,.01))
      // Brake pipe and loom are clipped to the inside of the web.
      m.put(F.BLACK,tube([[s*.49,1.0,-1.9],[s*.49,1.0,to-.3]],.014,{n:5}))
      m.put(F.COPPER,tube([[s*.483,.975,-1.9],[s*.483,.975,to-.3]],.005,{n:4}))
    }
    for(const z of [-3.9,-2.3,-.2,1.2,2.1,3.24,4.45])m.put(F.OWN,cube([0,.9,z],[.84,.2,fine?.07:.09],'xX'))
  }
  runningGear(){
    const {m,fine,axles,steered}=this,n=fine?12:6,rear=axles.filter(z=>z>0),first=rear[0]
    m.put(F.DARK_STEEL,tube([[0,.66,-2.1],[0,.58,first-.3]],.055,{n}))
    if(fine){
      for(const z of [-1.95,.2,first-.42])m.put(F.STEEL,can([0,mix(.66,.58,(z+2.1)/(first+1.8)),z],'z',.085,.06,12))
      m.put(F.DARK_STEEL,block([0,.72,-2.55],[.62,.46,.9],.09),pod([0,.6,-3.2],[.7,.44,.9],.4,14,6))
      for(let i=0;i<5;i++)m.put(F.DARK_STEEL,cube([0,.72,-2.85+i*.15],[.65,.4,.02]))
    }
    for(const z of axles){
      const drive=rear.includes(z)
      m.put(F.DARK_STEEL,tube([[-.88,HUB,z],[.88,HUB,z]],drive?.085:.06,{n,caps:false}))
      if(drive)m.put(F.DARK_STEEL,pod([0,HUB,z],[.46,.44,.5],.8,fine?16:8,fine?8:4))
      if(!fine)continue
      for(const s of [-1,1]){
        // Leaf springs with their U-bolts, a damper and the brake chamber.
        for(let i=0;i<5;i++){
          const half=.56-i*.085,y=HUB+.13+i*.019
          m.put(F.DARK_STEEL,run(steps(-half,half,8).map(t=>[s*.58,y+.24*t*t,z+t]),beam(.085,.015)))
        }
        for(const d of [-.075,.075])m.put(F.STEEL,tube([[s*.53,HUB-.09,z+d],[s*.53,HUB+.27,z+d],[s*.63,HUB+.27,z+d],[s*.63,HUB-.09,z+d]],.011,{n:5}))
        m.put(F.BLACK,can([s*.72,.55,z+.24],'y',.036,.24,10))
        m.put(F.STEEL,can([s*.72,.78,z+.24],'y',.018,.2,8))
        m.put(F.DARK_STEEL,can([s*.74,HUB+.04,z-.3],'z',.095,.15,14,{bevel:.015,foot:true}))
        m.put(F.RUBBER,tube([[s*.74,HUB+.1,z-.24],[s*.68,HUB+.3,z-.2],[s*.5,.95,z-.12]],.011,{n:5,bend:.1}))
      }
    }
    if(fine)for(const s of [-1,1])m.put(F.STEEL,tube([[s*.8,.44,steered+.2],[0,.42,steered+.22]],.02,{n:7,caps:false}))
  }
  // A guard over each wheel behind the cab, on two stays, with a flap.
  guard(z){
    const {m,fine,steered,guardFinish}=this
    if(z===steered)return
    const k=fine?18:8,arc=steps(.2,Math.PI-.2,k).map(t=>vertex([0,HUB+.565*Math.sin(t),z+.565*Math.cos(t)],[0,Math.sin(t),Math.cos(t)]))
    const over=fine?[[-.172,-.02,-1,0],[-.172,.006,-.8,.6],[-.16,.016,-.1,1],[-.06,.018,0,1],[-.05,.026,-.3,.9],[.05,.026,.3,.9],[.06,.018,0,1],[.16,.016,.1,1],[.172,.006,.8,.6],[.172,-.02,1,0]]:
      [[-.17,-.02,-1,0],[-.165,.016,-.3,.95],[.165,.016,.3,.95],[.17,-.02,1,0]]
    for(const s of [-1,1]){
      const at=mesh=>mesh.moved(s*TRACK,0,0)
      m.put(guardFinish,at(sweep(arc,over,{caps:false})))
      m.put(F.PLASTIC,at(sweep(arc.map(v=>vertex(v,[-v[3],-v[4],-v[5]])),[[-.165,.001,0,1],[.165,.001,0,1]])))
      if(!fine)continue
      for(const t of [.75,Math.PI-.75]){
        const y=HUB+.585*Math.sin(t),q=z+.585*Math.cos(t)
        m.put(F.DARK_STEEL,tube([[s*1.16,y+.004,q],[s*.8,y+.006,q],[s*.47,Math.min(y,.98),q]],.017,{n:7,bend:.08}))
        for(const x of [.92,1.1])m.put(F.STEEL,bolt([s*x,y+.012,q],'y',.012,.01))
      }
    }
  }
  flap(z,{text,low=.24}={}){
    const {m,fine}=this
    for(const s of [-1,1]){
      m.put(F.RUBBER,cube([s*TRACK,.5,z],[.36,.5,.012]))
      if(!fine)continue
      m.put(F.STEEL,cube([s*TRACK,.735,z+.008],[.37,.03,.014]),cube([s*TRACK,low+.03,z+.008],[.37,.05,.006]))
      for(let i=0;i<4;i++)m.put(F.DARK_STEEL,bolt([s*TRACK-.14+i*.093,.735,z+.015],'z',.011,.008))
      for(let i=0;i<6;i++)m.put(F.RUBBER,cube([s*TRACK-.15+i*.06,.51,z+.008],[.012,.34,.006],'Z'))
      if(text)m.put(F.WHITE,decal(write(text,.062),wall('z',[s*TRACK,.52,z+.0115])))
    }
  }
  // Diesel in a flat-sided alloy tank with two straps, on the given side.
  fuel(s,z,long){
    const {m,fine}=this,at=[s*.9,.76,z]
    if(!fine){m.put(F.ALUMINIUM,block(at,[.56,.56,long],.12));return}
    const ring=soft(.56,.56,.15,5),outline=[...ring,ring[0]].map(([x,y],i)=>{
      const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])
      return [x,y,(b[1]-a[1])/l,-(b[0]-a[0])/l]
    })
    const wrap=(from,to,lift)=>sheet(outline.map((_,i)=>i),[from,to],(i,t)=>{
      const u=Math.max(0,Math.min(outline.length-1.001,i)),j=Math.floor(u),k=u-j,p=outline[j],q=outline[j+1]
      return [at[0]+mix(p[0],q[0],k)+mix(p[2],q[2],k)*lift,at[1]+mix(p[1],q[1],k)+mix(p[3],q[3],k)*lift,t]
    },{h:.2})
    const outward=mesh=>{
      for(const v of mesh.v){const dx=v[0]-at[0],dy=v[1]-at[1];if(v[3]*dx+v[4]*dy<0){v[3]*=-1;v[4]*=-1;v[5]*=-1}}
      const out=new Mesh()
      for(let i=0;i<mesh.v.length;i+=3)out.tri(mesh.v[i],mesh.v[i+1],mesh.v[i+2])
      return out
    }
    const a=z-long/2,b=z+long/2
    m.put(F.ALUMINIUM,outward(wrap(a,b,0)),dished(outline,at,b,1),dished(outline,at,a,-1))
    for(const d of [a+.004,b-.004])m.put(F.STEEL,outward(wrap(d-.006,d+.006,.006)))
    for(const d of [a+.2,b-.2]){
      m.put(F.RUBBER,outward(wrap(d-.036,d+.036,.004)));m.put(F.STEEL,outward(wrap(d-.027,d+.027,.009)))
      m.put(F.DARK_STEEL,cube([s*.6,.9,d],[.1,.44,.09]),bolt([at[0]+s*.291,at[1]-.02,d],s>0?'x':'X',.013,.03))
    }
    // Cap on its neck, tread plate on top, and the warning.
    const neck=[at[0]+s*.12,at[1]+.275,b-.42]
    m.put(F.STEEL,can(neck,'y',.062,.03,16));m.put(F.CHROME,spin([[.056,.03],[.06,.034],[.06,.062],[.052,.07],[0,.07]],16,'y',neck))
    m.put(F.CHROME,cube([neck[0],neck[1]+.078,neck[2]],[.1,.016,.018]))
    m.put(F.ALUMINIUM,cube([at[0]+s*.08,at[1]+.289,a+.36],[.3,.014,.46]))
    for(let i=0;i<4;i++)for(let j=0;j<6;j++)m.put(F.ALUMINIUM,cube([at[0]+s*.08-.11+i*.073,at[1]+.298,a+.17+j*.076],[.036,.006,.01],'Y'))
    const side=wall(s>0?'x':'X',[at[0]+s*.28,at[1]+.05,z])
    m.put(F.BLACK,decal(write('DIESEL',.06),side));m.put(F.RED,decal([box(.012,.075,-.2),box(.012,.075,.2)],side))
  }
  // A steel box with a hinged lid and two latches.
  locker(s,z,long,{finish=F.PLASTIC,y=.8,h=.46,text,color=F.WHITE}={}){
    const {m,fine}=this,x=s*.9
    if(!fine){m.put(finish,cube([x,y,z],[.54,h,long]));return}
    m.put(finish,block([x,y,z],[.52,h,long],.02),block([s*1.165,y,z],[.022,h-.05,long-.05],.009))
    m.put(F.GAP,cube([s*1.158,y,z],[.008,h-.035,long-.035],s>0?'X':'x'))
    for(const d of [-.28,.28]){
      m.put(F.STEEL,block([s*1.182,y-h*.28,z+d*long],[.014,.09,.045],.006),cube([s*1.192,y-h*.28+.02,z+d*long],[.012,.022,.03]))
      m.put(F.STEEL,can([s*1.176,y+h/2-.024,z+d*long-.05],'z',.011,.1,8,{foot:true}))
    }
    if(text)m.put(color,decal(write(text,Math.min(.075,h*.2)),wall(s>0?'x':'X',[s*1.176,y+.05,z])))
  }
  // Air for the brakes, in a row across the frame.
  airTanks(s,z,count=2){
    const {m,fine}=this,n=fine?16:8
    for(let i=0;i<count;i++){
      const at=[s*(.66+i*.29),.66,z]
      m.put(F.BLACK,spin([[0,-.4],[.07,-.39],[.118,-.36],[.13,-.32],[.13,.32],[.118,.36],[.07,.39],[0,.4]],n,'z',at))
      if(!fine)continue
      for(const d of [-.2,.2])m.put(F.STEEL,spin([[.132,-.02],[.135,-.016],[.135,.016],[.132,.02]],n,'z',[at[0],at[1],z+d]),cube([at[0],at[1]+.17,z+d],[.05,.08,.035]))
      m.put(F.BRASS,can([at[0],at[1]-.128,z+.26],'Y',.014,.03,6),can([at[0],at[1],z+.395],'z',.02,.03,6))
      m.put(F.BLACK,tube([[at[0],at[1],z+.42],[at[0],at[1]+.08,z+.5],[s*.5,.98,z+.52]],.009,{n:5,bend:.06}))
    }
  }
  // Rails that keep a cyclist from getting under the truck.
  sideGuard(from,to,ys=[.52,.84]){
    const {m,fine}=this,mid=(from+to)/2
    for(const s of [-1,1]){
      for(const y of ys)m.put(F.ALUMINIUM,fine?run([[s*1.185,y,from],[s*1.185,y,to]],[[-.05,0,-1,0],[-.05,.018,-.7,.7],[-.018,.022,0,1],[-.01,.014,0,1],[.01,.014,0,1],[.018,.022,0,1],[.05,.018,.7,.7],[.05,0,1,0]],[s,0,0]):cube([s*1.185,y,mid],[.03,.1,to-from]))
      if(!fine)continue
      for(let i=0;i<3;i++){
        const z=mix(from+.12,to-.12,i/2)
        m.put(F.DARK_STEEL,cube([s*1.165,.74,z],[.03,.62,.06]),cube([s*.82,1.03,z],[.72,.05,.05]))
        for(const y of ys)for(const d of [-.016,.016])m.put(F.STEEL,bolt([s*1.205,y+d,z],s>0?'x':'X',.008,.006))
      }
      for(const z of [from,to])for(const y of ys)m.put(F.PLASTIC,cube([s*1.19,y,z],[.04,.105,.02]))
      for(const z of [from+.3,to-.3])m.put(F.AMBER_LENS,cube([s*1.21,ys[1],z],[.012,.045,.1]))
    }
  }
  // The tail: lamp carrier, clusters, plate, hooks and the under-run bar.
  tail(){
    const {m,fine}=this,z=4.63
    m.put(F.OWN,fine?block([0,1.06,z],[2.24,.4,.09],.018):cube([0,1.06,z],[2.24,.4,.09]))
    // Striped board on the bar, slanting apart from the middle.
    m.put(F.STEEL,fine?block([0,.6,4.72],[2.36,.15,.11],.022):cube([0,.6,4.72],[2.36,.15,.11]))
    m.put(F.WHITE,cube([0,.6,4.779],[2.3,.12,.006]))
    for(let i=0;i<9;i++)for(const s of [-1,1]){
      const x=.07+i*.128
      m.put(F.RED,decal([[[s*x,-.058],[s*(x+.06),-.058],[s*(x+.115),.058],[s*(x+.055),.058]]].map(q=>s>0?q:q.slice().reverse()),wall('z',[0,.6,4.7825])))
    }
    for(const s of [-1,1]){
      m.put(F.DARK_STEEL,cube([s*.44,.74,4.66],[.07,.34,.1]))
      m.put(F.PLASTIC,cube([s*.83,1.09,4.69],[.52,.17,.06],'Z'))
      m.put(F.AMBER_LENS,cube([s*1.01,1.09,4.722],[.12,.12,.012],'Z'));m.put(F.WHITE,cube([s*.655,1.09,4.722],[.1,.12,.012],'Z'))
      if(!fine)continue
      m.put(F.DARK_STEEL,tube([[s*.44,.72,4.5],[s*.44,.62,4.66]],.022,{n:7}))
      // Rubber round the cluster, three wires in front of it.
      m.put(F.RUBBER,run([[s*.56,1.0,4.725],[s*1.1,1.0,4.725]],beam(.02,.018),[0,0,1]),run([[s*.56,1.18,4.725],[s*1.1,1.18,4.725]],beam(.02,.018),[0,0,1]))
      for(const x of [.57,.715,.94,1.09])m.put(F.RUBBER,cube([s*x,1.09,4.73],[.016,.18,.024],'Z'))
      for(const y of [1.05,1.09,1.13])m.put(F.STEEL,tube([[s*.55,y,4.71],[s*.56,y,4.765],[s*1.1,y,4.765],[s*1.11,y,4.71]],.0045,{n:5,bend:.02}))
      m.put(F.RED_LENS,plate([[-.075,-.05],[.075,-.05],[0,.08]],.012).moved(s*.42,1.17,4.676),can([s*1.06,.92,4.676],'z',.036,.012,16))
      m.put(F.CHROME,spin([[.034,.0],[.042,.004],[.042,.012],[.036,.016]],16,'z',[s*1.06,.92,4.676]))
      for(const y of [.9,1.22])for(const x of [.2,.64,1.08])m.put(F.STEEL,bolt([s*x,y,4.675],'z',.012,.008))
      for(const x of [.1,.55,1.12])m.put(F.STEEL,bolt([s*x,.65,4.782],'z',.008,.006))
      m.put(F.PLASTIC,cube([s*1.185,.6,4.72],[.02,.16,.12]))
      m.put(F.DARK_STEEL,tube([[s*.3,.86,4.68],[s*.3,.86,4.78],[s*.3,.76,4.8],[s*.3,.74,4.73]],.017,{n:8,bend:.04}))
    }
    // Plate with its two small lamps, then a jaw for a trailer.
    m.put(F.PLASTIC,cube([0,1.1,4.68],[.4,.2,.014],'Z'))
    if(!fine)return
    for(const x of [-.1,.1])m.put(F.PLASTIC,cube([x,1.215,4.71],[.07,.03,.06])),m.put(F.LAMP,cube([x,1.198,4.715],[.04,.003,.03]))
    m.put(F.DARK_STEEL,block([0,.86,4.71],[.26,.2,.06],.02),spin([[.035,-.05],[.06,-.05],[.075,0],[.06,.05],[.035,.05]],14,'y',[0,.86,4.79]))
    for(const x of [-.1,.1])for(const y of [.79,.93])m.put(F.STEEL,bolt([x,y,4.741],'z',.014,.012))
    m.put(F.STEEL,can([0,.92,4.79],'y',.016,.06,8))
    // Lines for the trailer: two air couplings and the socket.
    for(const [x,finish] of [[-.26,F.RED],[.24,F.YELLOW]]){
      m.put(F.DARK_STEEL,can([x,1.0,4.675],'z',.026,.04,10));m.put(finish,can([x,1.0,4.715],'z',.036,.016,10))
    }
    m.put(F.BLACK,can([.26,.9,4.675],'z',.045,.05,12))
  }
}

export const lorryFrame=fine=>{
  const c=new Chassis({axles:[-3.37,2.3,3.5],guard:F.PLASTIC,fine}).build(),{m}=c
  c.fuel(1,-.62,1.5)
  c.fuel(-1,-.85,1.05)
  c.locker(-1,.12,.62,{text:'TOOLS'})
  c.airTanks(1,.62,2);c.airTanks(-1,1.05,2)
  c.sideGuard(-1.5,1.55)
  c.flap(4.2,{text:'BWH'})
  c.tail()
  // The flat bed: planks between two rolled edges, with hooks for ropes.
  const long=6.5,z=1.42,y=1.2
  m.put(F.OWN,cube([0,y-.09,z],[1.9,.08,long-.1]))
  m.put(F.WOOD,cube([0,y+.012,z],[2.3,.05,long-.02],'Y'))
  for(const s of [-1,1]){
    m.put(F.OWN,fine?run([[s*1.21,y-.04,z-long/2],[s*1.21,y-.04,z+long/2]],[[-.085,0,-1,0],[-.085,.004,-.6,.8],[-.07,.01,0,1],[-.045,.01,0,1],[-.035,-.012,0,1],[.035,-.012,0,1],[.045,.01,0,1],[.07,.01,0,1],[.085,.004,.6,.8],[.085,0,1,0]],[s,0,0]):cube([s*1.18,y-.04,z],[.08,.17,long]))
    m.put(F.OWN,cube([s*1.16,y+.044,z],[.12,.01,long]))
    if(!fine)continue
    for(let i=0;i<13;i++){
      const at=z-long/2+.25+i*.5
      m.put(F.STEEL,tube([[s*1.17,y-.12,at-.05],[s*1.17,y-.17,at-.04],[s*1.17,y-.17,at+.04],[s*1.17,y-.12,at+.05]],.009,{n:4,bend:.03}))
      if(i%2)m.put(F.OWN,plate([[0,0],[.68,0],[.68,.05],[0,.1]],.012,{back:true}).moved(.44,y-.2,at-.006).map(v=>{if(s<0){v[0]*=-1;v[3]*=-1}}))
    }
    reflectors(m,s,[s*1.2215,y-.04,z],long-.3,.055)
  }
  if(fine)for(let i=1;i<18;i++)m.put(F.GAP,cube([-1.15+i*.128,y+.0375,z],[.006,.002,long-.04],'Y'))
  m.put(F.OWN,cube([0,y-.05,z+long/2],[2.42,.18,.03]),cube([0,y-.05,z-long/2],[2.42,.18,.03]))
  return m
}
// Red and white tape along the edge, as the law wants it on long vehicles.
export function reflectors(m,s,[x,y,z],long,h){
  const n=Math.round(long/.3),k=long/n
  for(let i=0;i<n;i++)m.put(i%2?F.WHITE:F.RED,cube([x+s*.002,y,z-long/2+(i+.5)*k],[.004,h,k-.004],'yYzZ'+(s>0?'X':'x')))
}

// Under the barrel: saddles, and a belly that closes the view between them. The
// barrel, its alloy edge and the couplings are in the set `tanker`.
export const tankerFrame=fine=>{
  const c=new Chassis({axles:[-3.37,-.91,2.68,3.8],guard:F.ALUMINIUM,fine}).build(),{m}=c
  c.flap(-.22)
  c.flap(4.4,{text:'CPF'})
  c.tail()
  c.fuel(1,.62,1.25)
  c.locker(1,1.62,.56,{text:'SPILL KIT',color:F.YELLOW})
  c.airTanks(-1,-1.82,2)
  if(fine)c.airTanks(1,-1.86,2)
  m.put(F.OWN,cube([0,1.12,1.42],[1.36,.24,5.9]))
  for(const z of [-1.3,-.045,1.33,2.705,4.0]){
    m.put(F.OWN,cube([0,1.24,z],[1.5,.34,fine?.05:.07]))
    if(fine)for(const s of [-1,1]){
      // Angle brackets and bolts hold every saddle on the rails.
      m.put(F.OWN,cube([s*.42,1.075,z+.06],[.16,.05,.08]),cube([s*.72,1.24,z],[.03,.34,.13]))
      for(const d of [-.05,.05])m.put(F.STEEL,bolt([s*.42+d,1.1,z+.07],'y',.012,.01))
    }
  }
  return m
}
