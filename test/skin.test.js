import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,seeded} from '../src/game/common.js'
import {CrowdRig} from '../src/game/crowd-model.js'
import {Frame} from '../src/game/crowd-rig.js'
import {BodyPool,restTurns,restJoints,ABOUT,BONE,FLOATS,LEAN,REST,memory} from '../src/game/crowd-bones.js'
import {Library,FINISH} from '../src/render/people-model.js'
import {wardrobe} from '../src/game/wardrobe.js'
import {outfit} from '../src/game/crowd-outfit.js'
import {Tracks} from '../src/game/tracks.js'
import {NEUTRAL} from '../src/game/crowd-manner.js'
import {crowdShapes} from '../src/game/crowd-mesh.js'
import {peopleBody} from './helpers/people-body.js'

const {json,data}=peopleBody(),library=new Library(json,data)
let seed=4
const person=(more={})=>({id:seed,role:'civilian',p:vec(3,.02,60),face:vec(Math.sin(.7),0,Math.cos(.7)),v:vec(),aim:vec(0,0,1),nozzle:vec(),
  speed:0,phase:0,pending:0,panic:0,recover:0,figure:memory(),style:{...wardrobe('civilian',seeded(seed++)),size:1.04,bag:0},...more})
const poses={
  standing:{},walking:{speed:1.4,phase:1.1},running:{speed:4.6,phase:2.3,panic:5},
  hiding:{panic:5,figure:{...memory(),brace:1}},
  shooting:{role:'patrol',occupation:'patrol',aiming:true,aim:vec(.2,.1,1).normalize(),nozzle:vec(3.2,1.4,60.5)}
}
// Draws one person into a pool of their own, or into parts.
function bones(a,{pool=new BodyPool(),lod=0,time=1,rig=new CrowdRig(),sample=null}={}){
  rig.begin()
  pool.begin(library,time)
  rig.bodies=pool
  pool.group(library.choose(outfit(a.style,a.occupation??a.role),a.occupation??a.role,a.style),lod)
  rig.draw(a,lod,a,sample)
  rig.bodies=null
  return {pool,rig}
}
const about=(pool,row,what)=>pool.rows[row*FLOATS+what*8+3]
const turnOf=(pool,row,bone)=>quat().fromArray(pool.rows,row*FLOATS+bone*8+4)
// Where the card draws a place of the rest pose that belongs to one bone.
function shown(pool,row,bone,[x,y,z]){
  const o=row*FLOATS+bone*8,j=pool.model.joints[bone],{rows}=pool
  return vec(x-j[0],y-j[1],z-j[2]).multiplyScalar(about(pool,row,ABOUT.SIZE))
    .applyQuaternion(turnOf(pool,row,bone)).add(vec(rows[o],rows[o+1],rows[o+2]))
}
const near=(a,b,limit,what)=>assert.ok(a.distanceTo(b)<limit,`${what} is ${(a.distanceTo(b)*1000).toFixed(1)} mm off`)

