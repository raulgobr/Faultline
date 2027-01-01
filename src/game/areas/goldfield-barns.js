import {vec,rot,part,link,ID,TAU,MAT as M} from '../common.js'
import {RED,TIN,STEEL,WHITE,WOOD,CONCRETE,box,turned,timber,steel,panel,cladding,pitch,sideways,post,bales} from './goldfield-parts.js'

// The buildings of a farm, each a few dozen light panels: a shell takes out what it
// hits, a harvester drives through, and the roof comes down where its walls are gone.
export const BARN={W:13,h:4.4,low:3,high:1.9,k:.62,gap:4.7,lintel:3.7}

// The great barn with its broken roof, hay in the loft and a door that two waggons
// pass. The door leaves belong to the system of the farms, which lets them swing.
export function greatBarn({name='Barn',L=24,clad=RED,tin=TIN,bay=6}={}){
  const {W,h,low,high,k,gap,lintel}=BARN,half=L/2,shoulder=W/2*k,n=Math.round(L/bay),long=L/n,members=[],side=(W-gap)/2
  const window=(x,y=2.1)=>part(x,y,.14,.95,1.05,.12,0x6f8791,M.GLASS,ID,'hillCasement')
  for(const [id,s] of [['e',1],['w',-1]])for(let i=0;i<n;i++){
    const z=-half+(i+.5)*long,parts=[panel('farmWall',long,h,clad),window(-long/4),window(long/4)]
    members.push(timber(id+i,turned(parts,s>0?1:3,s*(W/2-.08),z),1.2,[box(s*(W/2-.08),h/2,z,.26,h,long)]))
  }
  // Front with the great door, back with a small one.
  for(const s of [-1,1]){
    members.push(timber(s<0?'frontL':'frontR',turned([panel('farmWall',side,h,clad)],0,s*(gap+side)/2,half-.08),.9,[box(s*(gap+side)/2,h/2,half-.08,side,h,.26)]))
    const parts=[panel('farmWall',W/2,h,clad),window(0)]
    if(s>0)parts.push(part(-1.9,1.1,.16,1.05,2.15,.14,WHITE,M.PLAIN,ID,'hillBackDoor'))
    members.push(timber(s<0?'backL':'backR',turned(parts,2,s*W/4,.08-half),1.2,[box(s*W/4,h/2,.08-half,W/2,h,.26)]))
  }
  const over=[part(0,(lintel+h)/2,0,gap,h-lintel,.16,clad,M.WOOD),part(0,lintel+.06,.1,gap+.3,.16,.08,WHITE),part(0,h-.1,.1,gap,.2,.06,WHITE)]
  const top=[part(0,h+(low+high)/2,0,W,low+high,.16,clad,M.WOOD,ID,'farmEnd')],hulls=z=>[box(0,h+low/2,z,W*.8,low,.26),box(0,h+low+high*.35,z,W*.36,high*.7,.26)]
  members.push(timber('gableF',[...turned(top,0,0,half-.08),...turned(over,0,0,half-.08)],1.5,[...hulls(half-.08),box(0,(lintel+h)/2,half-.08,gap,h-lintel,.26)],['frontL','frontR'],{needs:2}))
  members.push(timber('gableB',turned(top,2,0,.08-half),1.4,hulls(.08-half),['backL','backR'],{needs:2}))
  // The loft on its posts, which carry the shoulders of the roof as well.
  for(const [id,z0,z1] of [['loftB',-half+.2,0],['loftF',0,half-.2]]){
    const z=(z0+z1)/2,d=z1-z0,parts=[part(0,3.5,z,W-.5,.14,d-.1,0xa08055,M.WOOD)],hull=[box(0,3.5,z,W-.5,.16,d-.1)]
    for(const x of [-shoulder,shoulder])for(const dz of [-d/3,d/3]){
      parts.push(post(x,z+dz,h+low-.1,.24))
      hull.push(box(x,1.75,z+dz,.26,3.5,.26))
      parts.push(part(0,h+low-.2,z+dz,W*k,.2,.2,WOOD,M.WOOD),part(0,3.3,z+dz,W-.5,.26,.2,WOOD,M.WOOD))
    }
    members.push(timber(id,parts,2.6,hull,[],{hp:80,burn:48}))
  }
  for(const [i,[x,z,y,w]] of [[-3.1,-half+2.8,3.57,4.8],[2.9,-half+3.4,3.57,3.6],[-2.6,-1.6,3.57,3.6],[3,half-5.2,3.57,3.6]].entries())
    members.push(timber('hay'+i,[bales(x,y,z,w,2.4,2.4)],1.6,[box(x,y+1.2,z,w,2.4,2.4)],[z<0?'loftB':'loftF'],{hp:30,joint:0,burn:42}))
  for(let i=0;i<n;i++)for(const [id,s] of [['e',1],['w',-1]]){
    const z0=-half+i*long-(i?0:.45),z1=-half+(i+1)*long+(i===n-1?.45:0),eave=.55*low/(W/2-shoulder)
    const lower=sideways(s,z0,z1,{eaveY:h-eave,eaveZ:W/2+.55,ridgeY:h+low+.02,ridgeZ:shoulder,color:tin})
    const upper=sideways(s,z0,z1,{eaveY:h+low-.06,eaveZ:shoulder+.16,ridgeY:h+low+high+.02,color:tin,cap:s>0})
    const on=[id+i,z0+z1<0?'loftB':'loftF']
    if(!i)on.push('gableB')
    if(i===n-1)on.push('gableF')
    members.push(timber('roof'+id+i,[...lower.parts,...upper.parts],1.1,[lower.hull,upper.hull],on,{needs:2,burn:20}))
  }
  for(const [i,z] of [-L/4,L/4].entries())members.push(timber('vent'+i,[part(0,h+low+high+1.55,z,1.5,3.4,1.5,tin,M.METAL,ID,'farmVent')],.25,
    [box(0,h+low+high+.75,z,1.3,1.5,1.3)],['roofe'+Math.floor((z+half)/long),'roofw'+Math.floor((z+half)/long)],{hp:26}))
  return {name,category:'structure',members,role:'barn',doors:[-1,1].map(s=>({x:s*gap/2,z:half+.06,hand:s,color:clad,on:s<0?'frontL':'frontR'}))}
}

