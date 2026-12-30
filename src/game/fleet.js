import { ID, MAT as M, TAU, UP, clamp, link, part, quat, rot, vec } from './common.js'

const STEEL=0x9ea5a8, CHROME=0xced0c9, RUBBER=0x15181c, BLACK=0x101419, DARK=0x2a3136
const GLASS=0x193043, WHITE=0xf0f0ea, IVORY=0xe6e1ca, BLUE=0x104483, RED=0xb51d21
const AMBER=0xffa426, LAMP=0xffefcb, STOP=0xe4271b, FLASH=0xff241d, AZURE=0x176eff
const GREEN=0x636d58, SHADE=0x434a3c, MOSS=0x858870, SAND=0xb9a777, IRON=0x44484a
const X=vec(1,0,0), ACROSS=rot(0,0,Math.PI*.5), ALONG=rot(Math.PI*.5)
const steering=quat()
const desert=new Map([[GREEN,0xae9b77],[MOSS,0xcbbb98],[SHADE,0x776a51]])
const SIDES=[-1,1]

// Traverse, elevation slew, depression and maximum elevation in radians.
const mounts={
  tank:[.79,.42,-.145,.40],
  apc:[1.47,.96,-.24,.98],
  helicopter:[2.38,1.79,-1.47,.39]
}

const models={
  patrol:[2.03,1.66,4.92,1.94,patrol],
  engine:[2.48,3.54,10.6,26.8,engine],
  apc:[2.88,2.95,7.15,19.5,carrier],
  tank:[3.52,2.72,7.6,57.6,tank],
  helicopter:[2.85,3.7,10.8,7.95,helicopter]
}

// Design dimensions use the road as y=0. Each joint keeps the original
// local offsets of its children so recoil and rotor motion never accumulate
// distortion. Collision volumes stay attached to the main chassis.
export function buildUnit(kind) {
  const [w,h,d,mass,model]=models[kind]
  const u={kind,s:vec(w,h,d),mass,parts:[],hulls:[],wheels:[],strobes:[],rig:[],
    travel:0,turnAngle:0,ladderPitch:0,rotorSpeed:0,rotorAngle:0}
  const center=vec(0,h*.5,0)
  let parent
  const add=a=>{
    a.p.sub(center)
    u.parts.push(a)
    if(parent){
      parent.children.push({a,p:a.p.clone().sub(parent.origin),q:a.q})
      a.q=a.q.clone()
    }
    return a
  }
  const box=(x,y,z,sx,sy,sz,c,m=M.PLAIN,q=ID,shape='box')=>add(part(x,y,z,sx,sy,sz,c,m,q,shape))
  const line=(a,b,t,c,m=M.METAL,shape='rod')=>add(link(vec(...a),vec(...b),t,c,m,shape))
  const hull=(x,y,z,sx,sy,sz,weight,q=ID)=>u.hulls.push({p:vec(x,y,z).sub(center),q,s:vec(sx,sy,sz),weight})
  const joint=(x,y,z,create)=>{
    const origin=vec(x,y,z).sub(center)
    const rest=parent?origin.clone().sub(parent.origin):origin.clone()
    const node={origin,rest,parent,children:[],rotation:quat(),shift:vec(),p:vec(),q:quat()}
    u.rig.push(node)
    parent=node
    create()
    parent=node.parent
    return node
  }
  const muzzle=(x,y,z)=>{
    const p=vec(x,y,z).sub(center)
    if(parent)p.sub(parent.origin)
    u.hardpoint={parent,p}
  }
  const flash=(x,y,z,sx,sy,sz,c,group=0,q=ID)=>{
    const a=box(x,y,z,sx,sy,sz,c,M.GLOW,q)
    u.strobes.push({a,c,group})
  }
  model({u,box,line,hull,joint,muzzle,flash})
  if(u.wheels.length&&!u.tracks){
    // The midpoint of a tandem rear axle acts as its steering pivot.
    let rear=0,count=0
    for(const j of u.wheels)if(j.origin.z>0){rear+=j.origin.z;count++}
    for(const j of u.wheels)if(j.origin.z<0){
      j.wheelbase=rear/count-j.origin.z
      j.steer=0
      j.travel=0
    }
  }
  if(kind==='tank')for(const a of u.parts)a.color=desert.get(a.color)??a.color
  u.full=u.parts
  u.distant=u.parts.filter(a=>!a.tread&&(a===u.sightGlass||a.mat===M.GLOW||
    a.mat===M.GLASS||a.mat===M.TIRE||Math.max(a.s.x,a.s.y,a.s.z)>.65))
  return u
}

function pose(j) {
  j.p.copy(j.rest).add(j.shift)
  j.q.copy(j.rotation)
  if(j.parent){
    j.p.applyQuaternion(j.parent.q).add(j.parent.p)
    j.q.premultiply(j.parent.q)
  }
  for(const {a,p,q} of j.children){
    a.p.copy(p).applyQuaternion(j.q).add(j.p)
    a.q.multiplyQuaternions(j.q,q)
  }
}

// Read the actual chassis turn, including lane changes. This only poses
// the model and never feeds steering or wheel speed back into the route.
function runningGear(u,dt,distance){
  const q=u.q
  const yaw=q?Math.atan2(2*(q.x*q.z+q.w*q.y),1-2*(q.x*q.x+q.y*q.y)):0
  let turn=yaw-(u.chassisYaw??yaw)
  u.chassisYaw=yaw
  if(turn>Math.PI)turn-=TAU
  if(turn< -Math.PI)turn+=TAU
  u.turnAngle+=turn
  if(u.tracks)advanceTracks(u)
  const response=1-Math.exp(-dt*13)
  for(const wheel of u.wheels){
    // Positive yaw turns left. The right belt and wheels then cover
    // additional ground equal to their lateral offset times the yaw.
    const x=wheel.origin.x
    if(!wheel.wheelbase){
      wheel.rotation.setFromAxisAngle(X,-(u.travel+x*u.turnAngle)/wheel.radius)
      continue
    }
    // Ackermann steering gives the inside wheel the tighter turn. Both
    // front axles on the carrier share the same instantaneous turn centre.
    const along=distance+x*turn,across=wheel.wheelbase*turn
    const target=distance>.0001?clamp(Math.atan2(across,along),-.61,.61):0
    wheel.steer+=(target-wheel.steer)*response
    wheel.travel+=(u.reversing?-1:1)*Math.hypot(along,across)
    wheel.rotation.setFromAxisAngle(X,-wheel.travel/wheel.radius)
      .premultiply(steering.setFromAxisAngle(UP,wheel.steer))
  }
}

