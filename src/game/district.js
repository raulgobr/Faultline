import {sail,vermilion} from './sculptures.js'
import { vec, rot, part, link, placed, seeded, seededChoice, suiteAddress, H, ID, PITCH, SIDE, EDGE, TAU, MAT as M } from './common.js'
import { businesses, inscriptions } from './labels.js'
import { waterfront, park, furniture } from './boroughs.js'
import { northbank } from './northbank.js'
import {roads} from './harbor.js'
import {openSlips} from './slipway.js'
import {outerRoads} from './outer-roads.js'
import {createBridge} from './bridge-model.js'
import {tree} from './flora.js'
import {FAR_PLANT} from './greens.js'
import {farShore} from './far-shore.js'
import {boatParts} from './boats.js'
import {quayParts} from './vessels.js'
import {dressStreets} from './street-plan.js'
import {petrolStations} from './petrol-lots.js'
import {fitRoof,pierced,slabPieces} from './openings.js'
import {dressBuilding} from './northbank-buildings.js'
import {buildAreas} from './areas/index.js'
import {substations} from './utilities-yards.js'
import {viaduct} from './viaduct.js'
import {stillwater} from './reservoir-build.js'
import {looks} from './roof-looks.js'

const GLASS = [0x537487,0x44627a,0x3c5965,0x637886,0x546979,0x83969a]
// Gravel, old gravel, a pale membrane, bitumen felt. The roof material reads
// the covering from the colour.
const ROOFS = [0x92908c,0x8d8475,0xb5b5b0,0x55534f]
const STONE = [0xe3c7a6,0xc0bbb5,0xad9891,0xd4c9ba,0xb7af9e]
const STEEL = 0x48515a
const DARK = 0x242934
const ROOF = 0x74777b
const HALF_PI = Math.PI/2
const Y90 = rot(0,HALF_PI)
const Z90 = rot(0,0,HALF_PI)
const X90 = rot(HALF_PI)
const buildingHeights = [
  [15,25,11,19,10,26],
  [21, 8,30,13,22,12],
  [10,18,14,28, 8,16],
  [27,11,20,19,25, 9],
  [18,26, 8, 0,14,21],
  [ 8,17,13,25,10,15]
]

