import {vertex,sweep,strip,round,pod,block,lathe,steps,mix,smooth} from '../../src/game/automotive-mesh.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {Bin,loft,tube,brick} from './cabin-seats.mjs'

// Dashboard, column, centre console and pedals of one car. Everything is in
// metres in the frame of the car: the road is y=0, the nose -z.
//
// `d` describes the place: width at the dashboard, base(x) = [height, z] where
// the windscreen stands, `edge` = [height, z] of the dashboard towards the
// seats, wheel = its centre, tilt, floor, trim = finish of the strip across.
const HUMP=.185
export function dashboard(d){
  const bin=new Bin(),{width,base,edge:[ye,ze],wheel:[wx,wy,wz],trim=F.ALUMINIUM}=d,half=width/2
  const xs=[-1,-.92,-.84,-.76,-.68,-.6,-.45,-.38,-.3,-.23,-.2,0,.2,.23,.4,.65,.86,1].map(t=>t*half)
  const hump=x=>(1-smooth(.55,1,Math.abs(x-wx)/HUMP))
  const stack=x=>1-smooth(.2*half,.24*half,Math.abs(x))
  // Down the face: top pad, lip, strip, panel, knees. [down, towards the seats]
  const face=(x,t)=>{
    const [y0,z0]=base(x),h=hump(x),c=stack(x),side=smooth(.86*half,half,Math.abs(x))*.05
    const z1=ze-side+.035*h+.03*c,y1=ye+.05*h
    return {
      rows:[[y0-.02,z0+.01],[mix(y0,ye,.3)+.006,mix(z0,z1,.3)],[mix(y0,ye,.7)+.012+.02*h,mix(z0,z1,.66)],[y1+.012,z1-.075],[y1+.002,z1-.02],[y1-.018,z1-.002],
        [y1-.034,z1-.006],[ye-.05,z1-.018],[ye-.1,z1-.012],[ye-.103,z1-.018],[ye-.25,z1-.035],[ye-.33,z1-.09],[ye-.36,z1-.2]],
      y1,z1,t
    }
  }
  const finish=[F.PLASTIC,F.PLASTIC,F.PLASTIC,F.PLASTIC,F.PLASTIC,F.PLASTIC,F.GAP,trim,F.GAP,F.TINT,F.TINT,F.PLASTIC]
  loft(xs.map(x=>face(x).rows.map(([y,z])=>[x,y,z])),{flip:true,pick:j=>finish[j],out:bin})
  const at=(x,k)=>{const [y,z]=face(x).rows[k];return [x,y,z]}
  cluster(bin,d,face)
  // Vents: a dark mouth with slats in a bright frame.
  for(const [x,w] of [[-half*.87,.1],[half*.87,.1],[-.062,.105],[.062,.105]]){
    const y=ye-.03,z=at(x,5)[2]+.006
    bin.add(F.GAP,brick([x,y,z-.004],[w,.058,.014]))
    for(let i=-1;i<2;i++)bin.add(F.PLASTIC,brick([x,y+i*.016,z+.004],[w-.008,.004,.012]))
    bin.add(F.CHROME,brick([x,y+.031,z+.004],[w+.008,.004,.008]),brick([x,y-.031,z+.004],[w+.008,.004,.008]))
  }
  // Screen in the middle, standing free of the dashboard, with knobs below.
  const mid=at(0,5)[2]
  const tilt=m=>m.turned(0,-.2).moved(0,ye+.06,mid+.004)
  bin.add(F.GLOSS_BLACK,tilt(block([0,0,0],[.262,.148,.014],.006)))
  bin.add(F.SCREEN,tilt(brick([0,.004,.0078],[.244,.128,.001])))
  bin.add(F.GLOSS_BLACK,brick([0,ye-.125,mid-.002],[.23,.052,.012]))
  for(const s of [-1,1]){
    bin.add(F.CHROME,lathe([[.0225,0],[.0225,.02],[.019,.022]],10).turned(0,Math.PI/2).moved(s*.082,ye-.125,mid+.004))
    bin.add(F.GLOSS_BLACK,lathe([[.0195,.0215],[0,.023]],10).turned(0,Math.PI/2).moved(s*.082,ye-.125,mid+.004))
  }
  for(let i=-1;i<2;i++)bin.add(F.ALUMINIUM,brick([i*.033,ye-.125,mid+.006],[.024,.012,.004]))
  bin.add(F.RED,brick([0,ye-.104,mid+.005],[.022,.011,.004]))
  // Glove box in front of the passenger: its gap, its handle, the badge above.
  const gx=half*.55,line=(a,b)=>sweep([a,b].map(([x,y])=>vertex([x,y,at(x,9)[2]+.0055-(ye-.102-y)*.12],[0,0,1])),strip(.006,.001))
  bin.add(F.GAP,line([gx-.2,ye-.115],[gx+.17,ye-.115]),line([gx-.2,ye-.28],[gx+.17,ye-.28]),line([gx-.2,ye-.115],[gx-.2,ye-.28]),line([gx+.17,ye-.115],[gx+.17,ye-.28]))
  bin.add(F.ALUMINIUM,brick([gx-.015,ye-.135,at(gx,9)[2]+.006],[.09,.014,.01]))
  column(bin,d)
  console_(bin,d,[ye,mid])
  return bin
}
// Two dials and a small screen between them, under a hood.
function cluster(bin,{wheel:[x],edge:[ye]},face){
  const {z1,y1}=face(x),tilt=m=>m.turned(0,-.42).moved(x,ye+.018,z1-.012)
  bin.add(F.GLOSS_BLACK,tilt(block([0,0,-.004],[.3,.094,.012],.01)))
  for(const s of [-1,1]){
    const dial=(...profile)=>tilt(lathe(profile,14).turned(0,Math.PI/2).moved(s*.09,0,.0025))
    bin.add(F.CHROME,dial([.042,.003],[.0385,.003]))
    bin.add(F.SCREEN,dial([.036,.0012],[.03,.0014]))
    bin.add(F.GAP,dial([.03,.0011],[0,.0011]))
    bin.add(F.RED,tilt(brick([s*.09-.01,-.006,.0055],[.028,.0022,.001]).turned(2,s*.5)))
  }
  bin.add(F.SCREEN,tilt(brick([0,0,.003],[.075,.062,.001])))
  // The hood reaches over it towards the driver.
  const hood=steps(-1,1,8).map(t=>{
    const a=Math.abs(t),y=y1+.012-.05*a**3.5
    return [[x+t*.172,y-.002,z1-.07],[x+t*.17,y+.004,z1-.02],[x+t*.168,y,z1+.028],[x+t*.166,y-.008,z1+.03],[x+t*.162,y-.012,z1-.01]]
  })
  loft(hood,{flip:true,pick:()=>F.PLASTIC,out:bin})
}
// Shroud and the two stalks behind the wheel.
function column(bin,{wheel:[x,y,z],tilt,edge:[,ze]}){
  const s=Math.sin(tilt),c=Math.cos(tilt),on=(a,b,k)=>[x+a,y+b*c-k*s,z-b*s-k*c]
  loft(steps(0,1,1).map(t=>steps(0,Math.PI*2,9).slice(0,-1).map(a=>on(.048*Math.cos(a)*(1+.25*t),.05*Math.sin(a)*(1+.2*t)-.012,.045+t*Math.max(.08,z-ze+.02)))),
    {closed:true,flip:true,pick:()=>F.PLASTIC,out:bin})
  for(const k of [-1,1]){
    bin.add(F.PLASTIC,tube([on(k*.045,.012,.055),on(k*.12,.03,.05),on(k*.165,.034,.046)],.0075))
    bin.add(F.GLOSS_BLACK,tube([on(k*.15,.0333,.0475),on(k*.178,.0355,.0445)],.0098))
  }
}
// From the dashboard back between the seats: lever, cups, brake, armrest.
function console_(bin,{floor,edge:[ye],wheel:[,,wz],console:reach=.62,cups=true},[,mid]){
  const top=floor+.3,z0=mid-.03,z1=wz+.455+reach-.4,zs=steps(0,1,6).map(t=>mix(z0,z1,t))
  const height=z=>mix(ye-.18,top,smooth(z0-.02,z0+.24,z))
  loft(zs.map(z=>{const y=height(z);return [[-.105,floor,z],[-.1,y-.03,z],[-.088,y,z],[-.06,y+.004,z],[.06,y+.004,z],[.088,y,z],[.1,y-.03,z],[.105,floor,z]]}),
    {flip:true,pick:j=>j===3?F.GLOSS_BLACK:F.PLASTIC,out:bin})
  bin.add(F.CHROME,...[-1,1].map(s=>sweep(zs.slice(2).map(z=>vertex([s*.061,height(z)+.004,z],[0,1,0])),strip(.004,.0015))))
  const g=z0+.27
  bin.add(F.LEATHER,lathe([[.046,0],[.034,.022],[.012,.05]],8).moved(0,height(g)+.004,g))
  bin.add(F.CHROME,tube([[0,height(g)+.05,g],[0,height(g)+.088,g+.008]],.006))
  bin.add(F.GLOSS_BLACK,pod([0,height(g)+.112,g+.011],[.042,.052,.046],.75,8,5))
  if(cups)for(const s of [0,1]){
    const z=g+.115+s*.088,y=height(z)+.006
    bin.add(F.GAP,lathe([[.035,0],[.028,-.05],[0,-.05]],10,{inward:true}).moved(0,y,z))
    bin.add(F.CHROME,lathe([[.0395,.0005],[.0345,.0022]],12).moved(0,y,z))
  }
  // Hand brake and the box that carries the elbows.
  bin.add(F.LEATHER,tube([[-.055,top+.02,g+.3],[-.055,top+.05,g+.13]],.0125,8),block([.0,top+.085,z1-.13],[.165,.055,.3],.022))
  bin.add(F.PLASTIC,brick([0,top+.03,z1-.13],[.15,.08,.28]))
}
export function pedals(bin,{wheel:[x],floor,base}){
  const z=base(x)[1]+.24
  bin.add(F.RUBBER,brick([x+.03,floor+.13,z],[.075,.06,.02]),brick([x+.15,floor+.1,z],[.045,.13,.018]))
  bin.add(F.STEEL,tube([[x+.03,floor+.15,z-.01],[x+.03,floor+.34,z-.09]],.008))
  return bin
}