export function updateUnit(u,dt,time,dir) {
  const alive=!(u.hp<=0)
  const speed=alive?u.speed||0:0
  const fired=alive?clamp(u.fired||0,0,1):0
  const yaw=dir?Math.atan2(-dir.x,-dir.z):0
  const pitch=dir?Math.asin(clamp(dir.y,-1,1)):0
  // Keep the original outer budget while avoiding rapid detail swaps at
  // the boundary when the unit or camera rocks back and forth.
  if(alive)u.parts=u.viewDistance>(u.parts===u.distant?59:65)?u.distant:u.full
  u.travel+=(u.reversing?-1:1)*dt*speed
  if(alive&&u.wheels.length)runningGear(u,dt,dt*speed)
  if(u.turret && alive){
    const [pan,tilt,low,high]=mounts[u.kind]
    const chin=u.kind==='helicopter'
    const traverse=chin?clamp(yaw,-1.91,1.91):yaw
    // The stabilizer takes up slack before the firing solution settles.
    // Apply this before the slew limit, including on an aborted shot.
    const brace=u.settle??0
    const elevation=clamp(pitch+brace*.023,low,high)
    if(u.sightGlass){
      u.sightGlass.mat=u.settleAt?M.GLOW:M.GLASS
      u.sightGlass.color=u.settleAt?0xff9434:GLASS
    }
    // An unmounted display model may be posed directly. Deployed units
    // start facing forward and only traverse along the shortest legal arc.
    u.traverse??=u.q?0:traverse
    u.elevation??=u.q?0:elevation
    const delta=traverse-u.traverse
    const turn=chin?delta:Math.atan2(Math.sin(delta),Math.cos(delta))
    u.traverse+=clamp(turn,-dt*pan,dt*pan)
    u.elevation+=clamp(elevation-u.elevation,-dt*tilt,dt*tilt)
    u.turret.rotation.setFromAxisAngle(UP,u.traverse)
    u.gun.rotation.setFromAxisAngle(X,u.elevation)
    u.gun.shift.set(0,0,fired*u.recoil+brace*.103).applyQuaternion(u.gun.rotation)
  }
  if(u.ladder && alive) {
    const target=Math.abs(speed)<.8?clamp(pitch*.56,0,.54):0
    u.ladderPitch+=clamp(target-u.ladderPitch,-dt*.32,dt*.26)
    u.ladder.rotation.setFromAxisAngle(X,u.ladderPitch)
    u.nozzle.rotation.copy(u.ladder.rotation).invert().multiply(rot(pitch,yaw))
  }
  if(u.rotor) {
    u.rotorSpeed=alive&&!u.rotorShed?27.7*(u.rotorPower??1):u.rotorSpeed*Math.exp(-dt*(u.rotorShed?3.8:.86))
    if(u.rotorSpeed<.01)u.rotorSpeed=0
    u.rotorAngle=(u.rotorAngle+dt*u.rotorSpeed)%(TAU*5)
    u.rotor.rotation.setFromAxisAngle(UP,u.rotorAngle)
    u.tailRotor.rotation.setFromAxisAngle(X,-u.rotorAngle*4.8)
    if(alive)for(const door of u.doors) {
      const turn=door.side*clamp(-yaw*door.side,.88,2.04)
      door.rotation.copy(rot(clamp(pitch,-.3,.38),-turn))
    }
  }
  const beat=Math.floor(time*15)%10
  for(const {a,c,group} of u.strobes) {
    const on=alive && !u.offDuty && (group===2?beat===0:group===3?beat===2||beat===7:
      group===0?beat===0||beat===2:beat===5||beat===7)
    a.mat=on?M.GLOW:M.PLAIN
    a.color=on?c:(c&0xfcfcfc)>>>2
  }
  for(const j of u.rig)pose(j)
  const {p,parent}=u.hardpoint
  return parent?p.clone().applyQuaternion(parent.q).add(parent.p):p.clone()
}

// A separated blade travels with the moving shaft. Sweep only the four
// real tips and the final blade spans, so empty air between blades is free.
export function rememberRotor(u){
  if(u.rotorShed||!u.blades?.length)return
  const frame=u.rotorFrame??={p:vec(),q:quat(),angle:0}
  frame.p.copy(u.p)
  frame.q.copy(u.q)
  frame.angle=u.rotorAngle
}

export function strikeRotor(arena,u){
  if(u.rotorShed||!u.blades?.length)return
  const old=u.rotorFrame
  if(!old){rememberRotor(u);return}
  const da=(u.rotorAngle-old.angle+TAU*5)%(TAU*5)
  const steps=Math.max(1,Math.min(6,Math.ceil((da+old.q.angleTo(u.q))/.205)))
  const pose=quat(),hub=vec(),tip=vec(),last=vec(),dir=vec()
  const trace=()=>{
    const length=dir.subVectors(tip,last).length()
    return length>.0001&&arena.physics.ray(last,dir.multiplyScalar(1/length),length,u)
  }
  for(let i=0;i<u.blades.length;i++){
    const blade=u.blades[i][0]
    const radius=Math.hypot(blade.p.x,blade.p.z)+blade.s.z*.5
    for(let k=0;k<=steps;k++){
      const t=k/steps,a=old.angle+da*t+i*TAU*.25
      pose.copy(old.q).slerp(u.q,t)
      hub.copy(old.p).lerp(u.p,t)
      tip.set(radius*Math.sin(a),blade.p.y,radius*Math.cos(a)).applyQuaternion(pose).add(hub)
      let hit=k&&trace()
      if(!hit&&k===steps){
        last.set(.82*Math.sin(a),blade.p.y,.82*Math.cos(a)).applyQuaternion(pose).add(hub)
        hit=trace()
      }
      if(hit){
        u.rotorPower=0
        shedRotor(arena,u)
        arena.emit('impact',hit.p,2.4,hit.normal)
        arena.emit('spark',hit.p,1.7,hit.normal)
        return true
      }
      last.copy(tip)
    }
  }
  rememberRotor(u)
  return false
}

