import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,steps,cut,vertex,unit,sweep as kitSweep} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'
import {HALF,skin,at,over,spot,shell,around,along,outline,outlineA,grow,opened,band,seam,strap,lip,rivets,head,ringAt,lineAt,height} from './heli-hull.mjs'
import {fixed,slab,cube,tube,turned,hinge,clasp,handle,SIDES,luck} from './heli-forms.mjs'

// The fuselage: skin with windows, door openings, frames, hatches and rivets.
const wind=[[-4.33,over(-4.33,.055)],[-3.42,over(-3.42,.055)],[-3.44,.9],[-4.02,.69]]
export const PANES={
  wind:outlineA(wind,.07),
  quarter:outline([[-3.9,1.99],[-3.42,1.97],[-3.42,2.63],[-3.84,2.24]],.07),
  door:outline([[-3.26,1.97],[-2.47,1.97],[-2.47,2.66],[-3.24,2.66]],.09),
  gunner:outline([[-1.94,1.97],[-1.0,1.97],[-1.0,2.64],[-1.94,2.64]],.09),
  chin:outline([[-4.7,1.42],[-4.2,1.2],[-4.12,1.56],[-4.62,1.7]],.08),
  brow:outlineA([[-3.12,over(-3.12,.24)],[-2.66,over(-2.66,.24)],[-2.66,over(-2.66,.92)],[-3.08,over(-3.08,.86)]],.05)
}
export const GATE=outline([[-.72,1.05],[1.24,1.05],[1.24,2.76],[-.72,2.76]],.1)
const cockpitDoor=outline([[-3.34,1.1],[-2.33,1.1],[-2.33,2.78],[-3.32,2.76]],.08)
// Rings of the frames that carry the skin: a double row of rivets and a joint each.
const joints=[[-4.8],[-2.2],[-.86],[2.14],[2.75],[3.35],[4.3],[5.3],[6.4],[7.6]]

export function skinOf(b,fine){
  const zs=fine?[...along(-5.05,-4.8,.05),...along(-4.8,-3,.16).slice(1),...along(-3,2.1,.6).slice(1),...along(2.1,4.2,.21).slice(1),...along(4.2,5.8,.16).slice(1),...along(5.8,8.95,.8).slice(1)]:
    [-5.05,-5,-4.8,-4.38,-3.9,-3.36,-2.6,2.15,2.7,3.4,4.6,8.95]
  const half=opened(shell(zs,around(fine?15:6)),[...Object.values(PANES).map(o=>fine?grow(o,.022):o),GATE])
  b.both('shell',F.TINT,half)
  if(fine)details(b)
}

