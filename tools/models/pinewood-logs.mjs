import {F,Mesh,Model,SIDES,TAU,kit,vertex} from './west-parts.mjs'

// What a timber town lies in stacks of: trunks in their bark, sawn boards on
// sticks, slabs with one round side, split firewood. Trunks grow along +Y, like
// the bark of materials/foliage.js expects them, and turn as parts of the game.
export const LOG={r:.25,long:6}
export const dice=seed=>{
  let a=seed>>>0
  return ()=>{
    a=a+0x6d2b79f5>>>0
    let t=Math.imul(a^a>>>15,1|a)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
// A stem along +Y around the origin. The cut ends carry the picture of the saw:
// 3 and the share of the radius, then the angle.
export function stem({r=LOG.r,long=LOG.long,n=9,rows=1,taper=.14,rough=0,bend=0,seed=1,ends=true,bare=0}={}){
  const mesh=new Mesh(),wave=dice(seed),phase=[wave()*TAU,wave()*TAU,wave()*TAU]
  const radius=(t,a)=>r*(1+taper*(.5-t))*(1+rough*(Math.sin(2*a+phase[0]+t*4)+.7*Math.sin(3*a-t*9+phase[1])+.5*Math.sin(7*a+t*23+phase[2])))
  const middle=t=>bend*Math.sin(Math.PI*t)
  const at=(i,k)=>{
    const t=k/rows,a=i/n*TAU,c=Math.cos(a),s=Math.sin(a),q=radius(t,a)
    return vertex([middle(t)+c*q,(t-.5)*long,s*q],[c,taper*r/long,s],i/n,t)
  }
  for(let i=0;i<n;i++)for(let k=0;k<rows;k++)mesh.quad(at(i,k),at(i,k+1),at(i+1,k+1),at(i+1,k))
  if(ends)for(const end of [0,1]){
    const y=(end-.5)*long,x=middle(end),up=end?1:-1,hub=vertex([x,y,0],[0,up,0],3,0)
    const rim=Array.from({length:n+1},(_,i)=>{
      const a=i/n*TAU,q=radius(end,a)
      return vertex([x+Math.cos(a)*q,y,Math.sin(a)*q],[0,up,0],4,i/n)
    })
    for(let i=0;i<n;i++)end?mesh.tri(hub,rim[i+1],rim[i]):mesh.tri(hub,rim[i],rim[i+1])
  }
  return mesh
}
const log=(seed,bend)=>fine=>{
  const m=new Model(fine)
  m.put(F.OWN,stem(fine?{n:16,rows:14,rough:.016,bend,seed}:{n:9,rows:bend?2:1,bend,seed}))
  return m.near(()=>{
    // Stumps of the branches, cut off close to the stem.
    const roll=dice(seed*31)
    for(let i=0;i<11;i++){
      const t=.06+.88*roll(),a=roll()*TAU,long=.03+.05*roll(),r=.018+.02*roll(),c=Math.cos(a),s=Math.sin(a),y=(t-.5)*LOG.long
      const stub=stem({r,long:long+.06,n:7,taper:.1})
      m.put(F.OWN,stub.turned(2,-Math.PI/2).turned(1,-a).moved(bend*Math.sin(Math.PI*t)+c*(LOG.r*.98+long/2-.02),y,s*(LOG.r*.98+long/2-.02)))
    }
    // The mark of the forester on one end, and a tag.
    m.put(F.BLUE,kit.plate(kit.rect(.012,.16,.004),{z0:0,z1:.002}).turned(0,-Math.PI/2).moved(.04,LOG.long/2+.001,.02))
    m.slab(F.WHITE,-.09,LOG.long/2+.003,.06,.05,.004,.035)
  })
}
export const pineLogA=log(3,0)
export const pineLogB=log(8,.05)

// ---- sawn boards on sticks, 4.2 m long, their ends to +-x ----
export const BOARDS={w:4.2,h:1.26,d:1.2,layers:9}
export const pineBoards=fine=>{
  const m=new Model(fine),{w,h,d,layers}=BOARDS,roll=dice(77),foot=.14,step=(h-foot)/layers,thick=step*.66
  for(const x of [-1.6,0,1.6])m.box(F.WOOD,x,foot/2,0,.12,foot,d,.006)
  for(let k=0;k<layers;k++){
    const y=foot+k*step+thick/2
    if(!fine){m.slab(F.WOOD_TINT,0,y,0,w-(k%2)*.05,thick,d-(k%3)*.02);continue}
    const n=6
    for(let i=0;i<n;i++)m.slab(F.WOOD_TINT,(roll()-.5)*.09,y,(i+.5-n/2)*d/n,w-.05-roll()*.05,thick,d/n-.012)
    // Sticks between the layers let the wind through.
    if(k)for(const x of [-1.7,-.6,.6,1.7])m.slab(F.WOOD,x,y-thick/2-step*.17,0,.045,step*.34,d+.06)
  }
  if(!fine)m.slab(F.GAP,0,h/2+.04,0,w-.24,h-.2,d-.14)
  return m.near(()=>{
    // Two steel straps and the ticket of the grader.
    for(const x of [-1.15,1.15])for(const s of SIDES)m.slab(F.DARK_STEEL,x,h/2+.06,s*(d/2+.004),.025,h-.16,.004)
    for(const x of [-1.15,1.15])m.slab(F.DARK_STEEL,x,h+.001,0,.025,.004,d)
    m.slab(F.WHITE,.3,h*.6,d/2+.006,.2,.14,.004).slab(F.GAP,.3,h*.62,d/2+.0085,.13,.012,.001).slab(F.GAP,.28,h*.58,d/2+.0085,.1,.008,.001)
  })
}
// Slabs: the outsides of the trunks, thrown together for the burner.
export const pineSlabs=fine=>{
  const m=new Model(fine),roll=dice(5)
  for(let i=0;i<(fine?26:13);i++){
    const r=.14+roll()*.06,long=2.2+roll()*1.2,t=roll(),half=stem({r,long,n:fine?10:6,taper:.1,seed:i})
    m.put(F.OWN,half.turned(2,Math.PI/2+(roll()-.5)*.3).turned(1,(roll()-.5)*.8).moved((roll()-.5)*.8,.12+.95*t*t,(roll()-.5)*(2.2-1.7*t)))
  }
  return m
}

// ---- firewood between two posts, 2.4 m wide ----
export const pineFirewood=fine=>{
  const m=new Model(fine),w=2.4,h=1.25,d=.42,roll=dice(19)
  for(const s of SIDES)m.box(F.WOOD,s*(w/2-.04),h/2+.04,0,.08,h+.08,.08,.006).box(F.WOOD,s*(w/2-.4),.04,0,.7,.08,.08,.006)
  if(!fine)return m.slab(F.OWN,0,h/2+.06,0,w-.18,h-.06,d).put(F.OWN,...Array.from({length:30},(_,i)=>{
    const x=(i%10-4.5)*.215,y=.2+Math.floor(i/10)*.4+(i%2)*.1
    return stem({r:.1,long:d+.03,n:6,taper:0}).turned(0,Math.PI/2).moved(x,y,0)
  }))
  // Split billets: a wedge of the stem with a round back.
  for(let row=0;row<11;row++)for(let i=0;i<20;i++){
    const x=-w/2+.13+i*(w-.26)/19+(row%2)*.05,y=.13+row*.108,r=.05+roll()*.018,turn=roll()*TAU
    if(x>w/2-.1)continue
    const long=d*(.9+.16*roll())
    if(roll()<.24)m.put(F.OWN,stem({r:r*.95,long,n:8,taper:.03,seed:row*20+i}).turned(0,Math.PI/2).moved(x,y,0))
    else m.put(F.WOOD_TINT,kit.plate([[-r,-r*.7],[r,-r*.75],[r*.25,r*1.05]],{z0:-long/2,z1:long/2,back:true}).turned(2,turn).moved(x,y,(roll()-.5)*.03))
  }
  return m
}
// The post that keeps a stack from rolling: a squared stake with a steel shoe.
export const pineStake=fine=>{
  const m=new Model(fine),h=3.1
  m.box(F.WOOD_TINT,0,h/2,0,.17,h,.17,.012).box(F.CONCRETE,0,.1,0,.5,.2,.5,.02)
  return m.near(()=>{
    m.box(F.RUSTY,0,.36,0,.2,.34,.2,.006)
    for(const y of [.28,.46])for(const s of SIDES)m.add(kit.bolt({r:.016,at:[0,y,s*.1],out:[0,0,s]}))
    m.box(F.RED,0,h-.12,0,.178,.24,.178,.01).box(F.GALVANISED,0,h+.005,0,.18,.012,.18,.004)
  })
}
