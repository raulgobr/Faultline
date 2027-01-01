import {KINDS,BIRD,SITS,COAT} from './birds-kinds.js'
import {REST} from './birds-pool.js'
import {loaded} from './close-ups.js'

// Birds in the picture: one instance each, written straight into the lists of the
// renderer. Which model, how it moves and what the numbers mean is in birds-kinds.js.
const {sin,cos}=Math
const shapes=KINDS.map(k=>[k.shape,k.shape+'+',k.shape+'Sit',k.shape+'Sit+'])
// How far a kind can be seen: until it is about as small as a point.
const reach=KINDS.map(k=>({pigeon:190,gull:300,crow:260,starling:170,sparrow:80,goose:620,eagle:900,swallow:120,swarm:480})[k.name])
const known=new Uint8Array(KINDS.length)     // models that are loaded
const FOLD=.24          // seconds in which the wings close after a landing

export function drawBirds(pool,scene,view,castShadows){
  for(let k=0;k<shapes.length;k++)known[k]=loaded.names.has(shapes[k][0])?1:0
  const {eye,moving}=scene,back=(1-(view?.alpha??1))/60
  let drawn=0
  for(let i=0;i<pool.top;i++){
    const state=pool.state[i]
    if(!state||!known[pool.kind[i]])continue
    const flying=state>REST,k=pool.kind[i],kind=KINDS[k],size=pool.size[i]
    const x=pool.x[i]-pool.vx[i]*back,y=pool.y[i]-pool.vy[i]*back,z=pool.z[i]-pool.vz[i]*back
    const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z,d=dx*dx+dy*dy+dz*dz
    if(d>reach[k]*reach[k]||!scene.visible(dx,dy,dz,1.2))continue
    const folding=!flying&&pool.since[i]<FOLD,air=flying||folding,fine=d<kind.near*kind.near
    const list=moving.list(shapes[k][(air?0:2)+(fine?1:0)]),at=list.extend(1),a=list.array
    // About y, then x, then z: heading, climb, bank.
    const cy=cos(pool.yaw[i]*.5),sy=sin(pool.yaw[i]*.5),cx=cos(pool.pitch[i]*.5),sx=sin(pool.pitch[i]*.5),cz=cos(pool.roll[i]*.5),sz=sin(pool.roll[i]*.5)
    a[at]=x;a[at+1]=folding?y+kind.stand[0]*size:y;a[at+2]=z
    a[at+3]=k+(air?0:SITS)+COAT*pool.coat[i]
    a[at+4]=a[at+5]=a[at+6]=size
    a[at+7]=BIRD
    a[at+8]=cy*sx*cz+sy*cx*sz
    a[at+9]=sy*cx*cz-cy*sx*sz
    a[at+10]=cy*cx*sz-sy*sx*cz
    a[at+11]=cy*cx*cz+sy*sx*sz
    if(folding){
      // The wings stay up for a moment, then they close.
      const t=pool.since[i]/FOLD
      a[at+12]=.35*t;a[at+13]=1;a[at+14]=t*t;a[at+15]=1-t*.5
    }else if(flying){a[at+12]=pool.phase[i];a[at+13]=pool.beat[i];a[at+14]=pool.drawn[i];a[at+15]=pool.brake[i]}
    else{a[at+12]=pool.phase[i];a[at+13]=pool.beat[i];a[at+14]=pool.down[i];a[at+15]=pool.turn[i]}
    drawn++
    if(castShadows&&d<900){
      const cast=scene.shadowObjects.list(shapes[k][air?0:2]),b=cast.extend(1)
      for(let n=0;n<16;n++)cast.array[b+n]=a[at+n]
    }
  }
  return drawn
}