function roofParts(b,rng) {
  const {w,d,top:y,style}=b, parts=[]
  const box=(x,dy,z,sx,sy,sz,c,m=M.CONCRETE,q,shape)=>{
    const a=part(x,y+dy,z,sx,sy,sz,c,m,q,shape)
    parts.push(a)
    return a
  }
  // How each of these boxes is drawn is in roof-looks.js.
  const stone=style===2||style===4,trim=stone ? 0xb4ada4 : STEEL,rim=stone?'rimStone':'rimMetal'
  for(const s of [-1,1]) {
    looks(box(0,.31,s*(d/2-.16),w,.75,.32,trim),rim,s>0?0:2)
    looks(box(s*(w/2-.16),.31,0,.32,.75,d,trim),rim,s>0?1:3)
    looks(box(0,.71,s*(d/2-.16),w+.08,.08,.42,0x858688,M.METAL),'hidden')
    looks(box(s*(w/2-.16),.71,0,.42,.08,d,0x858688,M.METAL),'hidden')
    for(const e of [-1,1])box(s*(w/2-.16),stone?.41:.31,e*(d/2-.16),...(stone?[.56,.95,.56]:[.5,.75,.5]),trim,M.CONCRETE,ID,stone?'cornerStone':'cornerMetal').cosmetic=true
  }
  const mainH=1.5+rng()*2.2+(style===4?5:style===3?2.85:0)
  const span=style===4?.65:style===0?.33:.47
  looks(box(-w*.1,mainH*.5,.1*d,w*span,mainH,d*.37,0x898789,M.LOUVER),'plant').door=true
  box(-w*.1,mainH+.1,.1*d,w*(span+.01),.2,d*.38,0xc0bcb2,M.ROOF)
  looks(box(-w*.1,mainH+1,.1*d,w*.25,1.9,d*.24,ROOF,M.LOUVER),'plant')
  if(style===3||style===5) {
    for(let i=0;i<5;i++){
      box((i-2)*w*.149,mainH*.37,d*.382,w*.14,mainH*.68,.48,0x718189,M.GLASS)
      box((i-2)*w*.149,mainH*.729,d*.382,w*.14,.12,.58,0xbcbebd)
    }
  }
  if (b.top>75 || rng()>.72) {
    const t=mainH+2, mastHeight=7+rng()*12
    box(-w*.1,t+mastHeight/2,.1*d,.24,mastHeight,.24,0x9b9996,M.METAL,ID,'rod')
    for(let i=0;i<4;i++) box(-w*.1,t+mastHeight*.64+i*.56,.1*d,.28,.26,.28,0xca4932,M.PLAIN,ID,'rod')
    box(-w*.1,t+mastHeight+.1,.1*d,.23,.27,.23,0xff3f19,M.GLOW,ID,'ball')
    box(-w*.1,t+mastHeight-1.4,.1*d,1.6,2.2,1.6,0xdfe0dc,M.METAL,ID,'mastHead').cosmetic=true
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3
      parts.push(link(vec(-w*.1,y+t+mastHeight*.56,.1*d),vec(-w*.1+Math.cos(a)*4,y+t-1.6,.1*d+Math.sin(a)*3),.045,STEEL))
    }
  }
  for(const s of [-1,1]) {
    for(let i=-1;i<=1;i++) {
      const x=w*.31, z=i*3.4
      if (s<0) {
        box(x,.8,z,2.4,1.48,2.86,0xb5b7b2,M.LOUVER,ID,'condenser')
        box(x,1.64,z,1.85,.1,1.85,0x353942,M.VENT,ID,'condenserFan')
      } else {
        box(i*2.7,.45,-d*.34,2.48,.9,1.55,0xa9aaa4,M.LOUVER,ID,'airHandler')
      }
    }
    looks(box(w*.2+s*.3,.34,0,.24,.24,d*.69,0xbdb6a9,M.METAL),s<0?'pipes':'hidden')
  }
  return parts
}

