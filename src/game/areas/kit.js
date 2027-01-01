import {ID,MAT as M,part,placed,rot,seeded,vec} from '../common.js'
import {inscriptions} from '../labels.js'
import {lotsOf,stripsOf,edgesOf} from './plots.js'
import {layGround} from './ground.js'

// What the builder of a district gets to work with. All places are in world
// coordinates, metres, y=0 is the street. Everything solid and breakable has to
// be a tower, a prop, a structure or a parked vehicle; `box` and `fixed` are for
// the ground and for what nobody can touch.
//
// The ground is there before the builder starts: streets, kerbs, lamps, the
// pavement around the lots and the edge of the shore. The pavement lies at .22 m
// and the yard inside it at .235 m, so put your own surfaces at .25 m or above.
//   lots    rectangles {x0,x1,z0,z1} between the streets, see plots.js
//   strips  what lies between the outer streets and the edge of the shore: the
//           quay at the water, the verge (`outer`) along the wall of the city
const quarter=Math.PI/2

export function makeKit(city,area,{makeTower,dressBuilding,tree,streetLamp,streetSign}){
  let seed=7
  for(const c of area.id)seed=Math.imul(seed,31)+c.charCodeAt(0)|0
  const rng=seeded(seed>>>0),trees=seeded(seed+1>>>0)
  const kit={
    city,area,rng,lots:lotsOf(area),strips:stripsOf(area),edges:edgesOf(area),
    // Parts of the ground: roads, paving, markings, quay walls.
    fixed(...parts){city.fixed.push(...parts)},
    box(x,y,z,w,h,d,color,mat=M.PLAIN,q=ID,shape='box'){
      const a=part(x,y,z,w,h,d,color,mat,q,shape)
      city.fixed.push(a)
      return a
    },
    // Something fixed that stops walkers, cars and shots, such as a long wall.
    solid(a){
      a.solid=true
      return a
    },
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
    // A lamp post whose arm points along -X, turned by `turn` quarters. With
    // `signals` it carries traffic lights, on a long arm if that is true.
    lamp(x,z,turn=0,{signals=null,names=null}={}){
      const detail=[],parts=streetLamp(signals,detail)
      if(names)for(const [n,name] of names.entries())if(name)streetSign(detail,inscriptions.indexOf(name),(turn+n)%2===1)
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
    // Many small things that nobody can touch, in one piece that is drawn only
    // when it is near and in the picture. See static-sectors.js.
    sector(sector){
      city.sectors.push(sector)
      return sector
    },
    // Waits for the player: tank, apc, truck, patrol, helicopter, jet, boat ...
    vehicle(kind,x,z,yaw=0,extra={}){city.parked.push({kind,x,z,yaw,area:area.id,...extra})},
    // A named place, for the map, the missions and the signs.
    place(name,x,z,kind='place'){city.places.push({name,x,z,kind,area:area.id})},
    ground(){layGround(kit)}
  }
  return kit
}
export {lotsOf}
