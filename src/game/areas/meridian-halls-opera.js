import {ID,MAT as M,part,rot,vec} from '../common.js'
import {FAN,angleOf,ceilingAt,halfAt,petalAt,tallness} from './meridian-halls-fan.js'
import {piece} from './meridian-halls-models.js'
import {BRASS,COPPER,DARK,FLOOR,GLASS,PALE,SIDES,STEEL,STONE,TIMBER,VELVET,WARM,WHITE,ground,hull,lamp,member,rod,slabHull,slopeHull,soft,trim,turned} from './meridian-halls-tools.js'

// The opera at the channel: twelve folded petals of white ceramic between a copper
// tower and the water. Every petal comes in three lengths. The first rests on the tower
// and on the timber drum of the auditorium, the second on the drum and on two forked
// columns, the crest on the columns and on the second. Break a column, and two petals
// lose their crest over the foyer; break a piece of the drum, and a whole petal goes.
//
// In the frame of the structure the hinge of the fan is the origin, the front looks to
// +z and y=0 is the floor. It is turned so that the front looks west, over the water.
export const OPERA={x:1038,z:-112,yaw:-Math.PI/2}
const {count:N,step:STEP,cuts,drum:R,strut:S}=FAN
const fine=a=>Object.assign(a,{fine:true})
const face=k=>rot(0,angleOf(k)),out=(a,r,y=0)=>vec(Math.sin(a)*r,y,Math.cos(a)*r)
const valley=i=>(i-N/2)*STEP
const GATE=k=>k===0||k===N-1          // the way through beside the stalls, at the ground
const DOOR=k=>k===5||k===6            // the way in from the gallery
const drumId=k=>(GATE(k)?'gate':'drum')+k

// --- petals ---------------------------------------------------------------------
const skin=(k,r,u)=>{const p=petalAt(r,u);p.y*=tallness(angleOf(k));return p.applyQuaternion(face(k))}
function flanks(k,r0,r1,notch=0){
  return SIDES.map(s=>slabHull(skin(k,r0,0),skin(k,r1,0),skin(k,r0,s*.97),skin(k,r1-notch,s*.97),.5))
}
function petals(k){
  const f=tallness(angleOf(k)),look={q:face(k),k:[1,f,1]},[a,b,c,d]=cuts,mid=(a+b)/2
  const glow=(r,wide)=>{
    const p=vec(0,(ceilingAt(r,wide/2)-.34)*f,r).applyQuaternion(look.q)
    return lamp(p.x,p.y,p.z,wide,.1,.3,WARM,look.q)
  }
  return [
    member('a'+k,8,120,[piece('mhPetalA',WHITE,look),glow(12.4,1.4)],['house'+(k<4?'L':k>7?'R':'F'),drumId(k)],{needs:2,hulls:[...flanks(k,a,mid),...flanks(k,mid,b)],brittle:true,burst:'dust'}),
    member('b'+k,8.5,120,[piece('mhPetalB',WHITE,look),glow(33,2.6),glow(38.6,3)],[drumId(k),'strut'+k,'strut'+(k+1)],{needs:3,hulls:flanks(k,b,c),brittle:true,burst:'dust'}),
    member('c'+k,8,110,[piece('mhPetalC',WHITE,look),glow(44.6,3)],['b'+k,'strut'+k,'strut'+(k+1)],{needs:3,hulls:flanks(k,c,d,FAN.notch),brittle:true,burst:'dust'})
  ]
}
function strut(i){
  const a=valley(i),f=(tallness(angleOf(Math.max(0,i-1)))+tallness(angleOf(Math.min(N-1,i))))/2,q=rot(0,a)
  return member('strut'+i,5,115,[piece('mhStrut',WHITE,{q,k:[1,f,1]})],[],{hulls:[hull(...out(a,S-.2,4.3*f).toArray(),.8,8.6*f,.8,q),hull(...out(a,S-.4,11.6*f).toArray(),2.6,6*f,5.2,q)]})
}

