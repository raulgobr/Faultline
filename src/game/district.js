import { vec, rot, part, link, placed, seeded, seededChoice, suiteAddress, H, ID, PITCH, SIDE, EDGE, MAT as M } from './common.js'
import { businesses, inscriptions } from './labels.js'
import { waterfront, park, furniture } from './boroughs.js'
import { northbank } from './northbank.js'
import {roads} from './harbor.js'
import {createBridge} from './bridge-model.js'

const GLASS = [0x537487,0x44627a,0x3c5965,0x637886,0x546979,0x83969a]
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
  const box=(x,dy,z,sx,sy,sz,c,m=M.CONCRETE,q,shape)=>parts.push(part(x,y+dy,z,sx,sy,sz,c,m,q,shape))
  const trim=style===2||style===4 ? 0xb4ada4 : STEEL
  for(const s of [-1,1]) {
    box(0,.31,s*(d/2-.16),w,.75,.32,trim)
    box(s*(w/2-.16),.31,0,.32,.75,d,trim)
    box(0,.71,s*(d/2-.16),w+.08,.08,.42,0x858688,M.METAL)
    box(s*(w/2-.16),.71,0,.42,.08,d,0x858688,M.METAL)
  }
  const mainH=1.5+rng()*2.2+(style===4?5:style===3?2.85:0)
  const span=style===4?.65:style===0?.33:.47
  box(-w*.1,mainH*.5,.1*d,w*span,mainH,d*.37,0x898789,M.LOUVER)
  box(-w*.1,mainH+.1,.1*d,w*(span+.01),.2,d*.38,0xc0bcb2)
  box(-w*.1,mainH+1,.1*d,w*.25,1.9,d*.24,ROOF,M.LOUVER)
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
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3
      parts.push(link(vec(-w*.1,y+t+mastHeight*.56,.1*d),vec(-w*.1+Math.cos(a)*4,y+t-1.6,.1*d+Math.sin(a)*3),.045,STEEL))
    }
  }
  for(const s of [-1,1]) {
    for(let i=-1;i<=1;i++) {
      const x=w*.31, z=i*3.4
      if (s<0) {
        box(x,.8,z,2.4,1.48,2.86,0xb5b7b2,M.LOUVER)
        box(x,1.57,z,2.24,.1,2.7,0xa7a6a1)
        box(x,1.64,z,1.85,.1,1.85,0x353942,M.VENT,ID,'drum')
        box(x,1.69,z,.39,.2,.39,0xa2a4a1,M.METAL,ID,'drum')
      } else {
        box(i*2.7,.45,-d*.34,2.48,.9,1.55,0x949491,M.LOUVER)
      }
    }
    box(w*.2+s*.3,.34,0,.24,.24,d*.69,0xbdb6a9,M.METAL,X90,'rod')
  }
  return parts
}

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
      const col=(i===1||i===nx-2)&&(j===1||j===nz-2)
      const strength=outerX&&outerZ?2.4:col?2:outerX||outerZ?1:.35
      const tile={i,j,p:vec(x+X,y+H/2,z+Z),strength,alive:true,parts:[],wall:outerX||outerZ}
      const panel=(sx,sz,size,q,seed)=>{
        const corner=outerX&&outerZ
        const inset=corner?.18:0
        const ax=sz===Z?sx:sx-Math.sign(sx)*inset
        const az=sx===X?sz:sz-Math.sign(sz)*inset
        const pane=part(x+ax,y+H/2,z+az,size-2*inset,H,.36,shade,M.FACADE+style,q,'box',f+seed/100)
        pane.suite=suiteAddress(b,i,j,sz===Z)
        tile.parts.push(pane)
        if(style===2||style===3||style===4||style===5) {
          const rib=style===4?.49:style===3?.28:.123
          const upright=part(x+sx,y+H/2,z+sz,rib,H,style===5?1.39:.93,style===3?0x989d9a:shade,M.CONCRETE,q)
          upright.pillar=true
          tile.parts.push(upright)
        }
        if((style===0&&f%6===5)||(style===4&&f%5===0)||style===1||f===0){
          const cornice=style===4?0xb9ae9d:style===1?0xc0bdb4:0x49525b
          tile.parts.push(part(x+sx,y+3.89,z+sz,size,.235,style===4?1.4:.88,cornice,M.METAL,q))
        }
        if(!customFrontage&&f===0&&seed===3) {
          const here=vec(x+sx,y,z+sz)
          tile.parts.push(...placed([
            part(0,3.55,1.22,size,.28,2.77,0x212730,M.METAL),
            part(0,3.391,2.31,size-.12,.06,.065,0xffd697,M.GLOW),
            part(0,1.72,.24,3.35,3.44,.15,0x13181b,M.GLASS,ID,'box',3),
            part(0,1.71,.35,.078,3.44,.064,0x636c6d,M.METAL),
            part(-.13,1.46,.42,.056,.71,.085,0xc6bb9d,M.METAL),
            part(.13,1.46,.42,.056,.71,.085,0xc6bb9d,M.METAL)
          ],here,q))
          tile.parts.push(...placed([
            part(0,3.99,0,4.92,1.03,1.19,0x232e37,M.METAL),
            {...part(0,3.737,2.52,5.08,.643,.18,0x1d282e,M.METAL),cosmetic:true},
            {...part(0,4.052,2.54,5.12,.038,.219,0xa79172,M.METAL),cosmetic:true},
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
      if(outerX) panel(Math.sign(X)*(w*.5-.18),Z,dz,rot(0,Math.sign(X)*HALF_PI),j+1)
      if(outerZ) panel(X,Math.sign(Z)*(d*.5-.18),dx,Z<0?rot(0,Math.PI):ID,i+1)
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
      tile.slab=part(x+X,y+H-.135,z+Z,dx-.01,.27,dz-.01,f===levels-1?0x92908c:0x736d68,f===levels-1?M.ROOF:M.CONCRETE)
      row.tiles.push(tile)
      row.capacity+=strength
    }
    row.load=row.capacity
    row.slab=part(x,y+H-.135,z,w-.55,.27,d-.55,f===levels-1?0x92908c:0x756f69,f===levels-1?M.ROOF:M.CONCRETE)
    b.rows.push(row)
  }
  b.crown=placed(roofParts(b,rng),vec(x,0,z))
  return b
}

export function intactParts(b, from=0) {
  const result=[]
  for(let f=from; f<b.rows.length;f++){
    const row=b.rows[f]
    for(const t of row.tiles) if(t.alive){
      result.push(...t.parts)
      if(row.scar)result.push(t.slab)
    }
    if(!row.scar)result.push(row.slab)
  }
  result.push(...b.crown)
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
  const pole=0x46525b, parts=[
    part(0,.39,0,.37,.76,.37,pole,M.METAL,ID,'rod'),
    part(0,3.8,0,.15,7.44,.15,pole,M.METAL,ID,'rod'),
    link(vec(0,7.3,0),vec(-1.1,8.05,0),.14,pole,M.METAL),
    part(-2.01,8.05,0,1.96,.14,.12,pole,M.METAL),
    part(-3.1,8,0,1.24,.19,.54,STEEL,M.METAL),
    part(-3.1,7.88,0,1,.08,.37,0xffdfac,M.GLOW)
  ]
  detail.push(
    part(0,.068,0,.45,.125,.45,pole,M.METAL,ID,'rod'),
    part(0,.752,0,.398,.087,.398,STEEL,M.METAL,ID,'rod'),
    part(-.164,.42,0,.025,.398,.162,0x30393d,M.METAL),
    part(-3.1,7.909,0,1.164,.052,.458,0x20292d,M.METAL)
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
    parts.push(part(0,6.52,-2.8,.14,.14,5.72,pole,M.METAL))
    detail.push(link(vec(0,7.36,0),vec(0,6.53,-3.28),.056,pole,M.METAL,'box'))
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
  }else{
    // At crossings without an overhead mast the same phases are visible
    // on a thinner unit strapped directly to the existing lamp post.
    parts.push(part(-.11,5.72,0,.411,.1,.99,0xeaa236,M.PLAIN,rot(-HALF_PI,-HALF_PI)))
    signal(-.177,5.72,0,.304)
  }
  return parts
}

function tree(rng,scale) {
  const s=scale
  const polar=(a,r,y)=>vec(Math.sin(a)*r*s,y*s,Math.cos(a)*r*s)
  // Keep the six existing rods and the same ten branch draws from the
  // district seed. Each bough bends and narrows inside its own crown.
  const yaw=rng()*Math.PI*2
  const foot=vec(0,-.06*s,0),fork=polar(yaw+1,.05+rng()*.074,3.23)
  const tip=polar(yaw-.56,.21+rng()*.26,4.54+rng()*.45)
  const p=[link(foot,fork,.302*s,0x786656,M.BARK),link(fork,tip,.195*s,0x796655,M.BARK)]
  const limbs=[]
  for(const sign of [-1,1]){
    const a=yaw+sign*(1.26+rng()*.53),reach=1.09+rng()*.36,lift=rng()*.48
    const base=foot.clone().lerp(fork,.85+.064*sign)
    const bend=polar(a+.21*sign,reach*.48,3.38+lift+.18*sign)
    const end=polar(a,reach,4.06+lift+.18*sign)
    p.push(link(base,bend,.156*s,0x7d6855,M.BARK),link(bend,end,.09*s,0x796455,M.BARK))
    limbs.push({a,reach,lift})
  }
  const shade=seededChoice(rng,[0x567747,0x8c8a47,0x698749,0x808649,0x587843,0x85743f])
  // Two intersecting sprays carry the silhouette at long range. A
  // sloped cap and two smaller side clusters break up the close outline.
  for(let j=0;j<5;j++){
    const tilt=rng(),twist=rng()-.5,seed=rng()*4
    let c,q,width,height,depth
    if(j<2){
      c=polar(yaw+j*Math.PI,.095,5.27+.21*twist)
      q=rot(-.075-.126*tilt,yaw+j*1.63+.26*twist,.31*twist)
      width=5.79+.56*tilt;height=5.91+.51*twist;depth=.96
    }else if(j===2){
      c=polar(yaw-.56,.24,5.91+.28*tilt)
      q=rot(-1.18-.27*tilt,yaw+.93,.9*twist)
      width=5.31;height=5.01;depth=.93
    }else{
      const {a,reach,lift}=limbs[j-3]
      c=polar(a,reach*.85,4.28+lift+.23*twist)
      q=rot(.14+tilt*.22,a+.44*twist,twist*.86)
      width=4.08+.41*tilt;height=3.96+.48*twist;depth=.96
    }
    p.push(part(c.x,c.y,c.z,width*s,height*s,depth,shade,M.TREE,q,'leaf',seed))
  }
  return p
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
        const opening=axis===0?i*PITCH===s*roads[s===1?3:1]:s===-1&&i*PITCH===roads[0]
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
        fixed.push(...placed([part(tx,.23,tz,1.86,.05,1.86,0x51534d,M.VENT)],origin,q))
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
      part(11*s,1.08,0,2.36,.37,24.6,0x546434,M.BARK),
      part(0,.42,s*12,12,.46,1.5,0xd4c4a6,M.CONCRETE)
    ]
    fixed.push(...placed(plaza,center))
    for(let a=-1;a<=1;a++)props.push({
      kind:'tree',p:center.clone().add(vec(11*s,3.8,8*a)),s:vec(.54,5.5,.54),q:ID,
      parts:placed(tree(rng,1),vec(0,-2.75,0))
    })
  }
  fixed.push(part(center.x,.38,center.z,12,.46,12,0x9ca6a6,M.CONCRETE,ID,'drum'))
  fixed.push(part(center.x,.6,center.z,11.3,.2,11.3,0x477786,M.GLASS,ID,'drum'))
  for(let i=0;i<3;i++)props.push({
    kind:'sculpture',p:vec(center.x+(i-1)*1.86,4.85,center.z),s:vec(1.35,8.8,1.35),q:rot(.3*i,.16,-.35),
    parts:[part(0,0,0,1.35,8.8,1.35,0xdb7133,M.METAL)]
  })
}

