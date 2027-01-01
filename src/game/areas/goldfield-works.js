import {vec,rot,part,link,placed,ID,TAU,MAT as M} from '../common.js'
import {fine} from './hills-carpentry.js'
import {ZINC,STEEL,WOOD,WHITE,CONCRETE,box,turned,timber,steel,round,member,panel,pitch,sideways,post} from './goldfield-parts.js'

// The tall and the turning things of Goldfield: the wind pump, the mill with its wheel,
// the water tower, the arm that waters the fields. What turns is drawn by
// goldfield-farms.js: `turns` names the member, the place of the hub and the speed.
const beam=(a,b,w)=>({p:a.clone().lerp(b,.5),s:vec(w,a.distanceTo(b),w),q:ID.clone().setFromUnitVectors(vec(0,1,0),b.clone().sub(a).normalize())})

export const PUMP={h:11,hub:vec(0,11.35,.62)}
export function windPump(){
  const {h,hub}=PUMP,members=[],w=y=>1.35-1.05*y/h,at=(k,y)=>vec([-1,1,1,-1][k&3]*w(y),y,[-1,-1,1,1][k&3]*w(y)),steps=[0,4.2,7.8,h]
  for(let n=0;n<3;n++){
    const y0=steps[n],y1=steps[n+1],parts=[]
    for(let k=0;k<4;k++)parts.push(link(at(k,y0),at(k,y1),.09,ZINC,M.METAL,'box'),link(at(k,y1),at(k+1,y1),.06,ZINC,M.METAL,'box'),fine(link(at(k,y0),at(k+1,y1),.035,ZINC,M.METAL)),fine(link(at(k+1,y0),at(k,y1),.035,ZINC,M.METAL)))
    parts.push(link(vec(0,y0,0),vec(0,y1,0),.05,STEEL,M.METAL))
    if(!n)for(let k=0;k<4;k++)parts.push(part(at(k,0).x,.12,at(k,0).z,.5,.3,.5,CONCRETE,M.CONCRETE))
    members.push(steel('leg'+n,parts,.4,[box(0,(y0+y1)/2,0,w(y0)*1.7,y1-y0,w(y0)*1.7)],n?['leg'+(n-1)]:[],{hp:46}))
  }
  // The tail holds the wheel in the wind.
  members.push(steel('head',[part(0,h+.3,0,.5,.6,1,0x8c3a2c,M.METAL),part(0,h+.05,0,1.5,.08,1.5,WOOD,M.WOOD),link(vec(0,h+.4,-.4),vec(0,h+.6,-2.6),.07,ZINC,M.METAL),part(0,h+.75,-3.1,.03,1.1,1.5,0xb8402e,M.METAL)],.32,
    [box(0,h+.35,-.8,.6,.8,3),{p:hub.clone(),s:vec(4.2,4.2,.3),q:ID}],['leg2'],{hp:30}))
  return {name:'Wind pump',category:'structure',members,role:'pump',turns:{id:'head',shape:'farmWheel',size:[4.4,4.4,.4],at:hub,axis:'z',speed:1.9,wind:true}}
}

