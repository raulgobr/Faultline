import {MAT as M,ID,TAU,part,rot,vec} from '../common.js'
import {archHulls} from './airport-terminal.js'
import {AMBER,CHALK,FLOOR,GALV,NAVY,RED_LIGHT,SAFETY,SIDES,SILVER,STEEL,STONE,TEAL,WHITE,WHITE_LIGHT,YELLOW,hull,
  lamp,member,piece,quarter,rod,trim} from './airport-parts.js'

// The buildings of the airfield that are no ordinary houses: the control tower,
// hangars, sheds, tanks and masts. Each stands in its own frame with its front
// towards +Z, and falls apart along its members.
const CLEAR=0x7fb1b6,FRAME=0x2d373c,BRICK=0x6d3b2d

// ---- the control tower, 45 m high ----
export function controlTower(kit,x,z,yaw=0){
  const members=[],shaft=6.7,n=5,foot=4.4,wide=i=>5.4-i*.22
  const panes=(y,r,h)=>Array.from({length:8},(_,i)=>{
    const a=(i+.5)/8*TAU
    return part(Math.sin(a)*r,y,Math.cos(a)*r,.12,h,.12,FRAME,M.METAL,ID,'rod')
  })
  members.push(member('base',160,420,[part(0,foot*.5,0,15,foot,12,STONE,M.CONCRETE),part(0,foot+.12,0,15.5,.26,12.5,STEEL,M.METAL),
    ...[-5.4,-2.7,2.7,5.4].map(u=>trim(part(u,2.3,6.03,1.9,1.9,.06,0x0d1418,M.GLASS))),part(0,1.4,6.05,2,2.8,.16,TEAL,M.METAL),
    part(0,3.05,6.9,4.2,.18,1.9,STEEL,M.METAL),trim(kit.sign('FIELD TOWER',0,3.62,6.06,4.6,.66,CHALK)),
    ...SIDES.map(s=>part(s*4.6,foot+.85,-2.6,2.6,1.2,3,GALV,M.LOUVER))],[],{brittle:true,hulls:[hull(0,foot*.5+.1,0,15,foot+.2,12)]}))
  for(let i=0;i<n;i++){
    const y=foot+.2+(i+.5)*shaft,w=wide(i)
    members.push(member('shaft'+i,64-i*4,300,[part(0,y,0,w,shaft+.02,w,WHITE,M.CONCRETE,ID,'barrel'),
      // Two broad ribs with a slot of windows between them.
      ...SIDES.map(s=>part(s*w*.5,y,0,.7,shaft+.02,1.5,i===3?SAFETY:STONE,M.CONCRETE)),
      trim(part(0,y,w*.5-.02,1.2,shaft-1.4,.14,0x0d1418,M.GLASS)),lamp(0,y+shaft*.5-.42,w*.5+.04,1.2,.1,.08,AMBER),
      part(0,y-shaft*.5+.1,0,w+.16,.2,w+.16,FRAME,M.METAL,ID,'barrel')],[i?'shaft'+(i-1):'base'],{brittle:true,hulls:[hull(0,y,0,w*.94,shaft,w*.94)]}))
  }
  const top=foot+.2+n*shaft
  const ring=(y,w,h,color,mat=M.METAL,shape='barrel')=>part(0,y,0,w,h,w,color,mat,ID,shape)
  members.push(
    member('collar',34,260,[ring(top+.5,6.6,1,STONE,M.CONCRETE),ring(top+1.4,8.6,.9,WHITE,M.CONCRETE),ring(top+2.2,10.8,.8,WHITE,M.CONCRETE),
      ring(top+2.75,12.4,.34,FRAME),...Array.from({length:16},(_,i)=>{
        const a=i/16*TAU
        return part(Math.sin(a)*6,top+3.45,Math.cos(a)*6,.07,1.1,.07,GALV,M.METAL,ID,'rod')
      }),...Array.from({length:16},(_,i)=>{
        const a=(i+.5)/16*TAU
        return part(Math.sin(a)*5.9,top+3.95,Math.cos(a)*5.9,2.36,.07,.07,GALV,M.METAL,rot(0,a))
      })],['shaft'+(n-1)],{brittle:true,hulls:[hull(0,top+.9,0,7.6,1.8,7.6),hull(0,top+2.35,0,11,1.1,11)]}),
    member('cab',9,130,[ring(top+3.4,8.6,1,WHITE,M.PLAIN),piece('fieldLookout',0x35565c,M.GLASS,{y:top+5.5,kx:11,ky:3.3,kz:11}),...panes(top+5.5,4.85,3.4),
      ...[0,1,2,3].map(i=>part(Math.sin(i*quarter)*2.4,top+4.4,Math.cos(i*quarter)*2.4,2.2,1,.9,NAVY,M.PLAIN,rot(0,i*quarter))),
      lamp(0,top+7,0,3.4,.08,3.4,AMBER,'barrel')],['collar'],{hulls:[hull(0,top+5,0,9.4,4.2,9.4)]}),
    member('roof',7,120,[ring(top+7.35,12.6,.42,WHITE,M.PLAIN),ring(top+7.72,9.4,.4,GALV,M.METAL),ring(top+8.3,2.6,1,STEEL,M.METAL,'drum')],['cab'],
      {hulls:[hull(0,top+7.5,0,11.2,.7,11.2)]}),
    member('mast',.7,60,[rod([0,top+7.6,0],[0,top+13,0],.24,WHITE,M.PLAIN),part(0,top+9.8,0,4.6,.7,.5,SAFETY,M.METAL),part(0,top+9.3,0,.7,.7,.7,STEEL,M.METAL,ID,'drum'),
      ...SIDES.flatMap(s=>[rod([s*3.6,top+7.8,1],[s*3.6,top+11.4,1],.06,WHITE,M.PLAIN)]),lamp(0,top+13.1,0,.4,.44,.4,RED_LIGHT,'ball')],['roof'],
    {hulls:[hull(0,top+10.2,0,1.6,5.4,.8)]}))
  return kit.structure({name:'Control tower',category:'structure',x,y:FLOOR,z,yaw,members})
}