function rim(o,from,to){
  const mesh=new Mesh(),n=o.length,c=o.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0]),mid=skin(...c)
  const ring=o.map(p=>{
    const a=spot(p,from),e=spot(p,to),v=unit(mid[0]-a[0],mid[1]-a[1],mid[2]-a[2])
    return [vertex(a,v),vertex(e,v)]
  })
  ring.forEach(([a,e],i)=>{const [p,q]=ring[(i+1)%n];mesh.quad(a,e,q,p)})
  return mesh
}
function frames(b){
  const paint=[],rubber=[],screws=new Mesh()
  for(const [name,o] of Object.entries(PANES)){
    const wide=name==='wind'?.062:.05
    paint.push(lip(grow(o,.03),wide,.011,{step:.17}))
    rubber.push(lip(grow(o,.002),.02,.009,{step:.22,lift:-.004}),rim(o,.004,-.03))
    rivets(grow(o,.036),{pitch:.15,r:.0085,closed:true,lift:.0105}).v.forEach(v=>screws.v.push(v))
  }
  b.both('trim',F.TINT,...paint)
  b.both('shell',F.RUBBER,...rubber)
  b.both('shell',F.STEEL,screws)
  // The middle post of the windscreen and the ledge below it.
  b.add('trim',F.TINT,band(steps(-4.42,-3.34,12).map(z=>[z,HALF]),[[-.045,0,-1,.2],[-.04,.016,-.3,1],[.04,.016,.3,1],[.045,0,1,.2]],{caps:true}))
}
function gate(b){
  b.both('shell',F.TINT,rim(GATE,0,-.09))
  b.both('shell',F.RUBBER,lip(grow(GATE,.012),.028,.012,{step:.2}))
  b.both('shell',F.STEEL,rivets(grow(GATE,.055),{pitch:.1,closed:true}))
  // The sill takes the boots: bright metal with a tread.
  const sill=[],tread=[]
  for(let i=0;i<18;i++)tread.push(slab([1.302,1.052,-.6+i*.098],[.1,.006,.03],.002))
  sill.push(slab([1.29,1.038,.26],[.13,.026,1.86],.006))
  b.both('dark',F.ALUMINIUM,...sill).both('dark',F.STEEL,...tread)
}
// The sliding door stands open behind its opening, on rollers in two rails.
const LEAF=.42,OPEN=[1.2,2.72]
const leaf=(z,a,lift)=>{const v=spot([LEAF,a],lift);v[2]=z;return v}
const LOW=at(LEAF,1),TOP=at(LEAF,2.8)
export function door(b,fine){
  const [z0,z1]=OPEN,as=steps(LOW,TOP,fine?16:5),windows=[[z0+.13,z0+.7],[z0+.83,z1-.13]].map(([p,q])=>
    [[p,at(LEAF,1.98)],[q,at(LEAF,1.98)],[q,at(LEAF,2.6)],[p,at(LEAF,2.6)]])
  const sheetOf=lift=>{
    const mesh=new Mesh(),zs=steps(z0,z1,fine?2:1),grid=zs.map(z=>as.map(a=>{
      const v=leaf(z,a,lift);v[6]=z;v[7]=a;v[8]=z;v[9]=a;return v}))
    for(let i=0;i<zs.length-1;i++)for(let j=0;j<as.length-1;j++)mesh.quad(grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1])
    return mesh
  }
  const holes=windows.map(o=>kitRound(o,fine?.05:.02,fine?4:1))
  b.both('shell',F.TINT,holes.reduce((m,o)=>cut(m,o)[1],sheetOf(.085)))
  b.both('glass',F.WINDOW,...holes.map(o=>cut(sheetOf(.078),o)[0]))
  if(!fine)return
  const run=(o,lift)=>o.map(([z,a])=>leaf(z,a,lift))
  const ring=(o,w,h,lift)=>sweepRing(run(dense2(o),lift),w,h)
  const edge=[[z0,LOW],[z1,LOW],[z1,TOP],[z0,TOP]],whole=dense2(edge)
  b.both('shell',F.TINT,wall(whole.map(([z,a])=>[leaf(z,a,.085),leaf(z,a,.035)])))
  b.both('shell',F.TINT,sheetOf(.036).reversed())
  for(const o of holes){
    b.both('trim',F.TINT,ring(o,.05,.01,.085))
    b.both('shell',F.RUBBER,ring(o.map(([z,a])=>[z+(z>mean(o)?-.014:.014),a]),.016,.013,.08))
  }
  b.both('shell',F.RUBBER,ring(edge.map(([z,a],i)=>[z+(i===0||i===3?.02:-.02),a+(i<2?.03:-.03)]),.02,.008,.085))
  const heads=new Mesh()
  for(const o of [edge.map(([z,a],i)=>[z+(i===0||i===3?.05:-.05),a+(i<2?.06:-.06)]),...holes.map(o=>o.filter((_,i)=>i%5<4))])
    for(const [z,a] of dense2(o,.16))head(heads,leaf(z,a,.095),.0062)
  b.both('shell',F.STEEL,heads)
  doorFittings(b)
}
const mean=o=>o.reduce((s,p)=>s+p[0],0)/o.length
const kitRound=(o,r,n)=>o.flatMap((p,i)=>{
  const q=o[(i+3)%4],s=o[(i+1)%4],go=t=>{const l=Math.hypot(t[0]-p[0],t[1]-p[1]),d=Math.min(.4,r/l);return [p[0]+(t[0]-p[0])*d,p[1]+(t[1]-p[1])*d]}
  const a=go(q),c=go(s)
  return Array.from({length:n+1},(_,k)=>{const t=k/n,u=1-t;return [u*u*a[0]+2*u*t*p[0]+t*t*c[0],u*u*a[1]+2*u*t*p[1]+t*t*c[1]]})
})
const dense2=(o,step=.27)=>o.flatMap((p,i)=>{
  const q=o[(i+1)%o.length],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/step))
  return Array.from({length:n},(_,k)=>[p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n])
})
function wall(pairs){
  const mesh=new Mesh(),n=pairs.length,c=pairs.reduce((s,[a])=>[s[0]+a[0]/n,s[1]+a[1]/n,s[2]+a[2]/n],[0,0,0])
  pairs.forEach(([a,e],i)=>{
    const [p,q]=pairs[(i+1)%n],m=unit(0,(a[1]+p[1])/2-c[1],(a[2]+p[2])/2-c[2])
    const s=Math.abs(m[1])>Math.abs(m[2])*1.1?[0,Math.sign(m[1]),0]:[0,0,Math.sign(m[2])]
    mesh.quad(vertex(a,s),vertex(e,s),vertex(q,s),vertex(p,s))
  })
  return mesh
}
const sweepRing=(path,w,h)=>kitSweep(path,[[-w/2,0,-1,.2],[-w*.36,h,-.3,1],[w*.36,h,.3,1],[w/2,0,1,.2]],{closed:true})

