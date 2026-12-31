// The new shores from the air and from the street, without their buildings
// unless --areas names them. See run.mjs.
const still=(name,eye,target,fov=63)=>({shot:name,eye,target,fov})
const steps=[
  still('west-air',[-300,240,0],[-640,0,0],70),
  still('west-quay',[-500,2,20],[-470,1.5,-60]),
  still('west-street',[-502,1.7,100],[-560,1.5,52]),
  still('west-wall',[-781,1.7,20],[-800,2,90]),
  still('west-end',[-640,60,640],[-640,0,480],70),
  still('east-air',[300,240,0],[640,0,0],70),
  still('east-street',[506,1.7,-10],[600,2,-60]),
  still('south-air',[56,260,330],[0,0,660],70),
  still('south-street',[59,1.7,470],[52,2,560]),
  still('south-dam',[-296,2,507],[-420,1,503]),
  still('hills-air',[56,260,-700],[56,0,-1000],70),
  still('hills-street',[59,1.7,-856],[52,3,-960]),
  still('all',[0,900,900],[0,0,-60],75)
]
export const land=Object.assign(steps,{areas:true})
// The horizon from the outer edges and from the middle of the city.
export const horizon=Object.assign([
  still('from-west',[-798,14,-300],[-900,20,-420],80),still('from-north',[56,14,-1132],[200,18,-1300],80),
  still('from-south',[100,14,798],[-150,20,950],80),still('from-east',[798,14,300],[900,20,420],80),
  still('from-plaza',[3,66,96],[-300,50,-200],80),still('from-sea',[-420,1,-800],[-900,20,-1000],80),
  still('from-top',[28,150,-190],[-600,60,-600],80),still('from-top-east',[28,150,-190],[700,50,300],80)
],{areas:true})