// ---- a hangar under a barrel roof, open to the south ----
export function hangar(kit,x,z,{name,wide=40,bays=4,bay=8,spring=8.4,rise=6,skin=0xc8cfd0,band=TEAL}){
  const deep=bays*bay,members=[],half=wide/2
  const arch=(at,q=.32)=>Array.from({length:8},(_,i)=>{
    const p=t=>[(t-.5)*wide*.985,spring+rise*.93*(1-(2*t-1)**2)-.22,at]
    return rod(p(i/8),p((i+1)/8),q,FRAME,M.METAL,'box')
  })
  for(let k=0;k<bays;k++){
    const at=-deep*.5+(k+.5)*bay
    for(const s of SIDES)members.push(member((s<0?'l':'r')+k,7,150,[
      part(s*half,.5,at,.6,1,bay-.02,STONE,M.CONCRETE),part(s*half,spring*.5+.5,at,.3,spring-1,bay-.02,skin,M.LOUVER),
      trim(part(s*(half+.17),spring-1.1,at,.05,1.3,bay-.02,band,M.PLAIN)),
      ...SIDES.map(e=>part(s*(half-.32),spring*.5,at+e*(bay*.5-.25),.5,spring,.4,FRAME,M.METAL)),part(s*half,spring+.02,at,.8,.36,bay,FRAME,M.METAL)],[],
    {hulls:[hull(s*half,spring*.5,at,.6,spring,bay-.04)]}))
    members.push(member('t'+k,11,130,[piece('fieldBarrel',skin,M.PLAIN,{y:spring,z:at,kx:wide+.5,ky:rise,kz:bay-.03}),...arch(at-bay*.5+.3),
      ...k===bays-1?arch(at+bay*.5-.3,.46):[],
      ...SIDES.map(s=>lamp(s*7,spring+rise*.72,at,.5,.1,3.2,WHITE_LIGHT))],['l'+k,'r'+k],
    {needs:2,hulls:archHulls(0,at,wide,spring,rise,bay-.06,.07,.45,6)}))
  }
  const back=-deep*.5+.15,third=wide/3
  for(const i of [-1,0,1]){
    const high=spring+rise*.93*(1-(Math.abs(i)*.72)**2)
    members.push(member('b'+i,5,120,[part(i*third,.5,back,third-.02,1,.4,STONE,M.CONCRETE),part(i*third,spring*.5+.5,back,third-.02,spring-1,.24,skin,M.LOUVER),
      trim(part(i*third,6.4,back+.14,third-1.6,1.5,.05,CLEAR,M.GLASS))],[],{hulls:[hull(i*third,(i?spring:high)*.5,back,third-.04,i?spring:high,.4)]}))
  }
  members.push(member('gable',3.6,90,[piece('fieldLunette',skin,M.LOUVER,{y:spring,z:back,kx:wide-.6,ky:rise*.93,kz:.2})],['b-1','b0','b1'],
    {needs:2,hulls:[hull(0,spring+rise*.36,back,wide*.62,rise*.74,.3)]}))
  // A band above the opening carries the name; the leaves of the door are pushed aside.
  const front=deep*.5
  members.push(member('front',3.4,100,[part(0,spring+.7,front+.05,wide-1,1.7,.5,band,M.METAL),trim(kit.sign(name,0,spring+.72,front+.33,name.length*1.02,1.25,CHALK)),
    part(0,spring-.24,front+.05,wide+.4,.3,.7,FRAME,M.METAL),...SIDES.map(s=>lamp(s*9,spring-.45,front+.3,2.4,.1,.5,WHITE_LIGHT))],['l'+(bays-1),'r'+(bays-1)],
  {needs:2,hulls:[hull(0,spring+.6,front+.05,wide,2,.5)]}))
  for(const s of SIDES)members.push(member('door'+(s<0?'L':'R'),2.4,90,[0,1].flatMap(k=>{
    const u=s*(half-2.3+k*.5-.9),v=front+.5+k*.32
    return [part(u,spring*.5-.2,v,4.4,spring-.5,.2,k?band:skin,M.LOUVER),part(u,.2,v,4.5,.34,.26,FRAME,M.METAL),part(u,spring*.5-.2,v+.12,.24,spring-.6,.08,FRAME,M.METAL)]
  }),[],{hulls:[hull(s*(half-3),spring*.5-.2,front+.66,4.8,spring-.4,.6)]}))
  return kit.structure({name:name,category:'structure',x,y:FLOOR,z,yaw:0,members})
}

