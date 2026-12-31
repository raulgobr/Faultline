import {ID,MAT as M,link,part,placed,rot,vec} from '../common.js'
import {HANGAR,shaped,steel,turned} from './fort-shapes.js'

// The halls, masts and towers of Fort Calder as structures: members that carry
// each other, see steelwork.js. Every definition stands around its own origin
// with y=0 at the ground, and looks towards +z before it is turned by `yaw`.
export const OLIVE=0x5d6545,DEEP=0x434a35,SAND=0xa89a78,STONE=0x9d998e,DARK=0x23282a,GALV=0x9aa19f,IVORY=0xe4dfcd
const RED=0xb23322,LAMP=0xffefcb,WOOD=0x7a6243
const Z90=rot(0,0,Math.PI/2),X90=rot(Math.PI/2),SIDES=[-1,1]
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const boxHull=a=>({p:a.p.clone(),s:a.s.clone(),q:a.q})
const member=(id,mass,hp,parts,on=[],extra={})=>({id,mass,hp,parts,on,...extra})
const cosmetic=a=>Object.assign(a,{cosmetic:true})
// Trim that nobody sees from the other end of the base, see steelwork-view.js.
const fine=list=>list.map(a=>Object.assign(a,{fine:true}))
// Structures stand on the yard, which lies a little above the pavement.
export const YARD=.24
export const erect=(kit,def)=>kit.structure({category:'structure',y:YARD,yaw:0,...def})

// A light that shines where its own underside looks, out by day like the street lamps.
const flood=(x,y,z,w,h,q)=>part(x,y,z,w,.1,h,LAMP,M.GLOW,q)

// ---- a hall for vehicles, 24 m wide and 28 m deep, open to +z ----
export function hangar(kit,x,z,yaw,{name,skin=OLIVE,bays=4}){
  const {half,eaves,rise,bay,door,head,cut}=HANGAR,deep=bays*bay,members=[]
  const tilt=(a,b)=>{
    const p=[a,b].map(t=>[half*Math.cos(t),eaves+rise*Math.sin(t)]),[u,v]=p
    return {x:(u[0]+v[0])/2,y:(u[1]+v[1])/2,l:Math.hypot(v[0]-u[0],v[1]-u[1]),q:rot(0,0,Math.atan2(v[1]-u[1],v[0]-u[0]))}
  }
  const plate=(a,b,at)=>{const t=tilt(a,b);return hull(t.x,t.y,at,t.l,.22,bay-.04,t.q)}
  // An arched girder at the front of every bay carries the sheets.
  const girder=(a,b,n,at)=>fine(Array.from({length:n},(_,i)=>{
    const t=tilt(a+(b-a)*i/n,a+(b-a)*(i+1)/n)
    return part(t.x*.985,t.y-.17,at,t.l+.05,.24,.2,DEEP,M.METAL,t.q)
  }))
  for(let i=0;i<bays;i++){
    const at=(i-(bays-1)/2)*bay,edge=at-bay/2+.12
    for(const s of SIDES){
      // The left half is the right one turned around, so its girder starts at the other end.
      const near=s*(edge-at),parts=[shaped('fortHaunch',0,0,0,skin,M.METAL),part(half,.45,0,.42,.9,bay-.02,STONE,M.CONCRETE),
        steel(half,(eaves+.9)/2,0,bay,eaves-.9,skin,M.METAL,rot(0,Math.PI/2),.09),part(half-.18,eaves/2,near,.26,eaves,.26,DEEP,M.METAL),
        ...girder(0,cut,2,near)]
      const hulls=[hull(half,eaves/2,0,.42,eaves,bay-.04),plate(0,cut/2,0),plate(cut/2,cut,0)]
      members.push(member((s<0?'l':'r')+i,7.5,150,placed(parts,vec(0,0,at),s<0?turned(2):ID),[],
        {hulls:hulls.map(h=>s<0?hull(-h.p.x,h.p.y,at,h.s.x,h.s.y,h.s.z,rot(0,0,-2*Math.atan2(h.q.z,h.q.w))):hull(h.p.x,h.p.y,at,h.s.x,h.s.y,h.s.z,h.q))}))
    }
    const n=4,span=(Math.PI-2*cut)/n
    members.push(member('c'+i,8,110,[shaped('fortCrown',0,0,at,skin,M.METAL),...girder(cut,Math.PI-cut,6,edge),
      part(0,eaves+rise-.55,at,.34,.09,2.6,LAMP,M.GLOW)],['l'+i,'r'+i],
    {needs:2,hulls:Array.from({length:n},(_,k)=>plate(cut+k*span,cut+(k+1)*span,at))}))
  }
  const back=-deep/2+.1,front=deep/2
  for(const s of SIDES)members.push(member('back'+(s<0?'L':'R'),5.5,120,
    [shaped('fortEnd',0,0,back,skin,M.METAL,s<0?turned(2):ID),part(s*half/2,.45,back,half,.9,.36,STONE,M.CONCRETE)],[],
    {hulls:[hull(s*4.4,4,back,8.8,8,.3),hull(s*10.4,2.4,back,3.2,4.8,.3)]}))
  // The front stands on its two cheeks and holds the rail of the doors.
  const words=kit.sign(name,0,7.05,front+.13,4.4,.95,IVORY)
  members.push(member('front',9,150,[shaped('fortFront',0,0,front,skin,M.METAL),part(0,head+.08,front+.12,2*door+7,.32,.34,DEEP,M.METAL),
    ...SIDES.map(s=>part(s*door,head/2,front,.34,head,.4,SAND,M.METAL)),words,
    ...SIDES.map(s=>flood(s*5.6,head+.62,front+.5,.7,.32,rot(-.7)))],[],
  {hulls:[hull(0,7.1,front,13,2.7,.3),...SIDES.map(s=>hull(s*10.3,2.9,front,3.4,5.8,.3))]}))
  // Two leaves on either side are pushed back in front of the wall.
  for(const s of SIDES)for(const k of [0,1]){
    const u=s*(door+1.75+k*.25),v=front+.34+k*.2,h=head-.12
    members.push(member('door'+s+k,1.6,70,[steel(u,h/2,v,3.9,h,k?SAND:OLIVE,M.METAL,ID,.1),part(u,.16,v,3.9,.3,.14,DEEP,M.METAL),
      part(u,h-.1,v,3.9,.2,.14,DEEP,M.METAL)],['front'],{hulls:[hull(u,h/2,v,3.9,h,.14)]}))
  }
  return erect(kit,{name,x,z,yaw,members})
}