// A roof on posts over a mountain of straw.
export function hayBarn({name='Hay barn',bays=4,W=12,h=6.6,tin=0x7a4436}={}){
  const step=6,L=bays*step,members=[],rise=1.9,at=i=>-L/2+i*step
  for(let i=0;i<=bays;i++){
    const z=at(i),parts=[post(-W/2,z,h,.3,STEEL,0,M.METAL),post(W/2,z,h,.3,STEEL,0,M.METAL),part(0,h-.1,z,W,.22,.18,STEEL,M.METAL)]
    for(const s of [-1,1])parts.push(link(vec(s*W/2,h,z),vec(0,h+rise,z),.18,STEEL,M.METAL,'box'),link(vec(s*W/4,h,z),vec(s*W/4,h+rise/2,z),.12,STEEL,M.METAL,'box'),
      link(vec(s*W/2,h-1.6,z),vec(s*(W/2-1.6),h-.1,z),.12,STEEL,M.METAL,'box'),part(s*W/2,.2,z,.7,.4,.7,CONCRETE,M.CONCRETE))
    members.push(steel('frame'+i,parts,1.3,[box(-W/2,h/2,z,.34,h,.34),box(W/2,h/2,z,.34,h,.34),box(0,h+.3,z,W,1,.2)],[],{hp:74}))
  }
  for(let i=0;i<bays;i++){
    const z0=at(i)-(i?0:.5),z1=at(i+1)+(i===bays-1?.5:0),z=at(i)+step/2
    const slopes=[1,-1].map(s=>sideways(s,z0,z1,{eaveY:h-.22,eaveZ:W/2+.75,ridgeY:h+rise+.1,color:tin,cap:s>0}))
    members.push(steel('roof'+i,slopes.flatMap(a=>a.parts),1.1,slopes.map(a=>a.hull),['frame'+i,'frame'+(i+1)],{needs:2,hp:46,joint:.5}))
    // Not every bay is full, and the last load lies in steps.
    const high=[3,3,2,1][(i+bays)%4]
    for(let y=0;y<high;y++){
      const wide=y===high-1&&i%2?7.2:10.8,n=Math.round(wide/3.6),stack=[]
      for(let k=0;k<n;k++)stack.push(bales((k-(n-1)/2)*3.6+(y%2?.12:-.1),y*2+.02,z,3.56,1.98,5.4))
      members.push(timber(`hay${i}${y}`,stack,4.2,[box(0,y*2+1,z,wide,2,5.4)],y?[`hay${i}${y-1}`]:[],{hp:60,joint:0,burn:58}))
    }
  }
  return {name,category:'structure',members,role:'hay'}
}

