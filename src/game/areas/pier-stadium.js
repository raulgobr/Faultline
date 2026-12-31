import {vec,part,placed,rot,link,ID,TAU,MAT as M} from '../common.js'
import {STAND,flare,piece} from './pier-shapes.js'
import {CORAL,SUN,TEAL,CREAM,SKY,WHITE,STEEL,BULB,cosmetic,whole,hull,arch,bench,bin,flagpole,hut,parkCars} from './pier-kit.js'

// "Breaker Bowl", the stadium: an oval of twenty-seven stands around a pitch.
// Every stand is a deck of steps on two concrete frames that it shares with its
// neighbours, so that one broken frame brings down the stands on both sides.
export const BOWL={x:694,z:420,hx:61.5,hz:46.5}
const {radius:R,depth:D,bay:BAY,turn:TURN}=STAND
const CONCRETE=0xb9b3a6,CLAY=0xb0674a,TURF=[0x5f8a45,0x55803d]
const SEATS=[[CORAL,CREAM],[TEAL,CREAM],[SUN,CREAM],[SKY,CREAM]]
const BACK=9.3                    // metres to the last row
const GROUND=.25

// The stands one after the other, clockwise from the north-west: where the
// middle of the first row is, which way it faces, and whether it is a corner.
function ring(){
  const list=[],quarter=Math.PI/2
  for(let side=0;side<4;side++){
    const yaw=-side*quarter,n=side%2?3:5,half=side%2?BOWL.hx:BOWL.hz
    const s=Math.sin(yaw),c=Math.cos(yaw)
    for(let i=0;i<n;i++){const t=(i-(n-1)/2)*BAY;list.push({side,n,i,yaw,x:c*t-s*half,z:-s*t-c*half})}
    // The bend from this side to the next one.
    const long=side%2?BOWL.hz:BOWL.hx,ax=c*(long-R)-s*(half-R),az=-s*(long-R)-c*(half-R)
    for(let i=0;i<3;i++){
      const y=yaw-(i+.5)*TURN
      list.push({side,corner:true,i,yaw:y,x:ax-Math.sin(y)*R,z:az-Math.cos(y)*R})
    }
  }
  return list
}
// The end of a stand at a distance behind its first row. `s` is -1 or 1.
const edge=(o,s,back,y)=>vec(s*(o.corner?flare(-back):BAY/2),y,-back).applyQuaternion(rot(0,o.yaw)).add(vec(o.x,0,o.z))