// ---- the freight shed: a row of bays with a saw-tooth roof ----
export function cargoShed(kit,x,z){
  const bays=5,wide=11,deep=24,high=8,members=[]
  for(let i=0;i<bays;i++){
    const u=(i-(bays-1)/2)*wide,q=rot(0,0,.2)
    members.push(member('n'+i,6,140,[part(u,.5,-deep/2,wide-.02,1,.5,STONE,M.CONCRETE),part(u,high/2+.5,-deep/2,wide-.02,high-1,.3,0xb9b2a2,M.LOUVER),
      trim(part(u,1.95,-deep/2-.2,4.6,3.7,.1,0x3e5058,M.LOUVER)),part(u,4.05,-deep/2-.5,5.2,.2,1.1,SAFETY,M.METAL)],[],{hulls:[hull(u,high/2,-deep/2,wide-.04,high,.5)]}),
    member('s'+i,4.6,130,[...SIDES.map(s=>part(u+s*(wide/2-.7),high/2,deep/2,1.4,high,.5,0xb9b2a2,M.LOUVER)),part(u,high-1,deep/2,wide,2,.5,0x7a2c22,M.METAL),
      part(u,5.6,deep/2-.14,wide-2.8,.9,.4,GALV,M.LOUVER),...i===2?[trim(kit.sign('IRONSIDE CARGO',0,high-1,deep/2+.27,10,1.3,0xf0e2c8))]:[]],[],
    {hulls:[...SIDES.map(s=>hull(u+s*(wide/2-.7),high/2,deep/2,1.4,high,.5)),hull(u,high-1,deep/2,wide-.04,2,.5)]}),
    member('t'+i,12,120,[part(u,high+1.05,0,wide*1.03,.36,deep+1.6,0xa9adab,M.METAL,q),part(u+wide/2-.1,high+1.05,0,.12,2,deep+1.2,CLEAR,M.GLASS),
      ...[-8,0,8].map(v=>part(u,high-.1,v,wide,.5,.26,FRAME,M.METAL)),...[-6,6].map(v=>lamp(u,high-.42,v,3,.1,.5,WHITE_LIGHT))],['n'+i,'s'+i],
    {needs:2,hulls:[hull(u,high+1.05,0,wide*1.02,.5,deep+1.4,q),hull(u,high-.1,0,wide-.05,.4,deep)]}))
  }
  for(const s of SIDES)members.push(member('e'+s,8,150,[part(s*bays*wide/2,high/2,0,.36,high,deep-.4,0xb9b2a2,M.LOUVER),part(s*bays*wide/2,.5,0,.5,1,deep-.3,STONE,M.CONCRETE)],[],
    {hulls:[hull(s*bays*wide/2,high/2,0,.5,high,deep-.6)]}))
  return kit.structure({name:'Ironside Cargo',category:'structure',x,y:FLOOR,z,yaw:0,members})
}