function doorFittings(b){
  const [z0,z1]=OPEN
  // Handle in a sunk dish, two lines of stencil below it, a grab bar.
  const v=leaf(z0+.16,at(LEAF,1.62),.087),o={at:[v[0],v[1],v[2]],out:[v[3],v[4],v[5]]}
  b.pair('shell',kit.place([[F.GAP,kit.plate(kit.rect(.2,.09,.03),{z1:.002})],[F.TINT,kit.border(kit.rect(.225,.115,.04),kit.rect(.2,.09,.03),{z1:.008,bevel:.003})],
    [F.STEEL,merge(kit.box(.15,.024,.014,[.01,0,.022],.005),kit.disc(.021,0,.026,12).moved(-.062,0,0))]],o))
  for(const [y,x] of [[2.86,1.335],[.955,1.36]]){
    const rail=[slab([x,y,.95],[.035,.052,3.62],.006),slab([x+.03,y+(y>2?-.022:.022),.95],[.036,.01,3.62],.003)]
    b.both('dark',F.ALUMINIUM,...rail)
    for(let i=0;i<8;i++)b.both('dark',F.STEEL,turned([x+.012,y+.004,-.73+i*.48],[x+.026,y+.004,-.73+i*.48],[[.011,0],[.009,.013],[0,.014]],5))
    for(const z of [z0+.18,z1-.18]){
      b.both('dark',F.DARK_STEEL,slab([x+.052,y,z],[.05,.1,.13],.01))
      b.both('dark',F.STEEL,turned([x+.05,y,z],[x+.086,y,z],[[.034,0],[.034,.03],[.026,.036],[0,.036]],12))
    }
  }
}

function details(b){
  frames(b)
  gate(b)
  const seams=[],heads=[],straps=[]
  for(const [z,a0=-HALF,a1=HALF] of joints){
    seams.push(seam(ringAt(z,a0,a1,z>2?12:26),{step:.15}))
    heads.push(rivets(ringAt(z-.026,a0,a1),{pitch:z>4?.19:.15}),...z>4?[]:[rivets(ringAt(z+.026,a0,a1),{pitch:.15})])
  }
  // Lengthwise joints: under the windows, along the belly, along the boom.
  for(const [y,z0,z1] of [[1.86,-4.44,-3.4],[1.86,-2.3,-.88],[1.42,-4.1,-3.42],[1.42,-2.28,-.8],[.93,-3.3,2.1]]){
    seams.push(seam(lineAt(y,z0,z1),{step:.3}))
    heads.push(rivets(lineAt(y-.028,z0,z1),{pitch:.15}))
  }
  for(const part of [.62,-.5]){
    const line=steps(2.4,8.7,16).map(z=>[z,part])
    seams.push(seam(line,{step:.5}))
    heads.push(rivets(line.map(([z,a])=>[z,a+.05]),{pitch:.17}))
  }
  seams.push(seam(cockpitDoor,{w:.017,closed:true,step:.12}))
  heads.push(rivets(grow(cockpitDoor,-.045),{pitch:.13,closed:true}),rivets(lineAt(2.86,-2.2,-.9),{pitch:.15}))
  b.both('shell',F.GAP,...seams)
  b.both('shell',F.TINT,...heads)
  straps.push(strap(ringAt(2.14,-HALF,HALF,26),{w:.1,h:.005,step:.18}))
  b.both('shell',F.TINT,...straps)
  hatches(b)
  fittings(b)
  wear(b)
}

