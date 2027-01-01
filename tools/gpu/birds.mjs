// Birds. `birdshow` sets every kind up on the open stage, in the poses the vertex
// stage can bend them into; the others look at the flocks where they live.
const stage=[224,0,40]
const pose=(kind,x,y,z,o={})=>({kind,x,y,z,yaw:0,sits:true,coat:0,fine:true,move:[0,0,0,.5],...o})
const row=(kinds,o,gap=.5)=>kinds.map((k,i)=>pose(k,(i-(kinds.length-1)/2)*gap,0,0,typeof o==='function'?o(i):o))
const show=list=>`(async()=>{
  const {arena}=run,far=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})>75
  const {KINDS,KIND,BIRD,SITS,COAT}=await import('/src/game/birds-kinds.js')
  if(!arena.stage){
    arena.objects=arena.objects.filter(o=>!o.vehicle||far(o))
    arena.cars=arena.cars.filter(far)
    arena.systems.push(arena.stage={name:'stage',list:[],draw(scene){
      for(const b of this.list){
        const k=KIND[b.kind],{shape,size=1}=KINDS[k],list=scene.moving.list(shape+(b.sits?'Sit':'')+(b.fine?'+':'')),i=list.extend(1),a=list.array
        const c=Math.cos(b.yaw/2),s=Math.sin(b.yaw/2),r=(b.roll||0)/2,p=(b.pitch||0)/2
        a.set([${stage[0]}+b.x,.035+b.y,${stage[2]}+b.z,k+(b.sits?SITS:0)+COAT*b.coat,size,size,size,BIRD,0,s,0,c,...b.move],i)
      }
    }})
    renderer.enter(arena)
  }
  arena.stage.list=${JSON.stringify(list)}
  return arena.stage.list.length
})()`
const at=(name,eye,target,fov=38,extra={})=>({shot:name,eye:eye.map((v,i)=>v+stage[i]),target:target.map((v,i)=>v+stage[i]),fov,...extra})
const beat=[0,1,2,3,4,5].map(i=>i/6*Math.PI*2)
export const birdshow=[
  {tick:1},
  {eval:show([
    pose('pigeon',-1.1,0,0,{yaw:-1.2}),pose('pigeon',-.75,0,.05,{coat:1,yaw:.8}),pose('pigeon',-.42,0,-.1,{coat:3,yaw:-.7,move:[0,0,1,.5]}),
    pose('pigeon',-.1,0,.1,{coat:2,yaw:-1.6}),pose('starling',.18,0,-.1,{yaw:-1.3}),pose('sparrow',.36,0,-.2,{yaw:-1.8}),pose('starling',.55,0,0,{yaw:-1.1,move:[0,0,1,.5]}),
    pose('crow',.9,0,.2,{yaw:-1.4}),pose('gull',1.4,0,.3,{yaw:-1.2})
  ])},
  at('birds-small',[-.15,.42,-1.7],[-.15,.10,0],50),
  at('birds-pigeon',[-1.32,.27,-.62],[-.98,.11,0],36),
  at('birds-starling',[.02,.22,-.62],[.30,.07,-.08],36),
  {eval:show([pose('gull',-1.2,0,0,{yaw:-1.2}),pose('gull',-.5,0,.1,{coat:1,yaw:-1.9}),pose('crow',.1,0,0,{yaw:-1.2,move:[0,0,1,.5]}),
    pose('goose',.9,0,.2,{yaw:-1.3}),pose('goose',1.8,0,.4,{yaw:-1.7,move:[0,0,1,.5]}),pose('eagle',2.8,0,.4,{yaw:-1.1})])},
  at('birds-large',[.7,.75,-3.1],[.75,.25,.2],50),
  at('birds-gull',[-1.55,.42,-1.05],[-1.05,.20,0],38),
  at('birds-eagle',[2.35,.7,-.75],[2.78,.36,.35],38),
  {eval:show(['pigeon','gull','crow','goose','eagle'].flatMap((k,j)=>beat.map((f,i)=>pose(k,(i-2.5)*[.75,1.5,1.05,1.75,2.2][j],[1.2,2.0,3.1,4.2,5.8][j],0,{sits:false,move:[f,1,0,0]}))))},
  at('birds-beat',[0,3.4,-11],[0,3.4,0],44),
  at('birds-beat-below',[2.5,.6,-5.6],[.6,2.7,0],52),
  {eval:show([pose('pigeon',-.9,1.3,0,{sits:false,yaw:.5}),pose('gull',.1,1.35,0,{sits:false,yaw:.4}),pose('gull',.2,.75,.2,{sits:false,yaw:.5,move:[0,0,.55,0]}),
    pose('pigeon',-.8,.7,0,{sits:false,yaw:-.6,move:[.6,1,0,1]}),pose('crow',1.25,1.1,0,{sits:false,yaw:.2})])},
  at('birds-glide',[-.1,2.5,-2.4],[.1,1.05,.05],48),
  at('birds-glide-below',[.3,.25,-1.8],[.1,1.2,0],58),
  {eval:show([true,false].flatMap((fine,j)=>['pigeon','gull','crow','starling','goose','eagle'].flatMap((k,i)=>[pose(k,(i-2.5)*1.1,0,j*1.1,{fine,yaw:-1.2}),pose(k,(i-2.5)*1.5,1.6+j*.9,0,{fine,sits:false,move:[2.2,1,0,0]})])))},
  at('birds-far',[0,1.5,-6],[0,1.1,0],56)
]