// --- the drum around the auditorium -------------------------------------------------
function drum(k){
  const a=angleOf(k),f=tallness(a),q=face(k),h=ceilingAt(R,2.7)*f+.3,box=(x,y,w,high)=>hull(...vec(x,y,R).applyQuaternion(q).toArray(),w,high,.55,q)
  if(GATE(k)){
    const post=x=>part(...vec(x,h/2,R).applyQuaternion(q).toArray(),.6,h,.6,TIMBER,M.WOOD,q),y=4.1
    return member(drumId(k),5,150,[post(-2.35),post(2.35),part(...vec(0,(y+h)/2+.35,R).applyQuaternion(q).toArray(),5.3,h-y+.7,.5,TIMBER,M.WOOD,q),
      lamp(...vec(0,y-.03,R).applyQuaternion(q).toArray(),3.6,.06,.24,WARM,q)],[],{hulls:[box(-2.35,h/2,.6,h),box(2.35,h/2,.6,h),box(0,(y+h)/2+.2,5.3,h-y+.4)]})
  }
  const y0=5.2,y1=7.95,hulls=DOOR(k)?[box(-1.94,h/2,1.56,h),box(1.94,h/2,1.56,h),box(0,y0/2,2.4,y0),box(0,(y1+h)/2,2.4,h-y1)]:[box(0,h/2,5.44,h)]
  return member(drumId(k),9,150,[piece(DOOR(k)?'mhDrumDoor':'mhDrum',TIMBER,{q,k:[1,f,1],mat:M.WOOD})],[],{hulls})
}
function glazing(k){
  const f=tallness(angleOf(k)),q=face(k),z=FAN.glass,door=k>3&&k<8,h=ceilingAt(z,2)*f,box=(x,y,w,high)=>hull(...vec(x,y,z).applyQuaternion(q).toArray(),w,high,.2,q)
  return member('glass'+k,1.6,42,[piece(door?'mhGlassDoor':'mhGlass',WHITE,{q,k:[1,f,1]})],[],
    {hulls:door?[box(-2.62,h/2,2.56,h),box(2.62,h/2,2.56,h),box(0,(3.3*f+h)/2,2.7,h-3.3*f)]:[box(0,h/2,7.8,h)],brittle:true,joint:0,glass:58})
}
// The two straight walls at the ends of the fan, in white stone with a line of copper.
function sides(s){
  const a=valley(s<0?0:N),f=tallness(angleOf(0)),q=rot(0,a),name=s<0?'L':'R'
  return [[10.6,27.4],[27.8,43.2]].map(([r0,r1],n)=>{
    const parts=[],hulls=[],steps=4,long=(r1-r0)/steps
    for(let i=0;i<steps;i++){
      const r=r0+(i+.5)*long,h=Math.min(...[r-long/2,r+long/2].map(x=>ceilingAt(x,halfAt(x)*.87)))*f+.35,p=y=>out(a,r,y).toArray()
      parts.push(part(...p(h/2),.6,h,long-.02,PALE,M.CONCRETE,q),part(...p(h-.5),.68,.24,long,COPPER,M.METAL,q))
      // Towards the hall it is lined with timber.
      const inner=vec(-s*.34,h/2-.4,0).applyQuaternion(q).add(out(a,r))
      parts.push(part(...inner.toArray(),.1,h-.9,long-.16,TIMBER,M.WOOD,q))
      if(i%2===n)parts.push(part(...p(2.6),.72,3.2,long*.52,DARK,M.LOUVER,q))
      hulls.push(hull(...p(h/2),.6,h,long,q))
    }
    return member('side'+name+n,16,190,parts,[],{hulls})
  })
}

