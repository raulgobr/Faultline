// Fire that climbs a tower: near, from the street, from 500 m and at night.
// The lab makes a city without its systems, so they are created here.
const setup=`(async()=>{
  const {createSystems,hearSystems}=await import('/src/game/systems.js')
  const {arena,player}=run,emit=arena.emit
  player.arrival=0
  createSystems(arena,player)
  arena.emit=(...e)=>{emit(...e);hearSystems(arena,...e)}
  // A tower of about 20 storeys whose south side faces a street.
  const b=arena.city.towers.filter(b=>b.levels>=18&&b.levels<=22&&b.nx>=5&&b.nz>=5)
    .sort((a,c)=>Math.hypot(a.x,a.z)-Math.hypot(c.x,c.z))[run.pick??0]
  run.b=b
  const at=(x,y,z)=>[b.x+x,y,b.z+z],south=b.d*.5
  const put=(name,eye,target)=>run.spots[name]={eye,target}
  run.spots={}
  put('near',at(-9,22,south+21),at(1,17,south-2))
  put('street',at(-13,1.7,south+27),at(2,30,south-6))
  put('close',at(-2,15,south+7.5),at(1,13.5,south))
  put('side',at(b.w*.5+34,34,south+30),at(0,34,0))
  put('high',at(-70,78,south+110),at(0,46,0))
  put('far',at(-210,60,430),at(0,48,0))
  run.light=(f,i=2,heat=1)=>arena.blaze.ignite(b,vec(b.x+(i+.5-b.nx/2)*b.dx,b.base+f*4+2,b.z+south),heat)
  run.state=()=>{const f=arena.blaze.of(b);return {t:+arena.time.toFixed(1),alight:arena.blaze.alight,bays:f?.count,rows:b.rows.length,
    failure:!!b.failure,falling:arena.falling.length,sprites:run.fx.sprites.length,fires:run.fx.fires.length,lights:run.fx.lit.count,
    engines:arena.response.units.filter(u=>u.kind==='engine').length,saved:f?.saved}}
  return [b.nx,b.nz,b.levels,b.index,b.style,Math.round(b.x),Math.round(b.z)]
})()`
const see=(name,spot,fov=60,extra={})=>({shot:name,spot,fov,...extra})
const state={eval:'run.state()'}
const light={eval:'!!run.light(3)'}
// `run.pick` chooses another tower, see tools/gpu/run.mjs --only.
export const blaze=[{eval:setup},{tick:2},light,
  {tick:60*50},state,see('t1-near','near'),see('t1-street','street',66),
  {tick:60*70},state,see('t2-near','near'),see('t2-close','close',62),see('t2-side','side',58),see('t2-far','far',40),
  see('t2-night','side',58,{look:'night'}),see('t2-street-night','street',66,{look:'night'}),see('t2-gold','high',50,{look:'gold'}),
  {tick:60*110},state,see('t4-near','near'),see('t4-side','side',58),see('t4-high','high',50),see('t4-far','far',40)]
export const blazequick=[{eval:setup},{tick:2},light,{tick:60*75},state,see('q-near','near'),see('q-close','close',62),see('q-side','side',58),
  see('q-night','side',58,{look:'night'})]
export const blazefall=[{eval:setup},{tick:2},light,
  {eval:`(()=>{let n=0;while(!run.b.failure&&n++<60*420)lab.tick(1);return run.state()})()`},see('f0','side',58),{tick:70},see('f1','side',58),
  {tick:80},state,see('f2','side',58),{tick:60*8},state,see('f3','side',58),{tick:60*25},state,see('f4-skeleton','side',58),see('f4-far','far',40)]