// Where they live. `census` tells who is there and what it costs.
const census=`(()=>{
  const {birds}=run.arena,{pool}=birds,by={}
  let low=0
  for(const f of pool.flocks)if(f.alive)(by[['pigeon','gull','crow','starling','sparrow','goose','eagle','swallow'][f.kind]+' '+f.mode]??=[]).push(f.count)
  const t=performance.now()
  for(let i=0;i<300;i++)birds.step(1/60)
  return JSON.stringify(by)+' '+pool.count+' birds, '+((performance.now()-t)/300).toFixed(3)+' ms a step'
})()`
// A camera beside the flock of one kind that is nearest to the player.
const beside=(name,kind,mode,away,up,far=0,side=0)=>({eval:`(async()=>{
  const {KIND}=await import('/src/game/birds-kinds.js'),{pool}=run.arena.birds,e=run.player.eye
  const list=pool.flocks.filter(f=>f.alive&&f.kind===KIND['${kind}']&&('${mode}'==='ground'?f.place?.ground&&f.mode==='rest':'${mode}'==='perch'?f.place&&!f.place.ground&&f.mode==='rest':f.mode==='${mode}'))
  list.sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z))
  const f=list[${far}]
  if(!f)return 'no ${kind} ${mode}'
  let x=0,y=0,z=0
  const many='${mode}'==='perch'||'${kind}'==='eagle'||'${kind}'==='swallow'?1:f.count
  for(let n=0;n<many;n++){const i=f.crew[n];x+=pool.x[i]/many;y+=pool.y[i]/many;z+=pool.z[i]/many}
  // Birds on a perch look away from the wall behind them, so the camera stands in front.
  const a='${mode}'==='perch'?pool.yaw[f.crew[0]]+Math.PI+${side}:Math.atan2(e.x-x,e.z-z)+${side}
  run.spots??={}
  run.spots['${name}']={eye:[x+Math.sin(a)*${away},y+${up},z+Math.cos(a)*${away}],target:[x,y+${up>2?0:.1},z]}
  return f.count+' at '+[x,y,z].map(v=>v.toFixed(1))
})()`})
const go=(x,z,y=1.8)=>({eval:`(run.player.eye.set(${x},${y},${z}),run.arena.birds.fresh=true,run.arena.birds.next=0,'there')`})
const see=(name,o={})=>({shot:name,spot:name,fov:52,...o})
const scare=(name,reach=60)=>({eval:`run.arena.birds.scare({x:run.spots['${name}'].eye[0],z:run.spots['${name}'].eye[2]},${reach})`})
export const birds=[
  {tick:2},go(20,70),{tick:200},{eval:census},
  beside('pigeons','pigeon','ground',2.1,.75),see('pigeons'),
  beside('pigeons-row','pigeon','perch',2.6,.5,4,.5),see('pigeons-row'),
  scare('pigeons'),{tick:15},beside('pigeons-up','pigeon','circle',4.2,.5,0,2.2),see('pigeons-up',{fov:62}),
  {tick:18},beside('pigeons-up2','pigeon','circle',7,-1.2,0,2.2),see('pigeons-up2',{fov:60}),
  {tick:200},{eval:census},beside('circle','pigeon','circle',10,-3),see('circle',{fov:58})
]
// The quay on the east side, its bollards and lamps, and gulls behind the ferry.
export const birdquay=[
  {tick:2},go(222,40),{tick:240},{eval:census},
  beside('quay-perch','gull','perch',2.4,.35,0,.6),see('quay-perch'),
  beside('quay-mill','gull','mill',13,-5),see('quay-mill',{fov:60}),
  beside('quay-ground','gull','ground',3,.8),see('quay-ground'),
  {eval:`(()=>{const b=run.arena.boats.filter(b=>b.craft==='ferry')[0];run.player.eye.set(b.p.x+40,2,b.p.z+30);run.arena.birds.next=0;run.boat=b;return b.p.toArray()})()`},
  {tick:200},{eval:`(()=>{const b=run.boat;run.spots['quay-ferry']={eye:[b.p.x-34,5,b.p.z+22],target:[b.p.x-6,5,b.p.z]};
    const f=run.arena.birds.pool.flocks.filter(f=>f.alive&&f.follow===b)[0];return f?f.count+' behind the ferry':'nobody'})()`},
  see('quay-ferry',{fov:55})
]
// Dusk: the cloud of starlings, from where the player would stand.
export const birddusk=[
  {tick:2},{eval:`(run.arena.look='gold',run.player.eye.set(222,1.8,40),run.arena.birds.next=0,'dusk')`},{tick:420},{eval:census},
  ...[0,1,2].flatMap(n=>[{eval:`(()=>{const f=run.arena.birds.cloud,e=run.player.eye;if(!f)return 'no cloud'
    run.spots??={};run.spots['dusk-${n}']={eye:[e.x,2.2,e.z],target:[f.lx,f.ly*.8,f.lz]};return f.count+' at '+[f.lx,f.ly,f.lz].map(v=>v.toFixed(0))})()`},
    see('dusk-'+n,{look:'gold',fov:n===2?38:62}),{tick:150}])
]
// The open country: geese on the lake and on their way, the eagle, crows and swallows.
export const birdwild=[
  {tick:2},go(-330,-1250,3),{tick:120},{eval:census},
  beside('wild-geese','goose','ground',5,1.2),see('wild-geese'),
  {eval:`(run.arena.birds.geeseAt=0,run.arena.birds.next=0,'geese')`},{tick:900},beside('wild-vee','goose','vee',22,-7),see('wild-vee',{fov:50}),
  go(-60,-1905,392),{tick:300},beside('wild-eagle','eagle','mill',5,-1.6),see('wild-eagle',{fov:50}),
  go(760,-1030),{tick:200},{eval:census},
  beside('wild-crows','crow','ground',3,.8),see('wild-crows'),beside('wild-swallows','swallow','mill',2.6,-.4),see('wild-swallows',{fov:60})
]
birdwild.areas=['goldfield']