const entry=(name,a)=>Object.assign(a,{entry:name})
// Each tile owns its slab and the perimeter panes at its edges. A storey is
// the unit of load transfer. Corners carry more of the weight above them.
export function makeTower(x,z,nx,nz,levels,style,rng,index,customFrontage=false) {
  const dx=5.2, dz=5.2, w=dx*nx,d=dz*nz
  const shade=seededChoice(rng,style===2||style===4 ? STONE:GLASS)
  const b={x,z,w,d,nx,nz,dx,dz,levels,style,shade,index,base:.22,top:levels*H+.22,rows:[],colliders:[],dirty:true}
  for(let f=0;f<levels;f++){
    const row={f,tiles:[],capacity:0,load:0,scar:0}
    const y=f*H+b.base
    for(let i=0;i<nx;i++) for(let j=0;j<nz;j++) {
      const X=dx*(i+.5)-w*.5, Z=dz*(j+.5)-d*.5
      const outerX=i===0||i===nx-1,outerZ=j===0||j===nz-1
      const col=!outerX&&!outerZ&&(i===1||i===nx-2)&&(j===1||j===nz-2)
      const strength=outerX&&outerZ?2.4:col?2:outerX||outerZ?1:.35
      const tile={i,j,p:vec(x+X,y+H/2,z+Z),strength,alive:true,parts:[],wall:outerX||outerZ}
      const panel=(sx,sz,size,q,seed,count)=>{
        const corner=outerX&&outerZ
        const inset=corner?.18:0
        const ax=sz===Z?sx:sx-Math.sign(sx)*inset
        const az=sx===X?sz:sz-Math.sign(sz)*inset
        const pane=part(x+ax,y+H/2,z+az,size-2*inset,H,.36,shade,M.FACADE+style,q,'box',f+seed/100)
        pane.suite=suiteAddress(b,i,j,sz===Z)
        tile.parts.push(pane)
        if(style===2||style===3||style===4||style===5) {
          const rib=style===4?.49:style===3?.28:.123
          const upright=part(x+sx,y+H/2,z+sz,rib,H,style===5?1.39:.93,style===3?0x989d9a:style===5?0x2f3133:shade,M.CONCRETE,q)
          upright.pillar=true
          tile.parts.push(upright)
        }
        if((style===0&&f%6===5)||(style===4&&f%5===0)||style===1||f===0){
          const cornice=style===4?0xb9ae9d:style===1?0xc0bdb4:0x49525b
          tile.parts.push(part(x+sx,y+3.89,z+sz,size,.235,style===4?1.4:.88,cornice,M.METAL,q))
        }
        if(!customFrontage&&f===0&&seed===Math.min(3,count)) {
          const here=vec(x+sx,y,z+sz)
          // `entry` tells portal.js what its close-up stands in for.
          tile.parts.push(...placed([
            entry('canopy',part(0,3.55,1.22,size,.28,2.77,0x212730,M.METAL)),
            entry('strip',part(0,3.391,2.31,size-.12,.06,.065,0xffd697,M.GLOW)),
            entry('front',part(0,1.72,.24,3.35,3.44,.15,0x13181b,M.GLASS,ID,'box',3)),
            entry('front',part(0,1.71,.35,.078,3.44,.064,0x636c6d,M.METAL)),
            entry('front',part(-.13,1.46,.42,.056,.71,.085,0xc6bb9d,M.METAL)),
            entry('front',part(.13,1.46,.42,.056,.71,.085,0xc6bb9d,M.METAL))
          ],here,q))
          tile.parts.push(...placed([
            part(0,3.99,0,4.92,1.03,1.19,0x232e37,M.METAL),
            entry('canopy',{...part(0,3.737,2.52,5.08,.643,.18,0x1d282e,M.METAL),cosmetic:true}),
            entry('canopy',{...part(0,4.052,2.54,5.12,.038,.219,0xa79172,M.METAL),cosmetic:true}),
            part(0,3.739,2.626,3.067,.485,.017,0xffdb9e,M.SIGN,ID,'box',index%businesses.length)
          ],here,q))
        }
        if(!customFrontage && f===levels-1 && seed===2 && index%3!==0){
          const sign=(index%businesses.length)
          tile.parts.push(...placed([
            part(0,2.1,.55,6.15,1.73,.27,0x243241,M.METAL),
            part(-2.41,2.1,.7,.67,.67,.04,index%2?0xff8136:0x52dbff,M.GLOW,rot(0,0,.785)),
            part(.58,2.1,.7,4.23,.85,.025,0xeaf0ed,M.SIGN,ID,'box',sign)
          ],vec(x+sx,y,z+sz),q))
        }
      }
      if(outerX) panel(Math.sign(X)*(w*.5-.18),Z,dz,rot(0,Math.sign(X)*HALF_PI),j+1,nz)
      if(outerZ) panel(X,Math.sign(Z)*(d*.5-.18),dx,Z<0?rot(0,Math.PI):ID,i+1,nx)
      if(outerX&&outerZ)tile.parts.push({...part(x+Math.sign(X)*(w*.5-.16),y+H*.5,z+Math.sign(Z)*(d*.5-.16),
        .435,H,.435,style===4||style===2?shade:0x3e4955,M.METAL),pillar:true})
      if(col) tile.parts.push({...part(x+X,y+H*.5,z+Z,.67,H,.67,0x7d7772,M.CONCRETE),pillar:true})
      // Reinforced lobby columns flank each entrance. They are real members
      // of the load-bearing bay, visible from the street and individually hittable.
      if(f<=1 && tile.wall && !(outerX&&outerZ)) {
        const q=outerX?rot(0,Math.sign(X)*HALF_PI):Z<0?rot(0,Math.PI):ID
        const bx=outerX?Math.sign(X)*w*.5:X
        const bz=outerZ?Math.sign(Z)*d*.5:Z
        const column=placed([
          part(-2.02,H/2,.27,.68,H,.84,0xaca59c,M.CONCRETE),
          part(-2.02,H-.12,.33,.84,.24,1,0x636363,M.METAL),
          part(-2.02,.16,.28,.8,.32,.96,0x5c5955,M.CONCRETE),
        ],vec(x+bx,y,z+bz),q)
        column[0].pillar=true
        column[1].structural=column[2].structural=true
        tile.parts.push(...column)
      }
      tile.slab=part(x+X,y+H-.135,z+Z,dx-.01,.27,dz-.01,f===levels-1?ROOFS[index%4]:0x736d68,f===levels-1?M.ROOF:M.CONCRETE)
      row.tiles.push(tile)
      row.capacity+=strength
    }
    row.load=row.capacity
    row.slab=part(x,y+H-.135,z,w-.55,.27,d-.55,f===levels-1?ROOFS[index%4]:0x756f69,f===levels-1?M.ROOF:M.CONCRETE)
    b.rows.push(row)
  }
  b.crown=placed(roofParts(b,rng),vec(x,0,z))
  return b
}