// The integer material variant also selects a wall texture in the software
// renderer. The fractional part gives each lot its own bay and floor spacing.
const shoreFinishes=[
  [0x476879,0x354f60,0x49616c,0x41586b],
  [0x727d84,0x9a9891,0x89857d,0x86939b],
  [0xd6c4a4,0xab9b82,0xb7ac9a,0xc0ad90],
  [0x8b5642,0x755347,0x9b6b51,0x856254],
  [0xa69f94,0x8d8982,0x94897c,0xc0b5a6],
  [0x586e7b,0x566776,0x476875,0x788987]
]
const lowRise=[1,2,3,3,4],office=[0,0,1,2,3,4,5],highRise=[0,0,1,2,5,5]
function shoreTower(box,x,z,w,d,height,row,crown,rng){
  const landmark=crown>=0
  const family=landmark?[2,5,0,4][crown]:
    seededChoice(rng,height<55?lowRise:height<113?office:highRise)
  const tint=seededChoice(rng,shoreFinishes[family]),seed=family+.015+rng()*.97
  const stepped=landmark?crown!==1:row<6&&height>81&&rng()<(family===2?.77:.43)
  // The deep rows have wider lots to keep the instance count down. A
  // slender tower need not fill a whole block just because it is far away.
  const lot=seed-family
  if(row>=5&&height>90){
    w*=.61+.32*lot
    d*=.78+.18*lot
  }
  // Street-facing wings and setback terraces share a footprint. Every
  // lower mass reaches slightly below the quay to close the bottom edge.
  if(!landmark&&!stepped&&row<5&&height>52&&rng()<.23){
    const side=rng()<.5?1:-1, wing=w*(.24+.12*rng()), h=height*(.43+.32*rng())
    box(x+side*(w-wing)*.5,h*.5-.2,z+d*.05,wing,h+.4,d*.8,tint,M.FAR,seed)
    x-=side*wing*.5
    w-=wing
  }
  const top=stepped?height*(.66+.17*rng()):height
  box(x,top*.5-.2,z,w,top+.4,d,tint,M.FAR,seed)
  if(stepped){
    const nw=w*(.63+.16*rng()),nd=d*(.64+.18*rng())
    x+=(w-nw)*(rng()-.5)*.81
    z+=(d-nd)*(rng()-.5)*.81
    w=nw
    d=nd
    box(x,(top+height)*.5,z,w,height-top,d,tint,M.FAR,seed)
  }
  if(!landmark){
    if(row<5&&height>43&&rng()<.63){
      const ox=x+(rng()-.5)*w*.36,oz=z+(rng()-.5)*d*.32
      const h=2.3+rng()*5.4
      box(ox,height+h*.5,oz,w*(.29+.26*lot),h,d*(.29+.19*lot),ROOF)
      if(height>93&&rng()<.46){
        box(ox,height+h+.65,oz,w*.24,1.3,d*.28,STEEL)
        const pole=6+rng()*13
        box(ox,height+h+1.3+pole*.5,oz,.6,pole,.6,STEEL)
      }
    }else if(row===0&&height<=43&&lot<.32){
      // Low stair heads and a few offset elevator overruns pick out
      // the roof edges above the line of warehouses on the quay.
      box(x+w*.18,height+1.9,z+d*.09,w*.19,3.8,d*.23,STEEL)
    }else if(row<=5&&height>124&&lot>.4){
      box(x-w*.13,height+5,z,w*.64,10,d*.73,0x69757c)
    }
    return
  }
  // The principal roofs should remain identifiable in silhouette, including
  // when their lower tiers disappear behind the foreground buildings.
  const rise=17+rng()*13
  if(crown===0){
    box(x,height+rise*.5,z,w*.67,rise,d*.67,tint,M.FAR,seed)
    box(x,height+rise+8,z,w*.57,16,d*.53,0xab9a84,M.PLAIN,0,'cabin')
    box(x,height+rise+19,z,w*.25,6,d*.24,0x917d61)
    box(x,height+rise+26,z,w*.13,8,d*.14,0xb3a99b)
    box(x,height+rise+40,z,1.41,36,1.41,STEEL)
    box(x,height+rise+58.2,z,.86,.55,.86,0xd95634,M.GLOW)
  }else if(crown===1){
    // Paired glazed fins rise past a recessed mechanical floor.
    box(x,height+4,z,w*.9,8,d*.86,ROOF)
    for(const s of [-1,1]){
      const h=rise*(s>0?1.18:.82)
      box(x+s*w*.41,height+h*.5,z,w*.18,h,d*.96,tint,M.FAR,seed)
      box(x+s*w*.41,height+h+.65,z,w*.18,1.3,d*.96,0xb2b1ab)
    }
  }else if(crown===2){
    box(x+w*.16,height+rise*.5,z,w*.54,rise,d*.84,tint,M.FAR,seed)
    box(x-w*.24,height+rise*.22,z,w*.26,rise*.44,d*.68,tint,M.FAR,seed)
    box(x+w*.27,height+rise+5,z,w*.24,10,d*.59,0x697781)
    box(x+w*.31,height+rise+21,z,1.22,22,1.22,STEEL)
  }else{
    box(x,height+6,z,w*.79,12,d*.76,tint,M.FAR,seed)
    box(x,height+16,z,w*.58,8,d*.56,0xb8aa98)
    box(x,height+27,z,w*.41,14,d*.41,0x596765,M.PLAIN,0,'cabin')
    box(x,height+38,z,w*.16,8,d*.16,0x716451)
  }
}

