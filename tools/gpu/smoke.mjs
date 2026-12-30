// A tower comes down 90 m up the avenue. One camera stands on the pavement, the
// other above the crossing, and both watch what the people there do.
const count=`(()=>{
  const {arena}=run,{crowd}=arena,near=crowd.people.filter(a=>a.role==='civilian'&&!a.dead&&!a.indoor&&Math.hypot(a.p.x,a.p.z-110)<85)
  return {time:+arena.time.toFixed(1),near:near.length,running:near.filter(a=>a.speed>2.5).length,plumes:crowd.smoke?.plumes.length??0}
})()`
const fell=`(async()=>{
  const {breakTile}=await import('/src/game/structure.js'),{arena}=run
  const b=arena.city.towers.filter(b=>b.rows.length>9).sort((x,y)=>Math.hypot(x.x-25.5,x.z-31)-Math.hypot(y.x-25.5,y.z-31))[0]
  const row=b.rows[1],gone=row.tiles.filter(t=>t.i%4||t.j%4)
  for(const t of gone)breakTile(row,t)
  arena.wound(b,gone,vec(b.x,b.base+6,b.z),'cut')
  return [b.x,b.z,b.rows.length]
})()`
const views=name=>[
  {shot:'smoke-'+name+'-pavement',eye:[9.2,1.72,121],target:[5,7,30],fov:62},
  {shot:'smoke-'+name+'-above',eye:[1,9,139],target:[1,1,96],fov:66}
]
export const smoke=[
  {aim:[[9.2,1.7,121],[5,7,30]]},{tick:60},{eval:count},...views('0-before'),
  {eval:fell},{tick:130},{eval:count},...views('1-falling'),
  {tick:180},{eval:count},...views('2-seconds-later'),
  {tick:300},{eval:count},...views('3-running'),
  {tick:480},{eval:count},...views('4-empty')
]
