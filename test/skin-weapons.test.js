import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,seeded} from '../src/game/common.js'
import {CrowdRig} from '../src/game/crowd-model.js'
import {BodyPool,BONE} from '../src/game/crowd-bones.js'
import {Library} from '../src/render/people-model.js'
import {wardrobe} from '../src/game/wardrobe.js'
import {outfit} from '../src/game/crowd-outfit.js'
import {weaponPieces} from '../src/game/weapon-mesh.js'
import {MUZZLE} from '../src/game/crowd-weapons.js'
import {drawCrowd} from '../src/game/crowd-figure.js'
import {peopleBody} from './helpers/people-body.js'

const {json,data}=peopleBody(),library=new Library(json,data)
const face=vec(Math.sin(.6),0,Math.cos(.6))
function person(role,more={}){
  const a={id:4,role,p:vec(3,.02,60),face:face.clone(),v:vec(),aim:face.clone(),nozzle:vec(),speed:0,phase:0,pending:0,panic:0,recover:0,
    aiming:false,crouch:0,prone:0,lean:0,style:{...wardrobe(role,seeded(5)),size:1.03},...more}
  a.nozzle.copy(a.p).addScaledVector(a.face,.43).y+=1.36
  a.aim.normalize()
  outfit(a.style,role)
  return a
}
function drawn(a,{bodies=true,lod=0}={}){
  const rig=new CrowdRig(),pool=new BodyPool()
  rig.begin()
  if(bodies){
    pool.begin(library,1)
    rig.bodies=pool
    pool.group(library.choose(a.style.outfit,a.role,a.style),lod)
  }
  rig.draw(a,lod)
  const joint=bone=>vec().fromArray(pool.rows,BONE[bone]*8)
  return {rig,joint,guns:rig.parts.filter(m=>/^(rifle|shotgun|pistol|branch)/.test(m.shape))}
}
// A point of the weapon in the world, from the part that shows it.
function onGun(m,x,y,z){
  const {p}=weaponPieces()[m.shape]
  return vec(x-p[0],y-p[1],z-p[2]).applyQuaternion(m.q).add(m.p)
}
const aims={ahead:face.clone(),up:face.clone().setY(.9),down:face.clone().setY(-.4)}