// Three walls of sheet steel and an open front between posts, for the machines.
export function machineShed({name='Machine shed',bays=4,D=10,step=6,front=5.2,rear=3.7,color=0x5f7a6a,tin=TIN}={}){
  const L=bays*step,members=[],at=i=>-L/2+(i+.5)*step,lean=(front-rear)/D
  for(let i=0;i<bays;i++)members.push(steel('rear'+i,turned([...cladding(step,rear,color),part(0,rear-.12,-.1,step,.2,.14,STEEL,M.METAL),part(0,1.2,-.1,step,.14,.1,STEEL,M.METAL)],2,at(i),-D/2),.8,[box(at(i),rear/2,-D/2,step,rear,.2)],[],{hp:52}))
  for(const s of [-1,1]){
    // The end follows the slope of the roof in four steps that the roof hides.
    const parts=[]
    for(let k=0;k<4;k++){const d=D/4,z=-D/2+(k+.5)*d,high=rear+(k+.5)*d*lean;parts.push(...turned(cladding(d,high,color),s>0?1:3,s*L/2,z))}
    members.push(steel(s<0?'endL':'endR',parts,1.1,[box(s*L/2,(front+rear)/4,0,.2,(front+rear)/2,D)],[],{hp:56}))
  }
  for(let i=0;i<=bays;i++){
    const x=-L/2+i*step,parts=[post(x,D/2-.2,front,.26,STEEL,0,M.METAL),part(x,.15,D/2-.2,.7,.3,.7,CONCRETE,M.CONCRETE),link(vec(x,front-.15,D/2-.2),vec(x,rear-.15,-D/2),.2,STEEL,M.METAL,'box')]
    members.push(steel('post'+i,parts,.6,[box(x,front/2,D/2-.2,.3,front,.3)],[],{hp:48}))
  }
  for(let i=0;i<bays;i++){
    // The sheet falls to the back: its eave lies there.
    const {parts,hull}=pitch({x0:-step/2,x1:step/2,eaveY:rear-.12-.5*lean,eaveZ:D/2+.5,ridgeY:front+.02+.7*lean,ridgeZ:-D/2-.7,color:tin})
    const flip=rot(0,TAU/2),move=a=>({...a,p:a.p.clone().applyQuaternion(flip).add(vec(at(i))),q:flip.clone().multiply(a.q)})
    members.push(steel('roof'+i,parts.map(move),.7,[move(hull)],['rear'+i,'post'+i,'post'+(i+1)],{needs:2,hp:40,joint:.4}))
  }
  return {name,category:'structure',members,role:'shed'}
}

