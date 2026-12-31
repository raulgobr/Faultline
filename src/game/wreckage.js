import { H, MAT, SHOT_OUT, UP, vec, rot, part, link, seeded } from './common.js'

const iron=0x53463f, steel=0x777677, soot=0x494442, aggregate=0x978e81
const sides=[[-1,0],[1,0],[0,-1],[0,1]]

// Detail geometry is stored on the surviving tile. Removing or rotating a
// section carries all of its damaged edges with it. These small features never
// block a shot or affect the load-bearing model.
function scar(tile,part) {
  part.detail=true
  if(part.mat===MAT.METAL && Math.min(part.s.x,part.s.z)>.1)part.structural=true
  // Nobody gets stuck on a sliver of glass or a bent bar.
  if(part.mat===MAT.GLASS||part.shape==='rod')part.splinter=true
  tile.parts.push(part)
}

// Record the edge that took the shock on surviving glazing. Leave the
// storey and material parameters alone for collision and CPU rendering.
function crack(tile,hole){
  for(const a of tile.parts){
    if(a.mat<MAT.FACADE||a.mat>=MAT.ROOF||a.glassEdge&&a.glassEdge<SHOT_OUT)continue
    const delta=hole.p.clone().sub(tile.p).applyQuaternion(a.q.clone().invert())
    if(Math.abs(delta.z)>1)continue
    a.glassEdge=Math.abs(delta.y)>1?(delta.y<0?3:4):(delta.x<0?1:2)
  }
}
function lip(b,tile,normal,rng) {
  const edge=tile.slab.p.clone().addScaledVector(normal,tile.slab.s.x*.49)
  const tangent=vec(-normal.z,0,normal.x)
  const where=(across,out,up)=>edge.clone().addScaledVector(tangent,across)
    .addScaledVector(normal,out).addScaledVector(UP,up)
  for(const s of [-1,1]){
    const p=where(s*1.25,rng()*.22,rng()*.16-.1)
    scar(tile,part(p.x,p.y,p.z,1.9+rng()*1.7,.3+rng()*.6,.5+rng()*1.2,
      rng()<.5?aggregate:0xb4a896,MAT.WALL,rot(rng()*.3,normal.x*1.57,rng()*.27-.13),s<0?'rock':'glass'))
    const near=where(s*rng()*2.2,-.18,.0)
    const tip=near.clone().addScaledVector(normal,.63+rng()*1.14).addScaledVector(UP,.24-rng()*1.1)
    scar(tile,link(near,tip,.055+rng()*.08,iron,MAT.METAL))
  }
  if(tile.wall) {
    // Torn aluminum frame left at the edge of a broken glass bay.
    const outward=Math.sign((tile.p.x-b.x)*tangent.x+(tile.p.z-b.z)*tangent.z)
    if(!outward)return
    const corner=where(outward*2.39,-.06,-.12)
    const end=corner.clone().addScaledVector(normal,rng()*.91).addScaledVector(UP,-.65-rng()*2.2)
    scar(tile,link(corner,end,.13,steel,MAT.METAL,'box'))
  }
}

function snappedUpright(b,tile,direction,rng) {
  const pos=tile.p.clone().addScaledVector(UP,H*.5*direction)
  if(tile.i===0 || tile.i===b.nx-1)pos.x+=Math.sign(tile.p.x-b.x)*(b.dx*.5-.25)
  else if(tile.j===0 || tile.j===b.nz-1)pos.z+=Math.sign(tile.p.z-b.z)*(b.dz*.5-.25)
  const height=(.35+rng()*1.46)*direction
  const joint=pos.clone().add(vec((rng()-.5)*.4,height,(rng()-.5)*.4))
  const tip=joint.clone().add(vec(rng()*1.4-.7,direction*(.28+rng()*1.24),rng()-.5))
  scar(tile,link(pos,joint,.17+rng()*.14,soot,MAT.METAL,'box'))
  scar(tile,link(joint,tip,.095,iron,MAT.METAL))
  if(tile.wall) {
    const p=pos.lerp(joint,.21)
    const yaw=tile.i===0||tile.i===b.nx-1?1.57:0
    scar(tile,part(p.x,p.y,p.z,.8+rng()*2.4,.28+rng()*.87,.2,0x596167,MAT.GLASS,
      rot(rng()*.28,yaw,rng()*.46-.23),'glass'))
  }
}

