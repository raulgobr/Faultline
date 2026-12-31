// What hangs on the fronts of towers. The spots are looked up, because the dice
// decide which house has balconies and which window an air conditioner.
const find=`(async()=>{
  // Bays of a kind that nobody models yet keep their flat wall.
  const bays=await import('/src/game/close-bays.js')
  for(const kind of ['brick','stone','deco','piers','grid','steel','curtain','street']){
    const b={residential:kind==='brick',style:['curtain','grid','stone','piers','deco','steel'].indexOf(kind)},made=bays.frontOf(b,kind==='street'?0:1)
    bays.closeBay(kind,site=>made?.make(site)??site.usual.slice(),made??{})
  }
  const {city}=run.arena,has=(b,kind)=>b.rows.some(r=>r.tiles.some(t=>t.parts.some(a=>a.hang===kind)))
  const near=(x,z)=>(a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)
  const homes=city.towers.filter(b=>b.residential&&b.rows.length>4&&Math.abs(b.x)<230&&Math.abs(b.z)<230).sort(near(0,90))
  const all=(b,kind)=>b.rows.flatMap(r=>r.tiles.flatMap(t=>t.parts.filter(a=>a.hang===kind).slice(0,1).map(a=>({r,t,a}))))
  const from=(a,side,up,out)=>{
    const c=vec(0,0,1).applyQuaternion(a.q),s=vec(1,0,0).applyQuaternion(a.q)
    if(Math.abs(c.y)>.5)c.set(0,0,1)
    const p=a.p.clone(),e=p.clone().addScaledVector(c,out).addScaledVector(s,side)
    e.y+=up
    return {eye:e.toArray(),target:p.toArray()}
  }
  const home=homes.find(b=>has(b,'escape')&&has(b,'cooler')),front=home.z+home.d/2,x=home.x+(home.nx%2?0:2.6)
  run.spots={
    'escape-street':{eye:[x-7,1.75,front+11],target:[x+.6,8.4,front]},
    'escape-front':{eye:[x-6.5,14.5,front+8.5],target:[x,13.2,front]},
    'escape-near':{eye:[x-3.9,14.4,front+4.2],target:[x+.2,12.9,front+.8]},
    'escape-under':{eye:[x-3.2,1.75,front+4],target:[x+.7,6.6,front+.9]},
    'home':{eye:[x-15,1.8,front+22],target:[x,13,front]}
  }
  const cooler=all(home,'cooler').find(({r,a})=>r.f===2||r.f===3)??all(home,'cooler')[0]
  run.spots['cooler-near']=from(cooler.a,-1.6,.5,2.2)
  const rich=homes.find(b=>has(b,'balcony'))
  if(rich){
    const list=all(rich,'balcony'),{a}=list.find(({r})=>r.f===3)??list[0]
    run.spots['balcony-near']=from(a,-3.4,2.1,4.6)
    run.spots['balcony-stack']=from(a,-9,-9,13)
  }
  const flags=city.towers.filter(b=>has(b,'flag')).sort(near(0,30))[0]
  if(flags){const {a}=all(flags,'flag')[1];run.spots.flags=from(a,-3.6,1.2,5.4)}
  const {frontsOf}=bays
  office:for(const b of city.towers.filter(b=>!b.residential&&b.style===1).sort(near(0,30)))for(const row of b.rows.slice(2,7))for(const tile of row.tiles)for(const {site,parts} of frontsOf(b,row,tile)){
    const a=parts?.find(a=>a.shape==='coolerSplit')
    if(!a||site.side)continue
    run.spots['office-cooler']=from(a,-2.2,1,3.4)
    break office
  }
  return JSON.stringify([home.index,home.x,home.z,rich?.index,rich?.x,rich?.z,flags?.index,flags?.x,flags?.z])
})()`
const names=['escape-street','escape-front','escape-near','escape-under','home','cooler-near','balcony-near','balcony-stack','flags','office-cooler']
export const escapes=[{tick:1},{eval:find},...names.map(name=>({shot:name,spot:name,fov:58}))]
