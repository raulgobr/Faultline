import {H, MAT, vec, rot, part} from './common.js'

// Coordinates in the seated resident's frame. Both the behind-glass
// instance and the released bodies use the same local planes and scale.
export const workstation=[
  {kind:'chair',y:.496,z:0,w:.5,h:.992,d:.50,parts:[
    [0,.448,0,.49,.079,.498,0x202126],
    [0,.709,-.204,.493,.564,.083,0x353942],
    [0,.21,0,.073,.42,.071,0x202126],
    [0,.038,0,.456,.072,.448,0x202126]
  ]},
  {kind:'desk',y:.623,z:.832,w:1.31,h:1.246,d:.66,parts:[
    [0,.765,.832,1.31,.064,.66,0x917456],
    [0,1.085,.963,.554,.322,.036,0x242931],
    [0,.888,.966,.053,.19,.055,0x202126],
    [0,1.088,.941,.513,.28,.009,0x9dc2e7],
    [-.604,.37,.83,.045,.74,.53,0x34363b],
    [.604,.37,.83,.045,.74,.53,0x34363b]
  ]}
]

function release(station,bodies){
  const {size:k,yaw}=station
  for(const item of workstation){
    const q=rot(0,yaw)
    const p=vec(0,item.y*k,item.z*k).applyQuaternion(q).add(station.p)
    const s=vec(item.w*k,item.h*k,item.d*k)
    const parts=item.parts.map(([x,y,z,w,h,d,c])=>part(x*k,(y-item.y)*k,(z-item.z)*k,w*k,h*k,d*k,c))
    bodies.push({kind:item.kind,p,s,q,parts,rubble:true,active:true})
  }
  station.released=true
}

const graphite=0x202830
const brushed=0x858889
const legs=[-1,1].flatMap(s=>[
  part(.76*s,-.303,0,.074,.75,.7,graphite,MAT.METAL),
  part(.76*s,-.661,0,.155,.05,.79,brushed,MAT.METAL)
])
function desk(warm){
  return [
    ...legs,
    part(0,.075,0,1.94,.09,.86,warm?0xab7955:0xb8b4ad),
    part(0,.134,-.18,.34,.033,.23,graphite),
    part(0,.28,-.22,.065,.26,.061,brushed,MAT.METAL),
    part(0,.453,-.19,.778,.446,.072,graphite),
    part(0,.455,-.152,.724,.39,.01,0x446779,MAT.GLOW),
    part(0,.155,.189,.506,.053,.17,graphite,MAT.LOUVER),
    part(.42,.155,.167,.076,.061,.123,graphite,0,undefined,'trim'),
    part(-.71,.172,-.113,.26,.12,.348,0xe5ddd4)
  ]
}
function chair(){
  return [
    part(0,-.045,0,.535,.13,.5,graphite,0,undefined,'trim'),
    part(0,.25,.219,.52,.587,.095,0x25323b,MAT.LOUVER,rot(.12),'trim'),
    part(0,-.288,0,.094,.362,.094,brushed,MAT.METAL,undefined,'rod'),
    part(0,-.493,0,.64,.084,.093,graphite),
    part(0,-.49,0,.088,.08,.644,graphite)
  ]
}

// A bay owns its ceiling. Losing that slab opens the room above even when
// the upper facade still hangs from its neighbours. A broken upper bay
// already has its own entry or was exposed by an earlier impact.
export function* exposedRooms(tower,broken){
  for(const tile of broken){
    if(!tile.wall)continue
    yield tile
    const floor=Math.floor((tile.p.y-tower.base)/H)
    const upper=tower.rows[floor+1]?.tiles[tile.i*tower.nz+tile.j]
    if(upper?.alive)yield upper
  }
}

// The shell hides undisturbed interiors. Expose a row of furniture only once
// the floor opens. These are normal rigid bodies that lose support, fall and
// can be picked up. Their lifetime shares the rubble budget.
// A storey that stands open to the player has real furniture, which
// indoors.js sets loose. Nothing is made up for that one.
export function exposeOffices(tower,broken,storeys=[]) {
  const desks=[],real=new Set(storeys.filter(s=>s.b===tower).map(s=>s.row))
  // Give occupied window bays priority over generic interior furnishings.
  // A single large wound can span many floors, so keep its loose furniture
  // within a small slice of the scene-wide debris budget.
  const limit=24
  for(const tile of exposedRooms(tower,broken))if(tile.stations)for(const station of tile.stations){
    if(station.released)continue
    if(desks.length<limit&&!real.has(tower.rows[Math.floor((tile.p.y-tower.base)/H)]))release(station,desks)
    else station.released=true // A later wall hit cannot recreate a lost desk.
  }
  for(const tile of broken){
    const floor=Math.floor((tile.p.y-tower.base)/H)
    const row=tower.rows[floor]
    if(row.furnished)continue
    row.furnished=true
    const under=tower.rows[floor-1]
    // Both the merged slab and the individual load-bearing bays use the
    // same surface finish if another level later opens beneath this room.
    for(const level of [row,under])if(level){
      level.slab.param=4
      for(const cell of level.tiles)cell.slab.param=4
    }
    if(real.has(row))continue
    let count=0
    for(const bay of row.tiles){
      if(!bay.alive || bay.wall || bay.strength>=1)continue
      const {i,j,p}=bay
      const visible=(i+j+floor)%2===0
      if(!visible)continue
      const lamp=part(p.x,p.y+1.655,p.z,2.4,.071,.165,0xffdb9c,MAT.GLOW)
      lamp.detail=true
      bay.parts.push(lamp)
      const fitting=part(p.x,p.y+1.692,p.z,2.59,.07,.29,0x596068,MAT.METAL)
      fitting.detail=fitting.cosmetic=true
      bay.parts.push(fitting)
      if(count>=3||desks.length>=limit||under&&!under.tiles[i*tower.nz+j].alive)continue
      count++
      const yaw=(i+floor)%2?Math.PI/2:0
      const center=vec(p.x,p.y-H*.5+.71,p.z)
      const place=(kind,s,q,pos,parts)=>desks.push({kind,s,q,p:pos,parts,rubble:true,active:true})
      place('desk',vec(1.94,1.38,.86),rot(0,yaw),center,desk(floor%2))
      const seat=vec(0,-.136,1.03).applyAxisAngle(vec(0,1,0),yaw).add(center)
      place('chair',vec(.61,1.08,.61),rot(0,yaw-.21),seat,chair())
    }
  }
  return desks
}