// An access panel: a joint, screws or quarter-turn latches, a hinge.
export function hatch(b,o,{latches=2,hinged=true,screws=true,part='shell',raised=0}={}){
  if(raised){
    b.both(part,F.TINT,cut(shell(along(Math.min(...o.map(p=>p[0]))-.02,Math.max(...o.map(p=>p[0]))+.02,.1),steps(Math.min(...o.map(p=>p[1]))-.02,Math.max(...o.map(p=>p[1]))+.02,5),raised),o)[0])
    b.both(part,F.TINT,lip(o,.02,raised+.002,{step:.16}))
  }
  b.both(part,F.GAP,seam(grow(o,raised?.012:0),{w:.012,closed:true,step:.14}))
  if(screws)b.both(part,F.STEEL,rivets(grow(o,-.028),{pitch:.13,r:.0076,closed:true,lift:raised+.001}))
  const z0=Math.min(...o.map(p=>p[0])),z1=Math.max(...o.map(p=>p[0])),a0=Math.min(...o.map(p=>p[1])),a1=Math.max(...o.map(p=>p[1]))
  for(let i=0;i<latches;i++){
    const z=z0+(z1-z0)*(i+.5)/latches
    b.pair(part,fixed(clasp(),z,a0+.045,{lift:raised+.001}))
  }
  if(hinged)for(const t of [.22,.78]){
    const z=z0+(z1-z0)*t
    b.pair(part,fixed(hinge(.04,.075),z,a1,{lift:raised,roll:Math.PI/2}))
  }
}
function hatches(b){
  hatch(b,outline([[-3.94,1.34],[-3.46,1.3],[-3.46,1.72],[-3.94,1.76]],.03),{latches:3})
  hatch(b,outline([[-2.08,1.5],[-1.5,1.5],[-1.5,1.8],[-2.08,1.8]],.04),{latches:3,raised:.006})
  hatch(b,outline([[-1.32,1.5],[-1,1.5],[-1,1.8],[-1.32,1.8]],.04),{latches:1})
  hatch(b,outline([[-2.05,.98],[-1.55,.98],[-1.55,1.34],[-2.05,1.34]],.04),{latches:2})
  hatch(b,[[2.86,-.42],[3.24,-.42],[3.24,.3],[2.86,.3]],{latches:2,raised:.005})
  hatch(b,[[3.55,.02],[4.02,.02],[4.02,.52],[3.55,.52]],{latches:2})
  hatch(b,[[5.3,-.36],[5.72,-.36],[5.72,.4],[5.3,.4]],{latches:2})
  hatch(b,[[7,-.3],[7.36,-.3],[7.36,.5],[7,.5]],{latches:1})
}
function fittings(b){
  // Hinges, lock and pull of the cockpit door.
  for(const y of [1.3,1.78])b.pair('shell',fixed(hinge(.15,.12),-3.36,at(-3.36,y),{lift:.002}))
  b.pair('shell',fixed([[F.GAP,kit.plate(kit.rect(.17,.075,.026),{z1:.0025})],[F.TINT,kit.border(kit.rect(.195,.1,.035),kit.rect(.17,.075,.026),{z1:.007,bevel:.003})],
    [F.STEEL,merge(kit.box(.12,.022,.012,[.012,0,.018],.004),kit.disc(.018,0,.022,12).moved(-.052,0,0))]],-2.46,at(-2.46,1.72),{lift:.001}))
  b.pair('dark',fixed(handle(.34),-2.27,at(-2.27,2.2),{roll:Math.PI/2}))
  b.pair('dark',fixed(handle(.4),-.8,at(-.8,2.1),{roll:Math.PI/2}))
  // Kick-in steps with worn edges, and the bar under the cockpit door.
  for(const [z,y] of [[-2.75,1.28],[-2.18,1.55]])b.pair('dark',fixed([[F.GAP,kit.plate(kit.rect(.2,.1,.03),{z1:.003})],[F.ALUMINIUM,merge(...SIDES.flatMap(e=>[cube([0,e*.059,.004],[.236,.018,.01]),cube([e*.109,0,.004],[.018,.1,.01])]))],
    [F.STEEL,kit.box(.17,.008,.012,[0,-.03,.004],.002)]],z,at(z,y)))
  for(const s of SIDES){
    const step=[[s*1.02,.86,-3],[s*1.38,.72,-2.98],[s*1.42,.7,-2.9],[s*1.42,.7,-1.92],[s*1.38,.72,-1.84],[s*1.02,.86,-1.82]]
    b.add('dark',F.BLACK,tube(kit.bend(step,.05,2),.024,6))
    b.add('dark',F.GAP,...[0,1,2,3,4,5,6,7].map(i=>slab([s*1.42,.725,-2.8+i*.115],[.03,.004,.06],.001)))
  }
  // Fuel: filler caps in a yellow ring, ground power socket, static ports.
  b.put('shell',kit.mirror(fixed([[F.YELLOW,kit.border(kit.circle(.105,24),kit.circle(.088,24),{z1:.003})],[F.TINT,kit.disc(.08,0,.012,24)],[F.STEEL,merge(kit.box(.085,.016,.012,[0,0,.017],.004),...kit.ring([[F.STEEL,kit.disc(.006,.01,.016,6).moved(.066,0,0)]],8).map(p=>p[1]))]],3.02,at(3.02,2.02),{lift:.002})))
  for(const [z,y] of [[-4.5,1.86],[-4.0,1.9]])b.pair('shell',fixed([[F.WHITE,kit.border(kit.circle(.034,16),kit.circle(.026,16),{z1:.002})],[F.STEEL,kit.disc(.024,0,.003,14)],[F.GAP,kit.disc(.006,0,.0045,8)]],z,at(z,y),{lift:.001}))
  drains(b)
}
function drains(b){
  for(let i=0;i<5;i++){
    const z=-2.7+i*1.1,a=-1.2,v=spot([z,a])
    b.both('dark',F.STEEL,turned([v[0],v[1]+.004,z],[v[0],v[1]-.045,z+.02],[[.012,0],[.011,.045],[.006,.046]],5))
  }
}