export function scars(b,broken) {
  for(const t of broken) {
    const f=Math.floor((t.p.y-b.base)/H)
    const rng=seeded(b.index*10000+f*160+t.i*12+t.j)
    for(const [x,z] of sides) {
      const i=t.i+x,j=t.j+z
      if(i<0 || j<0 || i>=b.nx || j>=b.nz) continue
      const neighbor=b.rows[f]?.tiles[i*b.nz+j]
      if(neighbor?.alive){
        lip(b,neighbor,vec(-x,0,-z),rng)
        if(t.wall&&neighbor.wall)crack(neighbor,t)
      }
    }
    for(const y of [-1,1]) {
      const neighbor=b.rows[f+y]?.tiles[t.i*b.nz+t.j]
      if(neighbor?.alive && (neighbor.wall || neighbor.strength>1)) {
        snappedUpright(b,neighbor,-y,rng)
        if(t.wall&&neighbor.wall)crack(neighbor,t)
      }
    }
  }
}

export function tornRoof(b) {
  const row=b.rows.at(-1)
  if(!row)return
  const rng=seeded(71+b.index*1000+row.f)
  for(const t of row.tiles) {
    if(!t.alive)continue
    if(t.wall || t.strength>1)snappedUpright(b,t,1,rng)
    const p=t.slab.p
    scar(t,part(p.x,p.y+.13,p.z,2.4+rng()*2,.45+rng()*.77,2.8+rng()*2,aggregate,
      MAT.WALL,rot(.16,rng()*2,rng()*.18-.09),'rock'))
  }
}

export function debrisParts(panel,rng) {
  const {x,y,z}=panel.s
  if(panel.mat>=MAT.FACADE && panel.mat<MAT.ROOF) {
    // Brick tenements and stone buildings carry pieces of the sill with
    // the glazing. Keep the pane first for the existing pane mass estimate.
    const brick=panel.param>=64
    const stone=panel.mat===MAT.FACADE+2||panel.mat===MAT.FACADE+4
    const sill=brick||stone
    const glass=part(0,sill?y*.11:0,0,sill?x*.77:x,sill?y*.73:y,z*.61,
      sill?0x536571:panel.color,MAT.GLASS,rot(.025,.12,rng()*.3-.15),'glass')
    const frame=part(0,-y*.29,0,x,sill?y*.4:.105,sill?z:.15,
      brick?panel.color:stone?0xad9d87:steel,brick?MAT.BRICK:stone?MAT.CONCRETE:MAT.METAL,
      rot(.02,.07,rng()*.31-.15))
    return [glass,frame]
  }
  const pieces=[part(0,0,0,x,y,z,panel.color,MAT.WALL,rot(0,rng()*.25,0),'rock')]
  if(x>1.5)pieces.push(part(0,.01,0,x*1.18,.06,.085,iron,MAT.METAL,rot(0,rng()*.6-.3,rng()*.28-.14)))
  return pieces
}

// Larger crashed subassemblies leave recognizable twisted beams, concrete
// and glazing on the street. Each assembly is one sleeping-capable body.
export function wreckage(p,rng) {
  const w=2.7+rng()*3.8,h=1.15+rng()*1.4,d=2.6+rng()*2.4
  // A separate visual seed keeps the rigid body's size, orientation and
  // trajectory independent of the choice of exposed surface.
  const visual=seeded(Math.floor(w*91871+h*16237+d*27437))
  const side=visual()<.5?1:-1,glazed=visual()<.36
  const pitch=.14+visual()*.26,yaw=side*(.06+visual()*.28)
  const parts=[
    part(0,-h*.23,0,w,h*.58,d,aggregate,MAT.WALL,rot(.08,0,-.09),'rock'),
    part(w*.17*side,h*.07,0,w*.66,h*.72,d*.71,0x71685c,MAT.WALL,rot(-.13,-yaw,.11),'glass'),
    part(-w*.21*side,h*.16,d*.11,w*.55,glazed?.078:.24,d*.69,
      glazed?0x48677a:0xb4aa9d,glazed?MAT.GLASS:MAT.CONCRETE,rot(pitch,yaw,-.32*side),glazed?'glass':'box'),
    part(0,h*.17,0,w*1.13,.21,.16,iron,MAT.METAL,rot(.1,-yaw,.25*side)),
    part(-w*.17*side,h*.15,-d*.13,.13,.16,d*.94,steel,MAT.METAL,rot(-pitch,yaw,.2)),
    part(-w*.13*side,h*.21,-d*.11,w*.5,.34,d*.6,aggregate,MAT.WALL,rot(pitch,yaw,.19*side),'rock'),
  ]
  p.y=Math.max(p.y,h*.53)
  return {p,q:rot(rng()*.5,rng()*6,rng()*.5),parts,s:vec(w,h,d),kind:'rubble',rubble:true,active:true}
}