// A mill of stone below and boards above. Its wheel hangs at the side toward -x, in
// the race that comes down from the brook.
const stonework=(w,h)=>{const n=Math.max(1,Math.round(w/3));return Array.from({length:n*2},(_,i)=>part(((i%n)+.5)*w/n-w/2,h*(i<n?.25:.75),.03,w/n,h/2,.12,0x9c9484,M.CONCRETE,ID,'farmStones'))}
export const MILL={W:11,D:9,stone:3.4,upper:3.2,rise:3.2,wheel:vec(-6.55,2.15,0),d:5.2}
export function mill(){
  const {W,D,stone,upper,rise,wheel,d}=MILL,members=[],top=stone+upper,T=.3,grey=0x9c9484
  const glazed=(x,y,z)=>part(x,y,z,.95,1.15,.12,0x6f8791,M.GLASS,ID,'hillCasement')
  const face=(id,x,w,k,z,extra=[])=>members.push(member(id,turned([part(0,stone/2,-T/2,w,stone,T,grey,M.CONCRETE),...stonework(w,stone),...extra],k,x,z),stone*w*.42,[box(k&1?x:x,stone/2,z,k&1?T+.1:w,stone,k&1?w:T+.1)],[],{hp:120,joint:.5,brittle:true}))
  face('stoneFL',-W/4,W/2,0,D/2,[part(.9,1.15,.04,1.5,2.3,.14,0x5a4632,M.WOOD)])
  face('stoneFR',W/4,W/2,0,D/2,[glazed(.4,1.9,.03)])
  face('stoneB',0,W,2,-D/2,[glazed(-2.6,1.9,.03),glazed(2.6,1.9,.03)])
  face('stoneL',-W/2,D,3,0)
  face('stoneR',W/2,D,1,0,[glazed(-2,1.9,.03),glazed(2,1.9,.03)])
  members.push(timber('floor',[part(0,stone+.06,0,W-.5,.16,D-.5,WOOD,M.WOOD),...[-3,0,3].map(x=>part(x,stone-.14,0,.26,.26,D-.5,WOOD,M.WOOD)),
    part(-2,1,.4,1.9,.5,1.9,0xb9b2a2,M.CONCRETE,ID,'drum'),part(-2,1.5,.4,1.8,.45,1.8,0xa9a292,M.CONCRETE,ID,'drum'),part(-2,2.6,.4,.3,1.9,.3,WOOD,M.WOOD)],2.2,[box(0,stone+.06,0,W-.5,.2,D-.5),{p:vec(-2,1,.4),s:vec(1.9,1.6,1.9),q:ID,round:true}],['stoneL','stoneR','stoneB'],{needs:2,hp:80}))
  const wall=(id,w,k,x,z,on)=>members.push(timber(id,turned([panel('farmWall',w,upper,0xb9b19c,M.WOOD,stone),glazed(-w/4,stone+1.7,.14),glazed(w/4,stone+1.7,.14)],k,x,z),.9,[box(x,stone+upper/2,z,k&1?.26:w,upper,k&1?w:.26)],on))
  wall('boardF',W,0,0,D/2-.1,['stoneFL','stoneFR'])
  wall('boardB',W,2,0,.1-D/2,['stoneB'])
  wall('boardL',D,3,.1-W/2,0,['stoneL'])
  wall('boardR',D,1,W/2-.1,0,['stoneR'])
  for(const s of [-1,1]){
    const gable=turned([part(0,rise*.5,0,D,rise,.16,0xb9b19c,M.WOOD,ID,'gable'),glazed(0,rise*.36,.1)],s>0?1:3,s*(W/2-.1),0)
    members.push(timber(s<0?'gableL':'gableR',gable.map(a=>({...a,p:a.p.clone().setY(a.p.y+top)})),.5,[box(s*(W/2-.1),top+rise*.4,0,.24,rise*.8,D*.6)],[s<0?'boardL':'boardR']))
    const {parts,hull}=pitch({x0:-W/2-.4,x1:W/2+.4,eaveY:top-.3,eaveZ:D/2+.5,ridgeY:top+rise+.06,color:0x5d6468,cap:s>0}),k=s>0?0:2
    members.push(timber(s>0?'roofF':'roofB',turned(parts,k),1.6,[{p:hull.p.clone().applyAxisAngle(vec(0,1),k*TAU/4),s:hull.s,q:rot(0,k*TAU/4).multiply(hull.q)}],['gableL','gableR',s>0?'boardF':'boardB'],{needs:2}))
  }
  // The hoist over the loft door, and the wheel on its shaft of oak.
  members.push(timber('wheel',[link(vec(-W/2+.4,wheel.y,0),vec(wheel.x-.8,wheel.y,0),.34,0x5a4632,M.WOOD)],2.4,[{p:wheel.clone(),s:vec(1.3,d*.92,d*.92),q:ID}],['stoneL'],{hp:90,burn:40}))
  return {name:'Mill',category:'structure',members,role:'mill',turns:{id:'wheel',shape:'farmMillWheel',size:[1.3,d,d],at:wheel,axis:'x',speed:-.62,color:0x6a5238}}
}