function bridges(city) {
  city.bridges=[]
  const fixed=city.fixed
  fixed.push(part(0,-3.65,0,4100,.1,4100,0x466573,M.WATER))
  // Local -Z points toward the far shore. Each section occupies a quadrant
  // of the skyline so the corners meet without crossing building footprints.
  for(let k=0;k<4;k++){
    const rng=seeded(319013+7919*k)
    const shore=[], road=roads[k]
    const box=(x,y,z,w,h,d,c,mat=M.PLAIN,seed=0,shape='box')=>
      shore.push(part(x,y,-z,w,h,d,c,mat,ID,shape,seed))
    // Continue the sea wall under the projecting corner rails instead of
    // leaving the ends of the parapet suspended over open water.
    box(0,-2.58,EDGE+.6,EDGE*2,4.84,2,0x645f59)
    box(EDGE+6,-2.57,EDGE+6,21,5,21,0x988d7e)
    box(EDGE+16,-2.65,EDGE+8,4,4.53,27,0x665f58)
    if(road!==null)city.bridges.push(createBridge(k,road))

    const bank=shore.length
    // Stagger the bulkheads, warehouse sheds, ferry piers and breakwaters.
    // The long inland blocks share a low base extending into the haze.
    box(0,-2.6,1030,k%2?880:3240,5,1180,0x535454)
    for(let i=-5;i<=5;i++){
      const x=i*79,front=394+rng()*32
      box(x,-2.46,front*.5+221,79,5,442-front,0x8c8275)
      const slip=x+(i%2?24:-25), len=20+30*rng()
      if(Math.abs(slip)<385&&(road===null||Math.abs(road-slip)>20)){
        box(slip,-2.1,front-len*.5,12,4.2,len+1,0x9a8b78)
        if((i+k)%3===0){
          box(slip,2.6,front-len*.45,9,5.3,len*.68,0x8e7563,M.FAR,3+rng())
          box(slip,5.56,front-len*.45,10,.65,len*.7,0x6a7074)
        }else if(i%2){
          box(slip+9,-2.63,front-len,30,4.64,4,0x625f54)
        }
      }
      for(const s of [-1,1]){
        const bx=x+s*18
        if(Math.abs(bx)>395||road!==null&&Math.abs(road-bx)<25)continue
        const h=7+Math.floor(rng()*6)*3.7
        const style=rng()<.6?3:4
        box(bx,h*.5,front+12,29+rng()*5,h,19,seededChoice(rng,shoreFinishes[style]),M.FAR,style+rng())
      }
    }

    // Deep rows use wider blocks for low-cost silhouettes in the haze.
    // Group the tall buildings around local commercial centres, with a mix
    // of flat glass roofs, stepped stone crowns and narrow broadcast spires.
    const centres=[[-3,5],[-5,2],[-2,6],[-4,3]][k]
    const crowns=[[2,0],[1,3],[0,2],[3,1]][k]
    const rows=[[470,43],[526,45],[587,48],[657,53],[736,61],[830,72],
      [948,88],[1096,106],[1286,129],[1498,159]]
    for(let r=0;r<rows.length;r++){
      const [distance,pitch]=rows[r], count=Math.floor(distance/pitch)-1
      for(let i=-count;i<=count;i++){
        const x=i*pitch+(rng()-.5)*pitch*.13
        const z=distance+(rng()-.5)*pitch*.17
        if(road!==null&&r<3&&Math.abs(x-road)<pitch*.5+8)continue
        const centre=Math.min(Math.abs(i-centres[0]),Math.abs(i-centres[1]))
        const peak=Math.max(0,1-centre*.22-Math.abs(r-3)*.125)
        const spire=r===3&&centre===0
        const crown=crowns[i<0?0:1]
        const height=spire?[202,164,217,178][crown]+48*rng():r===0?17+rng()*31:
          25+peak*73+Math.pow(rng(),1.7)*(r>5?128:76)+rng()*27
        const w=pitch*(.55+rng()*.27),d=pitch*(.7+rng()*.31)
        shoreTower(box,x,z,w,d,height,r,spire?crown:-1,seeded(761613+k*53887+r*2671+i*113))
      }
    }
    // Fill each diagonal once where the two grids meet.
    for(const [z,w] of [[504,42],[598,31],[689,39],[778,27],[913,65],[1040,54],[1145,86],[1350,92]]){
      const h=35+rng()*(z<750?84:132)
      shoreTower(box,z,z,w,w,h,z<750?3:7,-1,seeded(45647+z*13+k*7121))
    }
    // Leave the channels, new shoreline and ferry platforms in the
    // playable world. Move complete city blocks, including every roof.
    const shift=k===0?408:k===2?0:150
    for(let i=bank;i<shore.length;i++)shore[i].p.z-=shift
    if(k===1||k===3){
      // Outer ferry terminals continue into the distant port, beyond
      // the end of the player-accessible loading pier.
      box(road,-2.36,511,44,4.72,98,0x766f64,M.CONCRETE)
      box(road,.022,511,15,.04,98,0x323940)
      for(const side of [-1,1]){
        box(road+10.7*side,.10,511,6.42,.20,98,0x978d7b,M.CONCRETE)
        for(let i=0;i<5;i++){
          const x=road+side*9.36,z=466+16*i
          box(x,3.8,z,.18,7.6,.18,0x323e48,M.METAL)
          box(x-side*.81,7.55,z,1.96,.14,.26,0x555f63,M.METAL)
          box(x-side*1.7,7.48,z,.73,.11,.44,0xffddb4,M.GLOW)
          box(road+side*.17,.064,z,.10,.01,16,0xe2af43)
        }
        for(let i=0;i<4;i++)box(road+side*16,-.28,466+i*13,1.62,1.11,1.82,0x292d30,M.METAL)
        box(road+side*16,3.12,483,7.31,6.24,21,0x835b40,M.FAR,3.41)
        box(road+side*16,6.29,483,7.85,.29,21.8,0x505751,M.METAL)
      }
    }
    fixed.push(...placed(shore,vec(),rot(0,k*HALF_PI)))
  }
}

export function district({expanded=true}={}) {
  const rng=seeded(7085)
  const city={fixed:[],towers:[],props:[],landmarks:[],expanded}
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
  bridges(city)
  if(expanded)northbank(city,makeTower,tree,streetLamp,streetSign)
  return city
}
