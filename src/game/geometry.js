import {BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, DodecahedronGeometry, IcosahedronGeometry, TorusGeometry} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {seeded, clamp, TAU} from './common.js'
import {crowdShapes} from './crowd-mesh.js'
import {weaponShapes} from './weapon-mesh.js'
import {vehicleShapes} from './automotive.js'
import {coach} from './automotive-coach.js'
import {cabShapes} from './automotive-cab.js'
import {specs} from './automotive-specs.js'
import {meleeShapes} from './melee-models.js'
import {brokenSlab} from './crush.js'
import {debrisShapes} from './effects-shapes.js'
import {hullShapes} from './hull-mesh.js'
import {floraShapes,growForest,speciesNames,twigUV,TWINS} from './flora.js'
import {furnitureShapes} from './street-furniture.js'
import {sculptureShapes} from './sculptures.js'
import {fighterShapes} from './fighter-mesh.js'
import {wreckShapes} from './fighter-wreck.js'
import {truckShapes} from './army-truck.js'
import {fortShapes} from './areas/fort-shapes.js'
import {gateShapes} from './openings.js'
import {refineryShapes} from './areas/refinery-shapes.js'
import {hillShapes} from './areas/hills-shapes.js'
import {roomShapes} from './furniture-shapes.js'
import {powerShapes} from './areas/power-lines.js'
import {pierShapes} from './areas/pier-shapes.js'
import {reservoirShapes} from './reservoir-shapes.js'
import {pathShapes} from './reservoir-path.js'
import {airportShapes} from './areas/airport-mesh.js'
import {airlinerShapes} from './airliner-mesh.js'
import {wayShapes} from './areas/ways-shapes.js'
import {ridgeShapes} from './far-land.js'
import {forestShapes} from './forest-shapes.js'

