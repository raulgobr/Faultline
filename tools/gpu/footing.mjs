import {heightAt} from '../../src/game/terrain.js'
import {setup} from './wheels.mjs'
// What happens on the slopes of the north: a meteor and a rocket in a hillside, a
// car and a tank beside the road. `--areas=hills`. See run.mjs.
const [X,Z]=[-250,-1405]             // a meadow at 33 degrees, west of the road to Highmoor
const over=(x,z,up)=>[x,heightAt(x,z)+up,z]
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const foot=over(X-44,Z-2,1.7),centre=over(X,Z,0)
const below=name=>still(name,foot,centre,58)
export const hillside=Object.assign([
  {eval:'run.player.arrival=0'},{tick:20},below('hillside-0'),
  {aim:[foot,centre]},{tick:84,fire:2,weapon:3},below('hillside-1'),
  {tick:16},below('hillside-2'),{tick:60},below('hillside-3'),{tick:560},
  {eval:'[run.arena.craters.list.map(b=>[b.x,b.z,b.radius].map(Math.round)),run.counts.excavate]'},
  below('hillside-4'),still('hillside-5',over(X-27,Z+14,7),over(X,Z,-1),62),
  still('hillside-6',over(X-10,Z+6,2.2),over(X+3,Z-2,-2.5),70),
  still('hillside-7',over(X-70,Z+70,34),centre,46)
],{areas:['hills']})
// The same bowls without fire and dust in front of them.
export const hillbowl=Object.assign([
  {eval:`(()=>{const {arena}=run,out=[];run.player.arrival=0
    for(const [x,z,r,big] of [[${X},${Z},17,true],[${X}+12,${Z}-6,13,false],[${X}-4,${Z}+22,13,false],[${X}+30,${Z}-30,17,true]]){
      const p=vec(x,arena.streetHeight(vec(x,0,z)),z),b=arena.craters.hit(p,r,big)
      out.push(b&&Math.round(b.radius))
    }
    run.fx.craters=arena.craters
    return out})()`},{tick:5},
  below('hillbowl-1'),still('hillbowl-2',over(X-27,Z+14,7),over(X,Z,-1),62),
  still('hillbowl-3',over(X-10,Z+6,2.2),over(X+3,Z-2,-2.5),70),
  still('hillbowl-4',over(X-9,Z-4,2.2),over(X-7,Z+5,0),60)
],{areas:['hills']})
// A meteor in a rock face: boulders break loose and roll down through the trees.
const [RX,RZ]=[-280,-1580],valley=[-369.7,3.1,-1539.4],face=over(RX,RZ,0),half=over(RX-34,RZ+16,2)
const fall=name=>still(name,valley,half,58)
export const rockfall=Object.assign([
  {eval:'run.player.arrival=0'},{tick:20},{aim:[valley,face]},{tick:130,fire:2,weapon:3},fall('rockfall-1'),
  {tick:80},fall('rockfall-2'),
  {eval:`(()=>{const a=run.arena.rockfall.stones.map(a=>a.body).sort((a,b)=>b.s.x-a.s.x),o=a[0];if(!o)return 'none'
    const h=(x,z)=>run.arena.streetHeight(vec(x,0,z)),x=o.p.x-13,z=o.p.z+9
    run.spots={stone:{eye:[x,h(x,z)+1.8,z],target:o.p.toArray()}};return a.map(o=>[o.s.x,o.p.y].map(Math.round))})()`},
  {shot:'rockfall-3',spot:'stone',fov:60},{tick:110},fall('rockfall-4'),{tick:600},
  {eval:'[run.counts.treeFall,run.arena.rockfall.stones.length]'},still('rockfall-5',valley,face,58)
],{areas:['hills']})
// Off the road with a car: up a meadow, a wide turn across the slope and down again.
const [CX,CZ,YAW]=[-1116,-812,3.142]
const chase=(name,fov=63)=>({shot:name,spot:'chase',fov}),side=(name,fov=50)=>({shot:name,spot:'side',fov})
const land=(kind,x,z,yaw)=>`import('/src/game/pilot.js').then(pilot=>{
  const {arena,player}=run,c=run.car=run.parked('${kind}')??arena.cars.find(c=>c.kind==='${kind}'),UP=vec(0,1,0)
  const high=run.high=(x,z)=>arena.streetHeight(vec(x,0,z)),x=${x},z=${z}
  const n=vec(high(x-1,z)-high(x+1,z),2,high(x,z-1)-high(x,z+1)).normalize()
  run.place(c,x,z,${yaw})
  c.q.premultiply(c.q.clone().setFromUnitVectors(UP,n))
  c.p.set(x,high(x,z),z).addScaledVector(n,c.s.y*.5+.05)
  c.body.setTranslation(c.p,true);c.body.setRotation(c.q,true)
  player.eye.set(-(c.s.x*.5+1),.5,0).applyQuaternion(c.q).add(c.p)
  player.flying=false
  run.spots??={}
  // A camera beside the car, never below the grass.
  run.by=(x,y,z,ty=0)=>{
    const e=vec(x,0,z).applyQuaternion(c.q).add(c.p)
    e.y=high(e.x,e.z)+y
    run.spots.side={eye:e.toArray(),target:c.p.clone().setY(c.p.y+ty).toArray()}
  }
  return pilot.board(arena,player)
})`
export const offroad=Object.assign([
  {tick:30},{eval:setup},{eval:land('suv',CX,CZ,YAW)},
  {eval:"run.go(150,'KeyW')"},chase('offroad-1'),{eval:'run.by(-5.5,1.3,-4.5)'},side('offroad-2'),
  {eval:"run.go(80,'KeyW KeyA')"},chase('offroad-3'),{eval:'run.by(6,1.1,7,-.3)'},side('offroad-4',60),
  {eval:"run.go(120,'KeyW KeyA')"},chase('offroad-5'),{eval:'run.by(-6,1.6,3)'},side('offroad-6')
],{areas:['hills']})