// --- the tower over the stage ------------------------------------------------------
const TW=10.5,BACK=-15,FRONT=6,FOOT=15.6,HEAD=30.6
// A wall of copper sheets: w metres wide, from y0 to y1, its face towards +z before it
// is turned by q and moved to p.
function sheets(w,y0,y1,p,q){
  const nx=Math.max(1,Math.round(w/5.4)),ny=Math.round((y1-y0)/7.6),parts=[],wide=w/nx,high=(y1-y0)/ny
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)parts.push(piece('mhCopper',COPPER,{at:vec((i-(nx-1)/2)*wide,y0+j*high,0).applyQuaternion(q).add(p),q,k:[wide/6,high/8,1],mat:M.METAL}))
  return parts
}
function wall(id,w,y0,y1,p,q,on,mass=22){
  const y=(y0+y1)/2,back=vec(0,0,-.3).applyQuaternion(q)
  return member(id,mass,230,[...sheets(w,y0,y1,p,q),part(p.x+back.x,y,p.z+back.z,w,y1-y0,.3,0x3a3633,M.CONCRETE,q)],on,{hulls:[hull(p.x+back.x*.6,y,p.z+back.z*.6,w,y1-y0,.62,q)]})
}
function tower(){
  const deep=FRONT-BACK,mid=(FRONT+BACK)/2,q=[rot(0,-Math.PI/2),rot(0,Math.PI/2),rot(0,Math.PI)],at=[vec(-TW,0,mid),vec(TW,0,mid),vec(0,0,BACK)],list=[]
  list.push(wall('houseL',deep,0,FOOT,at[0],q[0],[]),wall('houseR',deep,0,FOOT,at[1],q[1],[]),wall('houseB',TW*2,0,FOOT,at[2],q[2],[]))
  // The frame around the stage carries the front of the tower.
  const side=s=>part(s*9.25,FOOT/2,FRONT-.3,3,FOOT,.6,TIMBER,M.WOOD)
  list.push(member('houseF',18,260,[side(-1),side(1),part(0,(11.6+FOOT)/2,FRONT-.3,16,FOOT-11.6,.6,TIMBER,M.WOOD),piece('mhProscenium',BRASS,{at:vec(0,1.1,FRONT)})],[],
    {hulls:[hull(-9.1,FOOT/2,FRONT-.2,3,FOOT,.8),hull(9.1,FOOT/2,FRONT-.2,3,FOOT,.8),hull(0,(10.6+FOOT)/2,FRONT-.2,15.4,FOOT-10.6,.8)]}))
  list.push(wall('loftL',deep,FOOT,HEAD,at[0],q[0],['houseL'],15),wall('loftR',deep,FOOT,HEAD,at[1],q[1],['houseR'],15),
    wall('loftB',TW*2,FOOT,HEAD,at[2],q[2],['houseB'],15),wall('loftF',TW*2,FOOT,HEAD,vec(0,0,FRONT),ID,['houseF'],15))
  const roof=[part(0,HEAD+.15,mid,TW*2+.5,.5,deep+.5,DARK,M.ROOF),part(0,HEAD+1.1,mid-2,9,1.5,8,STEEL,M.LOUVER)]
  // A lantern of light runs around the head of the tower.
  for(const s of SIDES)roof.push(lamp(s*(TW+.03),HEAD-.5,mid,.12,.5,deep-.6),lamp(0,HEAD-.5,mid+s*(deep/2+.03),TW*2-.6,.5,.12))
  list.push(member('roof',14,160,roof,['loftL','loftR','loftB','loftF'],{needs:3,hulls:[hull(0,HEAD+.15,mid,TW*2+.5,.6,deep+.5)]}))
  return list
}