// ---- the fire station: four gates and a tower to dry the hoses ----
export function fireStation(kit,x,z){
  const bays=4,wide=6.4,deep=15,high=6.2,RED=0xb8321f,members=[]
  for(let i=0;i<=bays;i++){
    const u=(i-bays/2)*wide
    members.push(member('p'+i,3,140,[part(u,high/2,deep/2,.9,high,.9,BRICK,M.BRICK),part(u,high/2,0,.5,high,.5,STONE,M.CONCRETE)],[],
      {brittle:true,hulls:[hull(u,high/2,deep/2,.9,high,.9),hull(u,high/2,0,.5,high,.5)]}))
  }
  for(const s of SIDES){
    members.push(member('w'+s,9,170,[part(s*bays*wide/2,high/2,-.4,.4,high,deep-1.4,BRICK,M.BRICK)],[],{brittle:true,hulls:[hull(s*bays*wide/2,high/2,-.4,.4,high,deep-1.4)]}),
      member('b'+s,8,170,[part(s*wide,high/2,-deep/2,wide*2-.02,high,.4,BRICK,M.BRICK),
        ...[-.5,.5].map(k=>trim(part(s*wide+k*wide,3.7,-deep/2-.21,2.8,1.4,.06,0x0d1418,M.GLASS)))],[],{brittle:true,hulls:[hull(s*wide,high/2,-deep/2,wide*2-.04,high,.4)]}),
      member('t'+s,24,190,[part(s*wide,high+.25,0,wide*2-.02,.5,deep+1.2,STONE,M.CONCRETE),part(s*wide,high+.86,deep/2+.5,wide*2-.02,.9,.2,RED,M.METAL),
        ...[-.5,.5].map(k=>lamp(s*wide+k*wide,high-.08,2,2.6,.08,.4,WHITE_LIGHT))],s<0?['p0','p1','p2','b-1']:['p2','p3','p4','b1'],
      {needs:3,brittle:true,hulls:[hull(s*wide,high+.25,0,wide*2-.04,.5,deep+1.2)]}))
  }
  // Two gates are up; behind the others the red lamellae are down.
  members.push(member('gates',1.6,60,[0,3].flatMap(i=>[part((i-1.5)*wide,2.7,deep/2,wide-1,5.2,.16,RED,M.LOUVER),
    trim(part((i-1.5)*wide,3.6,deep/2+.09,wide-2,.7,.04,0x0d1418,M.GLASS))]),[],{hulls:[0,3].map(i=>hull((i-1.5)*wide,2.7,deep/2,wide-1,5.2,.2))}),
  member('sign',.4,50,[trim(kit.sign('AIRFIELD FIRE RESCUE',0,high+.88,deep/2+.62,13,.72,CHALK))],['t-1','t1'],{needs:2,hulls:[hull(0,high+.88,deep/2+.6,13,.8,.1)]}),
  member('hose0',26,200,[part(-bays*wide/2-2.6,5,-3.4,4,10,4,BRICK,M.BRICK),part(-bays*wide/2-2.6,1.2,-1.36,1.1,2.4,.1,STEEL,M.METAL)],[],
    {brittle:true,hulls:[hull(-bays*wide/2-2.6,5,-3.4,4,10,4)]}),
  member('hose1',14,170,[part(-bays*wide/2-2.6,12.4,-3.4,4,4.8,4,BRICK,M.BRICK),part(-bays*wide/2-2.6,14.9,-3.4,4.5,.3,4.5,STONE,M.CONCRETE),
    ...[0,1,2,3].map(i=>trim(part(-bays*wide/2-2.6+Math.sin(i*quarter)*2.02,12.8,-3.4+Math.cos(i*quarter)*2.02,2.2,2,.06,0x0d1418,M.LOUVER,rot(0,i*quarter)))),
    lamp(-bays*wide/2-2.6,15.2,-3.4,.4,.4,.4,RED_LIGHT,'ball')],['hose0'],{brittle:true,hulls:[hull(-bays*wide/2-2.6,12.5,-3.4,4,5,4)]}))
  return kit.structure({name:'Airfield Fire Rescue',category:'structure',x,y:FLOOR,z,yaw:0,members})
}

