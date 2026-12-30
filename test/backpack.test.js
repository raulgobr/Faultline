import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {bodyShapes} from '../src/game/body-mesh.js'
import {CrowdRig} from '../src/game/crowd-model.js'
import {Frame} from '../src/game/crowd-rig.js'
import {outfit} from '../src/game/crowd-outfit.js'

// Corners of a drawn part in metres, eight numbers a corner as in the mesh.
const placed=(mesh,m)=>Array.from({length:mesh.length/8},(_,i)=>
  vec(...mesh.slice(i*8,i*8+3)).multiply(m.s).add(m.p))
// How far forward the clothes reach at a point of the chest.
function front(corners,x,y){
  let z=-Infinity
  for(let i=0;i<corners.length;i+=3){
    const [a,b,c]=corners.slice(i,i+3),area=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y)
    if(Math.abs(area)<1e-9)continue
    const u=((b.x-x)*(c.y-y)-(c.x-x)*(b.y-y))/area,v=((c.x-x)*(a.y-y)-(a.x-x)*(c.y-y))/area,w=1-u-v
    if(u>=0&&v>=0&&w>=0)z=Math.max(z,u*a.z+v*b.z+w*c.z)
  }
  return z
}

test('The straps of a backpack lie on the chest of everybody, slim or broad',()=>{
  const shapes=bodyShapes()
  for(const torso of ['tee','hoodie','jacket','blouse'])for(const waist of [.92,1,1.08])for(const width of [.36,.4,.46]){
    const style={size:1,width,coat:0x336699,bag:0x553311,skin:0xaa8866,hair:0x221100}
    const look={...outfit({...style},'civilian'),civilian:true,torso,waist,satchel:false,vest:0,shirt:0,tie:0}
    const rig=new CrowdRig(),frame=new Frame()
    rig.torso(frame,style,look,0)
    const [body,pack]=[torso,'pack'].map(name=>placed(shapes[name],rig.parts.find(m=>m.shape===name)))
    const straps=pack.filter(p=>p.z>.05*waist&&p.y>.2&&p.y<.44)
    assert.ok(straps.length>40)
    const sunk=straps.map(p=>front(body,p.x,p.y)-p.z).filter(d=>d>.0005)
    assert.ok(sunk.length<straps.length*.02,`${torso} waist ${waist} width ${width}: ${sunk.length} of ${straps.length} corners under the cloth, up to ${(Math.max(...sunk)*100).toFixed(1)} cm`)
  }
})
