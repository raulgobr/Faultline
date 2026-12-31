import {Matrix4} from 'three'
import {MAT as M,ID,vec,quat,clamp,part,rot,UP} from './common.js'
import {gravity} from './physics.js'
import {WATER,onLand,waterPoint} from './world.js'
import {buildMissile} from './fighter-model.js'
import {fighterPieces} from './fighter-mesh.js'
import {skinned} from './fighter-paint.js'
import {closeUps} from './close-ups.js'
import {intercept} from './missiles.js'
import {markStrike} from './sighting.js'

// Rockets, missiles and bombs of the player's aircraft on their way, and the flares.
// hangar.js keeps them in `shots` and `flares` and moves them once a step.
//   rocket   follows the crosshair, or the locked target. missile  the target only
const kinds={
  rocket:{from:62,top:185,thrust:210,turn:2.7,burn:1.5,life:4.6,blast:5.4,direct:64,fuse:2.6},
  missile:{from:20,top:330,thrust:170,turn:2.5,burn:2.4,life:8,blast:7,direct:105,fuse:5.5},
  bomb:{life:16,blast:10.5,direct:130,crater:7.4}
}
const MOST=48,FLARE_LIFE=2.9
const ALONG=rot(Math.PI*.5),STEEL=0x8f9694,OLIVE=0x4d5748,BAND=0xd9a22c
const rocketParts=[part(0,0,0,.17,1.5,.17,0xd9dbd6,M.PLAIN,ALONG,'drum'),part(0,0,-.84,.17,.26,.17,OLIVE,M.PLAIN,rot(-Math.PI*.5),'cone'),
  part(0,0,.62,.52,.02,.3,STEEL,M.METAL),part(0,0,.62,.02,.52,.3,STEEL,M.METAL)]
const bombParts=[part(0,0,0,.42,1.5,.42,OLIVE,M.PLAIN,ALONG,'drum'),part(0,0,-.75,.42,.9,.42,OLIVE,M.PLAIN,ID,'ball'),
  part(0,0,-.35,.435,.07,.435,BAND,M.PLAIN,ALONG,'drum'),part(0,0,.8,.8,.03,.5,STEEL,M.METAL,rot(0,0,.78)),part(0,0,.8,.03,.8,.5,STEEL,M.METAL,rot(0,0,.78))]
// With the baked models each of them is one shape in several finishes.
const whole=(name,color)=>{const {p,s}=fighterPieces()[name].box;return [skinned(part(...p,...s,color,M.PLAIN,ID,name))]}
let missileParts=null,rich=null
export function shapeOf({kind}){
  if(kind==='missile')return missileParts??=buildMissile().parts.filter(a=>a.shape!=='plume')
  if(!closeUps.has('jetBomb'))return kind==='bomb'?bombParts:rocketParts
  rich??={bomb:whole('jetBomb',OLIVE),rocket:whole('jetRocket',0xd9dbd6)}
  return rich[kind]
}

const dir=vec(),aim=vec(),axis=vec(),side=vec(),up=vec(),basis=new Matrix4()
function face(shot){
  dir.copy(shot.v).normalize()
  side.crossVectors(dir,UP)
  if(side.lengthSq()<1e-4)side.set(1,0,0)
  up.crossVectors(side.normalize(),dir)
  shot.q.setFromRotationMatrix(basis.makeBasis(side,up,dir.negate()))
}
function add(arena,craft,kind,p,v,target){
  const {shots}=arena.hangar
  if(shots.length>=MOST)return null
  const shot={kind,p:p.clone(),v,q:quat(),age:0,life:kinds[kind].life,craft,source:craft.obj,target,goal:vec(),burning:kind!=='bomb'}
  face(shot)
  shots.push(shot)
  return shot
}
export function fireRocket(arena,craft,p,way,target){
  const shot=add(arena,craft,'rocket',p,way.clone().multiplyScalar(kinds.rocket.from).add(craft.v),target)
  if(shot)arena.emit('rocketFire',p.clone(),1,way.clone(),shot)
}
export function fireMissile(arena,craft,p,target){
  const v=craft.v.clone().addScaledVector(axis.set(0,-1,0).applyQuaternion(craft.obj.q),4)
  const shot=add(arena,craft,'missile',p,v.setLength(v.length()+kinds.missile.from),target)
  if(shot)arena.emit('rocketFire',p.clone(),1.8,v.clone().normalize(),shot)
}
export function fireBomb(arena,craft,p){
  const shot=add(arena,craft,'bomb',p,craft.v.clone().addScaledVector(axis.set(0,-1,0).applyQuaternion(craft.obj.q),5),null)
  if(shot)arena.emit('bombDrop',p.clone(),1,shot.v.clone().normalize(),shot)
}
export function lightFlare(arena,p,v,way){
  const {flares}=arena.hangar
  if(flares.length>=MOST)return
  flares.push({p:p.clone(),v:v.clone().multiplyScalar(.55).add(arena.scatter(5)).add(axis.set(way*9,-4,0)),age:0})
}

