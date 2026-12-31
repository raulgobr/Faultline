import {ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {SLATE} from './oldtown-roofs.js'
import {PAPER} from './oldtown-houses.js'

// What stands out over the roofs. Each landmark is a structure of members, see
// steelwork.js: `on` names what carries a member, and it falls with it. Parts
// start at the street, so the paving hides their feet.
const iron=0x2b3236,stone=0xc9bda6,dark=0x1c2328,gold=0xd2a13c,brick=0x97614b,slate=0x4b5660,quarter=TAU/4
const member=(id,parts,on=[],more={})=>({id,parts,on,mass:4,hp:120,...more})
const hull=(x,y,z,w,h,d)=>({p:vec(x,y,z),s:vec(w,h,d),q:ID})
// The same part on all four sides, turned about the middle.
const around=parts=>[0,1,2,3].flatMap(k=>placed(parts,vec(),rot(0,k*quarter)))
const corners=(x,y,h,w,color,mat=M.CONCRETE)=>[-1,1].flatMap(a=>[-1,1].map(b=>part(a*x,y,b*x,w,h,w,color,mat)))

// ---- church ----
// The front with its tower looks along +z, the nave runs back to -z.
export function church(kit,x,z,yaw){
  const T=11.2,members=[],W=5.6,D=6.6
  const lancet=(y,h,w=1.1)=>[part(0,y,3.16,w+.5,h+.5,.12,stone,M.CONCRETE),part(0,y,3.23,w,h,.06,0x2b3f55,M.GLASS),
    part(0,y+h*.5,3.2,w*.98,w*.98,.1,stone,M.CONCRETE,rot(0,0,TAU/8))]
  const at=(parts,dz=T)=>placed(parts,vec(0,0,dz))
  members.push(member('porch',at([part(0,3.6,0,6.3,7.2,6.3,brick,M.BRICK),part(0,1.5,3.2,3.2,3,.3,stone,M.CONCRETE),
    part(0,3,3.2,2.26,2.26,.3,stone,M.CONCRETE,rot(0,0,TAU/8)),part(0,1.45,3.38,2.1,2.7,.1,0x4a2c1c,M.WOOD),part(0,2.8,3.38,1.48,1.48,.1,0x4a2c1c,M.WOOD,rot(0,0,TAU/8)),
    part(0,1.85,3.45,.08,3.6,.04,dark),part(0,6.1,3.2,1.84,.12,1.84,stone,M.CONCRETE,rot(quarter),'drum'),part(0,6.1,3.23,1.44,.14,1.44,0xffb45a,M.GLOW,rot(quarter),'drum'),
    ...[0,1,2].map(k=>part(0,6.1,3.31,.09,1.5,.05,stone,M.CONCRETE,rot(0,0,k*TAU/6))),
    part(0,7.25,0,6.8,.3,6.8,stone,M.CONCRETE),...corners(3.25,3.4,6.8,.9,0x84523f,M.BRICK)]),[],{mass:60,hp:420}))
  members.push(member('shaft',at([part(0,10.8,0,5.8,6.8,5.8,brick,M.BRICK),...around(lancet(10.9,3.4)).map(a=>({...a,p:a.p.clone().multiply(vec(.93,1,.93))})),
    part(0,14.2,0,6.4,.3,6.4,stone,M.CONCRETE),...corners(2.8,10.6,6.6,.7,0x84523f,M.BRICK)]),['porch'],{mass:42,hp:320}))
  const louvres=[0,1,2,3,4].map(i=>part(0,15.6+i*.62,2.45,2.3,.09,.5,dark,M.PLAIN,rot(.5)))
  members.push(member('belfry',at([...corners(2.35,16.6,4.6,1.05,brick,M.BRICK),...around([part(0,18.5,2.5,5,.9,.5,brick,M.BRICK),...louvres]),
    part(0,16.7,0,1.7,1.9,1.7,0x9a7434,M.METAL,ID,'cone'),part(0,19.1,0,6.3,.36,6.3,stone,M.CONCRETE),
    ...[-1,1].flatMap(a=>[-1,1].map(b=>part(a*2.7,20.4,b*2.7,.95,2.4,.95,slate,M.PLAIN,ID,'cone')))]),['shaft'],
  {mass:26,hp:260,hulls:[...[-1,1].flatMap(a=>[-1,1].map(b=>hull(a*2.35,16.6,T+b*2.35,1.05,4.6,1.05))),hull(0,18.8,T,6,1,6)]}))
  members.push(member('spire',at([part(0,27.4,0,5.5,16.4,5.5,slate,M.PLAIN,ID,'cone'),part(0,24.2,0,3.75,.2,3.75,0x3f4850,M.PLAIN,ID,'drum'),
    part(0,29,0,2.2,.16,2.2,0x3f4850,M.PLAIN,ID,'drum')]),['belfry'],{mass:9,hp:150,
    hulls:[hull(0,21.4,T,4.2,4.4,4.2),hull(0,25.8,T,2.8,4.4,2.8),hull(0,31.4,T,1.2,7,1.2)]}))
  members.push(member('vane',at([part(0,36,0,.1,2,.1,iron,M.METAL,ID,'rod'),part(0,35.6,0,.62,.62,.62,gold,M.METAL,ID,'ball'),
    part(.2,36.8,0,1.2,.5,.05,gold,M.METAL)]),['spire'],{mass:.2,hp:20}))
  const high=8.4,rise=5.2,lean=Math.atan2(rise,W),slope=Math.hypot(rise,W)+.35
  for(let i=0;i<3;i++){
    const zc=D*(1-i)+1.4
    for(const s of [-1,1]){
      const panes=[0xb23a2c,0xd3a03a,0x2f6d8f,0x4c7a3f]
      members.push(member('wall'+s+i,[part(s*W,high/2,zc,.7,high,D,brick,M.BRICK),part(s*(W+.45),2.9,zc+D/2-.4,1,5.8,.8,0x84523f,M.BRICK),
        part(s*(W+.38),4.4,zc-.2,.08,4.6,1.9,stone,M.CONCRETE),
        ...panes.map((c,k)=>part(s*(W+.44),2.75+k*1.1,zc-.2,.05,1.02,1.4,c,M.GLOW)),
        part(s*(W+.1),high+.1,zc,1,.26,D,stone,M.CONCRETE)],[],{mass:22,hp:240}))
      members.push(member('roof'+s+i,[part(s*W/2,high+rise/2+.1,zc,slope,.26,D+.04,slate,M.ROOF,rot(0,0,-s*lean),'box',SLATE),
        part(s*.12,high+rise+.2,zc,.36,.2,D,0x3f4850)],['wall'+s+i],{mass:7,hp:110}))
    }
  }
  const back=1.4-D*1.5
  members.push(member('apse',[part(0,high/2,back,2*W+.7,high,.7,brick,M.BRICK),part(0,5,back-.42,3.4,.12,3.4,stone,M.CONCRETE,rot(quarter),'drum'),
    part(0,5,back-.46,2.9,.14,2.9,0x6f9ab8,M.GLOW,rot(quarter),'drum'),
    ...[0,1,2,3].map(k=>part(0,high+(k+.5)*rise/4,back,2*W*(1-(k+.5)/4),rise/4+.01,.6,brick,M.BRICK))],[],{mass:34,hp:260}))
  return kit.structure({name:'LANTERN CHURCH',category:'structure',x,z,yaw,members})
}

// ---- the lantern tower: a clock below, the lamp of the quarter on top ----
export function lanternTower(kit,x,z,yaw=0){
  const face=[part(0,17.3,2.62,3.5,.14,3.5,0x3b4146,M.METAL,rot(quarter),'drum'),part(0,17.3,2.68,3.1,.14,3.1,0xffe6b8,M.GLOW,rot(quarter),'drum'),
    ...[0,1,2,3].map(k=>part(Math.sin(k*quarter)*1.28,17.3+Math.cos(k*quarter)*1.28,2.77,.14,.3,.03,dark,M.PLAIN,rot(0,0,-k*quarter))),
    part(.3,17.62,2.78,.12,.92,.03,dark,M.PLAIN,rot(0,0,-.75)),part(-.12,17.95,2.78,.09,1.35,.03,dark,M.PLAIN,rot(0,0,.1)),
    part(0,17.3,2.79,.22,.05,.22,dark,M.PLAIN,rot(quarter),'drum')]
  const arch=[part(0,2.1,2.66,2.9,4.2,.12,stone,M.CONCRETE),part(0,1.95,2.72,2.1,3.7,.1,0x33231a,M.WOOD),part(0,3.85,2.72,1.5,1.5,.1,0x33231a,M.WOOD,rot(0,0,TAU/8))]
  const slit=y=>[part(0,y,2.42,.8,2.2,.12,stone,M.CONCRETE),part(0,y,2.5,.44,1.8,.06,0x24343d,M.GLASS)]
  const members=[
    member('base',[part(0,3,0,5.3,6,5.3,stone,M.CONCRETE),...around(arch),part(0,6.1,0,5.9,.34,5.9,0xb7aa92,M.CONCRETE)],[],{mass:70,hp:460,brittle:true}),
    member('shaft',[part(0,8.6,0,4.7,4.8,4.7,0xd9c39a),...around(slit(8.8)),part(0,11.05,0,5.1,.24,5.1,stone,M.CONCRETE),...corners(2.3,8.6,4.8,.5,stone)],['base'],{mass:34,hp:300,brittle:true}),
    member('upper',[part(0,13.1,0,4.7,4,4.7,0xd9c39a),...around(slit(13.1)),...corners(2.3,13.1,4,.5,stone)],['shaft'],{mass:30,hp:280,brittle:true}),
    member('clock',[part(0,17.2,0,5.1,4.2,5.1,0xd9c39a),...around(face),part(0,15.1,0,5.6,.28,5.6,stone,M.CONCRETE),part(0,19.45,0,5.9,.4,5.9,stone,M.CONCRETE)],['upper'],{mass:30,hp:260,brittle:true}),
    member('lantern',[...corners(1.55,21.6,4,.34,0x35564a,M.METAL),part(0,21.6,0,2.5,3.3,2.5,0xffb654,M.GLOW),part(0,19.95,0,4.4,.5,4.4,0x35564a,M.METAL),
      ...around([part(0,21.6,1.3,.12,3.4,.1,0x35564a,M.METAL),part(0,21.6,1.3,2.6,.1,.1,0x35564a,M.METAL),part(0,20.55,2.1,4.3,.08,.08,iron,M.METAL)])],['clock'],{mass:6,hp:140}),
    member('cap',[part(0,24.7,0,5,2.4,5,0x35564a,M.METAL,ID,'cone'),part(0,23.55,0,4.5,.26,4.5,0x2c463d,M.METAL),part(0,26.3,0,.5,.5,.5,gold,M.METAL,ID,'ball'),
      part(0,27,0,.08,1.6,.08,gold,M.METAL,ID,'rod')],['lantern'],{mass:3,hp:90})
  ]
  return kit.structure({name:'LANTERN TOWER',category:'structure',x,z,yaw,members})
}

// ---- covered market: iron columns, a roof of glass and sheet in bays ----
export function marketHall(kit,x,z,yaw=0){
  const members=[],green=0x2f5548,W=6.4,B=5.4,n=4,rise=2.6,lean=Math.atan2(rise,W),slope=Math.hypot(rise,W)+.5
  const row=i=>(i-n/2)*B
  for(let i=0;i<=n;i++)for(const s of [-1,1])members.push(member('post'+s+i,[part(s*W,2.5,row(i),.34,5,.34,green,M.METAL,ID,'drum'),
    part(s*W,.4,row(i),.6,.8,.6,0x25443a,M.METAL,ID,'drum'),part(s*W,4.95,row(i),.62,.3,.62,0x25443a,M.METAL),
    link(vec(s*W,3.7,row(i)),vec(s*(W-1.5),5.2,row(i)),.1,green,M.METAL),part(s*W,3.1,row(i)+.45,.3,.42,.3,0xffc46b,M.GLOW)],[],{mass:.7,hp:70}))
  for(let i=0;i<n;i++)for(const s of [-1,1]){
    const zc=row(i+.5),mid=(s*W)/2
    members.push(member('roof'+s+i,[part(mid,5.35+rise/2,zc,slope,.14,B-.04,0x5d7a78,M.METAL,rot(0,0,-s*lean)),
      part(s*W,5.2,zc,.24,.36,B,green,M.METAL),part(s*.35,5.5+rise,zc,.5,.7,B-.1,0x6f8f95,M.GLASS),part(s*.3,5.95+rise,zc,.9,.1,B,green,M.METAL,rot(0,0,-s*.3)),
      part(mid,5.3+rise/2,row(i),slope-.3,.24,.14,green,M.METAL,rot(0,0,-s*lean)),part(s*W/2,5.15,row(i),W,.14,.14,green,M.METAL),
      part(s*(W+.12),4.9,zc,.05,.5,B-.3,0xe7dcc2)],['post'+s+i,'post'+s+(i+1)],{mass:2.4,hp:90,needs:1}))
  }
  for(const s of [-1,1])members.push(member('front'+s,[part(0,5.75,s*(B*n/2+.12),9.4,.95,.16,green,M.METAL),
    kit.sign('OLD MARKET',0,5.76,s*(B*n/2+.215),5.4,.66,0xf3e1b4,s>0?ID:rot(0,Math.PI)),part(0,6.85,s*(B*n/2+.1),5,1.2,.12,0x6f8f95,M.GLASS)],
  ['roof-1'+(s>0?n-1:0),'roof1'+(s>0?n-1:0)],{mass:.8,hp:50}))
  return kit.structure({name:'OLD MARKET HALL',category:'structure',x,z,yaw,members})
}

export function chimney(kit,x,z){
  const members=[],n=6
  for(let i=0;i<n;i++){
    const d=3.5-i*.26,y=(i+.5)*5.6
    members.push(member('ring'+i,[part(0,y,0,d,5.62,d,i%2?0x8c5643:0x97614b,M.BRICK,ID,'barrel'),part(0,y+2.72,0,d+.16,.26,d+.16,iron,M.METAL,ID,'barrel'),
      ...(i?[]:[part(0,1.2,0,4.6,2.4,4.6,0x84523f,M.BRICK)]),
      ...(i===n-1?[part(0,y+3,0,d+.7,.7,d+.7,stone,M.CONCRETE,ID,'barrel'),part(0,y+3.36,0,d-.5,.04,d-.5,0x0d0d0d,M.PLAIN,ID,'drum')]:[]),
      ...(i===4?[0,1,2,3].map(k=>part(Math.sin(k*quarter)*(d/2+.1),y+1,Math.cos(k*quarter)*(d/2+.1),.3,.3,.3,0xff2a18,M.GLOW,ID,'ball')):[])],
    i?['ring'+(i-1)]:[],{mass:24-i*2.6,hp:300-i*30,burst:'dust',hulls:[hull(0,y,0,d*.88,5.6,d*.88)]}))
  }
  return kit.structure({name:'BREWERY CHIMNEY',category:'structure',x,z,yaw:0,members})
}

export function fountain(kit,x,z){
  const water=0x7fb4bd,ring=(y,d,h,c=stone,m=M.CONCRETE)=>part(0,y,0,d,h,d,c,m,ID,'barrel')
  const jets=[0,1,2,3,4,5].map(k=>{
    const a=k*TAU/6,s=vec(Math.sin(a),0,Math.cos(a))
    return link(s.clone().multiplyScalar(1.05).setY(2.5),s.clone().multiplyScalar(2.1).setY(.95),.07,0xd4ecf0,M.GLASS)
  })
  return kit.structure({name:'MARKET FOUNTAIN',category:'structure',x,z,yaw:0,members:[
    member('basin',[ring(.48,7.4,.76),ring(.88,7.8,.16,0xb7aa92),part(0,.93,0,6.7,.08,6.7,water,M.GLASS,ID,'barrel')],[],{mass:16,hp:200,burst:'water',hulls:[hull(0,.45,0,6.6,.9,6.6)]}),
    member('bowl',[part(0,1.7,0,.9,1.7,.9,stone,M.CONCRETE,ID,'drum'),ring(2.5,2.5,.3),part(0,2.66,0,2.2,.05,2.2,water,M.GLASS,ID,'drum'),...jets],['basin'],{mass:3,hp:90,burst:'water'}),
    member('crown',[part(0,3.1,0,.36,.9,.36,stone,M.CONCRETE,ID,'drum'),ring(3.55,1.1,.2),part(0,3.9,0,.5,.5,.5,0x5f7f70,M.METAL,ID,'ball')],['bowl'],{mass:.6,hp:40})]})
}
// The first lamplighter of the quarter, in bronze, with a lamp that burns.
export function lamplighter(kit,x,z,yaw){
  const bronze=0x5d6b55,b=(px,py,pz,w,h,d,shape='box',q=ID)=>part(px,py,pz,w,h,d,bronze,M.METAL,q,shape)
  return kit.structure({name:'LAMPLIGHTER',category:'structure',x,z,yaw,members:[
    member('plinth',[part(0,.5,0,2.9,1,2.9,stone,M.CONCRETE),part(0,1.7,0,2,1.6,2,0xb7aa92,M.CONCRETE),part(0,2.6,0,2.3,.26,2.3,stone,M.CONCRETE),
      part(0,1.75,1.02,1.4,.8,.04,0x6b5a35,M.METAL)],[],{mass:14,hp:200}),
    member('figure',[b(-.24,3.25,0,.3,1.1,.34),b(.24,3.25,.12,.3,1.1,.34),b(0,4.25,0,.98,1.5,.6,'trim'),b(0,3.75,-.06,1.12,1,.72,'drum'),b(0,5.25,.02,.42,.5,.44,'ball'),
      b(0,5.56,.02,.72,.07,.72,'drum'),b(0,5.8,.02,.44,.5,.44,'drum'),link(vec(.45,4.75,0),vec(.95,5.35,.35),.2,bronze,M.METAL),
      link(vec(-.45,4.7,0),vec(-.62,4,.25),.2,bronze,M.METAL),link(vec(.95,3.1,.35),vec(.95,7.3,.35),.08,bronze,M.METAL),
      part(.95,7.5,.35,.42,.56,.42,0xffb654,M.GLOW),part(.95,7.9,.35,.62,.3,.62,bronze,M.METAL,ID,'cone')],['plinth'],{mass:1.6,hp:90})]})
}

// The red gate at either end of the lantern lane, across x.
export function laneGate(kit,x,z,yaw,wide=6.6){
  const red=0xa82e22,members=[-1,1].map(s=>member('post'+s,[part(s*wide/2,2.6,0,.46,5.2,.46,red,M.PLAIN,ID,'drum'),part(s*wide/2,.45,0,.8,.9,.8,stone,M.CONCRETE),
    link(vec(s*wide/2,3.4,0),vec(s*(wide/2-1.1),4.6,0),.16,red)],[],{mass:1.1,hp:80}))
  const tiles=[]
  for(const s of [-1,1])tiles.push(part(0,6.4,s*.62,wide+2.4,.16,1.5,0x394a44,M.ROOF,rot(s*.5),'box',SLATE),part(s*(wide/2+1.25),6.22,0,.5,.12,2.4,0x394a44,M.PLAIN,rot(0,0,s*.45)))
  members.push(member('beam',[part(0,4.9,0,wide+1.6,.4,.42,red),part(0,5.75,0,wide+1,.3,.42,red),part(0,5.33,.06,4.6,.62,.2,0x2a1712),part(0,6.75,0,wide+2.4,.18,.3,0x2e3d38),
    ...[-1,1].map(s=>kit.sign('LANTERN LANE',0,5.33,.06+s*.115,4,.42,0xffd37a,s>0?ID:rot(0,Math.PI))),...tiles,
    ...[-1,1].flatMap(s=>[part(s*2.3,4.22,0,.66,.66,.66,0xc42410,M.GLOW,ID,'ball',PAPER),part(s*2.3,4.58,0,.28,.1,.28,0x3a1a12,M.PLAIN,ID,'drum')])],['post-1','post1'],{mass:2.2,hp:90,needs:2}))
  return kit.structure({name:'LANTERN GATE',category:'structure',x,z,yaw,members})
}

// Two copper kettles of the brewery in its yard.
export function kettles(kit,x,z){
  const copper=0xb8693c,ring=(y,d,h,c=copper,shape='barrel')=>part(0,y,0,d,h,d,c,M.METAL,ID,shape)
  const members=[-1,1].flatMap(s=>{
    const at=parts=>placed(parts,vec(s*2.7,0,0))
    return [member('legs'+s,at([...corners(1.2,.8,1.6,.24,iron,M.METAL),part(0,1.55,0,3,.16,3,iron,M.METAL)]),[],{mass:1,hp:90}),
      member('kettle'+s,at([ring(3.3,3.3,3.4),ring(4.95,3.36,.12,0x8d4f2d),ring(2.2,3.36,.12,0x8d4f2d),part(0,5.5,0,3.2,1.2,3.2,copper,M.METAL,ID,'cone'),
        ring(6.5,.7,1.2,copper,'drum'),link(vec(0,6.9,0),vec(1.7,6.3,0),.36,copper,M.METAL)]),['legs'+s],{mass:8,hp:120,burst:'steam'})]
  })
  return kit.structure({name:'COPPER KETTLES',category:'structure',x,z,yaw:0,members})
}

export function bandstand(kit,x,z){
  const posts=[0,1,2,3,4,5].map(k=>{
    const a=k*TAU/6,px=Math.sin(a)*3.4,pz=Math.cos(a)*3.4
    return member('post'+k,[part(px,1.95,pz,.18,3.9,.18,0xe6dcc6,M.PLAIN,ID,'drum'),part(px,.95,pz,.3,.3,.3,0xe6dcc6)],[],{mass:.2,hp:40})
  })
  return kit.structure({name:'BANDSTAND',category:'structure',x,z,yaw:0,members:[...posts,
    member('roof',[part(0,4.75,0,8.6,1.9,8.6,0x35564a,M.METAL,ID,'cone'),part(0,3.86,0,7.6,.24,7.6,0xe6dcc6,M.PLAIN,ID,'barrel'),part(0,5.9,0,.5,.5,.5,gold,M.METAL,ID,'ball'),
      ...posts.map((_,k)=>part(Math.sin((k+.5)*TAU/6)*3.3,3.55,Math.cos((k+.5)*TAU/6)*3.3,.24,.3,.24,0xffc877,M.GLOW,ID,'ball'))],posts.map(p=>p.id),{mass:2.4,hp:90,needs:4})]})
}