const boxed=(a,b,w,h,color,mat=M.CONCRETE)=>{
  const long=a.distanceTo(b),yaw=Math.atan2(-(b.x-a.x),-(b.z-a.z)),pitch=Math.asin((b.y-a.y)/long),m=a.clone().add(b).multiplyScalar(.5)
  return whole(part(m.x,m.y,m.z,w,h,long,color,mat,rot(pitch,yaw)))
}
function frame(o,s){
  const at=(back,y)=>edge(o,s,back,y),post=(back,h,w)=>{const p=at(back,h*.5);return part(p.x,p.y,p.z,w,h,w,CONCRETE,M.CONCRETE,rot(0,o.yaw))}
  const parts=[boxed(at(.5,.62),at(12.9,8.95),.5,.85,CONCRETE),post(12.6,8.9,.75),post(6.6,4.4,.6),post(1.1,1.1,.6),boxed(at(1,.32),at(12.7,.32),.55,.5,CONCRETE)]
  // Without a joint: its stub would hold both decks together over the gap.
  return {parts,mass:9,joint:0,hulls:parts.map(a=>({p:a.p,s:a.s,q:a.q}))}
}
function deck(kit,o,colors){
  const q=rot(0,o.yaw),at=vec(o.x,0,o.z),corner=o.corner,f=corner?'Corner':'',local=[]
  const parts=[piece(corner?'terraceCorner':'terrace',CONCRETE,M.CONCRETE,{at,q}),
    piece('seats'+f+'A',colors[0],M.PLAIN,{at,q}),piece('seats'+f+'B',colors[1],M.PLAIN,{at,q})]
  const front=corner?flare(0):BAY/2,back=corner?flare(-13):BAY/2
  local.push(part(0,.85,-.35,front*2-.06,1.2,.14,WHITE,M.PLAIN),part(0,1.62,-.35,front*2-.06,.07,.07,STEEL,M.METAL),
    part(0,BACK+.1,-13,back*2-.05,2.5,.2,colors[0],M.METAL),part(0,5.4,-13.05,back*2-.05,.5,.24,CONCRETE,M.CONCRETE),
    part(0,.85,-.27,front*1.7,.62,.03,[CORAL,TEAL,SUN,SKY][(o.i+o.side)%4],M.PLAIN))
  if(o.i%2===0)local.push(kit.sign(['HOT CORN','LEMON ICE','WILD HERON','STARLIGHT ARCADE'][(o.i/2+o.side)%4],0,.85,-.245,front*1.1,.42,WHITE))
  parts.push(...placed(local,at,q))
  // The steps as two slopes and the wall behind them.
  const slope=(z0,y0,z1,y1,w)=>{const m=vec(0,(y0+y1)/2,(z0+z1)/2),long=Math.hypot(y1-y0,z1-z0);return {p:m.applyQuaternion(q).add(at),s:vec(w,.5,long),q:q.clone().multiply(rot(Math.atan2(y1-y0,z0-z1)))}}
  const wide=corner?[flare(-3.5)*2,flare(-9.5)*2]:[BAY,BAY]
  return {parts,mass:26,hulls:[slope(-.7,1.1,-6.7,5.1,wide[0]),slope(-6.7,5.1,-12.7,9.1,wide[1]),{p:vec(0,BACK+.1,-13).applyQuaternion(q).add(at),s:vec(back*2,2.5,.3),q}]}
}
function roof(o){
  const local=[part(0,14.7,-8.4,BAY+.05,.22,12.4,WHITE,M.METAL,rot(-.09)),part(0,14.05,-2.35,BAY+.05,.75,.24,CORAL,M.METAL,rot(-.09))]
  for(const s of [-1,1])local.push(link(vec(s*(BAY/2-.4),9,-12.8),vec(s*(BAY/2-.4),15,-12.9),.34,STEEL,M.METAL),
    link(vec(s*(BAY/2-.4),10.6,-13),vec(s*(BAY/2-.4),14.5,-5.6),.2,STEEL,M.METAL))
  for(let i=0;i<4;i++)local.push(cosmetic(part((i-1.5)*3.6,14.05,-3.3,1.1,.12,.4,0xfff0cf,M.GLOW)))
  const q=rot(0,o.yaw),at=vec(o.x,0,o.z)
  return {parts:placed(local,at,q),mass:3.4,hulls:[{p:vec(0,14.7,-8.4).applyQuaternion(q).add(at),s:vec(BAY,.3,12.4),q:q.clone().multiply(rot(-.09))}]}
}
function scoreboard(kit,o){
  const local=[part(0,15.4,-13.2,14.6,7.2,.8,0x20272b,M.METAL),part(0,19.2,-13.2,15,.5,1,CORAL,M.METAL),
    kit.sign('BREAKER BOWL',0,17.9,-12.76,9,1.05,SUN),kit.sign('HOME 2',-3.4,15.8,-12.76,4.2,1,WHITE),kit.sign('GUESTS 1',3.4,15.8,-12.76,4.8,1,WHITE),
    kit.sign('74 MIN',0,13.6,-12.76,3.8,.95,0xff9a4a)]
  for(const s of [-1,1])local.push(part(s*5.6,10.6,-13.3,.5,3.4,.5,STEEL,M.METAL))
  for(let i=0;i<=18;i++)local.push(cosmetic(part((i/18-.5)*14.3,18.8,-12.72,.16,.16,.16,BULB,M.GLOW,ID,'ball')))
  const q=rot(0,o.yaw),at=vec(o.x,0,o.z)
  return {parts:placed(local,at,q),mass:5.5,hulls:[{p:vec(0,15.4,-13.2).applyQuaternion(q).add(at),s:vec(14.6,7.6,.9),q}]}
}