// ---- lattice masts ----
// `n` lengths of mast on top of each other, each a member on the one below.
function mast(n,high,wide,mass,hp,colors,first=0){
  return Array.from({length:n},(_,i)=>{
    const y=first+i*high,w=typeof wide==='function'?wide(i):wide
    return member('m'+i,mass,hp,[shaped('fortLattice',0,y,0,colors[i%colors.length],M.METAL,ID,w,high/6,w)],i?['m'+(i-1)]:[],
      {hulls:[hull(0,y+high/2,0,w,high,w)]})
  })
}
// Sixty metres of red and white steel on three sets of stays.
export function radioMast(kit,x,z){
  const members=mast(6,10,1.5,2.4,120,[RED,IVORY]),reach=19
  members[0].parts.push(part(0,.3,0,2.6,.6,2.6,STONE,M.CONCRETE))
  const top=members[5]
  for(const k of [0,1,2])top.parts.push(part(Math.sin(k*2.1)*1.05,56+k*1.1,Math.cos(k*2.1)*1.05,.16,3,.16,IVORY,M.METAL,ID,'rod'))
  top.parts.push(part(0,61.6,0,.09,3.4,.09,GALV,M.METAL,ID,'rod'),part(0,60.2,0,.36,.42,.36,0xff3f19,M.GLOW,ID,'ball'))
  members[3].parts.push(...[-1,1].map(s=>shaped('fortDish',s*.9,33,.3,IVORY,M.METAL,rot(0,s*.9),1.1)),
    part(.8,30.2,.8,.3,.3,.3,0xff3f19,M.GLOW,ID,'ball'))
  for(let k=0;k<3;k++){
    const a=k*Math.PI*2/3+.5,s=Math.sin(a),c=Math.cos(a),foot=vec(s*reach,.5,c*reach)
    const parts=[part(foot.x,.35,foot.z,1.5,.7,1.5,STONE,M.CONCRETE,rot(0,a))]
    for(const y of [19,38,57])parts.push(link(vec(s*.7,y,c*.7),foot,.045,DARK,M.METAL))
    members.push(member('stay'+k,.4,60,parts,['m5'],{joint:0,hulls:[hull(foot.x,.35,foot.z,1.5,.7,1.5,rot(0,a))]}))
  }
  return erect(kit,{name:'Radio mast',x,z,members})
}
// The search radar of the fort: a wide dish that looks out over the harbour.
export function radar(kit,x,z,yaw){
  const high=17,members=mast(3,5.6,i=>3.4-i*.5,3.2,170,[OLIVE])
  members[0].parts.push(part(0,.2,0,4.6,.4,4.6,STONE,M.CONCRETE))
  const rail=[]
  for(let k=0;k<4;k++)rail.push(...placed([part(0,high+1.15,2.55,5.2,.07,.07,SAND,M.METAL),part(0,high+.72,2.55,5.2,.05,.05,SAND,M.METAL),
    ...[-2.55,0].map(u=>part(u,high+.68,2.55,.07,1,.07,SAND,M.METAL))],vec(),turned(k)))
  fine(rail)
  members.push(member('deck',3.6,150,[part(0,high-.02,0,5.2,.3,5.2,DEEP,M.METAL),part(1.3,high+.9,-1.2,1.7,1.7,1.9,SAND,M.METAL),...rail],['m2'],
    {hulls:[hull(0,high-.02,0,5.2,.3,5.2),hull(1.3,high+.9,-1.2,1.7,1.7,1.9)]}))
  const arm=high+3.2,parts=[part(0,high+1.5,0,.8,2.8,.8,DEEP,M.METAL,ID,'drum'),
    shaped('fortDish',0,arm,-.5,OLIVE,M.METAL,rot(-.12),4.6,1.75,2.6),part(0,arm,-.72,5.4,.16,.16,DEEP,M.METAL),part(0,arm,-.8,.18,3,.18,DEEP,M.METAL),
    link(vec(0,arm-1.6,-.3),vec(0,arm-.1,2.5),.1,DEEP,M.METAL),part(0,arm,2.5,.9,.42,.4,SAND,M.METAL),
    part(0,arm-.2,-1.25,1.3,.9,.7,DEEP,M.METAL)]
  // Turned by steelwork.js where it can, still otherwise.
  members.push(member('dish',1.9,80,parts,['deck'],{turn:{axis:'y',x:0,z:0,rate:.55},hulls:[hull(0,arm,-.1,8.4,3.2,.8),hull(0,high+1.5,0,.8,2.8,.8)]}))
  return erect(kit,{name:'Search radar',x,z,yaw,members})
}
// A white ball over another aerial, on a concrete house.
export function radome(kit,x,z,yaw){
  return erect(kit,{name:'Radome',x,z,yaw,members:[
    member('house',46,300,[part(0,1.7,0,8.4,3.4,8.4,STONE,M.CONCRETE),part(0,3.5,0,9,.3,9,SAND,M.CONCRETE),part(0,1.2,4.23,1.3,2.4,.12,DEEP,M.METAL),
      part(2.7,2.1,4.22,1.5,.9,.1,0x1c2a30,M.GLASS)],[],{hulls:[hull(0,1.82,0,8.6,3.64,8.6)]}),
    member('ball',3,60,[part(0,7.1,0,8.2,8.2,8.2,0xe6e6df,M.PLAIN,ID,'orb'),part(0,3.9,0,5.6,.7,5.6,GALV,M.METAL,ID,'barrel')],['house'],
      {hulls:[hull(0,7.1,0,5.9,5.9,5.9),hull(0,7.1,0,7.9,3.2,3.2),hull(0,7.1,0,3.2,3.2,7.9),hull(0,7.1,0,3.2,7.9,3.2)]})]})
}
export function waterTower(kit,x,z,yaw){
  const legs=[],members=[],feet=[[-1,-1],[1,-1],[1,1],[-1,1]],high=15
  feet.forEach(([u,w],k)=>{
    const a=vec(u*3.5,.1,w*3.5),b=vec(u*2.5,high,w*2.5),[u2,w2]=feet[(k+1)%4],parts=[link(a,b,.36,GALV,M.METAL,'drum'),part(a.x,.25,a.z,1.2,.5,1.2,STONE,M.CONCRETE)]
    for(const [y0,y1] of [[.6,7],[7,14.4]]){
      const at=(s,t,y)=>vec(s*(3.5-y/high),y,t*(3.5-y/high))
      parts.push(link(at(u,w,y0),at(u2,w2,y1),.07,GALV,M.METAL),link(at(u2,w2,y0),at(u,w,y1),.07,GALV,M.METAL),link(at(u,w,y1),at(u2,w2,y1),.12,GALV,M.METAL))
    }
    legs.push('leg'+k)
    const tilt=parts[0]
    members.push(member('leg'+k,2.1,130,parts,[],{hulls:[boxHull(tilt),hull(a.x,.25,a.z,1.2,.5,1.2)]}))
  })
  const y=high+3.1,tank=[part(0,y,0,8.6,5.4,8.6,IVORY,M.METAL,ID,'barrel'),part(0,y+3.55,0,8.9,1.7,8.9,OLIVE,M.METAL,ID,'cone'),
    part(0,y-3,0,7.4,.7,7.4,GALV,M.METAL,ID,'barrel'),part(0,y-2.6,0,10.2,.14,10.2,DEEP,M.METAL,ID,'barrel'),part(0,y+4.5,0,.34,.4,.34,0xff3f19,M.GLOW,ID,'ball')]
  // A band of olive fields around the middle, with the name on two sides.
  for(let k=0;k<20;k+=2){
    const a=k/20*Math.PI*2
    if(Math.abs(Math.cos(a))<.75)tank.push(cosmetic(part(Math.sin(a)*4.28,y+.1,Math.cos(a)*4.28,1.36,2.1,.1,OLIVE,M.METAL,rot(0,a))))
  }
  for(const s of [0,2])tank.push(...placed([kit.sign('FORT CALDER',0,y+.1,4.42,4.6,1.05,0x2f3a2c)],vec(),turned(s)))
  for(let k=0;k<12;k++){
    const a=k/12*Math.PI*2,b=(k+1)/12*Math.PI*2,p=t=>vec(Math.sin(t)*5,y-1.55,Math.cos(t)*5)
    tank.push(...fine([link(p(a),p(b),.05,GALV,M.METAL),link(p(a),p(a).setY(y-2.6),.05,GALV,M.METAL)]))
  }
  members.push(member('riser',1.4,90,[part(0,high/2,0,.7,high,.7,GALV,M.METAL,ID,'drum')],[],{hulls:[hull(0,high/2-.1,0,.7,high-.3,.7)]}))
  members.push(member('tank',170,150,tank,legs,{needs:3,burst:'water',hulls:[hull(0,y,0,7.7,5.9,4.6),hull(0,y,0,4.6,5.9,7.7),hull(0,y+3.3,0,5,1.6,5)]}))
  return erect(kit,{name:'Water tower',x,z,yaw,members})
}