// A slab, or what the stairwell of an open tower leaves of it.
function floor(result,b,row,slab){
  const pieces=pierced(b,row)&&slabPieces(slab,b.well)
  if(pieces)result.push(...pieces)
  else result.push(slab)
}

// One storey: what `partsOf` gives for each bay, and its floors.
export function rowParts(result,b,row,partsOf=tile=>tile.parts){
  for(const t of row.tiles) if(t.alive){
    result.push(...partsOf(t))
    if(row.scar)floor(result,b,row,t.slab)
  }
  if(!row.scar)floor(result,b,row,row.slab)
}

// `zone` names storeys that are drawn elsewhere, see close-facades.js.
export function intactParts(b, from=0, zone=null) {
  const result=[]
  for(let f=from; f<b.rows.length;f++)if(!zone||f<zone.from||f>=zone.to)rowParts(result,b,b.rows[f])
  if(!zone||zone.to<b.rows.length)result.push(...b.crown)
  return result
}

// The name plates face both directions. The short end wraps the pole so
// lettering on the reverse side also clears the bracket.
function streetSign(detail,slot,alongZ) {
  const width=.38+inscriptions[slot].length*.202
  const y=alongZ?3.34:3.78, center=.08-width*.5
  const mount=alongZ?vec(-.11,y,center):vec(center,y,-.11)
  detail.push(
    part(0,y,0,.203,.13,.203,STEEL,M.METAL,ID,'rod'),
    ...placed([
      part(0,0,0,width,.376,.049,0xbec9c5),
      part(0,0,0,width-.034,.342,.064,0x21775d),
      part(0,0,.041,width-.254,.29,.008,0xe4ebe2,M.SIGN,ID,'box',slot),
      part(0,0,-.041,width-.254,.29,.008,0xe4ebe2,M.SIGN,rot(0,Math.PI),'box',slot)
    ],mount,alongZ?Y90:ID)
  )
}

