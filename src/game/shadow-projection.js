import {Matrix4,OrthographicCamera} from 'three'
import {vec,quat} from './common.js'
import {Batch} from './batches.js'

const point=vec(),dims=vec(),q=quat()
// The sun's view of the whole land as far as the houses on the opposite shores. It
// holds the given points (landPoints in land-casters.js) as tightly as it can. North
// is up in it and not the sky: under a high sun the land fills the square that way.
export const LAND={depth:6000}     // metres from front to back, whatever the sun
const NORTH=vec(0,0,-1)
export function landSun(sun,points){
  const light=new OrthographicCamera(),{x:lo,y:hi}={x:vec(Infinity,Infinity,Infinity),y:vec(-Infinity,-Infinity,-Infinity)}
  light.up.copy(NORTH)
  light.position.copy(sun)
  light.lookAt(0,0,0)
  light.updateMatrixWorld()
  for(const p of points){
    point.copy(p).applyMatrix4(light.matrixWorldInverse)
    lo.min(point)
    hi.max(point)
  }
  const edge=Math.max(8,(hi.x-lo.x)*.004),middle=-(lo.z+hi.z)*.5
  light.left=lo.x-edge;light.right=hi.x+edge
  light.bottom=lo.y-edge;light.top=hi.y+edge
  light.near=middle-LAND.depth*.5;light.far=middle+LAND.depth*.5
  light.updateProjectionMatrix()
  return new Matrix4().multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
}

// A bank of small depth views on the same sun axes as the far projection.
// Translating only in whole texels keeps narrow rails locked to the grid.
export function closeSun(dst,far,eye,dir,extent,resolution){
  point.copy(eye).addScaledVector(dir,extent*.49)
  dst.copy(far)
  const m=dst.elements
  for(const k of [0,4,8]){
    m[k]*=261/extent
    m[k+1]*=223/extent
  }
  for(const row of [0,1]){
    const center=point.x*m[row]+point.y*m[4+row]+point.z*m[8+row]
    m[12+row]=-Math.round(center*resolution*.5)*2/resolution
  }
  return dst
}

// Use the very same snapped projection for culling and drawing. Camera
// distance alone would miss long building shadows coming from upstream.
// A scene that passes the source as the target has every caster drawn.
export function nearCasters(target,source,projection){
  if(target===source)return
  target.reset()
  const boxes=source.shapes.get('box')
  if(!boxes)return
  const m=projection.elements,a=boxes.array
  const scale=.5*Math.max(Math.hypot(m[0],m[4],m[8]),Math.hypot(m[1],m[5],m[9]))
  for(let i=0;i<boxes.count*16;i+=16){
    const x=a[i],y=a[i+1],z=a[i+2]
    const w=a[i+4],h=a[i+5],d=a[i+6]
    const margin=1.006+scale*Math.sqrt(w*w+h*h+d*d)
    if(Math.abs(x*m[0]+y*m[4]+z*m[8]+m[12])>margin||
       Math.abs(x*m[1]+y*m[5]+z*m[9]+m[13])>margin)continue
    target.add('box',point.set(x,y,z),dims.set(w,h,d),q.set(a[i+8],a[i+9],a[i+10],a[i+11]))
  }
}

// 3 x 2 omnidirectional depth atlas for the strongest flash. The signed
// axes below also define the face addressing in the surface shader.
// Each face stores right, up and forward using 1=X, 2=Y, 3=Z.
const axes=[[-3,-2,1],[3,-2,-1],[1,3,2],[1,-3,-2],[1,-2,3],[-1,-2,-3]]
export const flashNear=.19,flashFar=132
export class FlashViews{
  constructor(){
    this.origin=vec(Infinity,Infinity,Infinity)
    this.matrices=axes.map(()=>new Matrix4())
    this.casters=axes.map(()=>new Batch())
    this.valid=false
  }
  update(flash,revision,piles){
    const p=point.set(flash[0],flash[1],flash[2])
    // At this radius the shader's inverse-square term has fallen to
    // zero. Include some extra range for a flickering light source.
    const reach=Math.min(flashFar,Math.sqrt(Math.abs(flash[3])/.018)+.21)
    if(this.valid&&reach<=this.reach&&this.revision===revision&&this.piles===piles&&p.distanceToSquared(this.origin)<.026)return false
    this.reach=Math.min(flashFar,reach*1.17+2)
    this.origin.copy(p)
    this.valid=true
    this.revision=revision
    this.piles=piles
    const a=(flashFar+flashNear)/(flashFar-flashNear)
    const b=-2*flashFar*flashNear/(flashFar-flashNear)
    const world=[p.x,p.y,p.z]
    for(let i=0;i<6;i++){
      const m=this.matrices[i].elements
      m.fill(0)
      for(let j=0;j<3;j++){
        const axis=axes[i][j],column=Math.abs(axis)-1,sign=Math.sign(axis)
        const offset=-sign*world[column]
        if(j===2){
          m[column*4+3]=sign
          m[column*4+2]=a*sign
          m[15]=offset
          m[14]=a*offset+b
        }else{
          m[column*4+j]=sign
          m[12+j]=offset
        }
      }
    }
    return true
  }
  // Classify boxes once at each light change. No per-fragment ray queries
  // or six copies of the entire city when a projectile moves by a metre.
  gather(buildings,deposits){
    for(const face of this.casters)face.reset()
    this.collect(buildings)
    this.collect(deposits)
  }
  collect(batch){
    const shapes=batch?.shapes.get('box')
    if(!shapes)return
    const a=shapes.array,b=this.casters,p=this.origin
    for(let i=0;i<shapes.count*16;i+=16){
      const x=a[i]-p.x,y=a[i+1]-p.y,z=a[i+2]-p.z
      const w=a[i+4],h=a[i+5],d=a[i+6]
      const r=.5*Math.sqrt(w*w+h*h+d*d)
      // Gaps in a resident list have no size.
      if(!r||x*x+y*y+z*z>(this.reach+r)**2)continue
      // The four planes of each face are tilted 45 degrees. Include
      // boxes touching either side of a seam to avoid a lit hairline.
      const padding=Math.SQRT2*r+.06
      const cx=Math.max(Math.abs(y),Math.abs(z))-padding
      const cy=Math.max(Math.abs(x),Math.abs(z))-padding
      const cz=Math.max(Math.abs(x),Math.abs(y))-padding
      point.set(a[i],a[i+1],a[i+2])
      dims.set(w,h,d)
      q.set(a[i+8],a[i+9],a[i+10],a[i+11])
      if( x>=cx)b[0].add('box',point,dims,q)
      if(-x>=cx)b[1].add('box',point,dims,q)
      if( y>=cy)b[2].add('box',point,dims,q)
      if(-y>=cy)b[3].add('box',point,dims,q)
      if( z>=cz)b[4].add('box',point,dims,q)
      if(-z>=cz)b[5].add('box',point,dims,q)
    }
  }
}