// The blades carry their tip markings with them. Compute the velocity at
// each blade center from both rotations: the tumbling airframe and the shaft.
export function shedRotor(arena,u) {
  if(!u.body || !u.blades?.length || u.rotorShed)return
  u.rotorShed=true
  const cut=new Set(u.blades.flat())
  const kept=a=>!cut.has(a)
  u.full=u.full.filter(kept)
  u.parts=u.full
  u.distant=u.distant.filter(kept)
  u.rotor.children=u.rotor.children.filter(({a})=>kept(a))
  const mass=.073
  const center=vec().copy(u.body.worldCom())
  const motion=vec().copy(u.body.linvel())
  const tumble=vec().copy(u.body.angvel())
  const hub=u.rotor.origin.clone().applyQuaternion(u.q).add(u.p)
  const spin=UP.clone().applyQuaternion(u.q).multiplyScalar(u.rotorSpeed)
  const balance=vec()
  arena.physics.shedMass(u,mass*u.blades.length)
  for(const pieces of u.blades){
    const blade=pieces[0], inverse=blade.q.clone().invert()
    const parts=pieces.map(a=>({...a,p:a.p.clone().sub(blade.p).applyQuaternion(inverse),
      q:inverse.clone().multiply(a.q)}))
    const p=blade.p.clone().applyQuaternion(u.q).add(u.p)
    const q=u.q.clone().multiply(blade.q)
    const s=blade.s.clone()
    s.y=.11
    const shard={kind:'rubble',active:true,rubble:true,mass,p,q,s,parts,bladeOwner:u.order}
    const drift=vec().crossVectors(tumble,p.clone().sub(center))
      .add(vec().crossVectors(spin,p.clone().sub(hub)))
    balance.addScaledVector(drift,-mass)
    arena.addRubble(shard,motion.clone().add(drift),false)
    shard.body.setAngvel(tumble.clone().add(spin),true)
    shard.body.setLinearDamping(.85)
    shard.body.setAngularDamping(1.38)
  }
  u.blades.length=0
  u.body.applyImpulse(balance,true)
  arena.emit('spark',hub,2.4,UP.clone().applyQuaternion(u.q))
}

function wheel({u,box,joint},side,x,z,r,width,rim=STEEL,armored=false) {
  const cx=side*x, face=cx+side*width*.5
  const disk=(offset,diameter,depth,c,m=M.METAL)=>{
    box(face+side*offset,r,z,r*diameter,depth,r*diameter,c,m,ACROSS,'drum')
  }
  const tire=()=>{
    box(cx,r,z,r*2,width,r*2,RUBBER,M.TIRE,ACROSS,'drum')
    disk(.005,1.48,.016,0x232527,M.TIRE)
    disk(.016,1.15,.027,rim)
    disk(.034,.92,.019,armored?SHADE:DARK)
    disk(.049,.48,.055,rim)
  }
  if(z>=0)tire()
  const j=joint(cx,r,z,()=>{
    if(z<0)tire()
    for(let i=0;i<3;i++) {
      const angle=Math.PI*i/3
      box(face+side*.05,r,z,.013,r*.99,r*.125,rim,M.METAL,rot(angle))
    }
  })
  j.radius=r
  u.wheels.push(j)
}

function lightbar({box,flash},y,z,width) {
  box(0,y-.052,z,width,.064,.276,BLACK,M.METAL,ID,'trim')
  for(const side of SIDES){
    box(side*width*.31,y-.113,z,.11,.119,.205,DARK)
    for(let n=0;n<4;n++){
      const c=n===0?0xcadfff:side>0?AZURE:FLASH
      flash(side*width*(.063+n*.122),y+.025,z,width*.115,.105,.232,c,+(side>0))
    }
  }
}

// Raised block lettering stays legible at street level in both renderers.
const strokes={
  P:'0006 0646 4643 4303', O:'0006 0646 4640 4000', L:'0600 0040',
  I:'0646 2620 0040', C:'4606 0600 0040', E:'4606 0600 0040 0333',
  F:'4606 0600 0333', R:'0006 0646 4643 4303 2340',
  2:'0646 4643 4303 0300 0040',7:'0646 4610'
}
function label({line},text,x,y,z,width,color) {
  const unit=width/(text.length*6-2)
  const at=(i,a,b)=>[x,y+(b-3)*unit,z+Math.sign(x)*(width*.5-(6*i+Number(a))*unit)]
  for(let i=0;i<text.length;i++)for(const [a,b,c,d] of strokes[text[i]].split(' ')){
    line(at(i,a,b),at(i,c,d),unit*1.04,color,M.PLAIN,'box')
  }
}

function patrol(m) {
  const {box,line,hull,muzzle,flash}=m
  hull(0,.63,0,1.98,.75,4.88,65)
  hull(0,1.27,.28,1.74,.65,2.53,19)
  for(const z of [-1.52,1.51])hull(0,.24,z,2.04,.48,.67,8)
  box(0,.405,.02,1.87,.32,4.47,DARK,M.PLAIN,ID,'trim')
  box(0,.697,0,1.995,.628,4.835,WHITE,M.CAB,ID,'trim')
  box(0,1.259,.236,1.873,.746,3.13,GLASS,M.GLASS,ID,'cabin')
  box(0,1.624,.236,1.582,.101,2.113,WHITE,M.CAB,ID,'trim')
  box(0,1.014,-1.774,1.71,.077,1.139,WHITE,M.CAB,rot(-.053),'trim')
  box(0,1.021,1.928,1.792,.074,.85,WHITE,M.CAB,ID,'trim')
  box(0,.721,-2.433,1.055,.33,.079,BLACK,M.LOUVER)
  box(0,.84,-2.477,.914,.026,.034,CHROME,M.METAL)
  box(0,.735,-2.49,.15,.082,.026,STEEL,M.METAL,ALONG,'drum')
  box(0,.436,-2.398,1.943,.168,.17,DARK,M.PLAIN,ID,'trim')
  box(0,.398,-2.493,.78,.115,.049,BLACK,M.LOUVER)
  box(0,.42,2.394,1.887,.179,.19,DARK,M.PLAIN,ID,'trim')
  box(0,.636,2.448,.43,.157,.046,AMBER,M.METAL)
  box(0,.823,2.43,1.706,.062,.047,BLUE,M.CAB)
  box(0,.64,-2.575,1.35,.071,.068,DARK)
  box(0,.401,-2.575,1.52,.092,.068,DARK)
  box(0,.95,2.415,1.47,.05,.068,BLACK)
  box(0,1.078,-1.83,.34,.022,.365,BLUE,M.PLAIN,rot(-.053,Math.PI*.25),'rod')
  box(0,1.096,-1.83,.21,.022,.223,0xe6ba4c,M.PLAIN,rot(-.053,Math.PI*.25),'rod')
  for(const s of SIDES) {
    for(const z of [-1.52,1.51])wheel(m,s,.931,z,.372,.226,IRON)
    box(s*.479,.681,-2.573,.109,.739,.113,RUBBER,M.PLAIN,ID,'trim')
    box(s*.719,.81,-2.416,.421,.16,.07,BLACK,M.PLAIN,ID,'trim')
    box(s*.718,.839,-2.463,.355,.076,.032,LAMP,M.GLOW)
    box(s*.898,.826,-2.446,.055,.103,.057,AMBER,M.GLOW)
    box(s*.704,.481,-2.487,.195,.055,.041,LAMP,M.GLOW)
    box(s*.705,.79,2.423,.45,.185,.071,0x681b21,M.PLAIN,ID,'trim')
    box(s*.701,.817,2.469,.395,.058,.032,STOP,M.GLOW)
    box(s*.69,.386,2.48,.181,.074,.155,STEEL,M.METAL,ALONG,'drum')
    box(s*.992,.752,.07,.021,.311,2.345,BLUE)
    box(s*.988,.563,.05,.019,.035,3.9,BLUE)
    box(s*.99,.931,.08,.019,.031,3.97,BLUE)
    label(m,'POLICE',s*1.009,.751,.12,1.13,WHITE)
    box(s*.994,.701,-.723,.035,.224,.183,0xe5b548,M.PLAIN,rot(.1), 'trim')
    box(s*1.014,.72,-.723,.017,.127,.106,BLUE,M.PLAIN,rot(.1), 'trim')
    box(s*.821,1.269,.349,.099,.708,.111,BLACK,M.PLAIN,rot(0,0,s*.188))
    for(const end of [-1,1]){
      line([s*.929,.971,.236+end*1.481],[s*.762,1.608,.236+end*1.0],.085,WHITE,M.CAB,'box')
      box(s*.997,.887,.234+end*.484,.035,.04,.203,CHROME,M.METAL)
    }
    box(s*.999,.685,.332,.024,.453,.021,DARK)
    box(s*.997,.516,.024,.041,.067,2.162,DARK)
    box(s*1.001,.718,-1.994,.026,.067,.154,AMBER,M.GLOW)
    box(s*.875,1.016,.226,.098,.053,2.762,BLACK)
    box(s*.924,1.031,-.716,.125,.095,.336,DARK)
    box(s*1.035,1.088,-.879,.23,.123,.214,WHITE,M.CAB,ID,'trim')
    box(s*1.065,1.089,-.767,.164,.094,.035,BLACK,M.GLASS)
    flash(s*.361,.734,-2.487,.148,.066,.025,s<0?FLASH:AZURE,+(s>0))
    flash(s*.392,1.235,1.587,.319,.08,.023,s<0?FLASH:AZURE,+(s>0),rot(-.58))
  }
  box(-.936,1.25,-.856,.135,.134,.135,DARK,M.METAL,ID,'ball')
  line([-.592,1.09,1.945],[-.592,2.104,2.296],.014,DARK)
  lightbar(m,1.777,-.08,1.44)
  muzzle(0,1.854,-.24)
}

