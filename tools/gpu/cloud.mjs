// The great explosion at Dynamo Flats at fixed moments, from the island, from a
// roof at 400 m, from the airport and from the summit. A stand-in plays the
// reactor, so these pictures need no simulation.
const SITE=[575,14,-430]
const VIEWS={
  roof:[[196,74,-300],[575,150,-430],74],
  quay:[[226,2.4,-60],[575,120,-430],76],
  island:[[-60,150,140],[575,170,-430],66],
  airport:[[-60,4,800],[575,190,-430],60],
  summit:[[-80,400,-1920],[575,170,-430],50]
}
const start={eval:`(async()=>{
  const {jump}=await import('/src/game/effects-reactor.js'),{arena,fx}=run,p=vec(${SITE})
  run.plant=arena.reactor
  run.blast=(age,wind)=>{const n=jump(fx,p,age,wind);n.ash=${'age>9&&age<190?1:0'};n.damp=.6}
  run.blast(1)
  // How long the shaders take, and the longest that one picture had to wait.
  const from=performance.now(),marks={},{programs}=renderer.nuke
  let i=0,longest=0
  for(;i<600&&renderer.nuke.tried<0;i++){
    const begin=performance.now(),had=programs.size
    await lab.shot({eye:[196,74,-300],target:[575,150,-430],settle:1,w:320,h:180})
    const now=performance.now()
    if(i)longest=Math.max(longest,now-begin)
    if(programs.size>had)marks[[...programs.keys()].pop()]=Math.round(now-from)
    await new Promise(done=>setTimeout(done,8))
  }
  return {pictures:i,tried:renderer.nuke.tried,ms:Math.round(performance.now()-from),longest:Math.round(longest),marks}
})()`}
const at=(name,view,age,extra={})=>{
  const [eye,target,fov]=VIEWS[view]
  return [{eval:`run.blast(${age}),0`},{shot:name,eye,target,fov,...extra}]
}
const moments=[.1,.5,2,6,15,40,120]
const tour=(view,look)=>moments.flatMap(t=>at(`cloud-${view}-${look}-${t}`,view,t,{look}))
const group=steps=>Object.assign([{tick:2},start,{eval:`(run.arena.reactor=null,0)`},...steps],{areas:['power']})
// Lightning inside the cap, caught in the act.
// The last minutes, and the ruin by night.
const late=[...at('cloud-late-day-200','airport',200),...at('cloud-late-day-300','airport',300),...at('cloud-late-night-200','roof',200,{look:'night'}),...at('cloud-late-rain-60','airport',60,{look:'rain'})]
const spark=[{eval:`(()=>{run.blast(24);Object.assign(run.fx.nuke.spark,{x:444,y:350,z:-291,power:17});return 0})()`},{shot:'cloud-spark-night',eye:VIEWS.quay[0],target:VIEWS.quay[1],fov:VIEWS.quay[2],look:'night'}]
export const cloud=group(Object.keys(VIEWS).flatMap(view=>['day','night'].flatMap(look=>tour(view,look))).concat(late,spark))
// Some steps of the game from one moment on, with their pictures.
const live=(name,view,age,extra={})=>{
  const [eye,target,fov]=VIEWS[view]
  return [{eval:`run.blast(${age}),run.fx.nuke.held=false,run.fx.nuke.start=run.fx.time-${age},0`},{shot:name,eye,target,fov,ramp:[0],settle:50,...extra}]
}
export const cloudLive=group([1,3,8,20].flatMap(t=>live(`cloud-live-${t}`,'quay',t)))
// The whole of it from the first moment on, as the game plays it: [seconds since
// the last picture, view]. This one shows trails, dust at the player and ash.
const film=(name,look,scenes)=>[{eval:`run.fx.nuke=null,run.arena.viewer=vec(${VIEWS.quay[0]}),run.arena.reactor={name:'reactor',state:'blast',heat:1,left:0,front:0,p:vec(${SITE})},0`},
  ...scenes.flatMap(([wait,label,view=VIEWS.quay])=>[{tick:Math.max(1,Math.round(wait*60)-16)},{shot:`${name}-${label}`,eye:view[0],target:view[1],fov:view[2],look,ramp:[0],settle:16}])]
const FILM=[[.4,'0.4'],[1.1,'1.5'],[1.1,'2.6'],[1.2,'3.8'],[2.2,'6'],[4,'10'],[8,'18'],[14,'32']]
export const cloudFilm=group(film('cloud-film-day','day',FILM))
export const cloudFilmNight=group(film('cloud-film-night','night',FILM))
// The real reactor, which razes its surroundings: countdown cut short.
const REAL=[[1.6,'1.5'],[1.6,'3'],[3.2,'6'],[6,'12'],[14,'26'],[30,'56']]
export const cloudReal=Object.assign([{tick:2},start,{eval:`(run.fx.nuke=null,run.arena.reactor.lose(null),0)`},{tick:30},{eval:`(run.arena.viewer=vec(${VIEWS.quay[0]}),run.arena.reactor.left=1.5,0)`},{tick:90},
  ...REAL.flatMap(([wait,label])=>[{tick:Math.round(wait*60)-24},...['quay','roof'].map(view=>({shot:`cloud-real-${view}-${label}`,eye:VIEWS[view][0],target:VIEWS[view][1],fov:VIEWS[view][2],ramp:[0],settle:12}))]),
  {eval:`({state:run.arena.reactor.state,front:run.arena.reactor.front,sprites:run.fx.sprites.length,fires:run.fx.fires.length})`}],{areas:['power']})
// The minute before, and the ash after it.
const alarm=(name,look,view,settle=60)=>[{eval:`run.fx.nuke=null,run.arena.reactor={name:'reactor',state:'critical',heat:.95,left:20,front:0,p:vec(${SITE})},0`},{tick:300},
  {shot:name,eye:view[0],target:view[1],fov:view[2],look,ramp:[0],settle}]
const PLANT=[[430,14,-300],[575,34,-430],62]
export const cloudBefore=group([...alarm('cloud-critical-day','day',PLANT),...alarm('cloud-critical-night','night',PLANT),...alarm('cloud-critical-far','night',VIEWS.quay)])
export const cloudAsh=group([['day',30],['night',30],['day',150]].flatMap(([look,t])=>live(`cloud-ash-${look}-${t}`,'quay',t,{look,settle:90})))
// Close to it, and in other weather.
const CLOSE=[[425,1.8,-330],[575,60,-430],78]
VIEWS.close=CLOSE
VIEWS.forest=[[420,38,-900],[575,130,-430],72]
export const cloudClose=group(['day','night'].flatMap(look=>[.3,1.2,...moments.slice(2)].flatMap(t=>['close','forest'].flatMap(view=>at(`cloud-${view}-${look}-${t}`,view,t,{look})))))
export const cloudLooks=group(['gold','rain','storm'].flatMap(look=>moments.flatMap(t=>at(`cloud-island-${look}-${t}`,'island',t,{look}))))