// A hut on legs, for two men and a searchlight. The ladder is on the +z side.
export function watchtower(kit,x,z,yaw){
  const legs=[],members=[],y=6.2
  for(const u of SIDES)for(const w of SIDES){
    const id='leg'+u+w,a=vec(u*1.75,.1,w*1.75),b=vec(u*1.4,y,w*1.4),t=vec(u*1.58,3.2,w*1.58)
    const post=link(a,b,.24,DEEP,M.METAL,'rod')
    legs.push(id)
    members.push(member(id,.5,60,[post,link(a.clone().setY(.4),vec(-u*1.46,y-.5,w*1.46),.07,DEEP,M.METAL),link(vec(u*1.7,.8,w*1.7),vec(u*1.46,y-.5,-w*1.46),.07,DEEP,M.METAL),
      link(t,vec(0,3.2,t.z),.08,DEEP,M.METAL),part(a.x,.15,a.z,.7,.3,.7,STONE,M.CONCRETE)],[],{hulls:[boxHull(post)]}))
  }
  const hut=[part(0,y+.08,0,3.7,.18,3.7,WOOD,M.WOOD)],r=1.42
  for(let k=0;k<4;k++)hut.push(...placed([steel(0,y+.72,r,2.9,1.1,OLIVE,M.METAL,ID,.06),part(0,y+1.3,r,3,.09,.12,SAND,M.METAL),part(r,y+1.35,r,.12,2.4,.12,SAND,M.METAL),
    part(0,y+1.1,1.8,3.7,.05,.05,DEEP,M.METAL)],vec(),turned(k)))
  members.push(member('hut',1.5,70,hut,legs,{needs:3,hulls:[hull(0,y+.08,0,3.7,.18,3.7),...[0,1,2,3].map(k=>{
    const p=vec(0,y+.72,r).applyQuaternion(turned(k))
    return hull(p.x,p.y,p.z,k%2?.1:2.9,1.1,k%2?2.9:.1)
  })]}))
  const lamp=vec(1.05,y+3.02,-1.05)
  members.push(member('roof',.6,40,[...SIDES.map(s=>steel(0,y+2.72,s*.98,4.1,2.06,DEEP,M.METAL,rot(s*(Math.PI/2-.2)),.06)),part(0,y+2.93,0,4.1,.07,.2,DEEP,M.METAL),
    part(lamp.x,lamp.y,lamp.z,.12,.4,.12,DARK,M.METAL),part(lamp.x,lamp.y+.42,lamp.z,.62,.5,.62,DARK,M.METAL,X90,'drum'),
    part(lamp.x,lamp.y+.42,lamp.z-.27,.52,.06,.52,LAMP,M.GLOW,X90,'drum')],['hut'],{hulls:[hull(0,y+2.8,0,4.1,.4,4)]}))
  const ladder=SIDES.map(s=>part(s*.26,y/2+.4,1.98,.06,y+.8,.06,SAND,M.METAL))
  for(let i=0;i<14;i++)ladder.push(part(0,.35+i*.46,1.98,.5,.04,.04,SAND,M.METAL))
  members.push(member('ladder',.09,20,fine(ladder),['hut'],{hulls:[hull(0,y/2+.4,1.98,.6,y+.8,.08)]}))
  return erect(kit,{name:'Watchtower',x,z,yaw,members})
}
// Six lamps on a mast of sixteen metres. They shine towards +z.
export function floodlight(kit,x,z,yaw){
  const members=mast(2,7.4,i=>.95-i*.25,.5,45,[GALV]),y=15.2,lamps=[part(0,y,0,3.6,.12,1.1,DEEP,M.METAL),part(0,y+.7,.2,3.6,.12,.12,DEEP,M.METAL)]
  members[0].parts.push(part(0,.2,0,1.8,.4,1.8,STONE,M.CONCRETE))
  for(let i=0;i<6;i++){
    const u=(i%3-1)*1.15,v=y+.45+(i>2?.75:0),q=rot(-1.05)
    lamps.push(part(u,v,.3,.86,.3,.62,DARK,M.METAL,q),flood(u,v-.1,.45,.74,.5,q))
  }
  members.push(member('head',.4,25,lamps,['m1'],{hulls:[hull(0,y+.5,.2,3.6,1.5,.7)]}))
  return erect(kit,{name:'Floodlight',x,z,yaw,members})
}
// Where the flights are guided: a glazed cab on a concrete house of two storeys.
export function flightControl(kit,x,z,yaw){
  const glass=0x24404a,house=[part(0,3,0,6.4,6,6.4,0xb7ae98,M.CONCRETE),part(0,6.1,0,8.6,.24,8.6,STONE,M.CONCRETE),part(-1.6,1.15,3.23,1.2,2.3,.1,DEEP,M.METAL)]
  for(const k of [0,1,2,3])house.push(...placed([part(1.2,4.3,3.22,2.2,1.1,.08,glass,M.GLASS),part(1.2,3.68,3.26,2.4,.1,.16,IVORY,M.CONCRETE),
    part(0,2.7,3.22,6.44,.3,.08,OLIVE,M.PLAIN)],vec(),turned(k)))
  const rails=[]
  for(const k of [0,1,2,3])rails.push(...placed([part(0,7.2,4.2,8.5,.06,.06,SAND,M.METAL),part(0,6.75,4.2,8.5,.05,.05,SAND,M.METAL),
    ...[-4.2,-1.4,1.4].map(u=>part(u,6.72,4.2,.06,.98,.06,SAND,M.METAL))],vec(),turned(k)))
  const cab=[part(0,6.75,0,5.6,1.1,5.6,OLIVE,M.METAL),part(0,8.2,0,5.4,1.8,5.4,glass,M.GLASS)]
  for(const k of [0,1,2,3])cab.push(...placed([-2.72,-.9,.9].map(u=>part(u,8.2,2.72,.12,1.8,.12,IVORY,M.METAL)),vec(),turned(k)))
  const roof=[part(0,9.25,0,6.6,.34,6.6,DEEP,M.METAL),part(1.7,10.6,-1.7,.12,2.6,.12,GALV,M.METAL,ID,'rod'),part(1.7,12,-1.7,.26,.3,.26,0xff3f19,M.GLOW,ID,'ball'),
    shaped('fortDish',-1.5,10.3,1,IVORY,M.METAL,rot(-.5,.4),.9),part(-1.5,9.8,1,.2,1,.2,GALV,M.METAL,ID,'drum'),part(0,9.06,0,1.6,.04,.3,LAMP,M.GLOW)]
  return erect(kit,{name:'Flight control',x,z,yaw,members:[
    member('house',150,320,[...house,...fine(rails)],[],{hulls:[hull(0,3,0,6.4,6,6.4),hull(0,6.1,0,8.6,.24,8.6)]}),
    member('cab',6,90,cab,['house'],{hulls:[hull(0,7.7,0,5.6,2.9,5.6)]}),
    member('roof',3,70,roof,['cab'],{hulls:[hull(0,9.25,0,6.6,.34,6.6)]})]})
}
