// A forest fire: the front from close by, the mountainside, and how it looks from
// the villages and from the city, by day, in the evening and at night.
const setup=`(()=>{
  const {arena,player,fx}=run,fire=arena.wildfire,{land}=fire,{air}=fire.watch
  // Nobody flies before the shots that are about it.
  air.wait=air.rest=1e9
  run.launch=()=>{air.wait=air.rest=0}
  player.arrival=0
  const put=(name,eye,target)=>run.spots[name]={eye,target}
  run.spots={}
  const h=(x,z)=>arena.streetHeight(vec(x,0,z))
  // Metres above the ground, for eye and target.
  run.look=(name,x,z,up,tx,tz,tup)=>put(name,[x,h(x,z)+up,z],[tx,h(tx,tz)+tup,tz])
  run.light=(x,z,r=10)=>fire.ignite({x,y:h(x,z)+1,z},r)
  // The fire alone, many times faster than the whole city.
  run.burn=(seconds)=>{
    fx.step(1/60,arena)
    for(let i=0;i<seconds*60;i++){
      arena.time+=1/60
      arena.physics.steps++
      fire.step(1/60)
      fire.columns.step(1/60,fire,arena.weather.wind,2)
    }
    return run.state()
  }
  // A place in the green from which one sees much of the front, from that far away.
  run.front=(name,back=45,up=1.8,aim=5)=>{
    const {front}=fire,{heights}=land
    let best=null,most=-1e9
    for(let n=0;n<front.count;n+=3){
      if(front.power[n]<.5)continue
      const k=front.k[n],x=land.x(k),z=land.z(k)
      let near=0
      for(let m=0;m<front.count;m++)if(Math.hypot(land.x(front.k[m])-x,land.z(front.k[m])-z)<30)near+=front.power[m]*(front.crown[m]?1.6:1)
      for(let a=0;a<12;a++){
        const ux=Math.cos(a*Math.PI/6),uz=Math.sin(a*Math.PI/6),ex=x+ux*back,ez=z+uz*back,e=land.at(ex,ez)
        if(e<0||fire.cells[e]||!land.kind(e))continue
        const eye=h(ex,ez)+up,goal=heights[k]+2
        let free=true
        for(let t=.15;t<.95&&free;t+=.1)free=h(ex+(x-ex)*t,ez+(z-ez)*t)+.4<eye+(goal-eye)*t
        const score=near-Math.abs(goal-eye)*.25+(arena.forest?.near&&land.kind(e)===2?3:0)
        if(free&&score>most){most=score;best=[ex,ez,x,z,n]}
      }
    }
    if(!best)return 'no place'
    run.look(name,best[0],best[1],up,best[2],best[3],aim)
    return [...best.slice(0,4).map(Math.round),front.crown[best[4]],Math.round(front.high[best[4]])]
  }
  // Until a flying boat does what the shot is about. The camera stands beside it, with
  // the smoke blowing away from it, and looks at the water in the air if there is any.
  run.fly=(name,when,ahead,side,up,most=240)=>{
    for(let i=0;i<most*60;i++){
      arena.time+=1/60
      arena.physics.steps++
      fire.step(1/60)
      fire.columns.step(1/60,fire,arena.weather.wind,2)
      const {all}=fire.watch.air,busy=all.find(a=>a.touching||a.gushes.length)
      if(busy){
        fx.eye.copy(busy.craft.p)
        fx.step(1/60,arena)
      }
      const a=all.find(a=>a.out&&when(a))
      if(!a)continue
      const {p}=a.craft,c=Math.cos(a.angle),s=Math.sin(a.angle),{wind}=arena.weather,falling=a.gushes.length>8
      const away=falling&&(c*wind.z-s*wind.x)*side>0?-side:side,aim=vec(p.x,p.y,p.z)
      if(falling)aim.lerp(a.gushes.reduce((sum,g)=>sum.add(g.p),vec()).divideScalar(a.gushes.length),.6)
      const x=p.x+c*ahead-s*away,z=p.z+s*ahead+c*away
      put(name,[x,Math.max(p.y+up,h(x,z)+3,-2),z],[aim.x,aim.y,aim.z])
      return {at:[p.x,p.y,p.z].map(Math.round),t:Math.round(arena.time),load:a.load,phase:a.phase}
    }
    return 'never'
  }
  run.state=()=>({t:+arena.time.toFixed(0),burning:fire.burning,glowing:fire.glowing,ha:+fire.hectares.toFixed(1),clouds:fire.columns?.list.length,
    plumes:fire.plumes.list.slice(0,4).map(b=>[Math.round(b.p.x),Math.round(b.p.z),Math.round(b.strength),Math.round(b.tall)]),dry:+fire.dry.toFixed(2),
    sprites:fx.sprites.length,flames:fx.alpha.shapes?.get('billboard')?.count})
  run.look('hill',-345,-1350,9,-830,-1500,40)
  run.look('fernhill',-250,-1000,16,-560,-1700,110)
  run.look('city',-60,-236,55,-700,-1500,150)
  run.look('over',-620,-1330,120,-840,-1530,10)
  return fire.land.wide
})()`
const see=(name,spot,fov=64,extra={})=>({shot:name,spot,fov,...extra})
const state={eval:'run.state()'},night={look:'night'},gold={look:'gold'}
const burning=[{eval:setup},{tick:2},{eval:'run.light(-900,-1500)'},{eval:'run.burn(190)'},{tick:50}]
export const wildfire=Object.assign([...burning,
  {eval:"run.front('front',48)"},{eval:"run.front('close',17,1.8,3)"},{tick:40},state,
  see('a1-front','front',70),see('a2-close','close',72),see('a3-over','over',66),see('a4-hill','hill'),see('a5-fernhill','fernhill',60),see('a6-city','city',52),
  see('n1-front','front',70,night),see('n2-hill','hill',64,night),see('n3-city','city',52,night),see('g1-hill','hill',64,gold)],{areas:['pinewood']})
// The flying boats and the helicopter at work, and the ground after their water.
export const wildfireAir=Object.assign([...burning,
  {eval:'run.launch()'},{eval:"run.fly('p1',a=>a.course&&a.touching&&a.load>.45,34,30,5)"},see('p1-scoop','p1',62),
  {eval:"run.fly('p2',a=>a.course&&a.pouring&&a.load<.35,20,95,2)"},see('p2-drop','p2',62),
  {eval:"run.fly('p3',a=>a.course&&!a.pouring&&a.gushes.length&&a.gushes.length<26,-70,130,-6)"},see('p3-curtain','p3',62),
  {eval:"run.fly('p4',a=>a.swing&&a.touching&&a.load>.6,24,24,-4)"},see('p4-bucket','p4',62),
  {eval:"run.fly('p5',a=>a.swing&&a.pouring&&a.load<.3,26,44,-4)"},see('p5-empties','p5',62)],{areas:['pinewood']})
