import {ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {model} from './east-models.js'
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
  const onWall=(name,y,z,more)=>model(name,stone,M.CONCRETE,{at:vec(0,y,z),...more})
  const at=(parts,dz=T)=>placed(parts,vec(0,0,dz))
  members.push(member('porch',at([part(0,3.6,0,6.3,7.2,6.3,brick,M.BRICK),onWall('archDoor',0,3.15,{sx:1.12,sy:1.08}),
    part(0,6.1,3.2,1.84,.12,1.84,stone,M.CONCRETE,rot(quarter),'drum'),part(0,6.1,3.23,1.44,.14,1.44,0xffb45a,M.GLOW,rot(quarter),'drum'),onWall('roseWindow',6.1,3.27),
    part(0,7.25,0,6.8,.3,6.8,stone,M.CONCRETE),...corners(3.25,3.4,6.8,.9,0x84523f,M.BRICK)]),[],{mass:60,hp:420,hulls:[hull(0,3.7,T,7.4,7.4,7.4)]}))
  members.push(member('shaft',at([part(0,10.8,0,5.8,6.8,5.8,brick,M.BRICK),...around([onWall('lancet',10.7,2.9)]),
    part(0,14.2,0,6.4,.3,6.4,stone,M.CONCRETE),...corners(2.8,10.6,6.6,.7,0x84523f,M.BRICK)]),['porch'],{mass:42,hp:320,hulls:[hull(0,10.82,T,6.4,7.05,6.4)]}))
  members.push(member('belfry',at([...corners(2.35,16.6,4.6,1.05,brick,M.BRICK),...around([part(0,18.5,2.5,5,.9,.5,brick,M.BRICK),onWall('louvres',16.5,2.4,{sx:1.55})]),
    model('churchBell',0x9a7434,M.METAL,{at:vec(0,16.5,0)}),part(0,19.1,0,6.3,.36,6.3,stone,M.CONCRETE),
    ...[-1,1].flatMap(a=>[-1,1].map(b=>part(a*2.7,20.4,b*2.7,.95,2.4,.95,slate,M.PLAIN,ID,'cone')))]),['shaft'],
  {mass:26,hp:260,hulls:[...[-1,1].flatMap(a=>[-1,1].map(b=>hull(a*2.35,16.6,T+b*2.35,1.05,4.6,1.05))),hull(0,18.8,T,6,1,6)]}))
  members.push(member('spire',at([part(0,27.4,0,5.5,16.4,5.5,slate,M.PLAIN,ID,'cone'),part(0,24.2,0,3.75,.2,3.75,0x3f4850,M.PLAIN,ID,'drum'),
    part(0,29,0,2.2,.16,2.2,0x3f4850,M.PLAIN,ID,'drum')]),['belfry'],{mass:9,hp:150,
    hulls:[hull(0,21.4,T,4.2,4.4,4.2),hull(0,25.8,T,2.8,4.4,2.8),hull(0,31.4,T,1.2,7,1.2)]}))
  members.push(member('vane',at([model('weatherCock',gold,M.METAL,{at:vec(0,36.1,0)})]),['spire'],{mass:.2,hp:20,hulls:[hull(.2,36.02,T,1.2,2.05,.62)]}))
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
  const onWall=(name,y,z)=>model(name,stone,M.CONCRETE,{at:vec(0,y,z)})
  const face=[part(0,17.3,2.6,3.1,.1,3.1,0xffe6b8,M.GLOW,rot(quarter),'drum'),onWall('clockFace',17.3,2.58)]
  const members=[
    member('base',[part(0,3,0,5.3,6,5.3,stone,M.CONCRETE),...around([onWall('archDoor',0,2.65)]),part(0,6.1,0,5.9,.34,5.9,0xb7aa92,M.CONCRETE)],[],{mass:70,hp:460,brittle:true,hulls:[hull(0,3.13,0,5.9,6.27,5.9)]}),
    member('shaft',[part(0,8.6,0,4.7,4.8,4.7,0xd9c39a),...around([onWall('slitWindow',8.8,2.35)]),part(0,11.05,0,5.1,.24,5.1,stone,M.CONCRETE),...corners(2.3,8.6,4.8,.5,stone)],['base'],{mass:34,hp:300,brittle:true}),
    member('upper',[part(0,13.1,0,4.7,4,4.7,0xd9c39a),...around([onWall('slitWindow',13.1,2.35)]),...corners(2.3,13.1,4,.5,stone)],['shaft'],{mass:30,hp:280,brittle:true}),
    member('clock',[part(0,17.2,0,5.1,4.2,5.1,0xd9c39a),...around(face),part(0,15.1,0,5.6,.28,5.6,stone,M.CONCRETE),part(0,19.45,0,5.9,.4,5.9,stone,M.CONCRETE)],['upper'],{mass:30,hp:260,brittle:true,hulls:[hull(0,17.3,0,5.9,4.69,5.9)]}),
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
  for(let i=0;i<=n;i++)for(const s of [-1,1])members.push(member('post'+s+i,[
    model('marketPost',green,M.METAL,{at:vec(s*W,0,row(i))}),model('marketBracket',green,M.METAL,{at:vec(s*W,0,row(i)),q:s>0?ID:rot(0,Math.PI)}),
    model('lampHead',0x25443a,M.METAL,{at:vec(s*W,2.8,row(i)+.45)}),model('lampGlow',0xffc46b,M.GLOW,{at:vec(s*W,2.8,row(i)+.45)})],[],
  {mass:.7,hp:70,hulls:[hull(s*5.79,2.62,row(i)+.145,1.85,5.24,.91)]}))
  for(let i=0;i<n;i++)for(const s of [-1,1]){
    const zc=row(i+.5),mid=(s*W)/2
    members.push(member('roof'+s+i,[model('marketRoof',0x5d7a78,M.METAL,{at:vec(mid,5.35+rise/2,zc),q:rot(0,0,-s*lean)}),
      part(s*W,5.2,zc,.24,.36,B,green,M.METAL),part(s*.35,5.5+rise,zc,.5,.7,B-.1,0x6f8f95,M.GLASS),part(s*.3,5.95+rise,zc,.9,.1,B,green,M.METAL,rot(0,0,-s*.3)),
      model('marketTruss',green,M.METAL,{at:vec(0,5.24,row(i)),q:s<0?ID:rot(0,Math.PI)}),
      part(s*(W+.12),4.9,zc,.05,.5,B-.3,0xe7dcc2)],['post'+s+i,'post'+s+(i+1)],{mass:2.4,hp:90,needs:1,hulls:[hull(s*3.2,6.69,zc-.04,6.92,4.08,5.47)]}))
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
  const water=0x7fb4bd
  // Four fish round the foot of the bowl, each with its jet into the basin.
  const fish=[0,1,2,3].flatMap(k=>placed([model('spoutFish',0x5f7f70,M.METAL,{at:vec(0,.86,1.05)}),
    link(vec(0,1.1,1.78),vec(0,1.36,2.2),.05,0xd4ecf0,M.GLASS),link(vec(0,1.36,2.2),vec(0,.95,2.75),.07,0xd4ecf0,M.GLASS)],vec(),rot(0,(k+.5)*quarter)))
  return kit.structure({name:'MARKET FOUNTAIN',category:'structure',x,z,yaw:0,members:[
    member('basin',[model('fountainBasin',stone,M.CONCRETE),part(0,.8,0,6.86,.08,6.86,water,M.GLASS,ID,'barrel')],[],{mass:16,hp:200,burst:'water',hulls:[hull(0,.45,0,6.6,.9,6.6)]}),
    member('bowl',[model('fountainBowl',stone,M.CONCRETE),part(0,2.6,0,2.2,.05,2.2,water,M.GLASS,ID,'drum'),...fish],['basin'],{mass:3,hp:90,burst:'water',hulls:[hull(0,1.77,0,3.72,1.83,4.26)]}),
    member('crown',[model('fountainCrown',stone,M.CONCRETE)],['bowl'],{mass:.6,hp:40,hulls:[hull(0,3.4,0,1.1,1.5,1.1)]})]})
}
// The first lamplighter of the quarter, in bronze, with a lamp that burns.
export function lamplighter(kit,x,z,yaw){
  const bronze=0x5d6b55
  return kit.structure({name:'LAMPLIGHTER',category:'structure',x,z,yaw,members:[
    member('plinth',[model('plinth',stone,M.CONCRETE)],[],{mass:14,hp:200,hulls:[hull(0,1.36,0,2.9,2.73,2.9)]}),
    member('figure',[model('lamplighter',bronze,M.METAL,{at:vec(0,2.73,0)}),part(.88,7.2,.38,.36,.44,.36,0xffb654,M.GLOW)],['plinth'],{mass:1.6,hp:90,hulls:[hull(.26,5.38,.12,2.01,5.35,1.08)]})]})
}

// The red gate at either end of the lantern lane, across x.
export function laneGate(kit,x,z,yaw,wide=6.6){
  const red=0xa82e22,members=[-1,1].map(s=>member('post'+s,[model('gatePost',red,M.PLAIN,{at:vec(s*wide/2,0,0),q:s>0?ID:rot(0,Math.PI)})],[],{mass:1.1,hp:80,hulls:[hull(s*2.92*wide/6.6,2.6,0,1.56,5.2,.8)]}))
  members.push(member('beam',[model('gateBeam',red,M.PLAIN,{sx:wide/6.6}),model('gateRoof',0x394a44,M.PLAIN,{sx:wide/6.6}),
    ...[-1,1].map(s=>kit.sign('LANTERN LANE',0,5.33,s*.088,4,.42,0xffd37a,s>0?ID:rot(0,Math.PI))),
    ...[-1,1].flatMap(s=>[part(s*2.3,4.22,0,.66,.66,.66,0xc42410,M.GLOW,ID,'ball',PAPER),part(s*2.3,4.58,0,.28,.1,.28,0x3a1a12,M.PLAIN,ID,'drum')])],['post-1','post1'],{mass:2.2,hp:90,needs:2,hulls:[hull(0,5.37,0,wide+3,2.95,2.63)]}))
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
    // A rail from post to post, open towards the way in.
    const rail=k?[model('bandRail',0xe6dcc6,M.PLAIN,{at:vec(Math.sin(a+TAU/12)*2.94,.02,Math.cos(a+TAU/12)*2.94),q:rot(0,a+TAU/12)})]:[]
    return member('post'+k,[model('bandPost',0xe6dcc6,M.PLAIN,{at:vec(px,0,pz),q:rot(0,a)}),...rail],[],{mass:.2,hp:40,hulls:[hull(px,1.95,pz,.3,3.9,.3)]})
  })
  return kit.structure({name:'BANDSTAND',category:'structure',x,z,yaw:0,members:[...posts,
    member('roof',[model('bandRoof',0x35564a,M.METAL),
      ...posts.map((_,k)=>part(Math.sin((k+.5)*TAU/6)*3.3,3.55,Math.cos((k+.5)*TAU/6)*3.3,.24,.3,.24,0xffc877,M.GLOW,ID,'ball'))],posts.map(p=>p.id),{mass:2.4,hp:90,needs:4,hulls:[hull(0,4.78,0,8.6,2.75,8.6)]})]})
}