function engine(m) {
  const {u,box,line,hull,joint,muzzle,flash}=m
  hull(0,.91,.01,2.4,.74,10.56,35)
  hull(0,2.014,-3.407,2.46,1.922,3.139,20)
  hull(0,1.98,1.737,2.43,1.67,6.724,30)
  hull(0,.37,-3.58,2.39,.74,.951,5)
  hull(0,.37,3.32,2.39,.74,2.574,10)
  box(0,.712,0,2.31,.476,10.124,BLACK)
  box(0,1.788,-3.447,2.421,2.345,3.15,RED,M.CAB,ID,'trim')
  box(0,2.508,-3.428,2.452,1.01,3.211,WHITE,M.CAB,ID,'trim')
  box(0,2.274,-3.481,2.466,.859,3.12,GLASS,M.GLASS,ID,'trim')
  box(0,2.949,-3.41,2.51,.207,3.369,WHITE,M.CAB,ID,'trim')
  box(0,2.312,-5.052,.085,.945,.109,WHITE,M.CAB)
  box(0,1.283,-5.059,1.548,1.008,.145,CHROME,M.METAL,ID,'trim')
  box(0,1.275,-5.149,1.362,.873,.045,0x303743,M.LOUVER)
  box(0,.65,-5.232,2.562,.374,.504,STEEL,M.METAL,ID,'trim')
  box(0,.721,-5.495,1.962,.121,.023,AMBER,M.STRIPE)
  box(0,.598,-5.51,.436,.155,.04,0xf5c963)
  box(0,1.316,-5.182,.241,.184,.031,0xc34029)
  box(0,1.789,1.587,2.431,1.997,6.99,RED,M.CAB)
  box(0,2.755,1.59,2.445,.121,6.99,STEEL,M.METAL)
  box(0,1.383,5.095,1.779,1.207,.13,WHITE,M.LOUVER)
  box(0,.644,5.19,2.5,.209,.31,CHROME,M.METAL)
  box(0,2.07,5.116,2.298,.564,.1,AMBER,M.STRIPE)
  for(const side of SIDES) {
    for(const z of [-3.58,2.61,4.017])wheel(m,side,1.086,z,.545,.334,CHROME)
    box(side*1.164,1.165,3.345,.228,.115,2.52,STEEL,M.METAL)
    box(side*1.161,1.165,-3.58,.228,.115,1.31,WHITE,M.CAB)
    box(side*1.205,2.283,-3.273,.105,1.114,.213,WHITE,M.CAB)
    box(side*1.192,2.332,-4.98,.13,1.081,.132,WHITE,M.CAB)
    line([side*.014,1.906,-5.081],[side*.883,2.086,-5.081],.028,BLACK)
    box(side*1.004,1.326,-5.057,.36,.95,.092,BLACK)
    for(let i=0;i<3;i++)box(side*1.004,1.017+i*.267,-5.118,.32,.187,.081,i===2?STOP:LAMP,M.GLOW,ID,'trim')
    line([side*1.164,2.532,-4.898],[side*1.453,2.532,-4.493],.045,STEEL)
    box(side*1.43,2.226,-4.471,.178,.549,.186,STEEL,M.METAL,ID,'trim')
    box(side*1.25,.586,-2.337,.304,.098,.84,STEEL,M.METAL)
    box(side*1.224,1.249,-3.447,.05,.129,3.166,0xf5ca60)
    box(side*1.224,1.744,-3.447,.05,.046,3.166,WHITE)
    label(m,'FIRE',side*1.222,1.541,-3.552,1.032,IVORY)
    for(const [z,len] of [[-1.071,1.47],[.888,2.136],[2.744,1.393],[4.219,1.371]]) {
      const y=z>2?1.983:1.75,h=z>2?1.255:1.726
      box(side*1.22,y,z,.041,h,len,0x979e9f,M.LOUVER)
      box(side*1.26,y-h*.42,z,.059,.059,.343,DARK)
      box(side*1.251,y,z-len*.5,.062,h+.052,.055,CHROME,M.METAL)
    }
    box(side*1.244,1.101,-1.079,.07,.811,1.287,0x4c5052,M.METAL)
    for(const z of [-1.488,-1.072,-.663]){
      box(side*1.299,1.12,z,.327,.16,.327,STEEL,M.METAL,ACROSS,'drum')
      box(side*1.397,1.12,z,.23,.061,.23,RED,M.METAL,ACROSS,'rod')
    }
    box(side*1.245,2.674,1.592,.057,.118,6.925,0xf4c156)
    box(side*1.246,2.59,1.592,.05,.031,6.916,WHITE)
    for(const z of [-1.273,2.356,3.664])box(side*1.257,1.152,z,.074,.065,.132,AMBER,M.GLOW)
    flash(side*1.25,2.298,4.846,.067,.245,.097,FLASH,+(side>0))
    line([side*1.039,2.914,-1.676],[side*1.039,2.914,5],.079,CHROME)
    box(side*1.104,1.54,5.143,.21,1.322,.081,DARK)
    for(let j=0;j<3;j++)box(side*1.104,1.272+j*.26,5.189,.17,.198,.059,j===2?AMBER:STOP,M.GLOW)
    flash(side*1.126,2.779,4.889,.261,.216,.305,FLASH,+(side<0))
    flash(side*1.246,1.369,-4.658,.098,.262,.245,FLASH,+(side<0))
    flash(side*.724,3.156,-4.778,.842,.183,.284,FLASH,+(side>0))
    flash(side*.212,3.149,-4.778,.134,.17,.264,LAMP,3)
  }
  box(0,2.952,3.381,2.008,.364,2.008,IRON,M.METAL,ID,'drum')
  box(0,3.134,3.381,1.769,.211,1.769,RED,M.CAB,ID,'drum')
  u.ladder=joint(0,3.26,3.386,()=>{
    for(const s of SIDES) {
      for(const y of [3.15,3.586])box(s*.568,y,-.294,.099,.084,8.981,CHROME,M.METAL)
      box(s*.378,3.248,-.842,.071,.143,8.264,STEEL,M.METAL)
      for(let j=0;j<15;j++){
        const z=3.968-j*.586
        line([s*.568,3.147,z],[s*.568,3.586,z-.572],.064,CHROME,M.METAL,'box')
      }
    }
    for(let i=0;i<18;i++)box(0,3.168,3.939-i*.503,1.124,.049,.059,CHROME,M.METAL)
    box(0,3.27,-.55,.168,8.975,.168,RED,M.METAL,ALONG,'drum')
    u.nozzle=joint(0,3.546,-4.94,()=>{
      box(0,3.546,-4.94,.37,.31,.375,RED,M.CAB,ID,'ball')
      box(0,3.546,-5.239,.146,.535,.146,STEEL,M.METAL,ALONG,'drum')
      box(0,3.546,-5.476,.216,.157,.216,BLACK,M.TIRE,ALONG,'drum')
      muzzle(0,3.546,-5.605)
    })
  })
}