// A tank on six legs with the name of the place on it.
export function waterTower(kit,{deck=17,r=4,tall=4.6,color=0xd9d6cb}={}){
  const members=[],n=6,top=deck+tall
  const foot=(i,y)=>{const a=(i+.5)*TAU/n,o=r*(.86+.3*(1-y/deck));return vec(Math.sin(a)*o,y,Math.cos(a)*o)}
  for(let i=0;i<n;i++){
    const parts=[link(foot(i,0),foot(i,deck),.36,ZINC,M.METAL,'drum'),part(foot(i,0).x,.2,foot(i,0).z,1,.5,1,CONCRETE,M.CONCRETE)]
    for(const [lo,hi] of [[.6,6],[6,11.4],[11.4,deck-.4]])parts.push(link(foot(i,hi),foot(i+1,hi),.13,ZINC,M.METAL),fine(link(foot(i,lo),foot(i+1,hi),.05,STEEL,M.METAL)),fine(link(foot(i,hi),foot(i+1,lo),.05,STEEL,M.METAL)))
    members.push(steel('leg'+i,parts,1.7,[beam(foot(i,0),foot(i,deck),.42)],[],{hp:100}))
  }
  members.push(steel('pipe',[part(0,deck/2,0,.7,deck,.7,ZINC,M.METAL,ID,'drum')],1,[round(0,deck/2,0,.7,deck)],[],{hp:90}))
  const tank=[part(0,deck+tall/2,0,r*2,tall,r*2,color,M.METAL,ID,'barrel'),part(0,deck,0,r*2,2.6,r*2,color,M.METAL,ID,'orb'),part(0,top+.75,0,r*2.1,1.5,r*2.1,0x8c3a2c,M.METAL,ID,'spire'),part(0,top+1.7,0,.3,.3,.3,0xff3f19,M.GLOW,ID,'ball')]
  for(const y of [deck+.3,top-.3])tank.push(part(0,y,0,r*2.03,.24,r*2.03,0x8c3a2c,M.METAL,ID,'barrel'))
  // The name goes round the tank letter by letter would cost too much: two boards.
  for(const s of [-1,1])tank.push(...placed([part(0,0,0,6.4,1.5,.08,color,M.METAL),Object.assign(kit.sign('GOLDFIELD',0,0,.06,6,1.2,0x8c3a2c,ID),{cosmetic:true})],vec(0,deck+tall*.52,s*(r+.1)),rot(0,s>0?0:Math.PI)))
  members.push(steel('tank',tank,38,[round(0,deck+tall/2,0,r*2,tall+1)],Array.from({length:n},(_,i)=>'leg'+i),{needs:4,hp:170,burst:'water'}))
  return {name:'Water tower',category:'structure',members,role:'tower'}
}