function streetLamp(hasArm,detail) {
  // A cast base, a pole that narrows in three lengths, and one swept bracket out
  // to a flat head. The head stays 3.1 m over the road, above its pool of light.
  const pole=0x3d484d, parts=[
    part(0,.34,0,.31,.68,.31,pole,M.METAL,ID,'drum'),
    part(0,2.3,0,.17,3.4,.17,pole,M.METAL,ID,'drum'),
    part(0,5.86,0,.128,3.75,.128,pole,M.METAL,ID,'drum'),
    link(vec(0,7.66,0),vec(-.62,8.13,0),.088,pole,M.METAL),
    link(vec(-.6,8.12,0),vec(-1.6,8.30,0),.078,pole,M.METAL),
    part(-2.15,8.27,0,1.16,.07,.07,pole,M.METAL,rot(0,0,.053)),
    part(-3.02,8.19,0,.84,.115,.30,0x59646a,M.METAL,ID,'trim'),
    part(-3.12,8.124,0,.52,.035,.22,0xffdfac,M.GLOW)
  ]
  detail.push(
    part(0,.045,0,.44,.09,.44,pole,M.METAL,ID,'drum'),
    part(0,.70,0,.25,.07,.25,0x505c62,M.METAL,ID,'drum'),
    part(0,4.0,0,.20,.07,.20,0x505c62,M.METAL,ID,'drum'),
    part(0,7.74,0,.15,.09,.15,0x505c62,M.METAL,ID,'drum'),
    part(-.158,.40,0,.012,.30,.13,0x2b3337,M.METAL),
    link(vec(0,7.05,0),vec(-1.05,8.20,0),.032,pole,M.METAL),
    part(-2.66,8.2,0,.24,.13,.17,0x505c62,M.METAL),
    part(-2.86,8.27,0,.10,.07,.10,0x20282c,M.METAL,ID,'drum')
  )
  // Only the lenses need to follow the live traffic phase. The recessed
  // black plates, bezels and sun shades are visible at street level.
  const signal=(x,y,z,spacing)=>{
    detail.push(part(x+.015,y,z,.031,spacing*3+.036,spacing+.057,0x252a2d))
    for(let i=0;i<3;i++){
      const height=y+(1-i)*spacing
      const lens=part(x,height,z,.26,.1,.26,0x202327,M.PLAIN,Z90,'drum',i)
      lens.signal=true
      parts.push(lens)
      detail.push(
        part(x-.012,height,z,.304,.044,.304,0x14191c,M.METAL,Z90,'drum'),
        part(x-.128,height+.145,z,.248,.028,.309,0x202528,M.METAL,rot(0,0,.106))
      )
    }
  }
  if(hasArm) {
    // The mast arm narrows toward its end like the pole.
    parts.push(part(0,6.52,-1.5,.125,.125,3.1,pole,M.METAL),part(0,6.52,-4.36,.094,.112,2.66,pole,M.METAL))
    detail.push(link(vec(0,7.36,0),vec(0,6.56,-3.0),.036,pole,M.METAL),part(0,6.52,-.02,.21,.24,.21,0x505c62,M.METAL,ID,'drum'))
    for(const z of [-2.7,-5.45]){
      parts.push(part(0,5.98,z,.48,1.19,.52,0xeaa236))
      detail.push(
        part(0,6.575,z,.232,.17,.22,STEEL,M.METAL),
        part(.244,5.98,z,.023,.97,.346,0xba7926,M.LOUVER)
      )
      signal(-.26,5.98,z,.34)
    }
    parts.push(part(0,4.52,0,.36,.78,.34,0x454d50,M.METAL))
    detail.push(part(-.18,4.52,0,.023,.66,.283,0x333b40,M.LOUVER))
  }else if(hasArm!==null){
    // At crossings without an overhead mast the same phases are visible
    // on a thinner unit strapped directly to the existing lamp post.
    parts.push(part(-.11,5.72,0,.411,.1,.99,0xeaa236,M.PLAIN,rot(-HALF_PI,-HALF_PI)))
    signal(-.177,5.72,0,.304)
  }
  return parts
}

