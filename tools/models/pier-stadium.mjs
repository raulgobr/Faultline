import {F,TAU,at,both,bx,each,egg,framed,gather,kit,panel,pipe,rod,scribble,sheet,steps,slab} from './pier-tools.mjs'
import {STAND,flare} from '../../src/game/areas/pier-shapes.js'

// The stands of the Breaker Bowl: concrete steps with nosings and an aisle, tip-up
// seats on their beams, and the wall before the first row.
const rowAt=i=>({z:-1.2-i*STAND.run,y:STAND.foot+i*STAND.rise})
const across=(corner,z)=>corner?flare(z):STAND.bay/2

export const terrace=corner=>()=>{
  const s=[]
  for(let i=0;i<STAND.rows;i++){
    const {y,z}=rowAt(i),f=across(corner,z+STAND.run/2),b=across(corner,z-STAND.run/2),step=[[-f,z+STAND.run/2+.01],[f,z+STAND.run/2+.01],[b,z-STAND.run/2-.01],[-b,z-STAND.run/2-.01]]
    // A step with a rounded nose and a groove under it.
    s.push([F.OWN,kit.plate(step.map(([x,q])=>[x,-q]),{z0:-.62,z1:0,bevel:.018}).turned(0,-Math.PI/2).moved(0,y,0)])
    s.push(...slab(F.GAP,f*2-.1,.012,.004,0,y-.07,z+STAND.run/2+.011))
    // Two half steps in the aisle with yellow edges, a rail in every third row.
    s.push(...bx(F.OWN,1.24,.31,.34,0,y-.465,z+STAND.run/2+.17,{bevel:.014}),...slab(F.YELLOW,1.2,.006,.05,0,y-.308,z+STAND.run/2+.31),...slab(F.YELLOW,1.2,.006,.05,0,y+.002,z+STAND.run/2-.02),
      ...each(3,k=>slab(F.BLACK,1.1,.004,.012,0,y+.002,z+STAND.run/2-.08-k*.03)))
    if(i%3===1)s.push(...pipe(F.STEEL,kit.bend([[0,y,z+.3],[0,y+.95,z+.3],[0,y+.95+STAND.rise*1.3,z-STAND.run*1.3+.3],[0,y+STAND.rise,z-STAND.run*1.3+.3]],.12),.024,8))
    s.push(...each(2,k=>at([...panel(F.WHITE,.1,.1,0,.004),...scribble(F.BLACK,.06,.05,1,.005,i+k*7+1)],(k?1:-1)*.72,y-.12,z+STAND.run/2+.012)))
  }
  return gather(s)
}
// A tip-up seat .48 m wide. A block has three hundred of them, so it is no more than a
// curved shell with a face and a back, and a pan with a front lip.
function seat(up){
  const back=(u,v)=>{const a=(u-.5)*.46;return [a,.42+.4*v,-.16-.07*v-.035*Math.cos(a*5.2)]},pan=(u,v)=>{const a=(u-.5)*.45;return [a,.43-.014*Math.cos(a*6)-.12*Math.max(0,v-.75),-.15+.4*v]}
  const b=sheet(steps(0,1,3),[0,1],back),p=sheet(steps(0,1,2),[0,.75,1],pan,{up:true})
  const shell=[[F.OWN,b],[F.OWN,sheet([0,1],[0,1],back,{flip:true}).raised(.03)],[F.OWN,sheet(steps(0,1,3),[0,1],(u,v)=>{const q=back(u,1);return [q[0],q[1],q[2]-.022*v]},{up:true})]]
  const lid=[[F.OWN,p],[F.OWN,sheet([0,1],[0,1],pan).raised(.03)]]
  return gather([...shell,...up?kit.place(at(lid,0,-.43,.15),{at:[0,.43,-.12],pitch:-1.18}):lid])
}
export const seats=(corner,odd)=>()=>{
  const s=[],down=seat(false),up=seat(true)
  for(let i=odd;i<STAND.rows;i+=2){
    const {y,z}=rowAt(i),half=across(corner,z)-.5,n=Math.floor((half-.72)/.52)
    for(const k of [-1,1]){
      const mid=k*(.72+n*.26)
      s.push(...bx(F.DARK_STEEL,n*.52,.06,.07,mid,y+.33,z-.19,{bevel:.01}))
      for(let j=0;j<n;j++)s.push(...at((i*7+j*3+(k>0?2:0))%5?up:down,k*(.98+j*.52),y,z))
      for(let j=0;j<=n;j++){
        const x=k*(.72+j*.52)
        s.push(...slab(F.DARK_STEEL,.045,.035,.26,x,y+.6,z-.06))
        if(j%2===0)s.push(...slab(F.DARK_STEEL,.045,.6,.06,x,y+.3,z-.2))
      }
    }
  }
  return gather(s)
}
export {TAU,both,egg,framed,rod}