// Three walls of concrete around the fodder for the winter, under a sheet held by tyres.
export function clamp({L=26,W=11,h=2.6}={}){
  const members=[]
  for(const s of [-1,1])for(let i=0;i<2;i++)members.push(member((s<0?'l':'r')+i,[part((i-.5)*L/2,h/2,s*W/2,L/2-.05,h,.4,CONCRETE,M.CONCRETE)],14,[box((i-.5)*L/2,h/2,s*W/2,L/2,h,.44)],[],{hp:160,joint:.4,brittle:true}))
  members.push(member('end',[part(-L/2,h/2,0,.4,h,W+.4,CONCRETE,M.CONCRETE)],13,[box(-L/2,h/2,0,.44,h,W)],[],{hp:160,joint:.4,brittle:true}))
  const heap=[part(-1.6,h*.55,0,L-3.4,h*1.1,W-.7,0x3b3d3c,M.PLAIN),part(-1.6,h*1.1,0,L-3.8,1,W-2.6,0x3b3d3c,M.PLAIN,ID,'orb'),part(L/2-2.9,h*.5,0,.8,h,W-1,0x8a7a3e,M.GRASS)]
  for(let i=0;i<9;i++)for(let k=0;k<3;k++)heap.push(part(-L/2+2+i*(L-6)/8,h*1.1+.12+.42*(1-Math.abs(k-1)),(k-1)*W*.29,.8,.22,.8,0x1d1f20,M.TIRE,ID,'ring'))
  for(const a of heap)if(a.shape==='ring'){a.q=rot(TAU/4);a.s=vec(.8,.8,.7)}
  members.push(timber('heap',heap,90,[box(-1.2,h*.55,0,L-2.6,h*1.1,W-.7)],[],{hp:900,joint:0,brittle:false,burn:200}))
  return {name:'Silage clamp',category:'structure',members,role:'clamp'}
}

// An arm on wheeled towers that creeps round a well and rains on the field.
export function irrigator({spans=4,span=22,h=3.6}={}){
  const members=[],w=.5
  members.push(steel('well',[part(0,h/2+.2,0,.3,h+.4,.3,ZINC,M.METAL,ID,'drum'),part(0,.2,0,2.6,.4,2.6,CONCRETE,M.CONCRETE),...[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>link(vec(a,.3,b),vec(0,h,0),.1,ZINC,M.METAL,'box')),part(1.2,.9,1.2,.5,1,.4,0x4f6f8a,M.METAL)],1.4,[box(0,h/2,0,1.6,h,1.6)],[],{hp:70}))
  for(let i=1;i<=spans;i++){
    const x=i*span,prior=i>1?'cart'+(i-1):'well',parts=[],hang=[]
    parts.push(link(vec(x,h,0),vec(x,.9,-2),.1,ZINC,M.METAL,'box'),link(vec(x,h,0),vec(x,.9,2),.1,ZINC,M.METAL,'box'),link(vec(x,.7,-2.1),vec(x,.7,2.1),.16,ZINC,M.METAL,'box'))
    for(const s of [-1,1])parts.push(part(x,.6,s*2.1,1.2,.36,1.2,0x23282a,M.TIRE,rot(TAU/4),'drum'),part(x,.6,s*2.1,.6,.38,.6,0xc9a63a,M.METAL,rot(TAU/4),'drum'))
    members.push(steel('cart'+i,parts,.5,[box(x,h/2,0,.4,h,3)],[],{hp:40}))
    // The pipe is an arch, held by rods below it.
    const a=x-span,rise=.7,arc=t=>vec(a+span*t,h+rise*4*t*(1-t),0)
    for(let k=0;k<6;k++)hang.push(link(arc(k/6),arc((k+1)/6),.17,ZINC,M.METAL))
    for(let k=1;k<6;k++)for(const s of [-1,1])hang.push(fine(link(arc(k/6),vec(a+span*k/6,h-.6,s*w),.04,ZINC,M.METAL)))
    for(const s of [-1,1])hang.push(link(vec(a+1,h-.5,s*w),vec(x-1,h-.5,s*w),.05,ZINC,M.METAL))
    for(let k=1;k<11;k++)hang.push(fine(link(arc(k/11),vec(a+span*k/11,1.9,0),.025,0x2a2f30,M.PLAIN)))
    members.push(steel('pipe'+i,hang,.7,[box(a+span/2,h+.2,0,span,.8,.9)],[prior,'cart'+i],{needs:2,hp:34,joint:.2,burst:'water'}))
  }
  return {name:'Irrigation arm',category:'structure',members,role:'rain',spray:{spans,span,h}}
}
export {post,WHITE,sideways}
