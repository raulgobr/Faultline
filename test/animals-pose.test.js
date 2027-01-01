import assert from 'node:assert/strict'
import test from 'node:test'
import {Quaternion,Vector3} from 'three'
import {GAITS,MEASURES,ROW,gaitOf,pose,strideOf} from '../src/game/wildlife-pose.js'
import {BONE,BONES,NAMES} from '../src/game/wildlife-kinds.js'
import {newAnimal} from '../src/game/wildlife.js'
import {packed} from '../tools/models/animals.mjs'
import {bakedFile,bakedShapes} from './helpers/models.js'

const row=new Float32Array(ROW),q=new Quaternion(),v=new Vector3()
// A point that bone `name` carries, given beside its joint at rest.
function carried(name,offset){
  const o=BONE[name]*8
  return v.copy(offset).applyQuaternion(q.fromArray(row,o+4)).add({x:row[o],y:row[o+1],z:row[o+2]}).clone()
}
const feet=[['footL','ankle','hindToe',-1],['hoofL','fetlock','toe',-1],['footR','ankle','hindToe',1],['hoofR','fetlock','toe',1]]
// Where the four toes are, in the order of the footfall table.
const toes=(m)=>feet.map(([bone,joint,toe])=>{
  const a=m.joints[joint],b=m.joints[toe]
  return carried(bone,new Vector3(0,b[1]-a[1],a[0]-b[0]))
})
const slope=(x,z)=>.18*x-.11*z
const dt=1/60

for(const [name,speed] of [['hind',1.1],['stag',1.2],['wolf',1.3],['fox',1],['bear',1],['boar',1],['roe',1]])test(`the feet of a walking ${name} stand still on the slope while they carry it`,()=>{
  const kind=NAMES.indexOf(name),m=MEASURES[kind],gait=gaitOf(m,speed),a=newAnimal(name,0,0,.5)
  Object.assign(a,{speed,yaw:.7,size:1})
  assert.ok(gait===GAITS.walk)
  // Standing on the slope: the body leans with the ground, as Bodies.stand() does it.
  const across=Math.cos(a.yaw),along=Math.sin(a.yaw)
  a.tilt=Math.atan(-.18*along+.11*across);a.lean=Math.atan(.18*across+.11*along)*.42
  let slip=0,off=0,seen=0
  const last=[null,null,null,null]
  for(let i=0;i<240;i++){
    a.x-=Math.sin(a.yaw)*speed*dt;a.z-=Math.cos(a.yaw)*speed*dt;a.y=slope(a.x,a.z)
    a.phase+=speed*dt/strideOf(m,speed)
    pose(a,row,0,slope)
    toes(m).forEach((p,k)=>{
      const at=a.phase-gait.at[k],part=(at-Math.floor(at))/gait.stay
      if(part<.05||part>.95){last[k]=null;return}
      if(last[k])slip=Math.max(slip,Math.hypot(p.x-last[k].x,p.z-last[k].z)/dt)
      off=Math.max(off,Math.abs(p.y-slope(p.x,p.z)))
      last[k]=p
      seen++
    })
  }
  assert.ok(seen>200)
  assert.ok(slip<speed*.16,`a foot slides at ${slip.toFixed(2)} m/s`)
  assert.ok(off<.05*m.tall,`a toe is ${(off*100).toFixed(1)} cm off the ground`)
})
test('a gallop has moments in the air, a walk has none',()=>{
  const down=(gait,phase)=>gait.at.filter(at=>((phase-at)%1+1)%1<gait.stay).length
  const least=gait=>Math.min(...Array.from({length:200},(_,i)=>down(gait,i/200)))
  assert.ok(least(GAITS.walk)>=2)
  assert.equal(least(GAITS.gallop),0)
  assert.equal(least(GAITS.bound),0)
})
test('every bone stays a turn of length one at its place, whatever the animal does',()=>{
  for(const [kind,name] of NAMES.entries())for(const more of [{},{down:1},{down:1,sip:1},{lie:1},{alert:1,look:1.2},{speed:12,phase:.3},{limp:1,pivot:.6},{lie:.5,bend:.3}]){
    pose({...newAnimal(name,3,4,.4),...more},row,0,()=>0)
    for(let b=0;b<BONES.length;b++){
      const o=b*8,l=Math.hypot(row[o+4],row[o+5],row[o+6],row[o+7])
      assert.ok(Math.abs(l-1)<1e-3,`${name} ${BONES[b]}`)
      assert.ok(Math.hypot(row[o]-3,row[o+1],row[o+2]-4)<MEASURES[kind].tall*2.6,`${name} ${BONES[b]} is ${Math.hypot(row[o]-3,row[o+1],row[o+2]-4).toFixed(2)} m away`)
    }
  }
})
test('a grazing animal has its mouth at the ground',()=>{
  for(const name of NAMES){
    const m=MEASURES[NAMES.indexOf(name)],j=m.joints
    pose({...newAnimal(name,0,0,.5),down:1,size:1},row,0,()=>0)
    const nose=carried('head',new Vector3(0,j.nose[1]-j.head[1],j.head[0]-j.nose[0]))
    assert.ok(nose.y<.17*m.tall&&nose.y>-.06*m.tall,`${name}: ${(nose.y*100).toFixed()} cm`)
  }
})
test('all animals are in the file, with enough triangles near and few far away',()=>{
  const shapes=bakedShapes()
  assert.ok(bakedFile('animals').length<920000)
  for(const name of NAMES){
    const [near,middle,far]=['+','','-far'].map(level=>shapes.get('animal-'+name+level)?.length/3)
    assert.ok(near>=6000,`${name} ${near}`)
    assert.ok(middle<near*.45&&far<800,`${name} ${middle} ${far}`)
  }
})
test('three bones and their shares fit into two half floats',()=>{
  const [a,b]=packed([[7,.5],[21,.3],[3,.2]])
  assert.ok(Number.isFinite(a)&&Number.isFinite(b))
})
