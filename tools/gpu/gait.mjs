// How people move: one stride of a walk and of a run in eight moments, from
// the side and from the front, and what they do when they wait or take fright.
// The same stretch of avenue as in people.mjs, with everybody else cleared.
const south=100
const clear=`(()=>{
  const {arena}=run,{crowd}=arena,mid=vec(0,0,72)
  const away=o=>!o.vehicle||o.p.distanceTo(mid)>62
  for(const list of [arena.objects,arena.cars])for(let i=list.length-1;i>=0;i--)if(!away(list[i]))list.splice(i,1)
  for(let i=crowd.people.length-1;i>=0;i--)if(crowd.people[i].p.distanceTo(mid)<60)crowd.remove(i)
  run.troupe=[]
  // [x, distance, heading in degrees, speed, share of the stride, extra fields]
  // In the extra fields, manner changes the person and times count backwards.
  run.pose=rows=>{
    for(const a of run.troupe){const i=crowd.people.indexOf(a);if(i>=0)crowd.remove(i)}
    run.troupe=rows.map(([x,d,turn,speed=0,phase=0,extra={}],i)=>{
      const {seed=i*3,manner,ago={},brace,mate,role,...rest}=extra,yaw=turn*Math.PI/180
      let s=(1+i*7+seed)*7919
      const a=crowd.add(vec(x,.02,${south}-d),role||'civilian',null,()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
      a.face.set(Math.sin(yaw),0,Math.cos(yaw))
      a.style={...a.style}
      Object.assign(a,{speed,phase:phase*Math.PI*2,panic:speed>2?5:0},rest)
      if(manner)run.manners.push([a,manner])
      if(brace)a.figure={lod:-1,brace,look:0,yaw:0,lift:0}
      for(const k in ago)a[k]=a.clock.now-ago[k]
      a.threat.set(x+(extra.from??3),2,${south}-d-(extra.behind??40))
      if(ago.jolt!=null){const dx=a.threat.x-x,dz=-(extra.behind??40),n=Math.hypot(dx,dz);a.joltX=dx/n;a.joltZ=dz/n}
      a.v.copy(a.face).multiplyScalar(speed)
      return a
    })
    rows.forEach((r,i)=>{if(r[5]?.mate!=null)Object.assign(run.troupe[i],{[r[5].tie||'friend']:run.troupe[r[5].mate]})})
    return import('/src/game/crowd-manner.js').then(({manner})=>{
      for(const [a,m] of run.manners.splice(0))Object.assign(manner(a.style),m)
      return run.troupe.length
    })
  }
  run.manners=[]
  return crowd.people.length
})()`
const stage=rows=>({eval:`run.pose(${JSON.stringify(rows)})`})
const shot=(name,distance,fov,height=1.35,target=.95)=>
  ({shot:name,eye:[0,height,south],target:[0,target,south-distance],fov})
const row=(n,gap,distance,make)=>Array.from({length:n},(_,i)=>[(i-(n-1)/2)*gap,distance,...make(i)])
const phases=(speed,turn)=>row(8,turn%180?1.28:1.05,7.4,i=>[turn,speed,i/8,{seed:9-i*7,from:0}])
// One of the sixteen things to do while waiting, by its place in the list.
const waits=[3,5,6,7,10,11,12,14]
const act=(n,extra={})=>({act:n,wait:9,nod:n===2||n===14?-.35:0,...extra})
export const gait=[
  {tick:16},{eval:clear},
  stage(phases(1.36,90)),shot('gait-walk-side',7.4,44),
  stage(phases(1.36,0)),shot('gait-walk-front',7.4,37),
  stage(phases(4.7,90)),shot('gait-run-side',7.4,44),
  stage(phases(4.7,0)),shot('gait-run-front',7.4,37),
  // Eight strangers side by side at the same speed and moment.
  stage(row(8,1.05,7.4,i=>[20,1.36,.1,{seed:i*11}])),shot('gait-strangers',7.4,37),
  stage(row(8,1.05,6.4,i=>[i%2?14:-22,0,0,{seed:i*5,wait:9,manner:{habit:(waits[i]+.5)/16}}])),shot('gait-wait',6.4,42),
  stage(row(8,1.1,6.4,i=>[i%2?20:-28,0,0,[act(2,{manner:{beat:1}}),act(2,{manner:{beat:1.1}}),act(14),act(1,{manner:{habit:.05}}),act(1,{manner:{habit:.4}}),
    act(9,{manner:{beat:1.1}}),act(9,{manner:{beat:.9}}),{mood:4,manner:{habit:.2}}][i]])),shot('gait-react',6.4,44),
  // A bang from the left, from behind and from the right, 0.15 s ago. Then a
  // runner who looks back, one with the hands over the head, one who trips.
  stage(row(8,1.15,6.8,i=>[i<4?0:i===7?90:40,i<4?1.3:4.6,.1+i*.13,[{ago:{jolt:.02},from:9,behind:0},{ago:{jolt:.16},from:9,behind:0},{ago:{jolt:.16},from:-9,behind:0},{ago:{jolt:.16},from:0,behind:9},
    {seed:3},{seed:5},{brace:1},{brace:1}][i]])),shot('gait-fright',6.8,46),
  stage(row(7,1.5,7,i=>[90,i<1?2:0,.2,[{down:2.4,ago:{fell:.12}},{down:2.2,ago:{fell:.3}},{down:1.9,ago:{fell:.6}},{down:1.1,ago:{fell:1.4}},{down:.75,ago:{fell:1.8}},{down:.35,ago:{fell:2.2}},{down:.12,ago:{fell:2.4}}][i]])),shot('gait-down',7,50),
  stage([[-.75,2.3,20,0,0,act(2,{manner:{beat:1}})],[0,2.3,-10,0,0,{wait:9,seed:9,manner:{habit:12.5/16}}],[.75,2.3,-35,0,0,{wait:9,seed:15,manner:{habit:15.5/16}}]]),shot('gait-phones',2.3,50,1.5,1.35),
  stage([[-2.6,6,75,0,0,{act:13,wait:9,mate:1}],[-1.5,6,-75,0,0,{act:13,wait:9,mate:0}],[-.1,6,10,.7,.2,{limp:.8,mate:3,tie:'escort',grip:1}],[.45,6,10,.7,.45,{mate:2,tie:'escort',grip:-1}],
    [1.7,6,90,0,0,{act:6,wait:9}],[2.7,6,-90,0,0,{down:1.1,ago:{fell:1.4}}]]),shot('gait-pairs',6,46)
]
