// What weapons do to furnished rooms: a rocket down the length of an office,
// shells into walls and furniture from close by, and the hole that a rocket
// from the street leaves in front of rooms.
import {open,spot} from './rooms.mjs'

const stand=at=>({eval:`lab.aim(run.spots['${at}'].eye,run.spots['${at}'].target),1`})
const shell=(ticks,weapon=8)=>[{tick:1,fire:1,weapon},...(ticks>1?[{tick:ticks-1,weapon}]:[])]
// A place `away` metres in front of the nth part that is drawn with `shape`,
// or of the nth long partition.
const before=(name,shape,nth,away,{aside=0,high=1.62,low=.5}={})=>({eval:`(()=>{
  const {inside,indoors}=run.arena,s=[...indoors.storeys].find(s=>s.b===inside.tower&&s.f===inside.floor),y=s.b.base+s.f*4
  const list='${shape}'==='wall'?s.made.parts.filter(a=>a.bay&&a.s.y>3.5&&Math.max(a.s.x,a.s.z)>3):s.made.parts.filter(a=>a.shape==='${shape}'),a=list[${nth}%(list.length||1)]
  if(!a)return 'none'
  const front='${shape}'==='wall'?(a.s.x<a.s.z?vec(1,0,0):vec(0,0,1)):vec(0,0,1).applyQuaternion(a.q),side=vec(front.z,0,-front.x)
  const at='${shape}'==='wall'?vec(a.p.x,0,a.p.z):vec(a.p.x,0,a.p.z)
  const eye=at.clone().addScaledVector(front,${away}).addScaledVector(side,${aside})
  run.spots['${name}']={eye:[eye.x,y+${high},eye.z],target:[at.x,y+${low},at.z]}
  run.spots['${name}-near']={eye:[at.x+front.x*1.5+side.x*.9,y+1.5,at.z+front.z*1.5+side.z*.9],target:[at.x,y+${low},at.z]}
  return list.length+' of them'
})()`})
const after=(name,at,fov=78)=>[
  {tick:5},spot(name+'-0.1s',at,fov),{tick:24},spot(name+'-0.5s',at,fov),{tick:90},spot(name+'-2s',at,fov),{tick:240},spot(name+'-6s',at,fov)]

export const roomRocket=[
  {tick:2},{eval:open(21,3)},spot('rocket-before','office'),stand('office'),
  {tick:1,fire:1,weapon:0},...after('rocket','office'),spot('rocket-back','office-back'),
  {eval:open(26,2)},stand('flat'),{tick:1,fire:1,weapon:0},...after('rocket-flat','flat')
]
export const roomShells=[
  {tick:2},{eval:open(21,3)},
  before('wall','wall',3,2.6,{low:1.3}),spot('wall-0','wall'),stand('wall'),...shell(8),spot('wall-1','wall'),{tick:60},...shell(60),spot('wall-2','wall'),spot('wall-near','wall-near'),
  before('desk','desk',2,2.4,{low:.7}),spot('desk-0','desk'),stand('desk'),...shell(8),spot('desk-1','desk'),{tick:60},...shell(60),spot('desk-2','desk'),spot('desk-near','desk-near'),
  {eval:open(26,2)},
  before('sofa','sofa',0,2.4),spot('sofa-0','sofa'),stand('sofa'),...shell(8),spot('sofa-1','sofa'),{tick:60},...shell(60),spot('sofa-2','sofa'),
  before('bed','bedding',0,2.6),spot('bed-0','bed'),stand('bed'),...shell(8),spot('bed-1','bed'),{tick:60},...shell(60),spot('bed-2','bed')
]
// From the street: a tower that nobody has entered, then the same hole from
// close by, where the real storey stands open.
const across=(index,f,away,name)=>({eval:`(()=>{
  const b=run.arena.city.towers.find(b=>b.index===${index}),y=b.base+${f}*4+1.9
  run.spots??={}
  run.spots['${name}']={eye:[b.x+3,Math.min(y+2,6),b.z+b.d/2+${away}],target:[b.x-.5,y,b.z+b.d/2]}
  run.spots['${name}-level']={eye:[b.x+3,y+.4,b.z+b.d/2+${away}*.5],target:[b.x-1.5,y-.4,b.z+b.d/2-3]}
  return 1
})()`})
export const roomFronts=[
  {tick:2},across(21,2,34,'front'),stand('front'),{tick:1,fire:1,weapon:0},{tick:300},spot('front-hole','front',50),spot('front-level','front-level',62),
  {eval:open(21,2)},spot('front-open','front-level',62)
]
export const roomProbe=[
  {tick:2},{eval:open(21,3)},stand('office'),{tick:1,fire:1,weapon:0},{tick:361},
  {eval:`(()=>{
    const {arena,fx}=run,b=arena.inside.tower,y=b.base+12,inBox=p=>Math.abs(p.x-b.x)<b.w/2&&Math.abs(p.z-b.z)<b.d/2&&p.y>y+.3&&p.y<y+3.6
    const list=arena.objects.filter(o=>o.p&&inBox(o.p)).map(o=>[o.kind,!!o.active,!!o.body,o.body?o.body.isSleeping():null,o.p.y-y,o.s.x,o.s.y,o.s.z,o.parts?.length,o.parts?.[0]?.shape,o.parts?.[0]?.mat].map(v=>typeof v==='number'?+v.toFixed(2):v))
    const chips=fx.chips.filter(a=>inBox(a.p)).map(a=>[a.kind,a.sleeping,a.heavy,+(a.p.y-y).toFixed(2),+a.s.x.toFixed(2),+a.age.toFixed(1),+a.life.toFixed(1),+a.v.length().toFixed(1)])
    return {objects:list.length,list:list.slice(0,14),chips:chips.length,some:chips.slice(0,20)}
  })()`}
]
