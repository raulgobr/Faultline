import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,face,rod,turnedOn,ball,disc,dice,range,sides,TAU} from './hills-tools.mjs'
import {smoothed} from './highmoor-roofs.mjs'

// What lies and stands between the chalets of Highmoor: kitchen gardens, hay that
// dries, beehives, the block on which wood is split, milk cans, bushes, a snowman.

// A leaf that is seen from both sides and lit from above.
const leaf=(...p)=>[face(...p),face(...p.slice().reverse())].map(f=>f.map(v=>{
  if(v[4]<0){v[3]*=-1;v[4]*=-1;v[5]*=-1}
  return v
}))
const tuft=(x,y,z,r,turn,rise=.5)=>range(5,i=>{
  const a=turn+i*TAU/5,c=Math.cos(a),s=Math.sin(a),w=r*.42
  return leaf([x,y,z],[x+c*r*.6-s*w,y+r*rise,z+s*r*.6+c*w],[x+c*r,y+r*rise*1.5,z+s*r],[x+c*r*.6+s*w,y+r*rise,z+s*r*.6-c*w])
}).flat()

// Four ridges: cabbages, lettuce, leeks, and beans that climb on poles.
export function patch(fine){
  const bag=new Bag(),roll=dice(83),rows=[-1,-.35,.3,1]
  bag.put(F.SOIL,box(0,.02,0,4.1,.06,2.7,'b'),...rows.map(z=>box(0,.08,z,3.9,.12,.44,'b')))
  bag.put(F.WOOD,...sides.flatMap(s=>[box(0,.09,s*1.36,4.18,.18,.05,'b'),box(s*2.07,.09,0,.05,.18,2.7,'b')]))
  for(let i=0;i<9;i++){
    const x=-1.75+i*.44+roll()*.06,r=.13+roll()*.05
    bag.put(F.LEAF,ball(x,.14+r*.8,1,r,fine?9:5,fine?6:3,.85))
    if(fine)bag.put(F.LEAF,...tuft(x,.14,1,r*1.9,roll()*TAU,.45))
  }
  for(let i=0;i<12;i++){
    const x=-1.8+i*.33+roll()*.05
    if(fine)bag.put(F.TINT,...tuft(x,.13,.3,.15,roll()*TAU,.8),...tuft(x,.15,.3,.09,roll()*TAU,1.5))
    else if(i%2)bag.put(F.TINT,ball(x,.18,.3,.16,5,3,.7))
  }
  for(let i=0;i<(fine?26:9);i++){
    const x=-1.85+i*3.7/(fine?25:8),h=.36+roll()*.12,b=(roll()-.5)*.14
    bag.put(F.LEAF,...leaf([x-.025,.12,-.35],[x+.025,.12,-.35],[x+b+.02,.12+h,-.35+b],[x+b-.02,.12+h,-.35+b]))
  }
  for(const x of [-1.3,0,1.3]){
    const top=[x,1.72,-1]
    for(let k=0;k<3;k++){
      const a=k*TAU/3+.4,foot=[x+Math.cos(a)*.32,.1,-1+Math.sin(a)*.2]
      bag.put(F.WOOD,rod(foot,top,.014,fine?5:3))
      for(let i=0;i<(fine?13:5);i++){
        const t=.1+roll()*.82,r=fine?.085:.15,p=foot.map((v,j)=>v+(top[j]-v)*t),q=roll()*TAU,c=Math.cos(q)*r,s=Math.sin(q)*r
        bag.put(F.LEAF,...leaf([p[0],p[1]+r,p[2]],[p[0]+c,p[1],p[2]+s],[p[0]+c*.3,p[1]-r,p[2]+s*.3],[p[0]-s*.8,p[1]-.02,p[2]+c*.8]))
      }
      if(fine)for(let i=0;i<2;i++){
        const t=.3+roll()*.5,p=foot.map((v,j)=>v+(top[j]-v)*t)
        bag.put(F.RED,ball(p[0]+.04,p[1],p[2]+.05,.024,5,3))
      }
    }
  }
  return bag
}
// Grass of the second cut, hung over three rails to dry.
export function hay(fine){
  const bag=new Bag(),roll=dice(29),n=fine?15:5,m=fine?7:5
  for(const x of [-1.5,0,1.5])bag.put(F.WOOD,rod([x,0,0],[x,1.94,0],.05,fine?7:4,true,.038))
  for(const s of sides)bag.put(F.WOOD,rod([s*1.5,0,.4],[s*1.5,1.2,0],.032,fine?6:3))
  for(const [y,thick,hang] of [[.62,.2,.42],[1.1,.21,.44],[1.6,.19,.4]]){
    // Over the rail like a saddle, thicker in the middle, ragged below.
    const own=new Bag(),at=(i,j)=>{
      const u=i/n,a=(j/m-.5)*Math.PI*1.5,k=.8+.35*Math.sin(u*17+y*9)*.5+.14*Math.sin(u*41+j*2),deep=Math.abs(a)>1.5?hang:0
      return [-1.72+u*3.44,y+Math.cos(a)*thick*k-deep*(.75+.25*Math.sin(u*29+j)),Math.sin(a)*thick*k*1.15]
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)own.put(F.STRAW,face(at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)))
    bag.with(smoothed(own),a=>a)
    if(fine)for(let i=0;i<30;i++){
      const x=(roll()-.5)*3.3,s=i%2?1:-1,z=s*thick*1.05
      bag.put(F.STRAW,...leaf([x,y-.06,z],[x+.02,y-.06,z],[x+(roll()-.5)*.14,y-hang-roll()*.14,z+s*.05],[x-.02,y-hang+.06,z+s*.02]))
    }
  }
  return bag
}
// Three hives on a bench, each in a colour that its bees know.
export function hive(fine){
  const bag=new Bag()
  bag.put(F.WOOD,box(0,.3,0,2.1,.06,.56),...sides.flatMap(s=>sides.map(t=>box(s*.94,.14,t*.2,.07,.28,.07,'b'))))
  for(const [i,f] of [F.TINT,F.YELLOW,F.CREAM].entries()){
    const x=-.7+i*.7
    bag.put(f,box(x,.53,0,.46,.38,.44,'b'),box(x,.85,0,.46,.24,.44,'b')).put(F.GALVANISED,box(x,1.0,0,.54,.06,.52))
    if(!fine)continue
    bag.put(F.BLACK,box(x,.38,.222,.24,.025,.006)).put(F.WOOD,box(x,.35,.27,.34,.02,.12),box(x,.725,.225,.42,.02,.02),box(x,.9,.226,.13,.03,.02),box(x,.58,.226,.13,.03,.02)).put(F.STONE,box(x+.1,1.07,-.05,.2,.1,.16,'b'))
  }
  return bag
}
// A round of oak with an axe in it, and what it has split.
export function chop(fine){
  const bag=new Bag(),roll=dice(47),n=fine?16:8
  bag.put(F.WOOD,turnedOn([[.32,0],[.3,.1],[.3,.5],[0,.5]],n))
  bag.put(F.WOOD,rod([.02,.56,.03],[.42,1.0,.2],.02,fine?6:3,true,.016)).put(F.STEEL,box(-.02,.55,.02,.2,.12,.035))
  for(let i=0;i<(fine?17:7);i++){
    const a=roll()*TAU,d=.48+roll()*.4,x=Math.cos(a)*d,z=Math.sin(a)*d*.75,t=roll()*TAU,c=Math.cos(t)*.17,s=Math.sin(t)*.17,r=.055+roll()*.03,y=i%5===4?r*2.6:r
    bag.put(i%3?F.WOOD:F.WOOD_TINT,rod([x-c,y,z-s],[x+c,y,z+s],r,fine?5:3,true))
  }
  return bag
}
export function cans(fine){
  const bag=new Bag(),n=fine?14:7
  bag.put(F.WOOD,box(0,.26,0,1.44,.05,.44),...sides.map(s=>box(s*.6,.12,0,.06,.24,.4,'b')))
  for(let i=0;i<3;i++){
    const x=-.46+i*.46
    bag.put(F.ALUMINIUM,turnedOn([[.15,0],[.16,.03],[.16,.34],[.1,.44],[.1,.5],[.125,.51],[.125,.56],[0,.57]],n,x,.285,0))
    if(fine)for(const s of sides)bag.put(F.ALUMINIUM,rod([x+s*.15,.6,0],[x+s*.2,.55,0],.011,4),rod([x+s*.2,.55,0],[x+s*.155,.47,0],.011,4))
  }
  return bag
}
// What the children have left of the last snow.
export function snowman(fine){
  const bag=new Bag(),n=fine?18:9,m=fine?11:6
  bag.put(F.SNOW,ball(0,.4,0,.47,n,m,.94),ball(0,1.02,0,.33,n,m,.96),ball(0,1.48,0,.23,n,m))
  bag.put(F.BLACK,turnedOn([[.27,1.64],[.27,1.665],[.17,1.67],[.16,1.88],[0,1.88]],fine?16:8)).put(F.ORANGE,rod([0,1.48,.2],[0,1.46,.44],.034,fine?7:4,true,.004))
  bag.put(F.RED,turnedOn([[.2,1.25],[.245,1.28],[.2,1.33]],fine?16:8),box(.13,1.12,.29,.09,.28,.025))
  for(const s of sides)bag.put(F.WOOD,rod([s*.28,1.08,0],[s*.66,1.3,.08],.016,fine?5:3),...(fine?[rod([s*.55,1.235,.06],[s*.68,1.2,.13],.008,3),rod([s*.58,1.25,.06],[s*.6,1.4,.1],.008,3)]:[]))
  if(fine)bag.put(F.BLACK,...sides.map(s=>ball(s*.08,1.54,.205,.024,6,4)),...[.9,1.03,1.16].map(y=>ball(0,y,.318-Math.abs(y-1.03)*.3,.022,6,4)),...range(5,i=>ball((i-2)*.045,1.39+Math.abs(i-2)*.014,.205,.013,5,3)))
  return bag
}
// Currants and lilac. The leaves stand out of a dark ball.
export function bush(fine){
  const bag=new Bag(),roll=dice(101),clumps=[[0,.55,0,.5],[.34,.42,.14,.36],[-.3,.45,.2,.37],[.06,.42,-.34,.38],[-.18,.82,-.06,.3]]
  for(const [x,y,z,r] of clumps)bag.put(F.LEAF,ball(x,y,z,r*(fine?.86:1),fine?9:7,fine?6:4,.9))
  if(!fine)return bag
  for(let i=0;i<210;i++){
    const [x,y,z,r]=clumps[i%5],u=roll()*2-.7,a=roll()*TAU,h=Math.sqrt(Math.max(0,1-Math.min(1,u)**2)),n=[Math.cos(a)*h,Math.min(1,u),Math.sin(a)*h],p=[x+n[0]*r,y+n[1]*r*.9,z+n[2]*r],t=roll()*TAU,k=.07+roll()*.05
    if(p[1]<.05)continue
    const side=[-Math.sin(a)*Math.cos(t),Math.sin(t)*.6,Math.cos(a)*Math.cos(t)],tip=n.map((v,j)=>p[j]+v*k*.9+(j===1?-.02:0))
    bag.put(F.LEAF,...leaf(p.map((v,j)=>v-n[j]*k*.5),p.map((v,j)=>v+side[j]*k*.6),tip,p.map((v,j)=>v-side[j]*k*.6)))
    if(i%6===0)bag.put(F.RED,ball(tip[0],tip[1]-.03,tip[2],.022,5,3))
  }
  return bag
}