test('Somebody whose joints are where the rest pose has them shows the model exactly as it was made',()=>{
  const upright=new Frame(),trunk=new Frame(),pool=new BodyPool()
  for(const [n,{joints}] of library.models.entries()){
    for(const [i,q] of restTurns(joints).entries())assert.ok(Math.abs(q.length()-1)<1e-9,'bone '+i)
    const a=person(),at=i=>vec(...joints[i]),lean=Math.atan2(joints[2][2]-joints[0][2],joints[2][1]-joints[0][1])
    a.style.size=1
    pool.begin(library,1)
    pool.group(n,0)
    pool.start(a)
    trunk.heading(0,1,0,lean).p.copy(at(BONE.pelvis))
    pool.trunkAt(trunk)
    pool.skullAt({p:vec(...REST[BONE.head]),q:quat()})
    for(const s of [1,-1]){
      const leg=s>0?BONE.thighL:BONE.thighR,arm=s>0?BONE.upperArmL:BONE.upperArmR,foot=pool.foot(s)
      pool.leg(upright,at(leg),at(leg+1),at(leg+2),s)
      pool.arm(upright,at(arm),at(arm+1),at(arm+2),s)
      foot.p.copy(at(leg+2)).add(vec(0,-.028,.054))
      foot.q.identity()
    }
    pool.heading=upright.q
    pool.finish(a,a.style,outfit(a.style,'civilian'),LEAN,a.p)
    for(let i=0;i<17;i++){
      near(vec(...pool.rows.slice(i*8,i*8+3)),at(i),.001,`model ${n}, bone ${i}`)
      assert.ok(Math.abs(pool.rows[i*8+7])>.99999,`bone ${i} is turned by ${2*Math.acos(Math.abs(pool.rows[i*8+7]))}`)
    }
  }
})
test('Every bone sits on the joint that the pose code has computed',()=>{
  for(const [name,more] of Object.entries(poses)){
    const a=person(more),joints=new Map()
    const sample={head:{p:vec()},gaze:quat(),record(s,isLeg,...list){
      const q=list[3],p=list[4]
      list.slice(0,3).forEach((v,k)=>joints.set((isLeg?s>0?11:14:s>0?5:8)+k,v.clone().multiplyScalar(a.style.size).applyQuaternion(q).add(p)))
    }}
    const {pool}=bones(a,{sample})
    assert.equal(joints.size,12)
    for(const [bone,at] of joints)near(vec(...pool.rows.slice(bone*8,bone*8+3)),at,.001,name+': bone '+bone)
    near(vec(...pool.rows.slice(BONE.head*8,BONE.head*8+3)),sample.head.p,.001,name+': head')
  }
})
test('Hands, feet and head are where they are on somebody made of parts, also on those who lie on the ground',()=>{
  const lying={dead:true,coverage:1,age:2,downAt:0,velocity:vec(),q:quat()}
  for(const [name,more] of Object.entries({...poses,lying:{...lying,fall:0},lying2:{...lying,fall:1,p:vec(3,.02,61)}})){
    const a=person(more),plain=new CrowdRig()
    plain.begin()
    plain.draw(a,0,a)
    const {pool}=bones(a),part=shape=>plain.parts.filter(p=>p.shape===shape)
    assert.equal(pool.count,1,name)
    const feet=[13,16].map(b=>shown(pool,0,b,[REST[b][0],REST[b][1]-.028,REST[b][2]+.054]))
    const boots=part('boot')
    assert.equal(boots.length,2)
    for(const boot of boots)assert.ok(feet.some(p=>p.distanceTo(boot.p)<.002),name+': foot')
    const wrist=(b,part)=>Math.abs(vec(...pool.rows.slice(b*8,b*8+3)).distanceTo(part.p)-.062*a.style.size)
    for(const part of plain.parts.filter(p=>/^hand/.test(p.shape)))assert.ok(Math.min(wrist(7,part),wrist(10,part))<.002,name+': hand')
  }
})
test('Knees and elbows bend the way they do on a person, and the body keeps its front',()=>{
  const {pool}=bones(person({...poses.running,face:vec(0,0,1)})),front=bone=>vec(0,0,1).applyQuaternion(turnOf(pool,0,bone))
  for(const bone of ['pelvis','abdomen','chest','neck','head'])assert.ok(front(BONE[bone]).z>.75,bone+' faces ahead')
  for(const [upper,lower] of [[11,12],[14,15]]){
    const down=b=>vec(0,-1,0).applyQuaternion(turnOf(pool,0,b))
    // The shin swings behind the thigh, never in front of it.
    assert.ok(vec().crossVectors(down(upper),down(lower)).x>-.05,'knee '+upper)
  }
})
test('People with the same model and level lie side by side, and each row knows the row of the last picture',()=>{
  const rig=new CrowdRig(),pool=new BodyPool(),crowd=Array.from({length:40},(_,i)=>person({p:vec(i,.02,0)}))
  const picture=(list,time)=>{
    rig.begin()
    pool.begin(library,time)
    rig.bodies=pool
    for(const lod of [0,1]){
      pool.group(0,lod)
      for(const a of list.filter((_,i)=>i%2===lod))rig.draw(a,lod,a)
    }
    rig.bodies=null
    return pool.people.slice(0,pool.count)
  }
  const first=picture(crowd,1)
  assert.equal(first.length,40)
  for(let i=0;i<40;i++)assert.equal(about(pool,i,ABOUT.BEFORE),-1,'nobody was there before')
  const second=picture(crowd.slice(5),1.02)
  let next=0
  for(const g of pool.groups.slice(0,pool.used)){
    assert.equal(g.from,next)
    next+=g.count
  }
  assert.equal(next,35)
  second.forEach((a,i)=>assert.ok(first[about(pool,i,ABOUT.BEFORE)]===a))
  // Out of sight for one picture is a new start.
  picture(crowd,1.04)
  assert.equal(pool.people.slice(0,40).filter((_,i)=>about(pool,i,ABOUT.BEFORE)<0).length,5)
})
test('Far away a pose serves for a few pictures and goes on at its last speed, with the bag',()=>{
  const a=person({...poses.walking}),pool=new BodyPool(),rig=new CrowdRig(),hand=BONE.handL*8+2,shin=BONE.shinL*8+4
  a.style.bag=0x334455
  const picture=(time,lod=2)=>{
    a.p.x+=.02
    a.phase+=.1
    bones(a,{pool,rig,lod,time})
    return [pool.rows.slice(0,17*8),rig.parts[0].p.clone()]
  }
  // Two poses tell how fast everything moves.
  const [first]=picture(1),[second,bag]=picture(1.016),[third,moved]=picture(1.032)
  assert.ok(Math.abs(second[hand]-first[hand])>.003,'the arms swing')
  for(let i=0;i<17*8;i++)if(i%8!==3)assert.ok(Math.abs(third[i]-2*second[i]+first[i])<2e-5,'value '+i)
  assert.equal(about(pool,0,ABOUT.BEFORE),0)
  near(moved,bag.add(vec(.02,0,0)),4e-3,'bag')
  // Close by the legs follow the stride itself in every picture.
  const [fourth]=picture(1.048,0),on=bones(person({...poses.walking,id:a.id,p:a.p,phase:a.phase,style:a.style})).pool.rows
  assert.ok(Math.abs(fourth[shin]-on[shin])<1e-6)
})
test('The latest three wounds reach the card with place, size, age and bone',()=>{
  const wounds=[[2,9],[2,1],[12,2],[5,3]].map(([bone,at],i)=>({bone,x:.01*i,y:-.05,z:.09,r:.04+i*.01,at}))
  const {pool}=bones(person({wounds}),{time:10}),o=34*4,{rows}=pool,{joints}=pool.model
  const [place,age]=[i=>[...rows.slice(o+i*4,o+i*4+4)],i=>rows[o+12+i]]
  place(0).forEach((v,k)=>assert.ok(Math.abs(v-[joints[5][0]+.03,joints[5][1]-.05,joints[5][2]+.09,.07][k])<1e-6))
  assert.deepEqual([age(0),age(1),age(2)],[7,8,9])
  assert.equal(rows[o+15],5+12*32+2*1024)
  // The next picture of somebody unhurt in the same row is clean.
  const clean=bones(person(),{pool,time:11}).pool
  assert.ok(clean.rows.slice(o,o+16).every(v=>v===0))
})
test('What people carry stays made of parts and moves with the body',()=>{
  const a=person({...poses.shooting}),rig=new CrowdRig(),{pool}=bones(a,{rig:Object.assign(rig,{marking:true})})
  assert.ok(rig.count>0&&rig.parts.every(p=>/^(pistol|shotgun)/.test(p.shape)),'a weapon')
  assert.ok(!rig.parts.some(p=>/boot|face|hand|thigh|shin/.test(p.shape)),'no limbs')
  assert.equal(rig.marked,1)
  assert.ok(rig.marks[0].key===a&&rig.marks[0].row===0&&rig.marks[0].to===rig.count)
  const tracks=new Tracks()
  for(let i=0;i<2;i++){
    a.p.x+=.1
    tracks.begin(false)
    bones(a,{pool,time:1+i*.02})
    pool.follow(tracks)
  }
  assert.ok(pool.numbers[0]>1&&pool.numbers[0]===about(pool,0,ABOUT.TRACK))
})
test('The straps of a bag are cloth on the body, the bag itself stays behind it or at the hip',()=>{
  const shapes=crowdShapes(),strap=(bag,satchel)=>{
    const a=person({face:vec(0,0,1),style:{...wardrobe('civilian',seeded(5)),size:1,bag,manner:NEUTRAL}})
    outfit(a.style,'civilian').satchel=satchel
    const {pool,rig}=bones(a),front=({shape,p,q,s})=>{
      let z=-9
      for(let i=0;i<shapes[shape].length;i+=8)z=Math.max(z,vec(...shapes[shape].slice(i,i+3)).multiply(s).applyQuaternion(q).z+p.z-a.p.z)
      return z
    }
    return {told:about(pool,0,ABOUT.STRAP),shapes:rig.parts.map(p=>p.shape),deep:rig.parts.map(front)}
  }
  assert.ok(strap(0,false).told===0&&strap(0,false).shapes.length===0,'nobody without a bag has straps')
  const back=strap(0x63554a,false),side=strap(0x63554a,true)
  assert.ok(back.told===0x63554a+1&&side.told===-0x63554a-1,'colour, and the sign tells one kind from the other')
  assert.ok(back.shapes.length===1&&back.deep[0]<0,'no piece of the backpack in front of the trunk')
  assert.ok(side.shapes.length===1)
})