function carrier(m) {
  const {box,line,hull}=m
  hull(0,.93,0,2.77,.832,7.143,44)
  hull(0,1.719,.139,2.502,.989,6.426,23)
  hull(0,2.452,-.366,1.813,.638,2.05,9)
  for(const z of [-2.016,1.998])hull(0,.39,z,2.796,.78,2.47,12)
  box(0,.856,.109,2.525,.622,6.857,DARK,M.PLAIN,ID,'trim')
  box(0,1.34,.067,2.754,.681,6.893,SHADE)
  box(0,1.743,.239,2.852,.928,6.723,GREEN,M.PLAIN,ID,'cabin')
  box(0,2.191,.251,2.391,.109,4.597,MOSS)
  box(0,1.57,-2.945,2.568,.307,1.448,GREEN,M.PLAIN,rot(-.463))
  box(0,1.176,-3.491,2.491,.351,.173,SHADE)
  box(0,1.628,3.257,2.33,1.025,.286,SHADE)
  box(0,1.41,3.453,1.65,1.48,.128,GREEN)
  box(0,1.594,3.527,.962,.373,.046,DARK,M.LOUVER)
  box(0,.634,3.525,2.052,.136,.328,IRON)
  for(const side of SIDES) {
    for(const z of [-2.395,-1.082,1.048,2.393])wheel(m,side,1.267,z,.578,.414,MOSS,true)
    box(side*1.345,1.187,.036,.342,.102,6.849,SHADE)
    box(side*.615,1.975,-2.374,.944,.529,.127,BLACK,M.PLAIN,rot(.899))
    box(side*.615,2.036,-2.423,.842,.377,.058,GLASS,M.GLASS,rot(.899))
    line([side*.122,2.195,-2.184],[side*1.135,2.195,-2.184],.083,MOSS,M.PLAIN,'box')
    box(side*1.05,1.417,-3.44,.321,.231,.142,DARK,M.PLAIN,rot(-.243))
    box(side*1.05,1.425,-3.514,.226,.139,.058,LAMP,M.GLOW,rot(-.243))
    line([side*.736,1.443,-3.498],[side*.736,1.196,-3.654],.063,IRON)
    box(side*1.096,1.492,3.488,.23,.33,.09,BLACK)
    box(side*1.095,1.563,3.545,.177,.084,.046,STOP,M.GLOW)
    box(side*1.095,1.407,3.545,.177,.061,.046,AMBER,M.GLOW)
    for(const z of [-2.016,2.057]) {
      box(side*1.443,1.592,z,.094,.084,.419,SHADE)
      box(side*1.486,1.592,z,.043,.033,.272,STEEL,M.METAL)
    }
    for(let i=0;i<6;i++) {
      const z=-2.547+i*1.054
      box(side*1.382,1.501,z,.129,.428,.991,i%3===0?MOSS:GREEN)
      box(side*1.341,1.866,z,.093,.436,.95,i%3===1?MOSS:GREEN,M.PLAIN,rot(0,0,side*.294))
      box(side*1.388,1.881,z,.035,.126,.407,BLACK,M.PLAIN,rot(0,0,side*.294))
      box(side*1.41,1.887,z,.04,.074,.319,GLASS,M.GLASS,rot(0,0,side*.294))
    }
    for(const s of SIDES)box(side*1.465,1.523,s*.126,.026,.067,.298,IVORY,M.PLAIN,rot(-s*.434))
    box(side*.617,2.267,1.683,.894,.071,1.094,DARK,M.LOUVER)
    line([side*1.016,2.217,-1.45],[side*1.55,2.489,-2.185],.047,SHADE)
    box(side*1.561,2.485,-2.192,.243,.317,.083,SHADE,M.PLAIN,rot(0,side*.227))
    line([side*1.037,2.142,1.564],[side*1.237,4.415,1.872],.021,BLACK)
  }
  box(0,1.38,-3.522,.748,.193,.203,IRON,M.METAL)
  box(0,1.353,-3.641,.524,.105,.094,BLACK,M.TIRE)
  box(0,1.776,-2.874,.616,.092,.402,IRON,M.LOUVER,rot(-.464))
  box(0,1.426,3.586,1.152,.254,1.152,RUBBER,M.TIRE,ALONG,'drum')
  box(0,1.426,3.736,.669,.099,.669,MOSS,M.PLAIN,ALONG,'drum')
  box(0,1.426,3.789,.311,.078,.311,SHADE,M.METAL,ALONG,'rod')
  armoredTurret(m,false)
}