// A light hall for eighty cows: portals, low walls, open sides under wide eaves, and
// a slot along the ridge where the warm air leaves.
export function cowShed({name='Dairy barn',bays=8,step=7.2,W=24,h=4.6,rise=3.5,tin=0x7d8a86}={}){
  const L=bays*step,members=[],at=i=>-L/2+i*step,slit=1.1
  for(let i=0;i<=bays;i++){
    const x=at(i),parts=[],hulls=[]
    for(const s of [-1,1]){
      parts.push(post(x,s*W/2,h,.3,STEEL,0,M.METAL),link(vec(x,h,s*W/2),vec(x,h+rise,0),.26,STEEL,M.METAL,'box'),link(vec(x,h-1.3,s*W/2),vec(x,h+.5,s*(W/2-1.8)),.16,STEEL,M.METAL,'box'),
        post(x,s*W/5,h+rise*.6-.1,.2,STEEL,0,M.METAL),part(x,.25,s*W/2,.6,.5,.6,CONCRETE,M.CONCRETE))
      hulls.push(box(x,h/2,s*W/2,.34,h,.34),box(x,2.4,s*W/5,.24,4.8,.24))
    }
    members.push(steel('frame'+i,parts,2.1,hulls,[],{hp:80}))
  }
  for(let i=0;i<bays;i++){
    const x0=at(i)-(i?0:.8),x1=at(i+1)+(i===bays-1?.8:0),mid=at(i)+step/2
    for(const s of [-1,1]){
      const {parts,hull}=pitch({x0:s>0?x0:-x1,x1:s>0?x1:-x0,eaveY:h-.28,eaveZ:W/2+1,ridgeY:h+rise-.02,ridgeZ:slit/2,color:tin}),k=s>0?0:2
      const sheet=turned(parts,k),turn={p:hull.p.clone().applyAxisAngle(vec(0,1),k*TAU/4),s:hull.s,q:rot(0,k*TAU/4).multiply(hull.q)}
      // Every second sheet lets daylight through.
      if(i%2)for(const a of sheet)a.color=0x9db0ac
      if(s>0)sheet.push(part(mid,h+rise+.55,0,x1-x0,.07,2.1,tin,M.METAL),...[-1,1].flatMap(t=>[-1,1].map(e=>part(mid+t*step*.3,h+rise+.25,e*.7,.08,.6,.08,STEEL,M.METAL))))
      members.push(steel(`roof${s>0?'F':'B'}${i}`,sheet,.95,[turn],['frame'+i,'frame'+(i+1)],{needs:2,hp:44,joint:.4}))
    }
  }
  // Gables of light sheet over a gate that a feed waggon passes.
  for(const s of [-1,1]){
    const parts=turned([...cladding(W,.6,tin,h-.7),part(0,h+rise/2-.12,.03,W,rise,.08,tin,M.METAL,ID,'gable')],s>0?1:3,s*(L/2+.12),0)
    members.push(steel(s<0?'gableL':'gableR',parts,.8,[box(s*(L/2+.12),h+.9,0,.2,2.8,W*.7)],['frame'+(s<0?0:bays)],{hp:40}))
  }
  // Low walls with two rails, two rows of stalls on each side of the feed alley, and the
  // fodder in it.
  for(const s of [-1,1])for(let i=0;i<bays/2;i++){
    const x=at(i*2)+step,z=s*W/2
    members.push(steel(`low${s>0?'F':'B'}${i}`,[part(x,.55,z,step*2-.3,1.1,.18,CONCRETE,M.CONCRETE),...[1.5,2.0].map(y=>part(x,y,z,step*2,.07,.07,0xa6acad,M.METAL)),
      // A roller of cloth closes the side when it storms.
      part(x,h-.45,s*(W/2+.12),.34,step*2-.2,.34,0x5f8a6e,M.PLAIN,rot(0,0,TAU/4),'drum')],3.2,[box(x,.55,z,step*2-.3,1.1,.24)],[],{hp:60}))
    members.push(steel(`stalls${s>0?'F':'B'}${i}`,[part(x,.68,s*(W/2-3.4),step*2-1,1.36,4.4,0xa6acad,M.METAL,ID,'farmStalls')],1.4,[box(x,.55,s*(W/2-3.4),step*2-1,1.1,.4)],[],{hp:44}))
  }
  const feed=[part(0,.28,0,L-2,.5,1.2,0x7d8a3c,M.GRASS)]
  for(const s of [-1,1])feed.push(part(0,1.05,s*1.6,L-1,.07,.07,0xa6acad,M.METAL),part(0,.55,s*1.6,L-1,.07,.07,0xa6acad,M.METAL),part(0,.2,s*1.6,L-1,.4,.16,CONCRETE,M.CONCRETE))
  members.push(timber('feed',feed,3,[box(0,.4,0,L-2,.8,3.2)],[],{hp:120,joint:0,burn:60}))
  return {name,category:'structure',members,role:'dairy'}
}

