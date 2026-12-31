// The new shores from the air and from the street, their dams, tunnels and slips,
// the south bridge, and the horizon. --areas names the districts to build, the
// default is all of them. See run.mjs.
const still=(name,eye,target,fov=63)=>({shot:name,eye,target,fov})
// Craters and soot on three shores and on the seams between two of them.
const dig=`(()=>{const {arena:a,fx}=run
  for(const [x,z] of [[-596,56],[600,-56],[56,-742],[0,660],[56,-930]])fx.history.scorch(vec(x,0,z),17,1,fx.time)
  return [[-596,56],[600,-56],[56,-742]].map(([x,z])=>!!a.craters.hit(vec(x,0,z),17,true))})()`
export const land=Object.assign([
  still('a1-west-air',[-300,240,0],[-640,0,0],70),
  still('a2-east-air',[300,240,0],[640,0,0],70),
  still('a3-south-air',[56,260,330],[0,0,660],70),
  still('a4-hills-air',[56,260,-700],[56,0,-1000],70),
  still('b1-west-street',[-502,1.7,100],[-560,1.5,52]),
  still('b2-east-street',[506,1.7,-10],[600,2,-60]),
  still('b3-south-street',[59,1.7,470],[52,2,560]),
  still('b4-hills-street',[59,1.7,-856],[52,3,-960]),
  still('b5-west-quay',[-500,2,20],[-470,1.5,-60]),
  still('b6-west-wall',[-781,1.7,20],[-800,2,90]),
  still('c1-dam-west',[-296,2,507],[-420,1,503]),
  still('c2-dam-north',[60,2,-735],[55,2,-860]),
  still('c3-dam-side',[-380,6,440],[-390,-1,504]),
  still('c4-bridge-approach',[60,1.7,190],[56,3,300]),
  still('c5-bridge-south',[130,14,260],[56,2,360]),
  still('c6-slip-east',[436,4,352],[470,0,334]),
  still('d1-gate-west',[-760,2,60],[-803,3,56]),
  still('d2-gate-east',[760,2,-60],[803,3,-56]),
  still('d3-gate-north',[60,2,-1096],[56,3,-1138]),
  still('d4-gate-west-air',[-700,75,40],[-840,0,56]),
  still('d5-gate-north-air',[70,75,-1030],[56,0,-1180]),
  {eval:dig},
  still('e1-crater-west',[-568,10,56],[-596,-1,56]),
  still('e2-crater-east',[628,10,-56],[600,-1,-56]),
  still('e3-crater-dam',[56,10,-714],[56,-1,-742]),
  still('e4-soot-south',[19,9,682],[0,0,660]),
  still('e5-soot-hills',[56,10,-902],[56,0,-930])
],{areas:true})
// The horizon from the outer edges and from the middle of the city.
export const horizon=Object.assign([
  still('h1-from-west',[-798,14,-300],[-900,20,-420],80),still('h2-from-north',[56,14,-1132],[200,18,-1300],80),
  still('h3-from-south',[100,14,798],[-150,20,950],80),still('h4-from-east',[798,14,300],[900,20,420],80),
  still('h5-from-sea',[-420,1,-800],[-900,20,-1000],80),still('h6-from-top',[28,150,-190],[-600,60,-600],80),
  still('h7-from-top-east',[28,150,-190],[700,50,300],80)
],{areas:true})