// Where boots and hands have been: bare metal at edges. Dust and chips in the
// open come with the finish.
const chip=(mesh,v,size,r,stretch=1)=>{
  const n=[v[3],v[4],v[5]],u=unit(n[2]||1e-3,0,-n[0]),w=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],k=4+Math.floor(r()*2),turn=r()*6
  const ring=Array.from({length:k},(_,i)=>{
    const a=turn+Math.PI*2*i/k,d=size*(.45+.75*r())
    return vertex([0,1,2].map(j=>v[j]+n[j]*.003+u[j]*Math.cos(a)*d*stretch+w[j]*Math.sin(a)*d),n)
  })
  for(let i=2;i<k;i++)mesh.tri(ring[0],ring[i-1],ring[i])
}
function wear(b){
  const r=luck(4711),bare=new Mesh()
  const strew=(n,z0,z1,y0,y1,size,mesh=bare,stretch=1.4)=>{for(let i=0;i<n;i++){const z=z0+(z1-z0)*r(),y=y0+(y1-y0)*r();chip(mesh,spot([z,at(z,y)]),size*(.35+r()),r,stretch)}}
  strew(26,-.76,-.7,1.05,2.2,.011);strew(28,-.72,1.24,.985,1.04,.013)
  strew(26,-3,-2.55,1.18,1.36,.011);strew(18,-2.55,-2.36,1.62,1.82,.009);strew(12,-3.36,-3.28,1.1,1.9,.008)
  strew(14,-2.3,-2.1,1.46,1.62,.01);strew(16,-4.9,-4.5,1.3,1.6,.007)
  b.both('shell',F.ALUMINIUM,bare)
}
export const belly=z=>height(z).low
