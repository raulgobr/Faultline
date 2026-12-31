import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,seeded} from '../src/game/common.js'
import {CrowdRig} from '../src/game/crowd-model.js'
import {BodyPool,ABOUT,BONE,FLOATS,memory} from '../src/game/crowd-bones.js'
import {outfit,KIT} from '../src/game/crowd-outfit.js'
import {NEUTRAL} from '../src/game/crowd-manner.js'
import {wardrobe} from '../src/game/wardrobe.js'
import {crowdShapes} from '../src/game/crowd-mesh.js'
import {Library} from '../src/render/people-model.js'
import {peopleBody} from './helpers/people-body.js'

const made=kinds=>{const {json,data}=peopleBody(kinds&&{kinds});return new Library(json,data)}
const plain=made([['man','civilian','male'],['woman','civilian','female']]),dressed=made()
const person=(role,more={})=>({id:1,role,occupation:role,p:vec(3,.02,60),face:vec(0,0,1),v:vec(),aim:vec(0,0,1),nozzle:vec(3.1,1.4,60.4),
  aiming:false,crouch:0,prone:0,lean:0,speed:0,phase:0,pending:0,panic:0,recover:0,figure:memory(),
  style:{...wardrobe(role,seeded(5)),size:1,bag:0,manner:NEUTRAL},...more})
function drawn(a,library,lod=0){
  const rig=new CrowdRig(),pool=new BodyPool(),look=outfit(a.style,a.role)
  rig.begin()
  pool.begin(library,1)
  rig.bodies=pool
  pool.group(library.choose(look,a.role,a.style),lod)
  rig.draw(a,lod)
  const told=what=>pool.rows[ABOUT[what]*8+3],o=BONE.head*8
  return {rig,look,told,kit:told('KIT')&255,shapes:rig.parts.map(p=>p.shape),head:vec(...pool.rows.slice(o,o+3)),
    part:shape=>rig.parts.find(p=>p.shape===shape)}
}
const WEAPON=/^(pistol|shotgun|rifle|branch)/

test('Whoever wears a uniform on a plain body gets the gear of the job',()=>{
  const soldier=drawn(person('truck'),plain),police=drawn(person('patrol'),plain),fire=drawn(person('engine'),plain),medic=drawn(person('ambulance'),plain)
  assert.ok(soldier.told('VEST')===soldier.look.vest+1&&police.told('VEST')===police.look.vest+1,'a vest in its own colour')
  assert.ok(fire.told('VEST')===0&&medic.told('VEST')===0)
  assert.ok(soldier.kit&KIT.CAMO&&soldier.kit&KIT.GLOVES&&soldier.kit&KIT.BELT)
  assert.ok(police.kit&KIT.BELT&&!(police.kit&KIT.CAMO))
  assert.ok(fire.kit&KIT.TAPE&&medic.kit&KIT.TAPE,'tape that shines in the light')
  assert.ok(soldier.part('combat')&&police.part('cap')&&fire.part('helmet')&&!medic.shapes.some(s=>/cap|helmet|combat/.test(s)))
  assert.ok(soldier.shapes.filter(s=>s==='trim').length>=3&&soldier.part('packBare'),'pouches and a pack')
  assert.ok(fire.part('drum')&&fire.part('ball'),'a bottle of air')
})

test('A body made for the job brings its own gear, and only the weapon is added',()=>{
  for(const role of ['patrol','truck','engine']){
    const {told,kit,shapes}=drawn(person(role),dressed)
    assert.ok(told('VEST')===0&&kit===0,role)
    assert.ok(shapes.every(s=>WEAPON.test(s)),role+': '+shapes)
  }
})

test('Headwear sits on the head, and what is on the back stays behind it',()=>{
  const shapes=crowdShapes()
  const reach=(m,axis)=>{
    let lo=9,hi=-9
    for(let i=0;i<shapes[m.shape].length;i+=8){
      const v=vec(...shapes[m.shape].slice(i,i+3)).multiply(m.s).applyQuaternion(m.q).add(m.p)[axis]
      lo=Math.min(lo,v);hi=Math.max(hi,v)
    }
    return [lo,hi]
  }
  for(const [role,shape] of [['truck','combat'],['patrol','cap'],['engine','helmet']]){
    const {part,head}=drawn(person(role),plain),[low,high]=reach(part(shape),'y')
    assert.ok(high-head.y>.09&&high-head.y<.2&&low-head.y>-.08,role+': '+[low-head.y,high-head.y].map(v=>v.toFixed(3)))
  }
  const {part}=drawn(person('truck'),plain)
  assert.ok(reach(part('packBare'),'z')[1]<60-.05,'the pack')
  assert.ok(drawn(person('engine'),plain).part('drum').p.z<60-.12,'the bottle')
})

test('Far away gear is colour alone: no parts, and the hat colours the hair',()=>{
  const a=person('truck'),{told,kit,shapes,look}=drawn(a,plain,2)
  assert.ok(told('VEST')===look.vest+1&&kit&KIT.CAMO)
  assert.ok(told('HAIR')===look.hatColor&&!(kit&KIT.HAT),'hair is only pressed down below a hat that is drawn')
  assert.ok(shapes.length<=1,'one bar for the rifle: '+shapes)
  assert.ok(drawn(a,plain,0).told('HAIR')===a.style.hair)
})

test('A safety vest covers the trunk and leaves the sleeves in their colour',()=>{
  let a
  for(let i=0;i<900&&!a;i++){
    const style={...wardrobe('civilian',seeded(i)),bag:0,manner:NEUTRAL}
    if(outfit(style,'civilian').vest)a=person('civilian',{style})
  }
  const {told,kit,look,part}=drawn(a,plain)
  assert.ok(told('COAT')===a.style.coat&&told('VEST')===look.vest+1&&kit&KIT.WAISTCOAT)
  assert.ok(part('helmet'))
})

test('Somebody who lies on the ground still wears the gear',()=>{
  const a=person('patrol',{dead:true,deathAge:3,airborne:false,coverage:1})
  const {told,shapes}=drawn(a,plain)
  assert.ok(told('VEST')>0&&shapes.includes('cap'))
})
