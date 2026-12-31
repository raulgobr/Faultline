import {ID,MAT as M,PITCH,part,placed,rot,seeded,vec} from '../common.js'
import {inscriptions} from '../labels.js'

// What the builder of a district gets to work with. All places are in world
// coordinates, metres, y=0 is the street. Everything solid and breakable has to
// be a tower, a prop, a structure or a parked vehicle; `box` and `fixed` are for
// the ground and for what nobody can touch.
const ROAD=7.5            // half the width of a street, from kerb to kerb
const quarter=Math.PI/2

// The land between the streets: rectangles inside the kerbs. Cells of the
// lattice without a street between them belong to one lot.
export function lotsOf({left,right,top,bottom,streets}){
  const w=right-left,d=bottom-top,has=new Set()
  for(const [axis,line,from,to] of streets)for(let n=from;n<to;n++)has.add(axis+':'+line+':'+n)
  const seen=new Uint8Array(w*d),lots=[]
  const open=(axis,line,n)=>!has.has(axis+':'+line+':'+n)
  for(let start=0;start<w*d;start++){
    if(seen[start])continue
    const queue=[start],lot={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,cells:[]}
    seen[start]=1
    while(queue.length){
      const at=queue.pop(),i=at%w,j=Math.floor(at/w),x=left+i,z=top+j
      lot.cells.push([x,z])
      lot.x0=Math.min(lot.x0,x);lot.x1=Math.max(lot.x1,x+1)
      lot.z0=Math.min(lot.z0,z);lot.z1=Math.max(lot.z1,z+1)
      const visit=(ii,jj,free)=>{
        if(!free||ii<0||jj<0||ii>=w||jj>=d||seen[jj*w+ii])return
        seen[jj*w+ii]=1
        queue.push(jj*w+ii)
      }
      visit(i-1,j,open(0,x,z));visit(i+1,j,open(0,x+1,z))
      visit(i,j-1,open(1,z,x));visit(i,j+1,open(1,z+1,x))
    }
    lots.push({x0:lot.x0*PITCH+ROAD,x1:lot.x1*PITCH-ROAD,z0:lot.z0*PITCH+ROAD,z1:lot.z1*PITCH-ROAD,cells:lot.cells})
  }
  return lots
}

export function makeKit(city,area,{makeTower,dressBuilding,tree,streetLamp,streetSign}){
  let seed=7
  for(const c of area.id)seed=Math.imul(seed,31)+c.charCodeAt(0)|0
  const rng=seeded(seed>>>0),trees=seeded(seed+1>>>0)
  const kit={
    city,area,rng,lots:lotsOf(area),
    // Parts of the ground: roads, paving, markings, quay walls.
    fixed(...parts){city.fixed.push(...parts)},
    box(x,y,z,w,h,d,color,mat=M.PLAIN,q=ID,shape='box'){city.fixed.push(part(x,y,z,w,h,d,color,mat,q,shape))},
    // A building of nx by nz bays of 5.2 m and `levels` storeys of 4 m, with
    // floors, stairs and rooms, which breaks and collapses. `site` is a record
    // for dressBuilding() in northbank-buildings.js: name, kind, colour. At
    // least two bays each way. `fronts` lists the sides with a street door, 0
    // +z, 1 +x, 2 -z, 3 -x; without it every side has one except those that
    // look towards the middle of the lattice block.
    tower(x,z,{nx=5,nz=5,levels=3,style=2,site=null,fronts=null}={}){
      if(!(nx>1&&nz>1&&levels>0))throw Error(`A building of ${nx} by ${nz} bays has no room for stairs`)
      const b=makeTower(x,z,nx,nz,levels,style,rng,city.towers.length,!!site)
      if(fronts)b.fronts=fronts
      if(site)dressBuilding(b,{nx,nz,h:levels,style,...site})
      b.area=area.id
      city.towers.push(b)
      return b
    },
    // Something loose that a car knocks over. `parts` stand on y=0 around the
    // origin, `size` is the box of the body.
    prop(kind,x,z,size,parts,q=ID,detail=null,floor=.22){
      const offset=vec(0,-size.y*.5,0),o={kind,p:vec(x,floor+size.y*.5,z),q,s:size,parts:placed(parts,offset)}
      if(detail)o.streetDetail=placed(detail,offset)
      city.props.push(o)
      return o
    },
    tree(x,z,scale=1,name){return kit.prop('tree',x,z,vec(.54,5.5*scale,.54),tree(trees,scale,name))},
    // A lamp post whose arm points along +X, turned by `turn` quarters.
    lamp(x,z,turn=0){
      const detail=[],parts=streetLamp(city.props.length%2===0,detail)
      return kit.prop('lamp',x,z,vec(.46,8,.46),parts,rot(0,turn*quarter),detail)
    },
    // A panel with words from names.js, readable from +Z before it is turned by
    // `q`. The part goes into a tower, a prop, a structure or the ground.
    sign(text,x,y,z,w,h,color=0xede6d7,q=ID){
      const at=inscriptions.indexOf(text)
      if(at<0)throw Error('Not in areas/names.js: '+text)
      return Object.assign(part(x,y,z,w,h,.018,color,M.SIGN,q,'box',at),{cosmetic:true})
    },
    // See steelwork.js for what a definition holds.
    structure(def){
      const o={area:area.id,...def}
      city.structures.push(o)
      return o
    },
    // Waits for the player: tank, apc, truck, patrol, helicopter, jet, boat ...
    vehicle(kind,x,z,yaw=0,extra={}){city.parked.push({kind,x,z,yaw,area:area.id,...extra})},
    // A named place, for the map, the missions and the signs.
    place(name,x,z,kind='place'){city.places.push({name,x,z,kind,area:area.id})},
    // The bare minimum: a road for every run of the plan and paving in between.
    ground(){
      for(const [axis,line,from,to] of area.streets){
        const at=line*PITCH,middle=(from+to)*.5*PITCH,long=(to-from)*PITCH+2*ROAD
        kit.box(axis?middle:at,-.03,axis?at:middle,axis?long:2*ROAD,.08,axis?2*ROAD:long,0x67696f,M.ROAD)
      }
      for(const {x0,x1,z0,z1} of kit.lots)
        kit.box((x0+x1)*.5,.095,(z0+z1)*.5,x1-x0,.25,z1-z0,0xb4ada4,M.PAVING)
    }
  }
  return kit
}