// Where it is going now. A rocket whose helicopter is gone flies on straight.
function guide(shot,rule,dt){
  const {target,craft}=shot,speed=shot.v.length()
  if(target&&(target.hp<=0||target.wrecked||!target.p))shot.target=null
  if(shot.target){
    shot.goal.copy(target.p)
    if(target.v)shot.goal.addScaledVector(target.v,Math.min(1.2,shot.p.distanceTo(target.p)/Math.max(speed,120)))
  }else if(shot.kind==='rocket'&&craft.aim&&craft.hp>0&&!craft.left)shot.goal.copy(craft.aim.p)
  else shot.goal.copy(shot.p).addScaledVector(shot.v,2)
  shot.burning=shot.age<rule.burn
  dir.copy(shot.v).divideScalar(speed)
  aim.subVectors(shot.goal,shot.p)
  const left=aim.length()
  if(shot.age>.12&&left>1){
    const angle=Math.acos(clamp(dir.dot(aim.divideScalar(left)),-1,1)),most=rule.turn*dt*(left<60?1.7:1)
    if(angle>1e-4&&axis.crossVectors(dir,aim).lengthSq()>1e-9)dir.applyAxisAngle(axis.normalize(),Math.min(angle,most))
  }
  shot.v.copy(dir).multiplyScalar(shot.burning?Math.min(Math.max(rule.top,speed),speed+rule.thrust*dt):Math.max(90,speed-14*dt))
}
function explode(arena,shot,p,way,hit,sea=false){
  const rule=kinds[shot.kind],power=arena.perks?.blast??1,radius=rule.blast*Math.min(1.6,power)
  if(sea){
    arena.emit('splash',p.clone(),radius)
    arena.shock(p,radius*.9,.5,shot.source)
    p=p.clone().setY(WATER+.3)
  }
  if(hit?.obj)markStrike(arena,hit.p,hit.obj)
  const target=hit?.obj?.military?hit.obj:shot.target
  if(target?.military&&target.hp>0&&target.p.distanceTo(p)<rule.fuse+5)
    arena.response?.damage(target,p,rule.direct*(arena.perks?.damage??1),way)
  else if(hit?.obj?.vehicle)arena.damageVehicle(hit.obj,p,hit.normal,.85)
  arena.blast(p,radius,way,hit,shot.source,shot)
  if(hit?.obj?.kind!=='ground'||!onLand(p.x,p.z))return
  const bowl=arena.craters?.hit(p,rule.crater??radius*.6,false)
  if(bowl)arena.excavate(bowl,p)
}
// Passing this close to a target in the air is as good as a hit.
function closeBy(shot,rule,reach){
  const {target}=shot
  if(!target||!rule.fuse)return -1
  const along=aim.subVectors(target.p,shot.p).dot(dir),off=aim.lengthSq()-along*along
  return along>=0&&along<=reach+rule.fuse&&off<rule.fuse**2?clamp(along-rule.fuse*.4,0,reach):-1
}
function advance(arena,shot,dt){
  const rule=kinds[shot.kind]
  shot.age+=dt
  if(shot.kind==='bomb')shot.v.y-=gravity*1.4*dt
  else guide(shot,rule,dt)
  dir.copy(shot.v).normalize()
  const reach=shot.v.length()*dt+.01,way=dir.clone()
  const missile=intercept(arena,shot.p,way,reach,dt)
  if(missile){explode(arena,shot,missile,way,null);return false}
  const hit=arena.physics.ray(shot.p,way,reach,shot.age<.8&&shot.source?.body?shot.source:null,true)
  const free=hit?.dist??reach,sea=waterPoint(shot.p,way,free),person=arena.crowd?.personRay?.(shot.p,way,free)
  const near=closeBy(shot,rule,free)
  if(person)explode(arena,shot,person.p,way,null)
  else if(sea)explode(arena,shot,sea,way,null,true)
  else if(near>=0)explode(arena,shot,shot.p.clone().addScaledVector(way,near),way,null)
  else if(hit)explode(arena,shot,hit.p,way,hit)
  else if(shot.age>shot.life)explode(arena,shot,shot.p.clone(),way,null)
  else{
    shot.p.addScaledVector(shot.v,dt)
    face(shot)
    return true
  }
  return false
}

export function advanceFlight(arena,{shots,flares},dt){
  for(let i=shots.length-1;i>=0;i--)if(!advance(arena,shots[i],dt))shots.splice(i,1)
  for(let i=flares.length-1;i>=0;i--){
    const a=flares[i]
    a.age+=dt
    a.v.multiplyScalar(Math.exp(-1.3*dt)).y-=gravity*.55*dt
    a.p.addScaledVector(a.v,dt)
    if(a.age>FLARE_LIFE||a.p.y<WATER)flares.splice(i,1)
  }
}
