import {Matrix4,PerspectiveCamera} from 'three'
import {ID,vec} from '../game/common.js'
import {POWER,PowerBits} from './power-bits.js'

const halton=(i,base)=>{
  let f=1,r=0
  while(i>0){f/=base;r+=f*(i%base);i=Math.floor(i/base)}
  return r
}
// Sub-pixel camera offsets for the temporal filter, in pixels, mean zero.
const pattern=Array.from({length:16},(_,i)=>[halton(i+1,2)-.5,halton(i+1,3)-.5])
const centre=[0,1].map(k=>pattern.reduce((a,p)=>a+p[k],0)/pattern.length)
export const jitterAt=i=>pattern[i%pattern.length].map((v,k)=>v-centre[k])

const ONE=vec(1,1,1),placed=({p,q=ID})=>new Matrix4().compose(p,q,ONE)

const at={viewProj:0,invViewProj:16,cleanViewProj:32,prevViewProj:48,view:64,proj:80,invDevice:96,sunVP:112,
  eye:160,sun:164,sunColor:168,screen:172,jitter:176,climate:180,right:184,up:188,flags:192,hour:196,power:200}
export const FRAME_FLOATS=at.power+POWER.words
export const QUALITY={low:0,medium:1,high:2}

// Camera, sun and timing of one frame, laid out like the Frame block in
// glsl.js. Modules read the named fields, shaders read the block.
export class FrameState{
  constructor(){
    this.data=new Float32Array(FRAME_FLOATS)
    this.power=new PowerBits(new Uint32Array(this.data.buffer,at.power*4,POWER.words))
    this.lightning=0
    this.camera=new PerspectiveCamera(72,1,.12,12000)
    this.deviceCamera=new PerspectiveCamera(57,1,.01,8)
    this.viewProj=new Matrix4()
    this.invViewProj=new Matrix4()
    this.cleanViewProj=new Matrix4()
    this.prevViewProj=new Matrix4()
    this.view=new Matrix4()
    this.proj=new Matrix4()
    this.invDevice=new Matrix4()
    this.deviceProj=new Matrix4()
    this.deviceBack=new Matrix4()
    this.pose=null
    this.sunVP=[new Matrix4(),new Matrix4(),new Matrix4()]
    this.eye=vec()
    this.lastEye=vec()
    this.sun=vec(0,1,0)
    this.sunColor=[1,1,1]
    this.visor=0
    this.right=vec()
    this.up=vec()
    this.forward=vec()
    this.index=0
    this.time=0
    this.dt=1/60
    this.jitter=[0,0,0,0]
    this.cut=true
  }
  begin(arena,view,look,width,height,temporal=true){
    const cam=this.camera
    this.arena=arena
    this.viewState=view
    this.look=look
    this.quality=QUALITY[view.quality]??2
    this.width=width;this.height=height
    this.dt=Math.max(0,Math.min(.1,arena.time-this.time))
    this.time=arena.time
    this.slow=view.slow?1:0
    this.visor=view.mask??0
    this.power.update(arena.power??null)
    this.lightning=arena.weather?.flash??0
    this.prevViewProj.copy(this.cleanViewProj)
    this.lastEye.copy(this.eye)
    this.eye.copy(view.eye)
    cam.position.copy(view.eye)
    cam.quaternion.copy(view.q)
    cam.aspect=width/height
    cam.fov=view.fov
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.right.set(1,0,0).applyQuaternion(view.q)
    this.up.set(0,1,0).applyQuaternion(view.q)
    this.forward.set(0,0,-1).applyQuaternion(view.q)
    this.view.copy(cam.matrixWorldInverse)
    this.cleanViewProj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    // A teleport or respawn has no usable history.
    this.cut=this.index===0||!!view.resetMotion||this.eye.distanceToSquared(this.lastEye)>400
    if(this.cut)this.prevViewProj.copy(this.cleanViewProj)
    const [jx,jy]=temporal&&this.quality>0?jitterAt(this.index):[0,0]
    this.jitter=[2*jx/width,2*jy/height,this.jitter[0],this.jitter[1]]
    this.offset(this.proj.copy(cam.projectionMatrix))
    this.viewProj.multiplyMatrices(this.proj,this.view)
    this.invViewProj.copy(this.viewProj).invert()
    const device=this.deviceCamera
    device.aspect=cam.aspect
    device.updateProjectionMatrix()
    this.offset(this.deviceProj.copy(device.projectionMatrix))
    this.invDevice.copy(this.deviceProj).invert()
    this.index++
  }
  // The hand-held device sways in front of the camera all the time. Its two
  // poses lead from a point in this picture to the same point in the last.
  hold(pose){
    const was=this.pose??pose
    this.deviceBack.copy(this.deviceCamera.projectionMatrix)
    if(pose)this.deviceBack.multiply(placed(was)).multiply(placed(pose).invert())
    this.deviceBack.multiply(this.invDevice)
    this.pose=pose&&{p:pose.p.clone(),q:pose.q.clone()}
  }
  // The next frame starts without history. The last city can be collected.
  release(){
    this.arena=this.viewState=this.pose=null
    this.power.release()
    this.index=0
  }
  // Shift the image by the jitter in clip space.
  offset(m){m.elements[8]-=this.jitter[0];m.elements[9]-=this.jitter[1]}
  pack(){
    const d=this.data,put=(o,m)=>d.set(m.elements,o),e=this.eye,s=this.sun,c=this.look.climate
    // A flood leaves everything wet, whatever the weather.
    const wet=Math.max(c[2],this.arena?.flood?.mud??0)
    for(const k of ['viewProj','invViewProj','cleanViewProj','prevViewProj','view','proj','invDevice'])put(at[k],this[k])
    this.sunVP.forEach((m,i)=>put(at.sunVP+i*16,m))
    d.set([e.x,e.y,e.z,this.time, s.x,s.y,s.z,this.sunOn??1, ...this.sunColor,this.visor,
      this.width,this.height,1/this.width,1/this.height, ...this.jitter, c[0],c[1],wet,c[3]],at.eye)
    const ty=Math.tan(this.camera.fov*Math.PI/360)
    d.set([this.right.x,this.right.y,this.right.z,ty*this.camera.aspect,this.up.x,this.up.y,this.up.z,ty,
      this.quality,this.slow,this.index%4096,this.cut?1:0,
      this.look.night??0,this.look.storm??0,this.lightning,this.power.share],at.right)
    return d
  }
}
