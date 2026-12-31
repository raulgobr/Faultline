import {setup,take,go,chase,near} from './tank.mjs'

// Fernhill: its streets, gardens and landmarks, and what a tank, a bolt and a
// cut wire leave of them. See run.mjs.
const still=(name,eye,target,fov=62)=>({shot:name,eye,target,fov})
const here=steps=>Object.assign(steps,{areas:['hills']})
export const hills=here([
  {tick:4},
  still('air',[56,150,-760],[56,0,-1010],72),
  still('arrive',[58.5,1.9,-846],[50,6,-925],66),
  still('church',[52,1.75,-898],[28,8,-926],66),
  still('street',[-250,1.8,-953],[-190,3,-951],66),
  still('garden',[-140,1.75,-941],[-126,2.2,-958],70),
  still('house',[-196,1.75,-951],[-206,3,-966],64),
  still('shops',[66,2.2,-938],[108,3,-962],66),
  still('close',[-14,2.2,-1013],[-24,3,-1056],70),
  still('farm',[-104,3.5,-1040],[-134,6,-1076],66),
  still('heights',[118,3,-1064],[92,16,-1094],74),
  still('villa',[-108,2.2,-893],[-118,4,-921],66),
  still('school',[176,3.2,-896],[188,6,-928],74),
  still('pools',[-150,9,-946],[-190,1,-925],66),
  still('gardens',[53,6,-1010],[29,0,-1052],70),
  still('meadow',[258,15,-1004],[214,0,-938],74),
  still('avenue',[56,2.2,-1004],[40,4,-1070],70),
  still('field',[262,6,-920],[322,1,-960],66),
  still('mast',[-236,1.75,-1012],[-222,40,-1058],70)
])

const code=text=>({eval:`(()=>{const {arena}=run,s=arena.structures,find=name=>s.list.find(a=>a.name===name);${text}})()`})
// `run.house` is the white cottage at the west end of Fern Street.
const pick=code(`run.house=s.list.filter(a=>a.name==='House').sort((a,b)=>Math.hypot(a.p.x+257.6,a.p.z+971.7)-Math.hypot(b.p.x+257.6,b.p.z+971.7))[0];return run.house.p.toArray()`)
const left=code(`return {left:run.house.members.filter(m=>m.standing).map(m=>m.id).join(' '),pieces:s.wrecks.size,rubble:arena.rubble.size,active:arena.active.size}`)
const front=name=>still(name,[-243,2.4,-954],[-257,2.4,-970],62)
export const hillstank=here([
  {eval:setup},{tick:20},pick,
  take(-256.5,-948.5,0),go(1.4,'KeyW',0,-.05),chase('tank-0'),left,
  go(.5,'KeyW',0,-.05),front('tank-1-side'),chase('tank-1'),left,
  go(.8,'KeyW',0,-.05),front('tank-2-side'),near('tank-2-rear','rear',62),left,
  go(1.6,'KeyW',0,-.05),front('tank-3-side'),left,
  go(2,'',0,-.05),front('tank-4-after'),still('tank-4-air',[-240,12,-950],[-257,1,-974],58),left
])
const fly=(name,ticks)=>[{tick:ticks},still(name,[-120,14,-985],[-222,38,-1058],66)]
export const hillsfall=here([
  {tick:10},pick,front('bolt-0'),
  code(`const m=run.house.ids.get('fl');arena.blast(m.p.clone().add(vec(0,0,.4)),9.65);return 1`),
  {tick:14},front('bolt-1'),{tick:150},front('bolt-2'),left,
  code(`const m=find('Fernhill church').ids.get('tower');s.strike(m,1000,m.p.clone(),vec(-1,0,0));return s.wrecks.size`),
  {tick:55},still('steeple-1',[64,3,-896],[30,9,-922],70),{tick:200},still('steeple-2',[64,3,-896],[30,4,-916],66),
  code(`const m=find('Television mast').ids.get('guy42');s.strike(m,1000,m.p.clone(),vec(1,0,0));return s.wrecks.size`),
  ...fly('mast-1',50),...fly('mast-2',70),...fly('mast-3',70),...fly('mast-4',240),
  code(`const m=find('Water tower');for(const i of [0,1,2])s.strike(m.ids.get('leg'+i),1000,m.ids.get('leg'+i).p.clone(),vec(-1,0,0));return s.wrecks.size`),
  {tick:80},still('tower-1',[128,4,-1062],[88,13,-1093],70),{tick:200},still('tower-2',[128,4,-1062],[88,8,-1093],70)
])