// The two continuous belts run on a closed path around the idler and drive
// sprocket. Their lower links move backwards relative to the moving chassis.
const RUN=5.84, RADIUS=.511, LOOP=2*RUN+TAU*RADIUS
function advanceTracks(u) {
  for(const {a,phase} of u.tracks) {
    const t=((phase+u.travel+a.p.x*u.turnAngle)%LOOP+LOOP)%LOOP
    const back=t<RUN+Math.PI*RADIUS
    const d=back?t:t-RUN-Math.PI*RADIUS
    const theta=Math.max(0,d-RUN)/RADIUS
    a.p.z=(back?1:-1)*(-RUN*.5+Math.min(RUN,d)+Math.sin(theta)*RADIUS)
    a.p.y=.567-u.s.y*.5+(back?-1:1)*Math.cos(theta)*RADIUS
    a.q.setFromAxisAngle(X,back?-theta:Math.PI-theta)
  }
}

function tank(m) {
  const {u,box,line,hull,joint}=m
  hull(0,.924,.121,3.418,1.099,7.078,48)
  hull(0,1.967,-.073,2.846,.981,3.622,21)
  hull(0,1.141,-3.232,3.181,.58,.855,7,rot(-.365))
  u.tracks=[]
  box(0,.914,.109,2.401,1.102,7.042,SHADE)
  box(0,1.328,.064,3.335,.458,7.145,GREEN)
  box(0,1.264,-3.226,3.303,.448,1.01,MOSS,M.PLAIN,rot(-.346))
  box(0,1.474,-2.931,2.683,.254,1.404,MOSS,M.PLAIN,rot(-.214))
  box(0,1.517,2.529,2.235,.118,1.821,IRON,M.LOUVER)
  box(0,1.006,3.681,2.258,.635,.174,DARK,M.LOUVER)
  for(const side of SIDES){
    const x=side*1.429
    hull(x,.518,0,.625,1.036,6.604,12)
    box(x,.579,0,.443,.82,6.352,DARK)
    for(let i=0;i<8;i++){
      const z=-2.835+i*.81
      const outer=i===0||i===7
      const y=outer?.57:.485, r=outer?.452:.388
      box(x,y,z,2*r,.558,2*r,BLACK,M.TIRE,ACROSS,'drum')
      box(x+side*.263,y,z,r*1.778,.067,r*1.778,GREEN,M.PLAIN,ACROSS,'drum')
      box(x+side*.298,y,z,r*.817,.084,r*.817,SHADE,M.METAL,ACROSS,'rod')
      const spoke=joint(x,y,z,()=>{
        box(x+side*.334,y,z,.023,r*1.427,.064,MOSS)
        box(x+side*.334,y,z,.023,.064,r*1.427,MOSS)
      })
      spoke.radius=r
      u.wheels.push(spoke)
    }
    for(let i=0;i<37;i++){
      const a=box(x,.056,0,.657,.112,LOOP/37*.949,i%4===0?IRON:DARK,M.TIRE,quat())
      a.tread=true
      u.tracks.push({a,phase:i*LOOP/37})
    }
    for(let i=0;i<7;i++){
      const z=-2.894+i*.956
      box(side*1.713,1.192,z,.199,.712,.912,i%3===1?MOSS:GREEN,M.PLAIN,rot(0,0,side*.067))
      box(side*1.812,1.417,z,.047,.07,.791,SHADE)
      box(side*1.722,.777,z,.079,.161,.918,DARK)
      for(const end of SIDES)box(side*1.834,1.417,z+end*.236,.066,.049,.049,IRON)
    }
    box(side*1.378,1.536,2.731,.622,.258,1.621,MOSS)
    box(side*1.689,1.522,2.679,.052,.167,1.35,IRON,M.LOUVER)
    line([side*1.153,.921,-3.455],[side*.896,.714,-3.617],.101,STEEL)
    box(side*1.17,1.462,-3.465,.372,.185,.241,SHADE)
    box(side*1.17,1.466,-3.606,.246,.096,.06,LAMP,M.GLOW)
    box(side*1.332,1.196,3.637,.264,.098,.066,STOP,M.GLOW)
    box(side*1.178,.745,3.594,.716,.378,.15,SHADE)
    line([side*.596,1.59,2.073],[side*.596,1.59,3.34],.05,STEEL)
    for(const z of [1.874,2.636,3.275])box(side*1.436,1.687,z,.289,.056,.11,SHADE)
  }
  advanceTracks(u)
  armoredTurret(m,true)
}