// A low house of white sheet with a flat pitched roof: the milking parlour, the shop.
export function lightHouse({name,W=12,D=8,h=3.2,rise=1.3,wall=0xdfe2de,tin=0x7d3f35,front=[],sign=null,porch=0}={}){
  const members=[],cut=W/2,T=.1
  const face=(id,x,w,k,z,extra=[])=>members.push(steel(id,turned([...cladding(w,h,wall),...extra],k,x,z),.6,[box(x,h/2,z,w,h,.2)],[],{hp:42,brittle:true}))
  face('frontL',-cut/2,cut,0,D/2-T,front.filter(a=>a.p.x<0).map(a=>({...a,p:a.p.clone().setX(a.p.x+cut/2)})))
  face('frontR',cut/2,cut,0,D/2-T,front.filter(a=>a.p.x>=0).map(a=>({...a,p:a.p.clone().setX(a.p.x-cut/2)})))
  face('back',0,W,2,T-D/2,[part(-W/4,1.6,.16,1.05,1.2,.12,0x6f8791,M.GLASS,ID,'hillCasement')])
  for(const s of [-1,1]){
    const parts=turned([...cladding(D,h,wall),part(0,h+rise/2-.06,.03,D,rise,.08,wall,M.METAL,ID,'gable'),part(0,1.7,.16,1.05,1.2,.12,0x6f8791,M.GLASS,ID,'hillCasement')],s>0?1:3,s*(W/2-T),0)
    members.push(steel(s<0?'left':'right',parts,.7,[box(s*(W/2-T),h/2+.3,0,.2,h+.6,D)],[],{hp:44,brittle:true}))
  }
  for(const s of [-1,1]){
    const sheet=pitch({x0:-W/2-.4,x1:W/2+.4,eaveY:h-.16-(s>0?porch*.14:0),eaveZ:D/2+.5+(s>0?porch:0),ridgeY:h+rise,color:tin,cap:s>0}),k=s>0?0:2
    const hull={p:sheet.hull.p.clone().applyAxisAngle(vec(0,1),k*TAU/4),s:sheet.hull.s,q:rot(0,k*TAU/4).multiply(sheet.hull.q)}
    const parts=turned(sheet.parts,k)
    if(s>0&&sign)parts.push(...sign)
    members.push(steel(s>0?'roofF':'roofB',parts,.9,[hull],s>0?['frontL','frontR','left','right']:['back','left','right'],{needs:2,hp:46}))
  }
  if(porch)for(const x of [-W/2+.3,0,W/2-.3])members.push(steel('pillar'+x.toFixed(0),[post(x,D/2+porch+.2,h-.35,.16,WHITE,0,M.PLAIN)],.1,[box(x,(h-.35)/2,D/2+porch+.2,.2,h-.35,.2)],[],{hp:24}))
  return {name,category:'structure',members,role:'house'}
}