// --- inside ------------------------------------------------------------------------
function stage(){
  const deep=FRONT-BACK+1,z=(FRONT+BACK)/2+.9,list=[],spots=[]
  const floor=[part(0,.55,z,TW*2-1.3,1.1,deep,TIMBER,M.WOOD),part(0,.55,FRONT+3.2,15.4,1.1,3.6,TIMBER,M.WOOD),trim(part(0,1.12,FRONT+4.94,15.4,.1,.12,BRASS,M.METAL))]
  for(const s of SIDES)for(let i=0;i<4;i++)floor.push(part(s*8.5,.14+i*.13,FRONT+4.7-i*.42,1.5,.28+i*.26,.42,TIMBER,M.WOOD))
  list.push(member('stage',9,200,floor,[],{hulls:[hull(0,.55,z,TW*2-1.3,1.1,deep),hull(0,.55,FRONT+3.2,15.4,1.1,3.6),...SIDES.map(s=>slopeHull(vec(s*8.5,1.1,FRONT+3),vec(s*8.5,0,FRONT+5),1.5))]}))
  // The piano stands on the apron and goes down with it.
  const turn=rot(0,.7)
  list.push(member('piano',.4,30,[piece('mhPiano',0xffffff,{at:vec(-4.6,1.1,FRONT+3),q:turn})],['stage'],{joint:0,brittle:true,hulls:[hull(-4.6,1.65,FRONT+3,1.6,1.1,2.6,turn)]}))
  // Two bridges of lamps over the stage.
  for(const [i,z] of [2.6,-4].entries()){
    const parts=[rod([-9,10.4,z],[9,10.4,z],.09),rod([-9,11,z],[9,11,z],.09)]
    for(let j=0;j<8;j++){
      const x=(j-3.5)*2.2
      parts.push(rod([x,10.4,z],[x,11,z],.05),trim(part(x,10.05,z+.1,.34,.42,.5,DARK,M.METAL,rot(-.7),'drum')),trim(lamp(x,9.9,z+.27,.26,.05,.26,[0xffe3b0,0x9cc4ff,0xffb070,0xffe3b0][j%4],rot(-.7),'drum')))
    }
    list.push(member('bridge'+i,.8,45,parts,[i?'houseB':'houseF'],{hulls:[hull(0,10.6,z,18,.8,.5)]}))
  }
  // The curtain stands half open. Behind it hills, a tower and a moon of painted boards.
  for(const s of SIDES)list.push(soft(member('curtain'+(s<0?'L':'R'),.35,24,[piece('mhCurtain',VELVET,{at:vec(s*5.3,1.1,FRONT-1.1),q:s<0?ID:rot(0,Math.PI),k:[1,1.02,1]})],['houseF'],{hulls:[hull(s*5.3,5.5,FRONT-1.1,3.6,8.8,.3)],joint:0})))
  list.push(soft(member('valance',.3,24,[piece('mhValance',VELVET,{at:vec(0,9.9,FRONT-.7)})],['houseF'],{hulls:[hull(0,9.8,FRONT-.7,14.4,2.2,.3)],joint:0})))
  list.push(soft(member('backdrop',.6,30,[piece('mhScene',0xffffff,{at:vec(0,1.1,-9.5)})],['stage'],{hulls:[hull(0,5,-10.4,16,7.6,.5)]})),
    soft(member('hills',.4,26,[piece('mhHills',0xffffff,{at:vec(0,1.1,-5.6)})],['stage'],{hulls:[hull(-4.6,2.5,-5.6,5.4,2.8,.4),hull(4.9,2.3,-5.6,4.8,2.4,.4)]})))
  return list.concat(spots)
}
function stalls(k){
  const q=face(k),slope=(r0,r1,y0,y1,w)=>{const h=slopeHull(vec(0,y1,r1),vec(0,y0,r0),w,.5);return {p:h.p.applyQuaternion(q),s:h.s,q:q.clone().multiply(h.q)}}
  return soft(member('stalls'+k,12,170,[piece('mhStalls',VELVET,{q,mat:M.PLAIN})],[],{joint:0,
    hulls:[slope(10.2,17.6,.05,2.7,3),slope(17.6,25.2,2.7,5.2,4.4),hull(...vec(0,4.95,26.5).applyQuaternion(q).toArray(),5.1,.5,2.7,q)]}))
}
function foyer(){
  const list=[],y=5.2
  for(let k=2;k<=9;k++){
    const q=face(k),at=(x,h,r)=>vec(x,h,r).applyQuaternion(q).toArray()
    // Where the two arms of the stair arrive the parapet is open.
    list.push(member('gallery'+k,4.5,95,[piece('mhGallery',WHITE,{q})],[drumId(k)],{hulls:[hull(...at(0,y-.18,30.1),6,.36,3.8,q),hull(...at(0,y+.5,31.9),DOOR(k)?.1:6,1,.12,q)]}))
  }
  // The balcony between the arms of the stair, on two brass columns.
  const parts=[part(0,y-.2,33.4,10.4,.36,2.7,WHITE,M.PLAIN),trim(part(0,y-.005,33.4,10.3,.03,2.6,0x7a2028,M.PLAIN)),part(0,y+.55,34.7,10.3,.9,.03,GLASS,M.GLASS),part(0,y+1.04,34.7,10.4,.07,.1,BRASS,M.METAL)]
  for(const s of SIDES)parts.push(part(s*4,y/2-.2,33.9,.36,y-.4,.36,BRASS,M.METAL,ID,'drum'),lamp(s*2,y-.4,33.4,2.6,.04,.4))
  // The cloakroom is under it. Coats burn well.
  list.push(soft(member('cloak',1.6,60,[fine(piece('mhCloak',TIMBER,{at:vec(0,0,33.4)})),lamp(0,4.5,33.6,7,.05,.2)],[],{hulls:[hull(0,.54,34.17,9.5,1.07,.74),hull(0,2.3,32.16,9.5,4.6,.2),...SIDES.map(s=>hull(s*4.7,2.3,32.9,.16,4.6,1.6))]})))
  list.push(member('balcony',4,120,parts,[],{hulls:[hull(0,y-.2,33.4,10.4,.36,2.7),hull(0,y+.5,34.7,10.3,1,.12),...SIDES.map(s=>hull(s*4,y/2-.2,33.9,.36,y-.4,.36))]}))
  for(const s of SIDES){
    const head=vec(s*5.1,y,33.6),foot=vec(s*15.2,0,29.9),d=foot.clone().sub(head),q=rot(0,Math.atan2(d.x,d.z))
    const rail=[-1,1].map(e=>{const h=slopeHull(head.clone().add(vec(e*1.45,1,0).applyQuaternion(q)),foot.clone().add(vec(e*1.45,1,0).applyQuaternion(q)),.12,.9);return h})
    list.push(member('stair'+(s<0?'L':'R'),6,130,[piece('mhStair',WHITE,{at:head.clone().setY(0),q})],[],{hulls:[slopeHull(head,foot,3,.4),...rail]}))
  }
  return list
}
function chandelier(){
  const y=ceilingAt(17.5,halfAt(17.5)*.87)-.1
  return member('chandelier',1.2,28,[piece('mhChandelier',BRASS,{at:vec(0,y,17.5)}),trim(lamp(0,y-2.5,17.5,.5,.5,.5,WARM,ID,'ball')),lamp(0,y-3.05,17.5,1.5,.07,1.5,WARM,ID,'drum')],['a5','a6'],{needs:2,joint:0,hulls:[hull(0,y-2.3,17.5,4.4,1.5,4.4)],brittle:true,glass:26})
}