test('Hair suits the complexion',()=>{
  const light=c=>(c>>16&255)*.3+(c>>8&255)*.59+(c&255)*.11
  let dark=0
  for(let i=0;i<400;i++){
    const {skin,hair}=wardrobe('civilian',seeded(i))
    if(light(skin)>125)continue
    dark++
    assert.ok(light(hair)<70||(hair>>16&255)-(hair&255)<24,'dark or grey, '+hair.toString(16))
  }
  assert.ok(dark>100)
})

test('Everybody keeps one body that suits work, sex and skin, and a file with a hole in it is refused',()=>{
  const works={patrol:'officer',apc:'soldier',truck:'soldier',engine:'firefighter',ambulance:'civilian',civilian:'civilian'}
  for(const [work,role] of Object.entries(works)){
    const style=wardrobe(work,seeded(8)),look=outfit(style,work),body=library.choose(look,work,style)
    assert.equal(library.models[body].role,role)
    assert.equal(library.choose(look,work,style),body)
  }
  for(let i=0;i<30;i++){
    const style=wardrobe('civilian',seeded(i)),look=outfit(style,'civilian')
    assert.equal(library.models[library.choose(look,'civilian',style)].woman,look.woman)
  }
  assert.throws(()=>new Library(json,data.subarray(0,data.length-8)),/bad range/)
  // Vertices as the shader expects them.
  const [level]=library.models[0].lods,bytes=new DataView(data.buffer,level.vertices),finishes=new Set()
  for(let i=0;i<level.count;i++){
    assert.equal([20,21,22,23].reduce((sum,k)=>sum+bytes.getUint8(i*24+k),0),255)
    finishes.add(bytes.getInt16(i*24+6,true))
  }
  for(const name of ['SKIN','HAIR','COAT','LEGS','SHOES','EYES'])assert.ok(finishes.has(FINISH[name]),name)
  assert.ok(LEAN>0&&LEAN<1)
})
