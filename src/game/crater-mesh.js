import {Batch} from './batches.js'
import {clamp,quat,rot,seeded,vec} from './common.js'
import {CraterMap,PAGES} from './crater-map.js'

const a=vec(),b=vec(),c=vec(),delta=vec(),edge=quat(),normal=vec(),mid=vec()
const facets=[0x53504d,0x6a6661,0x8e8072,0x373635,0x44413c]
// Stones in the soil of the hills, and the depth that a corner there tells the
// shader: whole steps of 1/16 m below the old slope, on top of its share of damage.
const boulders=[0x8a867e,0x767168,0x9b958a,0x6b655c,0x847a6c]
const depthCode=d=>1+clamp(Math.round((d+4)*16),0,511)

// Each corner carries a slope in X and Z. These pairs fit exactly in a
// float, leaving the edge vectors free for the actual collision geometry.
function corner(v,k){
  const i=k*3+1,x=k%17,z=(k/17)|0
  const sx=(v[x===0?i:i-3]-v[x===16?i:i+3])/(x===0||x===16?1:2)
  const sz=(v[z===0?i:i-51]-v[z===16?i:i+51])/(z===0||z===16?1:2)
  return clamp(Math.round(sx*32)+128,0,255)*256+clamp(Math.round(sz*32)+128,0,255)
}

// The two channels correspond to the same two triangles as the physical
// mesh. Only disturbed triangles replace the painted surface above them.
export class CraterMesh{
  constructor(){
    this.surface=new Batch()
    this.stones=new Batch()
    this.map=new CraterMap()
    this.ranges=[]
    this.cache=new WeakMap()
    this.stoneEye=vec(1e6,0,0)
    this.revision=-1
  }
  covers(x,z){return !!this.active&&this.map.covers(x,z)}
  update(field){
    if(this.field===field&&this.revision===field?.revision)return false
    if(this.field!==field){
      this.map.clear()
      this.cache=new WeakMap()
    }
    this.field=field
    this.revision=field?.revision
    this.surface.reset()
    this.stones.reset()
    this.ranges.length=0
    this.active=!!field?.patches?.size
    if(!this.active)return false
    for(const patch of field.patches.values()){
      const version=patch.version??patch.indices
      let entry=this.cache.get(patch)
      if(!entry||entry.version!==version){
        entry=this.patch(patch,entry)
        entry.version=version
        this.cache.set(patch,entry)
      }
      const start=this.surface.shapes.get('earth')?.count||0
      this.surface.append(entry.surface)
      const end=this.surface.shapes.get('earth')?.count||0
      if(end>start)this.ranges.push({p:entry.p,start,end,stones:entry.stones})
    }
    this.stoneEye.set(1e6,0,0)
    return true
  }
  nearby(eye,quality){
    if(!this.active||this.quality===quality&&this.stoneEye.distanceToSquared(eye)<100)return
    const far=quality==='high'?121:quality==='medium'?93:72
    this.stones.reset()
    for(const entry of this.ranges){
      if(entry.p.distanceToSquared(eye)<far*far)this.stones.append(entry.stones)
    }
    this.quality=quality
    this.stoneEye.copy(eye)
  }
  patch(patch,data={surface:new Batch(),stones:new Batch(),p:vec(patch.x+8,-4,patch.z+8)}){
    const {vertices:v,indices:t,mask,hill,base}=patch
    data.surface.reset()
    data.stones.reset()
    const page=this.map.open(patch.x/16,patch.z/16)
    // Beyond the last page the hole stays closed.
    const mark=(x,z,channel,value)=>{if(page>=0)this.map.data[page+((z-patch.z)*PAGES.size+x-patch.x)*4+channel]=value}
    const slopes=new Uint16Array(mask.length)
    for(let i=0;i<slopes.length;i++)slopes[i]=corner(v,i)
    for(let i=0;i<t.length;i+=3){
      const ia=t[i],ib=t[i+1],ic=t[i+2]
      const cut=Math.max(mask[ia],mask[ib],mask[ic])
      // On a slope whole squares give way, because the country is cut the other way.
      if(!(cut>0)&&!hill)continue
      a.fromArray(v,ia*3);b.fromArray(v,ib*3);c.fromArray(v,ic*3)
      const ma=Math.round(mask[ia]*255),mb=Math.round(mask[ib]*255),mc=Math.round(mask[ic]*255)
      mark(a.x,a.z,2,ma);mark(b.x,b.z,2,mb);mark(c.x,c.z,2,mc)
      mid.copy(a).add(b).add(c).multiplyScalar(1/3)
      const x=Math.floor(mid.x),z=Math.floor(mid.z)
      mark(x,z,Number(mid.x-x+mid.z-z>1),255)
      b.sub(a);c.sub(a)
      normal.crossVectors(b,c).normalize()
      if(normal.y<0)normal.negate()
      const code=hill?k=>depthCode(base[k]-v[k*3+1]):()=>0
      const deep=hill?(base[ia]+base[ib]+base[ic])/3-mid.y:-mid.y
      const loose=clamp(.17+Math.abs(deep)*.26+(1-normal.y)*.65,0,1)
      const rng=seeded(Math.imul(x,285791)+Math.imul(z,10987213)+319+ia*5171)
      // A triangle instance stores its origin and two world-space edges.
      edge.set(c.x,c.y,c.z,code(ib)+mb/256)
      data.surface.add('earth',a,b,edge,0,39,code(ia)+ma/256,code(ic)+mc/256)
      const earth=data.surface.shapes.get('earth'),index=16*(earth.count-1)+12
      earth.array[index]=slopes[ia]
      earth.array[index+1]=slopes[ib]
      earth.array[index+2]=slopes[ic]
      if(rng()<.068+.26*(1-loose)&&normal.y>(hill?.3:.45)&&cut>.16){
        const scale=.083+.7*rng()**2
        const size=delta.set(scale,scale*(.29+rng()*.63),scale*(.43+.94*rng()))
        const yaw=rng()*Math.PI
        const q=rot((rng()-.5)*.81,yaw,(rng()-.5)*1.13)
        mid.addScaledVector(normal,size.y*.095)
        data.stones.add(rng()<.61||hill?'rock':'slabA',mid,size,q,(hill?boulders:facets)[Math.floor(rng()*facets.length)],17)
      }
    }
    return data
  }
}