function stands(kit){
  const all=ring(),gate=all.findIndex(o=>o.side===3&&!o.corner&&o.i===1)
  // Start behind the gate, so that the ring is one row of 27 with two ends.
  const row=[...all.slice(gate+1),...all.slice(0,gate)],PER=7
  for(let first=0,k=0;first<row.length;first+=PER,k++){
    const part=row.slice(first,first+PER),members=[]
    kit.structure({name:'Stadium stand',category:'structure',x:BOWL.x,z:BOWL.z,yaw:0,members})
    for(let i=0;i<=part.length;i++)members.push({id:'frame'+i,...frame(part[Math.min(i,part.length-1)],i===part.length?1:-1),on:[]})
    for(const [i,o] of part.entries()){
      const on=['frame'+i,'frame'+(i+1)]
      members.push({id:'deck'+i,...deck(kit,o,SEATS[o.side]),on,needs:2})
      if(!o.corner&&o.side%2===0)members.push({id:'roof'+i,...roof(o),on:['deck'+i]})
      if(!o.corner&&o.side===1&&o.i===1)members.push({id:'score',...scoreboard(kit,o),on:['deck'+i]})
    }
  }
}

// The bend of the running track in strips along x that end at the arc.
function corner(lay,s,t,w,h){
  const {hx,hz}=BOWL,n=16,top=hz-R,deep=R/n
  for(let i=0;i<n;i++){
    const z=top+(i+.5)*deep,far=hx-R+Math.sqrt(R*R-((i+.5)*deep)**2),from=z>h?hx-R:w
    if(far>from)lay(s*(from+far)/2,t*z,far-from,deep+.01,0,CLAY,M.CONCRETE)
  }
}
function pitch(kit){
  const {x,z,hx,hz}=BOWL,lay=(px,pz,w,d,y,color,mat,shape)=>kit.box(x+px,GROUND+y,z+pz,w,.03,d,color,mat,ID,shape)
  const W=92,H=60
  // Clay around the turf and never under it: two large faces a few centimetres
  // apart shimmer when seen from afar.
  for(const s of [-1,1]){
    lay(0,s*(H/2+hz)/2,(hx-R)*2,hz-H/2,0,CLAY,M.CONCRETE)
    lay(s*(W/2+hx)/2,0,hx-W/2,(hz-R)*2,0,CLAY,M.CONCRETE)
    for(const t of [-1,1])corner(lay,s,t,W/2,H/2)
  }
  for(let i=0;i<8;i++)lay((i-3.5)*W/8,0,W/8,H,.004,TURF[i%2],M.GRASS)
  const line=(px,pz,w,d)=>kit.box(x+px,GROUND+.032,z+pz,w,.012,d,0xe9e6dc,M.MARK)
  for(const s of [-1,1]){
    line(0,s*27,82,.14);line(s*41,0,.14,54)
    for(const [d,w] of [[13.5,30],[4.6,14]]){line(s*(41-d),0,.14,w);for(const t of [-1,1])line(s*(41-d/2),t*w/2,d,.14)}
  }
  line(0,0,.14,54)
  for(let i=0;i<28;i++){const a=i/28*TAU;kit.box(x+Math.sin(a)*8,GROUND+.032,z+Math.cos(a)*8,.14,.012,1.82,0xe9e6dc,M.MARK,rot(0,a+Math.PI/2))}
  for(const s of [-1,1]){
    const parts=[-1,1].map(t=>part(0,1.15,t*3.5,.12,2.3,.12,WHITE,M.METAL,ID,'rod'))
    parts.push(part(0,2.3,0,.12,.12,7.1,WHITE,M.METAL))
    const net=[]
    for(let i=0;i<=14;i++)net.push(link(vec(0,2.28,(i/14-.5)*7),vec(s*1.7,.05,(i/14-.5)*7),.02,WHITE,M.PLAIN))
    for(let i=1;i<6;i++)net.push(part(s*1.7*i/6,2.28-2.23*i/6,0,.02,.02,7,WHITE,M.PLAIN))
    kit.prop('goal',x+s*41,z,vec(.2,2.4,7.2),parts,ID,net,GROUND).mass=.12
  }
}

