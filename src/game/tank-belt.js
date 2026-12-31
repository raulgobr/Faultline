import {vec,rot} from './common.js'

// The way of a tank's belts around idler, road wheels and sprocket, in metres:
// [z, y] above the road, z to the rear. All links are alike, so a belt that has
// moved by one link looks as before. Every stretch of the way holds a whole
// number of links and is one rigid piece, which moves by less than a link and
// starts again. That takes 8 parts for a belt instead of 74, see advanceBelts().
export const LINK=.194        // metres from one link to the next
export const MIDDLE=.05       // height of the middle of a link that lies on the road
export const ACROSS=1.429     // middle of a belt from the middle of the hull
export const ROAD_WHEEL=.36, WHEELS=7
const FRONT=2.425, RISE=3, TURN=5
const near=ROAD_WHEEL+.04                              // from an axle to the middle of the links
export const LEAN=LINK/near                            // of the belt between the road and an end wheel
export const END=TURN*LINK/(Math.PI-LEAN)              // the same around idler and sprocket
const {sin,cos,PI}=Math
const axleY=MIDDLE+near
export const axle={z:FRONT,y:axleY}
export const end={z:FRONT+RISE*LINK*cos(LEAN)+(near-END)*sin(LEAN),y:axleY+RISE*LINK*sin(LEAN)-(near-END)*cos(LEAN)}
export const spacing=2*FRONT/(WHEELS-1)
// Teeth of the sprocket, one for each link that passes.
export const TEETH=12, DRIVE=TEETH*LINK/(2*PI)

// Stretches of the way: shape, links in it, and where it is when the belt has
// moved by `e` metres. `turn` is the angle of the links from those on the road.
const straight=(shape,links,z,y,turn,length=links*LINK)=>({shape,links,length,z,y,turn,
  way:[cos(turn)*length/(links*LINK),sin(turn)*length/(links*LINK)]})
const round=(shape,links,z,y,radius,turn)=>({shape,links,z,y,turn,radius})
const mid=(z,y,r,t)=>[z+r*sin(t),y-r*cos(t)]
const [rz,ry]=mid(axle.z,axle.y,near,LEAN),half=RISE*LINK/2
const riseZ=rz+half*cos(LEAN),riseY=ry+half*sin(LEAN)
export const stretches=[
  straight('Low',Math.round(2*FRONT/LINK),0,MIDDLE,0,2*FRONT),
  round('Link',1,axle.z,axle.y,near,LEAN/2),
  straight('Rise',RISE,riseZ,riseY,LEAN),
  round('Turn',TURN,end.z,end.y,END,(PI+LEAN)/2),
  straight('Top',Math.round(2*end.z/LINK),0,end.y+END,PI,2*end.z),
  round('Turn',TURN,-end.z,end.y,END,(3*PI-LEAN)/2),
  straight('Rise',RISE,-riseZ,riseY,2*PI-LEAN),
  round('Link',1,-axle.z,axle.y,near,2*PI-LEAN/2)
]
export const radiusOf={Link:near,Turn:END}

const X=vec(1,0,0)
// Poses the pieces of both belts for the way that the tank has gone. A turn of
// the hull moves its two belts by different lengths.
export function advanceBelts(u){
  for(const {a,stretch:s} of u.belts){
    const gone=u.travel+a.p.x*u.turnAngle,e=gone-Math.floor(gone/LINK+.5)*LINK
    if(s.radius)a.q.setFromAxisAngle(X,-(s.turn+e/s.radius))
    else{
      a.p.z=s.z+s.way[0]*e
      a.p.y=s.y-u.s.y*.5+s.way[1]*e
    }
  }
}
// The attitude in which a piece begins.
export const leaning=s=>rot(-s.turn)
