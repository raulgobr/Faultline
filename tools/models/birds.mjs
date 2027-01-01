// The birds: each kind in the air and on its feet, near (+) and from afar.
import {KINDS} from '../../src/game/birds-kinds.js'
import {Mesh,vertex} from '../../src/game/automotive-mesh.js'
import {F} from './airport-kit.mjs'
import {plans} from './birds-plans.mjs'
import {body} from './birds-body.mjs'
import {PART,along,feather,folded,tail,wing} from './birds-wings.mjs'

// One metre of the box is one metre of the bird, because the vertex stage turns the
// wings about joints that are given in metres.
const box={p:[0,0,0],s:[1,1,1]}
const both=mesh=>new Mesh(mesh.v.slice()).add(mesh.mirrored())
// Every triangle looks to where the normals of its corners look: the renderer takes
// the side that one sees from the order of the corners.
function wound({v}){
  let turned=0
  for(let i=0;i<v.length;i+=3){
    const [a,b,c]=[v[i],v[i+1],v[i+2]],p=[0,1,2].map(k=>b[k]-a[k]),q=[0,1,2].map(k=>c[k]-a[k])
    const n=[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]]
    if(n[0]*(a[3]+b[3]+c[3])+n[1]*(a[4]+b[4]+c[4])+n[2]*(a[5]+b[5]+c[5])<0){v[i+1]=c;v[i+2]=b;turned++}
  }
  return turned
}
const parts=list=>list.filter(([,mesh])=>{wound(mesh);return mesh.v.length})
function flying({joint,legs},plan,fine){
  const {feather,horn,black,root,way}=body(plan,'fly',legs,fine)
  feather.add(both(wing(plan,joint,fine)),tail(plan,root,way,plan.tail[1],fine))
  return parts([[F.FEATHER,feather],[F.HORN,horn],[F.GLOSS_BLACK,black]])
}
function sitting({stand},plan,fine){
  const {feather,horn,black,skin,root,way}=body(plan,'sit',stand,fine),[long]=plan.tail,wide=plan.body[1]
  // The tips of the folded wings cross over the tail.
  const tip=t=>[wide*.16,root[1]+way[1]*long*.62*t+plan.body[2]*.30,root[2]+way[2]*long*.62*t]
  feather.add(both(folded(plan,skin,tip,fine)),tail(plan,root,way,.07,fine))
  return parts([[F.FEATHER,feather],[F.HORN,horn],[F.GLOSS_BLACK,black]])
}
// A handful of starlings from afar: bodies of four faces, wings of one each, every
// bird in another moment of its beat. At this distance nobody sees them beat. They are
// half as large again as a starling, or the cloud would be a faint dust in the sky.
function swarm(){
  const mesh=new Mesh()
  let seed=7
  const r=()=>{seed=Math.imul(seed^seed>>>15,0x2c1b3c6d)+0x6d2b79f5|0;return((seed^seed>>>12)>>>0)/4294967296}
  for(let n=0;n<10;n++){
    const turn=n*2.4,far=.5+2.8*Math.sqrt((n+.4)/10),at=[Math.cos(turn)*far,(r()-.5)*2.2,Math.sin(turn)*far*1.15],yaw=(r()-.5)*.5,beat=-.55+1.3*((n*.37+.1)%1)
    const c=Math.cos(yaw),s=Math.sin(yaw),p=(x,y,z)=>[at[0]+x*c+z*s,at[1]+y,at[2]-x*s+z*c],v=(q,up)=>vertex(q,up,along(PART.BODY,.5),0)
    const nose=p(0,0,-.19),tail_=p(0,.006,.18),top=p(0,.045,0),low=p(0,-.045,0)
    for(const side of [-1,1]){
      const out=p(side*.045,0,-.015),from=[out[0]-at[0],0,out[2]-at[2]],tip=p(side*.31*Math.cos(beat),.31*Math.sin(beat),.03+.003*n)
      mesh.tri(v(nose,from),v(out,from),v(top,[0,1,0]));mesh.tri(v(out,from),v(tail_,from),v(top,[0,1,0]))
      mesh.tri(v(nose,from),v(out,from),v(low,[0,-1,0]))
      mesh.tri(v(p(side*.03,.015,-.085),[0,1,0]),v(tip,[0,1,0]),v(p(side*.03,.015,.07),[0,1,0]))
    }
  }
  return mesh
}
export default function*(){
  yield {name:'birdSwarm',box,parts:parts([[F.FEATHER,swarm()]]),shade:false,open:true}
  // One that was lost, a feather of one metre.
  yield {name:'birdFeather',box,parts:parts([[F.FEATHER,feather([0,0,.5],[0,0,-.5],[0,1,0],{part:PART.PLUME,number:3,half:.13,bend:.05,arch:.10,rows:5})]]),shade:false,open:true}
  for(const kind of KINDS){
    const plan=plans[kind.name]
    if(!plan)continue           // wears the shape of another kind
    const reach=plan.body[1]*1.2
    for(const fine of [true,false]){
      const name=kind.shape+(fine?'+':''),shade=fine?{reach,strength:.8}:false
      yield {name:kind.shape+(fine?'+':''),box,parts:flying(kind,plan,fine),shade,open:true}
      if(!plan.air)yield {name:kind.shape+'Sit'+(fine?'+':''),box,parts:sitting(kind,plan,fine),shade,open:true}
    }
  }
}