function streets(city,rng) {
  const {fixed,props}=city
  fixed.push(part(0,-2.04,0,EDGE*2,4,EDGE*2,0x686663,M.CONCRETE))
  fixed.push(part(0,-.04,0,EDGE*2,.08,EDGE*2,0x67696f,M.ROAD))
  for(let i=-SIDE;i<=SIDE;i++) {
    for(let j=-SIDE;j<SIDE;j++) {
      for(const axis of [0,1]){
        const origin=axis?vec((j+.5)*PITCH,0,i*PITCH):vec(i*PITCH,0,(j+.5)*PITCH)
        const lines=[]
        for(const s of [-1,1]){
          lines.push(part(.16*s,.013,0,.105,.02,36,0xe3aa45,M.MARK))
          lines.push(part(6.78*s,.015,0,.11,.015,34,0xd3cfc6,M.MARK))
          lines.push(part(3.4*s,.015,-s*16.8,6.2,.015,.42,0xdad7d0,M.MARK))
          for(let t=-3;t<=3;t++) lines.push(part(3.35*s,.015,t*4.4,.15,.02,2.4,0xd0cec6,M.MARK))
          for(let k=-6;k<=6;k++) lines.push(part(k*1.05,.02,s*18.95,.58,.02,2.74,0xe3ded3,M.MARK))
        }
        lines.push(part(-1.8,.02,7.3,.81,.04,.81,0x32353a,M.VENT,ID,'drum'))
        fixed.push(...placed(lines,origin,axis?Y90:ID))
      }
    }
    for(const s of [-1,1]){
      // Return the parapet around each bridge mouth. The two approach
      // lanes and the service strips share the same unobstructed width.
      for(const axis of [0,1]){
        const opening=i*PITCH===(axis===0?s*roads[s===1?3:1]:-s*roads[s===1?2:0])
        const len=opening?PITCH/2-7.5:PITCH
        for(const half of opening?[-1,1]:[0]){
          const across=i*PITCH+half*(7.5+len/2),along=s*(EDGE-.4)
          fixed.push(part(axis?across:along,.15,axis?along:across,axis?len:.64,.65,axis?.64:len,0x999994,M.CONCRETE))
        }
      }
    }
  }
  for(let i=-SIDE;i<SIDE;i++)for(let j=-SIDE;j<SIDE;j++){
    const x=(i+.5)*PITCH,z=(j+.5)*PITCH
    fixed.push(part(x,.095,z,41.8,.25,41.8,0xb4ada4,M.PAVING))
    for(let k=0;k<4;k++){
      const q=rot(0,k*HALF_PI), origin=vec(x,0,z)
      const location=(dx,dz)=>vec(dx,.21,dz).applyQuaternion(q).add(origin)
      const tile=[
        part(-20.7,.18,0,.38,.16,41.48,0xbcb8b1,M.CONCRETE),
        part(-20.96,.03,0,.14,.04,41.72,0x363636),
        part(-21.18,.023,7,.37,.98,.024,0x41474c,M.LOUVER,X90),
        part(-20.895,.12,7,.029,.127,1.046,0x191c1e)
      ]
      for(const sign of [-1,1])tile.push(part(-20.49,.24,18.95*sign,.6,2.38,.06,0xb57b45,M.LOUVER,X90))
      fixed.push(...placed(tile,origin,q))
      const add=(p,parts,s,kind,detail)=>{
        const offset=vec(0,-s.y/2,0)
        const prop={p:p.sub(offset),q,s,kind,parts:placed(parts,offset)}
        if(detail)prop.streetDetail=placed(detail,offset)
        props.push(prop)
      }
      const detail=[], lamp=streetLamp((i+j+k)%2===0,detail)
      // Opposite corners share the same intersection coordinates and names.
      const ix=i+Number(k>=2), iz=j+Number(k===1||k===2)
      if(k%2===0||Math.abs(ix)===SIDE&&Math.abs(iz)===SIDE){
        streetSign(detail,16+SIDE+iz,k%2===1)
        streetSign(detail,25+SIDE+ix,k%2===0)
      }
      add(location(-20,-18.5),lamp,vec(.46,8,.46),'lamp',detail)
      for(let a=-1;a<=1;a++){
        if(rng()<.21) continue
        const tz=a*10+rng()*1.5,tx=-18.7
        const size=.66+rng()*.52
        add(location(tx,tz),tree(rng,size),vec(.54,5.5*size,.54),'tree')
      }
      if(rng()>.3) {
        const parts=[part(0,.45,0,.78,.9,.78,0x3e4949,M.LOUVER,ID,'drum'),part(0,.94,0,.79,.12,.79,DARK,M.METAL,ID,'drum')]
        add(location(-18.9,14),parts,vec(.78,1,.78),'bin',[
          part(0,1.002,0,.59,.017,.59,0x101719,M.PLAIN,ID,'drum'),
          part(0,.829,0,.796,.05,.796,0x707b70,M.METAL,ID,'drum'),
          part(0,.077,0,.807,.099,.807,0x2d3536,M.METAL,ID,'drum')
        ])
      }
    }
  }
  // The waterfront plaza is an open takeoff and landing space.
  const center=vec(28,0,84)
  for(const s of [-1,1]) {
    const plaza=[
      part(11*s,.56,0,2.74,.81,25,0x958b7c,M.CONCRETE),
      part(11*s,1.0,0,2.36,.21,24.6,0x3a2f26,M.BARK),
      part(0,.42,s*12,12,.46,1.5,0xd4c4a6,M.CONCRETE)
    ]
    // Ground cover, clipped level: leaves on top of the bed and over its edge.
    for(let i=0;i<21;i++)for(const t of [-1,1])
      plaza.push(part(11*s+t*.59,1.1,(i-10)*1.17,1.18,.40,1.17,0x546434,M.GRASS,rot(0,(i+t&2)*TAU/4),'cover',FAR_PLANT))
    fixed.push(...placed(plaza,center))
    for(let a=-1;a<=1;a++)props.push({
      kind:'tree',p:center.clone().add(vec(11*s,3.8,8*a)),s:vec(.54,5.5,.54),q:ID,
      parts:placed(tree(rng,1),vec(0,-2.75,0))
    })
  }
  fixed.push(part(center.x,.38,center.z,12,.46,12,0x9ca6a6,M.CONCRETE,ID,'drum'))
  fixed.push(part(center.x,.6,center.z,11.3,.2,11.3,0x477786,M.GLASS,ID,'drum'))
  for(let i=0;i<3;i++){
    // The further one leans, the lower its middle, so that all feet stay in the pool.
    const q=rot(.3*i,.16,-.35),middle=vec(0,4.4,0).applyQuaternion(q).y
    props.push({
      kind:'sculpture',p:vec(center.x+(i-1)*1.86,.45+middle,center.z),s:vec(1.35,8.8,1.35),q,
      parts:placed([sail(8.8,vermilion,.55)],vec(0,-4.4,0))
    })
  }
}