// ---- fuel ----
export function fuelTank(kit,n,x,z,r=5.2,high=9){
  const stair=Array.from({length:12},(_,i)=>{
    const a=.4+i*.16,y=.7+i*(high-.6)/12
    return part(Math.sin(a)*(r+.45),y,Math.cos(a)*(r+.45),.95,.08,1.1,GALV,M.VENT,rot(0,a))
  })
  const rail=Array.from({length:14},(_,i)=>{
    const a=i/14*TAU
    return part(Math.sin(a)*(r-.15),high+.75,Math.cos(a)*(r-.15),TAU*r/14,.06,.06,YELLOW,M.METAL,rot(0,a))
  })
  return kit.structure({name:'Fuel tank '+n,category:'tankfarm',x,y:.23,z,yaw:n*1.3,members:[
    member('shell',38,170,[part(0,high/2,0,r*2,high,r*2,WHITE,M.CAB,ID,'barrel'),...[2.6,5.4,8.2].map(y=>part(0,y,0,r*2+.1,.12,r*2+.1,GALV,M.METAL,ID,'barrel')),
      part(0,.12,0,r*2+1,.24,r*2+1,STONE,M.CONCRETE,ID,'barrel'),trim(kit.sign('AVFUEL',0,6.8,r+.03,4.4,1.15,0xc2401f)),...stair,
      part(r*.72,.7,r*.72,.5,1.1,.5,SAFETY,M.METAL,ID,'drum')],[],{fuel:11,hulls:[{...hull(0,high/2,0,r*2,high,r*2),round:true}]}),
    member('lid',5,90,[part(0,high+.28,0,r*2+.1,.6,r*2+.1,WHITE,M.CAB,ID,'cone'),part(0,high+.5,0,.9,.6,.9,SAFETY,M.METAL,ID,'drum'),...rail],['shell'],
      {hulls:[hull(0,high+.25,0,r*1.8,.5,r*1.8)]})
  ]})
}
// Pipes on trestles lead from the tanks to the filling place for the trucks.
export function pipeRack(kit,x,z,long,tanks){
  const members=[],n=3,step=long/n
  for(let i=0;i<=n;i++){
    const u=-long/2+i*step
    members.push(member('s'+i,.8,80,[...SIDES.map(s=>part(u,1.7,s*1.1,.22,3.4,.22,STEEL,M.METAL)),part(u,3.4,0,.24,.24,2.8,STEEL,M.METAL),part(u,1.2,0,.16,.16,2.2,STEEL,M.METAL)],[],
      {hulls:[hull(u,1.7,0,.3,3.4,2.6)]}))
  }
  for(let i=0;i<n;i++){
    const u=-long/2+(i+.5)*step,pipe=(v,r,c,y=3.72)=>part(u,y,v,r,step,r,c,M.METAL,rot(0,0,quarter),'rod')
    // Every tank has its own line that climbs up to the rack.
    const lines=tanks.filter(t=>Math.abs(t-u)<=step/2).flatMap(t=>[rod([t,.9,-8.6],[t,.9,-1.9],.3,SILVER),rod([t,.75,-1.9],[t,3.8,-1.9],.3,SILVER),
      rod([t,3.72,-2],[t,3.72,-.8],.3,SILVER),part(t,.9,-5.4,.5,.5,.5,0xb8321f,M.METAL,ID,'drum'),part(t,1.35,-5.4,.5,.06,.5,YELLOW,M.METAL,ID,'ring')])
    members.push(member('p'+i,1.6,70,[...lines,pipe(-.9,.36,SILVER),pipe(-.35,.28,YELLOW),pipe(.2,.36,SILVER),pipe(.8,.22,0xb8321f)],['s'+i,'s'+(i+1)],{needs:2,fuel:3,burst:'gas',hulls:[hull(u,3.7,0,step,.45,2.2)]}))
  }
  const u=long/2+5
  members.push(member('bay',5,130,[...SIDES.flatMap(s=>[-3,3].map(v=>part(u+s*3.6,2.6,v,.3,5.2,.3,STEEL,M.METAL))),part(u,5.3,0,8.6,.34,7.4,WHITE,M.PLAIN),part(u,5.3,0,8.8,.2,7.6,SAFETY,M.METAL),
    ...[-1,1].map(s=>part(u-1.8,1.1,s*1.2,.9,1.8,.7,0xb8321f,M.METAL)),lamp(u,5.06,0,2.8,.08,.5,WHITE_LIGHT)],[],
  {hulls:[...SIDES.flatMap(s=>[-3,3].map(v=>hull(u+s*3.6,2.6,v,.3,5.2,.3))),hull(u,5.3,0,8.6,.4,7.4)]}))
  return kit.structure({name:'Fuel pipes',category:'structure',x,y:.23,z,yaw:0,members})
}

