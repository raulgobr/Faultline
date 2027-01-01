import {Matrix4,Quaternion} from 'three'
import {vec,rot,ID,MAT as M} from '../common.js'
import {stone} from './quarry-models.js'
import {FLOOR,PAD,PIT,POND,RAMPS,WORKS,middle} from './quarry-plan.js'
import {rocks} from './quarry-rock.js'
import {plant} from './quarry-plant.js'
import {digger} from './quarry-digger.js'
import {course} from './quarry-route.js'
import {cement} from './quarry-cement.js'
import {yard} from './quarry-yard.js'
import {stock} from './quarry-stock.js'

// Greyrock Quarry in the hills north of the city. The builder leaves what its system has
// to know in `city.quarry`, see quarry-works.js.
// Numbers of its floor and of a haul road, see materials/quarry.js.
const YARD=297,LANE=299,DIRT=0x8d877b,ROAD=0x928b7e,BANK=0x857f73
function ground(kit){
  const yard=(r,color,inset)=>{
    const c=middle(r),a=kit.box(c.x,FLOOR,c.z,r.x1-r.x0-inset,.04,r.z1-r.z0-inset,color,M.CONCRETE)
    a.param=YARD
  }
  yard(PIT,DIRT,2)
  yard(WORKS,0x99948a,2)
}
// Tipped gravel leans against the edge from a to b, which stands towards `out`: one slab
// that begins behind the crest of the berm and ends in the ground. Stones have rolled
// down on it.
const LEAN=.74,THICK=.5          // radians, as steep as broken stone stays; metres
function bank(kit,a,b,out){
  const u=b.clone().sub(a),long=u.length(),high=Math.max(a.y,b.y)
  u.divideScalar(long)
  const up=u.clone().cross(vec(out.x*Math.cos(LEAN),-Math.sin(LEAN),out.z*Math.cos(LEAN))).normalize()
  if(up.y<0)up.negate()
  const across=u.clone().cross(up),q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(u,up,across)),down=across.y<0?across:across.clone().negate()
  const over=.75,wide=over+high/-down.y+.9,on=(t,metres,lift=0)=>a.clone().lerp(b,t).addScaledVector(down,metres).addScaledVector(up,lift)
  const c=on(.5,wide/2-over,-THICK/2)
  kit.solid(kit.box(c.x,c.y,c.z,long+1.2,THICK,wide,BANK,M.CONCRETE,q)).param=YARD
  for(let i=0;i<long/2.6;i++){
    const t=kit.rng(),here=a.y+(b.y-a.y)*t,size=.35+kit.rng()**3*1.1
    if(here<1)continue
    const p=on(t,(here/-down.y)*(1-.75*kit.rng()**2),size*.16)
    kit.fixed(stone('qrBoulder'+'ABC'[i%3],0x8d887e,{x:p.x,y:p.y,z:p.z,q:rot(i*1.7,i*2.3),k:[size,size*.8,size]}))
  }
}
// The pad in front of the hopper and the two ramps that lead there.
function haulRoad(kit){
  const slab=(x,y,z,w,h,d,q=ID,floor=LANE)=>{
    const a=kit.solid(kit.box(x,y,z,w,h,d,ROAD,M.CONCRETE,q)),down=vec(0,-.06,0).applyQuaternion(q)
    a.param=floor
    // Only the top of such a floor is drawn: the body of the bank is a part of its own.
    kit.box(x+down.x,y+down.y,z+down.z,w-.04,h,d-.04,BANK,M.CONCRETE,q)
  }
  slab((PAD.x0+PAD.x1)/2,PAD.y/2,(PAD.z0+PAD.z1)/2,PAD.x1-PAD.x0,PAD.y,PAD.z1-PAD.z0,ID,YARD)
  const {x0,x1,z0,z1,y}=PAD,[north,south]=RAMPS,at=(x,y,z)=>vec(x,y,z)
  bank(kit,at(x0+3,y,z0),at(north.x-6,y,z0),vec(0,0,-1))
  bank(kit,at(north.x+6,y,z0),at(x1,y,z0),vec(0,0,-1))
  bank(kit,at(x0,y,z1),at(south.x-6,y,z1),vec(0,0,1))
  bank(kit,at(x1,y,z0),at(x1,y,z1+1),vec(1,0,0))
  // Round corners, where two banks end.
  const corner=(x,z)=>kit.fixed(stone('qrCone',BANK,{x,y:-.5,z,k:[.69,.94,.69]}))
  corner(x1-.2,z0+.2)
  corner(x0+3,z0+.2)
  const berm=(x,y,z,q,k=1)=>kit.fixed(stone('qrBerm',0x8c867b,{x,y,z,q,k:[1,k,.8]}))
  for(const {x,low,high} of RAMPS){
    const run=high-low,long=Math.hypot(run,PAD.y),q=rot(Math.sign(run)*-Math.asin(PAD.y/long)),deep=6
    const middle=vec(x,PAD.y/2,(low+high)/2).add(vec(0,-deep/2,0).applyQuaternion(q))
    slab(middle.x,middle.y,middle.z,12,deep,long,q)
    for(const s of [-1,1])bank(kit,at(x+s*6,0,low),at(x+s*6,PAD.y,high),vec(s))
    const n=Math.floor(long/8)
    for(let i=0;i<n;i++)for(const s of [-1,1]){
      const t=(i+.5)/n,at=vec(x+s*4.85,PAD.y*t-.1,low+run*t)
      berm(at.x,at.y,at.z,q.clone().multiply(rot(0,Math.PI/2)),.8)
    }
  }
  for(let x=PAD.x0+4;x<PAD.x1-2;x+=8)if(Math.abs(x-RAMPS[0].x)>8)berm(x,PAD.y-.1,PAD.z0+1.2,ID,.9)
  for(let x=PAD.x0+4;x<PAD.x1-2;x+=8)if(Math.abs(x-RAMPS[1].x)>8)berm(x,PAD.y-.1,PAD.z1-1.2,ID,.9)
  for(let z=PAD.z0+4;z<PAD.z1;z+=8)berm(PAD.x1-1.2,PAD.y-.1,z,rot(0,Math.PI/2),.9)
}
// Where the trucks go round all day, on level ground: strips along their way.
function tracks(kit){
  const way=course().filter(p=>p.y<.5),STRIP=10
  for(let i=0;i+1<way.length;){
    let j=i+1
    while(j+1<way.length&&j-i<STRIP*2&&Math.hypot(way[j+1].x-way[j].x,way[j+1].z-way[j].z)<2&&Math.abs(way[j+1].yaw-way[i].yaw)<.16)j++
    const a=way[i],b=way[j],long=Math.hypot(b.x-a.x,b.z-a.z)
    if(long>1&&long<STRIP*3)kit.box((a.x+b.x)/2,FLOOR+.03+.004*(i%3),(a.z+b.z)/2,8.6,.02,long+.1,ROAD,M.CONCRETE,rot(0,Math.atan2(b.x-a.x,b.z-a.z))).param=LANE
    i=j
  }
}
function pond(kit){
  const {x,z,w,d}=POND
  kit.box(x,FLOOR+.03,z,w,.04,d,0x6d675b,M.CONCRETE,ID,'drum').param=296
  kit.box(x,FLOOR+.06,z,w*.84,.03,d*.82,0x4c7a78,M.GLASS,ID,'drum')
  for(let i=0;i<13;i++){
    const a=i*.483+kit.rng()*.2,s=.6+kit.rng()*1.1
    kit.fixed(stone('qrBoulder'+'ABC'[i%3],0x827e75,{x:x+Math.cos(a)*w*.46,y:FLOOR+s*.2,z:z+Math.sin(a)*d*.45,q:rot(i,i*2),k:[s,s*.8,s]}))
  }
}
export function quarry(kit){
  kit.place(kit.area.name,(kit.area.left+kit.area.right)*28,(kit.area.top+kit.area.bottom)*28)
  ground(kit)
  haulRoad(kit)
  tracks(kit)
  pond(kit)
  rocks(kit)
  const belts=[...plant(kit),...cement(kit)]
  kit.structure(digger())
  yard(kit)
  stock(kit)
  kit.city.quarry={belts}
}
