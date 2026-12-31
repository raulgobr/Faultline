// What shells do to people: a row that takes one each from close by, the same
// from across the street, and a group of three in a single cone.
import {fall} from './fall.mjs'

// The empty avenue, the row of people and the side view are those of the falls.
const [,prepare]=fall
const line=93
const setup=`(async()=>{
  const {fireShell}=await import('/src/game/shotgun.js')
  // One shell for person i from this many metres, at this height.
  run.shell=(i,metres,height=1.2,dir=[1,0,0])=>{
    const a=run.cast[i],to=a.p.clone().add(vec(0,height,0)),way=vec(...dir).normalize()
    fireShell(run.arena,to.clone().addScaledVector(way,-metres).add(vec(0,.35,0)),way.clone().setY(-.35/metres).normalize())
    return run.cast.filter(a=>a.dead).length
  }
  return 1
})()`
const act=code=>({eval:`(()=>{${code};return run.cast.map(a=>a.dead?'dead':a.injury?.severity??0).join()})()`})
const film=(name,moments,eye=[0,1.5,line+7],target=[0,.62,line],fov=33)=>
  moments.flatMap((n,i)=>[...(n?[{tick:n}]:[]),{shot:'shot-'+name+'-'+i,eye,target,fov}])
const fallen=[2,6,10,14,20,40,90]
export const shotpeople=[
  {tick:4},prepare,{eval:setup},
  // The muzzles are halfway between two people.
  act(`run.row([90,-90,20],{seed:80,gap:4.2});run.each((a,i)=>run.shell(i,2.6))`),...film('close',fallen,[1.4,1.6,line+9],[1.4,.62,line],40),
  act(`run.row([90,-90,20],{seed:33,gap:4.2});run.each((a,i)=>run.shell(i,2.6,.45))`),...film('legs',fallen,[1.4,1.6,line+9],[1.4,.62,line],40),
  act(`run.row([90,-90,20,180,60],{seed:20,gap:2.6});run.each((a,i)=>run.shell(i,24))`),...film('far',fallen,[1.4,1.6,line+9],[1.4,.62,line],40),
  // From behind the gun: three people shoulder to shoulder at twelve metres.
  act(`run.row([0,20,-15],{seed:5,gap:.46,z:88});run.shell(1,12,1.2,[0,0,-1])`),...film('cone',fallen,[.3,1.67,96],[0,1,88],38)
]