function bridges(city) {
  city.bridges=[]
  city.boats=boatParts()
  const fixed=city.fixed
  // The sea reaches to where the haze hides it, seen from the summit too.
  fixed.push(part(0,-3.65,0,26000,.1,26000,0x466573,M.WATER),...quayParts())
  // Local -Z points toward the far shore, whose blocks come from far-shore.js.
  for(let k=0;k<4;k++){
    const shore=[], road=roads[k]
    const box=(x,y,z,w,h,d,c,mat=M.PLAIN,seed=0,shape='box')=>
      shore.push(part(x,y,-z,w,h,d,c,mat,ID,shape,seed))
    // Continue the sea wall under the projecting corner rails instead of
    // leaving the ends of the parapet suspended over open water.
    box(0,-2.58,EDGE+.6,EDGE*2,4.84,2,0x645f59)
    box(EDGE+6,-2.57,EDGE+6,21,5,21,0x988d7e)
    box(EDGE+16,-2.65,EDGE+8,4,4.53,27,0x665f58)
    if(road!==null)city.bridges.push(createBridge(k,road))
    fixed.push(...placed(shore,vec(),rot(0,k*HALF_PI)),...farShore(k,road))
  }
}

export function district({expanded=true,areas=false}={}) {
  const rng=seeded(7085)
  // `structures` and `parked` are filled by the builders of the districts on
  // the shores, see areas/kit.js. `areas` names those that have been built.
  const city={fixed:[],towers:[],props:[],landmarks:[],structures:[],sectors:[],parked:[],places:[],areas:[],expanded}
  for(let j=0;j<6;j++)for(let i=0;i<6;i++) {
    let n=buildingHeights[j][i]
    if(!n)continue
    let x=(i-2.5)*PITCH,z=(j-2.5)*PITCH
    let style=(i*8+j*7+Math.floor(rng()*6))%6
    if(n>22)style=seededChoice(rng,[0,1,3,5])
    if(i===3&&j===3) style=0
    if(i===4&&j===3) style=4
    if(i===2&&j===2) style=2
    if(i===4&&j===4) style=1
    const nx=n>=20?6:rng()>.6?6:5, nz=rng()>.56?6:5
    const b=makeTower(x,z,nx,nz,n,style,rng,city.towers.length)
    city.towers.push(b)
  }
  waterfront(city,makeTower)
  streets(city,rng)
  park(city,tree,rng)
  furniture(city)
  dressStreets(city)
  bridges(city)
  outerRoads(city,areas)
  if(expanded)northbank(city,makeTower,tree,streetLamp,streetSign)
  petrolStations(city)
  openSlips(city)
  if(expanded&&(areas===true||areas?.includes?.('rail')))viaduct(city)
  if(expanded&&(areas===true||areas?.includes?.('reservoir')))stillwater(city)
  if(expanded&&areas){
    substations(city)
    buildAreas(city,areas,{makeTower,dressBuilding,tree,streetLamp,streetSign})
  }
  for(const b of city.towers)fitRoof(b)
  return city
}