function flattened(g) {
  const geo=g.index?g.toNonIndexed():g
  const p=geo.attributes.position.array,n=geo.attributes.normal.array,uv=geo.attributes.uv.array
  const data=new Float32Array(p.length/3*8)
  for(let i=0;i<p.length/3;i++){
    const o=i*8
    for(let j=0;j<3;j++){data[o+j]=p[i*3+j];data[o+3+j]=n[i*3+j]}
    data[o+6]=uv[i*2];data[o+7]=uv[i*2+1]
  }
  return data
}
function cabin(){
  const g=new BoxGeometry()
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    if(p.getY(i)>0){p.setX(i,p.getX(i)*.83);p.setZ(i,p.getZ(i)*.655)}
  }
  g.computeVertexNormals()
  return g
}
// A shallow spray of four boughs for hedges and planters. Trees have their own
// meshes in flora.js. Each bough shows one sprite of the twig atlas.
function hedgeSpray(){
  const data=[]
  function spray(cx,cy,cz,w,h,angle,cols,rows,tilt,row,col){
    const sn=Math.sin(angle),cs=Math.cos(angle)
    function emit(i,j){
      const u=i/cols,v=j/rows,x=u-.5,y=v-.5
      const curl=.19-.38*x*x-.31*y*y
      const a=w*x,b=h*y,d=w*(curl+tilt*y)
      const nx=x*1.74,ny=y*1.83,nz=.79-Math.abs(x)*.68
      data.push(cx+a*cs+d*sn,cy+b,cz+d*cs-a*sn,
        nx*cs+nz*sn,ny,nz*cs-nx*sn,...twigUV(row,col,u,v))
    }
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      emit(i,j);emit(i+1,j);emit(i+1,j+1)
      emit(i,j);emit(i+1,j+1);emit(i,j+1)
    }
  }
  spray(0,.026,-.074,.96,1,0,3,2,-.12,4,3)
  spray(-.22,-.036,.19,.59,.63,-.69,2,1,-.28,4,2)
  spray(.21,-.055,.15,.65,.59,.83,2,1,-.21,5,2)
  spray(.016,.194,.164,.55,.65,-.13,2,1,-.63,4,2)
  return new Float32Array(data)
}
// Hit tests and instanced geometry share the same small, immutable meshes.
let pedestrianShapes
export function personMeshes(){
  return pedestrianShapes??={
    box:flattened(new BoxGeometry()),trim:flattened(new RoundedBoxGeometry(1,1,1,1,.085)),
    rod:flattened(new CylinderGeometry(.5,.5,1,6)),drum:flattened(new CylinderGeometry(.5,.5,1,12)),
    ball:flattened(new SphereGeometry(.5,12,8)),...crowdShapes(),...weaponShapes()
  }
}
// The models that take longest, one by one, so that a page can paint in
// between. Each of them is built once and kept for geometry().
const styles=Object.keys(specs)
export const modelCount=speciesNames.length*TWINS*2+styles.length+5
export function* buildModels(){
  while(growForest())yield
  cabShapes();yield
  for(const name of styles){coach(name);yield}
  personMeshes();yield
  fighterShapes();yield
  wreckShapes();yield
  roomShapes();yield
}
// The renderer takes its trees from floraSet() and asks for all others.
export function geometry({flora=true}={}){
  const shapes={
    cabin:cabin(),
    barrel:new CylinderGeometry(.5,.5,1,36),orb:new SphereGeometry(.5,36,24),ring:new TorusGeometry(.47,.03,8,36),
    billboard:new PlaneGeometry(),
    cone:new CylinderGeometry(.025,.5,1,24),
    rock:new DodecahedronGeometry(.57,0), glass:new IcosahedronGeometry(.58,0)
  }
  return {...Object.fromEntries(Object.entries(shapes).map(([k,v])=>[k,flattened(v)])),
    leaf:hedgeSpray(),...flora&&floraShapes(),...furnitureShapes(),...sculptureShapes(),earth:new Float32Array([0,0,0, 0,1,0, 0,0, 1,0,0, 0,1,0, 1,0, 0,0,1, 0,1,0, 0,1]),
    slabA:brokenSlab(8377),slabB:brokenSlab(5579),...debrisShapes(),...powerShapes(),...gateShapes(),...hullShapes(),...personMeshes(),...vehicleShapes(),...meleeShapes(),...fighterShapes(),...wreckShapes(),...truckShapes(),...roomShapes(),...refineryShapes(),...fortShapes(),...hillShapes(),...wayShapes(),...ridgeShapes(),...pierShapes().shapes,...airportShapes(),...airlinerShapes(),...forestShapes(),...reservoirShapes(),...pathShapes()}
}

export {Batch,facadeParam,partChannel} from './batches.js'

// A repeatable stand-in for the leaf atlas, one bough of lit leaves in each cell.
export function foliage(cell=96,cols=4,rows=6){
  const width=cell*cols,height=cell*rows
  const data=new Uint8Array(width*height*4),rand=seeded(1914)
  for(let n=0;n<cols*rows;n++)for(let i=0;i<44;i++){
    const a=rand()*TAU,r=Math.pow(rand(),.56)*.37
    const x=(.5+Math.cos(a)*r)*cell,y=(.5+Math.sin(a)*r)*cell,lobe=cell*(.07+rand()*.1)
    for(let j=0;j<120;j++){
      const b=rand()*TAU,l=Math.pow(rand(),.75)*lobe,dx=Math.cos(b)*l,dy=Math.sin(b)*l
      const u=Math.round(x+dx),v=Math.round(y+dy)
      const bright=clamp(.24+rand()*.45+(dy+.3*dx)/lobe*.27+v/cell*.36,.1,1)
      for(let t=-1;t<=1;t++)for(let k=-1;k<=1;k++){
        if(u+t<1||u+t>=cell-1||v+k<1||v+k>=cell-1)continue
        const idx=((Math.floor(n/cols)*cell+v+k)*width+n%cols*cell+u+t)*4
        data[idx]=bright*255;data[idx+1]=bright*229;data[idx+2]=bright*187;data[idx+3]=255
      }
    }
  }
  return {data,width,height}
}