function floodlights(kit){
  for(const s of [-1,1])for(const t of [-1,1]){
    const lower=[],upper=[],head=[],yaw=Math.atan2(-s*70,-t*56)+Math.PI
    lower.push(part(0,.5,0,2.4,1,2.4,CONCRETE,M.CONCRETE),part(0,8.5,0,1,15,1,WHITE,M.METAL,ID,'drum'))
    upper.push(part(0,22.5,0,.72,13,.72,WHITE,M.METAL,ID,'drum'),part(0,16.2,0,1.3,.4,1.3,CORAL,M.METAL,ID,'drum'))
    head.push(part(0,31.4,.1,6.6,5,.34,STEEL,M.METAL,rot(.2)),part(0,28.7,.7,7,.16,1.5,STEEL,M.LOUVER))
    for(let i=0;i<5;i++)for(let j=0;j<4;j++)head.push(...placed([part((i-2)*1.24,(j-1.5)*1.14,.3,1,.92,.28,0xd9dde0,M.METAL),cosmetic(part((i-2)*1.24,(j-1.5)*1.14,.46,.82,.74,.05,0xfff3d6,M.GLOW))],vec(0,31.4,.1),rot(.2)))
    kit.structure({name:'Floodlight mast',category:'structure',x:BOWL.x+s*70,z:BOWL.z+t*56,yaw,members:[
      {id:'lower',parts:lower,mass:4,on:[],hulls:[hull(0,8,0,1.1,16,1.1)]},{id:'upper',parts:upper,mass:2.2,on:['lower'],hulls:[hull(0,22.5,0,.8,13,.8)]},
      {id:'head',parts:head,mass:1.6,on:['upper'],hulls:[hull(0,31.4,.2,6.6,5,.8,rot(.2))]}]})
  }
}

// The way in from the plaza: gate, turnstiles, ticket huts, flags.
function entrance(kit){
  const x=BOWL.x-BOWL.hx-D-5,z=BOWL.z
  arch(kit,x+3,z,-Math.PI/2,'BREAKER BOWL',{w:15,h:7.6,color:TEAL,second:SUN})
  for(let i=0;i<5;i++){
    const parts=[part(-.42,.55,0,.16,1.1,1.1,WHITE,M.METAL),part(.42,.55,0,.16,1.1,1.1,WHITE,M.METAL),part(.42,1.16,0,.2,.12,1.16,CORAL,M.METAL)]
    for(let k=0;k<3;k++)parts.push(part(-.1,.86,0,.78,.05,.05,STEEL,M.METAL,rot(k*TAU/3,0,.12)))
    kit.prop('turnstile',x-3,z+(i-2)*2.2,vec(1,1.2,1.16),parts,rot(0,-Math.PI/2)).mass=.14
  }
  for(const s of [-1,1]){
    hut(kit,x-4,z+s*9.5,-Math.PI/2,TEAL,{text:'TICKETS'})
    for(let i=0;i<2;i++)flagpole(kit,x+1.5,z+s*(15+i*7),[CORAL,SUN,SKY][i],{h:8.5})
    bench(kit,x-5,z+s*14,-Math.PI/2,TEAL)
    bin(kit,x-5,z+s*16.4,CORAL)
  }
  kit.place('Breaker Bowl gate',x-6,z,'crowd')
}

// Bays for cars in the corner by the promenade, with a few that wait there.
const LOT={x0:516,x1:598,z0:446,z1:492}
function carPark(kit){
  const {x0,x1,z0,z1}=LOT,x=(x0+x1)/2,z=(z0+z1)/2
  kit.box(x,.24,z,x1-x0,.04,z1-z0,0x5d5e61,M.ROAD)
  for(const row of [z0+3,z-3,z+3,z1-3])for(let i=0;i<=22;i++)kit.box(x0+8+i*3,.264,row,.11,.012,5,0xdedad0,M.MARK)
  for(let i=0;i<5;i++)kit.box(x0+8+i*14,.264,z0+13.5,2.2,.012,.3,SUN,M.MARK)
  // Some cars stand between the lines, one of them the wrong way round.
  const bays=[[0,1],[0,2],[0,5],[1,9],[1,10],[2,17],[3,12]]
  parkCars(kit,bays.map(([row,bay],i)=>[x0+9.5+bay*3,.26,[z0+3,z-3,z+3,z1-3][row],i===2?0:Math.PI]))
}

export function stadium(kit){
  pitch(kit)
  stands(kit)
  floodlights(kit)
  entrance(kit)
  carPark(kit)
  kit.place('Breaker Bowl',BOWL.x,BOWL.z)
}