export function opera(kit){
  const members=[]
  for(let k=0;k<N;k++)members.push(...petals(k),drum(k),glazing(k))
  for(let i=0;i<=N;i++)members.push(strut(i))
  const inside=[...stage(),...foyer(),chandelier()]
  for(let k=1;k<N-1;k++)inside.push(stalls(k))
  // From more than 150 metres away nobody sees what is inside.
  for(const m of inside)m.parts.forEach(fine)
  members.push(...sides(-1),...sides(1),...tower(),...inside)
  const q=rot(0,OPERA.yaw),place=(x,y,z)=>vec(x,y,z).applyQuaternion(q).add(vec(OPERA.x,FLOOR,OPERA.z))
  // The floor belongs to the ground: it stays when all of the house is gone.
  ground(kit,OPERA.x,OPERA.z,46,Array.from({length:N},(_,k)=>{
    const a=piece('mhFoyer',STONE,{q:face(k)})
    return {...a,p:a.p.applyQuaternion(q).add(vec(OPERA.x,FLOOR,OPERA.z)),q:q.clone().multiply(a.q)}
  }))
  traces(kit,place,q)
  return kit.structure({name:'Meridian Opera',category:'structure',halls:true,role:'opera',...OPERA,y:FLOOR,members})
}
// High tables in the foyer with what people left behind in the break, and programmes on
// the floor. All of it is loose.
function traces(kit,place,q){
  for(const [x,z] of [[-9,37],[9.5,36.6],[-13.5,33.2],[14,34],[-5.5,38.2],[6.4,38.4]]){const p=place(x,0,z);kit.prop('table',p.x,p.z,vec(.8,1.13,.8),[piece('mhTable',0xffffff)],q,null,FLOOR).mass=.03}
  for(let i=0;i<16;i++){const p=place(-15+i*2.03,0,33.5+((i*7)%5)*1.05);kit.fixed(Object.assign(part(p.x,FLOOR+.028,p.z,.15,.008,.21,i%3?0x9a2430:0x2b4a78,M.PLAIN,rot(0,i*1.9)),{cosmetic:true}))}
}