test('A rifle at the shoulder has its muzzle where shots leave, and both hands on it',()=>{
  for(const role of ['truck','apc'])for(const [name,aim] of Object.entries(aims)){
    const a=person(role,{aiming:true,aim:aim.clone()}),{guns,joint}=drawn(a),[m]=guns
    const muzzle=a.nozzle.clone().addScaledVector(a.aim,MUZZLE)
    assert.equal(m.shape,'rifleMetal')
    assert.ok(onGun(m,0,0,MUZZLE).distanceTo(muzzle)<.002,name)
    assert.ok(onGun(m,0,-.1,-.09).distanceTo(joint('handR'))<.11,name+': right hand')
    assert.ok(onGun(m,0,-.03,.12).distanceTo(joint('handL'))<.11,name+': left hand')
    for(const s of 'LR'){
      const upper=joint('upperArm'+s).distanceTo(joint('foreArm'+s)),lower=joint('foreArm'+s).distanceTo(joint('hand'+s))
      assert.ok(Math.abs(upper-.303*a.style.size)<.002&&Math.abs(lower-.303*a.style.size)<.002,`${name}: arm ${s} ${upper} ${lower}`)
    }
  }
})
test('The butt stays at the right shoulder of soldiers who shoot',()=>{
  const {guns:[m],joint}=drawn(person('truck',{aiming:true}))
  const butt=onGun(m,0,-.03,-.33),chest=joint('upperArmR').lerp(joint('upperArmL'),.3)
  assert.ok(butt.distanceTo(chest)<.17,`${butt.distanceTo(chest)}`)
  assert.ok(butt.distanceTo(joint('upperArmR'))<butt.distanceTo(joint('upperArmL')))
})
test('Whoever does not shoot carries a rifle muzzle down, and has a pistol put away',()=>{
  const {guns:[rifle],joint}=drawn(person('apc'))
  assert.ok(onGun(rifle,0,0,MUZZLE).y<onGun(rifle,0,0,-.33).y-.3)
  assert.ok(onGun(rifle,0,-.03,.12).distanceTo(joint('handL'))<.11)
  const police=[2,3,4,5,6,7,8,9].map(n=>person('patrol',{style:{...wardrobe('patrol',seeded(n)),size:.93+n*.013}}))
  const tools=police.map(a=>a.style.outfit.tool)
  assert.ok(tools.includes('pistol')&&tools.includes('shotgun'))
  for(const [i,a] of police.entries()){
    assert.equal(drawn(a).guns.length>0,tools[i]==='shotgun')
    a.aiming=true
    assert.ok(drawn(a).guns.every(m=>m.shape.startsWith(tools[i]))&&drawn(a).guns.length>0)
  }
  assert.equal(drawn(person('civilian')).guns.length+drawn(person('ambulance')).guns.length,0)
})
test('Smooth bodies and bodies made of parts hold the weapon in the same place',()=>{
  for(const more of [{aiming:true},{aiming:false},{aiming:true,prone:1}]){
    const a=person('truck',more),[x]=drawn(a).guns,[y]=drawn(a,{bodies:false}).guns
    assert.ok(x.shape===y.shape&&x.p.distanceTo(y.p)<1e-6&&x.q.angleTo(y.q)<1e-6)
  }
})
test('Whoever aims straight up or down holds the weapon by their own front, not by that of the last person',()=>{
  const side=vec(face.z,0,-face.x)
  for(const [role,tool] of [['patrol','pistol'],['engine','branch']])for(const s of [1,-1]){
    const a=person(role,{aiming:true,aim:vec(0,s,0)})
    a.style.outfit.tool=tool
    const turns=[face.clone().negate(),side].map(other=>{
      drawn(person('truck',{aiming:true,aim:other.clone()}))
      return drawn(a).guns[0].q.clone()
    })
    assert.ok(turns[0].angleTo(turns[1])<1e-6,`${tool} depends on who came before, ${turns[0].angleTo(turns[1])}`)
    assert.ok(vec(0,0,1).applyQuaternion(turns[0]).y*s>.999,tool+' points the right way')
    assert.ok(vec(1,0,0).applyQuaternion(turns[0]).dot(side)>.999,tool+' lies across the front')
  }
})
test('Every weapon in hand is still there at the farthest level, as one simple bar',()=>{
  for(const [role,tool] of [['patrol','pistol'],['patrol','shotgun'],['apc','rifle'],['engine','branch']]){
    const a=person(role,{aiming:true})
    a.style.outfit.tool=tool
    const before=drawn(person(role,{aiming:false,occupation:role,role:'civilian'}),{lod:2}).rig.parts.length
    const {rig}=drawn(a,{lod:2}),bars=rig.parts.filter(m=>m.shape==='box')
    assert.equal(rig.parts.length,before+1,tool)
    assert.equal(bars.length,1,tool)
    const near=drawn(a).guns,[bar]=bars,long=Math.max(bar.s.x,bar.s.y,bar.s.z),real=Math.max(...near.map(m=>Math.max(m.s.x,m.s.y,m.s.z)))
    assert.ok(long>real*.8&&long<real*1.4,`${tool} ${long} for ${real}`)
    assert.ok(bar.p.distanceTo(near[0].p)<.25,tool)
  }
})
test('A rifle comes up within a third of a second, without a jump',()=>{
  const a=person('truck'),crowd={people:[a],time:3,dt:1/60,jets:[],rig:new CrowdRig(),occupants:{build(){}},cutCount:0,arena:{detail:2},bodies:null}
  const view={eye:vec(3,1.6,55),q:quat().setFromAxisAngle(vec(0,1,0),Math.PI),fov:72,aspect:1.7,people:library}
  const aim=()=>{
    crowd.time+=crowd.dt
    drawCrowd(crowd,view)
    const m=crowd.rig.parts.find(p=>p.shape==='rifleMetal')
    return vec(0,0,1).applyQuaternion(m.q)
  }
  const ways=[aim(),aim()]
  a.aiming=true
  for(let i=0;i<60;i++)ways.push(aim())
  const end=ways.at(-1),steps=ways.findIndex(way=>way.angleTo(end)<.1)-1
  assert.ok(end.angleTo(a.aim)<.2&&ways[1].angleTo(end)>.7,`${end.angleTo(a.aim)} off at the end`)
  assert.ok(steps>6&&steps<=21,steps+' pictures')
  ways.reduce((a,b)=>(assert.ok(a.angleTo(b)<.25,`turns by ${a.angleTo(b)} in one picture`),b))
})
test('The rifle of a fallen soldier ends up flat beside the hand',()=>{
  const a=person('truck',{dead:true,deathAge:3,deathGroundAge:2.5,fallDir:face.clone(),coverage:1}),{guns:[m],joint}=drawn(a)
  assert.ok(onGun(m,0,0,0).y<.12&&onGun(m,0,0,MUZZLE).y<.12&&onGun(m,0,0,-.33).y>0)
  assert.ok(onGun(m,0,0,0).distanceTo(joint('handR'))<.2)
  assert.ok(Math.abs(vec(0,1,0).applyQuaternion(m.q).y)<.2,'on its side')
})
test('Weapon meshes face outwards, fill their box and stay small',()=>{
  for(const [name,{mesh,s}] of Object.entries(weaponPieces())){
    assert.ok(mesh.length/24<620&&mesh.every(Number.isFinite),name)
    for(let i=0;i<mesh.length;i+=24){
      const at=k=>vec(mesh[i+k]*s[0],mesh[i+k+1]*s[1],mesh[i+k+2]*s[2]),n=vec()
      for(const k of [3,11,19])n.add(vec().fromArray(mesh,i+k))
      const a=at(0),cross=at(8).sub(a).cross(at(16).sub(a))
      assert.ok(cross.dot(n)>0,name)
      for(const k of [0,1,2])assert.ok(Math.abs(mesh[i+k])<=.50001,name)
    }
  }
})
