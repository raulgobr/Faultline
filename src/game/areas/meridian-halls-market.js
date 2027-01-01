import {MAT as M,ID,part,rot,seeded,vec} from '../common.js'
import {casks,stall,terrace} from './oldtown-street.js'
import {model} from './east-models.js'
import {HALL,archAt} from './meridian-halls-market-plan.js'
import {piece} from './meridian-halls-models.js'
import {DARK,FLOOR,SIDES,TIMBER,hull,lamp,member} from './meridian-halls-tools.js'

// The market hall: three vaults of timber under coloured tiles. A section stands on four
// columns and can spare one of them. All of it burns (timber-fire.js). Below are the
// stalls, all of them loose.
const {wide:W,long:L,rows:R,bays:N,spring:SPRING}=HALL
const fine=a=>Object.assign(a,{fine:true})
const X=i=>(i-R/2)*W,Z=j=>(j-N/2)*L
const column=(i,j)=>member(`c${i}${j}`,1.6,70,[piece('mhColumn',TIMBER,{at:vec(X(i),0,Z(j)),mat:M.WOOD})],[],{brittle:true,hulls:[hull(X(i),SPRING/2,Z(j),.5,SPRING,.5)]})
function section(i,j){
  const x=X(i)+W/2,z=Z(j)+L/2,hulls=[]
  // The arch as five flat boards
  for(let n=0;n<5;n++){const a=-W/2+n*W/5,b=a+W/5,y0=archAt(a),y1=archAt(b);hulls.push({p:vec(x+(a+b)/2,(y0+y1)/2+.06,z),s:vec(Math.hypot(W/5,y1-y0),.26,L),q:rot(0,0,Math.atan2(y1-y0,W/5))})}
  const bulbs=[-3,3].map(d=>lamp(x,SPRING+.02,z+d,1.5,.1,.3))
  return member(`v${i}${j}`,9,110,[piece('mhTile',TIMBER,{at:vec(x,0,z),mat:M.WOOD}),...bulbs],[[i,j],[i+1,j],[i,j+1],[i+1,j+1]].map(([a,b])=>`c${a}${b}`),{needs:3,joint:.35,brittle:true,hulls})
}
function gable(kit,i,end){
  const x=X(i)+W/2,z=Z(end?N:0),s=end?1:-1,parts=[piece('mhGable',TIMBER,{at:vec(x,0,z+s*.1),mat:M.WOOD})]
  if(i===1)parts.push(part(x,SPRING-1.05,z+s*.1,9.4,1.3,.2,DARK,M.PLAIN),kit.sign('MARKET HALL',x,SPRING-1.05,z+s*.23,8.6,1,0xffdf9a,end?ID:rot(0,Math.PI)))
  return member(`g${i}${end}`,1.1,35,parts,[`c${i}${end?N:0}`,`c${i+1}${end?N:0}`],{needs:2,joint:0,brittle:true,glass:34,hulls:[hull(x,SPRING+1.3,z+s*.1,W-.6,2.8,.2)]})
}
function goods(kit,x,z){
  const put=(a,px,pz,turn)=>{const o=kit.prop(a.kind,x+px,z+pz,a.s,a.parts,rot(0,turn),a.detail,FLOOR+.02);o.mass=a.mass;if(a.hulls)o.hulls=a.hulls.map(h=>({p:vec(h.p.x,h.p.y-a.s.y/2,h.p.z),s:h.s,q:h.q}));return o}
  let n=0
  // Two rows to an aisle, back to back
  for(const px of [-15.2,-8.8,8.8,15.2])for(let j=0;j<7;j++){
    const pz=-25.5+j*8.5,turn=(px===-15.2||px===8.8?1:-1)*Math.PI/2
    if((n++*5)%9===3)put(casks(n),px,pz,turn);else put(stall(n),px,pz,turn)
  }
  const fish={kind:'stall',s:vec(3.1,2,1.1),mass:.3,parts:[fine(piece('mhFish',0xffffff))],detail:null,hulls:null}
  for(const [px,pz,turn] of [[-3,-20,-Math.PI/2],[-3,-15.5,-Math.PI/2],[3,-20,Math.PI/2],[3,-15.5,Math.PI/2]])put(fish,px,pz,turn)
  for(const [px,pz] of [[-2.8,-8],[2.8,-8],[-2.8,-3],[2.8,-3],[-2.8,2],[2.8,2]]){
    const parts=Array.from({length:9},(_,i)=>model('flowerBucket',[0xc23b52,0xe0a92e,0xe9e4ee,0x7a63b8,0xd9733a][(i*3+pz+9)%5],M.GRASS,{at:vec((i%3-1)*.52,0,((i/3|0)-1)*.55),q:rot(0,i)}))
    put({kind:'bucket',s:vec(1.5,.56,1.6),mass:.07,parts,detail:null,hulls:null},px,pz,0)
  }
}
export function market(kit,{x,z}){
  const members=[]
  for(let i=0;i<=R;i++)for(let j=0;j<=N;j++)members.push(column(i,j))
  for(let i=0;i<R;i++)for(let j=0;j<N;j++)members.push(section(i,j))
  for(let i=0;i<R;i++)for(const end of [0,1])members.push(gable(kit,i,end))
  kit.box(x,FLOOR+.004,z,W*R+5,.02,L*N+5,0xb48a6c,M.CONCRETE)
  goods(kit,x,z)
  kit.structure({name:'Market Hall',category:'structure',halls:true,x,z,y:FLOOR,yaw:0,members})
  // Tables of the cook shop at the south end, in the middle of the hall
  for(const s of SIDES)terrace({...kit,rng:seeded(7741+s)},x+s*2.9,z+10,3,0,5.4,0,s>0?0xb8321f:0x2f6b5a)
  for(const s of SIDES)for(let i=0;i<4;i++)kit.tree(x+s*33,z-24+i*16,1+.12*(i%3))
  kit.place('Market Hall',x,z+L*N/2+5,'crowd')
}
