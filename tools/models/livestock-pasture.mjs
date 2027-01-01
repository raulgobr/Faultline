import {bar,box,both,curve,gather,plate,rect,spin,tubeMesh} from './kit.mjs'
import {bone,egg} from './livestock-flesh.mjs'
import {F,Flesh,lumps,skin} from './livestock-kit.mjs'

// What stands on a pasture: split posts and rails, a gate, a trough with its tap and
// a salt lick. Wood wears the colour of the part. Metres, the ground is y=0.
const METRE={p:[0,0,0],s:[1,1,1]}
const split=(r,per)=>(x,y,z)=>.007*lumps(x*per,y*per*.18,z*per)
export function* pasture(){
  const post=new Flesh([bone([0,-.2,0],[0,1.2,0],.064,.056,{k:.01})],[bone([-.3,1.29,-.02],[.3,1.25,.03],.085,.085,{k:.01})],split(.06,26))
  yield {name:'livestock-post',box:METRE,parts:[[F.WOOD_TINT,skin(post,{cell:.026,goal:120})]],shade:{reach:.2,strength:.7}}
  // A rail is a metre long and stretched to the bay. It is thick on one end.
  const rail=new Flesh([bone([-.5,0,0],[.5,0,0],.052,.04,{flat:.75,k:.01})],[],(x,y,z)=>.006*lumps(x*6,y*30,z*30))
  yield {name:'livestock-rail',box:METRE,parts:[[F.WOOD_TINT,skin(rail,{cell:.021,goal:110})]],shade:false}
  yield {name:'livestock-trough',box:METRE,parts:trough(),shade:{reach:.4,strength:.8}}
  yield {name:'livestock-gate',box:METRE,parts:gate(),shade:{reach:.2,strength:.5}}
}
function trough(){
  const long=2.3,wide=.72,high=.56
  const tub=plate(rect(long,wide,.16,5),{z0:0,z1:high-.12,bevel:.03,holes:[rect(long-.07,wide-.07,.13,5)]}).turned(0,-Math.PI/2).moved(0,.12,0)
  const rim=tubeMesh(curve(rect(long,wide,.16,5).map(([x,z])=>[x,high,z]),2,true),.017,{n:7,closed:true})
  return gather([[F.GALVANISED,tub],[F.GALVANISED,rim],[F.GALVANISED,box(long-.1,.02,wide-.1,[0,.15,0])],
    [F.GLOSS_BLACK,box(long-.075,.012,wide-.075,[0,high-.07,0],.002)],
    ...both([[F.DARK_STEEL,box(.08,.16,wide*.9,[long*.34,.08,0])]]),
    [F.GALVANISED,bar([long/2+.1,0,.1],[long/2+.1,.86,.1],.022,8)],[F.GALVANISED,bar([long/2+.1,.84,.1],[long/2-.18,.84,.1],.02,8)],[F.GALVANISED,bar([long/2-.17,.85,.1],[long/2-.17,.7,.1],.018,8)],
    [F.BRASS,spin([[.004,.86],[.03,.86],[.034,.885],[.03,.91],[.004,.915]],10).moved(long/2+.1,0,.1)],
    // A salt lick in its holder.
    [F.GALVANISED,box(.22,.03,.22,[-long/2-.3,.3,0])],[F.GALVANISED,bar([-long/2-.3,0,0],[-long/2-.3,.3,0],.02,6)],[F.STONE,skin(new Flesh([egg([-long/2-.3,.4,0],[.1,.1,.09])]),{cell:.03,goal:70})]])
}
// Five bars and a brace, four metres wide, its hinge at the origin and open along +x.
function gate(){
  const w=4.1,h=1.18,parts=[]
  for(let i=0;i<5;i++)parts.push([F.GALVANISED,bar([.06,.2+i*.235,0],[w,.2+i*.235,0],.017,7)])
  for(const x of [.06,w*.36,w*.68,w])parts.push([F.GALVANISED,bar([x,.17,0],[x,h,0],x>1&&x<w-.5?.014:.022,7)])
  parts.push([F.GALVANISED,bar([.08,.2,0],[w*.66,h-.04,0],.013,6)],[F.DARK_STEEL,box(.09,.06,.05,[.0,.34,0])],[F.DARK_STEEL,box(.09,.06,.05,[.0,1.0,0])],[F.DARK_STEEL,box(.16,.05,.05,[w+.04,.8,0])])
  return gather(parts)
}
