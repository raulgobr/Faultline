// Fire that climbs a tower until it falls: near, from the street, from half a
// kilometre away, by day and by night.
const setup=`(()=>{
  const {arena,player}=run
  player.arrival=0
  // A tower of about 20 storeys whose south side faces a street.
  const b=arena.city.towers.filter(b=>b.levels>=18&&b.levels<=22&&b.nx>=5&&b.nz>=5)
    .sort((a,c)=>Math.hypot(a.x,a.z)-Math.hypot(c.x,c.z))[run.pick??0]
  run.b=b
  const at=(x,y,z)=>[b.x+x,y,b.z+z],south=b.d*.5
  const put=(name,eye,target)=>run.spots[name]={eye,target}
  run.spots={}
  put('near',at(-9,25,south+24),at(1,24,south-2))
  put('street',at(-13,1.7,south+27),at(2,30,south-6))
  put('close',at(-2,17.5,south+8.5),at(1.5,17,south))
  put('side',at(b.w*.5+34,34,south+30),at(0,34,0))
  // Where most of the burning wall can be seen from half a kilometre away.
  let best=-1
  for(let k=1;k<18;k++)for(const y of [55,110]){
    const t=k/18*Math.PI,eye=vec(b.x+Math.cos(t)*470,y,b.z+Math.sin(t)*470)
    let seen=0
    for(const h of [12,22,32,42,52,62,72]){
      const way=vec(b.x,h,b.z+south).sub(eye),far=way.length(),hit=arena.physics.ray(eye,way.normalize(),far+3)
      if(!hit||hit.obj===b)seen++
    }
    if(seen>best){best=seen;put('far',[eye.x,eye.y,eye.z],at(0,48,0))}
  }
  run.light=(f,i=2,heat=3)=>arena.blaze.ignite(b,vec(b.x+(i+.5-b.nx/2)*b.dx,b.base+f*4+2,b.z+south),heat)
  run.state=()=>{const f=arena.blaze.of(b);return {t:+arena.time.toFixed(1),alight:arena.blaze.alight,bays:f?.count,rows:b.rows.length,
    failure:!!b.failure,falling:arena.falling.length,sprites:run.fx.sprites.length,fires:run.fx.fires.length,lights:run.fx.lit.count,
    engines:arena.response.units.filter(u=>u.kind==='engine').length,saved:f?.saved,score:arena.score.total}}
  return [b.nx,b.nz,b.levels,b.index,b.style,Math.round(b.x),Math.round(b.z),best]
})()`
const see=(name,spot,fov=60,extra={})=>({shot:name,spot,fov,...extra})
const state={eval:'run.state()'},light={eval:'!!run.light(3)'},night={look:'night'}
// `run.pick` chooses another tower.
export const blaze=[{eval:setup},{tick:2},light,
  {tick:60*55},state,see('b1-near','near'),see('b1-street-night','street',66,night),
  {tick:60*85},state,see('b2-near','near'),see('b2-close','close',62),see('b2-side','side',58),see('b2-side-night','side',58,night),
  see('b2-far','far',34),see('b2-gold','side',58,{look:'gold'}),
  {eval:'(()=>{let n=0;while(!run.b.failure&&n++<60*260)lab.tick(1);return run.state()})()'},see('b3-gives-way','side',58),
  {tick:150},state,see('b4-falls','side',58),{tick:60*22},state,see('b5-ruin','side',58)]