function armoredTurret({u,box,line,joint,muzzle},heavy) {
  const y=heavy?1.57:2.239, z=heavy?-.213:-.511
  const w=heavy?3.032:1.829,h=heavy?.833:.591,d=heavy?3.697:1.81
  const top=y+h, front=z-d*.449
  box(0,y+.045,z,w*.82,.23,w*.82,DARK,M.METAL,ID,'drum')
  u.recoil=heavy?.431:.132
  u.turret=joint(0,y,z,()=>{
    box(0,y+h*.515,z,w,h,d,GREEN,M.PLAIN,ID,'cabin')
    box(0,top,z,w*.793,.128,d*.642,MOSS)
    box(0,y+h*.472,z+d*.442,w*.873,h*.856,d*.275,SHADE)
    box(0,y+h*.751,z+d*.568,w*.869,.145,.131,MOSS)
    for(const side of SIDES){
      box(side*w*.321,y+h*.511,front+.075,w*.365,h*.816,d*.232,MOSS,M.PLAIN,rot(-.2,-side*.327))
      box(side*w*.458,y+h*.517,z,.135,h*.835,d*.607,GREEN,M.PLAIN,rot(0,0,side*.286))
      box(side*w*.212,top+.081,z+.128,w*.264,.172,w*.264,SHADE,M.PLAIN,ID,'drum')
      box(side*w*.212,top+.184,z+.128,w*.236,.066,w*.236,GREEN,M.PLAIN,ID,'drum')
      box(side*w*.197,top+.162,z-.236,.287,.166,.188,BLACK)
      box(side*w*.197,top+.175,z-.338,.246,.082,.021,GLASS,M.GLASS)
      for(let i=0;i<3;i++){
        const tube=vec(side*w*.477,y+h*.588,z-d*.232+i*.139)
        const end=tube.clone().add(vec(side*.156,.195,-.046))
        line(tube.toArray(),end.toArray(),.102,IRON,M.METAL,'drum')
      }
      for(const s of SIDES){
        box(side*w*.486,y+h*.542,z+s*.116,.034,.064,.295,IVORY,M.PLAIN,rot(-s*.534,0,side*.27))
      }
      line([side*w*.313,top,z+d*.303],[side*w*.348,top+1.251,z+d*.358],.015,DARK)
    }
    if(heavy){
      box(.691,top+.373,-.246,.258,.214,.585,DARK)
      box(.691,top+.389,-.874,.077,.839,.077,BLACK,M.METAL,ALONG,'rod')
      box(-.541,top+.311,-.721,.424,.435,.387,SHADE)
      u.sightGlass=box(-.541,top+.328,-.939,.343,.215,.066,GLASS,M.GLASS)
      for(let j=0;j<5;j++)box((j-2)*.416,top-.182,z+d*.581,.057,.637,.067,IRON)
      for(const side of SIDES) {
        box(side*1.443,top-.386,z+.718,.189,.489,.72,SHADE)
        label({line},'27',side*1.552,top-.386,z+.718,.381,IVORY)
        box(side*.725,top-.02,z+1.714,.362,1.046,.362,GREEN,M.PLAIN,ACROSS,'rod')
        for(const x of [.468,.916])box(side*x,top-.02,z+1.714,.394,.071,.394,IRON,M.PLAIN,ACROSS,'rod')
      }
    }
    const elev=y+h*.554
    u.gun=joint(0,elev,front,()=>{
      const shaft=(a,b,r,c,mat=M.METAL)=>{
        box(0,elev,front-(a+b)*.5,r,b-a,r,c,mat,ALONG,'drum')
      }
      box(0,elev,front,.653,h*.871,.81,GREEN,M.PLAIN,ID,'trim')
      if(heavy) {
        shaft(.231,.739,.514,SHADE,M.TIRE)
        shaft(.623,4.211,.244,MOSS,M.PLAIN)
        shaft(1.947,2.717,.349,GREEN,M.PLAIN)
        shaft(2.708,2.816,.31,IRON)
        shaft(4.102,4.408,.283,SHADE)
        shaft(4.404,4.419,.184,BLACK,M.PLAIN)
        muzzle(0,elev,front-4.478)
      } else {
        shaft(.264,.727,.294,DARK,M.LOUVER)
        shaft(.683,2.106,.132,IRON)
        shaft(1.979,2.287,.171,BLACK,M.TIRE)
        box(.227,elev+.03,front-.693,.093,.898,.095,DARK,M.METAL,ALONG,'rod')
        muzzle(0,elev,front-2.329)
      }
    })
  })
}