// ---- masts and fences ----
export function radarTower(kit,x,z){
  const w=3.4,leg=(y0,y1)=>SIDES.flatMap(a=>SIDES.map(b=>rod([a*w/2,y0,b*w/2],[a*w/2,y1,b*w/2],.26,SAFETY)))
  const brace=(y0,y1,c)=>[0,1,2,3].flatMap(i=>{
    const f=(u,y)=>{const p=vec(u*w/2,y,w/2).applyQuaternion(rot(0,i*quarter));return [p.x,p.y,p.z]}
    return [rod(f(-1,y0),f(1,y1),.12,c),rod(f(1,y0),f(-1,y1),.12,c),rod(f(-1,y1),f(1,y1),.16,c)]
  })
  const stage=(id,y0,y1,on,c)=>member(id,2.6,110,[...leg(y0,y1),...brace(y0,(y0+y1)/2,c),...brace((y0+y1)/2,y1,c)],on,{hulls:[hull(0,(y0+y1)/2,0,w,y1-y0,w)]})
  return kit.structure({name:'Radar tower',category:'structure',x,y:FLOOR,z,yaw:.3,members:[
    stage('low',0,8,[],WHITE),stage('high',8,16,['low'],WHITE),
    member('deck',2.4,100,[part(0,16.15,0,5.4,.3,5.4,STEEL,M.VENT),part(0,17,0,1.7,1.5,1.7,WHITE,M.PLAIN,ID,'drum'),
      ...SIDES.flatMap(s=>[part(s*2.65,17.2,0,.07,.07,5.3,YELLOW,M.METAL),part(0,17.2,s*2.65,5.3,.07,.07,YELLOW,M.METAL)])],['high'],{hulls:[hull(0,16.4,0,5.4,.8,5.4)]}),
    // The mirror turns for as long as it hangs on its bearing.
    member('dish',1.3,60,[part(0,18.3,0,.7,1.4,.7,STEEL,M.METAL,ID,'drum'),piece('fieldDish',WHITE,M.PLAIN,{y:19.9,z:.1,k:1.3}),rod([0,18.8,.3],[0,19.3,2.7],.16,SAFETY),
      part(0,19.4,2.8,.8,.5,.4,SAFETY,M.METAL),lamp(0,21.6,.6,.3,.3,.3,RED_LIGHT,'ball')],['deck'],{spin:.9,hulls:[hull(0,19.8,.6,6.4,2.6,1.2)]})
  ]})
}
export function windsock(kit,x,z,yaw){
  const y=6.2,sock=['sockA','sockB','sockC','sockD','sockE'].map((n,i)=>piece(n,i%2?WHITE:0xe0551f,M.PLAIN,{y,z:.35}))
  return kit.structure({name:'Windsock',category:'structure',x,y:.24,z,yaw,members:[
    member('pole',.3,50,[part(0,.2,0,1.2,.4,1.2,STONE,M.CONCRETE,ID,'drum'),rod([0,0,0],[0,y+.2,0],.16,WHITE,M.PLAIN),...[1.4,3,4.6].map(h=>part(0,h,0,.19,.8,.19,0xe0551f,M.PLAIN,ID,'rod')),
      lamp(0,y+.5,0,.24,.24,.24,RED_LIGHT,'ball')],[],{hulls:[hull(0,y/2,0,.25,y,.25)]}),
    member('sock',.05,30,[...sock,part(0,y,.35,.98,.06,.98,STEEL,M.METAL,rot(quarter),'ring')],['pole'],{hulls:[hull(0,y-.15,2.1,.7,.8,3.5)]})
  ]})
}
// Slanting steel lamellae turn the jet blast upwards.
export function blastFence(kit,x,z,yaw,n=4){
  const wide=7
  return kit.structure({name:'Blast fence',category:'structure',x,y:.24,z,yaw,members:Array.from({length:n},(_,i)=>{
    const u=(i-(n-1)/2)*wide,q=rot(-.42)
    return member('f'+i,2.2,90,[...[0,1,2,3,4,5].map(k=>part(u,.5+k*.62,-.12-k*.27,wide-.1,.5,.09,k%2?YELLOW:0xb8321f,M.METAL,q)),
      ...[-2.8,0,2.8].flatMap(s=>[rod([u+s,.05,.2],[u+s,3.95,-1.5],.2,STEEL),rod([u+s,.05,-2.4],[u+s,3.4,-1.35],.16,STEEL)])],[],
    {hulls:[hull(u,2,-.7,wide-.1,4.1,.4,q)]})
  })})
}
// The last lights of the approach stand in the water on trestles.
export function approachBar(kit,x,z,n=3){
  const top=4.1
  return kit.structure({name:'Approach lights',category:'structure',x,y:-3.7,z,yaw:0,members:[
    member('piles',3,110,SIDES.flatMap(s=>[rod([-.7,-1.6,s*2.6],[-.1,top-.3,s*1.9],.34,0x4b3a2b,M.BARK),rod([.7,-1.6,s*2.6],[.1,top-.3,s*1.9],.34,0x4b3a2b,M.BARK),
      rod([0,.9,-2.3],[0,2.9,2.1],.14,STEEL)]),[],{hulls:SIDES.map(s=>hull(0,1.2,s*2.2,.9,5.6,.7))}),
    member('deck',1.6,80,[part(0,top,0,1.5,.22,n*4+.8,GALV,M.VENT),...Array.from({length:n*2+1},(_,i)=>[rod([0,top,(i-n)*1.9],[0,top+.9,(i-n)*1.9],.09,YELLOW),
      lamp(0,top+1,(i-n)*1.9,.36,.36,.36,WHITE_LIGHT,'ball')]).flat()],['piles'],{hulls:[hull(0,top+.1,0,1.5,.4,n*4+.8)]})
  ]})
}