function helicopter(m) {
  const {u,box,line,hull,joint,muzzle,flash}=m
  u.doors=[]
  const shell=0x505c5c, armor=0x626c66, shadow=0x323d40
  hull(0,1.93,-.358,2.58,2.217,5.808,49)
  hull(0,1.898,-3.69,2.229,1.821,2.086,17)
  hull(0,3.126,.223,2.437,.841,3.232,18)
  hull(0,2.109,4.76,.927,.951,6.418,8,rot(-.136))
  hull(0,3.347,8.094,.235,2.057,1.027,2,rot(.339))
  hull(0,1.325,-.727,5.502,.385,1.174,4)
  hull(0,.388,-2.61,2.641,.736,.629,2)
  hull(0,1.789,-4.961,1.204,.811,.642,1)
  hull(0,3.951,0,.645,.775,.645,1.2)
  hull(0,2.428,6.312,3.663,.127,.862,.6)
  for(const side of SIDES)hull(side*2.482,.847,-.842,.655,.655,1.95,1.2)

  // Rounded nose, a narrow belly and a wider shoulder on the cabin.
  box(0,1.57,-1.233,2.712,1.565,7.99,shell,M.PLAIN,ID,'ball')
  box(0,1.908,-.311,2.658,2.125,5.283,shell,M.PLAIN,ID,'trim')
  box(0,2.039,-2.591,2.593,1.936,4.886,GLASS,M.GLASS,ID,'ball')
  box(0,1.574,-3.584,2.474,1.138,3.384,armor,M.PLAIN,rot(-.115),'ball')
  box(0,1.977,-4.76,1.567,.356,1.005,shell,M.PLAIN,rot(-.343),'ball')
  box(0,1.059,-.491,2.184,.696,5.424,shadow,M.PLAIN,ID,'trim')
  box(0,2.879,-.397,2.204,.44,5.827,shell,M.PLAIN,rot(.034),'trim')
  box(0,3.019,.06,1.323,.71,3.858,armor,M.PLAIN,ID,'cabin')
  line([0,2.038,-5.011],[0,2.659,-4.524],.099,shell)
  line([0,2.659,-4.524],[0,3.032,-3.193],.111,shell)
  box(0,1.735,-5.066,.432,.391,.438,shadow,M.PLAIN,ID,'ball')
  box(0,1.768,-5.287,.233,.068,.233,GLASS,M.GLASS,ALONG,'drum')
  box(0,1.114,-3.238,.613,.396,.497,BLACK,M.METAL,ID,'ball')
  box(0,1.095,-3.511,.354,.076,.354,LAMP,M.GLOW,ALONG,'drum')
  for(const side of SIDES) {
    // Cockpit glazing, structural hoops and the sliding side doors.
    line([side*.771,2.025,-4.685],[side*.861,2.712,-3.730],.096,armor)
    line([side*.861,2.712,-3.73],[side*.941,2.896,-3.041],.103,armor)
    box(side*1.225,2.279,-2.914,.103,.921,1.458,GLASS,M.GLASS,rot(.12,side*.138,side*.12),'trim')
    box(side*1.315,2.34,-1.797,.071,1.006,1.305,GLASS,M.GLASS,rot(0,0,side*.088),'trim')
    box(side*1.31,2.291,-2.438,.122,1.109,.102,armor,M.PLAIN,rot(0,0,side*.092))
    box(side*1.334,1.492,-1.728,.094,.577,1.376,armor)
    box(side*1.318,1.924,.267,.098,1.751,1.934,BLACK)
    box(side*1.382,2.787,.501,.104,.087,3.198,IRON)
    box(side*1.384,1.187,.427,.114,.095,3.051,STEEL)
    box(side*1.403,1.966,1.506,.098,1.722,1.139,shell)
    box(side*1.459,2.232,1.514,.039,.672,.943,GLASS,M.GLASS)
    box(side*1.462,1.774,1.301,.043,.033,.212,STEEL)
    line([side*1.4,1.244,.159],[side*1.758,2.024,-.089],.093,IRON)
    const door=joint(side*1.709,2.033,-.097,()=>{
      box(side*1.709,2.033,-.134,.337,.231,.832,IRON,M.METAL)
      box(side*1.709,2.033,-.94,.13,1.037,.13,BLACK,M.TIRE,ALONG,'drum')
      box(side*1.709,2.033,-1.411,.179,.157,.179,IRON,M.METAL,ALONG,'drum')
      box(side*1.956,1.914,-.175,.229,.333,.395,MOSS)
    })
    door.side=side
    u.doors.push(door)
    // Turbine intakes, exhausts and heat shields sit above the door track.
    box(side*.952,3.152,.305,.923,.876,3.091,armor,M.PLAIN,ID,'trim')
    box(side*.951,3.18,-1.22,.782,.251,.782,DARK,M.METAL,ALONG,'drum')
    box(side*.951,3.18,-1.353,.669,.059,.669,BLACK,M.VENT,ALONG,'drum')
    box(side*.951,3.18,-1.404,.227,.157,.227,STEEL,M.METAL,ALONG,'drum')
    box(side*.987,3.197,1.859,.716,.954,.716,IRON,M.METAL,rot(1.454,side*.172),'drum')
    box(side*1.073,3.241,2.342,.567,.06,.567,BLACK,M.PLAIN,rot(1.454,side*.172),'drum')
    box(side*1.419,3.168,.558,.047,.415,1.283,DARK,M.LOUVER)
    // Stub wings and twin stores with exposed rocket-tube openings.
    box(side*1.963,1.421,-.777,2.398,.167,1.229,armor,M.PLAIN,rot(0,-side*.181,-side*.075),'trim')
    box(side*2.489,1.11,-.649,.275,.54,.697,shadow)
    box(side*2.482,.847,-.842,.658,1.948,.658,shell,M.METAL,ALONG,'drum')
    box(side*2.482,.847,-1.834,.608,.072,.608,IRON,M.METAL,ALONG,'drum')
    for(let i=0;i<6;i++) {
      const t=TAU*i/6
      box(side*2.482+.183*Math.cos(t),.847+.183*Math.sin(t),-1.877,.132,.026,.132,BLACK,M.PLAIN,ALONG,'rod')
    }
    box(side*2.979,1.32,-.453,.194,.236,1.172,shadow)
    box(side*2.986,1.081,-.559,.217,1.787,.217,IVORY,M.PLAIN,ALONG,'drum')
    box(side*2.986,1.081,-1.415,.221,.348,.221,IRON,M.METAL,ALONG,'ball')
    box(side*2.986,1.081,.213,.48,.065,.249,IVORY)
    box(side*3.165,1.342,-.423,.1,.095,.154,side<0?FLASH:0x45ec98,M.GLOW)
    line([side*.99,1.542,-2.806],[side*1.312,.368,-2.552],.106,STEEL)
    line([side*.713,.891,-1.688],[side*1.312,.368,-2.552],.08,IRON)
    box(side*1.312,.335,-2.552,.667,.252,.667,RUBBER,M.TIRE,ACROSS,'drum')
    box(side*1.312,.335,-2.552,.365,.268,.365,STEEL,M.METAL,ACROSS,'rod')
  }
  // Tapered tail boom with swept stabilizer, tail wheel and anti-torque fan.
  box(0,2.2,5.005,2.247,8.205,1.973,shell,M.PLAIN,rot(1.431),'cone')
  line([0,1.694,2.227],[0,2.688,8.014],.254,shadow)
  box(0,3.243,8.117,.236,2.824,1.042,armor,M.PLAIN,rot(.367),'trim')
  box(0,4.423,8.588,.235,.209,1.012,SAND,M.PLAIN,rot(.367))
  box(0,2.428,6.312,3.682,.098,.863,armor,M.PLAIN,ID,'trim')
  for(const side of SIDES){
    box(side*1.773,2.433,6.31,.071,.482,.684,shadow,M.PLAIN,rot(.22))
    box(side*.651,2.071,4.029,.048,.367,.115,SAND,M.PLAIN,rot(.33,side*.117))
    box(side*.617,2.092,4.364,.048,.367,.115,SAND,M.PLAIN,rot(.33,side*.117))
  }
  line([0,2.003,5.733],[0,.336,5.418],.112,STEEL)
  line([0,1.507,4.356],[0,.336,5.418],.061,DARK)
  box(0,.301,5.418,.594,.178,.594,RUBBER,M.TIRE,ACROSS,'drum')
  box(0,.301,5.418,.356,.192,.356,STEEL,M.METAL,ACROSS,'rod')
  box(.172,3.57,8.24,.346,.653,.346,IRON,M.METAL,ACROSS,'drum')
  u.tailRotor=joint(.413,3.57,8.24,()=>{
    for(let n=0;n<3;n++) {
      const a=TAU*n/3
      box(.413,3.57+.705*Math.cos(a),8.24+.705*Math.sin(a),.039,1.354,.123,BLACK,M.PLAIN,rot(a))
      box(.413,3.57+1.335*Math.cos(a),8.24+1.335*Math.sin(a),.049,.193,.131,AMBER,M.PLAIN,rot(a))
    }
  })
  flash(0,4.612,8.67,.128,.145,.186,FLASH,2)
  flash(0,3.482,1.811,.162,.125,.166,FLASH,3)
  // Main rotor and swashplate.
  box(0,3.593,0,.423,1.228,.423,IRON,M.METAL,ID,'drum')
  box(0,3.943,0,.815,.156,.815,STEEL,M.METAL,ID,'drum')
  box(0,4.194,0,.561,.328,.561,DARK,M.METAL,ID,'drum')
  u.blades=[]
  u.rotor=joint(0,4.145,0,()=>{
    for(let n=0;n<4;n++){
      const a=n*Math.PI*.5
      const x=Math.sin(a),z=Math.cos(a)
      line([0,3.933,0],[x*.892,4.125,z*.892],.078,STEEL)
      box(x*.53,4.148,z*.53,.123,.118,1.111,IRON,M.METAL,rot(0,a))
      u.blades.push([
        box(x*4.09,4.158,z*4.09,.363,.067,6.553,0x1b2024,M.PLAIN,rot(0,a,.068)),
        box(x*7.163,4.158,z*7.163,.375,.073,.279,0xe3aa38,M.PLAIN,rot(0,a,.068))
      ])
    }
  })
  // Independent stabilized chin turret.
  u.recoil=.079
  u.turret=joint(0,1.032,-4.246,()=>{
    box(0,1.032,-4.246,.761,.727,.727,shadow,M.PLAIN,ID,'ball')
    u.gun=joint(0,.969,-4.246,()=>{
      box(0,.969,-4.784,.248,1.133,.248,DARK,M.METAL,ALONG,'drum')
      for(const side of SIDES)box(side*.073,.969,-5.365,.086,.596,.086,BLACK,M.METAL,ALONG,'rod')
      box(0,.969,-5.628,.259,.116,.259,IRON,M.METAL,ALONG,'drum')
      muzzle(0,.969,-5.742)
    })
  })
}
